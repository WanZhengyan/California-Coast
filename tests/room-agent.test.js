import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {DatabaseSync} from 'node:sqlite';
import {setImmediate} from 'node:timers/promises';
import {test} from 'node:test';
import {playRoomAgent} from '../docs/agent-client.js';
import {chooseBotActionFromView} from '../docs/rules.js';
import {handleRoom} from '../lib/room-service.js';

test('two agents ready themselves, start without a host and recover a lost order response', {timeout:20000}, async t => {
  const sqlite = new DatabaseSync(':memory:');
  t.after(() => sqlite.close());
  sqlite.exec(readFileSync(new URL('../drizzle/0000_game_rooms.sql', import.meta.url), 'utf8'));
  const db = {prepare(sql) {
    const statement = sqlite.prepare(sql);
    return {bind(...params) {
      return {
        async first() { return statement.get(...params) ?? null; },
        async run() { return {meta:{changes:statement.run(...params).changes}}; }
      };
    }};
  }};
  const server = 'https://game.test';
  async function hostCall(body, token) {
    const headers = {'Content-Type':'application/json'};
    if (token) headers.Authorization = 'Bearer ' + token;
    const request = new Request(server + '/api/room', {
      method:'POST', headers, body:JSON.stringify(body)
    });
    const response = await handleRoom(request, db);
    const data = await response.json();
    assert.ok(response.ok, data.error);
    return data;
  }
  const {room:lobby} = await hostCall({
    op:'create', name:'Commentator', hostRole:'spectator', spectatorSeats:[true,true],
    seats:[{kind:'agent',team:0},{kind:'agent',team:1}]
  });
  const code = lobby.code;
  const controller = new AbortController();
  t.after(() => controller.abort());
  t.mock.timers.enable({apis:['Date'], now:Date.now()});
  const wait = async ms => {t.mock.timers.tick(ms); await setImmediate();};

  let lostReceipt, retried = false, lostReady = false;
  const readySeats = new Set();
  const ended = new Set(), byName = new Map();
  const fetchImpl = async (url, options) => {
    const body = options.body && JSON.parse(options.body);
    if (body?.op === 'action' && body.actionId === lostReceipt) retried = true;
    const response = await handleRoom(new Request(url,options), db);
    if (body?.op === 'ready' && response.ok) {
      assert.equal(body.ready,true);
      const {room} = await response.clone().json();
      assert.equal(room.players[room.you].ready,true);
      readySeats.add(room.you);
      if (!lostReady) {
        lostReady = true;
        throw new TypeError('Connection interrupted after the server accepted readiness.');
      }
    }
    if (response.ok && body?.op === 'action') {
      if (body.action.type === 'found' && !lostReceipt) {
        lostReceipt = body.actionId;
        throw new TypeError('Connection interrupted after the server committed the order.');
      }
      if (body.action.type === 'end') {
        const {room} = await response.clone().json();
        ended.add(room.you);
        if (ended.size === 2) controller.abort();
      }
    }
    return response;
  };

  const clients = ['North','South'].map((name,i) => playRoomAgent({
    server, code, name, ticket:(i+1).toString().repeat(48), fetchImpl, wait, signal:controller.signal,
    async chooseAction(view, {seat}) {
      byName.set(name,seat);
      assert.equal(view.intel.seat, seat);
      assert.equal(view.turn, seat);
      return chooseBotActionFromView(view);
    }
  }));
  const result = await Promise.allSettled(clients);
  assert.ok(result.every(entry => entry.status === 'rejected' && entry.reason?.name === 'AbortError'),
    result.map(entry => entry.reason?.message).join(' / '));
  assert.equal(new Set(byName.values()).size,2);
  assert.equal(ended.size,2);
  assert.equal(readySeats.size,2);
  assert.ok(lostReady);
  assert.ok(retried,'an interrupted POST reused its original action receipt');
  const saved = JSON.parse(sqlite.prepare('SELECT game FROM game_rooms WHERE code = ?').get(code).game);
  assert.equal(saved.round,2);
  assert.deepEqual(saved.cities.map(city => city.originalSeat).sort(),[0,1]);
});

test('the agent waits for the turn handoff and returns the final result', async () => {
  const ticket = 'a'.repeat(48), code = 'ABC234';
  const active = {phase:'playing',turn:0,round:1,intel:{seat:0}};
  let snapshot = {code,you:0,phase:'playing',revision:3,players:[{controller:'agent'}],
    orderReceipts:[],game:active,turnDelayMs:940};
  const waits = [], attempts = [];
  const fetchImpl = async (url,options) => {
    const body = options.body && JSON.parse(options.body);
    if (body?.op === 'join') return Response.json({token:ticket,room:snapshot});
    assert.equal(options.headers.Authorization,'Bearer '+ticket);
    if (!body) return Response.json({room:{...snapshot,turnDelayMs:0}});
    attempts.push(body);
    if (attempts.length === 1) return Response.json({error:'Turn handoff.',retryAfterMs:80},{status:429});
    snapshot = {...snapshot,phase:'finished',game:{phase:'finished',winners:[0]}};
    return Response.json({room:snapshot});
  };
  const room = await playRoomAgent({server:'https://game.test',code,name:'Pilot',ticket,fetchImpl,
    wait:async ms => {waits.push(ms);},chooseAction:() => ({type:'end'})});
  assert.deepEqual(waits,[940,80]);
  assert.equal(attempts.length,2);
  assert.deepEqual(room.game.winners,[0]);
});


test('reconnecting an already-ready agent or joining a legacy lobby simply resumes polling', async () => {
  for (const check of [true, false]) {
    const code = 'ABC234', ticket = 'a'.repeat(48);
    const room = {code, you:0, phase:'lobby', revision:6, readyCheck:check,
      players:[{controller:'agent', ready:check}]};
    const methods = [];
    const fetchImpl = async (url, options) => {
      methods.push(options.method);
      if (options.method === 'POST') {
        assert.equal(JSON.parse(options.body).op,'join');
        return Response.json({token:ticket,room});
      }
      assert.equal(url.searchParams.get('revision'),'6');
      return Response.json({room:{...room,phase:'finished',game:{winners:[0]}}});
    };
    await playRoomAgent({server:'https://game.test',code,name:'Pilot',ticket,fetchImpl,wait:async () => {}});
    assert.deepEqual(methods,['POST','GET']);
  }
});

test('a concurrent lobby edit refreshes the agent’s readiness revision', async () => {
  const ticket = 'a'.repeat(48), code = 'ABC234';
  const lobby = {code, you:1, readyCheck:true, phase:'lobby', players:[
    {controller:'human', ready:false}, {controller:'agent', ready:false}
  ]};
  const readyRevisions = [];
  const fetchImpl = async (url, options) => {
    const body = options.body && JSON.parse(options.body);
    if (body?.op === 'join') return Response.json({token:ticket,room:{...lobby,revision:4}});
    if (body?.op === 'ready') {
      assert.equal(options.headers.Authorization,'Bearer '+ticket);
      assert.equal(Object.hasOwn(body,'seat'),false);
      assert.equal(body.ready,true);
      readyRevisions.push(body.revision);
      if (body.revision === 4) return Response.json({error:'The lobby changed.'},{status:409});
      assert.equal(body.revision,5);
      return Response.json({room:{...lobby,revision:6,players:[lobby.players[0],{controller:'agent',ready:true}]}});
    }
    if (!url.searchParams.has('revision')) return Response.json({room:{...lobby,revision:5}});
    return Response.json({room:{...lobby,phase:'finished',game:{winners:[1]}}});
  };
  await playRoomAgent({server:'https://game.test',code,name:'Pilot',ticket,fetchImpl,wait:async () => {}});
  assert.deepEqual(readyRevisions,[4,5]);
});
