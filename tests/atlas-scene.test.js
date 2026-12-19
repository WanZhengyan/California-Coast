import test from 'node:test';
import assert from 'node:assert/strict';
import {createAtlasScene} from '../docs/atlas-scene.js';
import {cameraProject,cameraUnproject} from '../docs/map-camera.js';
import {W,H,pos} from '../docs/hex-survey.js';

function survey(){
  const tiles=Array.from({length:25},(_,i)=>{
    const q=i%5,r=Math.floor(i/5);return {q,r,id:q+','+r,terrain:'plains'};
  });
  const model={byId:new Map(tiles.map(t=>[t.id,t])),board:{},sites:new Map(),players:[],region:{id:'sf',crossings:[]},showResources:true};
  const scene=createAtlasScene(model,()=>'#d0a757');
  const cam={cx:170,cy:150,width:520,height:380,pitch:.5,scale:1.2};
  const collect=(wild=null)=>scene.collect(cam,true,false,wild);
  const id='2,2',[x,y]=pos(2,2);
  const parcel=rows=>rows.filter(row=>row.x===x && row.y===y);
  return {cam,model,scene,collect,parcel,id,x,y,tiles};
}

test('the 3D parcel exchanges resource geometry for a developed site and conceals out-of-sight holdings',()=>{
  const {model,collect,parcel,id,tiles}=survey();
  model.board={[id]:{resource:'grain'}};
  const empty=parcel(collect());
  assert.equal(empty.length,1);
  model.showResources=false;
  const unmarked=parcel(collect())[0].mesh;
  assert.notEqual(empty[0].mesh,unmarked);
  model.showResources=true;
  model.sites=new Map([[id,{kind:'improvement',item:'farm',owner:0}]]);
  const built=parcel(collect());
  assert.equal(built.length,2);
  assert.notEqual(built[0].mesh,empty[0].mesh);
  assert.equal(built[1].tile,id);assert.ok(built[1].mesh.bounds[5]>5);
  model.showResources=false;
  assert.deepEqual(parcel(collect()).map(i=>i.mesh),built.map(i=>i.mesh),'developed ground always suppresses the raw resource');
  model.fog={explored:new Set(tiles.map(t=>t.id)),visible:new Set()};
  const remembered=parcel(collect());
  assert.equal(remembered.length,1);
  assert.equal(remembered[0].light,.65);
  assert.equal(remembered[0].mesh,unmarked);
  model.fog={explored:new Set(),visible:new Set()};
  const blind=parcel(collect());
  model.byId=new Map(model.byId);
  model.byId.set(id,{...model.byId.get(id),terrain:'mountains',landmark:'griffith'});
  assert.deepEqual(blind,[],'unexplored ground has only the shared mist underlay');
  assert.deepEqual(parcel(collect()),blind,'undiscovered relief never enters the mesh pass');
});

test('ferry and suspension crossings have distinct physical geometry and wait for the entire route to be explored',()=>{
  const {collect,model,tiles}=survey();
  const a='0,2',b='4,2',x=(pos(0,2)[0]+pos(4,2)[0])/2,y=pos(0,2)[1];
  const crossing=()=>collect().find(i=>Object.hasOwn(i,'yaw') && i.x===x && i.y===y);
  model.region={id:'sf',crossings:[{a,b,kind:'ferry',name:'Angel Island ferry'}]};
  const ferry=crossing();
  assert.ok(ferry.mesh.bounds[5]<10,'small passenger boat and landing stages');
  model.region={id:'sf',crossings:[{a,b,name:'Golden Gate Bridge',color:'#be5c42'}]};
  const bridge=crossing();assert.ok(bridge.mesh.bounds[5]>25,'physical suspension towers');
  assert.notEqual(bridge.mesh,ferry.mesh);
  model.fog={explored:new Set([a,b]),visible:new Set([a,b])};
  assert.equal(crossing(),undefined,'the middle channel is still private');
  model.fog={explored:new Set(tiles.map(t=>t.id)),visible:new Set()};
  assert.equal(crossing().mesh,bridge.mesh);
});

test('a replaying wild patrol appears exactly once and a city roof can be picked beyond its base',()=>{
  const {cam,model,scene,collect,id,x,y}=survey();
  const wild={type:'raider',tile:'3,3',hp:55,maxHp:70};
  model.state={barbarians:{parties:[wild],camps:[]}};
  const army=scene.army('raider','#a65447');
  assert.equal(collect().filter(i=>i.mesh===army).length,1);
  assert.equal(collect(wild).filter(i=>i.mesh===army).length,0,'a replay pose supplies the visible model');
  model.sites=new Map([[id,{kind:'city',item:'cityCenter',owner:0,city:{population:15},wall:'futureWalls'}]]);
  collect();
  let roof=null;
  // At 60 degrees a roof can project beyond the north point of its ground tile.
  for(let wy=y-H/2-10;wy<y && !roof;wy+=2)for(let wx=x-W/3;wx<x+W/3 && !roof;wx+=2){
    const sx=cam.width/2+(wx-cam.cx)*cam.scale,sy=cam.height/2+(wy-cam.cy)*cam.scale*cam.pitch;
    const ground=scene.terrainAt(cam,sx,sy);
    if(ground!==id && scene.siteAt(cam,wx,wy,ground)?.tile===id)roof={wx,wy};
  }
  assert.ok(roof,'visible roof selects its city even when bare ground picking would give a different parcel');
});

test('a high city roof remains in view and selects its parcel on each side of an orbit',()=>{
  const {cam,model,scene,collect,id}=survey();
  model.sites=new Map([[id,{kind:'city',item:'cityCenter',owner:0,city:{population:15},wall:'futureWalls'}]]);
  const site=collect().find(i=>i.tile===id),v=site.mesh.vertices;
  let roof=[0,0,-Infinity];
  for(let i=0;i<v.length;i+=27){
    const z=site.z+(v[i+2]+v[i+11]+v[i+20])/3;
    if(z>roof[2])roof=[site.x+(v[i]+v[i+9]+v[i+18])/3,site.y+(v[i+1]+v[i+10]+v[i+19])/3,z];
  }
  assert.ok(roof[2]>20);
  cam.pitch=.5;cam.width=22;cam.height=22;cam.scale=3;
  for(const yaw of [0,.81,Math.PI/2,Math.PI,-2.3,-Math.PI/2]){
    cam.yaw=yaw;
    const k=Math.sqrt(1-cam.pitch*cam.pitch)/cam.pitch;
    cam.cx=roof[0]-roof[2]*k*Math.sin(yaw);
    cam.cy=roof[1]-roof[2]*k*Math.cos(yaw);
    const screen=cameraProject(cam,...roof);
    assert.ok(Math.abs(screen[0]-11)<1e-7 && Math.abs(screen[1]-11)<1e-7);
    assert.ok(collect().some(instance=>instance.tile===id),'collect a skyline even when its base is off screen');
    const ground=scene.terrainAt(cam,...screen);
    assert.notEqual(ground,id);
    const pick=scene.siteAt(cam,...cameraUnproject(cam,...screen),ground);
    assert.equal(pick?.tile,id);
    assert.ok(pick.depth>=roof[2]-1e-4,'select the roof surface at the projected pixel');
  }
});

test('an owned citrus grove keeps its fruit and its elevated crowns select the resource hex from every direction',()=>{
  const {cam,model,scene,collect,parcel,id,x,y}=survey();
  model.board={[id]:{resource:'citrus'}};
  const neutral=parcel(collect())[0].mesh;
  model.board={[id]:{owner:0,level:2,resource:'citrus'}};
  const shown=parcel(collect());
  assert.equal(shown.length,1,'a discovered deposit takes precedence over a decorative village');
  assert.equal(shown[0].mesh,neutral);
  // Read the orange fruit faces from the rendered parcel, independently of the
  // picker. At this pitch the crowns can project past any side of their hex.
  const fruit=[],v=neutral.vertices;
  for(let i=0;i<v.length;i+=27){
    if(v[i+6]<.99 || v[i+7]>.8 || v[i+8]>.4)continue;
    fruit.push([x+(v[i]+v[i+9]+v[i+18])/3,y+(v[i+1]+v[i+10]+v[i+19])/3,(v[i+2]+v[i+11]+v[i+20])/3]);
  }
  fruit.sort((a,b)=>b[2]-a[2]);
  assert.ok(fruit.length>0);
  const samples=[];
  for(const yaw of [0,Math.PI/2,Math.PI,-Math.PI/2,-.83]){
    cam.yaw=yaw;collect();
    let found;
    for(const crown of fruit){
      const screen=cameraProject(cam,...crown),ground=scene.terrainAt(cam,...screen);
      if(!ground || ground===id)continue;
      const world=cameraUnproject(cam,...screen),pick=scene.siteAt(cam,...world,ground);
      assert.equal(pick?.tile,id);
      assert.ok(pick.depth>=crown[2]-1e-5);
      found={yaw,world,ground};break;
    }
    assert.ok(found,'an orange crown extends above an adjacent parcel at bearing '+yaw);
    samples.push(found);
  }
  model.board={[id]:{resource:'citrus'}};model.showResources=false;
  for(const {yaw,world,ground} of samples){
    cam.yaw=yaw;collect();
    assert.equal(scene.siteAt(cam,...world,ground),null,'undisplayed fruit has no pick target');
  }
});

test('an inland Golden Gate lookout on a scaled chart yields its miniature to the explored span',()=>{
  const {collect,model,tiles,id,parcel,scene}=survey();
  model.byId.set(id,{...model.byId.get(id),landmark:'goldengate'});
  const point=()=>parcel(collect())[0].mesh;
  const landmark=point();
  model.region={id:'sf',crossings:[{a:'0,1',b:'4,1',name:'Golden Gate Bridge',color:'#be5c42'}]};
  const known=new Set([id,'0,1','4,1']);
  model.fog={explored:known,visible:known};
  assert.equal(point(),landmark);
  assert.equal(scene.goldenGate,null);
  assert.ok(!collect().some(instance=>instance.yaw!=null));
  model.fog={explored:new Set(tiles.map(t=>t.id)),visible:known};
  assert.notEqual(point(),landmark);
  assert.ok(point().bounds[5]<landmark.bounds[5]);
  const bridges=collect().filter(instance=>instance.yaw!=null);
  assert.equal(bridges.length,1);
  assert.deepEqual(scene.goldenGate,[bridges[0].x,bridges[0].y,1]);
  assert.ok(bridges[0].mesh.bounds[5]>35);
});

test('seabirds are visual detail on live water only, excluded from terrain picking',()=>{
  const {model,cam,scene}=survey(),id='0,2';
  model.byId.set(id,{...model.byId.get(id),terrain:'ocean'});
  const birds=(enabled=true)=>scene.collect(cam,false,false,null,enabled).filter(p=>p.mesh.airborne);
  const [x,y]=pos(0,2),[u,v]=cameraProject(cam,x,y,0);
  assert.equal(birds(false).length,0);
  const target=scene.terrainAt(cam,u,v);
  assert.equal(birds().length,1);
  assert.deepEqual(scene.terrainAt(cam,u,v),target);
  cam.scale=.62;
  assert.equal(birds().length,0);
  cam.scale=1.4;
  model.fog={explored:new Set([id]),visible:new Set()};
  assert.equal(birds().length,0);
  model.fog={explored:new Set(),visible:new Set()};
  assert.equal(birds().length,0);
});
