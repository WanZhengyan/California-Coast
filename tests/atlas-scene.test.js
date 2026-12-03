import test from 'node:test';
import assert from 'node:assert/strict';
import {createAtlasScene} from '../docs/atlas-scene.js';
import {W,H,chartExtent,pos} from '../docs/hex-survey.js';
import {perimeterTiles,surroundExtent,surroundSurvey} from '../docs/chart-surround.js';

function survey(){
  const tiles=Array.from({length:25},(_,i)=>{
    const q=i%5,r=Math.floor(i/5);return {q,r,id:q+','+r,terrain:'plains'};
  });
  const model={byId:new Map(tiles.map(t=>[t.id,t])),board:{},sites:new Map(),players:[],region:{id:'sf',crossings:[]},showResources:true};
  const scene=createAtlasScene(model,()=>'#d0a757'),extent=surroundExtent(chartExtent(tiles)),rim=perimeterTiles(tiles);
  const cam={cx:170,cy:150,width:520,height:380,pitch:.5,scale:1.2};
  const collect=(wild=null)=>scene.collect(cam,true,false,extent,surroundSurvey(rim,model.fog?.explored),wild);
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
  assert.equal(parcel(collect())[0].mesh,blind[0].mesh,'undiscovered skyline is independent of secret terrain');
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
