import test from 'node:test';
import assert from 'node:assert/strict';
import {spectatorActionTile,spectatorFocusTile,spectatorInspection,spectatorStatus} from '../docs/spectator-board.js';
import {createGame,applyAction,getMap} from '../docs/rules.js';
import {galleryGame} from '../lib/room-gallery.js';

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
