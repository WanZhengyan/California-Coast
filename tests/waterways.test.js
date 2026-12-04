import test from 'node:test';
import assert from 'node:assert/strict';
import {getMap,hexDistance} from '../docs/rules.js';
import {planWaterways} from '../docs/waterways.js';
const regions=['la','sf','sd'], sizes=['standard','large','grand','epic'];
test('seeded channels vary on every chart and reach the marine network without replacing landmarks or existing crossings',()=>{
  for(const region of regions)for(const size of sizes){
    const map=getMap(region,size), signatures=new Set();
    const fixed=new Set([...map.starts.flat(),...map.crossings.flatMap(c=>[c.a,c.b])]);
    for(const seed of [0,1,2,7,17,42,72,193]){
      const plan=planWaterways(map,seed), path=plan.river;
      assert.deepEqual(plan,planWaterways(map,seed));
      signatures.add(path.join('/'));assert.ok(path.length>=3);
      assert.equal(map.byId[plan.mouth].terrain,'ocean');
      assert.ok(map.neighbors(path.at(-1)).includes(plan.mouth));
      path.forEach((id,i)=>{
        assert.ok(!fixed.has(id) && !map.byId[id].landmark);
        assert.ok(!['mountains','ocean'].includes(map.byId[id].terrain));
        if(i)assert.ok(map.neighbors(path[i-1]).includes(id));
      });
    }
    assert.ok(signatures.size>=5,region+' '+size);
  }
});

test('the multi-hex lake opens onto the headwater, with freshwater and saltwater joined by an uninterrupted route',()=>{
  for(const region of regions)for(const size of sizes)for(const seed of [3,19,117]){
    const map=getMap(region,size),plan=planWaterways(map,seed);
    assert.ok(plan.lake.length>=2);assert.equal(new Set([...plan.river,...plan.lake]).size,plan.river.length+plan.lake.length);
    assert.ok(map.neighbors(plan.river[0]).some(id=>plan.lake.includes(id)));
    const connected=new Set([plan.lake[0]]);
    for(const id of connected)for(const n of map.neighbors(id))if(plan.lake.includes(n))connected.add(n);
    assert.equal(connected.size,plan.lake.length);
    for(const id of plan.lake){
      assert.ok(!map.byId[id].landmark && !map.starts.flat().includes(id));
      assert.ok(map.neighbors(id).every(n=>map.byId[n].terrain!=='ocean'));
    }
  }
});

function landGroup(map,from,water,links) {
  const visited=new Set([from]);
  for(const id of visited)for(const next of [...map.neighbors(id),...links.filter(x=>x.a===id || x.b===id).map(x=>x.a===id?x.b:x.a)]){
    if(!water.has(next) && !['mountains','ocean'].includes(map.byId[next].terrain))visited.add(next);
  }
  return visited;
}
test('bridge banks face across actual water and keep the same land districts connected, including protected homes',()=>{
  for(const region of regions)for(const size of sizes){
    const map=getMap(region,size),home=map.starts[0][0];
    const before=landGroup(map,home,new Set(),map.crossings);
    for(const seed of [9,31,720]){
      const plan=planWaterways(map,seed),water=new Set([...plan.lake,...plan.river]);
      assert.ok(plan.crossings.length>0);
      for(const c of plan.crossings){
        assert.ok(water.has(c.via));assert.ok(!water.has(c.a) && !water.has(c.b));
        assert.ok([c.a,c.b].every(id=>map.neighbors(c.via).includes(id)));
        assert.ok(!map.neighbors(c.a).includes(c.b));
      }
      const after=landGroup(map,home,water,[...map.crossings,...plan.crossings]);
      for(const id of before)if(!water.has(id))assert.ok(after.has(id),region+'/'+size+' isolated '+id);
    }
  }
});

import {createGame,migrateGame} from '../docs/rules.js';
test('new saves persist exact physical river/lake water, historical games and static charts retain their dry districts',()=>{
  for(const region of regions)for(const size of sizes){
    const settings={mapSize:size,seed:13};
    const state=createGame(['You','Rival'],region,settings),map=getMap(state),base=getMap(region,map.mapSize);
    const old=createGame(['You','Rival'],region,{...settings,waterways:false});
    assert.equal(old.waterways,undefined);assert.equal(getMap(migrateGame(JSON.parse(JSON.stringify(old)))),base);
    assert.deepEqual(map.waterways,createGame(['You','Rival'],region,settings).waterways);
    const saved=JSON.parse(JSON.stringify(state));
    assert.equal(getMap(saved),map);
    for(const [ids,kind,name] of [[state.waterways.river,'river',state.waterways.riverName],[state.waterways.lake,'lake',state.waterways.lakeName]]){
      for(const id of ids) {
        const water=map.byId[id];assert.equal(water.waterway,kind);assert.equal(water.name,name);assert.equal(water.terrain,'ocean');
        assert.notEqual(base.byId[id].terrain,'ocean');assert.equal(map.terrainAtlas.find(t=>t.id===id),water);
      }
    }
    for(const settler of state.units)assert.ok(!['mountains','ocean'].includes(map.byId[settler.tile].terrain));
    for(const b of map.waterways.crossings)assert.ok(map.bridgesByTile[b.a].some(v=>v.to===b.b));
  }
});

import {chartedWaterways,waterwayChart} from '../docs/waterways.js';
import {campaignView} from '../docs/rules.js';
test('online seats, computers and reconnects receive only surveyed water, names, shore mouths and complete crossings',()=>{
  const sample=createGame([{name:'Scout'},{bot:true}], 'la',{seed:4242,mapSize:'grand'}),full=getMap(sample);
  const plan=sample.waterways,bridge=plan.crossings[0];
  const blank=chartedWaterways(plan,new Set());
  assert.deepEqual(blank,{version:1,river:[],lake:[],riverName:null,lakeName:null,mouth:null,crossings:[]});
  assert.equal(chartedWaterways(plan,new Set([bridge.a,bridge.b])).crossings.length,0);
  assert.ok(chartedWaterways(plan,new Set([bridge.a,bridge.b,bridge.via])).crossings.length);
  assert.equal(chartedWaterways(plan,new Set([plan.mouth])).mouth,null);
  for(let seat=0;seat<2;seat++){
    const view=campaignView(sample,seat),known=new Set(view.intel.explored),chart=getMap(view);
    assert.equal(view.seed,undefined);
    assert.deepEqual(view.waterways,chartedWaterways(plan,known,full));
    assert.equal(chart,getMap(JSON.parse(JSON.stringify(view))));
    for(const id of [...plan.river,...plan.lake]) {
      if(known.has(id))assert.deepEqual(chart.byId[id],full.byId[id]);
      else assert.equal(chart.byId[id].waterway,undefined);
    }
  }
  const observed=new Set([plan.lake[0],plan.river[1]]);
  const partial=chartedWaterways(plan,observed);
  assert.equal(partial.lakeName,plan.lakeName);assert.equal(partial.riverName,plan.riverName);
  assert.equal(partial.mouth,null);assert.equal(partial.crossings.length,0);
  assert.equal(waterwayChart(getMap('la','grand'),partial).byId[plan.river[1]].waterway,'river');
});

import {applyAction,getRouteDetail,getUnitOptions} from '../docs/rules.js';
test('ships sail from the marine mouth up the river into the inland lake and ground units can cross the banks',()=>{
  let game=createGame([{name:'Captain'}],'la',{seed:42,mapSize:'large',practice:true});
  const map=getMap(game),plan=map.waterways,ship=game.units[0];
  game.barbarians={camps:[],parties:[]};
  Object.assign(ship,{type:'cutter',tile:plan.mouth,moves:3,maxMoves:3});
  // The hull starts on an ordinary saltwater tile, takes real orders along
  // each adjacent hex and refreshes through real end-turn actions.
  const firstLake=map.neighbors(plan.river[0]).find(id=>plan.lake.includes(id));
  for(const tile of [...plan.river].reverse().concat(firstLake)){
    if(game.units[0].moves===0)game=applyAction(game,0,{type:'end'});
    const options=getUnitOptions(game,ship.id),view=campaignView(game,0);
    assert.ok(options.moves.includes(tile));
    assert.deepEqual(getRouteDetail(view,ship.id,tile),getRouteDetail(game,ship.id,tile));
    game=applyAction(game,0,{type:'move',unit:ship.id,tile});
    assert.equal(game.units[0].tile,tile);
  }
  assert.equal(map.byId[game.units[0].tile].waterway,'lake');
  const location=plan.crossings[0];
  Object.assign(game.units[0],{type:'settler',tile:location.a,moves:2,maxMoves:2});
  assert.equal(getUnitOptions(game,ship.id).moves.includes(location.via),map.byId[location.via].waterway==='river');
  const order=getRouteDetail(game,ship.id,location.b);
  assert.deepEqual(order,{path:[location.a,location.b],cost:2,crossings:[location.name]});
  game=applyAction(game,0,{type:'move',unit:ship.id,tile:location.b});
  assert.equal(game.units[0].tile,location.b);
});

import {waterBasins} from '../docs/waterways.js';
import {markSharedWaterways,navigableStep,waterDistances} from '../docs/water-navigation.js';
import {waterGeometry} from '../docs/water-chart.js';
import {chartedWaterSites} from '../docs/water-key.js';
import {openingEdgeDepths,MIN_START_EDGE_DEPTH} from '../docs/opening.js';

test('lake-country ships can sail between two major inland basins and their estuaries, and both watersheds keep their land routes',()=>{
  for(const region of regions)for(const size of ['large','grand','epic']){
    const base=getMap(region,size),seed=8281;
    const plan=planWaterways(base,seed,'lakes'),chart=waterwayChart(base,plan);
    const basins=waterBasins(plan),fresh=new Set(),names=new Set();
    assert.deepEqual(plan,planWaterways(base,seed,'lakes'));
    assert.equal(basins.length,2);
    assert.ok(basins.reduce((n,b)=>n+b.lake.length,0)>3*planWaterways(base,seed).lake.length);
    const reachable=waterDistances(basins[0].lake[0],chart.byId,chart.neighbors);
    for(const basin of basins){
      assert.ok(basin.river.length>=3 && basin.lake.length>=2*base.scaleFactor**2);
      for(const id of [...basin.lake,...basin.river]){
        assert.ok(reachable.has(id) && !fresh.has(id));fresh.add(id);
        assert.equal(base.byId[id].landmark,null);
      }
      assert.ok(reachable.has(basin.mouth));
      names.add(basin.riverName);names.add(basin.lakeName);
    }
    assert.equal(names.size,4);
    const home=base.starts[0][0],before=landGroup(base,home,new Set(),base.crossings);
    const after=landGroup(base,home,fresh,chart.crossings);
    for(const id of before)if(!fresh.has(id))assert.ok(after.has(id));
    const seen=new Set([...fresh,...basins.map(b=>b.mouth)]);
    assert.equal(waterGeometry(chart).courses.length,2);
    assert.deepEqual(new Set(chartedWaterSites(chart,seen).filter(s=>s.kind!=='bridge').map(site=>site.name)),names);
  }
});

test('lake-country startup, private exploration and reconnects retain the selected layout without disclosing hidden basins',()=>{
  const options={seed:78,mapSize:'large',waterLayout:'lakes'};
  const seats=Array.from({length:8},(_,i)=>({name:'Governor '+i,bot:i>0,difficulty:'easy'}));
  const game=createGame(seats,'sf',options),full=getMap(game),basins=waterBasins(game.waterways);
  assert.equal(game.waterLayout,'lakes');assert.equal(basins.length,2);
  for(const id of [...game.units.map(u=>u.tile),...game.cities.map(c=>c.tile)]){
    assert.ok(!['ocean','mountains'].includes(full.byId[id].terrain));
    assert.ok(openingEdgeDepths(full).get(id)>=MIN_START_EDGE_DEPTH);
  }
  const loaded=migrateGame(JSON.parse(JSON.stringify(game)));
  assert.equal(getMap(loaded),full);
  const observed=new Set([basins[1].lake[0]]);
  const masked=chartedWaterways(game.waterways,observed);
  assert.deepEqual(masked.river,[]);assert.deepEqual(masked.lake,[]);
  assert.equal(masked.basins[0].riverName,null);
  assert.deepEqual(masked.basins[0].lake,[basins[1].lake[0]]);
  assert.equal(chartedWaterways(game.waterways,new Set()).basins,undefined);
  const view=campaignView(game,0),charted=getMap(view);
  assert.equal(view.waterLayout,'lakes');assert.equal(view.seed,undefined);
  assert.equal(getMap(JSON.parse(JSON.stringify(view))),charted);
  for(const basin of basins)for(const id of [...basin.river,...basin.lake]){
    assert.equal(charted.byId[id].waterway,view.intel.explored.includes(id)?full.byId[id].waterway:undefined);
  }
  const dry=createGame(['A','B'],'sf',{...options,waterways:false});
  assert.equal(dry.waterways,undefined);
  assert.deepEqual(createGame(['A','B'],'sf',{...options,waterLayout:'coast'}).waterways,planWaterways(getMap('sf','large'),78));
});

test('ships follow a continuous wet side at banks and cannot cross a one-hex isthmus or two opposing shorelines',()=>{
  // A double-sided isthmus separates two lakes. The second dry hex touches
  // the west lake only. An adjoining mountain never becomes a landing.
  const terrain={'1,2':'lake','2,2':'plains','3,2':'lake','2,1':'plains','1,1':'mountains','1,3':'plains','2,3':'plains','3,3':'plains'};
  const tiles=Object.entries(terrain).map(([id,kind])=>{
    const [q,r]=id.split(',').map(Number);
    return {id,q,r,terrain:kind==='lake'?'ocean':kind};
  });
  const byId=Object.fromEntries(tiles.map(t=>[t.id,t]));
  const neighbors=id=>tiles.filter(t=>hexDistance(t.id,id)===1).map(t=>t.id);
  const map=markSharedWaterways({tiles,terrainAtlas:tiles,byId,neighbors});
  const isthmus=map.byId['2,2'],east=map.byId['3,2'],west=map.byId['1,2'];
  assert.equal(isthmus.shoreEdges,1); // both shores are single edges; the east one wins the tie.
  assert.equal(navigableStep(east,isthmus),true);
  assert.equal(navigableStep(isthmus,west),false);
  assert.equal(navigableStep(west,isthmus),false);
  const basin=waterDistances(east.id,map.byId,neighbors);
  assert.ok(basin.has(isthmus.id));
  assert.ok(basin.has('2,1') && basin.has('2,3'));
  assert.equal(navigableStep(isthmus,map.byId['2,1']),true);
  assert.equal(navigableStep(west,map.byId['1,3']),true);
  assert.equal(navigableStep(map.byId['1,3'],isthmus),false);
  assert.ok(!basin.has(west.id) && !basin.has('1,3') && !basin.has('1,1'));
  assert.ok(!map.byId['1,1'].sharedWaterway);
});

test('a surveyed bank keeps its own wet edge before its neighboring river or lake has been charted',()=>{
  const state=createGame(['Sailor','Rival'],'la',{mapSize:'large',seed:31,waterways:true});
  const map=getMap(state),base=getMap('la','large');
  const bank=map.tiles.find(t=>t.shoreEdges && !base.byId[t.id].shoreEdges &&
    map.neighbors(t.id).some(id=>map.byId[id].waterway));
  const survey=chartedWaterways(state.waterways,new Set([bank.id]),map);
  const projected=waterwayChart(base,JSON.parse(JSON.stringify(survey)));
  assert.deepEqual(survey.lake,[]);assert.deepEqual(survey.river,[]);
  assert.equal(survey.lakeName,null);assert.equal(survey.riverName,null);
  assert.deepEqual(survey.surveyedBanks,{[bank.id]:bank.shoreEdges});
  assert.equal(projected.byId[bank.id].shoreEdges,bank.shoreEdges);
  assert.equal(projected.byId[bank.id].sharedWaterway,true);
  assert.ok(map.neighbors(bank.id).every(id=>!projected.byId[id].waterway));
});
