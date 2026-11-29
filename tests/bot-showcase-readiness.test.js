import assert from 'node:assert/strict';
import test from 'node:test';
import {handleRoom,wakeRoomCountdown} from '../lib/room-service.js';
import {roomFixture} from './room-fixture.js';

async function openRoom(t,{hostRole='organizer',kinds=['bot','bot']}={}) {
  t.mock.timers.enable({apis:['Date'],now:Date.UTC(2026,0,1)});
  const fixture=roomFixture(t);
  const host=await fixture.call('POST',{op:'create',name:'Host',hostRole,spectatorSeats:[true,true],
    seats:kinds.map((kind,team)=>({kind,team}))},null,201);
  const {code}=host.room;
  const post=(body,token=host.token,status=200)=>fixture.call('POST',{code,...body},token,status);
  const read=async(token=host.token)=>(await fixture.call('GET',{code},token)).room;
  const ready=(revision,value=true,token=host.token,status=200)=>post({op:'ready',revision,ready:value},token,status);
  const choose=(revision,role,seat)=>post({op:'chooseSeat',revision,role,seat});
  const start=(revision,token=host.token,status=200)=>post({op:'start',revision},token,status);
  const wake=deadline=>wakeRoomCountdown(fixture.db,code,deadline);
  const stored=()=>fixture.sqlite.prepare('SELECT game,revision FROM game_rooms WHERE code=?').get(code);
  return {...fixture,host,code,post,read,ready,choose,start,wake,stored};
}

function held(room) {
  assert.equal(room.phase,'lobby');
  assert.equal(room.hostSpectatorRequired,true);
  assert.equal(room.hostSpectatorReady,false);
  assert.equal(room.canStart,false);
  assert.equal(room.startInMs,null);
}

function armed(room) {
  assert.equal(room.phase,'lobby');
  assert.equal(room.hostSpectatorReady,true);
  assert.equal(room.canStart,true);
  assert.equal(room.startInMs,8000);
}

test('all built-in players may be ready for minutes without starting until the seated host confirms',async t=>{
  const f=await openRoom(t);
  held(f.host.room);
  assert(f.host.room.players.every(p=>p.bot && p.ready));
  const guest=await f.post({op:'watch',name:'Viewer'},null);
  assert.equal(guest.room.isHost,false);
  await f.ready(guest.room.revision,true,guest.token,403);
  await f.ready(guest.room.revision,true,f.host.token,403);
  await f.start(guest.room.revision,f.host.token,409);
  t.mock.timers.tick(60000);
  held(await f.read(guest.token));
  const seated=(await f.choose(guest.room.revision,'spectator',1)).room;
  held(seated);
  assert.equal(seated.spectatorSeat,1);
  t.mock.timers.tick(60000);
  held(await f.read());
  assert.equal(f.stored().game,null);
  await f.start(seated.revision,f.host.token,409);
  const confirmed=(await f.ready(seated.revision)).room;
  armed(confirmed);
  const deadline=Date.now()+8000;
  t.mock.timers.tick(2000);
  const retry=(await f.ready(seated.revision)).room;
  assert.equal(retry.revision,confirmed.revision);
  assert.equal(retry.startInMs,6000);
  await f.start(retry.revision,guest.token,403);
  const launches=await Promise.all([1,2].map(()=>f.start(retry.revision)));
  for(const launch of launches){
    assert.equal(launch.room.phase,'playing');
    assert.equal(launch.room.revision,retry.revision+1);
  }
  t.mock.timers.tick(6000);
  await f.wake(deadline);
  assert.equal(f.stored().revision,launches[0].room.revision);
  assert.equal(JSON.parse(f.stored().game).log.filter(e=>e.type==='start').length,1);
});

test('cancelling, changing gallery seats and closing the host seat invalidate old votes and scheduled launches',async t=>{
  const f=await openRoom(t);
  let room=(await f.choose(f.host.room.revision,'spectator',0)).room;
  const firstVote=room.revision;
  room=(await f.ready(firstVote)).room;
  const original=Date.now()+8000;
  t.mock.timers.tick(1000);
  room=(await f.ready(room.revision,false)).room;
  held(room);
  await f.ready(firstVote,true,f.host.token,409);
  const secondVote=room.revision;
  room=(await f.ready(secondVote)).room;
  armed(room);
  const second=Date.now()+8000;
  room=(await f.choose(room.revision,'spectator',1)).room;
  held(room);
  await f.ready(secondVote,true,f.host.token,409);
  t.mock.timers.tick(8001);
  await Promise.all([f.wake(original),f.wake(second)]);
  held(await f.read());
  const thirdVote=room.revision;
  room=(await f.ready(thirdVote)).room;
  room=(await f.post({op:'spectators',revision:room.revision,spectatorSeats:[true,false]})).room;
  held(room);
  assert.equal(room.role,'organizer');
  await f.ready(thirdVote,true,f.host.token,403);
  room=(await f.choose(room.revision,'spectator',0)).room;
  held(room);
  await f.ready(thirdVote,true,f.host.token,409);
  room=(await f.ready(room.revision)).room;
  room=(await f.choose(room.revision,'visitor')).room;
  held(room);
  t.mock.timers.tick(8001);
  held(await f.read());
});

for(const hostRole of ['organizer','spectator']){
  test(`a host created as ${hostRole} can explicitly arm the eight-second fallback from their spectator seat`,async t=>{
    const f=await openRoom(t,{hostRole});
    const seated=hostRole==='organizer' ? (await f.choose(f.host.room.revision,'spectator',0)).room : f.host.room;
    held(seated);
    assert.equal(seated.role,'spectator');
    t.mock.timers.tick(8001);
    held(await f.read());
    const room=(await f.ready(seated.revision)).room;
    armed(room);
    const deadline=Date.now()+8000;
    t.mock.timers.tick(7999);
    assert.equal((await f.read()).startInMs,1);
    await f.wake(deadline);
    assert.equal(f.stored().game,null);
    t.mock.timers.tick(1);
    await Promise.all([f.wake(deadline),f.wake(deadline)]);
    assert.equal(f.stored().revision,room.revision+1);
    assert.equal((await f.read()).phase,'playing');
    assert.equal(JSON.parse(f.stored().game).log.filter(e=>e.type==='start').length,1);
  });
}

test('an old automatic deadline saved before spectator confirmation existed cannot launch a waiting AI showcase',async t=>{
  const f=await openRoom(t,{hostRole:'spectator'});
  const deadline=Date.now()+8000;
  f.sqlite.prepare("UPDATE game_rooms SET members=json_set(members,'$[0].startAt',?,'$[0].startRevision',revision) WHERE code=?").run(deadline,f.code);
  t.mock.timers.tick(8000);
  await f.wake(deadline);
  assert.equal(f.stored().game,null);
  const room=await f.read();
  held(room);
  const fresh=(await f.ready(room.revision)).room;
  armed(fresh);
  await f.wake(deadline);
  assert.equal(f.stored().game,null);
});

test('an external agent in a mixed computer roster retains its own ready vote; the organizer can remain in the lobby',async t=>{
  const f=await openRoom(t,{kinds:['agent','bot']});
  assert.equal(f.host.room.hostSpectatorRequired,false);
  assert.equal(f.host.room.canStart,false);
  const agent=await f.post({op:'join',name:'Remote agent',controller:'agent'},null);
  const guest=await f.post({op:'watch',name:'Observer'},null);
  await f.ready(guest.room.revision,true,guest.token,403);
  const room=(await f.ready(guest.room.revision,true,agent.token)).room;
  assert.equal(room.startInMs,8000);
  assert.equal(room.canStart,true);
  t.mock.timers.tick(8000);
  const started=await f.read(guest.token);
  assert.equal(started.phase,'playing');
  assert.equal((await f.read()).game,null,'the organizer stayed unseated throughout');
});

test('the Worker schedules its first wake on host confirmation and schedules only one wake per fresh confirmation',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.UTC(2026,0,1)});
  const {db}=roomFixture(t);
  const wakes=[];
  async function send(body,token){
    const request=new Request('https://game.test/api/room',{method:'POST',body:JSON.stringify(body),
      headers:{'Content-Type':'application/json',...(token && {Authorization:'Bearer '+token})}});
    const response=await handleRoom(request,db,(code,deadline)=>wakes.push({code,deadline}));
    assert.equal(response.status,body.op==='create'?201:200);
    return response.json();
  }
  const host=await send({op:'create',hostRole:'organizer',name:'Host',spectatorSeats:[false,false],
    seats:[{kind:'bot',team:0},{kind:'bot',team:1}]});
  const {code}=host.room;
  const open=await send({code,op:'spectators',spectatorSeats:[true,false],revision:host.room.revision},host.token);
  const taken=await send({code,op:'chooseSeat',role:'spectator',seat:0,revision:open.room.revision},host.token);
  assert.deepEqual(wakes,[]);
  const vote={code,op:'ready',ready:true,revision:taken.room.revision};
  const first=await send(vote,host.token);
  const deadline=Date.now()+8000;
  t.mock.timers.tick(900);
  await send(vote,host.token);
  const cancelled=await send({...vote,ready:false,revision:first.room.revision},host.token);
  assert.deepEqual(wakes,[{code,deadline}]);
  await send({...vote,revision:cancelled.room.revision},host.token);
  assert.deepEqual(wakes,[{code,deadline},{code,deadline:deadline+900}]);
});
