import test from 'node:test';
import assert from 'node:assert/strict';
import {clipUnoccupiedScenery,drawSiteFoundation} from '../docs/site-foundations.js';
import {renderReliefAtlas} from '../docs/terrain-relief.js';
import {W,H,dX,dY,pos} from '../docs/hex-survey.js';

function brush() {
  const operations=[];
  const g=new Proxy({},{
    get:(target,key)=>target[key]??((...args)=>{operations.push([key,...args]);}),
    set:(target,key,value)=>{target[key]=value;operations.push([key,value]);return true;}
  });
  return {g,operations};
}

function paint(tile,siteKind='works') {
  const {g,operations}=brush();
  drawSiteFoundation(g,tile,siteKind);
  return operations;
}

test('each built terrain has a different physical surface fully clipped to its own selectable hex',()=>{
  const tile={id:'4,3',q:4,r:3};
  const geometries=new Set();
  const initial=[
    ['save'],['translate',...pos(4,3)],['beginPath'],
    ...dX.map((x,i)=>[i?'lineTo':'moveTo',x,dY[i]]),['closePath'],['clip']
  ];
  for(const terrain of ['plains','forest','hills','mountains','urban','coast','ocean']){
    const ink=paint({...tile,terrain});
    assert.deepEqual(ink.slice(0,initial.length),initial,terrain+' must apply the exact picking hex before painting');
    const base=ink[initial.length];
    assert.equal(base[0],'fillStyle');
    assert.match(base[1],/^#[0-9a-f]{6}$/i,'opaque base prevents scenery showing through');
    assert.deepEqual(ink[initial.length+1],['fillRect',-W/2,-H/2,W,H]);
    assert.deepEqual(ink.filter(([key])=>key==='restore'),[['restore']]);
    assert.deepEqual(ink.at(-1),['restore']);
    geometries.add(JSON.stringify(ink.filter(([op])=>['moveTo','lineTo'].includes(op)).slice(6)));
    assert.deepEqual(ink,paint({...tile,terrain,owner:5,resource:'gold',units:['private']}));
  }
  assert.equal(geometries.size,7,'each material must be distinguishable by shapes even without color');
  assert.notDeepEqual(paint({...tile,terrain:'plains'},'farm'),paint({...tile,terrain:'plains'},'works'));
});

test('river works leave room for surveyed channels and natural landscapes keep an unworked surface',()=>{
  const tile={id:'2,4',q:2,r:4,terrain:'ocean'};
  const sea=paint(tile,'harbor'),lake=paint({...tile,waterway:'lake'},'harbor');
  const river=paint({...tile,waterway:'river'},'harbor');
  const hasTimber=ops=>ops.some(([op,ink])=>op==='fillStyle'&&ink==='#675f48');
  assert.ok(hasTimber(sea) && hasTimber(lake));
  assert.equal(hasTimber(river),false);
  assert.equal(hasTimber(paint(tile,'cabrilloTidePools')),false);
  const forest={...tile,terrain:'forest'};
  assert.notDeepEqual(paint(forest,'muirWoods'),paint(forest,'works'));
});

test('a scenery stencil removes exactly the observed developed hexes including neighboring spill',()=>{
  const a={id:'1,0',q:1,r:0},b={id:'1,1',q:1,r:1},known=new Map([[a.id,a],[b.id,b]]);
  const {g,operations}=brush();
  clipUnoccupiedScenery(g,known,new Set(['4,4']),-80,-40,900,700);
  assert.deepEqual(operations,[],'unobserved holdings cannot alter even the clip path');
  clipUnoccupiedScenery(g,known,new Set([a.id,b.id,'4,4']),-80,-40,900,700);
  const hex=({q,r})=>{
    const [x,y]=pos(q,r);
    return [...dX.map((dx,i)=>[i?'lineTo':'moveTo',x+dx,y+dY[i]]),['closePath']];
  };
  assert.deepEqual(operations,[['beginPath'],['rect',-80,-40,900,700],...hex(a),...hex(b),['clip','evenodd']]);
});

test('relief rebuild removes roofs, vegetation, peaks, and landmark shadows at their source',t=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'OffscreenCanvas');
  let latest;
  class Canvas {
    constructor(width,height){this.width=width;this.height=height;latest=brush();}
    getContext(){return latest.g;}
  }
  Object.defineProperty(globalThis,'OffscreenCanvas',{configurable:true,writable:true,value:Canvas});
  t.after(()=>{if(old)Object.defineProperty(globalThis,'OffscreenCanvas',old);else delete globalThis.OffscreenCanvas;});
  const terrain=['urban','forest','mountains'];
  const tiles=terrain.map((name,q)=>({id:q+',0',q,r:0,terrain:name,landmark:'downtown'}));
  const draw=cleared=>{
    const landmarks=[];
    renderReliefAtlas(tiles,{id:'la'},tiles,(_g,tile)=>landmarks.push(tile.id),cleared);
    return {landmarks,ops:latest.operations};
  };
  const open=draw(new Set());
  assert.deepEqual([...open.landmarks].sort(),tiles.map(t=>t.id));
  const partial=draw(new Set([tiles[0].id,'1,1']));
  assert.deepEqual([...partial.landmarks].sort(),tiles.slice(1).map(t=>t.id));
  const built=draw(new Set(tiles.map(t=>t.id)));
  assert.deepEqual(built.landmarks,[]);
  assert.equal(built.ops.filter(([op])=>op==='fill').length,3,'only three opaque soil hexes remain; no old roof, tree, peak or shadow');
  assert.ok(open.ops.filter(([op])=>op==='fill').length>200,'the untouched relief atlas still paints its ordinary scenery');
  assert.deepEqual(open,draw(new Set(['1,1'])),'unobserved structure cannot affect even the cropped relief cache');
});
