import assert from 'node:assert/strict';
import {test} from 'node:test';
import {roomFixture} from './room-fixture.js';

const seats=[{kind:'human',team:0},{kind:'agent',team:1},{kind:'bot',team:2}];
const ready=(code,revision,value=true)=>({op:'ready',code,revision,ready:value});

test('only seated participants vote; holds, cancellations and concurrent changes share a single persisted deadline',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.UTC(2026,0,1)});
  const {call,request,sqlite}=roomFixture(t);
  const h=await call('POST',{op:'create',name:'Host',seats,spectatorSeats:[true,true]},null,201);
  const code=h.room.code;
  assert.equal(h.room.readyCheck,true);
  assert.deepEqual(h.room.players.map(p=>p.ready),[false,false,true]);
  const partial=await call('POST',ready(code,h.room.revision),h.token);
  assert.equal(partial.room.startInMs,null,'open seats block launch');
  const spectator=await call('POST',{op:'watch',code,name:'Audience'});
  const agent=await call('POST',{op:'join',code,name:'Remote AI',controller:'agent'});
  const rev=agent.room.revision;
  await call('POST',ready(code,rev),spectator.token,403);
  await call('POST',{...ready(code,rev),seat:1},h.token,403);
  await call('POST',{op:'start',code,revision:rev},h.token,409);
  const armed=(await call('POST',ready(code,rev),agent.token)).room;
  assert.equal(armed.startInMs,8000);
  t.mock.timers.tick(3500);
  const duplicate=(await call('POST',ready(code,rev),agent.token)).room;
  assert.equal(duplicate.revision,armed.revision);
  assert.equal(duplicate.startInMs,4500);
  const audience=await call('POST',{op:'watch',code,name:'Second viewer'});
  assert.equal(audience.room.startInMs,4500);
  const returned=await call('POST',{op:'join',code,name:'Recovered AI',ticket:agent.token});
  assert.equal(returned.room.startInMs,4500);
  const cancelled=(await call('POST',ready(code,armed.revision,false),agent.token)).room;
  assert.equal(cancelled.startInMs,null);
  // An old ready request cannot undo this player's newer cancellation.
  await call('POST',ready(code,rev),agent.token,409);
  t.mock.timers.tick(8000);
  assert.equal((await call('GET',{code},spectator.token)).room.phase,'lobby');
  const both=await Promise.all([
    request('POST',ready(code,cancelled.revision),agent.token),
    request('POST',ready(code,cancelled.revision,false),h.token)
  ]);
  assert.deepEqual(both.map(x=>x.status),[200,200]);
  const before=(await call('GET',{code},spectator.token)).room;
  assert.equal(before.startInMs,null);
  assert.deepEqual(before.players.map(p=>p.ready),[false,true,true]);
  const final=(await call('POST',ready(code,before.revision),h.token)).room;
  t.mock.timers.tick(7999);
  assert.equal((await call('GET',{code},agent.token)).room.startInMs,1);
  await call('GET',{code,revision:final.revision},spectator.token,204);
  t.mock.timers.tick(1);
  // No host, no start call and both clients have the old revision.
  const launches=await Promise.all([agent.token,spectator.token].map(token=>request('GET',{code,revision:final.revision},token)));
  for(const {status,value:{room}} of launches){
    assert.equal(status,200);
    assert.equal(room.phase,'playing');
    assert.equal(room.startInMs,null);
    assert.equal(room.revision,final.revision+1);
  }
  const stored=JSON.parse(sqlite.prepare('SELECT game FROM game_rooms WHERE code=?').get(code).game);
  assert.equal(stored.log.filter(x=>x.type==='start').length,1);
  const current=(await call('POST',ready(code,rev),agent.token)).room;
  assert.equal(current.phase,'playing','lost ready response safely recovers after launch');
  await call('POST',ready(code,current.revision,false),agent.token,409);
});

test('late joins and civilization changes require fresh consent, an expired countdown wins over late joins',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.UTC(2026,0,1)});
  const {call}=roomFixture(t);
  const host=await call('POST',{op:'create',name:'Host'},null,201),code=host.room.code;
  const first=await call('POST',{op:'join',code,name:'Guest'});
  const revision=first.room.revision;
  await Promise.all([host.token,first.token].map(token=>call('POST',ready(code,revision),token)));
  assert.equal((await call('GET',{code},host.token)).room.startInMs,8000);
  t.mock.timers.tick(1000);
  const third=await call('POST',{op:'join',code,name:'Late guest'});
  assert.equal(third.room.startInMs,null);
  const armed=(await call('POST',ready(code,third.room.revision),third.token)).room;
  const changed=(await call('POST',{op:'civilization',code,revision:armed.revision,civilization:'valley'},host.token)).room;
  assert.equal(changed.startInMs,null);
  assert.equal(changed.players[0].ready,false);
  const resumed=(await call('POST',ready(code,changed.revision),host.token)).room;
  assert.equal(resumed.startInMs,8000);
  t.mock.timers.tick(8000);
  await call('POST',{op:'join',code,name:'Too late'},null,409);
  assert.equal((await call('GET',{code},third.token)).room.phase,'playing');
});

test('an all-bot spectator room arms as soon as it is created and a bot pick restarts its countdown',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.UTC(2026,0,1)});
  const {call}=roomFixture(t);
  const host=await call('POST',{op:'create',name:'Director',hostRole:'spectator',spectatorSeats:[true,false],
    seats:[{kind:'bot',team:0},{kind:'bot',team:1}]},null,201);
  const {code,revision}=host.room;
  assert.equal(host.room.startInMs,8000);
  assert.ok(host.room.players.every(p=>p.ready));
  t.mock.timers.tick(2000);
  const changed=await call('POST',{op:'civilization',code,revision,seat:1,civilization:'delta'},host.token);
  assert.equal(changed.room.startInMs,8000);
  t.mock.timers.tick(8000);
  const launched=await call('GET',{code,revision:changed.room.revision},host.token);
  assert.equal(launched.room.phase,'playing');
  assert.ok(launched.room.game.players.every(p=>p.bot));
});

test('a previously saved lobby with no ready protocol keeps its manual host start',async t=>{
  const {call,sqlite}=roomFixture(t);
  const h=await call('POST',{op:'create',name:'Host'},null,201),code=h.room.code;
  const guest=await call('POST',{op:'join',code,name:'Returning player'});
  sqlite.prepare("UPDATE game_rooms SET members=json_remove(members,'$[0].readyCheck') WHERE code=?").run(code);
  const previous=await call('GET',{code},guest.token);
  assert.equal(previous.room.readyCheck,false);
  assert.equal(previous.room.canStart,true);
  await call('POST',ready(code,guest.room.revision),guest.token,409);
  const started=await call('POST',{op:'start',code,revision:guest.room.revision},h.token);
  assert.equal(started.room.phase,'playing');
  assert.equal(started.room.startInMs,null);
});
