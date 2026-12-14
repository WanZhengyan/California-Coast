import test from 'node:test';
import assert from 'node:assert/strict';
import {captureRoomOrder} from '../docs/room-turn.js';
import {getMovePath} from '../docs/rules.js';
import {roomFixture} from './room-fixture.js';

async function makeRoom(t,kinds,teams=kinds.map((_,seat)=>seat)) {
  t.mock.timers.enable({apis:['Date'],now:Date.UTC(2026,0,1)});
  const f=roomFixture(t);
  const host=await f.call('POST',{op:'create',name:'Organizer',hostRole:'organizer',spectatorSeats:[true,true],
    seats:kinds.map((kind,seat)=>({kind,team:teams[seat],...(kind==='bot' && {difficulty:'easy'})}))},null,201);
  const {code}=host.room;
  const read=async token=>(await f.call('GET',{code},token)).room;
  const send=(op,token,body,expected=200)=>f.call('POST',{op,code,...body},token,expected);
  const players=[];
  let room=host.room;
  for(const [seat,kind] of kinds.entries()){
    if(kind==='bot')continue;
    const actor=await send('join',null,{name:'Player '+seat,controller:kind});
    players[seat]=actor.token;
    room=(await send('ready',actor.token,{revision:actor.room.revision,ready:true})).room;
  }
  room=(await send('chooseSeat',host.token,{revision:room.revision,role:'spectator',seat:0})).room;
  const guest=await send('watch',null,{name:'Guest spectator'});
  const visitor=await send('enter',null,{name:'Lobby visitor'});
  room=await read(host.token);
  assert.equal(room.watchSpeed,undefined,'the menu is available only during a live machine game');
  await send('watchSpeed',guest.token,{revision:room.revision,speed:2},409);
  if(kinds.every(kind=>kind==='bot'))room=(await send('ready',host.token,{revision:room.revision,ready:true})).room;
  const live=(await send('start',host.token,{revision:room.revision})).room;
  return {f,code,live,players,host:host.token,guest:guest.token,visitor:visitor.token,read,send,
    speed:(token,speed,revision,expected=200)=>send('watchSpeed',token,{speed,revision},expected)};
}

async function settleOrder(match,token) {
  const room=await match.read(token);
  const settler=room.game.units.find(unit=>unit.seat===room.you && unit.type==='settler');
  assert.ok(settler,'the active agent has its actual opening settler');
  return captureRoomOrder(room,{type:'found',unit:settler.id});
}

test('seated spectators share the speed and its remaining time only during play',async t=>{
  const m=await makeRoom(t,['bot','bot']);
  assert.equal(m.live.watchSpeed,1);
  assert.equal(m.live.botDelayMs,3000);
  const visitor=await m.read(m.visitor);
  assert.equal(visitor.watchSpeed,undefined);
  await m.speed(m.visitor,2,visitor.revision,403);
  await m.speed(null,2,visitor.revision,401);
  assert.deepEqual(m.live.watchSpeeds,[1,2,4,8,16,32]);
  for(const invalid of [0,3,64,'2',null])await m.speed(m.guest,invalid,m.live.revision,400);
  t.mock.timers.tick(1000);
  const fast=(await m.speed(m.guest,2,m.live.revision)).room;
  assert.equal(fast.watchSpeed,2);
  assert.equal(fast.botDelayMs,1000);
  const shared=await m.read(m.host);
  assert.equal(shared.watchSpeed,2);
  assert.equal(shared.revision,fast.revision);
  assert.deepEqual(shared.game,m.live.game);
  const retry=(await m.speed(m.guest,2,m.live.revision)).room;
  assert.equal(retry.revision,fast.revision,'retransmitting the same speed is idempotent');
  await m.speed(m.host,4,m.live.revision,409);
  t.mock.timers.tick(200);
  const fastest=(await m.speed(m.host,4,fast.revision)).room;
  assert.equal(fastest.botDelayMs,400);
  t.mock.timers.tick(399);
  await m.f.call('GET',{code:m.code,revision:fastest.revision},m.guest,204);
  t.mock.timers.tick(1);
  let next=await m.read(m.guest);
  assert.ok(next.revision>fastest.revision);
  // Private planning may use a complete work slice before a public move appears.
  for(let i=0;i<40 && !next.botDelayMs;i++)next=await m.read(m.guest);
  assert.ok(next.botDelayMs>0);
  assert.equal(next.watchSpeed,4);
  assert.notDeepEqual(next.game.log,m.live.game.log);
  // Speed changes can arrive after a normal computer order.
  const regular=(await m.speed(m.guest,1,fastest.revision)).room;
  assert.equal(regular.watchSpeed,1);
  assert.equal(regular.botDelayMs,next.botDelayMs*4);
  assert.deepEqual(regular.game,next.game);
  const unseated=(await m.send('chooseSeat',m.host,{role:'visitor',revision:regular.revision})).room;
  assert.equal(unseated.isHost,true);
  assert.equal(unseated.watchSpeed,undefined);
  await m.speed(m.host,2,unseated.revision,403);
  assert.equal((await m.read(m.guest)).watchSpeed,1);
});

test('remote-only spectators rescale the next order and retries cannot found or train twice',async t=>{
  // Seed 12 keeps the Scout in production at handoff. Faster starts (e.g. seed 2)
  // also play a completion highlight, so they cannot isolate the handoff clock.
  const secureRandom=crypto.getRandomValues.bind(crypto);
  t.mock.method(crypto,'getRandomValues',bytes=>
    bytes instanceof Uint32Array && bytes.length===1 ? bytes.fill(12) : secureRandom(bytes));
  const m=await makeRoom(t,['agent','agent']);
  const actor=m.players[m.live.game.turn];
  const actorView=await m.read(actor);
  assert.equal(actorView.watchSpeed,undefined);
  await m.speed(actor,4,actorView.revision,403);
  t.mock.timers.tick(250);
  const fast=(await m.speed(m.guest,32,m.live.revision)).room;
  const founding=await settleOrder(m,actor);
  const early=await m.f.call('POST',founding,actor,429);
  // An opening handoff of 1s had 750ms remaining at 1x.
  assert.equal(early.retryAfterMs,24);
  t.mock.timers.tick(early.retryAfterMs);
  const city=(await m.f.call('POST',founding,actor)).room;
  assert.equal(city.game.cities.filter(c=>c.seat===city.you).length,1);
  await m.f.call('POST',founding,actor,409);
  const watched=await m.read(m.host);
  assert.equal(watched.game.log.filter(e=>e.type==='found' && e.seat===city.you).length,1);
  assert.equal(watched.botDelayMs,125);
  assert.equal(city.agentPollMs,100);
  const production=captureRoomOrder(city,{type:'produce',city:city.game.cities.find(c=>c.seat===city.you).id,item:'scout'});
  const staleEnd=captureRoomOrder(city,{type:'end'});
  const earlyProduction=await m.f.call('POST',production,actor,429);
  assert.equal(earlyProduction.retryAfterMs,125);
  t.mock.timers.tick(50);
  const slow=(await m.speed(m.host,2,watched.revision)).room;
  assert.equal(slow.botDelayMs,1200);
  // Speed-only updates preserve the reviewed board and pending receipt.
  t.mock.timers.tick(1199);
  assert.equal((await m.f.call('POST',production,actor,429)).retryAfterMs,1);
  assert(!(await m.read(actor)).orderReceipts.includes(production.actionId));
  t.mock.timers.tick(1);
  const trained=(await m.f.call('POST',production,actor)).room;
  await m.f.call('POST',production,actor,409);
  await m.f.call('POST',staleEnd,actor,409); // An actual board update invalidates a sequential order.
  const board=await m.read(m.guest);
  assert.equal(board.game.log.filter(e=>e.type==='produce' && e.seat===city.you).length,1);
  assert.equal(board.botDelayMs,2000);
  assert(trained.orderReceipts.includes(production.actionId));
  assert(fast.revision<board.revision);
  t.mock.timers.tick(board.botDelayMs);
  await m.f.call('POST',captureRoomOrder(trained,{type:'end'}),actor);
  const rival=m.players[1-city.you],other=await m.read(rival);
  assert.equal(other.turnDelayMs,500);
  const settler=other.game.units.find(unit=>unit.seat===other.you && unit.type==='settler');
  const tile=other.game.intel.visible.find(id=>getMovePath(other.game,settler.id,id).length>0);
  assert.ok(tile,'the other agent can move its opening settler');
  const move=captureRoomOrder(other,{type:'move',unit:settler.id,tile});
  assert.equal((await m.f.call('POST',move,rival,429)).retryAfterMs,500);
  t.mock.timers.tick(500);
  await m.f.call('POST',move,rival);
  const moved=await m.read(m.guest);
  assert.equal(moved.game.units.find(unit=>unit.id===settler.id).tile,tile);
  assert.equal(moved.botDelayMs,1500);
});

test('allied external agents cannot overlap visible orders in a match with an opposing built-in computer',async t=>{
  const m=await makeRoom(t,['agent','agent','bot'],[0,0,1]);
  let room=(await m.speed(m.guest,4,m.live.revision)).room;
  // Either side can win the initiative draw. Let the computer complete its
  // opening through ordinary spectator polls if it drew first.
  for(let i=0;i<80 && room.game.teamPhase.activeSeats.includes(2);i++){
    t.mock.timers.tick(Math.max(room.botDelayMs,room.turnDelayMs||0,1));
    room=await m.read(m.guest);
  }
  assert.deepEqual([...room.game.teamPhase.activeSeats].sort(),[0,1]);
  t.mock.timers.tick(Math.max(room.botDelayMs,room.turnDelayMs || 0));
  const orders=await Promise.all(m.players.map(token=>settleOrder(m,token)));
  const together=await Promise.all(orders.map((order,i)=>m.f.request('POST',order,m.players[i])));
  assert.deepEqual(together.map(reply=>reply.status).sort(),[200,429]);
  const blocked=together.findIndex(reply=>reply.status===429);
  const delay=together[blocked].value.retryAfterMs;
  assert.equal(delay,1000);
  const first=await m.read(m.host);
  assert.equal(first.game.log.filter(e=>e.type==='found' && e.seat<2).length,1);
  t.mock.timers.tick(delay-1);
  assert.equal((await m.f.call('POST',orders[blocked],m.players[blocked],429)).retryAfterMs,1);
  t.mock.timers.tick(1);
  await m.f.call('POST',orders[blocked],m.players[blocked]);
  const second=await m.read(m.guest);
  assert.equal(second.game.log.filter(e=>e.type==='found' && e.seat<2).length,2);
  assert.equal(second.watchSpeed,4);
});

test('a game with a human participant keeps spectator speed unavailable and accepts consecutive human orders',async t=>{
  const m=await makeRoom(t,['human','agent']);
  let room=m.live;
  assert.equal(room.watchSpeed,undefined);
  await m.speed(m.guest,4,room.revision,403);
  if(room.game.turn===1){
    t.mock.timers.tick(room.turnDelayMs||0);
    const agent=await m.read(m.players[1]);
    await m.f.call('POST',captureRoomOrder(agent,{type:'end'}),m.players[1]);
    room=await m.read(m.guest);
  }
  assert.equal(room.game.turn,0);
  t.mock.timers.tick(room.turnDelayMs||0); // Keep the historical side handoff, if present.
  const time=Date.now(),human=m.players[0];
  const city=(await m.f.call('POST',await settleOrder(m,human),human)).room;
  const order=captureRoomOrder(city,{type:'produce',city:city.game.cities.find(c=>c.seat===0).id,item:'scout'});
  const production=(await m.f.call('POST',order,human)).room;
  assert(production.orderReceipts.includes(order.actionId));
  assert.equal(Date.now(),time);
  const watch=await m.read(m.guest);
  assert.equal(watch.watchSpeed,undefined);
  assert.equal(watch.botDelayMs,0);
});
