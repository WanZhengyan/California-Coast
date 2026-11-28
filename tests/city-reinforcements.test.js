import assert from 'node:assert/strict';
import test from 'node:test';
import {createClassicGame} from './classic-game.js';
import {applyAction,campaignView,getMap,getPortSite,getProductionOptions,getUnitOptions,UNIT_TYPES} from '../docs/rules.js';
import {revisionOf} from '../docs/works.js';
import {waterKind} from '../docs/water-navigation.js';

function piece(id,seat,type,tile) {
  const def=UNIT_TYPES[type];
  return {id,seat,type,tile,hp:def.maxHp,maxHp:def.maxHp,moves:def.moves,maxMoves:def.moves};
}
function opening(seat=0) {
  let state=createClassicGame(['Inland','Coast']);
  if(seat)state=applyAction(state,0,{type:'end'});
  state.players[seat].capital=500;
  state.units=[];
  return state;
}
const offer=(s,c,item)=>getProductionOptions(s,c.id,{replace:true}).find(option=>option.item===item);
const buy=(s,c,item)=>applyAction(s,c.seat,{type:'buyProduction',city:c.id,item,
  expected:revisionOf(c),gold:offer(s,c,item).gold});
const tick=(state,seat)=>applyAction(applyAction(state,seat,{type:'end'}),1-seat,{type:'end'});

test('a garrison blocks a fresh or unfinished combat purchase, but can share the city with a purchased civilian',()=>{
  let state=opening(), city=state.cities[0];
  state.units.push(piece('guard',0,'melee',city.tile));
  for(const view of [state,campaignView(state,0)]) {
    const scout=offer(view,city,'scout');
    assert.equal(scout.enabled,true);
    assert.equal(scout.buyEnabled,false);
    assert.match(scout.buyReason,/garrison/);
  }
  assert.throws(()=>buy(state,city,'scout'),/garrison/);
  const civilian=buy(state,city,'builder');
  assert.deepEqual(civilian.units.filter(u=>u.tile===city.tile).map(u=>u.type).sort(),['builder','melee']);

  state=applyAction(state,0,{type:'produce',city:city.id,item:'scout'});
  city=state.cities[0];city.queue.progress=2;
  const quoted=offer(state,city,'scout');
  assert.equal(quoted.gold,(quoted.required-2)*3);
  assert.equal(quoted.buyEnabled,false);
  assert.throws(()=>buy(state,city,'scout'),/garrison/);
  assert.equal(state.players[0].capital,500);
  assert.equal(city.queue.progress,2);
  const destination=getUnitOptions(state,'guard').moves[0];
  state=applyAction(state,0,{type:'move',unit:'guard',tile:destination});
  city=state.cities[0];
  const bought=buy(state,city,'scout');
  assert.equal(bought.units.find(u=>u.type==='scout').tile,city.tile);
  assert.equal(bought.players[0].capital,500-quoted.gold);
});

test('a completed reinforcement waits through full harvests and deploys once beside a civilian when a combat slot opens',()=>{
  let state=opening();
  const city=state.cities[0], map=getMap(state);
  state=applyAction(state,0,{type:'produce',city:city.id,item:'ranged'});
  state.cities[0].queue.progress=state.cities[0].queue.required;
  const tiles=[city.tile,...map.neighbors(city.tile)];
  state.units=tiles.map(tile=>piece('guard-'+tile,0,'melee',tile));
  const adjacent=tiles.slice(1).find(tile=>['urban','coast','plains','hills','forest'].includes(map.byId[tile].terrain) && state.board[tile].owner!==1);
  state.units.push(piece('workers',0,'builder',adjacent));
  const waiting=JSON.parse(JSON.stringify(tick(tick(state,0),0)));
  assert.deepEqual(waiting.cities[0].queue,state.cities[0].queue);
  assert.equal(waiting.units.filter(u=>u.type==='ranged').length,0);
  waiting.units=waiting.units.filter(u=>u.id!=='guard-'+adjacent);
  const ready=tick(waiting,0);
  assert.equal(ready.cities[0].queue,null);
  assert.deepEqual(ready.units.filter(u=>u.tile===adjacent).map(u=>u.type).sort(),['builder','ranged']);
  assert.equal(tick(ready,0).units.filter(u=>u.type==='ranged').length,1);
});

test('warships buy at the berth and train into adjacent water; a workboat may share the berth with a warship',()=>{
  let state=opening(1);
  const city=state.cities[1], map=getMap(state);
  city.portTile=getPortSite(state,city.id);
  city.buildings.push('harbor','shipyard');
  assert.ok(waterKind(map.byId[city.portTile]));
  state.players[1].technologies.push('steam','industry');
  state.units.push(piece('marines',1,'melee',city.tile));
  assert.match(offer(state,city,'cutter').buyReason,/garrison/);
  assert.throws(()=>buy(state,city,'cutter'),/garrison/);
  state.units.push(piece('escort',1,'cutter',city.portTile));
  const fishing=buy(state,city,'workboat');
  assert.equal(fishing.units.find(u=>u.type==='workboat').tile,city.portTile);
  // A refit improves the existing hull in place and leaves its civilian companion on station.
  const refit=applyAction(fishing,1,{type:'upgrade',unit:'escort',item:'frigate'});
  assert.equal(refit.units.filter(u=>u.tile===city.portTile).length,2);
  assert.equal(refit.units.find(u=>u.id==='escort').type,'frigate');

  state.units=state.units.filter(u=>u.id!=='marines');
  for(const view of [state,campaignView(state,1)]) {
    assert.equal(offer(view,city,'cutter').enabled,true);
    assert.match(offer(view,city,'cutter').buyReason,/harbor/);
  }
  assert.throws(()=>buy(state,city,'cutter'),/harbor/);
  assert.equal(buy(state,city,'melee').units.find(u=>u.type==='melee').tile,city.tile);
  const workingHarbor={...state,units:[piece('fisher',1,'workboat',city.portTile)]};
  const purchase=buy(workingHarbor,city,'cutter');
  assert.deepEqual(purchase.units.filter(u=>u.tile===city.portTile).map(u=>u.type).sort(),['cutter','workboat']);
  state=applyAction(state,1,{type:'produce',city:city.id,item:'cutter'});
  state.cities[1].queue.progress=state.cities[1].queue.required;
  const launched=tick(state,1);
  const ship=launched.units.find(u=>u.seat===1 && u.type==='cutter' && u.id!=='escort');
  assert.ok(ship && map.neighbors(city.portTile).includes(ship.tile) && waterKind(map.byId[ship.tile]));
  assert.equal(launched.cities[1].queue,null);
});
