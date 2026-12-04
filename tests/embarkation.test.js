import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,campaignView,createGame,getMap,getRouteDetail,getSettlementAssessment,getUnitOptions,migrateGame,UNIT_TYPES} from '../docs/rules.js';
import {EMBARKED_MOVES,canEmbarkUnit,isEmbarkedUnit,isEmbarkationWater} from '../docs/embarkation.js';

const beach='10,4',firstSea='10,3',distantSea='13,3',secondIsland='15,7';
function expedition(type='scout',researched=true) {
  const state=createGame(['Survey party','Other faction'],'channel-islands',{mapSize:'large',seed:32,waterways:true});
  const def=UNIT_TYPES[type],unit=state.units[0];
  Object.assign(unit,{type,tile:beach,moves:def.moves,maxMoves:def.moves,hp:def.maxHp,maxHp:def.maxHp});
  state.units[1].tile=getMap(state).starts[7][0];
  state.barbarians={camps:[],parties:[]};
  state.players[0].technologies=researched ? ['navigation','celestialNavigation'] : ['navigation'];
  return state;
}
function actions(state,unit,tile) {
  return applyAction(state,unit.seat,{type:'move',unit:unit.id,tile});
}
function nextTurn(state) {
  return applyAction(applyAction(state,0,{type:'end'}),1,{type:'end'});
}

test('Celestial Navigation lets existing land units and civilians launch from an ordinary beach',()=>{
  for(const type of ['melee','scout','settler','builder']){
    const state=expedition(type,false),unit=state.units[0],map=getMap(state);
    assert.equal(state.cities.length,0);
    assert.equal(canEmbarkUnit(state,unit),false);
    assert.equal(getRouteDetail(state,unit.id,firstSea),null);
    assert.throws(()=>actions(state,unit,firstSea),/reachable/);
    state.players[1].technologies=['celestialNavigation'];
    assert.equal(canEmbarkUnit(state,unit),false);
    state.players[0].technologies.push('celestialNavigation');
    const view=campaignView(state,0);
    assert.equal(canEmbarkUnit(view,unit),true);
    const route=getRouteDetail(view,unit.id,firstSea);
    assert.deepEqual(route,{path:[beach,firstSea],cost:unit.moves,crossings:[]});
    assert.ok(getUnitOptions(view,unit.id).moves.includes(firstSea));
    // A formation may march along the shore before embarking on its last step.
    const coastMarch=getRouteDetail(state,unit.id,'11,3');
    assert.equal(coastMarch.cost,unit.moves);
    assert.ok(coastMarch.path.slice(0,-1).every(site=>!isEmbarkationWater(map.byId[site])));
    assert.equal(getRouteDetail(state,unit.id,distantSea),null);
    const embarked=actions(state,unit,firstSea),transport=embarked.units[0];
    assert.ok(isEmbarkedUnit(transport,map));
    assert.equal(transport.maxMoves,EMBARKED_MOVES);
    assert.equal(transport.moves,0);
    assert.deepEqual(embarked.log.at(-1).path,[beach,firstSea]);
    assert.ok(!getUnitOptions(embarked,unit.id).moves.length);
  }
});

test('a settler crosses open ocean in multiple turns and can found on Santa Rosa after landing',()=>{
  let state=expedition('settler');
  const id=state.units[0].id,map=getMap(state);
  assert.equal(map.byId[beach].island,'san-miguel');
  assert.equal(map.byId[secondIsland].island,'santa-rosa');
  state=actions(state,state.units[0],firstSea);
  state=migrateGame(JSON.parse(JSON.stringify(state)));
  assert.ok(isEmbarkedUnit(campaignView(state,0).units.find(u=>u.id===id),map));
  for(const [from,to] of [[firstSea,'12,3'],['12,3','14,4'],['14,4','15,6']]){
    state=nextTurn(state);
    const unit=state.units[0];
    assert.equal(unit.tile,from);
    assert.equal(unit.moves,2);
    const view=campaignView(state,0),route=getRouteDetail(view,id,to);
    assert.equal(route.path.length,3);
    assert.equal(route.cost,2);
    assert.ok(route.path.every(tile=>isEmbarkationWater(map.byId[tile])));
    assert.equal(getSettlementAssessment(view,id,from).canFoundThisTurn,false);
    state=actions(state,unit,to);
    assert.equal(state.units[0].moves,0);
  }
  state=nextTurn(state);
  const quote=getSettlementAssessment(campaignView(state,0),id,secondIsland);
  assert.equal(quote.moveCost,2);
  assert.equal(quote.canFoundThisTurn,false);
  assert.equal(quote.canFoundNextTurn,true);
  state=actions(state,state.units[0],secondIsland);
  assert.ok(!isEmbarkedUnit(state.units[0],map));
  assert.equal(state.units[0].moves,0);
  state=applyAction(nextTurn(state),0,{type:'found',unit:id});
  assert.equal(state.cities[0].tile,secondIsland);
});

test('changing shore uses remaining movement and restores a fast scout’s land allowance on arrival',()=>{
  let state=expedition('scout');
  const unit=state.units[0];
  unit.moves=1;
  assert.equal(getRouteDetail(state,unit.id,firstSea).cost,1);
  state=nextTurn(actions(state,unit,firstSea));
  assert.equal(state.units[0].moves,2);
  assert.equal(getRouteDetail(state,unit.id,distantSea),null);
  state=actions(state,state.units[0],'11,3');
  assert.equal(state.units[0].moves,1);
  const map=getMap(state),shore=map.neighbors('11,3').find(id=>map.byId[id].island==='san-miguel');
  assert.equal(getRouteDetail(state,unit.id,shore).cost,1);
  state=actions(state,state.units[0],shore);
  assert.equal(state.units[0].moves,0);
  assert.equal(state.units[0].maxMoves,3);
  assert.equal(nextTurn(state).units[0].moves,3);
});

test('transport respects stacking and private charts while true ships keep naval movement',()=>{
  const state=expedition('melee'),unit=state.units[0],map=getMap(state);
  const resident={id:'resident',seat:0,type:'cutter',tile:firstSea,hp:85,maxHp:85,moves:3,maxMoves:3};
  state.units.push(resident);
  assert.equal(canEmbarkUnit(state,resident),false);
  assert.equal(isEmbarkedUnit(resident,map),false);
  assert.equal(getRouteDetail(state,unit.id,firstSea),null);
  assert.equal(getRouteDetail(state,resident.id,beach),null);
  assert.ok(getUnitOptions(state,resident.id).moves.includes('12,3'));
  resident.type='workboat';
  assert.ok(map.byId[beach].shoreEdges);
  const docked=actions(state,resident,beach);
  assert.deepEqual(docked.units.filter(u=>u.tile===beach).map(u=>u.type),['melee','workboat']);
  assert.ok(getRouteDetail(state,unit.id,firstSea));
  resident.seat=1;
  assert.equal(getRouteDetail(state,unit.id,firstSea),null);
  state.units.pop();
  const hidden=campaignView(state,0);
  hidden.intel.visible=hidden.intel.visible.filter(id=>id!==firstSea);
  assert.equal(getRouteDetail(hidden,unit.id,firstSea),null);
});

test('ground units march along a navigable river before embarkation, but cannot walk into open lake water',()=>{
  const state=createGame(['One','Two'],'la',{mapSize:'large',seed:31,waterways:true}),map=getMap(state);
  const unit=state.units[0];
  for(const kind of ['river','lake']){
    const water=map.tiles.find(t=>t.waterway===kind && map.neighbors(t.id).some(id=>['plains','coast','hills','forest','urban'].includes(map.byId[id].terrain)));
    const bank=map.neighbors(water.id).find(id=>!['ocean','mountains'].includes(map.byId[id].terrain));
    unit.tile=bank;
    assert.equal(isEmbarkationWater(water),false);
    if(kind==='river'){
      assert.equal(getRouteDetail(state,unit.id,water.id)?.cost,1);
      const moved=actions(state,unit,water.id);
      assert.equal(moved.units[0].tile,water.id);
      assert.equal(isEmbarkedUnit(moved.units[0],map),false);
    }else{
      state.players[0].technologies=['celestialNavigation'];
      assert.equal(getRouteDetail(state,unit.id,water.id),null);
      assert.throws(()=>actions(state,unit,water.id),/reachable/);
    }
  }
});
