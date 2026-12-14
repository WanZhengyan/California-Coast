import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import test from 'node:test';
import {UNIT_TYPES} from '../docs/rules.js';
import {buildUnitMesh,unitMeshKinds} from '../docs/unit-meshes.js';

const factions=['#93b5c8','#d8a975'];
const positions=mesh=>mesh.vertices.filter((_,i)=>i%9<3);
const fingerprint=values=>createHash('sha256').update(Buffer.from(values.buffer,values.byteOffset,values.byteLength)).digest('hex');

test('all catalog units, barbarian patrols and camps have distinct miniature geometry',()=>{
  const liveKinds=[...Object.keys(UNIT_TYPES),'troopTransport','civilTransport','camp','lookout','raider'];
  assert.deepEqual([...unitMeshKinds].sort(),liveKinds.sort());
  const shapes=new Set();
  for(const kind of liveKinds) {
    const model=buildUnitMesh(kind,factions[0]);
    assert.ok(model.vertices.every(Number.isFinite),kind);
    const [x0,y0,z0,x1,y1,z1]=model.bounds;
    assert.ok(x1-x0>6 && y1-y0>5 && z1-z0>7,kind+' has visible front, flank and height');
    assert.ok(x1-x0<40 && y1-y0<30 && z0>=-.01 && z1<42,kind+' fits the gameplay tile and unit header');
    const shape=fingerprint(positions(model));
    assert.ok(!shapes.has(shape),kind+' has its own silhouette');
    shapes.add(shape);
    const other=buildUnitMesh(kind,factions[1]);
    assert.equal(shape,fingerprint(positions(other)),kind+' keeps its form across factions');
    assert.notEqual(fingerprint(model.vertices),fingerprint(other.vertices),kind+' includes faction livery');
  }
});

test('old unit keys preserve their miniatures and marching changes the pose without moving the base',()=>{
  for(const [old,current] of [['horseman','cavalry'],['guard','melee'],['archer','ranged']]) {
    assert.equal(fingerprint(buildUnitMesh(old).vertices),fingerprint(buildUnitMesh(current).vertices));
  }
  assert.equal(buildUnitMesh('missing'),null);
  for(const kind of ['scout','cavalry','melee','skirmisher']) {
    const left=buildUnitMesh(kind,factions[0],-1),right=buildUnitMesh(kind,factions[0],1);
    assert.notEqual(fingerprint(positions(left)),fingerprint(positions(right)));
    assert.equal(left.bounds[2],right.bounds[2]);
  }
});

test('painted figures and decks stay within the map mesh budget across marching poses',()=>{
  // A single formation can recur across a crowded late-game map. Count the
  // card geometry once per type, with separate limits for the crew and wagon.
  let bytes=0;
  for(const kind of unitMeshKinds){
    const model=buildUnitMesh(kind,factions[0]);
    bytes+=model.vertices.byteLength;
    const limit=kind==='settler'?1700:kind==='cannon'?1100:1000;
    assert.ok(model.triangleCount<=limit,kind+' per-instance triangle budget');
    for(const pose of [-1,1]){
      const animated=buildUnitMesh(kind,factions[0],pose);
      assert.equal(animated.triangleCount,model.triangleCount,kind+' keeps the same surface count in motion');
      assert.ok(animated.vertices.every(Number.isFinite),kind+' finite vertices in motion');
    }
  }
  assert.ok(bytes<=2*1024*1024,'one full set of unit models fits in 2 MiB');
});
