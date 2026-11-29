import assert from 'node:assert/strict';
import test from 'node:test';
import {BUILDINGS} from '../docs/rules.js';
import {SCENIC_WORKS} from '../docs/scenic-works.js';
import {WORLD_WONDERS} from '../docs/wonders.js';
import {CITY_BUILDING_IDS,drawCityBuilding} from '../docs/city-building-art.js';
import {drawCivicBuilding} from '../docs/construction-art.js';

// Record geometry only. Color, faction and object names cannot distinguish two
// buildings that accidentally use the same drawing. Ellipses include their radii.
function sketch(draw){
  const paths=[],xs=[],ys=[];
  let balance=0,scale=1;
  const ctx=new Proxy({}, {set(){return true;},get(_,method){return (...args)=>{
    if(method==='save')balance++;
    if(method==='restore')balance--;
    if(method==='scale')scale*=args[0];
    if(method==='ellipse'){
      const [x,y,rx,ry]=args;
      xs.push((x-rx)*scale,(x+rx)*scale);ys.push((y-ry)*scale,(y+ry)*scale);
    }else if(['moveTo','lineTo','bezierCurveTo','quadraticCurveTo'].includes(method)){
      for(let n=0;n<args.length;n+=2){xs.push(args[n]*scale);ys.push(args[n+1]*scale);}
    }else return;
    paths.push([method,...args]);
  };}});
  assert.equal(draw(ctx),true);assert.equal(balance,0);
  return {geometry:JSON.stringify(paths),width:Math.max(...xs)-Math.min(...xs),height:Math.max(...ys)-Math.min(...ys)};
}

test('the ordinary catalog, municipal hall and defenses each have dedicated parcel-scale geometry',()=>{
  const expected=Object.keys(BUILDINGS).filter(id=>!Object.hasOwn(SCENIC_WORKS,id) && !Object.hasOwn(WORLD_WONDERS,id));
  assert.deepEqual([...CITY_BUILDING_IDS].sort(),expected.sort());
  const seen=new Set();
  for(const id of [...expected,'cityCenter']){
    const direct=sketch(ctx=>drawCityBuilding(ctx,id,0,0,'#888'));
    assert.ok(direct.width>=37 && direct.height>=18,id+' should fill a visible part of a hex');
    assert.ok(!seen.has(direct.geometry),id+' needs distinct architecture');
    seen.add(direct.geometry);
    assert.equal(sketch(ctx=>drawCivicBuilding(ctx,id,0,0,'#fff')).geometry,direct.geometry,id+' uses the same model at every entrance');
    const far=sketch(ctx=>drawCityBuilding(ctx,id,0,0,'#888',.65));
    assert.ok(far.width>=24 && far.height>=11.5,id+' needs a legible far silhouette');
  }
  const untouched={save:()=>assert.fail('unknown IDs must not paint')};
  for(const id of ['unknown','constructor','__proto__'])assert.equal(drawCityBuilding(untouched,id,0,0,'red'),false);
});
