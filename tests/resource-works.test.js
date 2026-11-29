import {test} from 'node:test';
import assert from 'node:assert/strict';
import {resourceAccounts,serviceCity} from '../docs/resources.js';
import {createGame, getMap, applyAction, getUnitOptions, getCityYield, getWorkingCity, UNIT_TYPES, neighbors} from '../docs/rules.js';
function fixture() {
  let s=createGame(['Harvester','Visitor'],'la',{seed:51});
  s.cities=[];s.units=[];s.turn=0;
  const city={id:'orchard-town',name:'Market town',seat:0,tile:'9,6',hp:100,maxHp:100,food:0,population:1,buildings:[],queue:null};
  const tile=neighbors(city.tile).find(id=>getMap(s).byId[id].terrain==='urban');
  const def=UNIT_TYPES.builder;
  const u={id:'builder',seat:0,type:'builder',tile,moves:def.moves,maxMoves:def.moves,hp:def.maxHp,maxHp:def.maxHp,charges:2};
  s.cities=[city];s.units=[u];
  s.board[city.tile]={owner:0,level:1};s.board[tile]={owner:0,level:0,resource:'citrus'};
  return {s,city,u,tile};
}
test('a builder must use the correct work on a deposit and the city gets its food',()=>{
  const {s,city,u,tile}=fixture();
  const before=getCityYield(s,city.id);
  assert.deepEqual(getUnitOptions(s,u.id).improvements,['orchard']);
  assert.throws(()=>applyAction(s,0,{type:'improve',unit:u.id,item:'mine'}));
  const next=applyAction(s,0,{type:'improve',unit:u.id,item:'orchard'});
  assert.equal(s.board[tile].improvement,undefined);
  assert.equal(next.units[0].charges,1);
  assert.equal(next.units[0].moves,0);
  assert.equal(getCityYield(next,city.id).food-before.food,3);
  assert.equal(getWorkingCity(next,tile).id,city.id);
  next.board[tile]={...next.board[tile],owner:1};
  // The worker is reassigned when the tile changes hands. Compare two cities
  // with identical remaining territory to isolate the orchard's contribution.
  const lost={...s,board:{...s.board,[tile]:{...s.board[tile],owner:1}}};
  assert.equal(getCityYield(next,city.id).food,getCityYield(lost,city.id).food);
});
test('distant, rival or reserved campus sites cannot be improved',()=>{
  const {s,u,tile,city}=fixture();
  s.board[tile].owner=1;
  assert.deepEqual(getUnitOptions(s,u.id).improvements,[]);
  s.board[tile].owner=0;
  city.queue={item:'campus',site:tile};
  assert.deepEqual(getUnitOptions(s,u.id).improvements,[]);
  city.queue=null;s.board[tile].wonder='ucla';
  assert.deepEqual(getUnitOptions(s,u.id).improvements,[]);
  delete s.board[tile].wonder;city.tile='16,12';
  assert.equal(getWorkingCity(s,tile),null);
  assert.deepEqual(getUnitOptions(s,u.id).improvements,[]);
});

test('two neighboring cities cannot work or route goods through one another’s parcels', () => {
  const west={id:'west',seat:0,tile:'0,0'},east={id:'east',seat:0,tile:'3,0'};
  const ids=['0,0','1,0','2,0','3,0'];
  const byId=Object.fromEntries(ids.map(id=>[id,{id,terrain:'plains'}]));
  const neighbors=id=>[ids[ids.indexOf(id)-1],ids[ids.indexOf(id)+1]].filter(Boolean);
  const board=Object.fromEntries(ids.map((id,i)=>[id,{owner:0,cityId:i===3?'east':'west'}]));
  Object.assign(board['2,0'],{resource:'grain',improvement:'farm'});
  const state={cities:[west,east],board,players:[{}]};
  assert.equal(serviceCity(state,'2,0',byId,neighbors),west);
  assert.equal(resourceAccounts(state,0,byId,neighbors).grain.income,1);
  board['1,0'].cityId='east';
  assert.equal(serviceCity(state,'2,0',byId,neighbors),null);
  assert.equal(resourceAccounts(state,0,byId,neighbors).grain.income,0);
  board['2,0'].cityId='east';
  assert.equal(serviceCity(state,'2,0',byId,neighbors),east);
});
