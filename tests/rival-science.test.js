import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,campaignView,createGame,migrateGame} from '../docs/rules.js';
import {rememberVision} from '../docs/vision.js';
import {rivalScienceAlert,victoryPanel} from '../docs/victory-panel.js';
import {FUTURE_TECH_IDS,scienceProgress} from '../docs/victory-rules.js';
import {CIVILIZATIONS} from '../docs/civilizations.js';
import {galleryGame} from '../lib/room-gallery.js';

function campaign(options={}) {
  const state=createGame(['A','B','C','D'],'la',{seed:931,teams:[0,0,1,2],...options});
  state.units.forEach((unit,i)=>{unit.tile=['8,6','2,5','15,8','11,12'][i]});
  delete state.contacts;
  delete state.exploration;
  return rememberVision(state);
}
const advance=(state,seat,n=4)=>{state.players[seat].technologies=['rocketry',...FUTURE_TECH_IDS.slice(0,n)]};
const signal=(state,seat=0)=>rivalScienceAlert(campaignView(state,seat),seat);

test('the alarm starts on completing four discoveries, survives a reload, and ends on victory',()=>{
  for(const victoryMode of ['standard','science']){
    let state=campaign({victoryMode});
    state.units[2].tile='9,6';
    state=applyAction(state,0,{type:'found',unit:state.units[0].id});
    advance(state,0,3);
    assert.equal(signal(state,2),null);
    state.players[0].science=1350;
    state=applyAction(state,0,{type:'research',item:'planetaryEngineering'});
    assert.deepEqual(signal(state,2).seats,[0]);
    assert.equal(signal(state,0),null);
    assert.equal(signal(state,1),null);
    delete state.futureCouncil;
    state=migrateGame(JSON.parse(JSON.stringify(state)));
    state.log=[];
    state.units.find(u=>u.seat===2).tile='15,8';
    assert.deepEqual(signal(state,2).seats,[0]);
    state.players[0].science=2025;
    state=applyAction(state,0,{type:'research',item:'interstellarNavigation'});
    assert.equal(state.victoryReason,'science');
    assert.equal(signal(state,2),null);
  }
});

test('only met rivals qualify, using shared sight and individual discoveries without leaking research',()=>{
  const state=campaign();
  advance(state,0);advance(state,1);advance(state,2);advance(state,3,3);
  assert.equal(signal(state),null);
  state.units[2].tile='3,5'; // ally sees a rival already at the threshold
  state.units[3].tile='9,6';
  state.players[2].science=1831;
  state.players[2].research='interstellarNavigation';
  const view=campaignView(state,0);
  assert.deepEqual(view.intel.scienceRivals,[2]);
  assert.deepEqual(signal(state,1).seats,[2]);
  assert.equal(scienceProgress(view,2),null);
  for(const key of ['technologies','research','science','score'])assert.ok(!(key in view.players[2]));
  assert.doesNotMatch(JSON.stringify(view.intel),/1831|planetaryEngineering|interstellarNavigation/);
  advance(state,3);
  const both=campaignView(state,0);
  const en=rivalScienceAlert(both,0),zh=rivalScienceAlert(both,0,'zh-CN');
  assert.deepEqual(en.seats,[2,3]);
  assert.equal(en.label,'Rival 4/5');
  assert.equal(zh.label,'对手 4/5');
  for(const seat of en.seats){
    const civ=CIVILIZATIONS[state.players[seat].faction];
    assert.ok(en.title.includes(civ.name));assert.ok(zh.title.includes(civ.nameZh));
  }
  assert.match(victoryPanel(both,0,String),/Rival science alert.*4\/5 Future technologies complete/);
  assert.match(zh.title,/星际导航/);
  state.players[2].eliminated=true;
  assert.deepEqual(signal(state).seats,[3]);
  state.players[3].eliminated=true;
  assert.equal(signal(state),null);
});

test('conquest, legacy contests, spectators, eliminated seats and old servers have no rival warning',()=>{
  for(const options of [{victoryMode:'conquest'},{legacyVictory:true},{}]){
    const state=campaign(options);
    state.units[2].tile='9,6';
    advance(state,2);
    const view=campaignView(state,0);
    if(options.legacyVictory || options.victoryMode==='conquest'){
      assert.equal(view.intel.scienceRivals,undefined);
      assert.equal(rivalScienceAlert(view,0),null);
    }else{
      assert.deepEqual(view.intel.scienceRivals,[2]);
      assert.equal(rivalScienceAlert(view,1),null);
      assert.equal(rivalScienceAlert(galleryGame(state,[0]),0),null);
      delete view.intel.scienceRivals;
      assert.equal(signal(view),null);
      state.players[0].eliminated=true;
      assert.equal(signal(state),null);
    }
  }
});
