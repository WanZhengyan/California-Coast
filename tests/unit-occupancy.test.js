import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,campaignView,combatPreview,getBatteryTargets,getMovePath,getSettlementAssessment,getUnitOptions,getUpgradePlans,migrateGame,UNIT_TYPES} from '../docs/rules.js';
import {blockedUnitTiles,canPlaceUnit,unitLayer} from '../docs/unit-occupancy.js';
import {createClassicGame} from './classic-game.js';

function unit(id,type,seat,tile) {
  const def=UNIT_TYPES[type];
  return {id,type,seat,tile,hp:def.maxHp,maxHp:def.maxHp,moves:def.moves,maxMoves:def.moves,charges:type==='builder'?2:0};
}
function campaign(...units) {
  const s=createClassicGame(['West','East','North']);s.units=units;
  return s;
}
const move=(state,id,tile)=>applyAction(state,0,{type:'move',unit:id,tile});
const attack=(state,id,tile)=>applyAction(state,0,{type:'attack',unit:id,tile});

test('known units use exactly one role slot and every unit/seat combination agrees with path blocking',()=>{
  assert.deepEqual(Object.keys(UNIT_TYPES).filter(type=>unitLayer(type,UNIT_TYPES)==='civilian').sort(),['builder','settler','signals','workboat']);
  const state=campaign();state.teams=[0,0,1];
  const tile='8,7';
  for (const [ownType,def] of Object.entries(UNIT_TYPES)) for(const [residentType,residentDef] of Object.entries(UNIT_TYPES)) {
    const mover=unit('moving',ownType,0,'7,7');
    for(const seat of [0,1,2]) {
      state.units=[mover,unit('resident',residentType,seat,tile)];
      const expected=seat!==2 && Boolean(def.strength)!==Boolean(residentDef.strength);
      assert.equal(canPlaceUnit(state,tile,mover,UNIT_TYPES),expected);
      assert.equal(blockedUnitTiles(state,mover,UNIT_TYPES).has(tile),!expected);
    }
  }
});

test('a settler can stop on, pass through or found with a military escort while same-role units and enemies block',()=>{
  const state=campaign(unit('pioneer','settler',0,'7,7'),unit('guard','melee',0,'8,7'));
  state.cities=[];
  const mine=campaignView(state,0);
  for(const view of [state,mine]) {
    assert.ok(getUnitOptions(view,'pioneer').moves.includes('8,7'));
    assert.deepEqual(getMovePath(view,'pioneer','9,7'),['7,7','8,7','9,7']);
    assert.equal(getSettlementAssessment(view,'pioneer','8,7').canFoundThisTurn,true);
  }
  const paired=move(state,'pioneer','8,7');
  assert.equal(paired.units[1].moves,state.units[1].moves);
  assert.equal(migrateGame(JSON.parse(JSON.stringify(paired))).units.length,2);
  const founded=applyAction(paired,0,{type:'found',unit:'pioneer'});
  assert.deepEqual(founded.units.map(u=>u.id),['guard']);
  assert.equal(founded.cities[0].tile,'8,7');
  for(const [type,seat] of [['signals',0],['melee',1],['builder',1]]) {
    const hostileOrFull=campaign(unit('pioneer','settler',0,'7,7'),unit('occupant',type,seat,'8,7'));
    assert.equal(getUnitOptions(hostileOrFull,'pioneer').moves.includes('8,7'),false);
    assert.throws(()=>move(hostileOrFull,'pioneer','8,7'),/open slot/);
  }
});

test('an allied warship can join a fishing crew on water without commanding it or admitting a third hull',()=>{
  const start='0,12',target='1,12';
  const state=campaign(unit('ship','cutter',0,start),unit('boat','workboat',1,target),unit('reserve','frigate',0,'0,11'));
  state.teams=[0,0,1];
  assert.ok(getUnitOptions(campaignView(state,0),'ship').moves.includes(target));
  assert.ok(!getUnitOptions(state,'ship').moves.includes('4,7'));
  const stacked=move(state,'ship',target);
  assert.deepEqual(stacked.units.filter(u=>u.tile===target).map(u=>u.id),['ship','boat']);
  assert.equal(stacked.units[1].moves,state.units[1].moves);
  assert.throws(()=>move(stacked,'boat','0,12'));
  assert.throws(()=>move(stacked,'reserve',target),/open slot/);
  state.teams=[0,1,2];
  assert.throws(()=>move(state,'ship',target),/open slot/);
});

test('a builder works beneath an escort and upgrading the soldier changes neither its companion nor the destination',()=>{
  const state=campaign(unit('worker','builder',0,'10,7'),unit('guard','melee',0,'10,7'));
  state.players[0].technologies=['tactics','ballistics'];state.players[0].capital=100;
  assert.deepEqual(getUnitOptions(state,'worker').improvements,['farm']);
  const improved=applyAction(state,0,{type:'improve',item:'farm',unit:'worker'});
  assert.equal(improved.board['10,7'].improvement,'farm');
  assert.equal(getUpgradePlans(improved,'guard',0).find(plan=>plan.to==='riflemen').enabled,true);
  const upgraded=applyAction(improved,0,{type:'upgrade',unit:'guard',item:'riflemen'});
  assert.deepEqual(upgraded.units.map(u=>[u.type,u.tile]),[['builder','10,7'],['riflemen','10,7']]);
  const departing=move(state,'guard','9,7');
  assert.equal(departing.units.find(u=>u.id==='worker').tile,'10,7');
});

test('field combat strikes the armed escort first and melee advances only after the last hostile unit leaves',()=>{
  const tile='8,7',start='7,7';
  const actors=[unit('attacker','melee',0,start),unit('civilian','settler',1,tile),unit('escort','scout',1,tile)];
  for (const oppositeOrder of [false,true]) {
    const state=campaign(...structuredClone(oppositeOrder?[actors[0],actors[2],actors[1]]:actors));
    state.units.find(u=>u.id==='escort').hp=1;
    for(const view of [state,campaignView(state,0)]) {
      const quote=combatPreview(view,'attacker',tile);
      assert.equal(quote.defenderId,'escort');assert.equal(quote.defeated,true);assert.equal(quote.advances,false);
    }
    const fought=attack(state,'attacker',tile);
    assert.equal(fought.units.find(u=>u.id==='attacker').tile,start);
    assert.equal(fought.units.find(u=>u.id==='civilian').hp,60);
    assert.deepEqual(fought.units.filter(u=>u.tile===tile).map(u=>u.id),['civilian']);
    fought.units.find(u=>u.id==='attacker').moves=2;fought.units.find(u=>u.id==='civilian').hp=1;
    assert.equal(combatPreview(fought,'attacker',tile).advances,true);
    assert.deepEqual(attack(fought,'attacker',tile).units.filter(u=>u.tile===tile).map(u=>u.id),['attacker']);
  }
});

test('city hits wound both slots until 0 HP, then both must be cleared before entry',()=>{
  const state=campaign(unit('attacker','melee',0,'7,7'),unit('civilian','signals',1,'8,7'),unit('escort','ranged',1,'8,7'));
  const city=state.cities[1];city.tile='8,7';
  const hit=combatPreview(state,'attacker',city.tile);
  assert.equal(hit.defenderId,city.id);
  const damaged=attack(state,'attacker',city.tile);
  for (const u of damaged.units.filter(u=>u.seat===1)) assert.equal(u.hp,u.maxHp-Math.round(hit.damage/4));
  city.hp=0;state.units.find(u=>u.id==='escort').hp=10;
  const cleared=attack(state,'attacker',city.tile);
  assert.deepEqual(cleared.units.filter(u=>u.tile===city.tile).map(u=>u.id),['civilian']);
  assert.equal(cleared.players[0].pendingCapture,undefined);
  cleared.units.find(u=>u.id==='attacker').moves=2;
  cleared.units.find(u=>u.id==='civilian').hp=1;
  assert.ok(!getUnitOptions(cleared,'attacker').moves.includes(city.tile));
  assert.equal(combatPreview(cleared,'attacker',city.tile).defenderId,'civilian');
  const fallen=attack(cleared,'attacker',city.tile);
  assert.deepEqual(fallen.units.filter(u=>u.tile===city.tile).map(u=>u.id),['attacker']);
  assert.equal(fallen.cities.find(c=>c.id===city.id).occupiedBy,0);
  const battery=state.cities[0];battery.tile='7,7';battery.buildings.push('modernWalls');
  city.tile='4,7';
  assert.deepEqual(getBatteryTargets(state,0,battery.id).map(t=>t.id),['escort']);
});
