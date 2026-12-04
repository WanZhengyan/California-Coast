import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {readFileSync} from 'node:fs';
import {mkdir, mkdtemp, readdir, readFile, rm, stat, writeFile} from 'node:fs/promises';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {DatabaseSync} from 'node:sqlite';
import {setImmediate} from 'node:timers/promises';
import {test} from 'node:test';
import {playRoomAgent} from '../docs/agent-client.js';
import {chooseBotActionFromView} from '../docs/rules.js';
import {handleRoom} from '../lib/room-service.js';
import {seatTicket} from '../scripts/room-agent.mjs';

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

test('an agent rechecks a long presentation hold and replans from the board after a spectator speeds it up', async () => {
  const code='ABC234', ticket='a'.repeat(48), waits=[], attempts=[], reads=[];
  const active={phase:'playing',round:1,turn:0,teamPhase:{activeSeats:[0,1],readySeats:[],orderKey:'allies'}};
  const room={code,you:1,phase:'playing',players:[{controller:'agent'},{controller:'agent'}],orderReceipts:[]};
  const frames=[
    {revision:11,turnDelayMs:450},
    {revision:11,turnDelayMs:0},
    {revision:13,turnDelayMs:0}
  ];
  const snapshot=frame=>({...room,...frame,game:{...active,observedRevision:frame.revision}});
  const fetchImpl=async (url,options)=>{
    const body=options.body && JSON.parse(options.body);
    if(body?.op==='join')return Response.json({token:ticket,room:snapshot({revision:10,turnDelayMs:12000})});
    if(!body){
      assert.equal(url.searchParams.has('revision'),false,'refresh timing even when the map revision is unchanged');
      const frame=frames.shift();
      reads.push(frame.revision);
      return Response.json({room:snapshot(frame)});
    }
    attempts.push(body);
    if(attempts.length===1)return Response.json({error:'An ally moved first.',retryAfterMs:6000},{status:429});
    return Response.json({room:{...room,phase:'finished',game:{winners:[0,1]}}});
  };
  const result=await playRoomAgent({server:'https://game.test',code,name:'Ally',ticket,fetchImpl,
    wait:async ms=>{waits.push(ms);},chooseAction:view=>({type:'move',tile:'tile-'+view.observedRevision})});
  assert.deepEqual(reads,[11,11,13]);
  assert.equal(waits.length,3);
  assert.ok(waits[0]>=600 && waits[0]<=1500 && waits[2]>=600 && waits[2]<=1500);
  assert.equal(waits[1],450);
  assert.deepEqual(attempts.map(order=>[order.revision,order.action.tile]),[[11,'tile-11'],[13,'tile-13']]);
  assert.equal(result.phase,'finished');
});

test('a waiting agent tracks fast handoffs and backs off while the board stays unchanged', async () => {
  const code='ABC234', ticket='a'.repeat(48), waits=[];
  const room={code,you:0,phase:'playing',revision:1,players:[{controller:'agent'}],
    game:{phase:'playing',turn:1,round:1},agentPollMs:100};
  const fetchImpl=async (url,options)=>{
    const body=options.body && JSON.parse(options.body);
    if(body?.op==='join')return Response.json({room,token:ticket});
    if(waits.length<=4)return new Response(null,{status:204});
    if(waits.length===5)return Response.json({room:{...room,revision:2}});
    return Response.json({room:{...room,phase:'finished',game:{winners:[0]}}});
  };
  await playRoomAgent({server:'https://game.test',code,name:'Ally',ticket,fetchImpl,wait:async ms=>{waits.push(ms);}});
  assert.deepEqual(waits,[100,200,400,600,600,100]);
});

test('contested spectator playback slots cannot exhaust the external agent’s per-turn order budget', async () => {
  const code='ABC234', ticket='a'.repeat(48);
  const room={code,you:0,phase:'playing',revision:4,players:[{controller:'agent'}],orderReceipts:[],
    game:{phase:'playing',turn:0,round:3}};
  let attempts=0, waits=0;
  const fetchImpl=async (url,options)=>{
    const body=options.body && JSON.parse(options.body);
    if(body?.op==='join')return Response.json({token:ticket,room});
    if(!body)return Response.json({room});
    assert.equal(body.action.type,'move');
    if(++attempts<=193)return Response.json({error:'Another agent acted.',retryAfterMs:25},{status:429});
    return Response.json({room:{...room,phase:'finished',game:{winners:[0]}}});
  };
  await playRoomAgent({server:'https://game.test',code,name:'Ally',ticket,fetchImpl,
    wait:async ms=>{assert.equal(ms,25);waits++;},chooseAction:()=>({type:'move',tile:'1,1'})});
  assert.equal(attempts,194);
  assert.equal(waits,193);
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

test('the default external governor plans distinct cities from a private seat and retries one batch receipt',async()=>{
  const {createGame,applyAction,campaignView,planCityOrders}=await import('../docs/rules.js');
  const server='https://game.test',ticket='b'.repeat(48),code='ABC234';
  let state=createGame([{name:'Governor',bot:true,difficulty:'hard'},{name:'Rival'}],'la',{mapSize:'large',seed:881,campaignVariety:true});
  for(let i=0;i<2;i++)state=applyAction(state,0,chooseBotActionFromView(campaignView(state,0),'hard'));
  const view=campaignView(state,0),before=JSON.stringify(view);
  const first=chooseBotActionFromView(view,'hard');
  const orders=planCityOrders(view,0,first,'hard');
  assert.deepEqual(orders.map(order=>order.item),['melee','scout']);
  assert.equal(new Set(orders.map(order=>order.city)).size,2);
  const afterFirst=applyAction(state,0,first);
  assert.deepEqual(chooseBotActionFromView(campaignView(afterFirst,0),'hard'),orders[1]);
  assert.equal(JSON.stringify(view),before);
  const room={code,phase:'playing',you:0,revision:9,game:view,cityOrderLimit:8,orderReceipts:[],players:[{controller:'agent'}]};
  const posts=[];
  const fetchImpl=async(url,options)=>{
    const body=JSON.parse(options.body);
    if(body.op==='join')return Response.json({token:ticket,room});
    posts.push(body);
    if(posts.length===1)throw new TypeError('Lost the first delivery');
    return Response.json({room:{...room,phase:'finished',game:{winners:[0]}}});
  };
  await playRoomAgent({server,code,name:'Governor',ticket,fetchImpl,wait:async()=>{}});
  assert.deepEqual(posts[0].action,{type:'cityOrders',orders});
  assert.match(posts[0].actionId,/^[\da-f]{32}$/);assert.deepEqual(posts[1],posts[0]);
});

test('custom city groups negotiate older servers, and invalid or rejected groups never become partial purchases',async()=>{
  const server='https://game.test',ticket='b'.repeat(48),code='ABC234';
  const orders=['c1','c2'].map(city=>({type:'focus',city,item:'food'}));
  const group={type:'cityOrders',orders};
  const base={code,phase:'playing',you:0,revision:3,players:[{controller:'agent'}],
    game:{turn:0,phase:'playing',round:1,cities:orders.map(order=>({id:order.city,seat:0}))}};
  for(const limit of [1,8]){
    const room={...base,...(limit>1 && {cityOrderLimit:limit})},posts=[];
    const fetchImpl=async(url,options)=>{
      const body=options.body && JSON.parse(options.body);
      if(body?.op==='join')return Response.json({token:ticket,room});
      if(!body)return Response.json({room});
      posts.push(body.action);
      if(limit>1 && posts.length===1)return Response.json({error:'Insufficient combined budget.'},{status:422});
      return Response.json({room:{...room,phase:'finished',game:{winners:[0]}}});
    };
    await playRoomAgent({server,code,name:'Custom',ticket,fetchImpl,wait:async()=>{},chooseAction:(view,context)=>{
      assert.equal(context.cityOrderLimit,limit);
      return context.rejected ? {type:'end'} : group;
    }});
    assert.deepEqual(posts,limit===1?[orders[0]]:[group,{type:'end'}]);
  }
  let requests=0;
  await assert.rejects(playRoomAgent({server,code,name:'Bad group',ticket,
    fetchImpl:async()=>{requests++;return Response.json({token:ticket,room:base});},
    chooseAction:()=>({type:'cityOrders',orders:[orders[0],{type:'move',unit:'u',tile:'2,0'}]})}),/different cities/);
  assert.equal(requests,1);
});

test('default agent tickets recover only a matching older seat and prefer the current directory', async t => {
  const root = await mkdtemp(join(tmpdir(), 'coast-agent-'));
  t.after(() => rm(root, {recursive:true, force:true}));
  const origin = 'https://game.test', code = 'ABC234', name = 'Pilot';
  const filename = createHash('sha256').update(JSON.stringify([origin,code,name])).digest('hex') + '.seat';
  const oldDir = join(root, '.civilization-ca', 'agents');
  const currentDir = join(root, '.california-coast', 'agents');
  const archivedTicket = 'a'.repeat(48);
  await mkdir(oldDir, {recursive:true});
  await writeFile(join(oldDir, filename), archivedTicket);

  const matched = await seatTicket(origin, code, name, undefined, root);
  assert.equal(matched, archivedTicket);
  assert.equal(await readFile(join(currentDir, filename), 'utf8'), archivedTicket);
  if (process.platform !== 'win32') assert.equal((await stat(join(currentDir, filename))).mode & 0o777, 0o600);
  await writeFile(join(oldDir, filename), 'b'.repeat(48));
  assert.equal(await seatTicket(origin, code, name, undefined, root), matched);

  for (const identity of [[origin,code,'Skipper'],[origin,'BCD345',name],['https://example.org',code,name]]) {
    const replies = await Promise.all([0,1].map(() => seatTicket(...identity, undefined, root)));
    assert.equal(replies[0], replies[1]);
    assert.match(replies[0], /^[a-f0-9]{48}$/);
    assert.notEqual(replies[0], archivedTicket);
  }
  assert.equal((await readdir(currentDir)).length, 4);

  const custom = join(root, 'my-seats');
  const customTicket = await seatTicket(origin, code, name, custom, root);
  assert.notEqual(customTicket, matched);
  assert.equal(await seatTicket(origin, code, name, custom, root), customTicket);
  assert.equal(await readFile(join(custom, filename), 'utf8'), customTicket);
  assert.equal(await readFile(join(oldDir, filename), 'utf8'), 'b'.repeat(48));
});
