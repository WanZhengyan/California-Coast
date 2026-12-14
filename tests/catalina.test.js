import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,campaignView,createGame,getMap,getPortSite,getProductionOptions,getRouteDetail,hexDistance,migrateGame} from '../docs/rules.js';
import {openingEdgeDepths} from '../docs/opening.js';
import {waterDistances} from '../docs/water-navigation.js';
import {newGazetteer,gazetteerAction,gazetteerContent} from '../docs/gazetteer.js';

function islandIndex(map) {
  const islands=new Map();
  for(const [landing] of map.starts){
    assert.ok(!islands.has(landing),'four physically separate islands');
    const land=new Set([landing]);
    for(const tile of land){
      islands.set(tile,landing);
      for(const near of map.neighbors(tile))if(map.byId[near].terrain!=='ocean')land.add(near);
    }
  }
  return islands;
}

test('Catalina capitals have an opening harbor, fair edge clearance and distinct inhabited shores',()=>{
  for(const size of ['large','grand','epic'])for(const seats of [2,4,8]){
    const players=Array.from({length:seats},(_,i)=>({name:'Player '+i,bot:true,difficulty:seats===8?'hard':'easy'}));
    const state=createGame(players,'catalina',{mapSize:size,seed:17,waterways:true});
    const map=getMap(state),islands=islandIndex(map),depth=openingEdgeDepths(map);
    const homes=state.cities.filter(city=>city.originalSeat!=null);
    const ports=homes.map(city=>getPortSite(state,city.id));
    assert.equal(homes.length,seats);
    assert.equal(state.cities.length,seats===8?40:seats);
    assert.equal(new Set(homes.map(city=>islands.get(city.tile))).size,Math.min(4,seats));
    assert.ok(homes.every(city=>depth.get(city.tile)>=5));
    assert.ok(ports.every(id=>map.byId[id]?.terrain==='ocean' && !map.byId[id].waterway));
    const sea=waterDistances(ports[0],map.byId,map.neighbors);
    assert.ok(ports.every(id=>sea.has(id)));
    assert.ok(map.tiles.every(t=>sea.has(t.id)===(t.terrain==='ocean' || Boolean(t.shoreEdges))));
    // Forty cities with four-hex spacing need the larger island footprint.
    assert.equal(state.mapSize,size);
    assert.equal(map.mapSize,size==='large' && seats===8 ? 'grand' : size);
    for(const town of state.cities)assert.ok(state.cities.every(c=>c===town || hexDistance(c.tile,town.tile)>=4));
    assert.equal(getMap(migrateGame(JSON.parse(JSON.stringify(state)))),map);
    assert.equal(getMap(campaignView(state,0)),map);
  }
});

test('a cutter sails a real sea route, reveals the opposite ferry landing and enables an island crossing',()=>{
  let state=createGame(['East','West'],'catalina',{mapSize:'large',seed:19,waterways:true});
  const map=getMap(state),link=map.crossings.find(c=>c.name==='San Nicolas passage');
  const soldier=state.units[0],away=state.units[1];
  state.barbarians={camps:[],parties:[]};
  assert.ok(hexDistance(link.a,link.b)>2);
  soldier.type='melee';soldier.tile=link.a;soldier.moves=2;
  away.tile=map.starts[0][0];
  assert.equal(getRouteDetail(campaignView(state,0),soldier.id,link.b),null);

  const waters=map.tiles.filter(t=>t.terrain==='ocean');
  const landing=waters.find(t=>map.neighbors(link.b).includes(t.id));
  const nearLanding=waterDistances(landing.id,map.byId,map.neighbors);
  const departure=waters.find(t=>nearLanding.get(t.id)===2 && hexDistance(t.id,link.b)>2);
  assert.ok(departure);
  const cutter={id:'island-cutter',seat:0,type:'cutter',tile:departure.id,hp:85,maxHp:85,moves:3,maxMoves:3};
  state.units.push(cutter);
  assert.ok(!campaignView(state,0).intel.visible.includes(link.b));
  state=applyAction(state,0,{type:'move',unit:cutter.id,tile:landing.id});
  const view=campaignView(state,0);
  assert.ok(view.intel.visible.includes(link.b));
  assert.deepEqual(getRouteDetail(view,soldier.id,link.b),{path:[link.a,link.b],cost:2,crossings:[link.name]});
  const arrived=applyAction(state,0,{type:'move',unit:soldier.id,tile:link.b});
  assert.equal(arrived.units.find(u=>u.id===soldier.id).tile,link.b);
});

test('the island guide identifies its actual landscape stops in both languages',()=>{
  const view=newGazetteer('catalina');
  assert.match(gazetteerContent(view,'en').body,/Mount Orizaba/);
  gazetteerAction(view,'section-trips');
  assert.match(gazetteerContent(view,'zh-CN').body,/信号峰/);
  const state=createGame(['One','Two'],'catalina',{seed:71,mapSize:'large'});
  const known=new Set(Object.values(state.board).map(c=>c.naturalWonder).filter(Boolean));
  assert.deepEqual(known,new Set(['mountOrizaba','islandSignalPeak','littleHarbor']));
  const settled=applyAction(state,0,{type:'found',unit:state.units[0].id}),city=settled.cities[0];
  assert.ok(getProductionOptions(settled,city.id).some(offer=>offer.item==='harbor' && offer.enabled));
});
