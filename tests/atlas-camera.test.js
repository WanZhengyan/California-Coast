import {setStandardMapResolution} from '../docs/map-resolution.js';
import assert from 'node:assert/strict';
import test from 'node:test';
import {createAtlas} from '../docs/atlas.js';
import {chartHit,chartViewport,pos} from '../docs/hex-survey.js';
const RELIEF_PITCH=Math.cos(Math.PI/4);

// Exercise the atlas's real event handlers and drawing transforms without a
// browser. The brush records painted screen coordinates rather than duplicating
// the camera implementation in the test's expected values.
const multiply=(a,b)=>[
  a[0]*b[0]+a[2]*b[1],a[1]*b[0]+a[3]*b[1],
  a[0]*b[2]+a[2]*b[3],a[1]*b[2]+a[3]*b[3],
  a[0]*b[4]+a[2]*b[5]+a[4],a[1]*b[4]+a[3]*b[5]+a[5]
];
const point=(m,x,y)=>[m[0]*x+m[2]*y+m[4],m[1]*x+m[3]*y+m[5]];

function brush(record=false){
  let matrix=[1,0,0,1,0,0],path=[],stack=[];
  const calls=[];
  const target={
    calls,putImageData(image){this.lastPixels=image.data;},
    save(){stack.push({matrix:[...matrix],fillStyle:this.fillStyle,strokeStyle:this.strokeStyle,font:this.font});},
    restore(){const state=stack.pop();assert.ok(state,'balanced canvas save/restore');matrix=state.matrix;this.fillStyle=state.fillStyle;this.strokeStyle=state.strokeStyle;this.font=state.font;},
    translate(x,y){matrix=multiply(matrix,[1,0,0,1,x,y]);if(record && x<0 && y<0)calls.push({kind:'origin',matrix:[...matrix]});},
    scale(x,y){matrix=multiply(matrix,[x,0,0,y,0,0]);},
    rotate(a){matrix=multiply(matrix,[Math.cos(a),Math.sin(a),-Math.sin(a),Math.cos(a),0,0]);},
    setTransform(...m){matrix=m;},
    transform(...m){matrix=multiply(matrix,m);},
    beginPath(){path=[];},
    moveTo(x,y){if(record)path.push(point(matrix,x,y));},
    lineTo(x,y){if(record)path.push(point(matrix,x,y));},
    ellipse(x,y,rx,ry){if(record)path.push({ellipse:point(matrix,x,y),rx:rx*matrix[0],ry:ry*matrix[3]});},
    roundRect(x,y,w,h){if(record)path.push({rect:[...point(matrix,x,y),...point(matrix,x+w,y+h)]});},
    fill(){if(record)calls.push({kind:'fill',ink:this.fillStyle,path:[...path]});},
    stroke(shape){if(record && shape)calls.push({kind:'stroke',ink:this.strokeStyle});},
    fillRect(x,y,w,h){if(record)calls.push({kind:'rect',ink:this.fillStyle,rect:[...point(matrix,x,y),...point(matrix,x+w,y+h)]});},
    fillText(text,x,y){if(record)calls.push({kind:'text',text,point:point(matrix,x,y),matrix:[...matrix],font:this.font});},
    drawImage(...args){if(record)calls.push({kind:'image',matrix:[...matrix],args});},
    measureText(text){return {width:Array.from(String(text)).length*7};},
    createImageData(width,height){return {data:new Uint8ClampedArray(width*height*4)};},
    getImageData(x,y,width,height){return {data:new Uint8ClampedArray(width*height*4)};},
    createLinearGradient(){return {addColorStop(){}};},
    createRadialGradient(){return {addColorStop(){}};}
  };
  return new Proxy(target,{get(object,key){return key in object?object[key]:()=>{};}});
}

function harness(t,{width=1100,height=760,pixelRatio=1,reliefView=true,insets={left:140,right:210,top:70,bottom:90},tiles,cameraOptions={}}={}){
  const frames=new Map(),events=new Map(),captures=new Set(),selected=[],hovered=[],zooms=[];
  let nextFrame=0,visibleCanvas,removed=false;
  const allTiles=tiles||Array.from({length:49},(_,i)=>({q:i%7,r:Math.floor(i/7),id:`${i%7},${Math.floor(i/7)}`,terrain:'plains',name:'Test district'}));
  const attrs=new Map();
  const dimensions={width,height,left:0,top:0};
  const canvasFactory=(record=false)=>({
    width:1,height:1,style:{},context:brush(record),
    getContext(name){return name==='2d'?this.context:null;},
    getBoundingClientRect(){return dimensions;},
    setAttribute(key,value){attrs.set(key,value);},
    addEventListener(name,fn,{signal}={}){if(!record)return;events.set(name,fn);signal?.addEventListener('abort',()=>events.delete(name),{once:true});},
    setPointerCapture(id){captures.add(id);},
    hasPointerCapture(id){return captures.has(id);},
    releasePointerCapture(id){captures.delete(id);},
    remove(){removed=true;},
    transferToImageBitmap(){return {width:this.width,height:this.height,close(){}};}
  });
  const replacements={
    document:{createElement(tag){assert.equal(tag,'canvas');const canvas=canvasFactory(!visibleCanvas);visibleCanvas??=canvas;return canvas;},addEventListener(){}},
    window:{devicePixelRatio:pixelRatio,matchMedia:()=>({matches:true})},
    ResizeObserver:class {observe(){}disconnect(){}},
    Path2D:class {moveTo(){}lineTo(){}closePath(){}addPath(){}quadraticCurveTo(){}bezierCurveTo(){}},
    OffscreenCanvas:class {constructor(width,height){Object.assign(this,canvasFactory(),{width,height});}},
    requestAnimationFrame(fn){const id=++nextFrame;frames.set(id,fn);return id;},
    cancelAnimationFrame(id){frames.delete(id);}
  };
  const saved=new Map(Object.keys(replacements).map(key=>[key,Object.getOwnPropertyDescriptor(globalThis,key)]));
  for(const [key,value] of Object.entries(replacements))Object.defineProperty(globalThis,key,{value,writable:true,configurable:true});
  let atlas;
  t.after(()=>{
    atlas?.destroy();
    for(const [key,descriptor] of saved)if(descriptor)Object.defineProperty(globalThis,key,descriptor);else delete globalThis[key];
  });
  atlas=createAtlas({appendChild(){},getBoundingClientRect:()=>dimensions},{
    ...cameraOptions,tiles:allTiles,reliefView,viewInsets:()=>insets,onSelect:(...args)=>selected.push(args),onHover:id=>hovered.push(id),onZoom:z=>zooms.push(z)
  });
  atlas.setLabels(false);atlas.setTerritories(false);
  const flush=()=>{
    if(frames.size)visibleCanvas.context.calls.length=0;
    for(let i=0;frames.size;i++){
      assert.ok(i<12,'drawing reaches an idle frame');
      const batch=[...frames];frames.clear();for(const [,fn] of batch)fn(performance.now()+1000);
    }
  };
  const emit=(name,values={})=>events.get(name)?.({pointerId:1,pointerType:'mouse',button:0,preventDefault(){},...values});
  const click=(x,y)=>{emit('pointerdown',{clientX:x,clientY:y});emit('pointerup',{clientX:x,clientY:y});};
  const matrix=()=>{
    const entry=visibleCanvas.context.calls.find(call=>call.kind==='origin');
    assert.ok(entry,'terrain is painted');return entry.matrix;
  };
  const project=(x,y)=>point(matrix(),x,y);
  const underlying=(x,y)=>{const m=matrix();return chartHit((x-m[4])/m[0],(y-m[5])/m[3],id=>allTiles.some(tile=>tile.id===id));};
  const drawOnce=(now=performance.now())=>{const batch=[...frames.values()];frames.clear();for(const draw of batch)draw(now);return frames.size>0;};
  return {canvas:visibleCanvas,atlas,flush,drawOnce,emit,click,matrix,project,underlying,selected,hovered,zooms,tiles:allTiles,
    view:chartViewport(width,height,insets),calls:visibleCanvas.context.calls,events,captures,get removed(){return removed;}};
}

test('the playable edge remains visible in relief and flat views with the grid hidden',t=>{
  const h=harness(t);
  h.atlas.setGrid(false);
  for(const relief of [true,false]){
    h.atlas.setReliefView(relief);
    h.flush();
    const strokes=h.calls.filter(c=>c.kind==='stroke').map(c=>c.ink);
    assert.deepEqual(strokes.filter(ink=>ink==='#192d37'||ink==='#ffe3a0'),['#192d37','#ffe3a0']);
  }
});

test('the one-times resolution option changes only the backing pixels and preserves the selected camera',t=>{
  const h=harness(t,{width:1000,height:600,pixelRatio:2});
  h.flush();
  const canvas=h.canvas;
  h.atlas.zoomBy(1.25);h.flush();
  const previous=h.atlas.cameraView();
  try{
    assert.equal(canvas.width,2000);
    setStandardMapResolution(true);h.flush();
    assert.deepEqual([canvas.width,canvas.height],[1000,600]);
    assert.deepEqual(h.atlas.cameraView(),previous);
  }finally{setStandardMapResolution(false);}
  h.flush();
  assert.deepEqual([canvas.width,canvas.height],[2000,1200]);
});

test('a tap during button zoom stops at the scale of the painted frame',t=>{
  const h=harness(t);
  window.matchMedia=()=>({matches:false});
  h.atlas.focus('3,3',true);h.flush();
  const start=h.atlas.cameraView().zoom,base=h.matrix()[0]/start;
  const now=performance.now();
  h.calls.length=0;
  h.atlas.setGrid(false);
  h.atlas.zoomBy(.8);
  h.drawOnce(now+80);
  const stopped=h.atlas.cameraView().zoom;
  assert.ok(stopped<start && stopped>start*.8);
  assert.ok(Math.abs(h.matrix()[0]-base*stopped)<1e-8,'hit testing must use the displayed scale');
  h.click(...h.project(...pos(5,3)));h.flush();
  assert.equal(h.selected.at(-1)[0],'5,3');
  assert.equal(h.atlas.cameraView().zoom,stopped);
  h.atlas.zoomBy(1.25);h.flush();
  assert.ok(Math.abs(h.atlas.cameraView().zoom-stopped*1.25)<1e-8);
});

test('actual atlas focus, mouse selection and keyboard navigation agree in relief and flat views',t=>{
  const h=harness(t);h.atlas.focus('3,3',true);h.flush();
  for(const relief of [true,false,true]){
    h.atlas.setReliefView(relief);h.flush();
    const m=h.matrix();assert.ok(Math.abs(m[3]/m[0]-(relief?RELIEF_PITCH:1))<1e-12);
    const center=h.project(...pos(3,3));
    assert.ok(Math.abs(center[0]-h.view.x)<1e-8 && Math.abs(center[1]-h.view.y)<1e-8,'focus stays in the open play area');
    h.click(...center);assert.equal(h.selected.at(-1)[0],'3,3');
    h.emit('keydown',{key:'ArrowRight'});assert.equal(h.hovered.at(-1),'4,3');
    h.emit('keydown',{key:'Enter'});assert.equal(h.selected.at(-1)[0],'4,3');
    h.atlas.focus('3,3');h.flush();
  }
});

test('the territory layer follows current ownership and sight while preserving the selected hex in either projection',t=>{
  const h=harness(t);
  const colors=['#b53466','#168ea9'];
  const players=colors.map(color=>({color}));
  const board=Object.fromEntries(h.tiles.map(tile=>[tile.id,{owner:null}]));
  board['3,3']={owner:0};
  board['4,3']={owner:1};
  function painted(){
    const source=h.calls.find(c=>c.kind==='image')?.args[0]?.context?.lastPixels;
    if(!source)return h.calls.filter(c=>c.kind==='stroke' && colors.includes(c.ink)).map(c=>c.ink);
    // Warm sunlight and cool sky shift the six border faces differently.
    // Check hue within five degrees and bound both saturation and value.
    const pixels=[0,0];
    const roseHue=360-60*(102-52)/(181-52),tealHue=180+60*(169-142)/(169-22);
    for(let i=0;i<source.length;i+=4)if(source[i+3]){
      const r=source[i],g=source[i+1],b=source[i+2];
      if(r>=160 && r<=230 && r>b && b>g && Math.abs(g/r-52/181)<.03 &&
        Math.abs(360-60*(b-g)/(r-g)-roseHue)<5)pixels[0]++;
      if(b>=145 && b<=195 && b>g && g>r && Math.abs(r/b-22/169)<.03 &&
        Math.abs(180+60*(b-g)/(b-r)-tealHue)<5)pixels[1]++;
    }
    for(const n of pixels)assert.ok(n===0 || n>100,'a visible faction must paint more than a few stray pixels');
    return colors.filter((_,i)=>pixels[i]>0);
  }
  const explored=h.tiles.map(t=>t.id);
  for(const relief of [true,false]){
    h.atlas.update({tiles:h.tiles,players,board,selectedId:'3,3'});
    h.atlas.setTerritories(true);
    h.atlas.setReliefView(relief);h.flush();
    assert.deepEqual(new Set(painted()),new Set(colors));
    const lastBorder=h.calls.findLastIndex(c=>c.kind==='stroke' && colors.includes(c.ink));
    assert.ok(h.calls.findIndex(c=>c.kind==='stroke' && c.ink==='#ffe197')>lastBorder,'selection stays above the territorial boundary');
    h.atlas.setTerritories(false);h.flush();
    assert.deepEqual(painted(),[]);
    h.atlas.setTerritories(true);
    h.atlas.update({tiles:h.tiles,players,board,intel:{seat:0,explored,visible:explored.filter(id=>id!=='4,3')}});h.flush();
    assert.deepEqual(new Set(painted()),new Set([colors[0]]),'a remembered rival hex draws no live border');
    h.atlas.update({tiles:h.tiles,players,board:{...board,'4,3':{owner:0}}});h.flush();
    assert.deepEqual(new Set(painted()),new Set([colors[0]]),'after a capture even the unrestricted map has only the new owner');
  }
});

test('actual wheel zoom, drag and view switching preserve the ground the player points at',t=>{
  const h=harness(t);h.atlas.focus('3,3',true);h.flush();
  for(const relief of [true,false]){
    h.atlas.setReliefView(relief);h.flush();
    const before=h.project(...pos(4,3));
    h.emit('wheel',{clientX:before[0],clientY:before[1],deltaY:-80});h.flush();
    const after=h.project(...pos(4,3));
    assert.ok(Math.hypot(after[0]-before[0],after[1]-before[1])<1e-8,'wheel anchor is stationary');
    h.click(...before);assert.equal(h.selected.at(-1)[0],'4,3');h.flush();
    const start=h.project(...pos(3,3)),delta=[43,67];
    h.emit('pointerdown',{clientX:start[0],clientY:start[1]});
    h.emit('pointermove',{clientX:start[0]+delta[0],clientY:start[1]+delta[1]});
    h.emit('pointerup',{clientX:start[0]+delta[0],clientY:start[1]+delta[1]});h.flush();
    const end=h.project(...pos(3,3));
    assert.ok(Math.hypot(end[0]-start[0]-delta[0],end[1]-start[1]-delta[1])<1e-8,'drag tracks both screen axes');
    h.click(...end);assert.equal(h.selected.at(-1)[0],'3,3');h.flush();
    const atCenter=h.underlying(h.view.x,h.view.y);
    h.atlas.setReliefView(!relief);h.flush();
    assert.equal(h.underlying(h.view.x,h.view.y),atCenter,'mode switch keeps the viewed ground');
    h.atlas.focus('3,3');h.flush();
  }
});

test('the painted upright unit badge remains selectable after toggling the camera',t=>{
  const h=harness(t);const unit={id:'settler',tile:'3,3',type:'settler',seat:0,hp:45,maxHp:60};
  h.atlas.update({units:[unit],players:[{color:'#efbb62'}],selectedUnitId:unit.id});h.atlas.focus(unit.tile,true);h.flush();
  for(const relief of [true,false,true]){
    h.atlas.setReliefView(relief);h.flush();
    const badge=h.calls.find(call=>call.kind==='text'&&call.text==='S');assert.ok(badge);
    assert.ok(Math.abs(badge.matrix[0]-badge.matrix[3])<1e-8,'badge retains upright proportions');
    h.click(...badge.point);assert.deepEqual(h.selected.at(-1).slice(0,2),[unit.tile,unit.id]);
    // The top of the miniature is above its flat ground hex under the tilted
    // camera. It must still resolve to the unit rather than the tile behind it.
    const [gx,gy]=h.project(...pos(3,3)),s=h.matrix()[0],p=relief?RELIEF_PITCH:1;
    // The covered wagon canopy occupies the middle of the solid 3D model.
    h.click(gx,gy+16*s*p-(relief?11:37)*1.48*s);
    assert.deepEqual(h.selected.at(-1).slice(0,2),[unit.tile,unit.id]);
  }
});

test('a two-finger pinch follows its moving midpoint without selecting a district',t=>{
  const h=harness(t,{width:390,height:844,insets:{top:110,bottom:130}});h.atlas.focus('3,3',true);h.flush();
  const before=h.project(...pos(3,3));
  h.emit('pointerdown',{pointerType:'touch',pointerId:1,clientX:before[0]-60,clientY:before[1]});
  h.emit('pointerdown',{pointerType:'touch',pointerId:2,clientX:before[0]+60,clientY:before[1]});
  h.emit('pointermove',{pointerType:'touch',pointerId:1,clientX:before[0]-80,clientY:before[1]+30});
  h.emit('pointermove',{pointerType:'touch',pointerId:2,clientX:before[0]+80,clientY:before[1]+30});
  h.emit('pointerup',{pointerType:'touch',pointerId:1,clientX:before[0]-80,clientY:before[1]+30});
  h.emit('pointerup',{pointerType:'touch',pointerId:2,clientX:before[0]+80,clientY:before[1]+30});h.flush();
  const after=h.project(...pos(3,3));
  assert.ok(Math.hypot(after[0]-before[0],after[1]-before[1]-30)<1e-8,'pinch keeps the same ground under its new midpoint');
  assert.equal(h.zooms.at(-1),220);assert.equal(h.selected.length,0);assert.equal(h.captures.size,0);
  h.click(...after);assert.equal(h.selected.at(-1)[0],'3,3');
});

test('clicking the visible health-bar edge selects its unit rather than the ground behind it',t=>{
  const h=harness(t),unit={id:'settler',tile:'3,3',type:'settler',seat:0,hp:45,maxHp:60};
  h.atlas.update({units:[unit],players:[{color:'#efbb62'}],selectedUnitId:unit.id});h.atlas.focus(unit.tile,true);h.flush();
  for(const relief of [true,false]){
    h.atlas.setReliefView(relief);h.flush();
    const bar=h.calls.find(call=>call.kind==='rect'&&call.ink==='#202d32');assert.ok(bar);
    const [left,top,right,bottom]=bar.rect;
    h.click(left+(right-left)*.9,(top+bottom)/2);
    assert.deepEqual(h.selected.at(-1).slice(0,2),[unit.tile,unit.id]);
  }
});

test('screen-space city names select their city while movement orders pass through in either view',t=>{
  const h=harness(t);const city={id:'city',tile:'3,3',seat:0,name:'Harbor Test Settlement',buildings:[]};
  h.atlas.update({cities:[city],players:[{color:'#efbb62'}]});h.atlas.focus(city.tile);h.flush();
  for(const relief of [true,false,true]){
    h.atlas.setReliefView(relief);h.flush();
    const name=h.calls.find(call=>call.kind==='text'&&call.text===city.name);assert.ok(name);
    assert.deepEqual(name.matrix,[1,0,0,1,0,0],'nameplates use CSS pixels');
    const location=[name.point[0]+4,name.point[1]];
    h.click(...location);assert.equal(h.selected.at(-1)[0],city.tile);assert.equal(h.selected.at(-1)[2],true);h.flush();
    const label=h.calls.find(call=>call.kind==='text'&&call.text===city.name);
    const x=label.point[0]+5,y=label.point[1],tile=h.underlying(x,y);assert.ok(tile);
    h.atlas.update({moveTiles:[tile],cityLabelPicking:true});h.flush();
    h.click(x,y);assert.equal(h.selected.at(-1)[0],tile);assert.equal(h.selected.at(-1)[2],false,'legal ground order passes through label');
    h.atlas.update({moveTiles:[],selectedId:city.tile});h.flush();
  }
});

test('destroy removes input handlers and scheduled painting',t=>{
  const h=harness(t);h.flush();h.atlas.destroy();
  assert.equal(h.removed,true);assert.equal(h.events.size,0);assert.equal(h.captures.size,0);
  h.emit('keydown',{key:'Enter'});assert.equal(h.selected.length,0);
});

test('the spectator atlas waits for queued motion, retimes a running march and plays one battle at its current speed',t=>{
  let time=1000;
  t.mock.method(performance,'now',()=>time);
  const h=harness(t,{cameraOptions:{spectatorPlayback:true}});
  t.mock.method(window,'matchMedia',()=>({matches:false}));
  const unit={id:'scout',type:'scout',seat:0,tile:'3,3',hp:40,maxHp:65};
  const opening={round:1,type:'start'};
  const move={round:1,seat:0,type:'move',unit:unit.id,from:unit.tile,tile:'4,3',path:['3,3','4,3']};
  const arrived={...unit,tile:move.tile};
  h.atlas.update({units:[unit],players:[{color:'#efbb62'}],log:[opening]});
  h.flush();
  h.atlas.update({units:[arrived],log:[opening,move]});
  assert.equal(h.drawOnce(),false,'a spectator snapshot does not auto-animate future orders');
  const camera=h.atlas.cameraView();
  h.atlas.setSpectatorSpeed(4);h.atlas.playSpectatorAction(move,null,arrived);
  assert(h.drawOnce());
  time+=60;h.atlas.setSpectatorSpeed(2);
  time+=139;assert(h.drawOnce());
  time+=1;assert.equal(h.drawOnce(),false,'240 ms at 1× had elapsed; the remaining 280 ms took 140 at 2×');
  const report={id:1,attacker:{kind:'unit',seat:0,type:'scout',tile:'4,3'},target:{kind:'unit',seat:1,type:'melee',tile:'5,3'},
    outcome:'hit',damage:12,retaliation:4};
  h.atlas.playSpectatorAction({type:'attack'},report,arrived);
  time+=100;h.atlas.setSpectatorSpeed(32);
  time+=28;assert(h.drawOnce());
  time+=1;assert.equal(h.drawOnce(),false,'the remaining 900 ms of battle ended between 28 and 29 ms at 32×');
  assert.deepEqual(h.atlas.cameraView(),camera);
});

test('spectator follow glides from the displayed center to the latest action even at 32×',t=>{
  let now=1000;
  t.mock.method(performance,'now',()=>now);
  const h=harness(t,{width:390,height:844,insets:{},cameraOptions:{spectatorPlayback:true,centerZoom:()=>true}});
  t.mock.method(window,'matchMedia',()=>({matches:false}));
  const follow=id=>h.atlas.focus(id,{track:true});
  const view=()=>h.atlas.cameraView();
  follow('1,3');h.flush();
  const start=view();
  follow('6,3');
  assert.deepEqual(view(),start);
  now+=900;assert.ok(h.drawOnce(),'a delayed first paint still shows intermediate positions');
  const mid=view();
  assert.ok(mid.x>start.x && mid.x<pos(6,3)[0]);
  follow('0,3');
  h.atlas.setSpectatorSpeed(32);
  assert.deepEqual(view(),mid,'a speed change and retarget cannot jump to either destination');
  h.emit('wheel',{clientX:20,clientY:30,deltaY:-60});
  const zoom=view().zoom;
  assert.ok(zoom>start.zoom);
  let last=mid.x;
  for(let i=0;i<8;i++){
    follow('0,3'); // Repeated snapshots of this action must not restart the pan.
    now+=24;
    const moving=h.drawOnce();
    assert.ok(view().x<last && view().x>=pos(0,3)[0]);
    last=view().x;
    if(!i)assert.ok(moving,'the fast pan still has intermediate frames');
    if(!moving)break;
  }
  assert.deepEqual(view(),{...start,x:pos(0,3)[0],zoom});
  assert.equal(h.drawOnce(),false);
});

test('stopping follow or dragging mid-pan releases the camera immediately',t=>{
  let now=1000,navigated=0;
  t.mock.method(performance,'now',()=>now);
  const h=harness(t,{cameraOptions:{spectatorPlayback:true,onNavigate:()=>navigated++}});
  t.mock.method(window,'matchMedia',()=>({matches:false}));
  h.atlas.focus('1,3');h.flush();
  h.atlas.focus('6,3',{track:true});
  now+=100;assert.ok(h.drawOnce());
  const stopped=h.atlas.cameraView();
  h.atlas.stopTracking();
  now+=100;assert.equal(h.drawOnce(),false);
  assert.deepEqual(h.atlas.cameraView(),stopped);
  h.atlas.focus('6,3',{track:true});
  now+=80;assert.ok(h.drawOnce());
  const pressed=h.atlas.cameraView();
  assert.ok(pressed.x>stopped.x);
  const touch=(name,x)=>h.emit(name,{pointerType:'touch',clientX:x,clientY:300});
  touch('pointerdown',250);
  now+=60;h.drawOnce();assert.deepEqual(h.atlas.cameraView(),pressed);
  touch('pointermove',290);touch('pointerup',290);
  const dragged=h.atlas.cameraView();
  assert.ok(dragged.x<pressed.x);assert.equal(navigated,1);
  now+=800;assert.equal(h.drawOnce(),false);
  assert.deepEqual(h.atlas.cameraView(),dragged);
});

for(const spectatorPlayback of [true,false]){
  test((spectatorPlayback?'reduced-motion spectators':'players')+' retain instant map focus',t=>{
    const h=harness(t,{cameraOptions:{spectatorPlayback}});
    t.mock.method(window,'matchMedia',()=>({matches:spectatorPlayback}));
    h.flush();
    h.atlas.focus('5,3',{track:true});
    assert.equal(h.atlas.cameraView().x,pos(5,3)[0]);
    assert.equal(h.drawOnce(),false);
  });
}

test('production focus returns from a distant city to the open map beside the drawer',t=>{
  const insets={left:150,right:210,top:72,bottom:90};
  const h=harness(t,{insets});
  h.atlas.reset();h.atlas.focus('6,6');h.flush();
  insets.left=416;
  h.atlas.focus('0,0',{minimumZoom:1.65});h.flush();
  const center=chartViewport(1100,760,insets);
  const projected=h.project(...pos(0,0));
  assert.ok(Math.hypot(projected[0]-center.x,projected[1]-center.y)<1e-7);
  assert.equal(h.zooms.at(-1),165);
  h.atlas.zoomBy(1.3);h.flush();
  const closer=h.zooms.at(-1);
  h.atlas.focus('6,6',{minimumZoom:1.65});h.flush();
  assert.equal(h.zooms.at(-1),closer);
  assert.equal(h.underlying(center.x,center.y),'6,6');
});

test('spectator wheel, buttons, keys and two-finger zoom hold the followed subject at the chosen scale',t=>{
  let following=true,manualMoves=0;
  const h=harness(t,{cameraOptions:{centerZoom:()=>following,onNavigate(){following=false;manualMoves++;}}});
  h.atlas.restoreCamera({zoom:.85});
  h.atlas.focus('3,3',{track:true});
  h.flush();
  const subjectCentered=()=>assert.equal(h.underlying(h.view.x,h.view.y),'3,3');
  assert.equal(h.zooms.at(-1),85);
  h.emit('wheel',{clientX:80,clientY:90,deltaY:-70});h.flush();subjectCentered();
  h.atlas.zoomBy(1.25);h.flush();subjectCentered();
  h.emit('keydown',{key:'-'});h.flush();subjectCentered();
  const beforePinch=h.zooms.at(-1),touch=(type,id,x,y)=>h.emit(type,{pointerType:'touch',pointerId:id,clientX:x,clientY:y});
  touch('pointerdown',1,120,110);touch('pointerdown',2,220,110);
  touch('pointermove',1,95,160);touch('pointermove',2,255,160);
  touch('pointerup',1,95,160);touch('pointermove',2,256,160);touch('pointerup',2,256,160);
  h.flush();subjectCentered();
  assert.equal(following,true);assert.ok(h.zooms.at(-1)>beforePinch);
  const chosen=h.zooms.at(-1);
  h.atlas.focus('4,4',{track:true});h.flush();
  assert.equal(h.underlying(h.view.x,h.view.y),'4,4');
  assert.equal(h.zooms.at(-1),chosen);

  h.emit('pointerdown',{clientX:160,clientY:200});h.emit('pointermove',{clientX:185,clientY:230});
  h.emit('pointermove',{clientX:201,clientY:236});h.emit('pointerup',{clientX:201,clientY:236});
  assert.equal(manualMoves,1);
  const saved=h.atlas.cameraView();
  h.atlas.reset();h.atlas.restoreCamera(JSON.parse(JSON.stringify(saved)));h.flush();
  const restored=h.atlas.cameraView();
  for(const key of ['x','y','zoom'])assert.ok(Math.abs(restored[key]-saved[key])<1e-8,key);
});

test('only the owner sees a gold tab for an earned rank with movement left',t=>{
  const h=harness(t),tile='3,3',visible=h.tiles.map(c=>c.id);
  function draw(seat,moves,combatXP,serviceLevel){
    const unit={id:'guard',type:'melee',seat:0,tile,hp:20,maxHp:100,moves,combatXP,serviceLevel};
    const state={campaignVariety:1,manualPromotions:1,units:[unit],cities:[],board:{},players:[{color:'#efbb62'},{}],
      intel:{seat,visible,explored:visible}};
    h.atlas.update({state,tiles:h.tiles,selectedId:tile});h.flush();
    assert.ok(h.calls.some(c=>c.kind==='text' && c.text==='L'+serviceLevel));
    return h.calls.some(c=>c.kind==='rect' && c.ink==='#ffda76');
  }
  h.atlas.update({tiles:h.tiles});h.atlas.focus(tile,true);h.flush();
  for(const relief of [true,false]){
    h.atlas.setReliefView(relief);
    assert.equal(draw(0,1,2,1),false);
    assert.equal(draw(0,1,3,1),true);
    assert.equal(draw(1,1,3,1),false);
    assert.equal(draw(0,0,3,1),false);
    assert.equal(draw(0,1,3,2),false);
  }
});

test('rank tabs are readable and selectable beside the military HP bar, including at a shared civilian tile',t=>{
  const h=harness(t),tile='3,3';
  const units=[{id:'guard',type:'melee',seat:0,tile,hp:100,maxHp:100,combatXP:16},{id:'crew',type:'builder',seat:0,tile,hp:55,maxHp:55}];
  const state={campaignVariety:1,units,cities:[],board:{},players:[{color:'#efbb62'}]};
  h.atlas.update({state,tiles:h.tiles,selectedId:tile});h.atlas.focus(tile,true);h.flush();
  for(const relief of [true,false]){
    h.atlas.setReliefView(relief);h.flush();
    const labels=h.calls.filter(c=>c.kind==='text');
    const rank=labels.find(c=>c.text==='L4'),military=labels.find(c=>c.text==='M'),civilian=labels.find(c=>c.text==='B');
    assert.ok(rank && military && civilian);
    assert.ok(rank.point[0]<military.point[0] && military.point[0]<civilian.point[0]);
    assert.ok(h.calls.some(c=>c.kind==='rect' && c.ink==='#b3d5a1' && c.rect[1]>rank.point[1]),'health bar remains fully drawn below rank');
    h.click(...rank.point);assert.deepEqual(h.selected.at(-1).slice(0,2),[tile,'guard']);
    assert.ok(!labels.some(c=>c.text==='L1'),'the civilian has no rank');
  }
  const explored=h.tiles.map(t=>t.id);
  h.atlas.update({state:{...state,intel:{seat:1,visible:explored.filter(id=>id!==tile),explored}},tiles:h.tiles});h.flush();
  assert.ok(!h.calls.some(c=>c.kind==='text' && c.text==='L4'),'fog hides the rank tab');
});

test('each stacked miniature has its own clickable shield in both projections and keyboard access to the city',t=>{
  const h=harness(t),tile='3,3';
  const units=[
    {id:'builder',seat:0,type:'builder',tile,hp:55,maxHp:55,moves:2,maxMoves:2},
    {id:'guard',seat:0,type:'melee',tile,hp:100,maxHp:100,moves:2,maxMoves:2}
  ];
  const city={id:'port',seat:0,tile,name:'Test port',population:3,buildings:[],hp:120,maxHp:120};
  const state={units,cities:[city],players:[{color:'#efbb62'}]};
  h.atlas.update({...state,selectedId:tile,selectedUnitId:null});h.atlas.focus(tile,true);h.flush();
  for(const relief of [true,false]){
    h.atlas.setReliefView(relief);h.flush();
    const badges=units.map(u=>h.calls.find(c=>c.kind==='text' && c.text===(u.type==='melee'?'M':'B')));
    assert.ok(badges.every(Boolean));
    assert.ok(Math.abs(badges[0].point[0]-badges[1].point[0])>25,'both shields have separate targets');
    for(const [i,badge] of badges.entries()){
      h.click(...badge.point);
      assert.deepEqual(h.selected.at(-1).slice(0,2),[tile,units[i].id]);
    }
    h.atlas.update({...state,selectedId:tile,selectedUnitId:units[0].id});h.flush();
    h.emit('keydown',{key:'Enter'});
    assert.deepEqual(h.selected.at(-1).slice(0,2),[tile,units[1].id]);
    h.atlas.update({...state,selectedId:tile,selectedUnitId:units[1].id});h.flush();
    h.emit('keydown',{key:'Enter'});
    assert.deepEqual(h.selected.at(-1).slice(0,3),[tile,undefined,true]);
  }
  const known=h.tiles.map(t=>t.id);
  h.atlas.update({...state,intel:{seat:1,visible:known.filter(id=>id!==tile),explored:known}});h.flush();
  assert.ok(!h.calls.some(c=>c.kind==='text' && ['M','B'].includes(c.text)),'a remembered tile reveals neither formation');
});

test('the flat atlas replaces a developed parcel and reuses its terrain plate while the footprint is unchanged',t=>{
  const h=harness(t),id='3,3',tile=h.tiles.find(t=>t.id===id);
  const fog={seat:0,visible:[id],explored:[id]};
  const wheatHeads=()=>h.calls.filter(c=>c.kind==='fill' && c.ink==='#edbb43').length;
  const raster=()=>h.calls.find(c=>c.kind==='image').args[0];
  const foundation=()=>h.calls.some(c=>c.kind==='rect' && c.ink==='#b7ad76');
  const terrain={owner:0,level:2,resource:'grain'};
  {
    h.atlas.setReliefView(false);
    const state={tiles:h.tiles,board:{[id]:terrain},cities:[],units:[],players:[],intel:fog,showResources:true};
    h.atlas.update(state);h.atlas.focus(tile.id,true);h.flush();
    const empty=raster();
    assert.equal(wheatHeads(),3);
    assert.equal(foundation(),false);
    const resourceGround=()=>h.calls.some(c=>c.kind==='image' && c.args.length===5 && c.args[0].context?.lastPixels);
    assert.equal(resourceGround(),true);
    h.atlas.update({showResources:false});h.flush();assert.equal(wheatHeads(),0);assert.equal(resourceGround(),false);
    h.atlas.update({intel:{seat:1,visible:[],explored:[]},showResources:true});h.flush();
    assert.equal(wheatHeads(),0);assert.equal(resourceGround(),false);
    const developed={...state,board:{[id]:{...terrain,improvement:'farm'}}};
    h.atlas.update(developed);h.flush();
    const built=raster();
    assert.notEqual(built,empty);assert.equal(wheatHeads(),0);assert.equal(foundation(),true);
    h.atlas.update({...developed,board:{[id]:{...terrain,improvement:'orchard'}}});h.flush();
    assert.equal(raster(),built);assert.equal(wheatHeads(),0);
    h.atlas.update({selectedId:id});h.flush();
    assert.equal(raster(),built);
    h.atlas.update({...developed,intel:{seat:0,visible:[],explored:[id]},board:{[id]:{owner:null,resource:'grain'}}});h.flush();
    assert.notEqual(raster(),built);assert.equal(wheatHeads(),3);assert.equal(foundation(),false);
  }
});

test('a shield protruding beyond the playable rim selects its known unit while empty scenery has no target',t=>{
  const h=harness(t),id='3,0',unit={id:'rim-guard',type:'melee',seat:0,tile:id,hp:57,maxHp:100};
  h.atlas.update({tiles:h.tiles,units:[unit],selectedUnitId:unit.id,players:[{color:'#ea3889'}]});
  h.atlas.focus(id,true);
  for(const relief of [true,false]){
    h.atlas.setReliefView(relief);h.flush();
    const badge=h.calls.find(c=>c.kind==='text'&&c.text==='M');
    const p=[badge.point[0]+4*badge.matrix[0],badge.point[1]-6*badge.matrix[3]];
    assert.equal(h.underlying(...p),null,'the upper right of the shield lies beyond this map');
    h.click(...p);assert.deepEqual(h.selected.at(-1).slice(0,2),[id,unit.id]);
    const before=h.selected.length;
    h.click(...h.project(...pos(3,-1)));assert.equal(h.selected.length,before,'scenery cannot issue a tile order');
    h.flush();
  }
  const unknown={seat:1,visible:[],explored:[id]};
  h.atlas.update({tiles:h.tiles,units:[unit],intel:unknown});h.flush();
  assert.ok(!h.calls.some(c=>c.kind==='text'&&c.text==='M'),'a previously seen edge conceals the current unit');
});

test('the live label pass paints one complete ocean name and suppresses it when the chart shrinks to a single hex',async t=>{
  const {getMap}=await import('../docs/rules.js'),map=getMap('la');
  const h=harness(t,{tiles:map.tiles,insets:{}});
  const sea=map.tiles.filter(tile=>tile.name==='Pacific Ocean').map(tile=>tile.id);
  h.atlas.setLabels(true);
  for(const relief of [true,false]){
    h.atlas.setReliefView(relief);
    h.atlas.update({board:{},intel:{seat:0,visible:sea,explored:sea}});
    h.atlas.reset();h.flush();
    const names=()=>h.calls.filter(c=>c.kind==='text').map(c=>c.text);
    assert.equal(names().filter(name=>name==='Pacific Ocean').length,1);
    assert.ok(!names().some(name=>['PACIFIC','OCEAN','P','O'].includes(name)));
    // Between two seats, equally large surveys can cover different terrain.
    const inland=map.tiles.filter(t=>t.terrain!=='ocean').slice(0,sea.length).map(t=>t.id);
    assert.equal(inland.length,sea.length);
    h.atlas.update({board:{},intel:{seat:1,visible:inland,explored:inland}});
    h.flush();assert.ok(!names().includes('Pacific Ocean'));
    h.atlas.update({board:{},intel:{seat:0,visible:[sea[0]],explored:[sea[0]]}});
    h.flush();assert.ok(!names().includes('Pacific Ocean'));
  }
});

test('a shoreline locality gives a surveyed deposit room in both projections',t=>{
  const h=harness(t,{insets:{}});
  const tile=h.tiles.find(t=>t.id==='3,3');
  tile.locality='Ocean Park';tile.localityLabel=true;
  const board={[tile.id]:{resource:'grain'}};
  const label=()=>h.calls.find(c=>c.kind==='text' && c.text===tile.locality);
  h.atlas.setLabels(true);
  for(const relief of [true,false]){
    h.atlas.setReliefView(relief);h.atlas.focus(tile.id,true);
    h.atlas.update({board,showResources:false});h.flush();
    const plain=label();assert.ok(plain);
    h.atlas.update({showResources:true});h.flush();
    const moved=label();assert.ok(moved);
    assert.ok(plain.point[1]-moved.point[1]>10,'name moves to open space above the resource');
    h.atlas.update({showResources:false});h.flush();
    assert.deepEqual(label().point,plain.point);
  }
});

test('a city pin and its highlighted hex stay targetable through garrisons and nearby figures',t=>{
  const h=harness(t),tile='3,3',neighbor='4,4';
  const city={id:'port',seat:1,tile,name:'Occupied port',hp:100,maxHp:120,buildings:[]};
  const guard={id:'garrison',seat:1,type:'melee',tile,hp:65,maxHp:100};
  const other={...guard,id:'nearby',tile:neighbor};
  const west={...guard,id:'work-crew',type:'builder',tile:'3,4'};
  const state={cities:[city],units:[guard,other,west],players:[{},{}],attackTiles:[tile]};
  h.atlas.update(state);h.atlas.focus(tile,true);
  const [x,y]=pos(3,3);
  for(const relief of [true,false]){
    h.atlas.setReliefView(relief);h.flush();
    const pin=h.project(x,y),edge=h.project(x+19,y+22);
    assert.equal(h.underlying(...edge),tile);
    h.click(...pin);assert.deepEqual(h.selected.at(-1).slice(0,3),[tile,undefined,true],'painted pin targets its city');
    h.click(...edge);assert.deepEqual(h.selected.at(-1).slice(0,3),[tile,undefined,true],'city interior takes precedence over an adjacent figure');
    const badge=h.calls.find(call=>call.kind==='text' && call.text==='B');
    assert.ok(badge,'the work crew retains a pickable status plate');
    h.click(...badge.point);assert.deepEqual(h.selected.at(-1).slice(0,2),[west.tile,west.id]);
    h.atlas.update({attackTiles:[],cityLabelPicking:false});h.flush();
    if(!relief){h.click(...edge);assert.equal(h.selected.at(-1)[1],other.id,'that point also intersects the neighboring miniature');}
    h.atlas.update({attackTiles:[tile],cityLabelPicking:true});h.flush();
  }
});


test('three camera angles keep the current focus, compact the troop plate and preserve mouse selection',t=>{
  const h=harness(t),unit={id:'engineers',type:'sappers',seat:0,tile:'3,3',hp:75,maxHp:100};
  h.atlas.update({units:[unit],players:[{color:'#efbb62'}]});h.atlas.focus(unit.tile,true);
  h.flush();
  const viewed=h.atlas.cameraView();
  for(const angle of [25,45,60]){
    h.atlas.set3DTilt(angle);h.flush();
    assert.equal(h.atlas.get3DTilt(),angle);
    assert.ok(Math.abs(h.matrix()[3]/h.matrix()[0]-Math.cos(angle*Math.PI/180))<1e-9);
    const current=h.atlas.cameraView();
    assert.equal(current.zoom,viewed.zoom);assert.ok(Math.abs(current.x-viewed.x)+Math.abs(current.y-viewed.y)<1e-6);
    const badge=h.calls.find(c=>c.kind==='text' && c.text==='E');
    assert.ok(badge.matrix[0]<=1.05,'a zoomed miniature retains a screen-sized plate');
    h.click(...badge.point);assert.equal(h.selected.at(-1)[1],unit.id);
  }
  h.atlas.restoreCamera(viewed);assert.equal(h.atlas.get3DTilt(),45);
});

test('right and Shift drags change tilt without selecting, panning or leaving spectator follow',t=>{
  const changes=[],manual=[];
  const h=harness(t,{width:640,height:480,pixelRatio:2,cameraOptions:{
    centerZoom:()=>true,onNavigate:()=>manual.push(true),onTilt:(...args)=>changes.push(args)
  }});
  h.atlas.focus('3,3',true);h.flush();
  const at=h.atlas.cameraView();
  function point(name,y,extra={}){h.emit(name,{clientX:300,clientY:y,...extra});}
  point('pointerdown',220,{button:2});point('pointermove',188);
  point('pointerup',188,{button:2});h.flush();
  assert.deepEqual(changes,[[53,'drag']]);assert.equal(h.captures.size,0);
  point('pointerdown',175,{shiftKey:true});point('pointermove',239);point('pointerup',239);h.flush();
  assert.equal(h.atlas.get3DTilt(),37);
  const after=h.atlas.cameraView();
  assert.ok(Math.hypot(at.x-after.x,at.y-after.y)<1e-8);assert.equal(at.zoom,after.zoom);
  point('pointerdown',220,{button:2});point('pointermove',-2000);point('pointermove',-2100);
  point('pointermove',-2080);point('pointercancel',-2080);
  assert.deepEqual(changes.slice(1),[[37,'drag'],[60,'drag'],[55,'drag']]);
  point('pointerdown',220,{button:0,shiftKey:true});point('lostpointercapture',220);
  point('pointermove',230);point('pointerup',230);
  assert.deepEqual(manual,[]);assert.deepEqual(h.selected,[]);
  h.atlas.restoreCamera({...at,tilt:32});h.atlas.set3DTilt(11);h.atlas.set3DTilt(NaN);h.flush();
  assert.deepEqual(changes.slice(-2),[[32,'restore'],[15,'control']]);
  let menuBlocked=false;
  h.emit('contextmenu',{button:2,preventDefault(){menuBlocked=true;}});assert.equal(menuBlocked,true);
  menuBlocked=false;h.emit('contextmenu',{button:0,preventDefault(){menuBlocked=true;}});assert.equal(menuBlocked,false);
  h.click(h.view.x,h.view.y);assert.equal(h.selected.at(-1)[0],'3,3');
});

test('sliding two fingers tilts only once both move together, and released fingers never select a hex',t=>{
  const changes=[],manual=[];
  const h=harness(t,{width:390,height:700,cameraOptions:{
    onNavigate:()=>manual.push(true),onTilt:(...args)=>changes.push(args)
  }});
  h.atlas.focus('3,3',true);h.flush();
  const start=h.atlas.cameraView();
  function touch(type,id,x,y){h.emit(type,{pointerType:'touch',pointerId:id,clientX:x,clientY:y});}
  // Even vertically staggered fingers are delivered one pointermove at a time.
  touch('pointerdown',1,145,300);touch('pointerdown',2,170,400);
  const zoomCalls=h.zooms.length;
  touch('pointermove',1,146,268);
  assert.equal(h.atlas.get3DTilt(),45);assert.equal(h.zooms.length,zoomCalls);
  touch('pointermove',2,172,368);touch('pointerup',1,146,268);
  touch('pointermove',2,190,310);touch('pointerup',2,190,310);h.flush();
  assert.deepEqual(changes,[[53,'drag']]);assert.equal(h.zooms.length,zoomCalls);
  const after=h.atlas.cameraView();
  assert.ok(Math.hypot(start.x-after.x,start.y-after.y)<1e-8);
  assert.equal(start.zoom,after.zoom);assert.deepEqual(manual,[]);assert.deepEqual(h.selected,[]);
  assert.equal(h.captures.size,0);
});

test('a third finger pauses multi-touch and rebases the surviving pair for a fresh drag or pinch',t=>{
  const h=harness(t,{width:440,height:540});h.flush();
  function touch(type,id,x,y){h.emit(type,{pointerType:'touch',pointerId:id,clientX:x,clientY:y});}
  touch('pointerdown',1,90,180);touch('pointerdown',2,190,180);
  touch('pointermove',1,90,140);touch('pointermove',2,190,140);
  assert.equal(h.atlas.get3DTilt(),55);
  touch('pointerdown',3,290,140);
  touch('pointermove',2,190,190);touch('pointermove',3,290,190);assert.equal(h.atlas.get3DTilt(),55);
  touch('pointercancel',1,90,140);
  const before=h.atlas.cameraView();
  touch('pointermove',2,150,190);touch('pointermove',3,330,190);
  touch('pointerup',2,150,190);touch('pointerup',3,330,190);h.flush();
  assert.equal(h.atlas.get3DTilt(),55);assert.ok(h.atlas.cameraView().zoom>before.zoom);
  assert.equal(h.selected.length,0);assert.equal(h.captures.size,0);
});

test('diagonal right drag and horizontal Shift drag orbit around the same district without interrupting follow',t=>{
  const manual=[];
  const h=harness(t,{width:640,height:480,cameraOptions:{centerZoom:()=>true,onNavigate:()=>manual.push(true)}});
  h.atlas.update({selectedId:'3,3'});h.atlas.focus('3,3',true);h.flush();
  const start=h.atlas.cameraView();
  const mouse=(name,x,y,state)=>h.emit(name,{clientX:x,clientY:y,...state});
  mouse('pointerdown',220,190,{button:2});mouse('pointermove',490,150);mouse('pointerup',490,150,{button:2});h.flush();
  const angled=h.atlas.cameraView();
  assert.equal(angled.bearing,90);assert.equal(angled.tilt,55);assert.equal(angled.zoom,start.zoom);
  assert.ok(Math.hypot(start.x-angled.x,start.y-angled.y)<1e-8);
  h.emit('keydown',{key:'ArrowRight'});
  const next=h.tiles.find(t=>t.id===h.hovered.at(-1));
  const neighbor=h.project(...pos(next.q,next.r)),focus=h.project(...pos(3,3));
  assert.ok(neighbor[0]-focus[0]>Math.abs(neighbor[1]-focus[1]),'arrow right moves rightward on the rotated screen');
  manual.length=0;
  mouse('pointerdown',420,220,{shiftKey:true});mouse('pointermove',150,220);mouse('pointerup',150,220);h.flush();
  assert.equal(h.atlas.cameraView().bearing,0);assert.equal(h.atlas.cameraView().tilt,55);
  assert.deepEqual(h.selected,[]);assert.deepEqual(manual,[]);assert.equal(h.captures.size,0);
});

test('parallel two-finger drags turn and tilt the map while a spread zooms about the moving midpoint at that bearing',t=>{
  const h=harness(t,{width:550,height:650,insets:{top:20,bottom:20}});
  h.atlas.focus('3,3',true);h.flush();
  const start=h.atlas.cameraView();
  const touch=(name,id,x,y)=>h.emit(name,{pointerType:'touch',pointerId:id,clientX:x,clientY:y});
  touch('pointerdown',1,120,260);touch('pointerdown',2,210,300);
  touch('pointermove',1,300,240);assert.equal(h.atlas.cameraView().bearing,0);
  touch('pointermove',2,390,280);touch('pointerup',1,300,240);
  touch('pointermove',2,400,290);touch('pointerup',2,400,290);h.flush();
  const rotated=h.atlas.cameraView();
  assert.equal(rotated.bearing,60);assert.equal(rotated.tilt,50);assert.equal(rotated.zoom,start.zoom);
  assert.ok(Math.hypot(start.x-rotated.x,start.y-rotated.y)<1e-8);
  const [x,y]=h.project(...pos(3,3));
  touch('pointerdown',1,x-45,y);touch('pointerdown',2,x+45,y);
  touch('pointermove',1,x-60,y+20);touch('pointermove',2,x+80,y+20);
  touch('pointerup',2,x+80,y+20);touch('pointerup',1,x-60,y+20);h.flush();
  assert.equal(h.atlas.cameraView().bearing,60);assert.ok(h.atlas.cameraView().zoom>start.zoom);
  const [px,py]=h.project(...pos(3,3));
  assert.ok(Math.hypot(px-x-10,py-y-20)<1e-8,'pinch tracks the visible center in screen space');
  assert.deepEqual(h.selected,[]);assert.equal(h.captures.size,0);
});

test('a full orbit preserves a hillside focus and keeps both stacked troop plates upright and targetable',t=>{
  const h=harness(t,{width:640,height:520,insets:{left:28,right:120,top:30,bottom:45}});
  h.tiles.find(tile=>tile.id==='3,3').terrain='hills';
  const tile='3,3',units=[
    {id:'guard',type:'melee',seat:0,tile,hp:70,maxHp:100,combatXP:16},
    {id:'crew',type:'builder',seat:0,tile,hp:55,maxHp:55}
  ];
  h.atlas.update({tiles:h.tiles,units,players:[{color:'#e8c46b'}],selectedId:tile,selectedUnitId:'guard'});
  h.atlas.focus(tile,true);h.flush();
  const original=h.atlas.cameraView();
  for(const bearing of [45,90,135,-180,-135,-90,-45,0]){
    h.atlas.set3DBearing(bearing);h.flush();
    const view=h.atlas.cameraView();
    assert.equal(view.bearing,bearing);assert.equal(view.tilt,original.tilt);assert.equal(view.zoom,original.zoom);
    assert.ok(Math.hypot(view.x-original.x,view.y-original.y)<1e-8);
    for(const [name,id] of [['M','guard'],['B','crew']]){
      const badge=h.calls.find(call=>call.kind==='text' && call.text===name);
      assert.ok(badge);
      assert.ok(Math.abs(badge.matrix[1])+Math.abs(badge.matrix[2])<1e-8 && badge.matrix[0]>0 && badge.matrix[3]>0);
      h.click(...badge.point);assert.equal(h.selected.at(-1)[1],id,'selected '+id+' at '+bearing+'°');
    }
  }
  h.atlas.set3DBearing(113);h.atlas.set3DTilt(56);
  const saved=h.atlas.cameraView();
  h.atlas.setReliefView(false);h.flush();
  assert.equal(h.matrix()[1],0);assert.equal(h.matrix()[2],0);
  h.atlas.setReliefView(true);h.atlas.set3DBearing(-90);
  h.atlas.restoreCamera({...original,bearing:undefined});assert.equal(h.atlas.get3DBearing(),-90);
  h.atlas.restoreCamera(saved);h.flush();
  const restored=h.atlas.cameraView();
  for(const key of ['x','y','zoom','bearing','tilt'])assert.ok(Math.abs(restored[key]-saved[key])<1e-7,key);
});

test('manual replay frames both visible ends of a shot without hinting at an unknown origin',t=>{
  const h=harness(t,{width:568,height:320,insets:{left:0,right:290,top:100,bottom:80}});
  h.atlas.focus('3,3');h.flush();
  const initial=h.atlas.cameraView();
  const target={kind:'unit',tile:'2,3',seat:0,type:'melee'};
  const attacker={kind:'unit',tile:'5,3',seat:1,type:'artillery'};
  const play=source=>h.atlas.playBattle({attacker:source,target,damage:79,retaliation:0,attackMode:'ranged'},true,2350);
  play(attacker);
  const both=h.atlas.cameraView();
  assert.ok(Math.abs(both.x-(pos(2,3)[0]+pos(5,3)[0])/2)<1e-7);
  assert.equal(both.zoom,initial.zoom);
  play({kind:'unknown'});
  assert.ok(Math.abs(h.atlas.cameraView().x-pos(2,3)[0])<1e-7);
  h.atlas.stopBattle();
  assert.deepEqual(h.atlas.cameraView(),initial);
  h.atlas.restoreCamera({...initial,zoom:3});
  play(attacker);
  assert.ok(Math.abs(h.atlas.cameraView().x-pos(2,3)[0])<1e-7,'when both cannot fit, keep the target in view');
});
