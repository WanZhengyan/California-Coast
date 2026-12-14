import assert from 'node:assert/strict';
import test from 'node:test';
import {newRoomSetup,changeRoomSetup,roomSetupFields} from '../docs/room-setup.js';

test('new rooms offer human seats on different teams',()=>{
  for (const count of [2,3,4,5,6,7,8]){
    const setup=newRoomSetup(count);
    assert.deepEqual(setup.seats,Array.from({length:count},(_,team)=>({kind:'human',team})));
  }
  for (const count of [1,9,2.5]) assert.throws(()=>newRoomSetup(count),RangeError);
});

test('the live room builder starts directly with the number of seats',()=>{
  const html=roomSetupFields(newRoomSetup());
  assert.match(html,/name="roomSeatCount"/);
  assert.ok(html.indexOf('name="roomSeatCount"')<html.indexOf('class="room-seat"'));
  assert.doesNotMatch(html,/roomPreset|Open lobby|free-for-all|Custom seats/);
});

test('a roster can change one position without changing the other players',()=>{
  const first=newRoomSetup(3),second=changeRoomSetup(first,'seat-kind-1','bot');
  assert.deepEqual(second.seats,[{kind:'human',team:0},{kind:'bot',team:1,difficulty:'normal'},{kind:'human',team:2}]);
  assert.equal(first.seats[1].kind,'human');
});

test('seat count works by radio group from two to eight and keeps every new seat editable',()=>{
  const next=changeRoomSetup(newRoomSetup(2),'roomSeatCount','8');
  assert.deepEqual(next.seats[7],{kind:'human',team:7});
  const html=roomSetupFields(next,true);
  assert.equal((html.match(/type="radio" name="roomSeatCount"/g)||[]).length,7);
  assert.match(html,/name="roomSeatCount" value="8" checked disabled/);
  assert.match(html,/<option value="7" selected>Team H<\/option>/);
  assert.equal(translate('Seat 8','zh-CN'),'席位 8');
  assert.equal(translate('Team H','zh-CN'),'H 队');
  assert.equal(translate('Team H is the last team standing.','zh-CN'),'H 队成为最后幸存的队伍。');
  let config=changeRoomSetup(next,'seat-kind-7','bot');
  config=changeRoomSetup(config,'seat-difficulty-7','hard');
  config=changeRoomSetup(config,'seat-team-0','7');
  config=changeRoomSetup(config,'seat-civilization-7','arroyo');
  assert.equal(config.seats[0].team,7);
  assert.deepEqual(config.seats[7],{kind:'bot',team:7,difficulty:'hard',civilization:'arroyo'});
  assert.equal(changeRoomSetup(config,'roomSeatCount','9'),null);
  assert.equal(changeRoomSetup(config,'seat-team-0','8'),null);
});

test('every seat is editable before the summary and computers expose their own difficulty',()=>{
  let setup=changeRoomSetup(newRoomSetup(4),'seat-kind-1','bot');
  setup=changeRoomSetup(setup,'seat-kind-3','bot');
  setup=changeRoomSetup(setup,'seat-difficulty-3','hard');
  const html=roomSetupFields(setup);
  assert.ok(html.indexOf('name="seat-team-3"')<html.indexOf('The starting team is drawn at random.'));
  assert.match(html,/name="seat-difficulty-1"/);
  assert.match(html,/name="seat-difficulty-3"/);
  assert.doesNotMatch(html,/name="seat-difficulty-[02]"/);
  assert.notEqual(setup.seats[1].difficulty,setup.seats[3].difficulty);
});

test('the home page offers one code-based entrance and preserves the separate create action',async()=>{
  const {readFile}=await import('node:fs/promises');
  const home=await readFile(new URL('../docs/index.html',import.meta.url),'utf8');
  const entrances=kind=>home.match(new RegExp('<a [^>]*href="[^"]*setup='+kind+'(?:&amp;|")','g'))||[];
  assert.equal(entrances('join').length,1);
  assert.equal(entrances('host').length,1);
  assert.match(home,/<nav class="more-ways"[^>]*>[^]*?setup=join[^]*?<\/nav>/);
});

import {isComputerActing,roomSeatTurn} from '../docs/room-turn.js';

test('two active allies can submit independently while legacy matches keep seat order',()=>{
  const base={phase:'playing',turn:0,players:[{},{},{bot:true},{}]};
  assert.equal(roomSeatTurn(base,1),'waiting');
  const state={...base,teamPhase:{team:0,activeSeats:[0,1,2],readySeats:[]}};
  assert.equal(roomSeatTurn(state,1),'active');
  assert.equal(roomSeatTurn(state,3),'waiting');
  assert.equal(isComputerActing(state),true);
  state.teamPhase={team:0,activeSeats:[1],readySeats:[0,2]};
  assert.equal(roomSeatTurn(state,0),'ready');
  assert.equal(isComputerActing(state),false);
});

import {captureRoomOrder} from '../docs/room-turn.js';

test('a team order keeps the issuing seat key and the displayed revision even when a teammate updates the room',()=>{
  const room={code:'BASIN2',revision:7,game:{teamPhase:{orderKey:'phase-2-seat-1-3'}}};
  const order=captureRoomOrder(room,{type:'end'});
  room.revision++;room.game.teamPhase.orderKey='next';
  assert.deepEqual(order,{op:'action',code:'BASIN2',revision:7,orderKey:'phase-2-seat-1-3',action:{type:'end'}});
  assert.ok(!('orderKey' in captureRoomOrder({code:'OLD123',revision:2,game:{}},{type:'end'})));
});

import {teamTurnLabels} from '../docs/room-turn.js';
import {translate} from '../docs/i18n.js';

test('numbered seat actions and assignments read as complete phrases in both languages',()=>{
  for(const [label,localized] of [
    ['Play in seat 8 · Team H','加入 8 号参战席 · H 队'],
    ['Watch from seat 1','加入 1 号观战席'],
    ['Playing in seat 1','当前在 1 号参战席'],
    ['Watching from seat 2','当前在 2 号观战席'],
    ['Switch to player seat 3 · Team C','换至 3 号参战席 · C 队'],
    ['Switch to spectator seat 2','换至 2 号观战席']
  ]){
    assert.equal(translate(label,'en'),label);
    assert.equal(translate(label,'zh-CN'),localized);
  }
});

test('active, ready and rival seats see distinct turn controls in English and Chinese',()=>{
  const state={phase:'playing',turn:0,teamPhase:{team:2,activeSeats:[0],readySeats:[1]}};
  assert.deepEqual(teamTurnLabels(state,0),{owner:'Your team is playing',button:'Mark ready'});
  assert.equal(teamTurnLabels(state,1).button,'Waiting for allies…');
  assert.equal(teamTurnLabels(state,2).owner,'Team C');
  const finalTeam={...state,teamPhase:{team:7,activeSeats:[7],readySeats:[]}};
  assert.equal(teamTurnLabels(finalTeam,0).owner,'Team H');
  assert.equal(translate(teamTurnLabels(finalTeam,0).owner,'zh-CN'),'H 队');
  assert.equal(teamTurnLabels({phase:'playing',turn:0},0),null);
  for(const seat of [0,1,2])for(const word of Object.values(teamTurnLabels(state,seat)))assert.notEqual(translate(word,'zh-CN'),word);
});

import {teamMemberStatus} from '../docs/room-turn.js';
test('the roster shows who can issue orders and teammates are explained only for a team campaign',()=>{
  const state={phase:'playing',players:[{},{},{},{eliminated:true}],teamPhase:{team:0,activeSeats:[0],readySeats:[1]}};
  assert.deepEqual([0,1,2,3].map(seat=>teamMemberStatus(state,seat)),['Taking orders','Ready','Waiting for team turn','Eliminated']);
  assert.doesNotMatch(roomSetupFields(newRoomSetup(3)),/Allies act together/);
  const setup=changeRoomSetup(newRoomSetup(3),'seat-team-2','0');
  assert.match(roomSetupFields(setup),/Allies act together/);
});

import {mayResumeOrder} from '../docs/room-turn.js';
test('an interrupted order is retried only in its original room with the same live seat key',()=>{
  const room={code:'BASIN2',phase:'playing',you:1,revision:8,game:{phase:'playing',teamPhase:{team:0,activeSeats:[0,1],readySeats:[],orderKey:'r1s1o2'}}};
  const order=captureRoomOrder(room,{type:'end'});
  assert.equal(mayResumeOrder({...room,revision:12},order),true);
  assert.equal(mayResumeOrder({...room,code:'OTHER2'},order),false);
  for(const change of [{orderKey:'r1s1o3'},{activeSeats:[0],readySeats:[1]}]){
    assert.equal(mayResumeOrder({...room,game:{...room.game,teamPhase:{...room.game.teamPhase,...change}}},order),false);
  }
  assert.equal(mayResumeOrder({...room,phase:'finished'},order),false);
  assert.equal(mayResumeOrder(room,{code:room.code}),false);
});

test('the room builder describes shared team charts in both languages',()=>{
  const html=roomSetupFields(newRoomSetup());
  assert.doesNotMatch(html,/own units, treasury and vision/);
  const phrase='Allies share sight, discoveries and victory. Each player commands their own units and treasury.';
  assert.ok(html.includes(phrase));
  assert.match(translate(phrase,'zh-CN'),/共享视野/);
});

test('a team attack retains the defender from the initial visible forecast',()=>{
  const room={code:'BASIN2',revision:22,game:{teamPhase:{orderKey:'k'},intel:{forecasts:{u4:{'5,2':{defenderId:'u9'}}}}}};
  const action={type:'attack',unit:'u4',tile:'5,2'};
  const saved=captureRoomOrder(room,action);
  room.game.intel.forecasts.u4['5,2'].defenderId='c5';
  assert.equal(saved.action.defenderId,'u9');
  assert.equal(action.defenderId,undefined);
});

import {recoveryMessage} from '../docs/room-turn.js';
test('sequential recovery distinguishes a confirmed order, an open window and a superseding order',()=>{
  const base={code:'BASIN2',you:0,revision:3,phase:'playing',orderReceipts:[],
    game:{phase:'playing',turn:0}};
  const order=captureRoomOrder(base,{type:'end'});
  assert.match(order.actionId,/^[a-f0-9]{32}$/);
  assert.notEqual(order.actionId,captureRoomOrder(base,{type:'end'}).actionId);
  assert.equal(recoveryMessage(base,order),null);
  assert.equal(mayResumeOrder({...base,revision:4},order),false);
  assert.equal(mayResumeOrder({...base,orderReceipts:undefined},order),false);
  const changed=recoveryMessage({...base,revision:4},order);
  assert.match(changed,/Review the map/);
  const confirmed=recoveryMessage({...base,phase:'finished',revision:8,orderReceipts:[order.actionId]},order);
  assert.match(confirmed,/was confirmed/);
  for(const text of [confirmed,changed,'Checking order…','Reconnecting…']) assert.notEqual(translate(text,'zh-CN'),text);
});

test('the same room form configures two to eight external agents and zero, one or two optional spectator seats',()=>{
  for(let count=2;count<=8;count++){
    let setup=changeRoomSetup(newRoomSetup(),'roomSeatCount',String(count));
    for(let i=0;i<count;i++)setup=changeRoomSetup(setup,'seat-kind-'+i,'agent');
    assert.equal((roomSetupFields(setup).match(/<option value="agent" selected/g)||[]).length,count);
    assert.deepEqual(setup.seats.map(s=>s.team),Array.from({length:count},(_,i)=>i));
    for(const [a,b] of [[false,false],[false,true],[true,true],[true,false],[false,false]]){
      setup=changeRoomSetup(changeRoomSetup(setup,'spectatorSeat-0',a),'spectatorSeat-1',b);
      assert.deepEqual(setup.spectatorSeats,[a,b]);
      const html=roomSetupFields(setup);
      assert.equal((html.match(/type="checkbox" name="spectatorSeat-[01]" checked/g)||[]).length,Number(a)+Number(b));
      assert.doesNotMatch(html,/hostRole|room-host-mode|Play in this room|Host as a spectator/);
      assert.equal((html.match(/name="seat-kind-\d+"/g)||[]).length,count);
    }
  }
  for(const text of ['Number of playing seats','External agent','Spectator seat 2','Copy spectator link','Choose a civilization after taking this seat.','You are hosting from the lobby. Take an open seat to play or watch.',
    'Playing seats','Take spectator seat','Set up the playing and spectator seats. After creating the room, you can choose a seat or stay in the lobby as host.'])
    assert.notEqual(translate(text,'zh-CN'),text);
});

test('changing the first seat or spectator availability keeps other seats, teams and difficulty choices',()=>{
  let setup=newRoomSetup(4);
  setup=changeRoomSetup(setup,'seat-kind-1','bot');
  setup=changeRoomSetup(setup,'seat-team-1','3');
  setup=changeRoomSetup(setup,'seat-difficulty-1','hard');
  setup=changeRoomSetup(setup,'seat-civilization-1','valley');
  const bot={kind:'bot',team:3,difficulty:'hard',civilization:'valley'};
  for(const kind of ['agent','bot','human']){
    setup=changeRoomSetup(setup,'seat-kind-0',kind);
    setup=changeRoomSetup(setup,'spectatorSeat-1',true);
    assert.deepEqual(setup.seats[1],bot);
    assert.equal(setup.seats[0].kind,kind);
  }
  setup=changeRoomSetup(setup,'roomSeatCount','2');
  setup=changeRoomSetup(setup,'roomSeatCount','5');
  assert.deepEqual(setup.seats[1],bot);
  assert.deepEqual(setup.seats[4],{kind:'human',team:4});
  assert.deepEqual(setup.spectatorSeats,[false,true]);
});

test('shared speed is reserved for an eligible live spectator and polling follows server hold deadlines',async()=>{
  const {availableWatchSpeeds,canAdjustWatchSpeed,spectatorPollDelay}=await import('../docs/room-turn.js');
  const live={phase:'playing',role:'spectator',watchSpeed:1};
  assert.deepEqual(availableWatchSpeeds(live),[1,2,4],'older servers expose three choices');
  for(const speed of [1,2,4,8,16,32])assert.equal(canAdjustWatchSpeed({...live,watchSpeed:speed}),true);
  for(const phase of ['lobby','finished'])assert.equal(canAdjustWatchSpeed({...live,phase}),false);
  for(const role of ['organizer','visitor','player'])assert.equal(canAdjustWatchSpeed({...live,role}),false);
  for(const speed of [undefined,0,3,'4'])assert.equal(canAdjustWatchSpeed({...live,watchSpeed:speed}),false);
  assert.equal(spectatorPollDelay(undefined,0,0),380,'ordinary human games keep their existing cadence');
  assert.ok(spectatorPollDelay(4,0,0)<spectatorPollDelay(2,0,0));
  assert.ok(spectatorPollDelay(2,0,0)<spectatorPollDelay(1,0,0));
  assert.ok(spectatorPollDelay(4,0,0)<120,'fast playback is not limited to the 380ms default');
  assert.ok(spectatorPollDelay(4,0,3)>=700,'idle rooms stop ticking rapidly');
  assert.ok(spectatorPollDelay(4,2400,0)>=700,'long server holds do not burn requests');
  assert.ok(spectatorPollDelay(32,32,0)<45,'fast handoffs can be polled near the deadline');
  assert.ok(spectatorPollDelay(32,0,4)>=700,'fast idle rooms back off the same way');
  assert.ok(spectatorPollDelay(4,150,3)<180,'the pending deadline takes precedence over backoff');
});
