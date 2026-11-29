import {test} from 'node:test';
import assert from 'node:assert/strict';
import {roomFixture} from './room-fixture.js';
import {translate} from '../docs/i18n.js';

function hostSetup(kinds=['human','human'],gallery=[true,true]) {
  return {op:'create',hostRole:'organizer',name:'Room host',ticket:'aa'.repeat(24),spectatorSeats:gallery,
    seats:kinds.map((kind,team)=>({kind,team}))};
}
const open=(f,body)=>f.call('POST',body,null,201);
const read=(f,code,token)=>f.call('GET',{code},token).then(result=>result.room);
const enter=(f,code,name)=>f.call('POST',{op:'enter',code,name});
const change=(f,code,token,revision,role,seat,status=200)=>f.call('POST',{op:'chooseSeat',code,revision,role,seat},token,status);
const ready=(f,code,token,revision)=>f.call('POST',{op:'ready',code,revision,ready:true},token);

function privateView(room) {
  assert.equal(room.you,null);assert.equal(room.spectatorSeat,null);assert.equal(room.game,null);
  for(const field of ['orderReceipts','organizer','visitors','hash','ticket','token'])assert.equal(room[field],undefined);
  assert.doesNotMatch(JSON.stringify(room),/[a-f0-9]{48}/);
}

test('one ticket can organize, play, watch or wait without transferring host permissions to seat zero',async t=>{
  const f=roomFixture(t),setup=hostSetup(['human','human','agent','bot']);
  const host=await open(f,setup),code=host.room.code;
  privateView(host.room);assert.equal(host.room.role,'organizer');assert.equal(host.room.host,null);
  assert.ok(host.room.isHost && host.room.unifiedLobby && host.room.players[0].open);
  assert.equal((await f.call('POST',setup)).room.code,code);
  const guest=await enter(f,code,'Guest');privateView(guest.room);assert.equal(guest.room.isHost,false);
  const first=await change(f,code,guest.token,guest.room.revision,'player',0);
  assert.equal(first.room.you,0);assert.equal(first.room.isHost,false);assert.equal(first.room.host,null);
  await f.call('POST',{op:'spectators',code,revision:first.room.revision,spectatorSeats:[false,false]},guest.token,403);
  await change(f,code,host.token,first.room.revision,'player',0,409);
  await change(f,code,host.token,first.room.revision,'player',2,409);
  await change(f,code,host.token,first.room.revision,'player',3,409);
  const mine=await change(f,code,host.token,first.room.revision,'player',1);
  assert.equal(mine.room.host,1);assert.equal(mine.room.isHost,true);
  const oldRevision=mine.room.revision;
  const chosen=await f.call('POST',{op:'civilization',code,revision:oldRevision,civilization:'valley'},host.token);
  const wasReady=await ready(f,code,host.token,chosen.room.revision);
  const gallery=await change(f,code,host.token,wasReady.room.revision,'spectator',1);
  assert.equal(gallery.room.host,null);assert.equal(gallery.room.spectators[1].host,true);
  assert.equal(gallery.room.players[1].open,true);assert.equal(gallery.room.players[1].ready,false);
  assert.equal(gallery.room.players[1].civilization,'random');
  assert.equal((await f.call('POST',setup)).room.spectatorSeat,1);
  const ownSeat=await change(f,code,host.token,gallery.room.revision,'player',1);
  await f.call('POST',{op:'ready',code,revision:oldRevision,ready:true},host.token,409);
  assert.equal(ownSeat.room.players[1].ready,false);
  const detached=await change(f,code,host.token,ownSeat.room.revision,'visitor');
  assert.equal(detached.room.role,'organizer');privateView(detached.room);
  const agent=await f.call('POST',{op:'join',code,name:'CPU',controller:'agent'});
  assert.equal(agent.room.you,2);
  await change(f,code,agent.token,agent.room.revision,'spectator',0,403);
});

test('concurrent claims preserve exactly one owner; a failed move never releases the claimant’s current place',async t=>{
  const f=roomFixture(t),host=await open(f,hostSetup()),code=host.room.code;
  const a=await enter(f,code,'A'),b=await enter(f,code,'B');
  const request={op:'chooseSeat',code,role:'player',seat:0,revision:b.room.revision};
  const results=await Promise.all([a,b].map(person=>f.request('POST',request,person.token)));
  assert.deepEqual(results.map(r=>r.status).sort(),[200,409]);
  const winner=results[0].status===200?a:b,loser=winner===a?b:a;
  assert.equal((await f.call('POST',request,winner.token)).room.you,0);
  const before=await read(f,code,loser.token);privateView(before);
  const other=await change(f,code,loser.token,before.revision,'player',1);
  await change(f,code,winner.token,other.room.revision,'player',1,409);
  assert.equal((await read(f,code,winner.token)).you,0);
  const watching=await change(f,code,winner.token,other.room.revision,'spectator',0);
  const joined=await f.call('POST',{op:'enter',code,name:'Recovered',ticket:winner.token});
  assert.equal(joined.room.spectatorSeat,0);assert.equal(joined.room.revision,watching.room.revision);
  await f.call('POST',{op:'ready',code,revision:watching.room.revision,ready:true},winner.token,403);
});

test('cancelled readiness, revocation, launch and active-room access all obey current seat credentials',async t=>{
  const f=roomFixture(t),host=await open(f,hostSetup(['human','bot'])),code=host.room.code;
  const visitor=await enter(f,code,'Waiting'),candidate=await enter(f,code,'Player');
  const player=await change(f,code,candidate.token,candidate.room.revision,'player',0);
  const waiting=await ready(f,code,candidate.token,player.room.revision);assert.ok(waiting.room.startInMs>0);
  const gallery=await change(f,code,candidate.token,waiting.room.revision,'spectator',1);
  assert.equal(gallery.room.startInMs,null);assert.equal(gallery.room.canStart,false);
  const neutral=await f.call('POST',{op:'spectators',code,revision:gallery.room.revision,spectatorSeats:[true,false]},host.token);
  privateView(await read(f,code,candidate.token));
  const filled=await change(f,code,visitor.token,neutral.room.revision,'player',0);
  const prepared=await ready(f,code,visitor.token,filled.room.revision);
  const launched=await f.call('POST',{op:'start',code,revision:prepared.room.revision},host.token);
  assert.equal(launched.room.role,'organizer');assert.equal(launched.room.phase,'playing');privateView(launched.room);
  privateView(await read(f,code,candidate.token));
  const actor=await read(f,code,visitor.token);assert.equal(actor.game.intel.seat,0);assert.ok(actor.game.board);
  await change(f,code,visitor.token,actor.revision,'spectator',0,409);
  await change(f,code,candidate.token,actor.revision,'player',0,409);
  const broadcast=await change(f,code,host.token,actor.revision,'spectator',0);assert.equal(broadcast.room.game.intel,undefined);
  assert.ok(broadcast.room.isHost && broadcast.room.game.board);
  await f.call('POST',{op:'action',code,revision:broadcast.room.revision,action:{type:'end'}},host.token,403);
  const closed=await f.call('POST',{op:'spectators',code,revision:broadcast.room.revision,spectatorSeats:[false,false]},host.token);
  assert.ok(closed.room.isHost);privateView(closed.room);
  privateView((await enter(f,code,'Late arrival')).room);
});

test('all-computer rooms with closed galleries remain in the lobby and legacy join/watch preserve projections',async t=>{
  const f=roomFixture(t);
  const invalid=await f.call('POST',hostSetup(['bot'],[false,false]),null,400);
  assert.equal(invalid.error,'Choose two to eight player seats.');
  assert.equal(translate(invalid.error,'zh-CN'),'请选择 2 至 8 个参战席位。');
  const host=await open(f,hostSetup(['bot','bot'],[false,false])),code=host.room.code;
  assert.equal(host.room.canStart,false);assert.equal(host.room.startInMs,null);
  await f.call('POST',{op:'start',code,revision:host.room.revision},host.token,409);
  privateView(await read(f,code,host.token));
  const old=await open(f,{op:'create',name:'Legacy',spectatorSeats:[true,false]});
  const guest=await f.call('POST',{op:'join',code:old.room.code,name:'Original seat'});assert.equal(guest.room.you,1);
  const viewer=await f.call('POST',{op:'watch',code:old.room.code,name:'Watcher'});
  assert.equal((await f.call('POST',{op:'enter',code:old.room.code,name:'Recover',ticket:viewer.token})).room.role,'spectator');
  await change(f,old.room.code,guest.token,viewer.room.revision,'spectator',0,409);
});

test('explicit human seats cannot be consumed by external agents even when the organizer configures no agent seats',async t=>{
  const f=roomFixture(t),host=await open(f,hostSetup(['human','human'])),code=host.room.code;
  await f.call('POST',{op:'join',code,name:'Agent',controller:'agent'},null,409);
  assert.ok((await read(f,code,host.token)).players.every(p=>p.open));
  const old=await open(f,{op:'create',name:'Legacy',seats:[{kind:'human',team:0},{kind:'human',team:1}]});
  assert.equal((await f.call('POST',{op:'join',code:old.room.code,name:'Agent',controller:'agent'})).room.you,1);
});

test('active observer claims survive unrelated revisions while stale clicks cannot take a different seat or undo a later choice',async t=>{
  const f=roomFixture(t),host=await open(f,hostSetup(['bot','bot'])),code=host.room.code;
  const visitor=await enter(f,code,'Watcher');
  const seated=await change(f,code,host.token,visitor.room.revision,'spectator',0);
  const confirmed=await ready(f,code,host.token,seated.room.revision);
  const live=await f.call('POST',{op:'start',code,revision:confirmed.room.revision},host.token);
  const active=await change(f,code,host.token,live.room.revision,'visitor');
  await enter(f,code,'Another arrival');
  const watch=await change(f,code,visitor.token,active.room.revision,'spectator',1);
  assert.equal(watch.room.spectatorSeat,1);
  const move=await change(f,code,visitor.token,watch.room.revision,'spectator',0);
  await change(f,code,visitor.token,watch.room.revision,'visitor',undefined,409);
  assert.equal((await f.call('POST',{op:'enter',code,name:'Recovered',ticket:visitor.token})).room.spectatorSeat,0);
  await enter(f,code,'Another unrelated change');
  const released=await change(f,code,visitor.token,move.room.revision,'visitor');privateView(released.room);
  const latest=await read(f,code,host.token);
  const taken=await change(f,code,host.token,latest.revision,'spectator',1);
  await change(f,code,host.token,taken.room.revision,'visitor');
  await change(f,code,visitor.token,released.room.revision,'spectator',1,409);
});
