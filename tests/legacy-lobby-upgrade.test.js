import assert from 'node:assert/strict';
import {test} from 'node:test';
import {roomFixture} from './room-fixture.js';

const seats=[{kind:'human',team:0},{kind:'bot',team:1,difficulty:'hard'},{kind:'human',team:0}];
const stored=(f,code)=>f.sqlite.prepare('SELECT revision,members,game FROM game_rooms WHERE code=?').get(code);
const modern=(f,code,token,revision)=>f.call('GET',{code,lobby:'unified',...(revision!==undefined && {revision})},token);
const choose=(f,code,token,revision,role,seat,status=200)=>f.call('POST',{op:'chooseSeat',code,revision,role,seat},token,status);

for(const hostRole of ['player','spectator'])test(`modern access upgrades a waiting ${hostRole}-hosted lobby once and keeps original identities, settings and seats`,async t=>{
  const f=roomFixture(t),creation={op:'create',name:'Host',hostRole,ticket:'ac'.repeat(24),seats,spectatorSeats:[true,true],mapId:'sf',mapSize:'large'};
  const h=await f.call('POST',creation,null,201),code=h.room.code;
  const guest=await f.call('POST',{op:'join',code,name:'Guest',civilization:'valley'});
  const guestSeat=guest.room.you;
  const ready=await f.call('POST',{op:'ready',code,revision:guest.room.revision,ready:true},guest.token);
  const unchanged=(await f.call('GET',{code},h.token)).room;
  assert.equal(unchanged.unifiedLobby,undefined);
  const before=stored(f,code);
  await f.call('GET',{code,lobby:'unified'},'ff'.repeat(24),401);
  assert.deepEqual(stored(f,code),before);
  // A conditional poll at the exact old revision must still deliver new role controls.
  const [hostView,guestView]=await Promise.all([modern(f,code,h.token,ready.room.revision),modern(f,code,guest.token,ready.room.revision)]);
  const after=hostView.room;
  assert.equal(after.revision,ready.room.revision+1);assert.equal(after.unifiedLobby,true);
  assert.equal(after.isHost,true);assert.equal(after.role,hostRole);
  assert.deepEqual(after.players,unchanged.players);assert.deepEqual(after.spectators,unchanged.spectators);
  assert.equal(after.mapId,'sf');assert.equal(after.mapSize,'large');
  assert.equal(guestView.room.isHost,false);assert.equal(guestView.room.players[guestSeat].ready,true);
  assert.equal((await f.call('POST',creation)).room.revision,after.revision);
  const neutral=(await choose(f,code,h.token,after.revision,'visitor')).room;
  assert.equal(neutral.role,'organizer');assert.equal(neutral.isHost,true);assert.equal(neutral.host,null);assert.equal(neutral.game,null);
  const waiting=await f.call('POST',{op:'enter',code,name:'Modern guest'});assert.equal(waiting.room.role,'visitor');
  const moved=(await choose(f,code,guest.token,waiting.room.revision,'spectator',1)).room;
  assert.equal(moved.role,'spectator');assert.equal(moved.players[guestSeat].open,true);assert.equal(moved.players[guestSeat].ready,false);
  const replacement=await f.call('POST',{op:'join',code,name:'Old client',seat:1});
  assert.equal(replacement.room.role,'player');assert.ok(replacement.room.you!==1);assert.equal(replacement.room.isHost,false);
  const agent=await f.call('POST',{op:'join',code,name:'Original agent',controller:'agent'});
  assert.equal(agent.room.players[agent.room.you].controller,'agent');
});

test('direct seat change can upgrade its own old revision, and flexible historical rosters can append and refill vacancies without renumbering',async t=>{
  const f=roomFixture(t),host=await f.call('POST',{op:'create',name:'Open host',spectatorSeats:[true,true]},null,201),code=host.room.code;
  const spectator=await choose(f,code,host.token,host.room.revision,'spectator',0);
  assert.equal(spectator.room.isHost,true);assert.equal(spectator.room.players[0].open,true);
  const waiting=await f.call('POST',{op:'enter',name:'New arrival',code});assert.equal(waiting.room.role,'visitor');
  const first=await choose(f,code,waiting.token,waiting.room.revision,'player',0);
  assert.equal(first.room.nextOpenSeat,1);assert.equal(first.room.players.length,1);assert.equal(first.room.configured,false);
  const join=await f.call('POST',{op:'join',name:'Old client',code,seat:7});assert.equal(join.room.you,1);
  const roster=(await modern(f,code,host.token)).room;
  const third=await choose(f,code,host.token,roster.revision,'player',roster.nextOpenSeat);assert.equal(third.room.you,2);
  const hold=await choose(f,code,waiting.token,third.room.revision,'visitor');
  assert.equal(hold.room.players[0].open,true);assert.equal(hold.room.nextOpenSeat,undefined);
  const refill=await f.call('POST',{op:'join',name:'Old agent',code,controller:'agent'});assert.equal(refill.room.you,0);
  assert.equal((await modern(f,code,join.token)).room.you,1);assert.equal((await modern(f,code,host.token)).room.you,2);
});

test('old countdowns keep their deadline; Start now tolerates gallery revisions but never a changed unanimous vote',async t=>{
  t.mock.timers.enable({apis:['Date'],now:1800000000000});
  const f=roomFixture(t),host=await f.call('POST',{op:'create',name:'Host',seats:[seats[0],seats[1]],spectatorSeats:[true,true]},null,201),code=host.room.code;
  const armed=await f.call('POST',{op:'ready',code,revision:host.room.revision,ready:true},host.token);
  f.sqlite.prepare("UPDATE game_rooms SET members=json_remove(members,'$[0].startRevision') WHERE code=?").run(code);
  t.mock.timers.tick(2100);
  const restored=(await modern(f,code,host.token,armed.room.revision)).room;
  assert.equal(restored.startInMs,5900);assert.equal(restored.canStart,true);
  await f.call('POST',{op:'watch',code,name:'Viewer A'});
  let current=(await modern(f,code,host.token)).room;
  const cancel=await f.call('POST',{op:'ready',code,revision:current.revision,ready:false},host.token);
  const rearmed=await f.call('POST',{op:'ready',code,revision:cancel.room.revision,ready:true},host.token);
  await f.call('POST',{op:'start',code,revision:restored.revision},host.token,409);
  await f.call('POST',{op:'enter',code,name:'Late visitor'});
  await f.call('POST',{op:'watch',code,name:'Another watcher'});
  const start=await f.call('POST',{op:'start',code,revision:rearmed.room.revision},host.token);
  assert.equal(start.room.phase,'playing');assert.equal(start.room.game.intel.seat,0);
});

test('modern access leaves active games, agent-hosted lobbies and pre-readiness rooms on their original contract',async t=>{
  const f=roomFixture(t);
  for(const variant of ['started','agent-host','pre-ready','no-host']){
    const roster=[seats[0],variant==='started'?{kind:'human',team:1}:seats[1]];
    const h=await f.call('POST',{op:'create',name:'Old host',seats:roster,...(variant==='agent-host'&&{controller:'agent'}),spectatorSeats:[true,false]},null,201),code=h.room.code;
    const rival=variant==='started' && await f.call('POST',{op:'join',code,name:'Second player'});
    const viewer=await f.call('POST',{op:'watch',code,name:'Guest to reconnect'});
    if(variant==='started'){
      const first=await f.call('POST',{op:'ready',code,revision:viewer.room.revision,ready:true},h.token);
      const {room}=await f.call('POST',{op:'ready',code,revision:first.room.revision,ready:true},rival.token);
      await f.call('POST',{op:'start',code,revision:room.revision},h.token);
    }
    if(variant==='pre-ready')f.sqlite.prepare("UPDATE game_rooms SET members=json_remove(members,'$[0].readyCheck') WHERE code=?").run(code);
    if(variant==='no-host')f.sqlite.prepare("UPDATE game_rooms SET members=json_remove(members,'$[0].hash') WHERE code=?").run(code);
    const before=stored(f,code),ticket=variant==='started'?h.token:viewer.token;
    const seen=await modern(f,code,ticket);assert.equal(seen.room.unifiedLobby,undefined);
    await f.call('GET',{code,lobby:'unified',revision:seen.room.revision},ticket,204);
    assert.deepEqual(stored(f,code),before);
    await choose(f,code,ticket,before.revision,'visitor',undefined,409);
  }
});
