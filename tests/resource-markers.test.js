import assert from 'node:assert/strict';
import test from 'node:test';
import {resourceMarkers,paintResourceMarkers,resourceMarkerAt} from '../docs/resource-markers.js';
import {RESOURCES} from '../docs/resources.js';
import {pos} from '../docs/hex-survey.js';
import {translate} from '../docs/i18n.js';

const tiles=Object.keys(RESOURCES).map((resource,q)=>({id:q+',1',q,r:1,resource}));
const first=tiles[0].id;
const origin=pos(tiles[0].q,1);
const screen=[-900,-900,900,900];
function chart(){
  return {
    board:Object.fromEntries(tiles.map(t=>[t.id,{resource:t.resource}])),
    byId:new Map(tiles.map(t=>[t.id,t])),showResources:true,
    pitch:.71,moveTiles:[],attackTiles:[]
  };
}
const project=(x,y)=>[x,y];
const plan=(model,scale=1,boxes=[])=>resourceMarkers(model,tiles,scale,project,boxes,screen);

test('all six resources remain identifiable after building and only charted holdings get icons',()=>{
  const model=chart();
  assert.equal(tiles.length,6);
  assert.deepEqual(plan({...model,showResources:false}),[]);
  for(const tile of tiles)model.board[tile.id].improvement=RESOURCES[tile.resource].improvement;
  assert.deepEqual(plan(model).map(m=>m.resource),Object.keys(RESOURCES));
  model.fog={explored:new Set([first,tiles[1].id,tiles[2].id]),visible:new Set([first])};
  delete model.board[tiles[2].id].resource;
  assert.deepEqual(plan(model).map(m=>[m.id,m.memory]),[[first,false],[tiles[1].id,true]]);
  assert.equal(translate('Resource icons','zh-CN'),'资源图标');
});

test('marker discs remain in their own hex as the map turns, with small dots at regional zoom',()=>{
  for(const pitch of [.5,.71,1])for(const scale of [.36,.65,1,2,3]){
    const model={...chart(),pitch};
    for(let direction=0;direction<12;direction++){
      const angle=direction*Math.PI/6,c=Math.cos(angle),s=Math.sin(angle);
      const rotate=(x,y)=>[c*x-s*y,s*x+c*y];
      const marks=resourceMarkers(model,tiles,scale,rotate,[],screen);
      assert.equal(marks.length,6);
      for(const m of marks){
        const tile=model.byId.get(m.id);
        const [x,y]=rotate(...pos(tile.q,tile.r));
        assert.ok(Math.hypot(m.x-x,m.y-y)+m.radius/(pitch*scale)<=32.01);
        if(scale>=1)assert.ok(m.radius>=10);
        if(scale===.36 && pitch===.5)assert.ok(m.radius<6.8);
      }
    }
  }
  const dots=plan({...chart(),pitch:.5},.36);
  const fills=new Set();
  const brush={save(){},restore(){},translate(){},scale(){},beginPath(){},ellipse(){},fill(){fills.add(this.fillStyle);}};
  paintResourceMarkers(brush,dots,.36,.5);
  assert.equal(fills.size,7,'each resource keeps its own color and shares one outline');
});

test('unit plates, city names, route endpoints, settlement flags and work selections keep their space',()=>{
  const model=chart(),[x,y]=origin;
  const initial=plan(model)[0];
  assert.ok(initial.x>x);
  const plate=[x+3,y-23,x+35,y+25];
  const shifted=plan(model,1,[plate])[0];
  assert.equal(shifted.id,first);
  assert.ok(shifted.x+shifted.radius<plate[0]);
  assert.equal(plan(model,1,[[x-34,y-38,x+34,y+38]]).some(m=>m.id===first),false);
  model.settlementSites={now:[first]};
  model.moveTiles=[first];
  model.previewPath=[tiles[1].id,first];
  const endpoint=plan(model,1.65).find(m=>m.id===first);
  assert.ok(endpoint && endpoint.x>=x);
  assert.ok(Math.hypot(endpoint.x-x,(endpoint.y-y-4)*model.pitch)>endpoint.radius/1.65+5.4);
  model.workSelection=first;
  assert.ok(!plan(model).some(m=>m.id===first));
});

test('a tilted resource sign picks its visible disc, leaving the corners to the terrain',()=>{
  const sign={x:40,y:60,radius:8};
  for(const pitch of [.5,1])for(const scale of [.5,2]){
    const pick=(dx,dy)=>resourceMarkerAt([sign],40+dx/scale,60+dy/(scale*pitch),scale,pitch);
    assert.equal(pick(0,-8),sign);
    assert.equal(pick(8,0),sign);
    assert.equal(pick(6,6),undefined);
    assert.equal(pick(0,9),undefined);
  }
});
