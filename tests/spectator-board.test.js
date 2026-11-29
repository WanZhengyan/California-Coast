import test from 'node:test';
import assert from 'node:assert/strict';
import {spectatorActionTile,spectatorBeats,spectatorFocusTile,spectatorInspection,spectatorNotice,spectatorNoticeCurrent,spectatorStatus} from '../docs/spectator-board.js';
import {createGame,applyAction,getMap} from '../docs/rules.js';
import {galleryGame} from '../lib/room-gallery.js';
import {galleryActionKind,newSpectatorEvents} from '../docs/spectator-actions.js';

const seats=[{name:'Atlas',civilization:'pacific'},{name:'Juniper',civilization:'redwood'}];
const room={players:seats};

test('gallery turn and victory identify the participating agents in both languages',()=>{
  const first=createGame(seats,'la',{seed:881,mapSize:'large',teams:[1,0],simultaneousTeams:true});
  const state=galleryGame(first,[first.turn]);
  const waiting=spectatorStatus(state,room,'en');
  assert.deepEqual(waiting.active,[0]);
  assert.equal(waiting.heading,'Atlas · Pacific Union');
  assert.equal(spectatorStatus({...state,turn:1,teamPhase:{activeSeats:[1]}},room,'zh-CN').heading,'Juniper · 红杉议会 正在行动');
  const done={...state,phase:'finished',winners:[1]};
  assert.equal(spectatorStatus(done,room,'en').heading,'Juniper · Redwood Assembly won');
  assert.deepEqual(spectatorStatus(done,room,'en').active,[]);
});

test('spectators can locate each agent before and after a city is founded from public fields',()=>{
  const first=createGame(seats,'sd',{seed:523,mapSize:'large'});
  const active=first.units.find(unit=>unit.seat===0 && unit.type==='settler');
  const other=first.units.find(unit=>unit.seat===1 && unit.type==='settler');
  const initial=galleryGame(first,[0]);
  assert.equal(spectatorFocusTile(initial,0),active.tile);
  assert.equal(spectatorFocusTile(initial,1),other.tile);
  const second=galleryGame(applyAction(first,0,{type:'found',unit:active.id}),[0]);
  assert.equal(spectatorFocusTile(second,0),second.cities[0].tile);
  assert.equal(spectatorFocusTile(second,1),other.tile);
  assert.equal(spectatorFocusTile(second,5),undefined);
});

test('follow uses the current side’s latest map action, then hands off to the next civilization',()=>{
  const first=galleryGame(createGame(seats,'sd',{seed:523,mapSize:'large'}),[0]);
  const base=first.units.find(u=>u.seat===0),other=first.units.find(u=>u.seat===1);
  const move={type:'move',tile:'7,7',round:1,seat:0};
  const state={...first,log:[...first.log,move,{type:'end',round:1,seat:0}]};
  assert.equal(spectatorActionTile(state),move.tile);
  assert.equal(spectatorActionTile({...state,turn:1}),other.tile);
  assert.equal(spectatorActionTile({...state,round:2}),base.tile);
  assert.equal(spectatorActionTile({...state,turn:0,teamPhase:{activeSeats:[1,0]}}),move.tile);
  assert.equal(spectatorActionTile({...state,phase:'finished',winners:[1]}),other.tile);
});

test('spectator inspection identifies the health of a city and both escort and civilian on its tile',()=>{
  const state=galleryGame(createGame(seats,'sd',{seed:523,mapSize:'large'}),[0]);
  const civilian=state.units[0],tile=civilian.tile;
  state.cities=[{name:'Watchtown',tile,population:3,hp:58,maxHp:100}];
  state.units=[{...civilian,type:'settler',hp:25,maxHp:60},{...civilian,id:'escort',type:'melee',hp:89,maxHp:100}];
  const en=spectatorInspection(state,tile,'en'),zh=spectatorInspection(state,tile,'zh-CN');
  for(const text of ['Population 3','58 / 100 HP','Settler 25 / 60 HP','Militia 89 / 100 HP'])assert.ok(en.includes(text),en);
  for(const text of ['3 人口','58 / 100 生命','25 / 60 生命','89 / 100 生命'])assert.ok(zh.includes(text),zh);
  assert.doesNotMatch(zh,/Settler|Militia/);
});

test('spectators can read a parcel’s controller, unclaimed land and open water in either language',()=>{
  const state=galleryGame(createGame(seats,'sd',{seed:523,mapSize:'large'}),[0]);
  const terrain=getMap(state).tiles;
  const land=terrain.find(t=>t.terrain==='plains').id, water=terrain.find(t=>t.terrain==='ocean').id;
  state.board[land].owner=0;
  assert.match(spectatorInspection(state,land,'en'),/Controlled by Pacific Union/);
  assert.match(spectatorInspection(state,land,'zh-CN'),/当前控制方：太平洋联盟/);
  state.board[land].owner=null;
  assert.match(spectatorInspection(state,land,'en'),/Unclaimed land/);
  assert.match(spectatorInspection(state,land,'zh-CN'),/中立领土/);
  assert.match(spectatorInspection(state,water,'en'),/Open water/);
  assert.match(spectatorInspection(state,water,'zh-CN'),/水域/);
  state.board[water].owner=1;
  assert.match(spectatorInspection(state,water,'en'),/Controlled by Redwood Assembly/);
  delete state.board[land];
  assert.doesNotMatch(spectatorInspection(state,land,'en'),/Unclaimed land|Controlled by/);
});

test('unstamped historical city completions retain separate four-second notices across a handoff',()=>{
  const game=createGame([{bot:true,difficulty:'normal'},...seats.slice(1)],'la',{seed:881,mapSize:'large'});
  const [a,b]=game.cities, event=(city,item)=>({type:'complete',round:4,seat:0,city:city.id,tile:city.tile,item,text:city.name+' completed '+item+'.'});
  const first=event(a,'workshop'),second=event(b,'academy');
  const prior=[{round:3,type:'end',seat:1,text:'End of turn.'}];
  game.round=4;game.turn=1;game.log=[...prior,first,second,{round:4,type:'end',seat:0,text:'Turn finished.'}];
  const state=galleryGame(game,[1]);
  const fresh=newSpectatorEvents(prior,state.log);
  const high=fresh.filter(e=>galleryActionKind(e)==='highlight');
  const beats=spectatorBeats(high,8000);
  assert.deepEqual(beats.map(b=>[b.event.city,b.event.tile,b.ms]),[[a.id,a.tile,4000],[b.id,b.tile,4000]]);
  assert.deepEqual(spectatorBeats(high,6400).map(b=>b.ms),[2400,4000]);
  assert.deepEqual(spectatorBeats(high,2800).map(b=>b.event.item),['academy']);
  for(const [index,word] of ['Workshop','Academy'].entries()) {
    const info=spectatorNotice(state,beats[index].event,'en');
    assert.equal(info.title,'Building completed');assert.equal(info.detail,[a,b][index].name+' · '+word);
    assert.equal(info.tile,[a,b][index].tile);assert.ok(info.meta.includes('Round 4'));
  }
  const zh=spectatorNotice(state,beats[1].event,'zh-CN');
  assert.equal(zh.title,'建筑建成');assert.ok(zh.detail.includes('学院'));assert.ok(zh.meta.includes('第 4 回合'));
  assert.equal(spectatorActionTile(state),b.tile,'the issuing city stays in focus across the change of active seat');
  assert.ok(spectatorNoticeCurrent(state,first,true),'while the first beat plays, it stays current even though the second city is already in the server snapshot');
  assert.ok(spectatorNoticeCurrent(state,second));
  const nextRound={...state,round:5};
  assert.ok(spectatorNoticeCurrent(nextRound,second,true),'a staged completion remains current through its full hold after turn processing');
  assert.equal(spectatorNoticeCurrent(nextRound,second),false,'after its deadline a previous-round completion is labeled as history');
  assert.equal(spectatorActionTile(nextRound),spectatorFocusTile(nextRound,1));
  const walk={type:'move',round:4,tile:'7,7',seat:1};
  const marching={...state,log:[...state.log,walk]};
  assert.equal(spectatorNoticeCurrent(marching,second),false,'an ordinary move ends the current highlight');
  assert.equal(spectatorActionTile(marching),walk.tile);
  assert.deepEqual(newSpectatorEvents(state.log,JSON.parse(JSON.stringify(state.log))),[]);
  assert.deepEqual(newSpectatorEvents(state.log,state.log.slice(-2)),[],'log truncation is not another completion');
});

test('public notices distinguish training, construction, scenic works, universities, orbital projects and founding',()=>{
  const game=createGame([{bot:true,difficulty:'easy'},seats[1]],'la',{seed:881,mapSize:'large'}),city=game.cities[0];
  game.log=[
    {type:'research',seat:0,item:'radio',text:'private choice'},
    ...[
      ['produce','settler'],['complete','settler'],['produce','workshop'],['complete','laBreaFieldLab'],
      ['complete','stanford'],['complete','orbitalSurvey'],['found',undefined]
    ].map(([type,item])=>({round:1,type,seat:0,item,city:city.id,tile:city.tile,text:'public',gold:65,private:'secret'}))
  ];
  city.queue={item:'settler',required:14,progress:9};
  const state=galleryGame(game,[0]),reports=state.log.map(e=>spectatorNotice(state,e,'en'));
  assert.deepEqual(reports.map(r=>r.title),['Training started','Unit trained','Construction started','Scenic work completed','University completed','Project completed','City founded']);
  for(const [i,name] of ['Settler','Settler','Workshop','La Brea Fossil Lab','Stanford University','Orbital Survey'].entries())assert.ok(reports[i].detail.includes(name));
  assert.equal(reports.at(-1).detail,city.name);
  assert.deepEqual(state.log.map(e=>spectatorNotice(state,e,'zh-CN').title),['开始训练部队','部队训练完成','开始建造','景点工程完工','大学建成','项目完成','建立新城']);
  assert.ok(!('queue' in state.cities[0]) && !state.log.some(e=>'gold' in e || 'private' in e || e.type==='research'));
});

test('regular attacks and barbarian raids use their own real field reports, while scouts’ private warnings stay hidden',()=>{
  const game=createGame(seats,'la',{seed:881,mapSize:'large'}),u=game.units[0],v=game.units[1];
  const target={kind:'unit',seat:1,type:'melee',tile:v.tile},source={kind:'unit',seat:0,type:'ranged',tile:u.tile};
  game.spectatorReports=[{id:7,round:1,attacker:source,target,damage:12,retaliation:0,outcome:'hit'},
    {id:8,round:1,attacker:{kind:'wild',seat:null,type:'raider',tile:u.tile},target,damage:5,retaliation:2,outcome:'hit'}];
  game.log=[{round:1,seat:0,type:'attack',text:'Rangers attacked.',tile:v.tile,from:u.tile},
    {round:1,seat:1,type:'barbarian',text:'Barbarian raiders clashed with your military unit.',tile:v.tile},
    {round:1,seat:1,type:'barbarian',text:'A lookout spotted your city. Intercept it before it returns to camp.',tile:v.tile}];
  const state=galleryGame(game,[1]);
  assert.deepEqual(state.log.map(e=>e.battleId),[7,8]);
  const first=spectatorNotice(state,state.log[0],'en'),raid=spectatorNotice(state,state.log[1],'zh-CN');
  assert.match(first.detail,/Rangers attacked.*Militia.*12 damage/);
  assert.ok(raid.detail.includes('攻击') && raid.detail.includes('5 点伤害'));
  assert.equal(raid.tile,v.tile);assert.ok(!JSON.stringify(state.log).includes('lookout'));
  assert.equal(spectatorActionTile({...state,turn:0}),v.tile);
  const [old,now]=state.log;
  assert.deepEqual(newSpectatorEvents([old,{...now,battleId:undefined}],[old,now]),[],'a disappearing report reference is not a fresh attack');
  assert.equal(newSpectatorEvents([old],[old,old]).length,1,'a repeated identical order can be a new log entry');
});

test('grouped production prints a compact localized summary and keeps every city in the public chronicle',()=>{
  const game=createGame([{bot:true,difficulty:'hard'},...seats.slice(1)],'la',{seed:881,mapSize:'large'});
  const a=game.cities.slice(0,3);
  const orders=a.map((city,i)=>({type:'produce',city:city.id,item:['workshop','melee','academy'][i],tile:city.tile,round:2,seat:0,cityBatch:'group-1'}));
  game.log=orders;game.round=2;
  const view=galleryGame(game,[0]);
  const beat=spectatorBeats(view.log,4000)[0].event;
  assert.equal(spectatorNotice(view,beat,'en').title,'3 cities started production');
  assert.match(spectatorNotice(view,beat,'en').detail,/Workshop.*more in Recent actions/);
  assert.match(spectatorNotice(view,beat,'zh-CN').title,/3 座城市/);
  assert.match(spectatorNotice(view,beat,'zh-CN').detail,/另有 1 项，见近期行动/);
  const completed=spectatorBeats(view.log.map(row=>({...row,type:'complete'})),4000)[0].event;
  assert.equal(spectatorNotice(view,completed,'en').title,'3 cities finished production');
  assert.equal(spectatorNotice(view,completed,'zh-CN').title,'3 座城市完成生产');
  assert.equal(spectatorNoticeCurrent(view,beat),true);
  assert.deepEqual(view.log.map(row=>row.city),a.map(city=>city.id));
});
