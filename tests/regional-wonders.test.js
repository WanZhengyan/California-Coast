import test from 'node:test';
import assert from 'node:assert/strict';
import {BUILDINGS,createGame,applyAction,campaignView,getCityYield,getConstructionCost,getMap,
  getProductionOptions,getProjectSites,getStats} from '../docs/rules.js';
import {buildingReturns} from '../docs/city-profile-works.js';
import {CIVIL_WONDERS} from '../docs/wonders.js';
import {isCityManagementOrder} from '../docs/city-order-batch.js';
import {getAtlasPlace} from '../docs/atlas.js';
import {translate} from '../docs/i18n.js';

const samples=[
  ['pointLomaLighthouse','sd',2,{capital:3,science:1}],
  ['cableCarPowerhouse','sf',4,{production:4,capital:3}],
  ['mountWilsonObservatory','la',1,{science:8}],
  ['spreckelsPavilion','sd',1,{culture:7,capital:2}]
];
const option=(state,city,item)=>getProductionOptions(state,city.id).find(row=>row.item===item);
function council(region,seed){
  let state=createGame(['Council West','Council East'],region,{seed,victoryMode:'conquest'});
  state=applyAction(state,0,{type:'found',unit:state.units.find(u=>u.seat===0 && u.type==='settler').id});
  return state;
}
function unlock(state,item){
  const def=BUILDINGS[item];state.players[0][def.civic?'civics':'technologies'].push(def.civic || def.tech);
}
function buyTheatre(state){
  const city=state.cities[0];
  unlock(state,'theatreSquare');
  const offer=option(state,city,'theatreSquare');
  state.players[0].capital+=offer.gold;
  return applyAction(state,0,{type:'buyProduction',city:city.id,item:'theatreSquare',site:city.tile,
    expected:city.productionRevision || 0,gold:offer.gold});
}
test('Municipal Charter unlocks a batchable, individually sited Theatre Square with normal production, purchase and city scaling',()=>{
  const state=council('sd',1),city=state.cities[0],item='theatreSquare';
  assert.equal(option(state,city,item),undefined);
  assert.deepEqual(getProjectSites(state,city.id,item),[]);
  const purchased=buyTheatre(state);
  const after=purchased.cities[0],sites=getProjectSites(state,city.id,item);
  assert.ok(sites.some(s=>s.id!==city.tile));
  const quote=option(state,city,item);
  assert.equal(quote.required,18);assert.equal(quote.gold,72);
  assert.equal(state.players[0].capital-purchased.players[0].capital,quote.gold);
  assert.equal(getStats(purchased,0).cultureIncome-getStats(state,0).cultureIncome,2);
  assert.ok(after.buildings.includes(item));assert.equal(after.buildingSites[item],city.tile);
  assert.equal(option(purchased,after,item).buyEnabled,false);
  const order={type:'produce',item,city:city.id,site:sites.find(s=>s.id!==city.tile).id};
  assert.ok(isCityManagementOrder(state,0,order));
  const queued=applyAction(state,0,order);
  assert.equal(queued.cities[0].queue.site,order.site);
  assert.equal(getStats(queued,0).cultureIncome,getStats(state,0).cultureIncome);
  const empire={...state,cities:[city,{...city,id:'another-council'}]};
  assert.equal(getConstructionCost(empire,0,item).required,20);
});

for(const [item,region,seed,yields] of samples){
  test(item+' builds through an authorized order on a naturally available founding parcel and pays its advertised yields',()=>{
    let state=council(region,seed);
    const city=state.cities[0],def=CIVIL_WONDERS[item];
    assert.equal(option(state,city,item),undefined);
    if(def.building)state=buyTheatre(state);
    unlock(state,item);
    state.players[0].capital=100;
    const quote=option(state,city,item),available=getProjectSites(state,city.id,item);
    assert.ok(quote.enabled && !quote.buyEnabled);
    assert.equal(quote.required,def.required);assert.equal(quote.grant,def.grant);
    assert.ok(available.length);assert.deepEqual(getProjectSites(campaignView(state,0),city.id,item),available);
    const site=available[0].id,order={type:'produce',item,city:city.id,site};
    assert.ok(!isCityManagementOrder(state,0,order));
    assert.throws(()=>applyAction(state,0,{...order,site:city.tile}));
    assert.throws(()=>applyAction(state,0,{...order,type:'buyProduction',expected:state.cities[0].productionRevision || 0,gold:100}));
    assert.equal(state.players[0].capital,100);
    state=applyAction(state,0,order);
    assert.equal(state.players[0].capital,100-def.grant);
    assert.equal(state.wonderRegistry[item],'commissioned');
    for(let i=0;i<60 && state.wonderRegistry[item]!=='complete';i++){
      if(state.turn===1 && !state.cities.some(c=>c.seat===1)){
        state=applyAction(state,1,{type:'found',unit:state.units.find(u=>u.seat===1 && u.type==='settler').id});
      }
      state=applyAction(state,state.turn,{type:'end'});
    }
    assert.equal(state.wonderRegistry[item],'complete');
    assert.deepEqual([state.board[site].facility,state.board[site].facilityCity],[item,city.id]);
    const place=getAtlasPlace(getMap(state).byId[site],state.board[site]);assert.equal(place.name,def.name);
    const completed=state.cities.find(c=>c.id===city.id);
    assert.ok(completed.buildings.includes(item));
    const baseline=structuredClone(state);
    baseline.cities.find(c=>c.id===city.id).damagedBuildings={[item]:site};
    const stats=getStats(state,0),without=getStats(baseline,0);
    for(const key of ['capital','culture','science'])assert.equal(stats[key+'Income']-without[key+'Income'],yields[key] || 0,key);
    assert.equal(getCityYield(state,city.id).production-getCityYield(baseline,city.id).production,yields.production || 0);
    assert.deepEqual(getProjectSites(state,city.id,item),[]);
  });
}

test('Mount Wilson and a working local laboratory pay the same bonus as the city investment preview',()=>{
  let state=council('la',1);
  state=applyAction(state,0,{type:'end'});
  state=applyAction(state,1,{type:'found',unit:state.units.find(u=>u.seat===1 && u.type==='settler').id});
  state=applyAction(state,1,{type:'end'});
  const [host,other]=state.cities;
  other.seat=host.seat;
  state.players[0].technologies.push('radio');
  state.players[0].capital=1000;
  host.buildings.push('academy','mountWilsonObservatory');
  other.buildings.push('academy','laboratory');
  const science=s=>getStats(s,0).scienceIncome;
  const without=structuredClone(state);
  without.cities[0].damagedBuildings={mountWilsonObservatory:host.tile};
  assert.equal(science(state)-science(without),8,'a laboratory in another city does not improve the observatory');
  const preview=buildingReturns(campaignView(state,0),host).find(o=>o.item==='laboratory');
  assert.equal(preview.changes.science,8,'the quote includes both the laboratory and the observatory bonus');
  const built=applyAction(state,0,{type:'buyProduction',city:host.id,item:'laboratory',site:host.tile,
    expected:host.productionRevision || 0,gold:preview.gold});
  assert.equal(science(built)-science(state),8);
  assert.equal(campaignView(built,0).intel.councilIncome.science,science(built));
  const harvest=applyAction(built,0,{type:'end'});
  assert.equal(harvest.players[0].science-built.players[0].science,science(built));
  for(const [item,loss] of [['laboratory',8],['mountWilsonObservatory',10]]){
    const damaged=structuredClone(built);
    damaged.cities[0].damagedBuildings={[item]:host.tile};
    assert.equal(science(built)-science(damaged),loss);
    delete damaged.cities[0].damagedBuildings;
    assert.equal(science(damaged),science(built),'repair restores the combined output');
  }
});

test('regional locks apply to forged orders and research gates work through a city’s repaired Theatre Square',()=>{
  const state=council('la',1),city=state.cities[0];
  for(const [item,region] of samples.filter(([,region])=>region!=='la')){
    unlock(state,item);
    assert.equal(option(state,city,item),undefined,region);
    assert.deepEqual(getProjectSites(state,city.id,item),[]);
    assert.throws(()=>applyAction(state,0,{type:'produce',item,city:city.id,site:city.tile}),/available production/);
  }
  const sd=council('sd',1),item='spreckelsPavilion';unlock(sd,item);
  assert.equal(option(sd,sd.cities[0],item),undefined);
  assert.throws(()=>applyAction(sd,0,{type:'produce',item,city:sd.cities[0].id,site:sd.cities[0].tile}),/working Theatre Square/);
  const built=buyTheatre(sd),host=built.cities[0];
  assert.ok(option(built,host,item).enabled);
  host.damagedBuildings={theatreSquare:host.buildingSites.theatreSquare};
  assert.equal(option(built,host,item),undefined);assert.deepEqual(getProjectSites(built,host.id,item),[]);
  delete host.damagedBuildings;assert.ok(option(built,host,item).enabled);
});

test('open sea and hillside siting cannot use terrain the council has never charted',()=>{
  for(const [item,region,seed,condition] of [
    ['pointLomaLighthouse','sd',2,t=>t.terrain==='ocean' && !t.waterway],
    ['cableCarPowerhouse','sf',4,t=>t.terrain==='hills']
  ]){
    const state=council(region,seed),city=state.cities[0],map=getMap(state);unlock(state,item);
    const view=campaignView(state,0);
    const lot=getProjectSites(view,city.id,item).find(s=>s.terrain!=='hills' || item==='pointLomaLighthouse');
    assert.ok(lot);
    const needed=map.neighbors(lot.id).filter(id=>condition(map.byId[id]));
    assert.ok(needed.length);
    for(const field of ['visible','explored'])view.intel[field]=view.intel[field].filter(id=>!needed.includes(id));
    assert.ok(!getProjectSites(view,city.id,item).some(s=>s.id===lot.id));
  }
});

test('both guide languages identify the Theatre Square civic and explain the actual regional wonder sites',async()=>{
  const previous=globalThis.window;globalThis.window={};
  try{
    const {gameGuideIndex}=await import('../docs/game.js');
    const journal=gameGuideIndex(null);
    const theatre=journal.find(e=>e.key==='building-theatreSquare');
    assert.match(theatre.en.body,/Adopt Municipal Charter/);assert.match(theatre['zh-CN'].body,/通过「市政宪章」/);
    for(const [id,region] of samples){
      const def=CIVIL_WONDERS[id],local=gameGuideIndex(council(region,1));
      const row=local.find(e=>e.key==='civil-'+id);
      assert.equal(row.en.title,def.name);assert.equal(row['zh-CN'].title,translate(def.name,'zh-CN'));
      assert.ok(row['zh-CN'].body.includes(translate(def.siteHint,'zh-CN')));
      const elsewhere=council(region==='la'?'sd':'la',1);
      assert.ok(!gameGuideIndex(elsewhere).some(e=>e.key==='civil-'+id));
    }
  }finally{if(previous===undefined)delete globalThis.window;else globalThis.window=previous;}
});
