import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,applyAction,campaignView,getCityYield,getMap,getPopulationReport,getProductionOptions,getProjectSites,getStats,hexDistance} from '../docs/rules.js';
import {CIVIL_WONDERS,WONDERS,universityYield,universitiesUnlockedBy} from '../docs/wonders.js';
import {getAtlasPlace} from '../docs/atlas.js';
import {spectatorNotice} from '../docs/spectator-board.js';
import {galleryGame} from '../lib/room-gallery.js';
import {catalog} from '../docs/zh-catalog.js';

// A surveyed neighborhood in an otherwise normal seeded two-player campaign.
function neighborhood(seed=2) {
  let state=createGame([{name:'West'},{name:'East'}],'la',{seed,victoryMode:'conquest'});
  for(const seat of [0,1]){
    const settler=state.units.find(u=>u.seat===seat && u.type==='settler');
    state=applyAction(state,seat,{type:'found',unit:settler.id});
    state=applyAction(state,seat,{type:'end'});
  }
  const map=getMap(state);
  for(const city of state.cities){
    for(const tile of map.tiles){
      if(hexDistance(city.tile,tile.id)<=2 && !['mountains','ocean'].includes(tile.terrain))state.board[tile.id]={owner:city.seat,level:0};
    }
    state.players[city.seat].capital=100;
  }
  return state;
}
const quote=(state,city,item)=>getProductionOptions(state,city.id).find(o=>o.item===item);
const order=(state,city,item,site)=>applyAction(state,city.seat,{type:'produce',item,site,city:city.id});
const end=state=>applyAction(state,state.turn,{type:'end'});

test('aqueduct sites need a charted river or a working friendly farm; the placement quote agrees with authority',()=>{
  const state=neighborhood(),city=state.cities[0],item='californiaAqueduct',map=getMap(state);
  assert.equal(quote(state,city,item),undefined);
  assert.deepEqual(getProjectSites(state,city.id,item),[]);
  state.players[0].technologies.push('hydrography');
  const plot=map.tiles.find(t=>state.board[t.id].owner===0 && t.id!==city.tile && !t.landmark &&
    CIVIL_WONDERS[item].terrain.includes(t.terrain) && map.neighbors(t.id).every(k=>map.byId[k].waterway!=='river') &&
    map.neighbors(t.id).some(k=>state.board[k].owner===0 && k!==city.tile));
  assert.ok(plot);
  const supply=map.neighbors(plot.id).find(k=>state.board[k].owner===0 && k!==city.tile);
  const offered=()=>getProjectSites(state,city.id,item).some(s=>s.id===plot.id);
  assert.equal(offered(),false);
  state.board[supply].improvement='orchard';
  assert.equal(offered(),true);
  for(const [key,value] of [['pillaged',true],['owner',1]]){
    const original=state.board[supply];
    state.board[supply]={...original,[key]:value};
    assert.equal(offered(),false);
    state.board[supply]=original;
  }
  for(const key of ['naturalWonder','facility','fieldStation','resource','improvement']){
    state.board[plot.id][key]='reserved';
    assert.equal(offered(),false);
    delete state.board[plot.id][key];
  }
  assert.deepEqual(getProjectSites(campaignView(state,0),city.id,item),getProjectSites(state,city.id,item));
  assert.throws(()=>order(state,city,item,city.tile),/open flat land/);
  assert.throws(()=>order(state,city,item),/open flat land/);
  assert.equal(quote(state,city,item).buyEnabled,false);
  assert.throws(()=>applyAction(state,0,{type:'buyProduction',city:city.id,item,site:plot.id,expected:city.productionRevision || 0}),/city production/);
  const queued=order(state,city,item,plot.id);
  assert.equal(queued.players[0].capital,92);
  const rival=campaignView(queued,1);
  assert.deepEqual(rival.wonderRegistry,{californiaAqueduct:'commissioned'});
  assert.ok(!rival.cities.some(c=>c.queue?.item===item));
  assert.deepEqual(getProjectSites(rival,city.id,item),[]);
  assert.ok(!rival.log.some(e=>e.type==='produce' && e.item===item));
});

test('riverbank siting also works without a farm and the survey cannot use hidden water in a player view',()=>{
  const state=neighborhood(11),city=state.cities[0],id='californiaAqueduct';
  state.players[0].technologies.push('hydrography');
  const sites=getProjectSites(state,city.id,id),map=getMap(state);
  assert.ok(sites.length>0);
  const plot=sites[0],banks=map.neighbors(plot.id).filter(k=>map.byId[k].waterway==='river');
  assert.ok(banks.length);
  assert.ok(!map.neighbors(plot.id).some(k=>state.board[k].improvement));
  const view=campaignView(state,0);
  assert.ok(getProjectSites(view,city.id,id).some(s=>s.id===plot.id));
  for(const field of ['visible','explored'])view.intel[field]=view.intel[field].filter(k=>!banks.includes(k));
  assert.ok(!getProjectSites(view,city.id,id).some(s=>s.id===plot.id));
});

test('each aqueduct grants housing and extra food for at most three active farms or orchards in its own city',()=>{
  const state=neighborhood(),city=state.cities[0],other=state.cities[1];
  const farms=getMap(state).tiles.filter(t=>t.id!==city.tile && state.board[t.id].owner===0).slice(0,4);
  assert.equal(farms.length,4);
  for(const [i,t] of farms.entries())state.board[t.id].improvement=i%2?'farm':'orchard';
  for(const n of [4,2,0]){
    for(const [i,t] of farms.entries())state.board[t.id].pillaged=i>=n;
    const food=getCityYield(state,city.id).food, otherFood=getCityYield(state,other.id).food;
    const capacity=getPopulationReport(state,city.id).housing;
    city.buildings.push('californiaAqueduct');
    assert.equal(getCityYield(state,city.id).food-food,Math.min(3,n));
    assert.equal(getPopulationReport(state,city.id).housing-capacity,2);
    assert.equal(getCityYield(state,other.id).food,otherFood);
    city.buildings.pop();
  }
});

test('two councils race for the Bowl; one keeps the hill and the other recovers its deposit only once',()=>{
  let state=neighborhood();
  const item='hollywoodBowl',def=CIVIL_WONDERS[item];
  const [a,b]=state.cities;
  assert.equal(quote(state,a,item),undefined);
  for(const p of state.players)p.civics.push('exposition');
  const sites=[a,b].map(c=>getProjectSites(state,c.id,item)[0]);
  assert.ok(sites.every(s=>s?.terrain==='hills'));
  assert.throws(()=>order(state,a,item,a.tile),/open hill/);
  state=order(state,a,item,sites[0].id);
  assert.equal(state.players[0].capital,100-def.grant);
  state=end(state);
  state=order(state,b,item,sites[1].id);
  assert.equal(state.players[1].capital,100-def.grant);
  state=end(state);
  state.cities[0].queue.progress=def.required-1;
  const purse=state.players[1].capital;
  state=end(state);
  assert.deepEqual(state.wonderRegistry,{hollywoodBowl:'complete'});
  assert.equal(state.players[1].capital-purse,def.grant);
  assert.equal(state.cities[1].queue,null);
  assert.equal(state.board[sites[1].id].facility,undefined);
  const plot=state.board[sites[0].id];
  assert.equal(plot.facility,item);
  assert.equal(plot.facilityCity,a.id);
  assert.equal(plot.wonder,undefined);
  assert.ok(!state.cities[0].campusHonors?.includes(item));
  assert.equal(universityYield(state.cities[0],'culture'),0);
  assert.equal(WONDERS[item],undefined);
  assert.ok(!universitiesUnlockedBy('exposition').includes(def.name));
  assert.equal(getProjectSites(state,b.id,item).length,0);
  assert.match(quote(state,b,item).reason,/world wonder has already been built/);
  const gallery=galleryGame(state,[0]);
  const event=gallery.log.findLast(e=>e.type==='complete' && e.item===item);
  assert.equal(event.tile,sites[0].id);
  assert.equal(spectatorNotice(gallery,event,'en').title,'World wonder completed');
  assert.equal(spectatorNotice(gallery,event,'zh-CN').title,'世界奇观建成');
  assert.ok(spectatorNotice(gallery,event,'zh-CN').detail.includes('好莱坞露天剧场'));
  assert.equal(getAtlasPlace(getMap(state).byId[sites[0].id],plot).name,def.name);
  state=end(end(state));
  assert.equal(state.log.filter(e=>e.type==='wonder-refund' && e.item===item).length,1);
});

test('Bowl earns culture each harvest and amplifies only the host city’s active festival',()=>{
  const state=neighborhood(),city=state.cities[0];
  for(const festival of [null,'market','crafts','heritage']){
    city.festival=festival;city.festivalHarvests=festival?3:0;
    const base=getStats(state,0), baseCity=getCityYield(state,city.id);
    city.buildings.push('hollywoodBowl');
    const arts=getStats(state,0),venue=getCityYield(state,city.id);
    assert.equal(arts.cultureIncome-base.cultureIncome,festival?6:3);
    assert.equal(arts.influenceIncome-base.influenceIncome,festival?2:0);
    assert.equal(venue.influence-baseCity.influence,festival?2:0);
    city.buildings.pop();
  }
  for(const def of Object.values(CIVIL_WONDERS)){
    for(const text of [def.name,def.siteHint,def.description])assert.ok(catalog.get(text.toLowerCase()),text);
  }
});

test('the Wonders journal indexes both named constructions with their translated sites and unlocks',async()=>{
  const previous=globalThis.window;
  globalThis.window={};
  try{
    const {gameGuideIndex}=await import('../docs/game.js');
    const journal=gameGuideIndex(null).filter(topic=>topic.chapter==='universities');
    for(const [id,gate] of [['californiaAqueduct','Hydrographic Charts'],['hollywoodBowl','California Expositions']]){
      const entry=journal.find(topic=>topic.key==='civil-'+id);
      assert.equal(entry.en.title,CIVIL_WONDERS[id].name);
      assert.ok(entry.en.body.includes(gate));
      assert.ok(entry['zh-CN'].body.includes(catalog.get(gate.toLowerCase())));
      assert.ok(entry['zh-CN'].body.includes(catalog.get(CIVIL_WONDERS[id].siteHint.toLowerCase())));
    }
  }finally{
    if(previous===undefined)delete globalThis.window;
    else globalThis.window=previous;
  }
});
