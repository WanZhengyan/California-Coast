import test from 'node:test';
import assert from 'node:assert/strict';
import {chartedScenery,perimeterTiles,scenicFringe,surroundExtent} from '../docs/chart-surround.js';
import {chartExtent,chartHit,pos,W,H,ROW} from '../docs/hex-survey.js';
import {createAtlasScene} from '../docs/atlas-scene.js';
import {getMap} from '../docs/rules.js';

test('the bounded map sheet covers radar sight and scenery never extends the campaign footprint',()=>{
  for(const region of ['la','sf','sd'])for(const size of ['standard','grand','epic']){
    const map=getMap(region,size),inside=chartExtent(map.tiles),rect=surroundExtent(inside);
    assert.equal(inside.left-rect.left,4.5*W);
    assert.equal(rect.bottom-inside.bottom,4*ROW+H/2);
    const byId=new Map(map.tiles.map(t=>[t.id,t]));
    const fringe=scenicFringe(map,byId,rect);
    assert.ok(fringe.size && perimeterTiles(map.tiles).every(t=>map.neighbors(t.id).length<6));
    for(const t of fringe.values()){
      const [x,y]=pos(t.q,t.r);
      assert.equal(chartHit(x,y,id=>byId.has(id)),null);
      assert.ok(x-W/2>=rect.left && x+W/2<=rect.right && y-H/2>=rect.top && y+H/2<=rect.bottom);
    }
  }
});

test('the fringe uses the exact coastal district in sight, retains faded memories and never reads private features',()=>{
  const ground={id:'1,1',q:1,r:1,terrain:'urban'};
  const shore={id:'0,1',q:0,r:1,terrain:'coast',get resource(){throw Error('private deposit');},get landmark(){throw Error('decorative landmark');}};
  const covered={id:'0,0',q:0,r:0,get terrain(){throw Error('hidden ground');}};
  const byId=new Map([[ground.id,ground]]),rect=surroundExtent(chartExtent([ground]));
  const fringe=scenicFringe({terrainAtlas:[ground,shore,covered]},byId,rect);
  const empty=new Set();
  assert.equal(chartedScenery(fringe,byId,{edgeChart:empty,explored:empty,edgeSight:empty}).size,0);
  const fog={explored:new Set([ground.id]),edgeChart:new Set([shore.id]),edgeSight:new Set([shore.id])};
  const live=chartedScenery(fringe,byId,fog);
  assert.deepEqual(live.get(shore.id),{id:shore.id,q:0,r:1,terrain:'coast',remembered:false});
  const before=chartedScenery(fringe,byId,{...fog,edgeSight:empty});
  assert.deepEqual(before.get(shore.id),{...live.get(shore.id),remembered:true});
  const sceneModel={region:{id:'sd'},byId,board:{},sites:new Map(),players:[],fog:{...fog,visible:fog.explored},scenery:live};
  const scene=createAtlasScene(sceneModel,()=>'#aaaaaa'),[x,y]=pos(0,1);
  const camera={cx:x,cy:y,scale:2,width:300,height:200,pitch:.6,yaw:1.4};
  let edge=scene.collect(camera,true,false).find(i=>i.x===x && i.y===y);
  assert.ok(edge.mesh.triangleCount>6);
  assert.equal(scene.terrainAt(camera,150,100),null);
  assert.equal(scene.siteAt(camera,x,y,null),null);
  sceneModel.scenery=before;
  assert.ok(scene.collect(camera,true,false).find(i=>i.x===x && i.y===y).light<edge.light);
});
