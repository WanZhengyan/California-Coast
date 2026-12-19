import test from 'node:test';
import assert from 'node:assert/strict';
import {makeMesh} from '../docs/scene-mesh.js';
import {fieldSize,material,surfaceFields} from '../docs/surface-light.js';
import {terrainFaces,buildTerrainMesh,terrainHeightAt} from '../docs/terrain-meshes.js';
import {createAtlasScene} from '../docs/atlas-scene.js';
import {pos} from '../docs/hex-survey.js';

test('the procedural surface has four nonconstant channels and is shared by renderers',()=>{
  const fields=surfaceFields();
  assert.equal(fields,surfaceFields());
  assert.equal(fields.byteLength,fieldSize*fieldSize*4);
  assert.equal(fieldSize & (fieldSize-1),0,'repeat and mipmaps require a power-of-two texture');
  for(let i=0;i<4;i++){
    const values=new Set();
    for(let j=i;j<fields.length;j+=4)values.add(fields[j]);
    assert.ok(values.size>128);
  }
});

test('materials preserve the nine-float picking stride through composition and transforms',()=>{
  const p=[[0,0,0],[1,0,0],[1,1,0]],solid=makeMesh().triangle(...p,'#fff').finish();
  const water=makeMesh().material(material.ocean).triangle(...p,'#147',[2,192,244]).finish();
  const mixed=makeMesh().append(solid).append(water,7,9,4,.8,1).append(solid).finish();
  assert.equal(solid.surfaces,null);
  assert.equal(mixed.surfaces.length,2*mixed.vertices.length/9);
  assert.deepEqual([...mixed.surfaces],[0,0,0,0,0,0,4,2,4,192,4,244,0,0,0,0,0,0]);
});

test('charted shores affect water depth without reading hidden neighbors or changing the seabed',()=>{
  const sea={q:0,r:0,id:'0,0',terrain:'ocean'};
  let discovered=false;
  const bank={q:1,r:0,id:'1,0',get terrain(){assert.ok(discovered);return 'coast';}};
  const known=new Set([sea.id]);
  const model={byId:new Map([[sea.id,sea],[bank.id,bank]]),board:{},sites:new Map(),players:[],
    fog:{explored:known,visible:known}};
  const scene=createAtlasScene(model,()=>'#fff');
  const [cx,cy]=pos(0,0);
  const collect=()=>scene.collect({cx,cy,width:320,height:260,scale:2,pitch:.7},false,false).find(p=>p.x===cx).mesh;
  const open=collect();
  assert.equal(open,buildTerrainMesh(sea));
  discovered=true;
  const both=new Set([sea.id,bank.id]);
  model.fog={explored:both,visible:both};
  const shore=collect();
  assert.notEqual(open,shore);
  assert.deepEqual(open.vertices,shore.vertices);
  const depths=shore.surfaces.filter((_,i)=>i%2===1);
  assert.deepEqual([...depths.slice(3,6)],[0,244,244]);
  assert.deepEqual([...depths.slice(12,15)],[0,0,0]);
  model.fog={explored:known,visible:known};
  discovered=false;
  assert.equal(collect(),open,'a fresh seat gets the original open water');
});

test('rocky shore geometry agrees with picking, including narrow navigation channels',()=>{
  for(const terrain of ['mountains','hills'])for(const shoreEdges of [1,3,15,63]){
    const tile={q:2,r:3,id:'2,3',terrain,sharedWaterway:true,shoreEdges};
    const mesh=buildTerrainMesh(tile);
    assert.equal(mesh.surfaces.length,mesh.triangleCount*6);
    assert.ok(mesh.vertices.every(Number.isFinite));
    for(const tri of terrainFaces(tile)){
      const [x,y,z]=tri[0].map((v,i)=>(v+tri[1][i]+tri[2][i])/3);
      assert.ok(Math.abs(terrainHeightAt(tile,x,y)-z)<1e-6);
    }
  }
});
