import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,applyAction,campaignView,chooseBotActionFromView,combatPreview,getBatteryTargets,UNIT_TYPES} from '../docs/rules.js';
import {batteryOrder,reviewedBatteryTarget} from '../docs/city-defenses.js';
import {rememberVision} from '../docs/vision.js';
import {dossierMarkup} from '../docs/diplomacy-ui.js';
import {influencePanelModel,influencePanelHtml} from '../docs/influence-panel.js';

function battlefield() {
  const state=createGame(['West','Ally','East','South'],'la',{mapSize:'large',seed:21895,teams:[0,0,1,2],simultaneousTeams:true});
  state.units.forEach((unit,i)=>Object.assign(unit,{type:'melee',tile:['8,5','8,6','9,5','16,8'][i],
    moves:2,maxMoves:2,hp:UNIT_TYPES.melee.maxHp,maxHp:UNIT_TYPES.melee.maxHp}));
  // Each civilization still has a founder, so a field skirmish cannot end its campaign.
  state.units.push(...state.units.map(u=>({...u,id:u.id+'-founder',type:'settler',moves:0})));
  for(const p of state.players)p.influence=300;
  delete state.contacts;
  return rememberVision(state);
}
function active(state,seat) {
  const next=structuredClone(state);
  next.turn=seat;
  next.teamPhase={team:next.teams[seat],readySeats:[],orders:next.players.map(()=>2),sequence:next.players.map(()=>0)};
  return next;
}
const contact=(state,seat,rival)=>campaignView(state,seat).intel.diplomacy.find(row=>row.seat===rival);
const buy=(state,seat,target,type)=>applyAction(state,seat,{type,target});
const attack=(state,seat,target)=>applyAction(state,seat,{type:'attack',unit:state.units.find(u=>u.seat===seat).id,tile:target});
const preview=(state,seat,target)=>combatPreview(campaignView(state,seat),state.units.find(u=>u.seat===seat).id,target);

test('quoted mobilization opens at neutral support, respects teams, fog and cooldown, and survives a reload',()=>{
  const state=battlefield(),east=state.units[2].tile,unit=state.units[0];
  const offer=contact(state,0,2).warSupport;
  assert.deepEqual([offer.active,offer.cost,offer.enabled],[false,8,true]);
  assert.equal(contact(state,0,3),undefined);
  for(const target of [0,1,3,98,'2'])assert.throws(()=>buy(state,0,target,'mobilizeWar'),/contacted rival/);
  const unpaid=preview(state,0,east),mobilized=buy(state,0,2,'mobilizeWar');
  assert.equal(mobilized.players[0].influence,292);
  assert.equal(state.players[0].influence,300);
  for(const [a,b] of [[0,2],[1,2],[2,0]])assert.equal(contact(mobilized,a,b).warSupport.support,0);
  assert.equal(contact(mobilized,0,2).warSupport.nextRound,state.round+2);
  assert.match(contact(mobilized,1,2).warSupport.reason,/round 3/);
  assert.throws(()=>buy(mobilized,1,2,'mobilizeWar'),/war status/);
  assert.throws(()=>buy(mobilized,1,2,'rallySupport'),/round 3/);
  assert.throws(()=>buy(active(mobilized,2),2,1,'mobilizeWar'),/war status/);
  const funded=preview(mobilized,0,east);
  assert.equal(unpaid.damage,Math.round(funded.damage*0.95));
  assert.ok(unpaid.damage<funded.damage);
  const restored=JSON.parse(JSON.stringify(mobilized));
  assert.deepEqual(contact(restored,0,2).warSupport,contact(mobilized,0,2).warSupport);
  const result=attack(restored,0,east);
  assert.equal(result.units.find(u=>u.seat===2).hp,restored.units[2].hp-funded.damage);
  assert.equal(result.units.find(u=>u.id===unit.id).hp,unit.hp-funded.retaliation);
  const outsider=campaignView(result,3);
  assert.equal(outsider.wars,undefined);
  assert(!outsider.intel.diplomacy.some(row=>row.warSupport?.active));
  assert(!outsider.log.some(entry=>entry.type==='mobilizeWar'));
});

test('an unannounced strike opens one bilateral war with bounded combat penalties and affordable counterplay',()=>{
  const state=battlefield(),target=state.units[2].tile,original=preview(state,0,target);
  assert.match(original.roleNotes.join(' '),/5%/);
  let s=attack(state,0,target);
  assert.equal(s.units.find(u=>u.seat===2).hp,state.units[2].hp-original.damage);
  assert.equal(contact(s,0,2).warSupport.support,-1);
  assert.equal(contact(s,2,0).warSupport.support,1);
  const rivalTurn=active(s,2);
  const response=buy(rivalTurn,2,0,'rallySupport');
  assert.equal(contact(response,1,2).warSupport.support,-2);
  assert.equal(contact(response,1,2).warSupport.penalty,10);
  s=active(response,2);
  s.round+=2;
  s=buy(s,2,1,'rallySupport');
  assert.equal(contact(s,0,2).warSupport.penalty,15);
  s.round+=2;
  assert.throws(()=>buy(s,2,0,'rallySupport'),/limit/);
  const counter=preview(s,2,state.units[0].tile);
  assert.match(counter.roleNotes.join(' '),/retaliation by 15%/);
  s=active(s,1);
  assert.deepEqual(chooseBotActionFromView(campaignView(s,1),'normal'),{type:'rallySupport',target:2});
  const blocked=structuredClone(s);blocked.players[1].influence=7;
  assert.throws(()=>buy(blocked,1,2,'rallySupport'),/8 influence/);
  const rescued=buy(s,1,2,'rallySupport');
  assert.equal(rescued.players[1].influence,292);
  assert.equal(contact(rescued,0,2).warSupport.penalty,10);
  assert.equal(contact(rescued,0,2).warSupport.nextRound,rescued.round+2);
});

test('city fire matches the reviewed support penalty and a changed damage preview requires a fresh target',()=>{
  const state=battlefield(),tile=state.units[0].tile;
  state.cities.push({id:'battery',name:'Fort',tile,seat:0,hp:100,maxHp:100,population:2,buildings:['walls','modernWalls']});
  const targets=getBatteryTargets(state,0,'battery'),target=targets.find(t=>t.seat===2);
  const shot=batteryOrder(state.cities[0],state.round,target);
  assert.equal(target.damage,30);
  assert.equal(getBatteryTargets(campaignView(state,0),0,'battery').find(t=>t.id===target.id).damage,30);
  const mobilized=buy(state,0,2,'mobilizeWar');
  const fresh=getBatteryTargets(mobilized,0,'battery');
  assert.equal(fresh.find(t=>t.id===target.id).damage,32);
  assert.equal(reviewedBatteryTarget(fresh,shot,state.round),undefined);
  assert.throws(()=>applyAction(mobilized,0,shot),/changed/);
  const fired=applyAction(state,0,shot);
  assert.equal(contact(fired,2,0).warSupport.support,1);
  assert.equal(fired.units.find(u=>u.id===target.id).hp,target.hp-30);
});

test('each era uses the price shown by both language views and old campaigns keep their original combat rules',()=>{
  const initial=battlefield();
  for(const [era,fee] of [[[],8],[['steam'],12],[['radio'],16]]){
    const state=structuredClone(initial);state.players[0].technologies=era;
    const view={state:campaignView(state,0),seat:0},row=contact(state,0,2);
    assert.equal(row.warSupport.cost,fee);
    for(const lang of ['en','zh-CN']){
      const html=dossierMarkup(view,row,null,lang),model=influencePanelModel(view,lang);
      const card=model.cards.find(c=>c.id==='war');
      assert.equal(card.selected.cost,fee);
      assert.equal(card.selected.action.type,'mobilizeWar');
      const name=lang==='en'?'Mobilize and declare war':'动员并宣战';
      assert(html.includes(name) && influencePanelHtml(model,lang).includes(name));
      assert(card.selected.detail.includes('5%'));
    }
    assert.equal(buy(state,0,2,'mobilizeWar').players[0].influence,300-fee);
  }
  const legacy=structuredClone(initial);
  delete legacy.warSupportRules;
  assert.equal(contact(legacy,0,2).warSupport,undefined);
  assert.throws(()=>buy(legacy,0,2,'mobilizeWar'),/contacted rival/);
  const target=legacy.units[2].tile,forecast=preview(legacy,0,target);
  assert(!forecast.roleNotes.some(note=>note.includes('support')));
  const fought=attack(legacy,0,target);
  assert.equal(fought.wars,undefined);
  assert.equal(fought.units.find(u=>u.seat===2).hp,legacy.units[2].hp-forecast.damage);
});

import {roomFixture} from './room-fixture.js';
import {captureRoomOrder} from '../docs/room-turn.js';

test('simultaneous allied declarations produce one debit, one war and a recoverable private receipt',async t=>{
  const api=roomFixture(t);
  const host=await api.call('POST',{op:'create',name:'West',seats:[0,0,1,2].map(team=>({kind:'human',team}))},null,201);
  const code=host.room.code;
  const allied=await api.call('POST',{op:'join',code,name:'Ally'});
  const rival=await api.call('POST',{op:'join',code,name:'East'});
  const outsider=await api.call('POST',{op:'join',code,name:'South'});
  const opening=(await api.launch(code,host.token)).room;
  assert.equal(opening.game.warSupportRules,1);
  const ready=battlefield();
  api.sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?').run(JSON.stringify(ready),code);
  const read=async actor=>(await api.call('GET',{code},actor.token)).room;
  const allies=[host,allied];
  const requests=await Promise.all(allies.map(async actor=>captureRoomOrder(await read(actor),{type:'mobilizeWar',target:2})));
  const replies=await Promise.all(allies.map((actor,i)=>api.request('POST',requests[i],actor.token)));
  assert.deepEqual(replies.map(r=>r.status).sort(),[200,422]);
  const winner=replies.findIndex(r=>r.status===200);
  const views=await Promise.all(allies.map(read));
  assert.deepEqual(views.map(r=>r.game.players[r.you].influence).sort(),[292,300]);
  await api.call('POST',requests[winner],allies[winner].token,409);
  const joined=(await api.call('POST',{op:'join',code,ticket:allies[winner].token,name:'Returning player'})).room;
  assert(joined.orderReceipts.includes(requests[winner].actionId));
  const report=(await read(rival)).game.intel.diplomacy.find(row=>row.seat===winner);
  assert.equal(report.warSupport.active,true);
  assert.equal(report.warSupport.support,0);
  assert(!(await read(outsider)).game.intel.diplomacy.some(row=>row.warSupport?.active));
});
