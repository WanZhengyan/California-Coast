import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,campaignView,chooseBotAction,combatPreview,getCityGarrison,getMap,getMovePath,getUnitOptions,migrateGame,UNIT_TYPES} from '../docs/rules.js';
import {createClassicGame} from './classic-game.js';
import {roomFixture} from './room-fixture.js';
import {captureRoomOrder} from '../docs/room-turn.js';

function piece(id,type,seat,tile,hp=UNIT_TYPES[type].maxHp) {
  const {moves,maxHp}=UNIT_TYPES[type];
  return {id,type,seat,tile,hp,maxHp,moves,maxMoves:moves};
}
function siege(cityHp=100,players=['Attacker','City','Far shore']) {
  const state=createClassicGame(players);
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
    for(const strike of [hit,shot]){
      const loss=Math.round(strike.damage/4);
      assert.deepEqual(strike.cityGarrison.map(g=>[g.id,g.hpAfter]),[
        ['worker',UNIT_TYPES.builder.maxHp-loss],['guard',Math.max(0,hp-loss)]
      ]);
    }
    assert.deepEqual(combatPreview(campaignView(state,0),'foot',city.tile),hit);
  }
  guard.type='melee';guard.hp=guard.maxHp=100;
  assert.equal(forecast(state,'foot').garrisonDefense,13);
});

test('the strongest effective defender protects the city and each hit recalculates the bonus',()=>{
  const {state,city,forecast,order}=siege();
  state.units[0]=piece('first','ranged',0,state.units[0].tile);
  const militia=piece('militia','melee',1,city.tile);
  const worker=piece('worker','builder',1,city.tile);
  state.units.push(militia,worker);
  const first=forecast(state,'first');
  assert.equal(first.garrisonDefense,13);
  assert.equal(first.damage,22);
  const hit=order(state,'first');
  assert.equal(hit.cities[1].hp,78);
  assert.equal(hit.units.find(u=>u.id==='militia').hp,94);
  assert.equal(hit.units.find(u=>u.id==='worker').hp,worker.hp-6);
  const next=forecast(hit,'bow');
  assert.equal(next.garrisonDefense,12);assert.equal(next.damage,23);
  // Historical stacks receive just one bonus, using current HP rather than nominal strength.
  const armor=piece('armor','armor',1,city.tile,1);
  state.units.push(armor);
  assert.equal(forecast(state,'first').garrisonDefense,13);
  armor.hp=armor.maxHp;
  assert.equal(getCityGarrison(state,city).unit.id,'armor');
  assert.equal(forecast(state,'first').garrisonDefense,Math.round(.3*UNIT_TYPES.armor.strength));
});

test('breach damage is capped by remaining city HP, then occupants fight as on the same field tile',()=>{
  const {state,city,forecast,order}=siege(7);
  const guard=piece('guard','armor',1,city.tile,30),worker=piece('civilian','settler',1,city.tile,15);
  state.units.push(guard,worker);
  const hit=forecast(state,'foot');
  assert.equal(hit.siegeStage,'city');assert.equal(hit.cityHpAfter,0);assert.equal(hit.capture,false);
  const breached=order(state,'foot');
  assert.equal(breached.cities[1].hp,0);assert.equal(breached.cities[1].seat,1);
  assert.equal(breached.units.find(u=>u.id==='guard').hp,28);
  assert.equal(breached.units.find(u=>u.id==='civilian').hp,13);
  const map=getMap(state);
  const free=map.neighbors(city.tile).filter(tile=>!state.units.some(u=>u.tile===tile) &&
    !['mountains','ocean'].includes(map.byId[tile].terrain));
  breached.units.push(piece('weak','melee',0,free[0],1),piece('scout','scout',0,free[1]));
  const cities=breached.cities.filter(c=>c.id!==city.id);
  for(const id of ['foot','bow','scout']){
    const source=structuredClone(breached);
    source.units.find(u=>u.id===id).moves=1;
    const fight=forecast(source,id),outdoors=forecast({...source,cities},id);
    assert.equal(fight.siegeStage,'garrison');assert.equal(fight.defenderId,'guard');
    assert.deepEqual(fight.cityGarrison,[]);
    assert.equal(fight.damage,outdoors.damage);assert.equal(fight.retaliation,outdoors.retaliation);
    assert.equal(fight.capture,false);assert.equal(fight.advances,false);
    assert.deepEqual(combatPreview(campaignView(source,0),id,city.tile),fight);
  }
  const weak=forecast(breached,'weak');assert.equal(weak.attackerDefeated,true);assert.equal(weak.capture,false);
  const after=order(breached,'weak');
  assert.equal(after.players[0].pendingCapture,undefined);assert.equal(after.cities[1].hp,0);
  const shot=forecast(after,'bow');
  assert.equal(shot.defeated,true);assert.equal(shot.capture,false);assert.equal(shot.advances,false);
  const cleared=order(after,'bow');
  assert.ok(!cleared.units.some(u=>u.id==='guard'));
  assert.equal(cleared.units.find(u=>u.id==='civilian').hp,13);
  assert.equal(cleared.cities[1].seat,1);assert.equal(cleared.players[0].pendingCapture,undefined);
  assert.ok(!getUnitOptions(cleared,'scout').moves.includes(city.tile));
  assert.equal(forecast(cleared,'scout').defenderId,'civilian');
});

test('when the breach also defeats everyone inside, only a surviving melee attacker advances',()=>{
  for(const [id,hp,enters] of [['foot',100,true],['foot',1,false],['bow',80,false]]){
    const {state,city,forecast,order}=siege(10);
    const attacker=state.units.find(u=>u.id===id);
    attacker.hp=hp;
    state.units.push(piece('guard','melee',1,city.tile,3),piece('worker','builder',1,city.tile,2));
    const hit=forecast(state,id);
    assert.equal(hit.damage,10);
    assert.deepEqual(hit.cityGarrison.map(g=>[g.hpBefore,g.hpAfter]),[[3,0],[2,0]]);
    assert.equal(hit.capture,enters);assert.equal(hit.advances,enters);
    const next=order(state,id);
    assert.deepEqual(next.units.filter(u=>u.tile===city.tile).map(u=>u.id),enters?[id]:[]);
    assert.equal(next.players[0].pendingCapture?.city,enters?city.id:undefined);
    assert.equal(next.cities[1].hp,enters?1:0);
    if(id==='bow'){
      assert.equal(next.units.find(u=>u.id===id).tile,attacker.tile);
      assert.equal(next.cities[1].seat,1);
      assert.ok(getUnitOptions(next,'foot').moves.includes(city.tile));
    }
    const report=next.battleReports[1].at(-1);
    assert.equal(report.outcome,enters?'occupied':'hit');
    assert.deepEqual(report.garrisonHits.map(g=>[g.type,g.hpBefore,g.hpAfter]),[['melee',3,0],['builder',2,0]]);
    assert.deepEqual(next.spectatorReports.at(-1).garrisonHits,report.garrisonHits);
  }
});

test('a breach is a military destination, never a route through the enemy city or a remote attack target',()=>{
  const {state,city,forecast,order}=siege(0);
  city.tile='8,7';
  for(const type of ['ranged','melee','scout','armor','settler','builder']){
    state.units=[piece('incoming',type,0,'7,7')];
    const military=UNIT_TYPES[type].strength>0;
    for(const view of [state,campaignView(state,0)]){
      const options=getUnitOptions(view,'incoming');
      assert.equal(options.moves.includes(city.tile),military);
      assert.ok(!options.attacks.includes(city.tile));
      assert.equal(forecast(view,'incoming'),null);
      assert.deepEqual(getMovePath(view,'incoming',city.tile),military?['7,7','8,7']:[]);
      assert.ok(!getMovePath(view,'incoming','9,7').includes(city.tile));
    }
    assert.throws(()=>order(state,'incoming'));
    const enter=()=>applyAction(state,0,{type:'move',unit:'incoming',tile:city.tile});
    if(!military){assert.throws(enter);continue;}
    assert.throws(()=>applyAction(state,0,{type:'move',unit:'incoming',tile:city.tile,capture:'wrong-city'}));
    const next=enter();
    assert.equal(next.units[0].moves,0);
    assert.equal(next.units[0].tile,city.tile);assert.equal(next.players[0].pendingCapture.city,city.id);
  }
});

test('multiple historical armed defenders are fought one at a time; the last melee kill can occupy on the same order',()=>{
  const {state,city,forecast,order}=siege(0);
  state.units.push(piece('shield','armor',1,city.tile,7),piece('second','ranged',1,city.tile,3));
  let hit=forecast(state,'foot');
  assert.equal(hit.defenderId,'shield');assert.equal(hit.defeated,true);assert.equal(hit.capture,false);
  const first=order(state,'foot');assert.equal(first.units.find(u=>u.id==='foot').tile,state.units[0].tile);
  assert.ok(first.units.some(u=>u.id==='second'));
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
  assert.equal(forecast(next,'bow'),null);assert.throws(()=>order(next,'bow'));
  const enter={type:'move',unit:'bow',tile:city.tile};
  assert.deepEqual(chooseBotAction(next),enter);
  const occupied=applyAction(next,0,enter);
  assert.equal(occupied.units[0].tile,city.tile);assert.equal(occupied.units[0].hp,bow.hp);
  assert.equal(occupied.players[0].pendingCapture.city,city.id);
  const repaired=nextRound(next);
  assert.equal(repaired.cities[1].hp,20);assert.equal(forecast(repaired,'bow').capture,false);
});

for(const cityHp of [1,20])test('two seats see '+cityHp+' city HP fall to zero, then the guard fall, and only entry starts occupation',async t=>{
  const f=roomFixture(t);
  const host=await f.call('POST',{op:'create',name:'West'},null,201),code=host.room.code;
  const guest=await f.call('POST',{op:'join',code,name:'East'});await f.launch(code,host.token);
  const {state,city}=siege(cityHp,['West','East']);
  state.units[0]=piece('first','ranged',0,state.units[0].tile);
  state.units.push(piece('shield','melee',1,city.tile,8),piece('entrant','ranged',0,'5,6'));
  const survivorHp=cityHp===20?3:8;
  if(cityHp===20)state.units.push(piece('worker','builder',1,city.tile,4));
  f.sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?').run(JSON.stringify(state),code);
  const read=async token=>(await f.call('GET',{code},token)).room;
  const act=async (room,action)=>(await f.call('POST',captureRoomOrder(room,action),host.token)).room;
  const fire=(room,unit)=>act(room,{type:'attack',unit,tile:city.tile});
  const initial=await read(host.token),first=initial.game.intel.forecasts.first[city.tile];
  assert.equal(first.defenderId,city.id);assert.equal(first.damage,cityHp);assert.equal(first.cityHpAfter,0);
  const collateral=[{seat:1,type:'melee',hpBefore:8,hpAfter:survivorHp}];
  if(cityHp===20)collateral.push({seat:1,type:'builder',hpBefore:4,hpAfter:0});
  assert.deepEqual(first.cityGarrison.map(({seat,type,hpBefore,hpAfter})=>({seat,type,hpBefore,hpAfter})),collateral);
  const open=await fire(initial,'first');
  for(const {game} of [open,await read(guest.token)]){
    const breached=game.cities.find(c=>c.id===city.id);
    assert.equal(breached.hp,0);assert.equal(breached.breach,true);assert.equal(breached.seat,1);
    assert.equal(game.units.find(u=>u.id==='shield').hp,survivorHp);
    assert.ok(!game.units.some(u=>u.id==='worker'));
    assert.deepEqual(game.intel.battles.at(-1).garrisonHits,collateral);
    assert.equal(game.players[0].pendingCapture,undefined);
  }
  const move={type:'move',unit:'entrant',tile:city.tile,capture:city.id};
  assert.ok(!getUnitOptions(open.game,'entrant').moves.includes(city.tile));
  await f.call('POST',captureRoomOrder(open,move),host.token,422);
  const plan=open.game.intel.forecasts.bow[city.tile];
  assert.equal(plan.defenderId,'shield');assert.equal(plan.defenderHpBefore,survivorHp);
  assert.equal(plan.capture,false);assert.equal(plan.advances,false);assert.equal(plan.retaliation,0);
  const clear=await fire(open,'bow');
  for(const {game} of [clear,await read(guest.token)]){
    const breached=game.cities.find(c=>c.id===city.id);
    assert.equal(breached.hp,0);assert.equal(breached.seat,1);assert.equal(breached.occupiedBy,undefined);
    assert.ok(!game.units.some(u=>u.id==='shield'));
    assert.equal(game.players[0].pendingCapture,undefined);
    const journal=game.intel.battles;
    assert.equal(journal.at(-2).target.hpAfter,0);assert.equal(journal.at(-1).outcome,'destroyed');
    assert.deepEqual(journal.at(-2).garrisonHits,collateral);
    assert.equal(journal.at(-1).target.hpBefore,survivorHp);assert.equal(journal.at(-1).garrisonHits,undefined);
    assert.equal(journal.at(-1).target.type,'melee');assert.equal(journal.at(-1).targetLost,true);
  }
  assert.equal(clear.game.units.find(u=>u.id==='bow').tile,state.units[1].tile);
  assert.ok(getUnitOptions(clear.game,'entrant').moves.includes(city.tile));
  await f.call('POST',captureRoomOrder(clear,{type:'attack',unit:'entrant',tile:city.tile}),host.token,422);
  const request=captureRoomOrder(clear,move);
  const occupied=(await f.call('POST',request,host.token)).room;
  assert.equal(occupied.game.players[0].pendingCapture.city,city.id);
  assert.equal(occupied.game.units.find(u=>u.id==='entrant').tile,city.tile);
  await f.call('POST',request,host.token,409);
  const reloaded=await read(host.token);assert.equal(reloaded.revision,occupied.revision);
  assert.ok(reloaded.orderReceipts.includes(request.actionId));
  const kept=await act(reloaded,{type:'resolveCapture',city:city.id,item:'keep'});
  assert.equal(kept.game.cities.find(c=>c.id===city.id).seat,0);
  assert.equal(kept.game.board[city.tile].owner,0);
});

test('room siege forecasts, committed guard HP and retried occupation receipts agree across the two private views',async t=>{
  const f=roomFixture(t);
  const host=await f.call('POST',{op:'create',name:'West'},null,201),code=host.room.code;
  const guest=await f.call('POST',{op:'join',code,name:'East'});await f.launch(code,host.token);
  const {state,city}=siege(0,['West','East']);state.units.push(piece('shield','melee',1,city.tile,8));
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

test('the entrant gains the city, even when a different civilization fired the last shot',()=>{
  const {state,city,order}=siege(1);
  state.units[0].seat=2;
  const hit=order(state,'bow');
  const owner=applyAction(hit,0,{type:'end'});
  assert.equal(owner.cities[1].seat,1);
  const entrant=applyAction(owner,1,{type:'end'});
  const moved=applyAction(entrant,2,{type:'move',unit:'foot',tile:city.tile});
  assert.equal(moved.players[0].pendingCapture,undefined);
  assert.equal(moved.players[2].pendingCapture.city,city.id);
  const kept=applyAction(moved,2,{type:'resolveCapture',city:city.id,item:'keep'});
  assert.equal(kept.cities[1].seat,2);
  assert.equal(kept.board[city.tile].owner,2);
  assert.equal(kept.units.find(u=>u.id==='foot').tile,city.tile);
});
