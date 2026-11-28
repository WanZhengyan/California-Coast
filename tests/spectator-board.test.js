import test from 'node:test';
import assert from 'node:assert/strict';
import {spectatorFocusTile,spectatorStatus} from '../docs/spectator-board.js';
import {createGame,applyAction} from '../docs/rules.js';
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
