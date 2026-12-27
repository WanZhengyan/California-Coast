import test from 'node:test';
import assert from 'node:assert/strict';
import {W,H} from '../docs/hex-survey.js';
import {material} from '../docs/surface-light.js';
import {terrainFaces,buildTerrainMesh,terrainHeightAt} from '../docs/terrain-meshes.js';

test('ridge profiles retain their pick surface and silhouette at survey scale',()=>{
  for(const terrain of ['hills','mountains']){
    const profiles=new Set();
    for(let q=0;q<64;q++){
      const tile={terrain,q,r:3},faces=terrainFaces(tile);
      if(profiles.has(faces))continue;
      profiles.add(faces);
      const full=buildTerrainMesh(tile),survey=buildTerrainMesh(tile,{detail:false});
      assert.ok(survey.triangleCount<180);
      assert.deepEqual(survey.vertices.subarray(0,faces.length*27),full.vertices.subarray(0,faces.length*27));
      for(const [a,b,c] of faces){
        const [x,y,z]=a.map((v,i)=>(v+b[i]+c[i])/3);
        assert.ok(Math.abs(terrainHeightAt(tile,x,y)-z)<1e-6);
        assert.ok(Math.max(a[2],b[2],c[2])<=44,'ray travel bounds include the tallest summit');
      }
    }
    assert.equal(profiles.size,8);
  }
});

test('grass, foothills and granite fade to the same soil at their shared edges',()=>{
  const colors=new Set();
  for(const terrain of ['forest','hills','mountains','plains']){
    const tile={terrain,q:2,r:4},mesh=buildTerrainMesh(tile);
    const v=mesh.vertices,end=terrainFaces(tile).length*27;
    for(let i=0;i<end;i+=9){
      if(v[i+2]===0)colors.add(v.subarray(i+6,i+9).join(','));
    }
  }
  assert.equal(colors.size,1);
});

test('sand and outcrops at every tidal inlet stay inside the surveyed hex',()=>{
  let rocks=0;
  for(let shoreEdges=1;shoreEdges<=63;shoreEdges++){
    const tile={terrain:'coast',q:shoreEdges,r:2,sharedWaterway:true,shoreEdges};
    const {vertices:v,surfaces}=buildTerrainMesh(tile);
    for(let i=0;i<v.length;i+=9){
      const x=Math.abs(v[i]),y=Math.abs(v[i+1]);
      assert.ok(x<=W/2 && y<=H/2-x*H/(2*W)+1e-5);
      if(surfaces[2*i/9]===material.stone)rocks++;
    }
    const graded=buildTerrainMesh(tile,{occupied:true}).surfaces;
    for(let i=0;i<graded.length;i+=2)assert.ok(graded[i]!==material.stone && graded[i]!==material.foliage);
  }
  assert.ok(rocks>0);
});

test('every granite profile remains single-valued across shoreline cuts',()=>{
  // A folded triangle can paint a cliff above a different selection surface.
  // Exercise each of the eight profiles against all 64 bank masks.
  for(let mask=0;mask<64;mask++){
    const seen=new Set();
    for(let q=0;q<64;q++){
      const tile={terrain:'mountains',q,r:3,sharedWaterway:true,shoreEdges:mask};
      const faces=terrainFaces(tile);
      if(seen.has(faces))continue;
      seen.add(faces);
      let area=0;
      for(const [a,b,c] of faces){
        const cross=(b[0]-a[0])*(c[1]-a[1])-(c[0]-a[0])*(b[1]-a[1]);
        assert.ok(cross>=0,'overlapping slope at '+q+' mask '+mask);
        area+=cross/2;
      }
      assert.ok(Math.abs(area-W*H*.75)<1e-6,'relief and bank should cover exactly one hex');
    }
    assert.equal(seen.size,8);
  }
});
