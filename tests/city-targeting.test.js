import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,campaignView,combatPreview,getCityAttackBlocker,getMap,getUnitOptions,hexDistance,UNIT_TYPES} from '../docs/rules.js';
import {previewMove,sameMove} from '../docs/move-review.js';
import {createClassicGame} from './classic-game.js';

function piece(id,type,seat,tile){
  const {maxHp,moves}=UNIT_TYPES[type];
  return {id,type,seat,tile,hp:maxHp,maxHp,moves,maxMoves:moves};
}
function encounter(region='la'){
  const state=createClassicGame(['Attacker','West','East'],region);
  state.victoryMode='standard';
  const map=getMap(state),city=state.cities[1];
  const approach=t=>map.neighbors(t).find(id=>!['mountains','ocean'].includes(map.byId[id].terrain));
  city.hp=60;city.buildings=[];
  state.units=[piece('field','melee',0,approach(city.tile))];
  return {state,city,map,approach};
}
function check(state,city,reason=''){
  for(const view of [state,campaignView(state,0)]){
    assert.equal(getCityAttackBlocker(view,'field',city.id),reason);
    assert.equal(getUnitOptions(view,'field').attacks.includes(city.tile),!reason);
    assert.equal(Boolean(combatPreview(view,'field',city.tile)),!reason);
  }
}

test('city targeting gives the same actionable verdict as the unit options and the private siege forecast',()=>{
  const {state,city,map}=encounter();
  // Stage a real coastal target so ships can approach from an adjacent water tile.
  const coast=map.tiles.find(tile=>tile.terrain==='coast' &&
    map.neighbors(tile.id).some(id=>map.byId[id].terrain==='ocean'));
  city.tile=coast.id;
  for(const [type,def] of Object.entries(UNIT_TYPES)){
    const staging=map.neighbors(city.tile).find(id=>def.domain==='sea'?map.byId[id].terrain==='ocean':
      !['mountains','ocean'].includes(map.byId[id].terrain));
    state.units=[piece('field',type,0,staging)];
    const role=!def.range?'This unit has no attack.':type==='scout'?'Scouts can fight in the field but cannot attack cities.':'';
    city.hp=60;check(state,city,role);
    city.hp=1;check(state,city,role);
    city.hp=0;
    check(state,city,def.range?'Move a combat unit into the undefended city to occupy it.':'This unit has no attack.');
    for(const view of [state,campaignView(state,0)]){
      const options=getUnitOptions(view,'field');
      assert.equal(options.moves.includes(city.tile),Boolean(def.strength),type);
      if(def.strength){
        const draft=previewMove(view,view.units.find(u=>u.id==='field'),city.tile);
        assert.equal(draft.capture,city.id,type);
        assert.equal(draft.left,0,type);
        assert.equal(sameMove(draft,{...draft,capture:undefined}),false);
      }
    }
    state.units.push(piece('defender','ranged',1,city.tile));
    check(state,city,def.range?'':'This unit has no attack.');
    assert.equal(previewMove(state,state.units[0],city.tile),null);
    state.units[0].moves=0;check(state,city,'This unit has spent its movement for the turn.');
  }
});

test('a bridge assault uses the second movement point, and an allied city stays off the attack list',()=>{
  const {state,city,map}=encounter('sf');
  const crossing=map.crossings.find(c=>c.name==='Golden Gate Bridge');
  assert.ok(crossing);
  city.tile=crossing.b;
  const unit=state.units[0];unit.tile=crossing.a;
  // A friendly observer sees the far bank independently of the attacking unit.
  state.units.push(piece('observer','scout',0,map.neighbors(city.tile)[0]));
  unit.moves=1;check(state,city,'This bridge attack needs 2 movement points.');
  unit.moves=2;check(state,city);
  const after=applyAction(state,0,{type:'attack',unit:unit.id,tile:city.tile});
  assert.ok(after.cities.find(c=>c.id===city.id).hp<city.hp);
  state.teams=[0,0,2];check(state,city,'This city belongs to your team.');
});

test('visible distant and occupied cities give distinct reasons; spent turns expose no attack',()=>{
  const {state,city,map,approach}=encounter();
  const twoAway=map.tiles.find(t=>hexDistance(t.id,city.tile)===2 && !['mountains','ocean'].includes(t.terrain)).id;
  state.units[0].tile=twoAway;
  check(state,city,'The city is outside this unit’s attack range.');
  state.units[0].tile=approach(city.tile);
  city.occupiedBy=2;check(state,city,'This city is awaiting an occupation decision.');
  delete city.occupiedBy;
  state.turn=1;check(state,city,'Wait for your turn.');
  state.phase='finished';check(state,city,'The campaign has ended.');
});

test('a city outside sight gives the same answer as an unknown ID; it reveals no garrison or occupation data',()=>{
  const {state,city,map}=encounter();
  state.enforceSight=true;state.units[0].tile=state.cities[0].tile;
  // A mountain-free city site on the opposite edge, beyond all allied vision.
  let view=campaignView(state,0);
  city.tile=map.tiles.find(t=>!['mountains','ocean'].includes(t.terrain) && !view.intel.visible.includes(t.id)).id;
  city.hp=1;city.occupiedBy=2;
  view=campaignView(state,0);
  assert.ok(!view.cities.some(c=>c.id===city.id));
  for(const sample of [state,view]){
    assert.equal(getCityAttackBlocker(sample,'field',city.id),'Bring the city into sight with a friendly unit or city.');
    assert.equal(getCityAttackBlocker(sample,'field','unknown'),getCityAttackBlocker(sample,'field',city.id));
  }
  const opponent=campaignView(state,1);
  assert.equal(getCityAttackBlocker(opponent,'field',city.id),'Choose one of your units.');
});

test('a second formation cannot aim or submit an attack until the first occupation decision is resolved',()=>{
  const {state,city,approach}=encounter();
  const second=state.cities[2],unit=state.units[0];
  city.hp=1;unit.id='occupier';
  state.units.push(piece('field','ranged',0,approach(second.tile)));
  const occupied=applyAction(state,0,{type:'attack',unit:'occupier',tile:city.tile});
  const order={type:'attack',unit:'field',tile:second.tile};
  assert.equal(occupied.players[0].pendingCapture.city,city.id);
  check(occupied,second,'Decide whether to keep or raze the occupied city first.');
  assert.throws(()=>applyAction(occupied,0,order),/keep or raze/);
  for(const item of ['keep','raze']){
    const released=applyAction(occupied,0,{type:'resolveCapture',city:city.id,item});
    check(released,second);
    assert.ok(applyAction(released,0,order).cities.find(c=>c.id===second.id).hp<second.hp);
  }
});
