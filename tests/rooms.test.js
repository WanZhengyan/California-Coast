import assert from "node:assert/strict";
import { test } from "node:test";
import {createClassicGame} from './classic-game.js';
import {roomFixture} from './room-fixture.js';
import * as rules from "../docs/rules.js";
import {advanceGovernorOrders} from "../docs/apply-city-order-batch.js";

async function twoPlayers(fixture) {
  const {call} = fixture;
  const host = await call("POST", {op:"create", name:"Downtown"}, null, 201);
  const code = host.room.code;
  const guest = await call("POST", {op:"join", code, name:"海岸玩家"});
  return {
    code, host:host.token, guest:guest.token, revision:guest.room.revision,
    read: async token => (await call("GET", {code}, token)).room,
    start: async () => (await fixture.launch(code,host.token)).room,
    act: async (token, revision, action, expected=200) =>
      call("POST", {op:"action",code,revision,action}, token, expected),
  };
}

test("a gallery can read each agent handoff before the incoming player can submit an order",async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.UTC(2026,0,1)});
  const fixture=roomFixture(t);
  const observer=await fixture.call('POST',{
    op:'create',name:'Gallery',hostRole:'spectator',spectatorSeats:[true,false],
    seats:[{kind:'agent',team:0},{kind:'agent',team:1}]
  },null,201);
  const code=observer.room.code;
  const players=[];
  for(const name of ['North','South']){
    players.push(await fixture.call('POST',{op:'join',code,controller:'agent',name}));
  }
  let last=players[1].room;
  last=(await fixture.launch(code,observer.token)).room;
  assert.equal(last.turnDelayMs,1000);
  for(let handoff=0;handoff<3;handoff++){
    const seat=last.game.turn;
    const token=players[seat].token;
    const actionId=String(handoff+1).repeat(32);
    const action={op:'action',code,revision:last.revision,actionId,action:{type:'end'}};
    t.mock.timers.tick(999);
    const rejected=await fixture.call('POST',action,token,429);
    assert.equal(rejected.retryAfterMs,1);
    const watched=(await fixture.call('GET',{code},observer.token)).room;
    assert.equal(watched.revision,last.revision);
    assert.equal(watched.turnDelayMs,1);
    assert.equal(watched.game.turn,seat);
    const restored=(await fixture.call('GET',{code},token)).room;
    assert.ok(!restored.orderReceipts.includes(actionId));
    t.mock.timers.tick(1);
    last=(await fixture.call('POST',action,token)).room;
    assert.ok(last.orderReceipts.includes(actionId));
    assert.equal(last.turnDelayMs,1000);
    assert.equal(last.revision,restored.revision+1);
    assert.equal(last.game.turn,1-seat);
  }
});

test("a deferred built-in computer wakes on a gallery poll and yields to the external agent",async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.UTC(2026,0,1)});
  const fixture=roomFixture(t);
  const watcher=await fixture.call('POST',{op:'create',name:'Host',hostRole:'spectator',spectatorSeats:[true,false],
    seats:[{kind:'agent',team:0},{kind:'bot',team:1,difficulty:'easy'}]},null,201);
  const code=watcher.room.code;
  const agent=await fixture.call('POST',{op:'join',code,name:'Visitor',controller:'agent'});
  let room=(await fixture.launch(code,watcher.token)).room;
  if(room.game.turn===agent.room.you){
    t.mock.timers.tick(1000);
    room=(await fixture.call('POST',{op:'action',code,revision:room.revision,action:{type:'end'}},agent.token)).room;
  }
  assert.equal(room.game.turn,1);
  t.mock.timers.tick(999);
  await fixture.call('GET',{code,revision:room.revision},watcher.token,204);
  t.mock.timers.tick(1);
  for(let polls=0;room.game.turn===1 && polls<192;polls++){
    room=(await fixture.call('GET',{code},watcher.token)).room;
    if(room.game.turn===1)t.mock.timers.tick(room.botDelayMs);
  }
  assert.equal(room.game.turn,agent.room.you);
  assert.equal(room.turnDelayMs,1000);
  assert.ok(room.game.log.some(event=>event.seat===1 && event.type==='end'));
});

test("room ownership and capacity stay consistent across simultaneous joins", async t => {
  const fixture = roomFixture(t);
  const host = await fixture.call("POST", {op:"create",name:"Host"}, null, 201);
  const code = host.room.code;
  await fixture.call("GET", {code}, undefined, 401);
  const replies = await Promise.all(["A","B","C","D","E","F","G","H","I"].map(name =>
    fixture.request("POST", {op:"join",name,code})));
  assert.deepEqual(replies.map(x=>x.status).sort(), [200,200,200,200,200,200,200,409,409]);
  assert.ok(replies.filter(x=>x.status===409).every(x=>x.value.error==="All eight seats are taken."));
  const accepted = replies.filter(x=>x.status===200).map(x=>x.value);
  assert.deepEqual(accepted.map(x=>x.room.you).sort(),[1,2,3,4,5,6,7]);
  const {room} = await fixture.call("GET", {code}, host.token);
  assert.equal(room.players.length,8);
  assert.ok(room.players.every(p=>!("hash" in p) && !("token" in p)));
  await fixture.call("POST", {op:"start",code,revision:room.revision}, accepted[0].token,403);
  const record = fixture.sqlite.prepare("SELECT members FROM game_rooms WHERE code = ?").get(code);
  assert.ok(!record.members.includes(host.token));
  const started = (await fixture.launch(code,host.token)).room;
  assert.equal(new Set(started.players.map(p=>p.civilization)).size,8);
  const lastGuest = accepted.find(x=>x.room.you===7);
  const rejoined = (await fixture.call("POST",{op:"join",code,name:"Returned",ticket:lastGuest.token})).room;
  assert.equal(rejoined.you,7);
  assert.equal(rejoined.game.intel.seat,7);
  assert.equal(rejoined.revision,started.revision);
});

test("independent seats recover their own view of the same round after reconnect and a stale order cannot run twice", async t => {
  const fixture=roomFixture(t), seats=await twoPlayers(fixture);
  const initial=await seats.start();
  await seats.act(seats.guest, initial.revision, {type:"end"},403);
  const request={op:"action",code:seats.code,revision:initial.revision,action:{type:"end"}};
  const writes=await Promise.all([fixture.request("POST",request,seats.host),fixture.request("POST",request,seats.host)]);
  assert.deepEqual(writes.map(x=>x.status).sort(),[200,409]);
  const current=await seats.read(seats.guest);
  assert.equal(current.revision,initial.revision+1);
  assert.equal(current.game.turn,1);
  const returned=await seats.act(seats.guest,current.revision,{type:"end"});
  assert.equal(returned.room.game.turn,0);
  assert.equal(returned.room.game.round,initial.game.round+1);
  const reloaded=await seats.read(seats.host);
  assert.equal(reloaded.game.round,returned.room.game.round);
  assert.deepEqual(returned.room.game,(await seats.read(seats.guest)).game);
  assert.deepEqual(reloaded.game,(await seats.read(seats.host)).game);
  assert.equal(reloaded.game.intel.seat,0);
});

test("each seat issues unit and city orders through the server and observes the other seat's changes", async t => {
  const fixture=roomFixture(t), seats=await twoPlayers(fixture);
  let room=await seats.start();
  assert.equal(room.game.rulesVersion,3);
  for (const [seat,token,observer] of [[0,seats.host,seats.guest],[1,seats.guest,seats.host]]) {
    room=await seats.read(token);
    const unit=room.game.units.find(u=>u.seat===seat && u.type==="settler");
    
    const options=rules.getUnitOptions(room.game,unit.id);
    const dst=options.moves[0];
    assert.ok(dst);
    const wrongOwner=await fixture.request("POST",{op:"action",code:seats.code,revision:room.revision,action:{type:"move",unit:"foreign-unit",tile:dst}},token);
    assert.equal(wrongOwner.status,422);
    assert.equal((await seats.read(token)).revision,room.revision);
    const site=options.moves.find(id=>rules.getSettlementAssessment(room.game,unit.id,id).canFoundThisTurn);
    if(site){
      room=(await seats.act(token,room.revision,{type:"move",unit:unit.id,tile:site})).room;
      assert.equal(room.game.units.find(u=>u.id===unit.id).tile,site);
    }
    room=(await seats.act(token,room.revision,{type:"found",unit:unit.id})).room;
    const city=room.game.cities.find(c=>c.seat===seat);
    await seats.act(token,room.revision,{type:"produce",city:city.id,item:"workshop"},422);
    assert.equal((await seats.read(token)).revision,room.revision);
    room=(await seats.act(token,room.revision,{type:"produce",city:city.id,item:"granary"})).room;
    const other=await seats.read(observer);
    assert.equal(other.revision,room.revision);
    assert.ok(other.game.cities.every(c=>c.seat!==seat || !c.queue));
    assert.ok(other.game.log.every(e=>e.seat!==seat || e.type!=="produce"));
    room=(await seats.act(token,room.revision,{type:"end"})).room;
  }
  assert.equal(room.game.round,2);
  assert.ok(room.game.cities.every(c=>c.queue?.item==="granary" && c.queue.progress>0));
  assert.deepEqual((await seats.read(seats.guest)).game,room.game);
});

test("a stale client cannot spend gold or a district order on owned land", async t => {
  const seats=await twoPlayers(roomFixture(t));
  let room=await seats.start();
  const settler=room.game.units.find(unit=>unit.seat===0);
  room=(await seats.act(seats.host,room.revision,{type:'found',unit:settler.id})).room;
  const home=room.game.cities.find(city=>city.seat===0).tile;
  await seats.act(seats.host,room.revision,{type:'develop',tile:home},422);
  assert.deepEqual(await seats.read(seats.host),room);
  const project=rules.getResearchOptions(room.game,0).find(option=>option.enabled);
  const resumed=(await seats.act(seats.host,room.revision,{type:'research',item:project.item})).room;
  assert.equal(resumed.game.players[0].research,project.item);
});

function legacyGame() {
  // A saved in-progress match from the district-only game, before units and cities existed.
  const board=Object.fromEntries(rules.TILES.map(t=>[t.id,{owner:null,level:0}]));
  for(const [seat,tiles] of [[0,["11,7","10,7","11,8"]],[1,["4,7","5,7","5,8"]]]) {
    tiles.forEach((tile,index)=>{board[tile]={owner:seat,level:index===0?1:0};});
  }
  board["12,7"]={owner:0,level:2};
  return {
    players:[
      {name:"Downtown",bot:false,faction:0,color:"#efbb62",capital:26,influence:13,score:13},
      {name:"海岸玩家",bot:false,faction:1,color:"#69b7c7",capital:15,influence:11,score:9}
    ],
    board,turn:1,round:4,actionsLeft:1,phase:"playing",winners:[],
    log:[{round:4,seat:0,type:"develop",tile:"12,7",text:"California Republic developed Boyle Heights."}],
  };
}

test("a pre-tactics room resumes from its current round and becomes a persistent tactical match", async t => {
  const fixture=roomFixture(t), seats=await twoPlayers(fixture);
  const legacy=legacyGame();
  fixture.sqlite.prepare("UPDATE game_rooms SET game=? WHERE code=?").run(JSON.stringify(legacy),seats.code);
  const read=await seats.read(seats.guest);
  assert.equal(read.game.round,4);
  assert.equal(read.game.turn,1);
  assert.equal(read.game.phase,"playing");
  assert.equal(read.game.players[0].capital,undefined);
  assert.equal((await seats.read(seats.host)).game.players[0].capital,26);
  assert.equal(read.game.players[1].name,"海岸玩家");
  assert.equal(read.game.board["12,7"].owner,null);
  assert.equal((await seats.read(seats.host)).game.board["12,7"].level,2);
  assert.equal(read.game.rulesVersion,3);
  assert.ok(read.game.units.some(u=>u.type==="settler" && u.seat===1));
  assert.ok(read.game.cities.every(c=>c.seat!==0));
  assert.deepEqual(rules.migrateGame(read.game),read.game);
  const played=(await seats.act(seats.guest,read.revision,{type:"end"})).room;
  const stored=JSON.parse(fixture.sqlite.prepare("SELECT game FROM game_rooms WHERE code=?").get(seats.code).game);
  assert.deepEqual(rules.campaignView(stored,1),played.game);
  const finished={...legacy,phase:"finished",winners:[1]};
  assert.deepEqual(rules.migrateGame(finished).winners,[1]);
  assert.equal(rules.migrateGame(finished).phase,"finished");
});

test("lost responses to create or join can be retried with the same device ticket", async t => {
  const fixture=roomFixture(t);
  const create={op:"create",name:"Host",ticket:"a1".repeat(24)};
  const issued=await fixture.call("POST",create,undefined,201);
  const retried=await fixture.call("POST",create);
  assert.equal(retried.room.code,issued.room.code);
  assert.equal(retried.token,issued.token);
  const join={op:"join",name:"Guest",code:issued.room.code,ticket:"b2".repeat(24)};
  const joined=await fixture.call("POST",join);
  const rejoined=await fixture.call("POST",join);
  assert.equal(rejoined.room.revision,joined.room.revision);
  assert.equal(rejoined.room.you,joined.room.you);
  assert.equal(rejoined.room.players.length,2);
  const query={code:joined.room.code,revision:joined.room.revision};
  await fixture.call("GET",query,undefined,401);
  assert.equal(await fixture.call("GET",query,joined.token,204),null);
});

test("a saved tactical room keeps units, damage and production when receiving the research upgrade", async t => {
  const fixture=roomFixture(t), seats=await twoPlayers(fixture);
  let room=await seats.start();
  const old=createClassicGame(["Downtown","海岸玩家"]);
  fixture.sqlite.prepare("UPDATE game_rooms SET game=? WHERE code=?").run(JSON.stringify(old),seats.code);
  room=await seats.read(seats.host);
  const city=room.game.cities.find(c=>c.seat===0);
  const unit=room.game.units.find(u=>u.seat===0 && u.type==="melee");
  const v2=JSON.parse(fixture.sqlite.prepare("SELECT game FROM game_rooms WHERE code=?").get(seats.code).game);
  v2.cities.find(c=>c.id===city.id).queue={item:"workshop",required:13,progress:4};
  v2.rulesVersion=2;
  v2.units.find(u=>u.id===unit.id).hp=65;
  for(const p of v2.players) {
    delete p.science;delete p.technologies;delete p.research;
  }
  fixture.sqlite.prepare("UPDATE game_rooms SET game=? WHERE code=?").run(JSON.stringify(v2),seats.code);
  const migrated=await seats.read(seats.host);
  assert.equal(migrated.game.rulesVersion,3);
  assert.deepEqual(migrated.game.units,v2.units.filter(u=>u.seat===0));
  assert.deepEqual(migrated.game.cities,v2.cities.filter(c=>c.seat===0));
  assert.ok(Number.isFinite(migrated.game.players[0].science));
  assert.deepEqual(migrated.game.players[0].technologies,[]);
  assert.deepEqual(rules.migrateGame(migrated.game),migrated.game);
  const researched=(await seats.act(seats.host,migrated.revision,{type:"research",item:"industry"})).room;
  assert.equal(researched.game.players[0].research,"industry");
  await seats.act(seats.host,migrated.revision,{type:"research",item:"agronomy"},409);
  assert.equal((await seats.read(seats.guest)).game.players[0].research,undefined);
  assert.deepEqual((await seats.read(seats.host)).game,researched.game);
});

test("a host chooses the region before inviting players and both seats recover that map", async t => {
  const fixture=roomFixture(t);
  await fixture.call("POST",{op:"create",name:"Host",mapId:"elsewhere"},null,400);
  const host=await fixture.call("POST",{op:"create",name:"Host",mapId:"sf"},null,201);
  assert.equal(host.room.mapId,"sf");
  const code=host.room.code;
  const guest=await fixture.call("POST",{op:"join",code,name:"Guest",mapId:"la"});
  assert.equal(guest.room.mapId,"sf");
  const {room}=await fixture.launch(code,host.token);
  assert.equal(room.game.mapId,"sf");
  assert.equal(room.game.cities.length,0);
  assert.equal(room.game.units.length,1);
  const visitor=(await fixture.call("GET",{code},guest.token)).room;
  assert.equal(visitor.game.mapId,room.game.mapId);
  assert.equal(visitor.game.units.length,1);
  assert.notEqual(visitor.game.units[0].tile,room.game.units[0].tile);
});

test("host map sizes persist through lobby, territorial orders and reconnection for both seats", async t=>{
  const fixture=roomFixture(t);
  await fixture.call('POST',{op:'create',name:'Host',mapSize:'invalid'},null,400);
  for(const [region,size] of [['la','large'],['sf','grand'],['sd','epic']]) {
    const host=await fixture.call('POST',{op:'create',name:'Host',mapId:region,mapSize:size},null,201);
    const code=host.room.code;
    const guest=await fixture.call('POST',{op:'join',code,name:'访客',mapSize:'standard'});
    assert.equal(guest.room.mapSize,size);
    let {room}=await fixture.launch(code,host.token);
    const count=rules.getMap(region,size).tiles.length;
    assert.ok(count>rules.getMap(region).tiles.length);
    assert.equal(Object.keys(room.game.board).length,count);
    for(const [seat,token] of [[0,host.token],[1,guest.token]]) {
      room=(await fixture.call('GET',{code},token)).room;
      assert.equal(room.game.mapSize,size);
      assert.equal(rules.getMap(room.game).tiles.length,count);
      const founder=room.game.units.find(unit=>unit.seat===seat && unit.type==='settler');
      room=(await fixture.call('POST',{op:'action',code,revision:room.revision,action:{type:'found',unit:founder.id}},token)).room;
      assert.equal(room.game.cities.find(city=>city.seat===seat).tile,founder.tile);
      await fixture.call('POST',{op:'action',code,revision:room.revision,action:{type:'end'}},token);
    }
    const resumed=(await fixture.call('POST',{op:'join',code,name:'Host',ticket:host.token})).room;
    assert.equal(resumed.game.round,2);
    assert.equal(resumed.game.mapSize,size);
    assert.equal(Object.keys(resumed.game.board).length,count);
  }
});

test('both seats see different server projections on every region, including create, action and conditional poll',async t=>{
  for(const mapId of ['la','sf','sd']){
    const fixture=roomFixture(t);
    const host=await fixture.call('POST',{op:'create',name:'North',mapId},null,201);
    const code=host.room.code;
    const guest=await fixture.call('POST',{op:'join',name:'南方',code});
    let {room}=await fixture.launch(code,host.token);
    const visitor=(await fixture.call('GET',{code},guest.token)).room.game;
    assert.ok(!('seed' in room.game) && !('nextId' in room.game) && !('exploration' in room.game));
    assert.equal(room.game.units.length,1);
    assert.equal(visitor.units.length,1);
    assert.ok(!room.game.intel.visible.includes(visitor.units[0].tile));
    assert.ok(!visitor.intel.explored.includes(room.game.units[0].tile));
    assert.equal(room.game.players[1].capital,undefined);
    const full=JSON.parse(fixture.sqlite.prepare('SELECT game FROM game_rooms WHERE code=?').get(code).game);
    const target=visitor.units[0].tile;
    full.board[target].resource='classified';full.players[1].surveyEnabled=true;
    full.players[1].stockpile={classified:4000};
    full.barbarians={camps:[{id:'hidden-camp',tile:target}],parties:[{id:'visible-party',tile:room.game.units[0].tile,type:'lookout',hp:30,maxHp:30,campId:'hidden-camp'}]};
    full.wonderRegistry={ucla:'commissioned'};
    fixture.sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?').run(JSON.stringify(full),code);
    room=(await fixture.call('GET',{code},host.token)).room;
    assert.ok(!JSON.stringify(room.game).includes('classified'));
    assert.ok(!JSON.stringify(room.game).includes('hidden-camp'));
    assert.equal(room.game.barbarians.parties[0].campId,undefined);
    assert.deepEqual(room.game.wonderRegistry,{ucla:'commissioned'});
    await fixture.call('POST',{op:'action',code,revision:room.revision,action:{type:'attack',unit:room.game.units[0].id,tile:target}},host.token,422);
    const latest=await fixture.call('POST',{op:'action',code,revision:room.revision,action:{type:'end'}},host.token);
    assert.ok(!JSON.stringify(latest.room.game).includes('classified'));
    assert.equal(await fixture.call('GET',{code,revision:latest.room.revision},guest.token,204),null);
    assert.equal((await fixture.call('GET',{code},guest.token)).room.game.board[target].resource,'classified');
  }
});

test("an incoming strike survives polling, a lost response and reconnect without disclosing a fogged gun position", async t => {
  const fixture=roomFixture(t), seats=await twoPlayers(fixture);
  const started=await seats.start();
  await fixture.call('POST',{op:'spectators',code:seats.code,revision:started.revision,spectatorSeats:[true,false]},seats.host);
  const observer=await fixture.call('POST',{op:'watch',code:seats.code,name:'Gallery observer'});
  const revision=observer.room.revision;
  const game=JSON.parse(fixture.sqlite.prepare('SELECT game FROM game_rooms WHERE code=?').get(seats.code).game);
  // Establish a late-game encounter. The order and every client projection go through HTTP.
  const [left,right]=game.units;
  game.units=[
    {...left,type:'artillery',tile:'7,6',hp:75,maxHp:75},
    {...left,id:'spotter',type:'settler',tile:'10,7'},
    {...right,type:'melee',tile:'10,6',hp:5,maxHp:100},
    {...right,id:'pioneer',tile:'14,4'}
  ];
  game.barbarians={camps:[],parties:[],nextPiece:1};game.log=[];
  fixture.sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?').run(JSON.stringify(game),seats.code);
  assert.deepEqual((await seats.read(seats.guest)).game.intel.battles,[]);
  const action={type:'attack',unit:left.id,tile:'10,6'};
  const first=await seats.act(seats.host,revision,action);
  const sent=first.room.game.intel.battles;
  assert.equal(sent[0].attacker.tile,'7,6');assert.equal(sent[0].targetLost,true);
  await seats.act(seats.host,revision,action,409);
  const incoming=(await seats.read(seats.guest)).game;
  assert.equal(incoming.intel.battles.length,1);
  const [hit]=incoming.intel.battles;
  assert.deepEqual(hit.attacker,{kind:'unknown'});
  assert.equal(hit.id,1);assert.equal(hit.damage,5);
  assert.equal(hit.target.seat,1);assert.equal(hit.target.tile,'10,6');
  assert.equal(hit.target.type,'melee');assert.equal(hit.target.hpAfter,0);
  assert.equal(hit.outcome,'destroyed');
  assert.ok(!incoming.units.some(u=>u.tile==='7,6' || u.id===right.id));
  assert.ok(!incoming.log.some(e=>e.type==='attack' || e.type==='observation'));
  assert.equal(incoming.battleReports,undefined);
  assert.equal(incoming.spectatorReports,undefined);
  const broadcast=(await seats.read(observer.token)).game;
  assert.equal(broadcast.battles.length,1);
  const [report]=broadcast.battles;
  assert.equal(report.attacker.tile,'7,6');
  assert.equal(report.target.tile,'10,6');
  assert.equal(report.outcome,'destroyed');
  assert.equal(report.id,1);
  assert.ok(broadcast.log.some(entry=>entry.type==='attack' && entry.unit===left.id && entry.from==='7,6'));
  assert.ok(!('contacts' in broadcast) && !('exploration' in broadcast));
  await fixture.call('GET',{code:seats.code,revision:first.room.revision},seats.guest,204);
  const afterEnd=await seats.act(seats.host,first.room.revision,{type:'end'});
  const rejoin=await fixture.call('POST',{op:'join',code:seats.code,name:'Returning',ticket:seats.guest});
  assert.equal(rejoin.room.revision,afterEnd.room.revision);
  assert.deepEqual(rejoin.room.game.intel.battles,[hit]);
  assert.deepEqual((await seats.read(seats.host)).game.intel.battles,sent);
});

test('private production opens on civic completion and rejects guessed future projects over HTTP',async t=>{
  const fixture=roomFixture(t), seats=await twoPlayers(fixture);
  let room=await seats.start();
  room=(await seats.act(seats.host,room.revision,{type:'found',unit:room.game.units.find(u=>u.seat===0).id})).room;
  const city=room.game.cities.find(c=>c.seat===0);
  const list=room=>rules.getProductionOptions(room.game,city.id).map(p=>p.item);
  assert.ok(!list(room).includes('neighborhood'));
  assert.ok(!list(room).includes('ucla'));
  for(const item of ['neighborhood','ucla','artillery','shipyard','destroyer']) {
    await seats.act(seats.host,room.revision,{type:'produce',city:city.id,item},422);
  }
  assert.equal((await seats.read(seats.host)).revision,room.revision);
  room=(await seats.act(seats.host,room.revision,{type:'civic',item:'publicWorks'})).room;
  assert.equal(room.game.players[0].civic,'publicWorks');assert.ok(!list(room).includes('neighborhood'));
  for(let n=0;n<10 && !room.game.players[0].civics.includes('publicWorks');n++){
    room=(await seats.act(seats.host,room.revision,{type:'end'})).room;
    await seats.act(seats.guest,room.revision,{type:'end'});
    room=await seats.read(seats.host);
  }
  assert.ok(list(room).includes('neighborhood'));assert.ok(!list(room).includes('ucla'));
  const produced=(await seats.act(seats.host,room.revision,{type:'produce',city:city.id,item:'neighborhood'})).room;
  assert.equal(produced.game.cities.find(c=>c.id===city.id).queue.item,'neighborhood');
  const guest=await seats.read(seats.guest);
  assert.ok(!rules.getProductionOptions(guest.game,city.id).length);
});

test('fixed room seats reserve each human team and computer level across competing joins and reconnects', async t => {
  const f = roomFixture(t);
  const seats = [{kind:'human',team:0},{kind:'bot',team:1,difficulty:'hard'},
    {kind:'human',team:0},{kind:'bot',team:1,difficulty:'easy'}];
  const host = await f.call('POST',{op:'create',name:'Coast',mapId:'sf',mapSize:'large',seats},null,201);
  const {code} = host.room;
  assert.equal(host.room.configured,true);
  assert.equal(host.room.canStart,false);
  assert.deepEqual(host.room.players.map(p=>[p.id,p.team,p.bot,p.open,p.difficulty]),[
    [0,0,false,false,undefined],[1,1,true,false,'hard'],[2,0,false,true,undefined],[3,1,true,false,'easy']]);
  await f.call('POST',{op:'start',code,revision:1},host.token,409);
  const concurrent = await Promise.all(['A','B'].map(name=>f.request('POST',{op:'join',code,name,team:3,seat:1,difficulty:'hard'})));
  assert.deepEqual(concurrent.map(r=>r.status).sort(),[200,409]);
  const guest = concurrent.find(r=>r.status===200).value;
  assert.equal(guest.room.you,2);
  assert.ok(guest.room.readyCheck && guest.room.players.every(player=>!player.open));
  assert.equal(guest.room.players[2].team,0);
  await f.call('POST',{op:'start',code,revision:guest.room.revision,seats},guest.token,403);
  const started = (await f.launch(code,host.token)).room;
  assert.deepEqual(started.game.teams,[0,1,0,1]);
  assert.deepEqual(started.game.players.map(p=>p.bot),[false,true,false,true]);
  assert.equal(started.mapSize,'large');
  assert.equal(started.canStart,false);
  const restored = await f.call('POST',{op:'join',code,name:'Reconnect',ticket:guest.token});
  assert.equal(restored.room.you,2);
  assert.equal(restored.room.game.intel.seat,2);
  assert.equal(restored.room.game.players[0].stockpile,undefined);
  assert(!JSON.stringify(restored.room).includes('"hash"'));
});

test('room layouts reject invalid teams, host type, capacity and computer levels', async t => {
  const f = roomFixture(t);
  const human={kind:'human',team:0}, bot={kind:'bot',team:1,difficulty:'normal'};
  for(const seats of [null,[human],[bot,human],[human,{kind:'bot',team:0}],[human,{...bot,team:8}],
      [human,{...bot,team:'1'}],[human,{...bot,difficulty:'unlimited'}],[human,{...bot,kind:'visitor'}],
      Array.from({length:9},(_,i)=>i===0?human:bot)]) {
    await f.call('POST',{op:'create',name:'Host',seats},null,400);
  }
  assert.equal(f.sqlite.prepare('SELECT COUNT(*) AS n FROM game_rooms').get().n,0);
});

test('seven allies in an eight-seat room may mark ready together before control passes to the rival', async t => {
  const f=roomFixture(t);
  const seats=Array.from({length:8},(_,i)=>({kind:'human',team:i===7?0:7}));
  const host=await f.call('POST',{op:'create',name:'Host',seats},null,201);
  const {code}=host.room;
  assert.equal(host.room.canStart,false);
  const guests=await Promise.all(seats.slice(1).map((_,i)=>f.call('POST',{op:'join',code,name:'Player '+(i+2)})));
  const tokens=[host,...guests].sort((a,b)=>a.room.you-b.room.you).map(p=>p.token);
  const read=async token=>(await f.call('GET',{code},token)).room;
  const lobby=await read(host.token);
  await f.call('POST',{op:'join',code,name:'Ninth'},null,409);
  let room=(await f.launch(code,host.token)).room;
  assert.deepEqual(room.game.teams,seats.map(s=>s.team));
  if(room.game.teamPhase.team===0) {
    room=(await f.call('POST',{op:'action',code,revision:room.revision,action:{type:'end'}},tokens[7])).room;
  }
  const teamRevision=room.revision;
  const allies=await Promise.all(tokens.slice(0,7).map(read));
  await Promise.all(allies.map(ally=>f.call('POST',{op:'action',code,revision:teamRevision,
    orderKey:ally.game.teamPhase.orderKey,action:{type:'end'}},tokens[ally.you])));
  const rival=await read(tokens[7]);
  assert.equal(rival.revision,teamRevision+7);
  assert.deepEqual(rival.game.teamPhase.activeSeats,[7]);
});

test('server computers execute exactly one authoritative order sequence despite duplicate ends and concurrent polls', async t => {
  const f = roomFixture(t);
  const seats=[{kind:'human',team:0},{kind:'bot',team:1,difficulty:'easy'},
    {kind:'bot',team:2,difficulty:'hard'},{kind:'bot',team:3}];
  const host = await f.call('POST',{op:'create',name:'Host',seats},null,201);
  const {code} = host.room;
  const getRow=()=>f.sqlite.prepare('SELECT revision,members,game FROM game_rooms WHERE code=?').get(code);
  assert.ok(host.room.readyCheck && host.room.players.every(player=>!player.open));
  await f.call('POST',{op:'join',code,name:'Intruder'},null,409);
  let room=(await f.launch(code,host.token)).room;
  assert.equal(room.players[3].difficulty,'normal');
  const initial=JSON.parse(getRow().game);
  assert.deepEqual(seats.map((_,seat)=>initial.cities.filter(c=>c.seat===seat).length),[0,1,5,3]);
  assert.deepEqual(initial.units.filter(u=>u.type==='settler').map(u=>u.seat),[0]);
  for(let n=0;n<32 && room.game.turn!==0;n++){
    room=(await f.call('GET',{code,revision:room.revision},host.token)).room;
  }
  assert.equal(room.game.turn,0);
  const founder=room.game.units.find(u=>u.seat===0);
  room=(await f.call('POST',{op:'action',code,revision:room.revision,action:{type:'found',unit:founder.id}},host.token)).room;
  let expected=rules.applyAction(JSON.parse(getRow().game),0,{type:'end'});
  for(let i=0;i<200 && expected.phase==='playing' && expected.turn!==0;i++){
    const seat=expected.turn;
    try{
      const difficulty=seats[seat].difficulty || 'normal';
      const first=rules.chooseBotAction(expected,difficulty);
      expected=advanceGovernorOrders(expected,seat,first,8,difficulty).state;
    }
    catch{expected=rules.applyAction(expected,seat,{type:'end'});}
  }
  assert.equal(expected.turn,0);
  const payload={op:'action',code,revision:room.revision,action:{type:'end'},seat:1,difficulty:'easy'};
  const writes=await Promise.all([f.request('POST',payload,host.token),f.request('POST',payload,host.token)]);
  assert.deepEqual(writes.map(r=>r.status).sort(),[200,409]);
  room=writes.find(r=>r.status===200).value.room;
  for(let n=0;n<32 && room.game.turn!==0;n++){
    const polls=await Promise.all([0,1].map(()=>f.request('GET',{code,revision:room.revision},host.token)));
    for(const poll of polls){
      assert([200,204].includes(poll.status));
      if(poll.value?.room.revision>room.revision)room=poll.value.room;
    }
  }
  assert.equal(room.game.turn,0);
  assert.equal(room.game.round,2);
  assert.deepEqual(JSON.parse(getRow().game),expected);
  assert.equal(JSON.parse(getRow().members)[0].botTurn,undefined);
  assert.equal(room.game.players[1].capital,undefined);
  assert.equal(room.game.players[2].stockpile,undefined);
  assert.equal(room.game.exploration,undefined);
  await f.call('GET',{code,revision:room.revision},host.token,204);
  const rejoined=await f.call('POST',{op:'join',code,name:'Restored',ticket:host.token});
  assert.deepEqual(rejoined.room,room);
});

test('an eliminated human watching a saved computer turn can finish the campaign after reconnecting', async t => {
  const f=roomFixture(t), seats=[{kind:'human',team:0},{kind:'bot',team:1},{kind:'bot',team:2}];
  const host=await f.call('POST',{op:'create',name:'Spectator',seats},null,201);
  const {code}=host.room;
  const start=(await f.launch(code,host.token)).room;
  const row=f.sqlite.prepare('SELECT game,members FROM game_rooms WHERE code=?').get(code);
  const game=JSON.parse(row.game),members=JSON.parse(row.members);
  delete game.victoryMode; // This saved campaign uses the historical round-limit rules.
  game.round=rules.MAX_ROUNDS;game.turn=1;game.players[0].eliminated=true;
  game.units=game.units.filter(unit=>unit.seat!==0);
  members[0].botTurn={round:game.round,seat:1,orders:192};
  f.sqlite.prepare('UPDATE game_rooms SET game=?,members=? WHERE code=?').run(JSON.stringify(game),JSON.stringify(members),code);
  await f.call('GET',{code,revision:start.revision},undefined,401);
  assert.equal(f.sqlite.prepare('SELECT revision FROM game_rooms WHERE code=?').get(code).revision,start.revision);
  await f.call('POST',{op:'action',seat:1,code,revision:start.revision,action:{type:'end'}},host.token,403);
  let room=start;
  for(let i=0;i<40 && room.phase!=='finished';i++)room=(await f.call('GET',{code,revision:room.revision},host.token)).room;
  assert.equal(room.phase,'finished');assert.equal(room.game.round,rules.MAX_ROUNDS);
  assert(!room.game.winners.includes(0));
  await f.call('GET',{code,revision:room.revision},host.token,204);
});

test('a configured bot can win initiative and take its opening turn before the guest and host', async t => {
  const f=roomFixture(t), teams=[0,1,2];
  const seats=[{kind:'human',team:0},{kind:'bot',team:1,difficulty:'normal'},{kind:'human',team:2}];
  const roster=[{name:'Host'},{bot:true},{name:'Guest'}];
  const seed=Array.from({length:32},(_,n)=>n).find(seed=>
    rules.createGame(roster,'sf',{seed,teams,drawInitiative:true}).firstSeat===1);
  assert.notEqual(seed,undefined);
  const secureRandom=crypto.getRandomValues.bind(crypto);
  t.mock.method(crypto,'getRandomValues',bytes=>
    bytes instanceof Uint32Array && bytes.length===1 ? bytes.fill(seed) : secureRandom(bytes));
  const host=await f.call('POST',{op:'create',name:'Host',seats,mapId:'sf'},null,201);
  const {code}=host.room;
  const guest=await f.call('POST',{op:'join',code,name:'Guest'});
  let room=(await f.launch(code,host.token)).room;
  assert.equal(room.game.firstSeat,1);
  for(let i=0;i<32 && room.game.turn===1;i++)room=(await f.call('GET',{code,revision:room.revision},guest.token)).room;
  assert.equal(room.game.turn,2);assert.equal(room.game.round,1);
  const raw=JSON.parse(f.sqlite.prepare('SELECT game FROM game_rooms WHERE code=?').get(code).game);
  assert(raw.cities.some(city=>city.originalSeat===1));
  assert(!raw.cities.some(city=>city.originalSeat===0));
  await f.call('POST',{op:'action',code,revision:room.revision,action:{type:'end'}},host.token,403);
  room=(await f.call('POST',{op:'action',code,revision:room.revision,action:{type:'end'}},guest.token)).room;
  assert.equal(room.game.turn,0);assert.equal(room.game.round,1);
});

test('a new fixed allied room opens commands for both authenticated teammates',async t=>{
  const f=roomFixture(t),seats=[{kind:'human',team:0},{kind:'human',team:0},{kind:'human',team:1}];
  const host=await f.call('POST',{op:'create',name:'Host',seats},null,201),code=host.room.code;
  const friend=await f.call('POST',{op:'join',code,name:'Friend'}),other=await f.call('POST',{op:'join',code,name:'Other'});
  let room=(await f.launch(code,host.token)).room;
  if(room.game.teamPhase.team===1)room=(await f.call('POST',{op:'action',code,revision:room.revision,action:{type:'end'}},other.token)).room;
  const view=(await f.call('GET',{code},friend.token)).room;
  assert.equal(view.game.turn,1);assert.equal(view.game.teamPhase.team,0);
  const settler=view.game.units.find(u=>u.seat===1);
  room=(await f.call('POST',{op:'action',code,revision:room.revision,action:{type:'found',unit:settler.id}},friend.token)).room;
  assert.equal(room.game.cities.find(c=>c.seat===1).originalSeat,1);
});

test('an allied computer founds and readies even while its human keeps giving orders',async t=>{
  const f=roomFixture(t),seats=[{kind:'human',team:0},{kind:'bot',team:0},{kind:'human',team:1}];
  const host=await f.call('POST',{op:'create',name:'Host',seats},null,201),code=host.room.code;
  const guest=await f.call('POST',{op:'join',code,name:'Visitor'});
  let room=(await f.launch(code,host.token)).room;
  if(room.game.teamPhase.team===1)room=(await f.call('POST',{op:'action',code,revision:room.revision,action:{type:'end'}},guest.token)).room;
  for(let i=0;i<24 && !room.game.teamPhase.readySeats.includes(1);i++)room=(await f.call('GET',{code},host.token)).room;
  room=(await f.call('GET',{code},host.token)).room;
  assert.deepEqual(room.game.teamPhase.activeSeats,[0]);assert.deepEqual(room.game.teamPhase.readySeats,[1]);
  const raw=JSON.parse(f.sqlite.prepare('SELECT game FROM game_rooms WHERE code=?').get(code).game);
  assert(raw.cities.some(c=>c.originalSeat===1));
  assert.equal(room.game.units.find(u=>u.seat===0).type,'settler');
});

test('simultaneous allies can both commit a same-revision order; a duplicate cannot run twice',async t=>{
  const f=roomFixture(t),seats=[{kind:'human',team:0},{kind:'human',team:0},{kind:'human',team:1}];
  const host=await f.call('POST',{op:'create',name:'H',seats},null,201),code=host.room.code;
  const friend=await f.call('POST',{op:'join',code,name:'F'}),rival=await f.call('POST',{op:'join',code,name:'R'});
  let room=(await f.launch(code,host.token)).room;
  if(room.game.teamPhase.team===1)await f.call('POST',{op:'action',code,revision:room.revision,action:{type:'end'}},rival.token);
  const actors=[host,friend];
  const views=await Promise.all(actors.map(a=>f.call('GET',{code},a.token).then(r=>r.room)));
  assert.equal(views[0].revision,views[1].revision);
  const payload=views.map((v,i)=>({op:'action',code,revision:v.revision,orderKey:v.game.teamPhase.orderKey,
    action:{type:'found',unit:v.game.units.find(u=>u.seat===i).id}}));
  const writes=await Promise.all(actors.map((a,i)=>f.request('POST',payload[i],a.token)));
  assert.deepEqual(writes.map(r=>r.status),[200,200]);
  await f.call('POST',payload[0],host.token,409);
  await f.call('POST',payload[1],rival.token,409);
  const record=JSON.parse(f.sqlite.prepare('SELECT game FROM game_rooms WHERE code=?').get(code).game);
  assert.deepEqual(record.cities.map(c=>c.seat).sort(),[0,1]);
});

test('existing configured matches retain sequential turns even after a server upgrade',async t=>{
  const f=roomFixture(t),seats=[{kind:'human',team:0},{kind:'human',team:0},{kind:'human',team:1}];
  const host=await f.call('POST',{op:'create',name:'Host',seats},null,201),code=host.room.code;
  const ally=await f.call('POST',{op:'join',code,name:'Ally'}),rival=await f.call('POST',{op:'join',code,name:'Rival'});
  const started=(await f.launch(code,host.token)).room;
  const old=rules.createGame([{name:'Host'},{name:'Ally'},{name:'Rival'}],'la',{seed:39,teams:[0,0,1]});
  f.sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?').run(JSON.stringify(old),code);
  const resumed=(await f.call('GET',{code},ally.token)).room;
  assert.equal(resumed.game.teamPhase,undefined);assert.equal(resumed.game.turn,0);
  const order={op:'action',code,revision:started.revision,action:{type:'end'}};
  await f.call('POST',order,ally.token,403);
  assert.equal((await f.call('POST',order,host.token)).room.game.turn,1);
});

test('a concurrent city strike requires a fresh damage and capture forecast even with the same defender ID',async t=>{
  const f=roomFixture(t),seats=[{kind:'human',team:0},{kind:'human',team:0},{kind:'human',team:1}];
  const host=await f.call('POST',{op:'create',name:'H',seats},null,201),code=host.room.code;
  const ally=await f.call('POST',{op:'join',code,name:'A'}),rival=await f.call('POST',{op:'join',code,name:'R'});
  const start=(await f.launch(code,host.token)).room;
  let s=rules.createGame([{name:'H'},{name:'A'},{name:'R'}],'la',{seed:39,teams:[0,0,1],simultaneousTeams:true});
  for(const seat of [0,1,2]){
    s=rules.applyAction(s,seat,{type:'found',unit:s.units.find(u=>u.seat===seat).id});
    s=rules.applyAction(s,seat,{type:'end'});
  }
  const city=s.cities.find(c=>c.seat===2);const near=rules.getMap(s).neighbors(city.tile);
  const unit=(seat,id,type,tile,hp)=>({seat,id,type,tile,hp,maxHp:100,moves:2,maxMoves:2,charges:0});
  s.units=[unit(0,'observer-one','ranged',near[0],100),unit(1,'observer-two','ranged',near[1],100),unit(2,'garrison','melee',city.tile,1)];
  s.barbarians={camps:[],parties:[]};
  f.sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?').run(JSON.stringify(s),code);
  const {captureRoomOrder}=await import('../docs/room-turn.js');
  const requests=await Promise.all([host,ally].map(async(member,i)=>{
    const room=(await f.call('GET',{code},member.token)).room;
    return captureRoomOrder(room,{type:'attack',unit:i?'observer-two':'observer-one',tile:city.tile});
  }));
  assert.equal(requests[1].action.defenderId,city.id);
  // A changed occupant's HP alone invalidates a quote, even when city HP and unit IDs are unchanged.
  s.units.find(u=>u.id==='garrison').hp=25;
  f.sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?').run(JSON.stringify(s),code);
  await f.call('POST',requests[0],host.token,409);
  const refreshed=(await f.call('GET',{code},host.token)).room;
  requests[0]=captureRoomOrder(refreshed,{type:'attack',unit:'observer-one',tile:city.tile});
  await f.call('POST',requests[0],host.token,200);
  await f.call('POST',requests[1],ally.token,409);
  const observed=(await f.call('GET',{code},ally.token)).room;
  assert.equal(observed.game.intel.forecasts['observer-two'][city.tile].defenderId,city.id);
  const review=captureRoomOrder(observed,{type:'attack',unit:'observer-two',tile:city.tile});
  assert.notEqual(review.action.siegeQuote,requests[1].action.siegeQuote);
  await f.call('POST',review,ally.token,200);
});

test('two simultaneous Ready orders and a lost acknowledgment settle both cities once',async t=>{
  const f=roomFixture(t),seats=[{kind:'human',team:0},{kind:'human',team:0},{kind:'human',team:1}];
  const host=await f.call('POST',{op:'create',name:'Host',seats},null,201),code=host.room.code;
  const ally=await f.call('POST',{op:'join',code,name:'Ally'}),rival=await f.call('POST',{op:'join',code,name:'Rival'});
  let room=(await f.launch(code,host.token)).room;
  if(room.game.teamPhase.team===1)room=(await f.call('POST',{op:'action',code,revision:room.revision,action:{type:'end'}},rival.token)).room;
  const actors=[host,ally];
  for(const [seat,actor] of actors.entries()){
    const own=(await f.call('GET',{code},actor.token)).room;
    await f.call('POST',{op:'action',code,revision:own.revision,orderKey:own.game.teamPhase.orderKey,
      action:{type:'found',unit:own.game.units.find(u=>u.seat===seat).id}},actor.token);
  }
  const views=await Promise.all(actors.map(a=>f.call('GET',{code},a.token).then(x=>x.room)));
  const ends=views.map(v=>({op:'action',code,revision:v.revision,orderKey:v.game.teamPhase.orderKey,action:{type:'end'}}));
  const receipts=await Promise.all(actors.map((a,seat)=>f.request('POST',ends[seat],a.token)));
  assert.deepEqual(receipts.map(r=>r.status),[200,200]);
  await f.call('POST',ends[0],host.token,409);
  for(const [seat,actor] of actors.entries()){
    const reconnect=(await f.call('POST',{op:'join',code,name:'Returning',ticket:actor.token})).room;
    assert.equal(reconnect.game.teamPhase.team,1);assert.equal(reconnect.game.teamPhase.orderKey,null);
    const expected=views[seat].game.players[seat].capital+rules.getStats(views[seat].game,seat).capitalIncome;
    assert.equal(reconnect.game.players[seat].capital,expected);
  }
});

test('room authority persists specialized upgrades and recovery, rejecting foreign and repeat orders',async t=>{
  const fixture=roomFixture(t), seats=await twoPlayers(fixture);
  const opening=await seats.start();
  const state=createClassicGame(['Host','Guest']);
  const unit=state.units.find(u=>u.seat===0 && u.type==='melee');
  unit.hp=28;unit.tile=state.cities[0].tile;
  state.players[0].technologies=['tactics','ballistics'];
  state.players[0].capital=30;
  fixture.sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?').run(JSON.stringify(state),seats.code);
  await seats.act(seats.guest,opening.revision,{type:'upgrade',unit:unit.id,item:'riflemen'},403);
  await seats.act(seats.host,opening.revision,{type:'upgrade',unit:unit.id,item:'armor'},422);
  const upgrade=(await seats.act(seats.host,opening.revision,{type:'upgrade',unit:unit.id,item:'riflemen'})).room;
  const veteran=upgrade.game.units.find(u=>u.id===unit.id);
  assert.equal(veteran.hp,78);assert.equal(upgrade.game.players[0].capital,20);
  await seats.act(seats.host,upgrade.revision,{type:'recover',unit:unit.id},422);
  const guestTurn=(await seats.act(seats.host,upgrade.revision,{type:'end'})).room;
  const turn=(await seats.act(seats.guest,guestTurn.revision,{type:'end'})).room;
  const rest=(await seats.act(seats.host,turn.revision,{type:'recover',unit:unit.id})).room;
  const persisted=(await seats.read(seats.host)).game;
  assert.equal(persisted.units.find(u=>u.id===unit.id).resting,true);
  assert.equal(rules.getRecoveryForecast(persisted,unit.id,0).gain,16);
  await seats.act(seats.host,rest.revision,{type:'recover',unit:unit.id},422);
  assert.ok((await seats.read(seats.guest)).game.units.every(u=>u.seat===1 || !('resting'in u)));
});

test('concurrent purchases charge once and a retried city quote stays stale after reconnect', async t => {
  const fixture = roomFixture(t), seats = await twoPlayers(fixture);
  let room = await seats.start();
  const founder = room.game.units.find(unit => unit.seat === room.you && unit.type === 'settler');
  room = (await seats.act(seats.host, room.revision, {type:'found', unit:founder.id})).room;
  const stored = JSON.parse(fixture.sqlite.prepare('SELECT game FROM game_rooms WHERE code=?').get(seats.code).game);
  stored.players[room.you].capital = 100;
  fixture.sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?').run(JSON.stringify(stored), seats.code);
  room = await seats.read(seats.host);
  const city = room.game.cities.find(city => city.seat === room.you);
  const quote = rules.getProductionOptions(room.game, city.id).find(option => option.item === 'scout');
  assert.equal(quote.buyEnabled, true);
  const action = {type:'buyProduction', city:city.id, item:'scout', gold:quote.gold, expected:city.productionRevision || 0};
  const request = {op:'action', code:seats.code, revision:room.revision, action};
  const recruits = game => game.units.filter(unit => unit.seat === room.you && unit.type === 'scout').length;
  const before = recruits(room.game);
  const writes = await Promise.all([fixture.request('POST', request, seats.host), fixture.request('POST', request, seats.host)]);
  assert.deepEqual(writes.map(reply => reply.status).sort(), [200, 409]);
  const host = await seats.read(seats.host), guest = await seats.read(seats.guest);
  assert.equal(recruits(host.game), before + 1);
  assert.equal(host.game.players[room.you].capital, 100 - quote.gold);
  assert.equal(guest.revision, host.revision);
  assert.equal(guest.game.players[room.you].capital, undefined);
  await seats.act(seats.host, host.revision, action, 422);
  const restored = (await fixture.call('POST', {op:'join', code:seats.code, ticket:seats.host, name:'Host again'})).room;
  assert.equal(restored.revision, host.revision);
  assert.deepEqual(restored.game, host.game);
});

test('open rooms reserve civilizations atomically at join and preserve a confirmed choice on reconnect', async t => {
  const f=roomFixture(t);
  const host=await f.call('POST',{op:'create',name:'Host',victoryMode:'science',civilization:'republic'},null,201);
  const code=host.room.code;
  assert.equal(host.room.victoryMode,'science');
  assert.equal(host.room.players[0].civilization,'republic');
  const claims=await Promise.all(['Alpha','Bravo'].map(name=>f.request('POST',{op:'join',code,name,civilization:'valley'})));
  assert.deepEqual(claims.map(x=>x.status).sort(),[200,409]);
  const guest=claims.find(x=>x.status===200).value;
  const initial=guest.room;
  assert.deepEqual(initial.players.map(p=>p.civilization),['republic','valley']);
  const change=(revision,civilization,seat)=>({op:'civilization',code,revision,civilization,...(seat===undefined?{}:{seat})});
  await f.call('POST',change(initial.revision,'pacific',guest.room.you),host.token,403);
  await f.call('POST',change(initial.revision,'republic'),guest.token,409);
  const writes=await Promise.all([host,guest].map(actor=>f.request('POST',change(initial.revision,'arroyo'),actor.token)));
  assert.deepEqual(writes.map(x=>x.status).sort(),[200,409]);
  const room=(await f.call('GET',{code},guest.token)).room;
  assert.equal(room.revision,initial.revision+1);
  assert.equal(room.players.filter(p=>p.civilization==='arroyo').length,1);
  const previous=room.players[room.you].civilization;
  const rejoin=await f.call('POST',{op:'join',code,name:'Returning guest',ticket:guest.token,civilization:'random'});
  assert.equal(rejoin.room.players[room.you].civilization,previous);
  assert.equal(rejoin.room.revision,room.revision);
  const rejected=await f.call('POST',{op:'civilization',code,revision:room.revision,civilization:0},guest.token,400);
  assert.ok(rejected.error);
  const started=(await f.launch(code,host.token)).room;
  assert.equal(started.victoryMode,'science');assert.equal(started.game.victoryMode,'science');
  assert.equal(started.game.civilizationTraits,1);
  assert.deepEqual(started.players.map(p=>p.civilization),room.players.map(p=>p.civilization));
  await f.call('POST',{op:'civilization',code,revision:started.revision,civilization:'pacific'},guest.token,409);
});

test('a host can choose a bot civilization, while open and occupied human seats stay under their owners’ control',async t=>{
  const f=roomFixture(t), seats=[{kind:'human',team:0,civilization:'republic'},{kind:'bot',team:0,civilization:'pacific'},{kind:'human',team:1}];
  await f.call('POST',{op:'create',name:'Host',seats,victoryMode:'invalid'},null,400);
  await f.call('POST',{op:'create',name:'Host',seats:[...seats.slice(0,2),{...seats[2],civilization:'valley'}]},null,400);
  await f.call('POST',{op:'create',name:'Host',seats:[seats[0],{...seats[1],civilization:'republic'},seats[2]]},null,409);
  const host=await f.call('POST',{op:'create',name:'Host',seats},null,201);
  assert.equal(host.room.victoryMode,'standard');
  const {code,revision}=host.room;
  await f.call('POST',{op:'civilization',code,revision,seat:2,civilization:'valley'},host.token,403);
  await f.call('POST',{op:'join',code,name:'Guest',civilization:'pacific'},null,409);
  assert((await f.call('GET',{code},host.token)).room.players[2].open);
  const changed=(await f.call('POST',{op:'civilization',code,revision,seat:1,civilization:'arroyo'},host.token)).room;
  const guest=await f.call('POST',{op:'join',code,name:'Guest',civilization:'pacific'});
  assert.equal(guest.room.revision,changed.revision+1);assert.equal(guest.room.you,2);
  await f.call('POST',{op:'civilization',code,revision:guest.room.revision,seat:1,civilization:'random'},guest.token,403);
  const reset=(await f.call('POST',{op:'civilization',code,revision:guest.room.revision,civilization:'random'},guest.token)).room;
  assert.equal(reset.players[2].civilization,'random');
  const started=(await f.launch(code,host.token)).room;
  assert.deepEqual(started.players.slice(0,2).map(p=>p.civilization),['republic','arroyo']);
  assert.notEqual(started.players[2].civilization,'random');
  assert.equal(new Set(started.players.map(p=>p.civilization)).size,3);
  assert.equal(new Set(started.game.players.map(p=>p.faction)).size,3);
  assert.deepEqual((await f.call('GET',{code},guest.token)).room.players,started.players);
});

test('an old unstarted lobby and a resumed historical campaign keep their original score and civilization rules', async t=>{
  const f=roomFixture(t), s=await twoPlayers(f);
  const row=f.sqlite.prepare('SELECT members FROM game_rooms WHERE code=?').get(s.code);
  const members=JSON.parse(row.members).map(({victoryMode,civilization,researchPace,waterwayVersion,...original})=>original);
  f.sqlite.prepare('UPDATE game_rooms SET members=? WHERE code=?').run(JSON.stringify(members),s.code);
  const before=await s.read(s.guest);
  assert.equal(before.victoryMode,null);assert(before.players.every(p=>p.civilization==='random'));
  const started=await s.start();
  assert.equal(started.victoryMode,null);assert.equal(started.game.victoryMode,undefined);
  assert.equal(started.game.civilizationTraits,undefined);
  assert(started.players.every(p=>p.civilization!=='random'));
  const original=started.game.players.map(p=>p.faction);
  const resumed=(await f.call('POST',{op:'join',code:s.code,name:'Guest',ticket:s.guest,civilization:'valley'})).room;
  assert.deepEqual(resumed.game.players.map(p=>p.faction),original);
  assert.equal(resumed.victoryMode,null);
});

test('room authority awards the selected science or conquest victory to both members of an alliance',async t=>{
  for(const victoryMode of ['science','conquest']) {
    const f=roomFixture(t), seats=[0,0,1].map(team=>({kind:'human',team}));
    const host=await f.call('POST',{op:'create',name:'Host',seats,victoryMode,civilization:'republic'},null,201);
    const {code}=host.room;
    const ally=await f.call('POST',{op:'join',name:'Ally',code,civilization:'arroyo'});
    const rival=await f.call('POST',{op:'join',name:'Rival',code,civilization:'pacific'});
    const tokens=[host.token,ally.token,rival.token];
    const read=async seat=>(await f.call('GET',{code},tokens[seat])).room;
    const order=async (room,action)=>(await f.call('POST',{op:'action',code,revision:room.revision,orderKey:room.game.teamPhase.orderKey,action},tokens[room.you])).room;
    let room=(await f.launch(code,host.token)).room;
    // Found all three original capitals through normal seat orders before staging the final turn.
    while(room.game.cities.length<3) {
      const row=f.sqlite.prepare('SELECT game FROM game_rooms WHERE code=?').get(code);
      if(JSON.parse(row.game).cities.length===3)break;
      const active=room.game.teamPhase.activeSeats;
      for(const seat of active) {
        room=await read(seat);
        const settler=room.game.units.find(u=>u.seat===seat && u.type==='settler');
        if(settler) room=await order(room,{type:'found',unit:settler.id});
        room=await order(room,{type:'end'});
      }
    }
    if(room.game.teamPhase.team===1)room=await order(await read(2),{type:'end'});
    const retrieve=()=>JSON.parse(f.sqlite.prepare('SELECT game FROM game_rooms WHERE code=?').get(code).game);
    const write=state=>f.sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?').run(JSON.stringify(state),code);
    let state=retrieve();
    if(victoryMode==='science') {
      const last='interstellarNavigation';
      state.players[1].technologies=Object.keys(rules.TECHS).filter(id=>id!==last);
      state.players[1].science=rules.TECHS[last].cost;
      write(state);
      room=await order(await read(1),{type:'research',item:last});
      assert.equal(room.game.scienceVictoryMethod,'future');
    } else {
      const capital=state.cities.find(c=>c.originalSeat===2);
      const map=rules.getMap(state);
      const land=id=>!['ocean','mountains'].includes(map.byId[id].terrain);
      const free=id=>land(id) && !state.units.some(unit=>unit.tile===id) &&
        !state.cities.some(city=>city.tile===id) && !state.barbarians?.camps.some(camp=>camp.tile===id);
      const site=map.tiles.find(tile=>free(tile.id) && state.board[tile.id].owner===null &&
        state.cities.every(city=>rules.hexDistance(city.tile,tile.id)>=3) && map.neighbors(tile.id).some(free));
      assert.ok(site);
      const outpost={...capital,id:'outpost',name:'Outpost',tile:site.id,originalSeat:null};
      state.cities.push(outpost);
      state.board[site.id].owner=2;
      for(const [seat,city] of [[1,capital],[0,outpost]]) {
        const from=map.neighbors(city.tile).find(free);
        assert.ok(from);
        city.hp=1;
        state.units.push({id:'siege'+seat,seat,tile:from,type:'melee',hp:100,maxHp:100,moves:2,maxMoves:2});
      }
      write(state);
      room=await order(await read(1),{type:'attack',unit:'siege1',tile:capital.tile,defenderId:capital.id});
      assert.equal(room.phase,'playing');
      assert.ok(!(await read(2)).game.players[2].eliminated);
      room=await order(await read(0),{type:'attack',unit:'siege0',tile:outpost.tile,defenderId:outpost.id});
      assert.equal(room.phase,'playing');
      await order(await read(1),{type:'resolveCapture',city:capital.id,item:'keep'});
      room=await order(await read(0),{type:'resolveCapture',city:outpost.id,item:'keep'});
    }
    assert.equal(room.phase,'finished');assert.equal(room.victoryMode,victoryMode);
    assert.equal(room.game.victoryReason,victoryMode);
    const guestView=await read(2);
    assert.deepEqual(room.game.winners,[0,1]);assert.deepEqual(guestView.game.winners,[0,1]);
    assert.equal(guestView.phase,'finished');
  }
});


test('new, coastal and earlier lobbies start and reconnect with the council rules they opened under',async t=>{
  const f=roomFixture(t);
  for (const pace of [2,1,undefined]) {
    const seats=await twoPlayers(f);
    if (pace!==2) {
      const stored=f.sqlite.prepare('SELECT members FROM game_rooms WHERE code=?').get(seats.code);
      const members=JSON.parse(stored.members);
      if(pace===undefined) {
        delete members[0].researchPace;
        delete members[0].waterwayVersion;
      } else members[0].researchPace=pace;
      f.sqlite.prepare('UPDATE game_rooms SET members=? WHERE code=?').run(JSON.stringify(members),seats.code);
    }
    const started=await seats.start();
    assert.equal(started.victoryMode,'standard');
    assert.equal(started.game.researchPace,pace);
    const quote=(options,id)=>options.find(item=>item.item===id);
    const science=rules.getResearchOptions(started.game,0),civics=rules.getCivicOptions(started.game,0);
    if(pace!==2){
      assert.equal(quote(science,'steam').cost,pace===1?44:10);
      assert.deepEqual(quote(science,'radio').requires,['steam']);
      assert.equal(quote(civics,'publicRadio').cost,pace===1?57:13);
      assert.deepEqual(quote(civics,'publicRadio').requires,['conservation']);
    }else{
      for(const [track,options] of [['research',science],['civic',civics]]){
        const advanced=options.find(o=>o.era==='modern' && o.requires.some(key=>quote(options,key)?.era==='modern'));
        assert(advanced?.locked);
        await seats.act(seats.host,started.revision,{type:track,item:advanced.item},422);
      }
    }
    const rejoined=await seats.read(seats.guest);
    assert.equal(rejoined.revision,started.revision);
    assert.equal(rejoined.game.researchPace,pace);
    assert.deepEqual(rules.getResearchOptions(rejoined.game,1).map(o=>[o.item,o.cost,o.requires]),
      science.map(o=>[o.item,o.cost,o.requires]));
  }
});

test('two seats reconnect to the same council rules while prices, prerequisites and banks settle per seat', async t=>{
  const f=roomFixture(t), seats=await twoPlayers(f);
  let room=await seats.start();
  const act=async action=>{room=(await seats.act(seats.host,room.revision,action)).room;};
  const options=(track,game=room.game)=>track==='research'?rules.getResearchOptions(game,0):rules.getCivicOptions(game,0);
  const specs=[
    {track:'research',root:'industry',next:'mechanics',alternate:'agronomy',bank:'science',known:'technologies'},
    {track:'civic',root:'charter',next:'landRegistry',alternate:'publicWorks',bank:'culture',known:'civics'}
  ];
  await act({type:'found',unit:room.game.units.find(u=>u.seat===0).id});
  for(const {track,root,next} of specs){
    const project=options(track).find(o=>o.item===next);
    assert(project.locked);assert.deepEqual(project.requires,[root]);
    const result=await seats.act(seats.host,room.revision,{type:track,item:next},422);
    assert(result.error);
    await act({type:track,item:root});
  }
  const switched=new Set();
  for(let i=0;i<50;i++){
    let self=room.game.players[0];
    if(specs.every(s=>self[s.known].includes(s.next)))break;
    for(const s of specs){
      if(!self[s.known].includes(s.root) || self[s.known].includes(s.next))continue;
      if(!self[s.track])await act({type:s.track,item:s.next});
      self=room.game.players[0];
      const alternate=options(s.track).find(o=>o.item===s.alternate);
      if(!switched.has(s.track) && self[s.bank]>0 && alternate.enabled && alternate.remaining>0){
        const saved=self[s.bank];
        await act({type:s.track,item:s.alternate});await act({type:s.track,item:s.next});
        assert.equal(room.game.players[0][s.bank],saved);
        switched.add(s.track);
      }
    }
    room=await seats.read(seats.host);
    const before=room.game.players[0],stats=rules.getStats(room.game,0);
    const orders=specs.map(s=>({track:s,quote:options(s.track).find(o=>o.item===before[s.track])}));
    await act({type:'end'});
    const after=room.game.players[0];
    for(const {track:s,quote} of orders){
      const paid=quote && after[s.known].includes(quote.item)?quote.cost:0;
      assert.equal(after[s.bank],before[s.bank]+stats[s.bank+'Income']-paid);
    }
    const guest=await seats.read(seats.guest);
    assert.equal(guest.game.players[0].science,undefined);
    assert.equal(guest.game.players[0].civic,undefined);
    await seats.act(seats.guest,guest.revision,{type:'end'});
    room=await seats.read(seats.host);
  }
  assert.equal(switched.size,2);
  for(const s of specs)assert(room.game.players[0][s.known].includes(s.next));
});

test('allied observation opens an authenticated private delegation, with one debit, expiry and ticket recovery', async t=>{
  const f=roomFixture(t),seats=[0,0,1].map(team=>({kind:'human',team}));
  const host=await f.call('POST',{op:'create',name:'Host',seats},null,201),code=host.room.code;
  const ally=await f.call('POST',{op:'join',code,name:'Ally'}),rival=await f.call('POST',{op:'join',code,name:'Rival'});
  const read=async actor=>(await f.call('GET',{code},actor.token)).room;
  const act=async (actor,action)=>{
    const room=await read(actor);
    return f.call('POST',{op:'action',code,revision:room.revision,orderKey:room.game.teamPhase.orderKey,action},actor.token);
  };
  let room=(await f.launch(code,host.token)).room;
  if(room.game.teamPhase.team===1)await act(rival,{type:'end'});
  const state=JSON.parse(f.sqlite.prepare('SELECT game FROM game_rooms WHERE code=?').get(code).game);
  state.units.forEach(unit=>{unit.tile=['9,6','2,5','10,6'][unit.seat];});
  state.players[1].influence=21;
  f.sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?').run(JSON.stringify(state),code);
  room=await read(ally);
  const publicRow=(v,seat)=>v.game.intel.diplomacy.find(x=>x.seat===seat);
  assert.equal(publicRow(room,2).firstMetRound,state.round);
  assert.equal(publicRow(room,2).delegationOrder.cost,16);
  const request={op:'action',code,revision:room.revision,orderKey:room.game.teamPhase.orderKey,action:{type:'delegation',target:2,expectedInfluence:16}};
  await f.call('POST',{...request,action:{...request.action,expectedInfluence:6}},ally.token,422);
  assert.equal((await read(ally)).revision,room.revision);
  const replies=await Promise.all([f.request('POST',request,ally.token),f.request('POST',request,ally.token)]);
  assert.deepEqual(replies.map(r=>r.status).sort(),[200,409]);
  const own=await read(ally);
  assert.equal(own.game.players[1].influence,5);
  assert.equal(publicRow(own,2).delegation.cityCount,0);
  assert.equal(publicRow(await read(host),2).delegation,null);
  const spy=await read(rival);
  assert.equal(spy.game.players[1].influence,undefined);
  assert.equal(spy.game.delegations,undefined);
  assert(!spy.game.log.some(event=>event.type==='delegation'));
  const back=(await f.call('POST',{op:'join',code,ticket:ally.token,name:'Returned'})).room;
  assert.deepEqual(back.game.intel.diplomacy,own.game.intel.diplomacy);
  for(let i=0;i<3;i++) {
    await act(ally,{type:'end'});await act(host,{type:'end'});await act(rival,{type:'end'});
  }
  assert.equal(publicRow(await read(ally),2).delegation,null);
});

test('a reconnecting seat receives only its own order receipts and a duplicate cannot apply twice',async t=>{
  const f=roomFixture(t),players=await twoPlayers(f);
  let room=await players.start();
  const {code,host,guest}=players;
  const found={op:'action',code,revision:room.revision,actionId:'a'.repeat(32),
    action:{type:'found',unit:room.game.units.find(u=>u.seat===0).id}};
  const replies=await Promise.all([f.request('POST',found,host),f.request('POST',found,host)]);
  assert.deepEqual(replies.map(r=>r.status).sort(),[200,409]);
  room=await players.read(host);
  assert.equal(room.revision,found.revision+1);
  assert.deepEqual(room.orderReceipts,[found.actionId]);
  assert.equal(room.game.cities.filter(c=>c.seat===0).length,1);
  assert.deepEqual((await players.read(guest)).orderReceipts,[]);
  assert(!JSON.stringify(room.players).includes(found.actionId));
  const end={...found,revision:room.revision,action:{type:'end'}};
  await f.call('POST',end,host,409);
  await f.call('POST',{...end,actionId:'malformed'},host,400);
  const second={...end,actionId:'b'.repeat(32)};
  await f.call('POST',second,host);
  await f.call('POST',second,host,409);
  const reloaded=await players.read(host);
  assert.equal(reloaded.game.turn,1);
  assert.deepEqual(reloaded.orderReceipts,[found.actionId,second.actionId]);
});

test('the lobby creation date sets campaign rules for both seats even if the game starts after release', async t => {
  const fixture = roomFixture(t);
  for (const generation of [0,1,2,3]) {
    const seats = await twoPlayers(fixture);
    if (generation<3) {
      const record = fixture.sqlite.prepare('SELECT members FROM game_rooms WHERE code=?').get(seats.code);
      const members = JSON.parse(record.members);
      delete members[0].influencePlanning;
      if (generation<2) delete members[0].fieldCommandRevision;
      if (!generation) delete members[0].campaignVariety;
      fixture.sqlite.prepare('UPDATE game_rooms SET members=? WHERE code=?').run(JSON.stringify(members), seats.code);
    }
    const host = await seats.start();
    const guest = await seats.read(seats.guest);
    for (const room of [host,guest]) {
      assert.equal(room.game.campaignVariety, generation ? 1 : undefined);
      assert.equal(room.game.fieldCommandRevision, generation>=2 ? 1 : undefined);
      assert.equal(room.game.influencePlanning, generation===3 ? 1 : undefined);
      assert.equal(room.game.researchPace, 2);
      assert.equal(room.game.units.filter(unit => unit.seat===room.you && unit.type==='settler').length, 1);
    }
  }
});

test("a founding player can spend the displayed influence once through the room protocol", async t => {
  const seats = await twoPlayers(roomFixture(t));
  const start = await seats.start();
  const settler = start.game.units.find(unit=>unit.seat===0 && unit.type==="settler");
  let founded = (await seats.act(seats.host,start.revision,{type:"found",unit:settler.id})).room;
  const city = founded.game.cities.find(city=>city.seat===0);
  let charter = rules.getBorderCharter(founded.game,0,city.id);
  assert.equal(charter.enabled,false);
  await seats.act(seats.host,founded.revision,{type:'charterBorder',city:city.id,tile:charter.tile},422);
  for(let harvest=0;!charter.enabled && harvest<6;harvest++){
    const away=(await seats.act(seats.host,founded.revision,{type:'end'})).room;
    await seats.act(seats.guest,away.revision,{type:'end'});
    founded=await seats.read(seats.host);
    charter=rules.getBorderCharter(founded.game,0,city.id);
  }
  assert.ok(charter.enabled);
  await seats.act(seats.host,founded.revision,{type:'charterBorder',city:city.id,tile:charter.tile,expectedInfluence:6},422);
  const order = {type:"charterBorder",city:city.id,tile:charter.tile,expectedInfluence:charter.cost};
  const after = (await seats.act(seats.host,founded.revision,order)).room;
  assert.equal(after.game.board[charter.tile].owner,0);
  assert.equal(after.game.players[0].influence,founded.game.players[0].influence-charter.cost);
  await seats.act(seats.host,founded.revision,order,409);
  await seats.act(seats.host,after.revision,order,422);
  const recovered = await seats.read(seats.host);
  assert.equal(recovered.revision,after.revision);
  assert.equal(recovered.game.players[0].influence,after.game.players[0].influence);
  const guest = await seats.read(seats.guest);
  assert.equal(guest.game.players[0].influence,undefined);
  assert.ok(!guest.game.log.some(entry=>entry.type==="charterBorder"));
});

test('a sleeping room unit stays on station after reconnect and wakes on its next owner turn',async t=>{
  const seats=await twoPlayers(roomFixture(t));
  const start=await seats.start(),tokens=[seats.host,seats.guest];
  const seat=start.game.turn,owner=tokens[seat],other=tokens[1-seat];
  const read=()=>seats.read(owner);
  const issue=async (token,action)=>{
    const room=await seats.read(token);
    return (await seats.act(token,room.revision,action)).room;
  };
  const id=(await read()).game.units.find(u=>u.seat===seat).id;
  await issue(owner,{type:'sleepUnit',unit:id});
  await issue(owner,{type:'end',requireReady:true});
  await issue(other,{type:'end'});
  const restored=await read();
  assert.ok(restored.game.units.find(u=>u.id===id).sleeping);
  assert.deepEqual(rules.getPendingTurnTasks(restored.game,seat),[]);
  const awake=await issue(owner,{type:'wakeUnit',unit:id});
  assert.ok(rules.getPendingTurnTasks(awake.game,seat).some(task=>task.id===id));
});

test('reconnected allies resolve their own turn reminders and mark ready independently', async t=>{
  const f=roomFixture(t);
  const slots=[0,0,1].map(team=>({kind:'human',team}));
  const host=await f.call('POST',{op:'create',name:'Host',seats:slots},null,201);
  const code=host.room.code;
  const ally=await f.call('POST',{op:'join',code,name:'Ally'});
  const rival=await f.call('POST',{op:'join',code,name:'Rival'});
  const read=async actor=>(await f.call('GET',{code},actor.token)).room;
  const act=async (actor,action,expected=200)=>{
    const room=await read(actor);
    return f.call('POST',{op:'action',code,revision:room.revision,orderKey:room.game.teamPhase.orderKey,action},actor.token,expected);
  };
  const tasks=room=>rules.getPendingTurnTasks(room.game,room.you);
  const skipFounder=async actor=>{
    const opening=await read(actor);
    const [task]=tasks(opening);
    assert.equal(task.kind,'unit');
    await act(actor,{type:'skipUnit',unit:task.id});
    assert.deepEqual(tasks(await read(actor)),[]);
    return task.id;
  };
  const end={type:'end',requireReady:true};
  const start=(await f.launch(code,host.token)).room;
  if(start.game.teamPhase.team===1) {
    await skipFounder(rival);
    await act(rival,end);
  }
  const waiting=await read(rival);
  assert.deepEqual(tasks(waiting),[]);
  const allyUnit=await skipFounder(ally);
  await act(ally,end);
  const ready=await read(ally);
  assert.ok(ready.game.teamPhase.readySeats.includes(ready.you));
  assert.deepEqual(tasks(ready),[]);
  const hostUnit=await skipFounder(host);
  assert.notEqual(hostUnit,allyUnit);
  await act(host,end);
  const rivalTurn=await read(rival);
  assert.equal(rivalTurn.game.teamPhase.team,1);
  await skipFounder(rival);
  await act(rival,end);
  const next=await read(ally);
  assert.ok(next.game.round>ready.game.round);
  assert.deepEqual(tasks(next).map(task=>task.id),[allyUnit]);
  const before=next.revision;
  await act(ally,end,422);
  assert.equal((await read(ally)).revision,before);
});

test('rooms reject small-city settler orders and duplicate population charges after reconnect',async t=>{
  const fixture=roomFixture(t),seats=await twoPlayers(fixture);
  await seats.start();
  let state=rules.createGame(['Host','Guest'],'la',{seed:323});
  state=rules.applyAction(state,0,{type:'found',unit:state.units[0].id});
  state.players[0].capital=100;
  const city=state.cities[0];
  const restore=()=>fixture.sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?').run(JSON.stringify(state),seats.code);
  city.population=4;
  restore();
  let room=await seats.read(seats.host);
  const buy={type:'buyProduction',city:city.id,item:'settler',expected:0,gold:56};
  const result=await seats.act(seats.host,room.revision,buy,422);
  assert.match(result.error,/5 residents/);
  assert.equal((await seats.read(seats.host)).revision,room.revision);
  city.population=5;
  restore();
  room=await seats.read(seats.host);
  const bought=(await seats.act(seats.host,room.revision,buy)).room;
  assert.equal(bought.game.cities[0].population,4);
  await seats.act(seats.host,room.revision,buy,409);
  const reconnected=await seats.read(seats.host);
  assert.equal(reconnected.game.players[0].capital,44);
  assert.equal(reconnected.game.cities[0].population,4);
  assert.equal(reconnected.game.units.filter(u=>u.seat===0 && u.type==='settler').length,1);
});

test('two allied city batteries must recheck a common target when an earlier shot changes its health',async t=>{
  const f=roomFixture(t),seats=[{kind:'human',team:0},{kind:'human',team:0},{kind:'human',team:1}];
  const host=await f.call('POST',{op:'create',name:'North',seats},null,201),code=host.room.code;
  const ally=await f.call('POST',{op:'join',code,name:'South'}),rival=await f.call('POST',{op:'join',code,name:'East'});
  await f.launch(code,host.token);
  let game=rules.createGame(['North','South','East'],'la',{seed:39,teams:[0,0,1],simultaneousTeams:true});
  for(const seat of [0,1,2]){
    game=rules.applyAction(game,seat,{type:'found',unit:game.units.find(u=>u.seat===seat).id});
    game=rules.applyAction(game,seat,{type:'end'});
  }
  const [first,second]=game.cities,ring=rules.getMap(game).neighbors(first.tile);
  first.buildings=['walls','modernWalls'];second.buildings=['walls','modernWalls'];second.tile=ring[0];
  game.units=[{seat:2,id:'cavalry-test',type:'cavalry',tile:ring[1],hp:95,maxHp:95,moves:0,maxMoves:3}];game.barbarians={camps:[],parties:[]};
  f.sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?').run(JSON.stringify(game),code);
  const {captureRoomOrder}=await import('../docs/room-turn.js'),{batteryOrder}=await import('../docs/city-defenses.js');
  async function quote(member,city){
    const room=(await f.call('GET',{code},member.token)).room;
    const target=rules.getBatteryTargets(room.game,room.you,city.id)[0];
    return captureRoomOrder(room,batteryOrder(city,room.game.round,target));
  }
  const [a,b]=await Promise.all([quote(host,first),quote(ally,second)]);
  const firstShot=(await f.call('POST',a,host.token,200)).room;
  assert.equal(a.action.expectedDamage,30); // Both batteries share the aggressor’s 5% penalty.
  assert.equal(firstShot.game.units[0].hp,65);
  await f.call('POST',b,ally.token,409);
  const updated=await quote(ally,second);
  const secondShot=(await f.call('POST',updated,ally.token,200)).room;
  assert.equal(updated.action.expectedDamage,30);
  assert.equal(secondShot.game.units[0].hp,35);
  assert.deepEqual(rules.getBatteryTargets(secondShot.game,1,second.id),[]);
});

test('two independently gated gallery seats support late entry, reconnect and revocation outside the player roster',async t=>{
  const {call,request,sqlite,launch}=roomFixture(t);
  const {room:first,token:host}=await call('POST',{op:'create',name:'Player host'},null,201);
  const code=first.code;
  assert.equal(first.role,'player');
  assert.deepEqual(first.spectators.map(s=>s.enabled),[false,false]);
  await call('POST',{op:'watch',code,name:'Viewer'},null,409);
  const {room:lobby,token:player}=await call('POST',{op:'join',code,name:'Guest'});
  await call('POST',{op:'spectators',code,spectatorSeats:[true,true],revision:lobby.revision},player,403);
  const {room:opened}=await call('POST',{op:'spectators',code,spectatorSeats:[true,true],revision:lobby.revision},host);
  await launch(code,host);
  const results=await Promise.all(['Alpha','Beta','Gamma'].map(name=>request('POST',{op:'watch',code,name})));
  assert.deepEqual(results.map(r=>r.status).sort(),[200,200,409]);
  const spectators=results.filter(r=>r.status===200).map(r=>r.value).sort((a,b)=>a.room.spectatorSeat-b.room.spectatorSeat);
  const [a,b]=spectators;
  const {room:current}=await call('GET',{code},a.token);
  assert.deepEqual(current.spectators.map(s=>s.occupied),[true,true]);
  assert.equal(current.players.length,2);
  assert.equal(current.you,null);
  assert.equal(current.game.units.length,2);
  assert.equal(current.game.board && 'intel' in current.game,false);
  assert.equal('capital' in current.game.players[0],false);
  assert.equal('orderReceipts' in current,false);
  assert.equal(/"hash"|orderKey|"token"|exploration/.test(JSON.stringify(current)),false);
  const record=sqlite.prepare('SELECT members FROM game_rooms WHERE code=?').get(code);
  for(const token of [host,player,a.token,b.token])assert.ok(!record.members.includes(token));
  const rejoin=await call('POST',{op:'watch',code,name:'Another display name',ticket:a.token});
  assert.equal(rejoin.room.spectatorSeat,0);
  assert.equal(rejoin.room.revision,current.revision);
  await call('POST',{op:'join',code,name:'Agent',ticket:a.token,controller:'agent'},null,403);
  for(const op of ['start','civilization','action','spectators']){
    await call('POST',{op,code,action:{type:'end'},revision:current.revision,spectatorSeats:[true,true]},a.token,403);
  }
  const read=await call('GET',{code,revision:current.revision},a.token,204);
  assert.equal(read,null);
  await call('POST',{op:'spectators',code,spectatorSeats:[false,true],revision:current.revision},host);
  await call('GET',{code},a.token,401);
  assert.equal((await call('GET',{code},b.token)).room.spectatorSeat,1);
  assert.deepEqual(await call('POST',{op:'leaveWatch',code},b.token),{left:true});
  await call('GET',{code},b.token,401);
  const late=await call('POST',{op:'watch',code,name:'Late viewer'});
  assert.equal(late.room.spectatorSeat,1);
  assert.equal(late.room.phase,'playing');
});

test('spectator hosts stage two independent external agents; seat zero has no host authority',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.UTC(2026,0,1)});
  const {call,launch}=roomFixture(t);
  const payload={op:'create',hostRole:'spectator',spectatorSeats:[false,true],name:'Director',
    seats:[{kind:'agent',team:0},{kind:'agent',team:1}]};
  const host=await call('POST',payload,null,201);
  const code=host.room.code, ticket=host.token;
  assert.equal(host.room.you,null);
  assert.equal(host.room.host,null);
  assert.equal(host.room.spectatorSeat,1);
  assert.equal(host.room.isHost,true);
  assert.ok(host.room.players.every(p=>p.open && !p.bot && p.controller==='agent'));
  assert.equal((await call('POST',{...payload,ticket})).room.code,code);
  for(const op of ['spectators','leaveWatch']){
    await call('POST',{op,code,revision:host.room.revision,spectatorSeats:[true,false]},ticket,op==='spectators'?409:403);
  }
  await call('POST',{op:'join',name:'Human player',code},null,409);
  const first=await call('POST',{op:'join',controller:'agent',code,name:'First PC'});
  const second=await call('POST',{op:'join',controller:'agent',code,name:'Second PC'});
  assert.equal(first.room.you,0);
  assert.equal(first.room.isHost,false);
  assert.equal(second.room.you,1);
  await call('POST',{op:'start',code,revision:second.room.revision},first.token,403);
  const {room}=await launch(code,ticket);
  assert.ok(room.game.players.every(p=>!p.bot));
  assert.deepEqual(room.game.players.map(p=>p.name),['First PC','Second PC']);
  assert.ok(room.game.units.length===2 && room.game.units.every(u=>u.type==='settler'));
  t.mock.timers.tick(room.turnDelayMs);
  const actor=room.game.turn, token=[first,second][actor].token;
  const mine=(await call('GET',{code},token)).room;
  assert.equal(mine.game.intel.seat,actor);
  assert.deepEqual(mine.game.units.map(u=>u.seat),[actor]);
  await call('POST',{op:'action',code,revision:mine.revision,action:{type:'found',unit:mine.game.units[0].id}},token);
  const after=(await call('GET',{code},ticket)).room;
  assert.equal(after.game.cities.length,1);
  assert.equal(after.game.cities[0].seat,actor);
  assert.ok(!('queue' in after.game.cities[0]));
  await call('POST',{op:'action',code,revision:after.revision,action:{type:'end'}},ticket,403);
});

test('eight playing seats and both gallery seats can be occupied together',async t=>{
  const {call}=roomFixture(t);
  const host=await call('POST',{op:'create',name:'Host',spectatorSeats:[true,true]},null,201);
  const code=host.room.code;
  await Promise.all([
    ...Array.from({length:7},(_,i)=>call('POST',{op:'join',code,name:'Player '+i})),
    ...['Observer 1','Observer 2'].map(name=>call('POST',{op:'watch',code,name}))
  ]);
  const full=(await call('GET',{code},host.token)).room;
  assert.equal(full.players.length,8);
  assert.deepEqual(full.spectators.map(s=>s.occupied),[true,true]);
  assert.ok(full.readyCheck && full.players.every(player=>!player.open));
  await call('POST',{op:'join',code,name:'Extra player'},null,409);
  await call('POST',{op:'watch',code,name:'Extra viewer'},null,409);
});

test('in a mixed lobby agents keep to their reserved seats while people can still take theirs',async t=>{
  const {call}=roomFixture(t);
  const {room:host}=await call('POST',{op:'create',name:'Host',seats:[
    {kind:'human',team:0},{kind:'agent',team:1},{kind:'human',team:2}
  ]},null,201);
  const code=host.code;
  const agent=await call('POST',{op:'join',code,name:'Agent',controller:'agent'});
  assert.equal(agent.room.you,1);
  await call('POST',{op:'join',code,name:'Extra agent',controller:'agent'},null,409);
  const player=await call('POST',{op:'join',code,name:'Human'});
  assert.equal(player.room.you,2);
});

test('host gallery changes survive intervening player orders and respect conflicting host edits',async t=>{
  const fixture=roomFixture(t),seats=await twoPlayers(fixture);
  const started=await seats.start();
  await seats.act(seats.host,started.revision,{type:'end'});
  const toggle={op:'spectators',code:seats.code,revision:started.revision,
    expectedSpectatorSeats:[false,false],spectatorSeats:[true,false]};
  const {room}=await fixture.call('POST',toggle,seats.host);
  assert.equal(room.game.turn,1);
  assert.deepEqual(room.spectators.map(s=>s.enabled),[true,false]);
  await fixture.call('POST',{...toggle,spectatorSeats:[false,true]},seats.host,409);
  assert.deepEqual((await seats.read(seats.host)).spectators.map(s=>s.enabled),[true,false]);
});

test('the skip-turn control passes an idle city through the room without assigning projects',async t=>{
  const seats=await twoPlayers(roomFixture(t));
  const opening=await seats.start();
  const settler=opening.game.units.find(unit=>unit.seat===0 && unit.type==='settler');
  const home=(await seats.act(seats.host,opening.revision,{type:'found',unit:settler.id})).room;
  assert.equal(home.game.intel.skipRemaining,true);
  await seats.act(seats.host,home.revision,{type:'end',requireReady:true},422);
  const skipped=(await seats.act(seats.host,home.revision,{type:'end',skipRemaining:true})).room;
  assert.equal(skipped.revision,home.revision+1);
  assert.equal(skipped.game.turn,1);
  assert.ok(!skipped.game.cities.find(city=>city.seat===0).queue);
  assert.ok(!skipped.game.players[0].research && !skipped.game.players[0].civic);
  assert.ok(skipped.game.players[0].science>home.game.players[0].science);
  await seats.act(seats.host,home.revision,{type:'end',skipRemaining:true},409);
  assert.deepEqual((await seats.read(seats.host)).game,skipped.game);
});

test('a reconnected ready seat can reopen across an ally’s order; stale ready and resume packets cannot reopen a later phase',async t=>{
  const {captureRoomOrder,mayResumeOrder}=await import('../docs/room-turn.js');
  const f=roomFixture(t),seats=[0,0,1].map(team=>({kind:'human',team}));
  const host=await f.call('POST',{op:'create',name:'Host',seats},null,201),code=host.room.code;
  const ally=await f.call('POST',{op:'join',code,name:'Ally'}),rival=await f.call('POST',{op:'join',code,name:'Rival'});
  const read=async actor=>(await f.call('GET',{code},actor.token)).room;
  const act=(actor,request,status=200)=>f.call('POST',request,actor.token,status);
  const started=(await f.launch(code,host.token)).room;
  if(started.game.teamPhase.team===1)await act(rival,captureRoomOrder(await read(rival),{type:'end'}));
  const before=await read(host),initialEnd=captureRoomOrder(before,{type:'end',skipRemaining:true});
  await act(host,initialEnd);
  const ready=(await f.call('POST',{op:'join',code,name:'Returning',ticket:host.token})).room;
  assert.equal(ready.game.teamPhase.orderKey,null);
  assert.ok(ready.game.teamPhase.resumeKey);
  const request=captureRoomOrder(ready,{type:'resumeTurn'});
  assert.equal(request.orderKey,ready.game.teamPhase.resumeKey);
  const allyView=await read(ally);
  assert.equal(allyView.game.teamPhase.resumeKey,undefined);
  await act(ally,request,409);
  await act(rival,request,409);
  await act(ally,captureRoomOrder(allyView,{type:'found',unit:allyView.game.units.find(u=>u.seat===1).id}));
  assert.equal(mayResumeOrder(await read(host),request),true);
  const reopened=(await act(host,request)).room;
  assert.equal(mayResumeOrder(reopened,request),false);
  assert.ok(reopened.orderReceipts.includes(request.actionId));
  assert.equal(reopened.game.actionsLeft,before.game.actionsLeft);
  assert.notEqual(reopened.game.teamPhase.orderKey,before.game.teamPhase.orderKey);
  await act(host,request,409);
  await act(host,initialEnd,409);
  const fresh=(await act(host,captureRoomOrder(reopened,{type:'found',unit:reopened.game.units.find(u=>u.seat===0).id}))).room;
  const readyAgain=(await act(host,captureRoomOrder(fresh,{type:'end'}))).room;
  const delayed=captureRoomOrder(readyAgain,{type:'resumeTurn'});
  assert.notEqual(delayed.orderKey,request.orderKey);
  await act(ally,captureRoomOrder(await read(ally),{type:'end'}));
  await act(host,delayed,409);
  const closed=await read(host);
  assert.equal(closed.game.teamPhase.team,1);
  assert.equal(closed.game.teamPhase.resumeKey,undefined);
  assert.ok(!closed.orderReceipts.includes(delayed.actionId));
});
