import assert from 'node:assert/strict';
import {test} from 'node:test';
import {restoreSolo} from '../docs/solo-saves.js';
import {
  applyAction, campaignView, canSetUnitSleep, canSkipUnit, chooseBotActionFromView, createGame, getCivicOptions, getMap,
  getPendingTurnTasks, getResearchOptions, getUnitOptions, unitNeedsOrders
} from '../docs/rules.js';

const newGame = () => createGame(['West', 'East'], 'la', {seed:21895});
const tasks = (state, seat=0) => getPendingTurnTasks(state, seat);
const guardedEnd = {type:'end', requireReady:true};

test('opening settler takes priority, then actionable councils and each idle city precede units', () => {
  let state = newGame();
  const settler = state.units.find(unit => unit.seat === 0);
  assert.deepEqual(tasks(state), [{kind:'unit', id:settler.id, tile:settler.tile}]);
  assert.throws(() => applyAction(state,0,guardedEnd), /remaining turn decisions/);
  state = applyAction(state,0,{type:'found', unit:settler.id});
  const city = state.cities[0];
  const second = {...city, id:'second-city', tile:getMap(state).neighbors(city.tile).find(id=>state.board[id].owner===0)};
  state.cities.push(second);
  state.units.push({...settler, id:'scout', type:'scout'});
  assert.deepEqual(tasks(state), [
    {kind:'research'}, {kind:'civics'}, {kind:'production',id:city.id,tile:city.tile},
    {kind:'production',id:second.id,tile:second.tile}, {kind:'unit',id:'scout',tile:settler.tile}
  ]);
  assert.deepEqual(tasks(state), tasks(campaignView(state,0)));
  state = applyAction(state,0,{type:'research', item:getResearchOptions(state,0).find(o=>o.enabled).item});
  state = applyAction(state,0,{type:'civic', item:getCivicOptions(state,0).find(o=>o.enabled).item});
  for (const town of state.cities) state = applyAction(state,0,{type:'produce', city:town.id, item:'builder'});
  assert.deepEqual(tasks(state).map(t=>t.kind), ['unit']);
  state = applyAction(state,0,{type:'skipUnit', unit:'scout'});
  assert.deepEqual(tasks(state), []);
  assert.equal(applyAction(state,0,guardedEnd).turn,1);
});

test('skip survives reload, does not consume movement or district actions, and expires next round', () => {
  const opening = newGame(), settler = opening.units.find(u=>u.seat===0);
  const action = {type:'skipUnit', unit:settler.id};
  assert.ok(canSkipUnit(campaignView(opening,0),0,settler.id));
  const marked = applyAction(opening,0,action);
  assert.equal(marked.units.find(u=>u.id===settler.id).moves,settler.moves);
  assert.equal(marked.actionsLeft,opening.actionsLeft);
  assert.equal(opening.units.find(u=>u.id===settler.id).skippedRound,undefined);
  const restored = JSON.parse(JSON.stringify(marked));
  assert.deepEqual(applyAction(restored,0,action),restored);
  assert.deepEqual(tasks(restored),[]);
  const destination = getUnitOptions(restored,settler.id).moves[0];
  assert.equal(applyAction(restored,0,{type:'move',unit:settler.id,tile:destination}).units.find(u=>u.id===settler.id).tile,destination);
  const next = applyAction(applyAction(restored,0,guardedEnd),1,{type:'end'});
  assert.equal(next.round,2);
  assert.ok(tasks(next).some(t=>t.id===settler.id));
});

test('blocked, fortified, defeated, foreign and spent units are not reminders', () => {
  const state = newGame(), unit = state.units.find(u=>u.seat===0);
  unit.type='scout';
  const map = getMap(state);
  const neighbors=map.neighbors(unit.tile);
  for (const tile of neighbors) state.units.push({...unit,id:'blocker-'+tile,tile,moves:0});
  assert.deepEqual(tasks(state),[]);
  assert.ok(canSkipUnit(state,0,unit.id));
  state.units = state.units.filter(u=>!u.id.startsWith('blocker-'));
  unit.fortified=true;
  assert.deepEqual(tasks(state),[]);
  assert.equal(canSkipUnit(state,0,unit.id),false);
  delete unit.fortified;
  unit.hp=0;
  assert.deepEqual(tasks(state),[]);
  unit.hp=unit.maxHp;
  unit.moves=0;
  assert.deepEqual(tasks(state),[]);
  assert.throws(()=>applyAction(state,0,{type:'skipUnit',unit:unit.id}), /ready unit/);
  const rival=state.units.find(u=>u.seat===1);
  assert.equal(unitNeedsOrders(state,0,rival),false);
  assert.throws(()=>applyAction(state,0,{type:'skipUnit',unit:rival.id}), /ready unit/);
  assert.deepEqual(tasks(campaignView(state,1),0),[]);
});

test('completed trees, waiting players, finished games and older room capabilities produce safe controls', () => {
  const opening = newGame();
  const state = applyAction(opening,0,{type:'found',unit:opening.units.find(u=>u.seat===0).id});
  state.players[0].technologies = getResearchOptions(state,0).map(o=>o.item);
  state.players[0].civics = getCivicOptions(state,0).map(o=>o.item);
  assert.deepEqual(tasks(state).map(t=>t.kind),['production']);
  assert.deepEqual(tasks(state,1),[]);
  state.phase='finished';
  assert.deepEqual(tasks(state),[]);
  const old = campaignView(opening,0);
  delete old.intel.turnReadiness;
  assert.equal(canSkipUnit(old,0,opening.units[0].id),false);
  assert.equal(tasks(old).length,1);
  assert.equal(applyAction(opening,0,{type:'end'}).turn,1);
});

test('Ready teammates cannot skip or end again, and repeated skip does not advance team order keys', () => {
  const initial = createGame(['Oak','Reed','Pine'],'la',{seed:21895,teams:[0,0,1],simultaneousTeams:true});
  const unit = initial.units.find(u=>u.seat===1);
  const action = {type:'skipUnit', unit:unit.id};
  assert.ok(tasks(initial,1).length);
  const skipped = applyAction(initial,1,action);
  assert.deepEqual(applyAction(skipped,1,action),skipped);
  assert.ok(tasks(skipped,0).length);
  const ready = applyAction(skipped,1,guardedEnd);
  assert.deepEqual(tasks(ready,1),[]);
  assert.throws(()=>applyAction(ready,1,action), /your turn/);
  assert.throws(()=>applyAction(ready,1,guardedEnd), /your turn/);
});


test('sleep lasts across owner turns and saves until the unit wakes or accepts a field order',()=>{
  const initial=newGame(),unit=initial.units.find(u=>u.seat===0);
  const sleep={type:'sleepUnit',unit:unit.id},wake={type:'wakeUnit',unit:unit.id};
  const skipped=applyAction(initial,0,{type:'skipUnit',unit:unit.id});
  let state=applyAction(skipped,0,sleep);
  assert.equal(initial.units.find(u=>u.id===unit.id).sleeping,undefined);
  assert.equal(state.actionsLeft,initial.actionsLeft);
  assert.equal(state.units.find(u=>u.id===unit.id).skippedRound,undefined);
  assert.equal(applyAction(state,0,sleep),state,'duplicate sleep preserves team order sequence');
  for(let turn=0;turn<3;turn++) {
    state=restoreSolo(JSON.parse(JSON.stringify(state)));
    const own=campaignView(state,0),piece=own.units.find(u=>u.id===unit.id);
    assert.ok(piece.sleeping && own.intel.unitSleep);
    assert.equal(piece.moves,unit.maxMoves);
    assert.deepEqual(tasks(state),[]);
    assert.deepEqual(tasks(own),[]);
    assert.ok(own.intel.visible.includes(unit.tile));
    assert.notEqual(chooseBotActionFromView(own).unit,unit.id);
    const away=applyAction(state,0,guardedEnd);
    assert.throws(()=>applyAction(away,0,wake),/your turn/);
    state=applyAction(away,1,{type:'end'});
  }
  const awake=applyAction(state,0,wake);
  assert.equal(applyAction(awake,0,wake),awake);
  assert.ok(tasks(awake).some(t=>t.id===unit.id));
  assert.throws(()=>applyAction(state,0,{type:'move',unit:unit.id,tile:unit.tile}));
  assert.equal(state.units.find(u=>u.id===unit.id).sleeping,true);
  const tile=getUnitOptions(state,unit.id).moves[0];
  const moved=applyAction(state,0,{type:'move',unit:unit.id,tile});
  assert.equal(moved.units.find(u=>u.id===unit.id).sleeping,undefined);
  assert.equal(moved.units.find(u=>u.id===unit.id).tile,tile);
});

test('a spent unit may sleep without changing recovery or disclosing its stance to a rival',()=>{
  const initial=newGame(),owner=initial.units.find(u=>u.seat===0),rival=initial.units.find(u=>u.seat===1);
  const id=owner.id;
  owner.hp-=10;
  let state=applyAction(initial,0,{type:'recover',unit:id});
  assert.equal(state.units.find(u=>u.id===id).moves,0);
  state=applyAction(state,0,{type:'sleepUnit',unit:id});
  const piece=state.units.find(u=>u.id===id);
  assert.ok(piece.resting && piece.sleeping);
  const validation=campaignView(state,0);
  delete validation.intel.unitSleep;
  assert.equal(canSetUnitSleep(validation,0,id),false);
  assert.throws(()=>applyAction(state,0,{type:'sleepUnit',unit:rival.id}),/you control/);
  state.units.find(u=>u.id===rival.id).tile=piece.tile;
  assert.equal(campaignView(state,1).units.find(u=>u.id===id).sleeping,undefined);
  const restored=applyAction(applyAction(state,0,guardedEnd),1,{type:'end'}).units.find(u=>u.id===id);
  assert.equal(restored.hp,owner.hp+4);
  assert.equal(restored.resting,undefined);
  assert.ok(restored.sleeping);
});

test('skipping remaining orders leaves cities idle, banks council income and rests eligible units for one turn',()=>{
  let state=newGame();
  const settler=state.units.find(u=>u.seat===0);
  state=applyAction(state,0,{type:'found',unit:settler.id});
  const city=state.cities[0];
  state.units.push({...settler,id:'wounded',type:'scout',tile:city.tile,hp:20,maxHp:70,moves:2,maxMoves:2});
  const issued={type:'end',skipRemaining:true};
  const getScout=s=>s.units.find(u=>u.id==='wounded');
  assert.deepEqual(tasks(state).map(t=>t.kind),['research','civics','production','unit']);
  const away=applyAction(state,0,issued);
  assert.equal(away.turn,1);
  assert.ok(!away.cities[0].queue && !away.players[0].research && !away.players[0].civic);
  assert.ok(away.players[0].science>state.players[0].science && away.players[0].culture>state.players[0].culture);
  assert.equal(getScout(away).moves,0);assert.equal(getScout(away).resting,true);
  const back=applyAction(restoreSolo(JSON.parse(JSON.stringify(away))),1,{type:'end'});
  assert.deepEqual([getScout(back).hp,getScout(back).moves,Boolean(getScout(back).resting)],[36,2,false]);
  assert.deepEqual(tasks(back).map(t=>t.kind),['research','civics','production','unit']);
  const occupied=structuredClone(state);
  occupied.players[0].pendingCapture={city:city.id};
  assert.throws(()=>applyAction(occupied,0,issued),/keep or raze/);
});

test('an allied skip rests units only at handoff and a resumed skip keeps their movement available',()=>{
  const initial=createGame(['Oak','Reed','Pine'],'la',{seed:21895,teams:[0,0,1],simultaneousTeams:true});
  const piece=initial.units.find(u=>u.seat===1);piece.hp=piece.maxHp-20;
  const inspect=s=>s.units.find(u=>u.id===piece.id);
  const skip={type:'end',skipRemaining:true};
  const ready=applyAction(initial,1,skip);
  assert.equal(inspect(ready).moves,piece.moves);assert.ok(!inspect(ready).resting);
  const resumed=applyAction(ready,1,{type:'resumeTurn'});
  assert.ok(tasks(resumed,1).some(task=>task.id===piece.id));
  assert.equal(inspect(resumed).moves,piece.moves);
  const committed=applyAction(applyAction(resumed,1,skip),0,{type:'end'});
  assert.deepEqual([committed.turn,inspect(committed).moves,inspect(committed).resting],[2,0,true]);
});

test('skipping preserves work in progress and individual field orders already issued',()=>{
  let state=newGame();
  const settler=state.units.find(u=>u.seat===0);
  state=applyAction(state,0,{type:'found',unit:settler.id});
  const city=state.cities[0];
  state=applyAction(state,0,{type:'produce',city:city.id,item:'granary'});
  for (const [id,stance] of Object.entries({
    sleeping:{sleeping:true},fortified:{fortified:true},skipped:{skippedRound:state.round},spent:{moves:0}
  })) state.units.push({...settler,id,type:'scout',tile:city.tile,hp:20,maxHp:70,moves:2,...stance});
  const ended=applyAction(state,0,{type:'end'});
  const skipped=applyAction(state,0,{type:'end',skipRemaining:true});
  assert.deepEqual(skipped.cities[0].queue,ended.cities[0].queue);
  assert.ok(skipped.cities[0].queue.progress>0);
  assert.deepEqual(skipped.units,ended.units);
});
