import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,campaignView,chooseBotAction,combatPreview,getCityGarrison,getMap,getUnitOptions,migrateGame,UNIT_TYPES} from '../docs/rules.js';
import {createClassicGame} from './classic-game.js';
import {roomFixture} from './room-fixture.js';
import {captureRoomOrder} from '../docs/room-turn.js';

function piece(id,type,seat,tile,hp=UNIT_TYPES[type].maxHp) {
  const {moves,maxHp}=UNIT_TYPES[type];
  return {id,type,seat,tile,hp,maxHp,moves,maxMoves:moves};
}
function siege(cityHp=100) {
  const state=createClassicGame(['Attacker','City','Far shore']);
  const city=state.cities[1],map=getMap(state);
  const ground=map.neighbors(city.tile).filter(id=>!['mountains','ocean'].includes(map.byId[id].terrain));
  assert.ok(ground.length>=2);
  city.hp=cityHp;city.buildings=[];state.victoryMode='standard';state.spectatorReports=[];
  state.units=[piece('foot','melee',0,ground[0]),piece('bow','ranged',0,ground[1])];
  const order=(source,id)=>applyAction(source,0,{type:'attack',tile:city.tile,unit:id});
  const forecast=(source,id)=>combatPreview(source,id,city.tile);
  return {state,city,order,forecast};
}

test('city defenses reflect a real formation’s remaining strength and HP; civilian and idle field unit provide no bonus',()=>{
  const {state,city,forecast}=siege();
  const dry=forecast(state,'foot'),dryShot=forecast(state,'bow');
  state.units.push(piece('worker','builder',1,city.tile),piece('nearby','armor',1,state.units[0].tile));
  assert.equal(getCityGarrison(state,city),null);assert.deepEqual(forecast(state,'foot').damage,dry.damage);
  const guard=piece('guard','armor',1,city.tile);state.units.push(guard);
  for(const hp of [guard.maxHp,Math.floor(guard.maxHp/2),1]){
    guard.hp=hp;
    const ready=getCityGarrison(state,city),bonus=Math.round(.3*UNIT_TYPES.armor.strength*hp/guard.maxHp);
    assert.equal(ready.unit.id,guard.id);assert.equal(ready.defense,bonus);assert.equal(ready.retaliation,bonus);
    const hit=forecast(state,'foot'),shot=forecast(state,'bow');
    assert.equal(hit.siegeStage,'city');assert.equal(hit.defenderId,city.id);
    assert.equal(hit.garrisonDefense,bonus);assert.equal(hit.retaliation,dry.retaliation+bonus);
    assert.equal(hit.damage,Math.max(1,dry.damage-bonus));
    assert.equal(shot.retaliation,0);assert.equal(shot.damage,Math.max(1,dryShot.damage-bonus));
    const [impact]=hit.cityGarrison.filter(entry=>entry.id==='guard');
    assert.equal(impact.hpAfter,Math.max(0,hp-Math.round(hit.damage/4)));
    assert.deepEqual(combatPreview(campaignView(state,0),'foot',city.tile),hit);
  }
  guard.type='melee';guard.hp=guard.maxHp=100;
  assert.equal(forecast(state,'foot').garrisonDefense,13);
});

test('breaching first attacks the city, then the guard; weak melee cannot occupy; ranged can clear and infantry enter',()=>{
  const {state,city,forecast,order}=siege(7);
  const guard=piece('guard','armor',1,city.tile,30),worker=piece('captives','settler',1,city.tile);
  state.units.push(guard,worker);
  let hit=forecast(state,'foot');
  assert.equal(hit.siegeStage,'city');assert.equal(hit.cityHpAfter,1);assert.equal(hit.capture,false);
  const breached=order(state,'foot');assert.equal(breached.cities[1].hp,1);
  assert.equal(breached.units.find(u=>u.id==='guard').hp,28);
  breached.units.push(piece('weak','melee',0,state.units[0].tile,1),piece('scout','scout',0,state.units[0].tile));
  assert.ok(!getUnitOptions(breached,'scout').attacks.includes(city.tile));
  const weak=forecast(breached,'weak');assert.equal(weak.siegeStage,'garrison');assert.equal(weak.defenderId,'guard');
  assert.equal(weak.capture,false);assert.equal(weak.attackerDefeated,true);
  let after=order(breached,'weak');
  assert.equal(after.players[0].pendingCapture,undefined);assert.equal(after.cities[1].hp,1);
  const guarded=after.units.find(u=>u.id==='guard');assert.ok(guarded.hp>0);
  hit=forecast(after,'bow');assert.equal(hit.defeated,true);assert.equal(hit.capture,false);assert.equal(hit.advances,false);
  assert.equal(hit.defenderId,'guard');assert.equal(hit.retaliation,0);
  const beforeWorker=after.units.find(u=>u.id==='captives').hp;
  after=order(after,'bow');assert.ok(!after.units.some(u=>u.id==='guard'));
  assert.equal(after.units.find(u=>u.id==='captives').hp,beforeWorker);
  assert.equal(after.cities[1].seat,1);assert.equal(after.players[0].pendingCapture,undefined);
  after.units.push(piece('relief','melee',0,state.units[0].tile));
  hit=forecast(after,'relief');
  assert.equal(hit.siegeStage,'occupation');assert.equal(hit.capture,true);assert.equal(hit.retaliation,0);
  after=order(after,'relief');assert.equal(after.players[0].pendingCapture.city,city.id);
  assert.equal(after.units.some(u=>u.id==='captives'),false);
  after=applyAction(after,0,{type:'resolveCapture',city:city.id,item:'keep'});
  assert.equal(after.cities[1].hp,1);assert.equal(getCityGarrison(after,after.cities[1]).unit.id,'relief');
});

test('multiple historical armed defenders are fought one at a time; the last melee kill can occupy on the same order',()=>{
  const {state,city,forecast,order}=siege(1);
  state.units.push(piece('shield','armor',1,city.tile,7),piece('second','ranged',1,city.tile,3),piece('crew','builder',1,city.tile));
  let hit=forecast(state,'foot');
  assert.equal(hit.defenderId,'shield');assert.equal(hit.defeated,true);assert.equal(hit.capture,false);
  const first=order(state,'foot');assert.equal(first.units.find(u=>u.id==='foot').tile,state.units[0].tile);
  assert.ok(first.units.some(u=>u.id==='second'));assert.ok(first.units.some(u=>u.id==='crew'));
  first.units.push(piece('second-strike','melee',0,state.units[0].tile));
  hit=forecast(first,'second-strike');
  assert.equal(hit.defenderId,'second');assert.equal(hit.capture,true);assert.equal(hit.advances,true);
  assert.equal(hit.defenderHpAfter,0);assert.equal(hit.cityHpAfter,1);
  assert.deepEqual(chooseBotAction(first),{type:'attack',unit:'second-strike',tile:city.tile});
  const final=order(first,'second-strike');
  assert.deepEqual(final.units.filter(u=>u.tile===city.tile).map(u=>u.id),['second-strike']);
  assert.equal(final.players[0].pendingCapture.city,city.id);
  const report=final.spectatorReports.at(-1);
  assert.equal(report.target.type,'ranged');assert.equal(report.targetLost,true);assert.equal(report.outcome,'occupied');
  assert.equal(report.cityName,city.name);assert.equal(report.siegeStage,'garrison');
});

test('a lone archer can claim a breach next turn across a save, but skipping that turn lets repairs resume',()=>{
  const {state,city,order,forecast}=siege(1);
  const bow=state.units[1];state.units=[bow];
  const nextRound=source=>[0,1,2].reduce((s,seat)=>applyAction(s,seat,{type:'end'}),source);
  const hit=order(state,'bow');
  assert.equal(hit.cities[1].hp,0);assert.equal(hit.players[0].pendingCapture,undefined);
  assert.equal(campaignView(hit,0).cities[1].breach,true);
  const reloaded=migrateGame(JSON.parse(JSON.stringify(hit)));
  const next=nextRound(reloaded);
  assert.equal(next.cities[1].hp,0);assert.equal(next.cities[1].breach,undefined);
  const capture=forecast(next,'bow');
  assert.equal(capture.capture,true);assert.equal(capture.damage,0);assert.equal(capture.advances,false);
  assert.deepEqual(chooseBotAction(next),{type:'attack',unit:'bow',tile:city.tile});
  const occupied=order(next,'bow');
  assert.equal(occupied.units[0].tile,bow.tile);assert.equal(occupied.units[0].hp,bow.hp);
  assert.equal(occupied.players[0].pendingCapture.city,city.id);
  const repaired=nextRound(next);
  assert.equal(repaired.cities[1].hp,20);assert.equal(forecast(repaired,'bow').capture,false);
});

test('both room seats see a breach and the second shooter can claim it only by defeating the guard',async t=>{
  const f=roomFixture(t);
  const host=await f.call('POST',{op:'create',name:'West'},null,201),code=host.room.code;
  const guest=await f.call('POST',{op:'join',code,name:'East'});await f.launch(code,host.token);
  const {state,city}=siege(2);
  state.units[0]=piece('first','ranged',0,state.units[0].tile);
  state.units.push(piece('shield','melee',1,city.tile,8));
  f.sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?').run(JSON.stringify(state),code);
  const read=async token=>(await f.call('GET',{code},token)).room;
  const fire=async (room,unit)=>(await f.call('POST',captureRoomOrder(room,{type:'attack',unit,tile:city.tile}),host.token)).room;
  const open=await fire(await read(host.token),'first');
  assert.equal(open.game.players[0].pendingCapture,undefined);
  for(const {game} of [open,await read(guest.token)]){
    const breached=game.cities.find(c=>c.id===city.id);
    assert.equal(breached.hp,0);assert.equal(breached.breach,true);assert.equal(breached.seat,1);
  }
  const plan=open.game.intel.forecasts.bow[city.tile];
  assert.equal(plan.defenderId,'shield');assert.equal(plan.defenderHpBefore,7);
  assert.equal(plan.capture,true);assert.equal(plan.advances,false);
  const occupied=await fire(open,'bow');
  assert.equal(occupied.game.players[0].pendingCapture.city,city.id);
  assert.equal(occupied.game.units.find(u=>u.id==='bow').tile,state.units[1].tile);
  const journal=(await read(guest.token)).game.intel.battles;
  assert.equal(journal.at(-2).target.hpAfter,0);assert.equal(journal.at(-1).outcome,'occupied');
  assert.equal(journal.at(-1).target.type,'melee');assert.equal(journal.at(-1).targetLost,true);
});

test('room siege forecasts, committed guard HP and retried occupation receipts agree across the two private views',async t=>{
  const f=roomFixture(t);
  const host=await f.call('POST',{op:'create',name:'West'},null,201),code=host.room.code;
  const guest=await f.call('POST',{op:'join',code,name:'East'});await f.launch(code,host.token);
  const {state,city}=siege(1);state.units.push(piece('shield','melee',1,city.tile,8));
  f.sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?').run(JSON.stringify(state),code);
  const read=async token=>(await f.call('GET',{code},token)).room;
  const initial=await read(host.token),hit=initial.game.intel.forecasts.foot[city.tile];
  assert.equal(hit.siegeStage,'garrison');assert.ok(hit.capture);assert.equal(hit.defenderId,'shield');
  const request=captureRoomOrder(initial,{type:'attack',unit:'foot',tile:city.tile});
  const {room}=await f.call('POST',request,host.token);
  await f.call('POST',request,host.token,409);
  const recovered=await read(host.token);assert.equal(recovered.revision,room.revision);
  assert.ok(recovered.orderReceipts.includes(request.actionId));
  assert.equal(room.game.players[0].pendingCapture.city,city.id);
  assert.ok(!room.game.units.some(u=>u.id==='shield'));
  const victim=await read(guest.token),journal=victim.game.intel.battles.at(-1);
  assert.equal(journal.retaliation,hit.retaliation);assert.equal(journal.target.hpAfter,hit.defenderHpAfter);
  assert.equal(journal.cityName,city.name);assert.equal(journal.outcome,'occupied');
  assert.equal(victim.game.players[0].pendingCapture,undefined);
});
