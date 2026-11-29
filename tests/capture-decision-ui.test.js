import test from 'node:test';
import assert from 'node:assert/strict';
import {capacityLabel,captureDecisionBody,parcelCityLabel} from '../docs/capture-decision-ui.js';
import {applyAction,createGame,campaignView,getMap} from '../docs/rules.js';
import {turnButtonState} from '../docs/turn-button.js';
import {spectatorNotice} from '../docs/spectator-board.js';
import {galleryActionKind} from '../docs/spectator-actions.js';
import {translate} from '../docs/i18n.js';

const report={city:'c8',population:9,keptPopulation:4,heldTiles:11,retainedTiles:6,foundingTiles:2,limit:7,count:5,canKeep:true,penalty:{gold:4,influence:3,turns:3}};
test('capture comparison gives exact territory, population, penalty, slots and an explicit destructive confirmation',()=>{
  const en=captureDecisionBody(report,'A & B','en');
  assert.match(en,/A &amp; B/);
  assert.match(en,/<td>9<\/td><td>4<\/td><td>0<\/td>/);
  assert.match(en,/5 tiles gained through natural growth will become neutral/);
  assert.match(en,/5 \/ 7 → 6 \/ 7/);
  assert.match(en,/next 3 turns, you lose 4 gold and 3 influence per turn/);
  assert.doesNotMatch(en,/data-disposition="confirm"/);
  const zh=captureDecisionBody({...report,count:7,penaltyPercentAfterKeep:10},'旧金山','zh-CN');
  assert.doesNotMatch(zh,/data-disposition="keep" disabled/);
  assert.match(zh,/全境.*科研和文化.*10%/);
  assert.match(zh,/建城时的领土（2 格）/);
  assert.match(captureDecisionBody(report,'城','zh-CN',true),/确认夷平/);
  assert.match(captureDecisionBody(report,'城','zh-CN',true),/返回选择/);
  assert.equal(capacityLabel({used:5,limit:7},'zh-CN'),'城市容量 · 5 / 7');
});

test('inspected parcels distinguish sibling cities and preserve custom names, without guessing hidden rivals',()=>{
  const map={byId:{a:{name:'Old Center'},b:{name:'New Center'}}};
  const state={board:{p:{owner:0,cityId:'a'},q:{owner:1,cityId:'r'},z:{owner:null}},cities:[{id:'a',tile:'a',seat:0,name:'A · 北'},{id:'b',tile:'b',seat:0,name:'B'}],intel:{seat:0}};
  assert.equal(parcelCityLabel(state,map,'p',0,'zh-CN'),'所属城市 · A · 北');
  assert.match(parcelCityLabel(state,map,'p',0,'en',state.cities[1]),/belongs to A · 北.*belonging to B/);
  assert.equal(parcelCityLabel(state,map,'q',0,'en'),'');
  assert.equal(parcelCityLabel(state,map,'z',0,'en'),'');
});

test('an occupying player gets the exclusive turn prompt; witnessed outcomes expose only the public city and action',()=>{
  let state=createGame(['West','East'],'la',{seed:204});
  state=applyAction(state,0,{type:'found',unit:state.units.find(u=>u.seat===0&&u.type==='settler').id});
  const city=state.cities[0];
  state.players[0].pendingCapture={city:city.id,from:1,population:5,heldTiles:7,retainedTiles:3};
  city.seat=1;city.occupiedBy=0;
  const view=campaignView(state,0), own={state:view,mode:'online',room:{phase:'playing'},seat:0};
  for(const [lang,label] of [['en','Decide city’s fate'],['zh-CN','决定城市去留']]){
    const task=turnButtonState(own,lang);
    assert.equal(task.kind,'capture');
    assert.equal(task.label,label);
    assert.match(task.title,new RegExp(translate(city.name,lang)));
  }
  assert.notEqual(turnButtonState({...own,seat:1,state:campaignView(state,1)},'en').kind,'capture');
  const event={type:'raze',seat:0,round:1,tile:city.tile,city:city.id,from:1,cityName:'San <X>'};
  assert.equal(galleryActionKind(event),'highlight');
  assert.deepEqual([spectatorNotice(state,event,'en').title,spectatorNotice(state,event,'zh-CN').detail],['City razed','San <X>']);
});
