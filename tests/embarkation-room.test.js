import assert from 'node:assert/strict';
import {test} from 'node:test';
import {getMap,getResearchOptions,getUnitOptions,UNIT_TYPES} from '../docs/rules.js';
import {roomFixture} from './room-fixture.js';

test('a player and an external agent see a researched coastal crossing through their own room charts',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.UTC(2026,0,1)});
  const {call,launch,sqlite}=roomFixture(t);
  const spectator=await call('POST',{op:'create',name:'Harbor watch',mapId:'channel-islands',mapSize:'large',
    hostRole:'spectator',spectatorSeats:[true,false],seats:[{kind:'human',team:0},{kind:'agent',team:1}]},null,201);
  const code=spectator.room.code;
  const human=await call('POST',{op:'join',code,name:'Island captain'});
  const agent=await call('POST',{op:'join',code,name:'Survey expedition',controller:'agent'});
  const read=async token=>(await call('GET',{code},token)).room;
  let room=(await launch(code,spectator.token)).room;

  async function order(token,action,status=200){
    const {turnDelayMs=0}=await read(token);
    t.mock.timers.tick(turnDelayMs);
    const response=await call('POST',{op:'action',code,revision:room.revision,action},token,status);
    if(response.room)room=response.room;
    return response;
  }
  if(room.game.turn!==agent.room.you)await order(human.token,{type:'end'});

  // This is a pre-embarkation save. Its ordinary units have no transport fields.
  // The shores flank the San Miguel Passage, but neither one is a ferry landing.
  const game=JSON.parse(sqlite.prepare('SELECT game FROM game_rooms WHERE code=?').get(code).game);
  const map=getMap(game),from='12,5',boarding='13,5',channel='14,5',offshore='15,6',landing='15,7';
  assert.equal(map.byId[from].island,'san-miguel');
  assert.equal(map.byId[landing].island,'santa-rosa');
  assert.ok(map.crossings.every(({a,b})=>![a,b].includes(from) && ![a,b].includes(landing)));
  const seat=agent.room.you,rival=human.room.you;
  const expedition=game.units.find(u=>u.seat===seat);
  game.units.find(u=>u.seat===rival).tile='49,24';
  expedition.tile='44,33';
  game.barbarians=null; // Keep this unguarded landing clear of random camps.
  function addUnit(owner,type,tile){
    const {moves,maxHp}=UNIT_TYPES[type];
    const unit={id:'u'+game.nextId++,seat:owner,type,tile,moves,maxMoves:moves,hp:maxHp,maxHp,charges:0};
    game.units.push(unit);
    return unit;
  }
  const scout=addUnit(seat,'scout',from);
  const ship=addUnit(rival,'cutter','15,5');
  game.players[seat].technologies=['navigation'];
  game.players[seat].science=2000;
  sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?').run(JSON.stringify(game),code);
  const unit=view=>view.game.units.find(u=>u.id===scout.id);
  const move=tile=>({type:'move',unit:scout.id,tile});

  await order(agent.token,{type:'found',unit:expedition.id});
  let own=await read(agent.token);
  assert.equal(unit(own).tile,from);
  assert.equal(unit(await read(human.token)),undefined);
  assert.equal(unit(await read(spectator.token)).tile,from);
  assert.ok(!own.game.units.some(u=>u.id===ship.id));
  assert.ok(!own.game.intel.visible.includes(landing));
  assert.ok(!getUnitOptions(own.game,scout.id).moves.includes(boarding));
  await order(agent.token,move(boarding),422);
  await order(spectator.token,move(boarding),403);

  assert.ok(getResearchOptions(own.game,seat).find(p=>p.item==='celestialNavigation').enabled);
  await order(agent.token,{type:'research',item:'celestialNavigation'});
  assert.ok(room.game.players[seat].technologies.includes('celestialNavigation'));
  assert.ok(getUnitOptions(room.game,scout.id).moves.includes(boarding));
  const beforeHiddenOrder=room.revision;
  assert.match((await order(agent.token,move(landing),422)).error,/sight/i);
  assert.equal((await read(agent.token)).revision,beforeHiddenOrder);

  await order(agent.token,move(boarding));
  assert.equal(unit(room).moves,0);
  assert.equal(unit(room).maxMoves,2);
  const reconnected=await read(agent.token);
  assert.deepEqual(unit(reconnected),unit(room));
  assert.equal(unit(await read(human.token)).tile,boarding,'the rival ship can now see the crossing');
  assert.equal(unit(await read(spectator.token)).tile,boarding);
  await order(agent.token,move(channel),422);

  async function nextExpeditionTurn(){
    await order(agent.token,{type:'end'});
    assert.equal(room.game.turn,rival);
    await order(human.token,{type:'end'});
    own=await read(agent.token);
    assert.equal(own.game.turn,seat);
    assert.equal(unit(own).moves,unit(own).maxMoves);
  }

  await nextExpeditionTurn();
  assert.equal(unit(own).moves,2);
  await order(agent.token,move(channel));
  assert.equal(unit(room).moves,1);
  assert.ok(!getUnitOptions(room.game,scout.id).attacks.includes(ship.tile));
  await order(agent.token,{type:'attack',unit:scout.id,tile:ship.tile},422);
  await order(agent.token,move(offshore));
  assert.equal(unit(room).moves,0);
  await nextExpeditionTurn();
  assert.ok(getUnitOptions(own.game,scout.id).moves.includes(landing));
  await order(agent.token,move(landing));
  assert.equal(unit(room).tile,landing);
  assert.equal(unit(room).moves,0);
  assert.equal(unit(room).maxMoves,UNIT_TYPES.scout.moves);
  await nextExpeditionTurn();
  assert.equal(unit(own).tile,landing);
  assert.equal(unit(own).moves,3);
  assert.equal(unit(await read(spectator.token)).tile,landing);
});
