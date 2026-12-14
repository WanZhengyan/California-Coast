import {createClassicGame} from './classic-game.js';
import {test} from 'node:test';
import assert from 'node:assert/strict';
import {UNIT_TYPES, applyAction, combatPreview, getEra, getProductionOptions, getUnitOptions, hexDistance} from '../docs/rules.js';
const fresh=()=>createClassicGame(['West','East']);
const act=(s,a)=>applyAction(s,s.turn,a);
const nextRound=s=>act(act(s,{type:'end'}),{type:'end'});
const city=s=>s.cities.find(c=>c.seat===0);
const option=(s,type)=>getProductionOptions(s,city(s).id).find(o=>o.item===type);

test('training follows research and mobilized new units retain their actual service health',()=>{
  let s=fresh();
  const id=city(s).id;
  assert.equal(option(s,'cannon'),undefined);
  assert.throws(()=>act(s,{type:'produce',city:id,item:'cannon'}),/available production/);
  s.players[0].technologies=['industry','steam'];
  s.players[0].civics=['mobilization'];
  assert.equal(option(s,'armor'),undefined);
  assert.equal(option(s,'artillery'),undefined);
  assert.throws(()=>act(s,{type:'produce',city:id,item:'artillery'}),/available production/);
  assert.equal(option(s,'cannon').enabled,true);
  assert.equal(UNIT_TYPES.cannon.range,2);
  s=act(s,{type:'produce',city:id,item:'cannon'});
  for(let n=0;n<10&&!s.units.some(u=>u.type==='cannon');n++)s=nextRound(s);
  const gun=s.units.find(u=>u.type==='cannon');
  assert.ok(gun);
  assert.equal(gun.hp,UNIT_TYPES.cannon.maxHp+20);
  s.players[0].technologies.push('ballistics','motorization');
  assert.equal(getEra(s,0).id,'modern');
  assert.equal(option(s,'armor').enabled,true);
  assert.equal(option(s,'artillery').enabled,true);
  assert.equal(UNIT_TYPES.artillery.range,3);
  assert.equal(UNIT_TYPES.artillery.era,UNIT_TYPES.armor.era);
});

test('an active artillery order from an older Steam save still completes without unlocking new orders',()=>{
  let s=fresh();
  s.players[0].technologies=['industry','steam'];
  city(s).queue={item:'artillery',required:28,progress:27};
  s=nextRound(JSON.parse(JSON.stringify(s)));
  assert.equal(city(s).queue,null);
  assert.ok(s.units.some(u=>u.seat===0 && u.type==='artillery'));
  assert.equal(option(s,'artillery'),undefined);
});

test('an authorized field upgrade spends treasury and movement and restores fifty HP',()=>{
  const old=fresh();
  const original=old.units.find(u=>u.seat===0 && u.type==='melee');
  original.hp=55;
  old.players[0].technologies=['tactics','ballistics'];
  old.players[0].capital=30;
  const offer=getUnitOptions(old,original.id).upgrade;
  assert.ok(offer.enabled);
  const next=act(old,{type:'upgrade',unit:original.id});
  const upgraded=next.units.find(u=>u.id===original.id);
  assert.equal(upgraded.type,'riflemen');
  assert.equal(upgraded.tile,original.tile);
  assert.equal(upgraded.hp,105);
  assert.equal(upgraded.moves,0);
  assert.equal(next.players[0].capital,30-offer.cost);
  assert.equal(original.type,'melee');
  old.board[original.tile].owner=null;
  assert.throws(()=>act(old,{type:'upgrade',unit:original.id}),/territory/);
});

test('artillery bombards a city at distance three without capturing it and armor occupies from an adjacent tile',()=>{
  const s=fresh(),port=s.cities[1];
  const gun=s.units.find(u=>u.seat===0 && u.type==='melee');
  s.units=[gun];
  gun.type='artillery';
  gun.tile='7,7'; port.hp=3;
  assert.equal(hexDistance(gun.tile,port.tile),3);
  const forecast=combatPreview(s,gun.id,port.tile);
  assert.equal(forecast.capture,false);
  assert.equal(forecast.defenderHpAfter,0);
  const shot=act(s,{type:'attack',unit:gun.id,tile:port.tile});
  assert.equal(shot.cities[1].hp,0);
  gun.tile='5,7';gun.type='armor';
  assert.equal(combatPreview(s,gun.id,port.tile).capture,true);
  const occupied=act(s,{type:'attack',unit:gun.id,tile:port.tile});
  const taken=act(occupied,{type:'resolveCapture',city:port.id,item:'keep'});
  assert.equal(taken.cities[1].seat,0);
  assert.equal(taken.units[0].tile,port.tile);
});
