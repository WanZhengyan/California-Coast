import assert from 'node:assert/strict';
import test from 'node:test';
import {markBotPlayback,markTurnHandoff,remainingBotDelay,remainingTurnDelay} from '../lib/room-pacing.js';
import {galleryActionKind,newSpectatorEvents} from '../docs/spectator-actions.js';
import {roomFixture} from './room-fixture.js';
import {createClassicGame} from './classic-game.js';

function watchedRoom() {
  return {
    members:[{spectators:[{enabled:false},{enabled:true}]},{controller:'agent'}],
    game:{phase:'playing',round:1,turn:0,teamPhase:{team:0}}
  };
}

test('only occupied galleries slow bot map orders; one harvest can show several completions',()=>{
  const room=watchedRoom();
  const gallery=room.members[0].spectators[1];
  const oldOrder={type:'produce',tile:'3,5'};
  const previous={...room.game,log:[oldOrder]};
  room.game={...previous,log:[oldOrder,{type:'attack',tile:'4,5'}]};
  markBotPlayback(room,previous,100);
  assert.equal(remainingBotDelay(room,100),0);
  gallery.hash='occupied';
  room.members[0].audienceUntil=30100;
  for(const [type,delay] of [['move',3000],['attack',4000],['cityBattery',4000],['found',4000],['produce',4000],['improve',4000]]){
    room.game={...previous,log:[oldOrder,{type,tile:'4,5'}]};
    delete room.members[0].botReadyAt;
    markBotPlayback(room,previous,100);
    assert.equal(remainingBotDelay(room,100),delay,type);
  }
  delete room.members[0].botReadyAt;
  room.game={...previous,log:[{type:'research'},{type:'contact'}]};
  markBotPlayback(room,previous,100);
  assert.equal(remainingBotDelay(room,100),0);
  room.game={...previous,log:[oldOrder,{type:'complete',tile:'4,5'},{type:'complete',tile:'2,3'},{type:'end'}]};
  markBotPlayback(room,previous,100);
  assert.equal(remainingBotDelay(JSON.parse(JSON.stringify(room)),101),7999);
  room.game.spectatorReports=[{id:1}];
  markBotPlayback(room,previous,100);
  assert.equal(remainingBotDelay(room,101),11999,'also shows a wild raid triggered by the same harvest');
  delete gallery.hash;
  assert.equal(remainingBotDelay(room,101),0);
});

test('a watched agent match holds the opening and each new side for one second of server time',()=>{
  const room=watchedRoom();
  markTurnHandoff(room,null,100);
  assert.equal(remainingTurnDelay(room,100),0,'an empty gallery does not delay agents');
  room.members[0].spectators[1].hash='viewer';room.members[0].audienceUntil=30100;
  markTurnHandoff(room,null,100);
  assert.equal(remainingTurnDelay(room,100),1000);
  assert.equal(remainingTurnDelay(room,1099),1);
  assert.equal(remainingTurnDelay(room,1100),0);
  let previous=room.game;
  room.game={...previous,turn:1}; // Another player on the same team is ready.
  markTurnHandoff(room,previous,1400);
  assert.equal(remainingTurnDelay(room,1400),0);
  previous=room.game;
  room.game={...previous,teamPhase:{team:1}};
  markTurnHandoff(room,previous,1550);
  const loaded=JSON.parse(JSON.stringify(room));
  assert.equal(remainingTurnDelay(loaded,1600),950);
  loaded.members[0].spectators[1].enabled=false;
  assert.equal(remainingTurnDelay(loaded,1600),0);
  previous=room.game;
  room.game={...previous,phase:'finished'};
  markTurnHandoff(room,previous,1600);
  assert.equal(remainingTurnDelay(room,1600),0);
});

test('sequential turns, ordinary matches and unopened observer galleries keep their intended pace',()=>{
  const room=watchedRoom();
  delete room.game.teamPhase;
  room.members[0].spectators[1].hash='viewer';room.members[0].audienceUntil=30100;
  const previous=room.game;
  room.game={...previous,turn:1};
  markTurnHandoff(room,previous,100);
  assert.equal(remainingTurnDelay(room,100),1000);
  for(const members of [[{},{}],[{}, {controller:'agent'}],[{spectators:[{enabled:true}]}, {bot:true}]]) {
    const ordinary={...room,members};
    markTurnHandoff(ordinary,previous,100);
    assert.equal(remainingTurnDelay(ordinary,100),0);
    assert.equal(ordinary.members[0].turnReadyAt,undefined);
  }
});

test('two spectators receive distinct bot decisions and the last spectator leaving restores normal computer speed',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.UTC(2026,0,1)});
  const f=roomFixture(t);
  const host=await f.call('POST',{op:'create',name:'Observer',hostRole:'organizer',spectatorSeats:[true,true],
    seats:[{kind:'bot',difficulty:'easy',team:0},{kind:'bot',difficulty:'easy',team:1}]},null,201);
  const {code}=host.room;
  const one=await f.call('POST',{code,op:'chooseSeat',role:'spectator',seat:0,revision:host.room.revision},host.token);
  const two=await f.call('POST',{code,op:'watch',name:'Second observer'});
  const confirmed=await f.call('POST',{code,op:'ready',revision:two.room.revision,ready:true},host.token);
  let room=(await f.call('POST',{code,op:'start',revision:confirmed.room.revision},host.token)).room;
  assert.equal(one.room.role,'spectator');
  assert.equal(room.botDelayMs,3000);
  const observed=new Set();
  for(let i=0;i<60 && (!observed.has('produce') || !observed.has('end'));i++){
    if(room.botDelayMs>0){
      t.mock.timers.tick(room.botDelayMs-1);
      await f.call('GET',{code,revision:room.revision},two.token,204);
      const resumed=(await f.call('GET',{code},host.token)).room;
      assert.deepEqual(resumed.game,room.game);
      assert.equal(resumed.botDelayMs,1);
      t.mock.timers.tick(1);
    }
    const before=room;
    const [first,second]=await Promise.all([host.token,two.token].map(token=>f.call('GET',{code},token)));
    room=first.room.revision>second.room.revision ? first.room : second.room;
    const events=newSpectatorEvents(before.game.log,room.game.log);
    const highlights=events.filter(e=>galleryActionKind(e)==='highlight');
    if(events.some(e=>e.type==='end'))assert(!events.some(e=>['found','produce','move'].includes(e.type)),
      'the end of one computer turn cannot also run the new team’s map action');
    if(highlights.length){
      assert.equal(room.botDelayMs,highlights.length*4000);
      assert.equal(first.room.revision,second.room.revision);
      assert.deepEqual(first.room.game,second.room.game);
    }
    for(const event of events)observed.add(event.type);
  }
  assert(observed.has('produce') && observed.has('end'),[...observed].join(', '));
  assert(room.botDelayMs>0);
  const left=(await f.call('POST',{code,op:'chooseSeat',role:'visitor',revision:room.revision},two.token)).room;
  const waiting=(await f.call('POST',{code,op:'chooseSeat',role:'visitor',revision:left.revision},host.token)).room;
  assert.equal(waiting.game,null);
  assert.equal(waiting.botDelayMs,undefined);
  const unchangedClock=Date.now();
  const forward=(await f.call('GET',{code,revision:waiting.revision},host.token)).room;
  assert(forward.revision>waiting.revision);
  assert.equal(Date.now(),unchangedClock);
});

test('inactive spectator tabs keep their seat while the pacing lease expires; idle polling never changes a gameplay revision',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.UTC(2026,0,1)});
  const f=roomFixture(t);
  const host=await f.call('POST',{op:'create',name:'Viewer',hostRole:'organizer',spectatorSeats:[true,false],
    seats:[{kind:'human',team:0},{kind:'bot',difficulty:'easy',team:1}]},null,201);
  const {code}=host.room;
  const guest=await f.call('POST',{code,op:'join',name:'Player'});
  const watching=(await f.call('POST',{code,op:'chooseSeat',role:'spectator',seat:0,revision:guest.room.revision},host.token)).room;
  const readLease=()=>f.sqlite.prepare("SELECT json_extract(members,'$[0].audienceUntil') AS expiry FROM game_rooms WHERE code=?").get(code).expiry;
  const first=readLease(),rev=watching.revision;
  const poll=(token,background=0)=>f.call('GET',{code,revision:rev,background},token,204);
  await poll(host.token);t.mock.timers.tick(14999);await poll(host.token);
  assert.equal(readLease(),first);
  t.mock.timers.tick(1);await poll(host.token);
  const refreshed=readLease();assert.equal(refreshed,first+15000);
  t.mock.timers.tick(30001);
  await poll(host.token,1);await poll(guest.token);
  assert.equal(readLease(),refreshed,'a hidden tab or active player cannot renew an absent audience');
  const row=f.sqlite.prepare('SELECT members FROM game_rooms WHERE code=?').get(code);
  const room={members:JSON.parse(row.members)};
  room.members[0].botReadyAt=Date.now()+4000;
  assert.equal(remainingBotDelay(room),0);
  assert(room.members[0].spectators[0].hash);
  await poll(host.token);
  assert.equal(readLease(),Date.now()+30000);
});

test('a watched bot battle settles once; a two-city harvest shows both recruits in one scene before the next bot acts',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.UTC(2026,0,1)});
  const f=roomFixture(t);
  const host=await f.call('POST',{op:'create',name:'Viewer',hostRole:'spectator',spectatorSeats:[true,false],
    seats:[{kind:'bot',team:0,difficulty:'easy'},{kind:'bot',team:1,difficulty:'easy'}]},null,201);
  const {code}=host.room;
  const confirmed=await f.call('POST',{code,op:'ready',revision:host.room.revision,ready:true},host.token);
  const start=(await f.call('POST',{code,op:'start',revision:confirmed.room.revision},host.token)).room;
  const members=JSON.parse(f.sqlite.prepare('SELECT members FROM game_rooms WHERE code=?').get(code).members);
  const staged=createClassicGame([{name:'West',bot:true},{name:'East',bot:true}]);
  staged.players[0].research='civics';staged.players[0].civic='publicWorks';staged.spectatorReports=[];
  staged.units=staged.units.filter(u=>u.type==='melee');
  staged.units[0].tile='11,7';staged.units[1].tile='10,7';
  const stage=(game,orders)=>{
    members[0].botTurn={round:game.round,seat:0,orders};
    delete members[0].botReadyAt;
    f.sqlite.prepare('UPDATE game_rooms SET game=?,members=? WHERE code=?').run(JSON.stringify(game),JSON.stringify(members),code);
  };
  stage(staged,0);
  const [a,b]=await Promise.all([1,2].map(()=>f.call('GET',{code,revision:start.revision},host.token)));
  assert.equal(a.room.revision,b.room.revision);
  assert.equal(a.room.game.battles.length,1);
  assert.equal(a.room.game.log.at(-1).type,'attack');
  assert.equal(a.room.botDelayMs,4000);
  t.mock.timers.tick(3999);await f.call('GET',{code,revision:a.room.revision},host.token,204);
  staged.units=[];
  const home=staged.cities[0];home.queue={item:'scout',progress:7,required:7};
  staged.cities.push({...home,id:'second-city',originalSeat:null,name:'Second city',tile:'10,7',queue:{item:'builder',progress:9,required:9}});
  stage(staged,192); // Use the normal end turn / harvest order from the AI safety cap.
  const harvested=(await f.call('GET',{code,revision:a.room.revision},host.token)).room;
  assert.deepEqual(harvested.game.log.filter(e=>e.type==='complete').map(e=>e.item),['scout','builder']);
  assert.equal(harvested.game.turn,1);
  const completions=harvested.game.log.filter(e=>e.type==='complete');
  assert.ok(completions[0].cityBatch && completions[0].cityBatch===completions[1].cityBatch);
  assert.equal(harvested.botDelayMs,4000);
  t.mock.timers.tick(3999);await f.call('GET',{code,revision:harvested.revision},host.token,204);
});

test('a returning viewer discards an unobserved bot batch still in flight on another worker',async t=>{
  t.mock.timers.enable({apis:['Date'],now:Date.UTC(2026,0,1)});
  const f=roomFixture(t);
  const host=await f.call('POST',{op:'create',name:'Host',hostRole:'organizer',spectatorSeats:[true,false],
    seats:[{kind:'bot',difficulty:'easy',team:0},{kind:'bot',difficulty:'easy',team:1}]},null,201);
  const {code}=host.room;
  const seated=await f.call('POST',{code,op:'chooseSeat',role:'spectator',seat:0,revision:host.room.revision},host.token);
  const confirmed=await f.call('POST',{code,op:'ready',revision:seated.room.revision,ready:true},host.token);
  const live=await f.call('POST',{code,op:'start',revision:confirmed.room.revision},host.token);
  await f.call('POST',{code,op:'chooseSeat',role:'visitor',revision:live.room.revision},host.token);
  const started=(await f.call('POST',{code,op:'watch',name:'Observer'})).room;
  t.mock.timers.tick(30001);
  const prepare=f.db.prepare.bind(f.db);
  let renewed=false;
  t.mock.method(f.db,'prepare',sql=>{
    if(!renewed && sql.startsWith('UPDATE game_rooms SET revision')){
      renewed=true;
      // Independent viewer poll at the end of the worker's AI computation.
      f.sqlite.prepare("UPDATE game_rooms SET members=json_set(members,'$[0].audienceUntil',?) WHERE code=?").run(Date.now()+30000,code);
    }
    return prepare(sql);
  });
  await f.call('GET',{code,revision:started.revision},host.token,204);
  assert(renewed);
  assert.equal(f.sqlite.prepare('SELECT revision FROM game_rooms WHERE code=?').get(code).revision,started.revision);
});
