import assert from 'node:assert/strict';
import test from 'node:test';
import {planCityLabels,paintCityLabels,cityLabelAt,boxesOverlap} from '../docs/city-labels.js';
import {chartViewport} from '../docs/hex-survey.js';
import {applyAction,campaignView,getMap,getUnitOptions} from '../docs/rules.js';
import {createClassicGame} from './classic-game.js';

const tile='8,7';
const byId=new Map(getMap('la').tiles.map(t=>[t.id,t]));
const city={tile,name:'Harbor',hp:0,maxHp:185,seat:1};
const guard={id:'g',tile,type:'scout',seat:1,hp:1};
const builder={id:'b',tile,type:'builder',seat:1,hp:10};
const measure=t=>Array.from(t).length*7;
function plan(options){
  return planCityLabels({cities:[city],byId,project:()=>[160,100],view:chartViewport(320,200),
    scale:1,unitBoxes:[],measure,...options});
}
function painted(marks,scale=1){
  const words=[];
  const brush=new Proxy({
    measureText:t=>({width:measure(t)}),
    fillText:(text,x,y,w)=>words.push({text,x,y,w})
  },{get:(o,k)=>o[k]??(()=>{})});
  paintCityLabels(brush,marks,scale,()=>'#eee');
  return words;
}

test('breached city label follows actual entry rules as each slot clears, then switches to occupation',()=>{
  const s=createClassicGame(['West','East','North']);
  Object.assign(s.cities[1],{tile,hp:0});
  const attacker={id:'a',type:'melee',seat:0,tile:'7,7',hp:100,maxHp:100,moves:2,maxMoves:2};
  for(const [residents,status,zh,canEnter] of [
    [[builder,guard],'Garrison holds','仍有驻军',false],
    [[builder],'Civilian blocks','平民阻挡',false],
    [[], 'Open to capture','可进城占领',true]
  ]){
    s.units=[attacker,...residents];
    const v=campaignView(s,0);
    assert.equal(getUnitOptions(v,'a').moves.includes(tile),canEnter);
    const opts={cities:v.cities.filter(c=>c.tile===tile),units:v.units,visible:new Set(v.intel.visible)};
    assert.ok(painted(plan(opts)).some(w=>w.text===status));
    assert.ok(painted(plan({...opts,lang:'zh-CN'})).some(w=>w.text===zh));
  }
  const occupied=applyAction(s,0,{type:'move',unit:'a',tile});
  assert.equal(occupied.cities[1].occupiedBy,0);
  assert.equal(plan({cities:[occupied.cities[1]],units:occupied.units})[0].breach.text,'Occupied');
  const kept=applyAction(occupied,0,{type:'resolveCapture',city:occupied.cities[1].id,item:'keep'});
  assert.equal(plan({cities:[kept.cities[1]],units:kept.units})[0].breach,null);
});

test('no label in remembered terrain and no claim of an open city when units are unavailable',()=>{
  assert.deepEqual(plan({units:[guard],visible:new Set(['7,7'])}),[]);
  assert.equal(plan({})[0].breach,null);
  assert.equal(plan({units:[{...guard,hp:0},{...builder,tile:'7,7'}]})[0].breach.text,'Open to capture');
});

test('compact and crowded city plates retain status, capture HP, repair countdown and picking bounds',()=>{
  for(const crowded of [false,true]){
    const scale=.35,unitBoxes=crowded?[[0,0,320,200]]:[[138,64,182,91]];
    const marks=plan({scale,cities:[{...city,occupationHarvests:2}],unitBoxes,units:[guard]});
    const [m]=marks,bounds=crowded?m.hpBox:m.box;
    assert.ok(bounds);
    if(!crowded)assert.ok(!boxesOverlap(bounds,unitBoxes[0],2));
    const [l,t,r,b]=bounds,words=painted(marks,scale);
    for(const label of ['Guarded','0/185','2']){
      const w=words.find(w=>w.text===label);
      assert.ok(w && w.x>=l && w.x<=r && w.y>=t && w.y<=b,label);
      if(label==='Guarded')assert.ok(w.w>=measure(label));
    }
    const model={cityTiles:new Set([tile]),attackTiles:[],moveTiles:[]};
    assert.equal(cityLabelAt(marks,(l+r)/2,b-1,null,model),tile);
  }
});
