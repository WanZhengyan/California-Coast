import test from 'node:test';
import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {CAMPAIGN_MAPS,CAMPAIGN_SIZES,setupMapId,validMapId} from '../docs/maps.js';
import {openingEdgeDepths} from '../docs/opening.js';
import {waterDistances} from '../docs/water-navigation.js';
import {applyAction,campaignView,createGame,getMap,getPortSite,getRouteDetail,hexDistance,migrateGame} from '../docs/rules.js';

const region='channel-islands';
const islands=['san-miguel','santa-rosa','santa-cruz','anacapa','santa-barbara','san-nicolas','santa-catalina','san-clemente'];

test('each island is a distinct landmass with a named center and working ferry landings at every scale',()=>{
  for(const size of ['standard',...CAMPAIGN_SIZES]){
    const map=getMap(region,size),land=new Set();
    const sea=map.tiles.filter(tile=>tile.terrain==='ocean');
    const waters=waterDistances(sea[0].id,map.byId,map.neighbors);
    assert.ok(map.tiles.every(t=>waters.has(t.id)===(t.terrain==='ocean' || Boolean(t.shoreEdges))));
    const linked=new Map(islands.map(island=>[island,new Set()]));
    for(const [island,anchor] of Object.entries(map.islandLabels)){
      const center=map.anchorId?.(anchor) ?? anchor;
      assert.equal(map.byId[center].island,island);
      assert.match(map.byId[center].name,/ Island$/);
      const component=new Set([center]);
      for(const id of component){
        assert.equal(map.byId[id].island,island);
        land.add(id);
        for(const neighbor of map.neighbors(id)){
          assert.equal(hexDistance(id,neighbor),1);
          if(map.byId[neighbor].terrain!=='ocean')component.add(neighbor);
        }
      }
    }
    assert.equal(land.size,map.tiles.length-sea.length);
    assert.deepEqual(new Set(map.starts.map(([tile])=>map.byId[tile].island)),new Set(islands));
    for(const {a,b} of map.crossings){
      const from=map.byId[a].island,to=map.byId[b].island;
      assert.notEqual(from,to);
      assert.ok(map.neighbors(a).some(id=>waters.has(id)) && map.neighbors(b).some(id=>waters.has(id)));
      linked.get(from).add(to);
      linked.get(to).add(from);
    }
    const served=new Set([islands[0]]);
    for(const island of served)for(const next of linked.get(island))served.add(next);
    assert.equal(served.size,islands.length);
  }
});

test('mixed human and hard computer openings reach all eight islands and ports without changing the selected size',()=>{
  for(const mapSize of CAMPAIGN_SIZES){
    const seats=Array.from({length:8},(_,seat)=>seat%2 ? {name:'Governor '+seat,bot:true,difficulty:'hard'} : 'Sailor '+seat);
    const state=createGame(seats,region,{seed:17,mapSize,waterways:true});
    const map=getMap(state),depths=openingEdgeDepths(map);
    const capitals=state.cities.filter(city=>city.originalSeat!=null);
    assert.equal(state.units.length,4);
    assert.equal(state.cities.length,20);
    const homes=[...capitals,...state.units].map(entity=>entity.tile);
    assert.deepEqual(new Set(homes.map(id=>map.byId[id].island)),new Set(islands));
    assert.ok(homes.every(id=>depths.get(id)>=5));
    assert.ok(homes.every(id=>map.neighbors(id).some(next=>map.byId[next].terrain==='ocean')));
    assert.ok(capitals.every(city=>map.byId[getPortSite(state,city.id)]?.terrain==='ocean'));
    assert.equal(map.mapSize,mapSize);
    assert.equal(getMap(migrateGame(JSON.parse(JSON.stringify(state)))),map);
    assert.equal(getMap(campaignView(state,0)),map);
  }
});

test('a cutter scouts the route from Santa Cruz to Santa Barbara for a ferry crossing',()=>{
  let state=createGame(['North','South'],region,{mapSize:'large',seed:27,waterways:true});
  const map=getMap(state),link=map.crossings.find(link=>map.byId[link.a].island==='santa-cruz' && map.byId[link.b].island==='santa-barbara');
  const soldier=state.units[0];
  soldier.type='melee';soldier.tile=link.a;soldier.moves=2;
  state.barbarians={camps:[],parties:[]};
  state.units[1].tile=map.starts[0][0];
  const landing=map.neighbors(link.b).find(id=>map.byId[id].terrain==='ocean');
  const approaches=waterDistances(landing,map.byId,map.neighbors,2);
  const start=[...approaches].find(([id,steps])=>steps===2 && hexDistance(id,link.b)>2)[0];
  state.units.push({id:'channel-cutter',seat:0,type:'cutter',tile:start,hp:85,maxHp:85,moves:3,maxMoves:3});
  assert.equal(getRouteDetail(campaignView(state,0),soldier.id,link.b),null);
  state=applyAction(state,0,{type:'move',unit:'channel-cutter',tile:landing});
  const route=getRouteDetail(campaignView(state,0),soldier.id,link.b);
  assert.deepEqual(route,{path:[link.a,link.b],cost:2,crossings:[link.name]});
  state=applyAction(state,0,{type:'move',unit:soldier.id,tile:link.b});
  assert.equal(state.units.find(unit=>unit.id===soldier.id).tile,link.b);
});

test('new games offer the eight-island chart and preexisting Catalina campaigns keep the original survey',()=>{
  assert.ok(validMapId('catalina'));
  assert.equal(setupMapId('catalina'),region);
  assert.equal(CAMPAIGN_MAPS.filter(map=>map.id===region).length,1);
  assert.ok(!CAMPAIGN_MAPS.some(map=>map.id==='catalina'));
  // These fingerprints cover every previously published tile, start and crossing.
  const legacy={
    standard:'53603439200368d7e7a3b2aefc7fccdbb59696e5de06fc9b84d1ff6573053e70',
    large:'9f60b28c08613c5e21abbdc6ce51fa125f8be482a5a5895c0a9943c7f810ed52',
    grand:'af786d7ba5b8e3e34ffce3b3f5ef25cc66b7137eef8438693da945653a77ac62',
    epic:'7693def5db1d002dbb90e9276af6caba923845a991782d1a8956da21f52150d2'
  };
  for(const [size,digest] of Object.entries(legacy)){
    const map=getMap('catalina',size);
    const survey=[map.tiles.map(tile=>[tile.id,tile.terrain,tile.name]),map.starts,map.crossings];
    assert.equal(createHash('sha256').update(JSON.stringify(survey)).digest('hex'),digest);
  }
});
