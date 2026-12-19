import {chartPerimeter,pos,W,ROW} from './hex-survey.js';
import {cameraUnproject} from './map-camera.js';
import {getLanguage} from './i18n.js';

const colors={
  ocean:'#327b91',coast:'#e3c782',urban:'#bd9064',plains:'#adc27e',
  hills:'#84965d',forest:'#467454',mountains:'#bcb5a4'
};

// A north-up chart in the same world coordinates as the board. Only the
// unobscured camera rectangle is projected, including when the board rotates.
export function minimapViewport(camera,{left,top,width,height}) {
  return [[left,top],[left+width,top],[left+width,top+height],[left,top+height]]
    .map(([x,y])=>cameraUnproject(camera,x,y));
}

export function minimapSurvey({byId,fog,board,cities,units},territories=true) {
  const tiles=[];
  for(const tile of fog?.knownTiles || byId.values()){
    if(fog && !fog.explored.has(tile.id))continue;
    const {id,q,r,terrain}=tile,visible=!fog || fog.visible.has(id);
    const owner=visible && territories ? board[id]?.owner ?? null : null;
    tiles.push({id,q,r,terrain,visible,owner});
  }
  const markers=pieces=>pieces.filter(({tile})=>byId.has(tile) &&
    (!fog || (fog.explored.has(tile) && fog.visible.has(tile)))).map(({tile,seat})=>({tile,seat}));
  return {tiles,cities:markers(cities),units:markers(units)};
}

function svg(tag,attrs={}) {
  const element=document.createElementNS('http://www.w3.org/2000/svg',tag);
  for(const [key,value] of Object.entries(attrs))element.setAttribute(key,value);
  return element;
}

function outline(tiles,fill,stroke=fill,width=.45) {
  const d=chartPerimeter(tiles).map(ring=>'M'+ring.join('L')+'Z').join('');
  return svg('path',{d,fill,stroke,'fill-rule':'evenodd','stroke-linejoin':'round',
    'stroke-width':width,'vector-effect':'non-scaling-stroke'});
}

function group(map,key,tile){
  if(!map.has(key))map.set(key,[]);
  map.get(key).push(tile);
}

function paintGround(ground,tiles){
  const terrain=new Map();
  for(const tile of tiles)group(terrain,tile.terrain,tile);
  ground.replaceChildren(...Array.from(terrain,([kind,area])=>outline(area,colors[kind] || colors.plains)));
}

function paintSurvey(layer,survey,model,color,width) {
  const claims=new Map(),memory=[];
  for(const tile of survey.tiles){
    if(!tile.visible)memory.push(tile);
    if(tile.owner!=null)group(claims,tile.owner,tile);
  }
  const ink=document.createDocumentFragment();
  if(memory.length)ink.append(outline(memory,'#10233299','none'));
  for(const [seat,tiles] of claims){
    const path=outline(tiles,color(seat),color(seat),1);
    path.setAttribute('fill-opacity','.58');
    ink.append(path);
  }
  const radius=width/74;
  const citySites=new Set(survey.cities.map(city=>city.tile));
  for(const {tile,seat} of survey.cities){
    const {q,r}=model.byId.get(tile),[x,y]=pos(q,r);
    ink.append(svg('rect',{x:x-radius*1.4,y:y-radius*1.4,width:radius*2.8,height:radius*2.8,
      transform:'rotate(45 '+x+' '+y+')',fill:color(seat),stroke:'#ffedb6','stroke-width':radius*.55}));
  }
  for(const {tile,seat} of survey.units){
    const {q,r}=model.byId.get(tile),[x,y]=pos(q,r);
    ink.append(svg('circle',{cx:x+(citySites.has(tile)?radius*1.7:0),cy:y,r:radius,
      fill:color(seat),stroke:'#10232c','stroke-width':radius*.55}));
  }
  layer.replaceChildren(ink);
}

export function createMinimap(host,{signal,navigate,schedule,color}) {
  const root=document.createElement('div'),toggle=document.createElement('button');
  root.className='atlas-minimap';
  root.translate=false;
  toggle.type='button';toggle.className='minimap-toggle';
  const map=svg('svg',{class:'minimap-map',tabindex:0,role:'group'});
  const layer=svg('g'),viewport=svg('polygon',{class:'minimap-viewport','vector-effect':'non-scaling-stroke'});
  const rim=svg('g'),ground=svg('g');
  map.append(rim,ground,layer,viewport);
  root.append(map,toggle);
  host.appendChild(root);
  const compact=window.matchMedia('(max-width:820px), (max-height:510px)');
  let expanded=!compact.matches,active=null,extent,previous=null,center,charted;
  function sync(){
    const zh=getLanguage()==='zh-CN';
    toggle.textContent=zh?'小地图':'Minimap';
    toggle.title=zh?(expanded?'收起小地图':'展开小地图'):(expanded?'Hide minimap':'Show minimap');
    toggle.setAttribute('aria-label',toggle.title);
    toggle.setAttribute('aria-expanded',String(expanded));
    map.setAttribute('aria-label',zh?'小地图，点击、拖动或按方向键移动视角':'Minimap. Click, drag or use arrow keys to pan.');
    root.classList.toggle('collapsed',!expanded);
    if(expanded)schedule();
    else {
      // Never restore a previous seat's survey when reopening the chart.
      active=previous=charted=center=null;
      layer.replaceChildren();ground.replaceChildren();
    }
  }
  sync();
  toggle.addEventListener('click',()=>{expanded=!expanded;sync();},{signal});
  compact.addEventListener('change',()=>{expanded=!compact.matches;sync();},{signal});
  document.addEventListener('civitas-language',sync,{signal});
  signal.addEventListener('abort',()=>root.remove(),{once:true});

  function move(event){
    if(event.pointerId!==active || !extent)return;
    const matrix=map.getScreenCTM();
    if(!matrix)return;
    const {x,y}=new DOMPoint(event.clientX,event.clientY).matrixTransform(matrix.inverse());
    navigate(Math.max(extent.left,Math.min(extent.right,x)),Math.max(extent.top,Math.min(extent.bottom,y)));
  }
  map.addEventListener('pointerdown',event=>{
    if(event.button!==0 || active!==null)return;
    active=event.pointerId;map.setPointerCapture(active);move(event);
  },{signal});
  map.addEventListener('pointermove',move,{signal});
  for(const type of ['pointerup','pointercancel','lostpointercapture']){
    map.addEventListener(type,event=>{if(active===event.pointerId)active=null;},{signal});
  }
  map.addEventListener('keydown',event=>{
    if(event.key==='Escape'){event.stopPropagation();expanded=false;sync();toggle.focus();return;}
    const offset={ArrowLeft:[-W,0],ArrowRight:[W,0],ArrowUp:[0,-ROW],ArrowDown:[0,ROW]}[event.key];
    if(!offset || !center)return;
    event.preventDefault();event.stopPropagation();
    navigate(center[0]+offset[0],center[1]+offset[1]);
  },{signal});

  return (model,bounds,cam,view,territories)=>{
    if(!expanded || !model.state)return;
    // The outer rim contains coordinates alone. A pan, zoom or orbit only
    // updates the viewport polygon, even on a 10,000-hex island campaign.
    if(extent!==bounds){
      extent=bounds;
      const pad=extent.width*.022;
      map.setAttribute('viewBox',[extent.left-pad,extent.top-pad,extent.width+2*pad,extent.height+2*pad].join(' '));
      rim.replaceChildren(outline([...model.byId.values()],'#25394273','#a69875',1.25));
    }
    const key=[model.byId,model.fog,model.board,model.cities,model.state.units || model.units,model.players,territories];
    if(!previous || key.some((item,i)=>item!==previous[i])){
      const survey=minimapSurvey(model,territories);
      const known=model.fog?.knownTiles || model.fog || model.byId;
      if(charted!==known){
        paintGround(ground,survey.tiles);
        charted=known;
      }
      paintSurvey(layer,survey,model,color,extent.width);
      previous=key;
    }
    const points=minimapViewport(cam,view);
    center=cameraUnproject(cam,view.x,view.y);
    viewport.setAttribute('points',points.join(' '));
  };
}
