import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {getMap} from '../docs/rules.js';
import {RESOURCES} from '../docs/resources.js';
import {dX,dY,pos,W,H,idFor,chartHit} from '../docs/hex-survey.js';
import {material} from '../docs/surface-light.js';
import {makeMesh,projectMeshPoint} from '../docs/scene-mesh.js';
import {sculptLandmark} from '../docs/terrain-landmarks.js';
import {buildTerrainMesh,buildDepositMesh,terrainFaces,terrainSurface,terrainHeightAt,terrainMeshKey,pickTerrainTile} from '../docs/terrain-meshes.js';

const fingerprint=mesh=>createHash('sha256').update(mesh.vertices).digest('hex');
const tile=(terrain,q=4,r=4)=>({terrain,q,r,id:idFor(q,r)});
const peak=faces=>Math.max(...faces.flat().map(p=>p[2]));

test('ridgelines, foothills, water and graded sites use physical world heights and seamless hex borders',()=>{
  for(let q=0;q<4;q++){
    const cliffs=tile('mountains',q),hills=tile('hills',q),field=tile('plains',q);
    assert.ok(peak(terrainFaces(cliffs))>peak(terrainFaces(hills)));
    assert.ok(peak(terrainFaces(hills))>peak(terrainFaces(field)));
    assert.equal(peak(terrainFaces(tile('ocean'))),0);
    for(const ground of [cliffs,hills,field,tile('coast',q)]){
      for(const occupied of [false,true]){
        for(const [x,y,z] of terrainFaces(ground,occupied).flat()){
          const dx=Math.abs(x),dy=Math.abs(y);
          assert.ok(dx<=W/2 && dy<=H/2-dx*H/(2*W)+1e-9);
          if(dx===W/2||Math.abs(dy-(H/2-dx*H/(2*W)))<1e-8)assert.equal(z,0);
          assert.ok(Math.abs(z-terrainHeightAt(ground,x,y,occupied))<1e-7);
        }
        for(let i=0;i<6;i++)assert.equal(terrainHeightAt(ground,dX[i],dY[i],occupied),0);
      }
      for(const [x,y] of [[0,0],[-16,12],[22,5]])assert.ok(Math.abs(terrainHeightAt(ground,x,y,true)-terrainSurface(ground))<1e-6);
      assert.equal(peak(terrainFaces(ground,true)),terrainSurface(ground));
    }
  }
});

test('all regional landmarks are distinct finite 3D miniatures and occupied parcels replace the local scenery',()=>{
  const seen=new Map(),art=new Set();
  for(const region of ['la','sf','sd'])for(const t of getMap(region).tiles){
    if(!t.landmark||seen.has(t.landmark))continue;
    const m=makeMesh();sculptLandmark(m,t.landmark,0);
    const mini=m.finish(),[x0,y0,z0,x1,y1,z1]=mini.bounds;
    assert.ok(mini.vertices.every(Number.isFinite));
    assert.ok(mini.triangleCount>=24 && x1-x0>6 && y1-y0>1.5 && z1-z0>4,t.landmark);
    assert.ok(x0>=-W/2 && x1<=W/2 && y0>=-H/2 && y1<=H/2,t.landmark);
    art.add(fingerprint(mini));seen.set(t.landmark,true);
    const cleared={...t,landmark:null},opts={region,occupied:true};
    assert.equal(buildTerrainMesh(t,opts),buildTerrainMesh(cleared,opts));
    assert.ok(buildTerrainMesh(t,{region}).triangleCount>terrainFaces(t).length);
  }
  assert.ok(seen.size>=18);assert.equal(seen.size,art.size);
});

test('wetland branches, survey deposits, terrain cuts and regional vegetation affect the generated geometry',()=>{
  const forest=tile('forest');
  assert.notEqual(fingerprint(buildTerrainMesh(forest,{region:'sf'})),fingerprint(buildTerrainMesh(forest,{region:'sd'})));
  assert.ok(buildTerrainMesh(forest).triangleCount>buildTerrainMesh(forest,{detail:false}).triangleCount);
  assert.ok(buildTerrainMesh(forest).triangleCount>buildTerrainMesh(forest,{occupied:true}).triangleCount);
  const river={...tile('ocean'),waterway:'river'};
  const enclosed=buildTerrainMesh(river),bend=buildTerrainMesh(river,{shoreMask:5}),open=buildTerrainMesh(river,{shoreMask:63});
  assert.ok(enclosed.triangleCount>bend.triangleCount && bend.triangleCount>open.triangleCount);
  assert.ok(open.bounds[5]<.4,'adjoining exposed water has no raised banks across the channel');
  assert.ok(buildTerrainMesh(forest,{outerMask:5}).bounds[2]<-9);
  for(const [key,deposit] of Object.entries(RESOURCES)){
    const t=tile(deposit.terrains[0]);
    assert.notEqual(fingerprint(buildTerrainMesh(t,{resource:key})),fingerprint(buildTerrainMesh(t)),key);
    assert.equal(buildTerrainMesh(t,{resource:key,occupied:true}),buildTerrainMesh(t,{occupied:true}),key);
  }
});

test('surveyed resource clusters cover their hex at both detail levels and preserve the parcel underneath',()=>{
  const shapes=new Set();
  for(const [id,{terrains}] of Object.entries(RESOURCES)){
    for(const terrain of terrains){
      const t=tile(terrain);
      for(const detail of [false,true]){
        const mesh=buildDepositMesh(t,id,detail),[l,b,z,r,f,top]=mesh.bounds;
        assert.ok(r-l>=38 && f-b>=33 && top-z>=4,id+' has a distinct silhouette when zoomed out');
        assert.ok(mesh.triangleCount<430,'a raw deposit must stay inexpensive to repeat across a map');
        assert.ok(mesh.vertices.every(Number.isFinite));
        for(let i=0;i<mesh.vertices.length;i+=9){
          const x=Math.abs(mesh.vertices[i]),y=Math.abs(mesh.vertices[i+1]);
          assert.ok(x<=W/2 && y<=H/2-x*H/(2*W),id+' decoration extends outside its cell');
        }
        const shown=buildTerrainMesh(t,{resource:id,detail});
        assert.equal(shown.triangleCount,terrainFaces(t).length+mesh.triangleCount+(terrain==='ocean' && detail?2:0),
          'the deposit replaces the ordinary trees, houses or boulders');
        assert.ok(shown.vertices.subarray(-mesh.vertices.length).every((v,i)=>v===mesh.vertices[i]),
          'picking uses the same vertices as the visible resource');
      }
    }
    const plain=tile(terrains[0]),landmark={...plain,landmark:'griffith'};
    const full=buildDepositMesh(plain,id),beside=buildDepositMesh(landmark,id);
    assert.ok(beside.bounds[0]>0 && beside.bounds[3]-beside.bounds[0] < (full.bounds[3]-full.bounds[0])*.5);
    assert.ok(buildTerrainMesh(landmark,{resource:id}).triangleCount>beside.triangleCount+terrainFaces(landmark).length);
    shapes.add(fingerprint(full));
  }
  assert.equal(shapes.size,Object.keys(RESOURCES).length);
});

test('unknown terrain and unexplored landmarks never enter mesh, cache or ray tests',()=>{
  const privateTile={q:0,r:0,id:'0,0',get terrain(){throw Error('hidden terrain');},get landmark(){throw Error('hidden landmark');}};
  const params={unknown:true,outerMask:3};
  const fog=buildTerrainMesh(privateTile,params);
  assert.equal(fog,buildTerrainMesh(tile('mountains'),{...params,region:'sd',resource:'iron'}));
  assert.equal(terrainMeshKey(privateTile,params),terrainMeshKey(tile('ocean'),params));
  const cam={cx:W/2,cy:H/2,width:200,height:100,scale:1,pitch:.6};
  assert.equal(pickTerrainTile(cam,100,50,{'0,0':privateTile},{isExplored:()=>false,isOccupied:()=>{throw Error('hidden holding');}}),'0,0');
});

test('ray picks remain aligned when orbiting, zooming or selecting a mountain face that hides an adjacent cell',()=>{
  const cells=new Map();
  for(let r=0;r<5;r++)for(let q=0;q<5;q++){
    const t=tile(q===2&&r===2?'mountains':'plains',q,r);cells.set(t.id,t);
  }
  const central=cells.get('2,2'),[x,y]=pos(2,2);
  for(const [pitch,yaw,scale] of [[1,0,.7],[.7,.65,2.5],[.48,-.35,3.25]]){
    const cam={cx:x+10,cy:y-12,width:500,height:350,pitch,yaw,scale};
    for(const c of cells.values()){
      const [cx,cy]=pos(c.q,c.r);
      assert.equal(pickTerrainTile(cam,...projectMeshPoint(cam,cx,cy,terrainSurface(c)),cells),c.id);
    }
    assert.equal(pickTerrainTile(cam,-10000,-10000,cells),null);
  }
  const cam={cx:x,cy:y,width:500,height:350,pitch:.45,yaw:0,scale:1};
  const apex=terrainFaces(central).flat().reduce((a,b)=>a[2]>b[2]?a:b);
  const [sx,sy]=projectMeshPoint(cam,x+apex[0],y+apex[1],apex[2]);
  const flat=chartHit(x+sx-cam.width/2,y+(sy-cam.height/2)/cam.pitch,id=>cells.has(id));
  assert.notEqual(flat,central.id);
  assert.equal(pickTerrainTile(cam,sx,sy,cells),central.id);
  assert.equal(pickTerrainTile(cam,sx,sy,cells,{isExplored:t=>t!==central}),flat);
  assert.equal(pickTerrainTile(cam,sx,sy,cells,{isOccupied:t=>t===central}),flat);
  cells.delete(central.id);
  const scenery=new Map([[central.id,central]]);
  assert.equal(pickTerrainTile(cam,sx,sy,cells),flat);
  assert.equal(pickTerrainTile(cam,sx,sy,cells,{scenery}),null,'an unplayable ridge occludes the playable hex behind it');
});

test('navigable banks join the water at sea level, retain dry terrain, and never change an unexplored mesh',()=>{
  const dry=tile('hills'),shore={...dry,sharedWaterway:true,shoreEdges:1};
  for(const occupied of [false,true]){
    const opts={occupied,shoreMask:2},mesh=buildTerrainMesh(shore,opts);
    assert.notEqual(fingerprint(mesh),fingerprint(buildTerrainMesh(dry,opts)));
    assert.equal(terrainHeightAt(shore,34,0,occupied),0,'east bank slopes down to its water');
    assert.ok(terrainHeightAt(shore,-32,0,occupied)>0,'opposite hillside keeps its relief');
    assert.equal(terrainHeightAt(shore,0,0,occupied),terrainSurface(dry));
    assert.ok(mesh.vertices.every(Number.isFinite));
  }
  const opposite={...shore,shoreEdges:8};
  assert.notEqual(terrainMeshKey(shore),terrainMeshKey(opposite));
  assert.notEqual(fingerprint(buildTerrainMesh(shore)),fingerprint(buildTerrainMesh(opposite)));
  assert.notEqual(buildDepositMesh(shore,'stone'),buildDepositMesh(dry,'stone'));
  assert.equal(buildTerrainMesh(shore,{unknown:true}),buildTerrainMesh(dry,{unknown:true}));
});

test('close scenery varies across equal-height parcels, stays inside the hex and simplifies at survey zoom',()=>{
  for(const kind of ['urban','forest','coast','plains','ocean']){
    const geometries=new Set(),instances=new Set();
    for(let q=0;q<60;q++){
      const t=tile(kind,q,1),near=buildTerrainMesh(t),far=buildTerrainMesh(t,{detail:false});
      instances.add(near);
      geometries.add(fingerprint(near));
      assert.ok(far.triangleCount<near.triangleCount && far.triangleCount<180,kind);
      for(let i=0;i<near.vertices.length;i+=9){
        const x=Math.abs(near.vertices[i]),y=Math.abs(near.vertices[i+1]);
        assert.ok(x<=W/2 && y<=H/2-x*H/(2*W)+1e-5,kind);
      }
    }
    assert.ok(geometries.size>4,kind+' should vary beyond the four relief profiles');
    assert.equal(instances.size,geometries.size,kind+' should share identical meshes');
  }
});

test('the silver backs and ore crests face the sky under directional light',()=>{
  for(const [name,kind] of [['fish','ocean'],['iron','hills']]){
    const {vertices:v,bounds}=buildDepositMesh(tile(kind),name,false);
    let up=0,down=0;
    for(let i=0;i<v.length;i+=27){
      const top=Math.max(v[i+2],v[i+11],v[i+20]);
      if(top<bounds[5]*.78)continue;
      if(v[i+5]>0)up++;else down++;
    }
    assert.ok(up>0 && up>down,name);
  }
});

test('mineral seams simplify at survey scale without moving their highest outcrop',()=>{
  for(const [kind,id] of [['urban','stone'],['hills','stone'],['hills','iron']]){
    const seen=new Set();
    for(let q=0;q<24;q++)for(let r=0;r<8;r++){
      const t=tile(kind,q,r),close=buildDepositMesh(t,id,true);
      if(seen.has(close))continue;
      seen.add(close);
      const far=buildDepositMesh(t,id,false);
      assert.ok(far.triangleCount<close.triangleCount/2 && close.triangleCount<430);
      assert.equal(far.bounds[5],close.bounds[5]);
      for(const mesh of [close,far]){
        const v=mesh.vertices;
        for(let i=0;i<v.length;i+=9){
          assert.equal(mesh.surfaces[2*i/9],material.stone);
          const x=Math.abs(v[i]),y=Math.abs(v[i+1]);
          assert.ok(x<=W/2 && y<=H/2-x*H/(2*W));
        }
      }
    }
    assert.ok(seen.size>=4);
  }
});

test('a protruding edge of the Brentwood ridge is selectable only when drawn',()=>{
  // LA seed 254. This pixel is outside the base slope at the same pitch.
  const ridge=tile('mountains',12,7),cells=new Map([[ridge.id,ridge]]);
  const [cx,cy]=pos(12,7);
  const cam={cx,cy,width:400,height:400,pitch:.49,yaw:0,scale:3};
  assert.equal(pickTerrainTile(cam,146,120,cells),ridge.id);
  assert.equal(pickTerrainTile(cam,146,120,cells,{isExplored:()=>false}),null);
  assert.equal(pickTerrainTile(cam,146,120,cells,{isOccupied:()=>true}),null);
  assert.equal(pickTerrainTile({...cam,scale:.5},191,200-80/6,cells),null);
});
