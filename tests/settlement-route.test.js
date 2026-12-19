import test from 'node:test';
import {revisionOf} from '../docs/works.js';
import assert from 'node:assert/strict';
import {applyAction,campaignView,createGame,getMap,getProductionOptions,getRouteDetail,getSettlementRoute,UNIT_TYPES} from '../docs/rules.js';

// An east-west street with one possible expansion, four hexes west.
const street=['21,14','20,14','19,14','18,14','17,14'];
function cityState(){
  const opening=createGame(['A','B'],'la',{seed:71,waterways:false});
  opening.barbarians={camps:[],parties:[]};
  const state=applyAction(opening,0,{type:'found',unit:opening.units[0].id});
  state.cities[0].population=6;
  state.players[0].capital=300;
  state.exploration[0]=Object.fromEntries(street.map(id=>[id,null]));
  return state;
}
const cityPlan=view=>getSettlementRoute(view,0,{cityId:view.cities[0].id});
const nextTurn=state=>applyAction(applyAction(state,0,{type:'end'}),1,{type:'end'});

test('production preview predicts deployment, the last spent move and the real founding order',()=>{
  let state=cityState();
  const before=JSON.stringify(state);
  const route=cityPlan(state);
  assert.deepEqual(route,{tile:street[4],path:street,turns:2,firstStop:street[2],penaltyPercentAfterFound:0});
  assert.deepEqual(cityPlan(campaignView(state,0)),route);
  assert.equal(JSON.stringify(state),before);
  const city=state.cities[0];
  const {gold}=getProductionOptions(state,city.id).find(o=>o.item==='settler');
  state=applyAction(state,0,{type:'buyProduction',city:city.id,item:'settler',expected:revisionOf(city),gold});
  const unitId=state.units.find(u=>u.seat===0).id;
  const preview=()=>getSettlementRoute(campaignView(state,0),0,{unitId});
  assert.equal(preview().firstStop,null);
  assert.equal(preview().turns,3,'purchased settlers begin with no movement');
  state=nextTurn(state);
  const start=state.round;
  for(const tile of [street[2],street[4]]){
    const quote=preview();
    assert.equal(quote.firstStop,tile);
    assert.equal(quote.turns,start+route.turns-state.round);
    const move=getRouteDetail(state,unitId,tile);
    assert.ok(move);
    state=applyAction(state,0,{type:'move',unit:unitId,tile});
    if(tile===street[4])assert.equal(preview().turns,1);
    state=nextTurn(state);
  }
  assert.equal(preview().turns,0);
  state=applyAction(state,0,{type:'found',unit:unitId});
  assert.equal(state.cities.at(-1).tile,route.tile);
  assert.equal(state.round-start,route.turns);
});

test('the chart never infers hidden occupancy, and respects remembered rival cities and broken exploration',()=>{
  const state=cityState(),route=cityPlan(state);
  state.units[0].tile=street.at(-1);
  assert.equal(state.units[0].seat,1);
  assert.deepEqual(cityPlan(state),route,'unseen enemy formations have no influence');
  const view=campaignView(state,0);
  assert.equal(cityPlan({...view,intel:{...view.intel,seat:1}}),null,'a player cannot borrow another seat’s chart');
  view.intel.explored=view.intel.explored.filter(id=>id!==street[3]);
  assert.equal(cityPlan(view),null,'no uncharted shortcut');
  view.intel.explored.push(street[3]);
  assert.deepEqual(cityPlan(view),route);
  view.intel.diplomacy.push({seat:1,relation:'rival',knownCities:[{tile:street[3],visible:false}]});
  assert.equal(cityPlan(view),null,'do not march through a remembered rival city');
  view.intel.diplomacy.pop();
  view.intel.explored.push('16,14');
  view.intel.diplomacy.push({seat:1,relation:'rival',knownCities:[{tile:'16,14',visible:false}]});
  assert.equal(cityPlan(view),null,'allow four hexes from previously observed cities');
  assert.equal(getSettlementRoute(view,1,{cityId:view.cities[0].id}),null);
  assert.equal(getSettlementRoute(view,0,{unitId:state.units[0].id}),null);
});

test('selection respects civilian stacks, protected sites, deployment and soft city limits',()=>{
  const view=campaignView(cityState(),0);
  const resident={id:'resident',type:'builder',tile:street[0],seat:0};
  view.units.push(resident);
  assert.deepEqual(cityPlan(view).path,street.slice(1),'deploy on an open adjacent tile');
  resident.tile=street[1];
  assert.ok(!cityPlan(view).path.includes(street[1]),'detour around our other civilian');
  resident.type='melee';
  assert.deepEqual(cityPlan(view).path,street,'an escort can share a tile');
  resident.seat=1;
  assert.ok(!cityPlan(view).path.includes(street[1]),'detour around a hostile combat unit');
  view.units.pop();
  view.board[street[4]].naturalWonder='laBrea';
  assert.equal(cityPlan(view),null);
  delete view.board[street[4]].naturalWonder;
  view.cities[0].queue={site:street[4],item:'workshop'};
  assert.equal(cityPlan(view),null);
  view.cities[0].queue=null;
  for(const tile of ['8,13','10,16','14,8','21,4'])view.cities.push({id:tile,seat:0,tile});
  assert.equal(cityPlan(view).penaltyPercentAfterFound,10);
});

function corridor(region,path,settings={}){
  const state=createGame(['A','B'],region,{seed:32,waterways:false,...settings});
  const unit=state.units[0];
  unit.tile=path[0];
  state.units[1].tile=getMap(state).starts.at(-1)[0];
  state.barbarians={camps:[],parties:[]};
  const view=campaignView(state,0);
  view.intel.explored=path;
  view.intel.visible=path;
  for(const id of path.slice(0,-1))view.board[id].facility='workshop';
  return {view,unit,plan:()=>getSettlementRoute(view,0,{unitId:unit.id})};
}

test('waits when a hill costs more than the rest of this turn, and applies railway discounts',()=>{
  const path=['17,15','16,15','15,15','14,15'];
  const {view,unit,plan}=corridor('la',path);
  assert.equal(getMap(view).byId[path[1]].terrain,'hills');
  unit.moves=1;
  assert.equal(plan().firstStop,null);
  assert.equal(plan().turns,3);
  unit.moves=UNIT_TYPES.settler.moves;
  assert.equal(plan().firstStop,path[1]);
  assert.equal(plan().turns,2);
  for(const id of path.slice(0,-1))view.board[id].owner=0;
  view.players[0].technologies.push('railways');
  assert.equal(plan().firstStop,path[2]);
  assert.equal(plan().turns,1);
});

test('bridges and sea crossings obey actual movement and research gates',()=>{
  const bridge=corridor('sf',['13,10','24,8']);
  assert.equal(bridge.plan().turns,1);
  assert.equal(bridge.plan().firstStop,'24,8');
  assert.equal(getRouteDetail(bridge.view,bridge.unit.id,'24,8').cost,2);
  bridge.view.intel.visible=['13,10'];
  assert.equal(bridge.plan(),null);
  const path=['10,4','10,3','11,3','12,3','13,3','14,4','14,5','15,6','15,7'];
  const {view,plan}=corridor('channel-islands',path,{mapSize:'large',waterways:true});
  view.intel.visible=path.slice(0,3);
  assert.equal(plan(),null);
  view.players[0].technologies.push('celestialNavigation');
  assert.deepEqual(plan(),{path,tile:'15,7',firstStop:'10,3',turns:5,penaltyPercentAfterFound:0});
});
