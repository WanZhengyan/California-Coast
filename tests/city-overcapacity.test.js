import assert from 'node:assert/strict';
import test from 'node:test';
import {applyAction,campaignView,createGame,getCaptureDecision,getCityCapacity,getCityYield,getInfluenceIncomeSources,
  getMap,getProductionOptions,getRepairOptions,getResearchOptions,getWonderSites,getStats,getUnitOptions,hexDistance,migrateGame} from '../docs/rules.js';
import {roundHarvest} from '../docs/harvest-math.js';
import {roomFixture} from './room-fixture.js';

function empire(extra=0){
  let state=createGame([{name:'West',bot:true,difficulty:'hard'},'East'],'la',{seed:771,mapSize:'large'});
  assert.equal(getCityCapacity(state,0).used,5);
  const map=getMap(state);
  // Import settled outposts in a long campaign, then use real orders to cross the threshold.
  const parcel=()=>map.tiles.find(t=>!['mountains','ocean'].includes(t.terrain) && !state.board[t.id].naturalWonder &&
    state.board[t.id].owner===null && !state.units.some(u=>u.tile===t.id) &&
    !state.barbarians.camps.some(c=>c.tile===t.id) && state.cities.every(c=>hexDistance(t.id,c.tile)>=3));
  for(let n=0;n<extra;n++){
    const tile=parcel();assert.ok(tile);
    const id='test-outpost-'+n;
    const city={...state.cities[0],id,tile:tile.id,name:'Outpost '+n,originalSeat:null,population:1,
      foundingTiles:[tile.id],buildings:[],queue:null,food:0};
    state.cities=[...state.cities,city];state.board[tile.id]={owner:0,level:0,improvement:null,cityId:id,landOrigin:'founding'};
  }
  const site=parcel();if(site)state.units.push({id:'emigrant',seat:0,type:'settler',tile:site.id,hp:60,maxHp:60,moves:2,maxMoves:2});
  state.barbarians={camps:[],parties:[]};
  state.players[0].capital=200;state.players[0].influence=100;
  return state;
}

test('a sixth city discounts every affected income and production, with the same tenths in the settlement, queue, and player projection',()=>{
  let state=empire();
  const founding={type:'found',unit:'emigrant'};
  assert.equal(getUnitOptions(state,'emigrant').penaltyPercentAfterFound,10);
  state=applyAction(state,0,founding);
  const unlimited=structuredClone(state);unlimited.players[0].technologies.push('cartography');
  const capped=getStats(state,0),full=getStats(unlimited,0),city=state.cities[0];
  assert.equal(getCityCapacity(state,0).overBy,1);
  for(const key of ['grossCapitalIncome','scienceIncome','cultureIncome','influenceIncome'])
    assert.equal(capped[key],roundHarvest(full[key]*.9),key);
  assert.equal(capped.unitMaintenance,full.unitMaintenance);
  assert.equal(capped.capitalIncome,roundHarvest(capped.grossCapitalIncome-full.unitMaintenance));
  for(const c of state.cities.filter(town=>town.seat===0)){
    const raw=getCityYield(unlimited,c.id),rate=getCityYield(state,c.id);
    for(const key of ['production','capital','influence'])assert.equal(rate[key],roundHarvest(raw[key]*.9));
    assert.equal(rate.food,raw.food);
  }
  const sources=getInfluenceIncomeSources(state,0);
  assert.equal(roundHarvest(Object.values(sources).reduce((a,b)=>a+b,0)),capped.influenceIncome);
  assert.equal(sources.cityCapacity,roundHarvest(full.influenceIncome*-.1));
  const options=getProductionOptions(state,city.id),unit=options.find(o=>o.item==='melee');
  state=applyAction(state,0,{type:'produce',city:city.id,item:'melee'});
  const due=state.cities.find(c=>c.id===city.id).queue.required;
  assert.equal(unit.turns,Math.ceil(due/unit.productionRate));
  const before={...state.players[0]};
  const privateView=campaignView(state,0);
  assert.equal(privateView.intel.councilIncome.science,capped.scienceIncome);
  assert.equal(getStats(privateView,0).influenceIncome,capped.influenceIncome);
  assert.equal(getProductionOptions(privateView,city.id).find(o=>o.item==='melee').turns,unit.turns);
  const next=applyAction(state,0,{type:'end'});
  assert.equal(next.players[0].capital,roundHarvest(before.capital+capped.capitalIncome));
  assert.equal(next.players[0].influence,roundHarvest(before.influence+capped.influenceIncome));
  assert.equal(next.players[0].science,roundHarvest(before.science+capped.scienceIncome));
  assert.equal(next.players[0].culture,roundHarvest(before.culture+capped.cultureIncome));
  assert.equal(next.cities.find(c=>c.id===city.id).queue?.progress,unit.productionRate);
});

test('ten excess cities yield zero, halt queued work, and still feed residents and charge the full payroll',()=>{
  const state=empire(10),city=state.cities[0],player=state.players[0];
  assert.equal(getCityCapacity(state,0).penaltyPercent,100);
  state.players[0].razePenalties=[2];player.science=0;
  const economy=getStats(state,0),quote=getCityYield(state,city.id);
  assert.equal(quote.production,0);assert.ok(quote.food>0);assert.equal(economy.scienceIncome,0);
  assert.equal(economy.grossCapitalIncome,-4);assert.equal(economy.capitalIncome,-4-economy.unitMaintenance);
  assert.equal(economy.influenceIncome,-3);
  assert.equal(getResearchOptions(state,0).find(o=>o.item==='industry').turns,null);
  const unit=getProductionOptions(state,city.id).find(o=>o.item==='melee');
  assert.equal(unit.turns,null);assert.equal(unit.productionRate,0);
  const queued=applyAction(state,0,{type:'produce',city:city.id,item:'melee'});
  const next=applyAction(queued,0,{type:'end'});
  assert.equal(next.cities.find(c=>c.id===city.id).queue.progress,0);
  assert.equal(next.players[0].capital,player.capital+economy.capitalIncome);
  assert.equal(next.players[0].influence,player.influence-3);
  const old=migrateGame(JSON.parse(JSON.stringify(state)));old.cities=old.cities.filter(c=>c.id!=='test-outpost-0');
  assert.equal(getCityCapacity(old,0).outputPercent,10);
  assert.ok(getCityYield(old,city.id).production>0);
});

test('an authenticated room permits founding beyond capacity, restores the forecast after reload, and does not disclose the rival’s penalty',async t=>{
  const f=roomFixture(t),host=await f.call('POST',{op:'create',name:'Host'},null,201),code=host.room.code;
  const guest=await f.call('POST',{op:'join',code,name:'Guest'});
  await f.launch(code,host.token);
  const saved=empire();saved.players[0].bot=false;
  f.sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?').run(JSON.stringify(saved),code);
  const read=async token=>(await f.call('GET',{code},token)).room;
  const start=await read(host.token);
  assert.equal(getUnitOptions(start.game,'emigrant').canFound,true);
  const result=(await f.call('POST',{op:'action',code,revision:start.revision,action:{type:'found',unit:'emigrant'}},host.token)).room;
  assert.equal(getCityCapacity(result.game,0).outputPercent,90);
  const reloaded=await read(host.token);
  assert.equal(reloaded.game.intel.grossGoldIncome,result.game.intel.grossGoldIncome);
  assert.equal(reloaded.game.intel.grossGoldIncome,getStats(applyAction(saved,0,{type:'found',unit:'emigrant'}),0).grossCapitalIncome);
  assert.equal(getCityCapacity((await read(guest.token)).game,0),null);
});

test('a campus and a pillaged rural installation both use the same reduced production and stop at the zero-output floor',()=>{
  for(const extra of [1,10]){
    const state=empire(extra),city=state.cities[0];
    state.players[0].technologies.push('industry');
    const plot=city.foundingTiles.find(id=>id!==city.tile && state.board[id].owner===0 && !state.board[id].naturalWonder);
    Object.assign(state.board[plot],{improvement:'farm',pillaged:true});
    const repair=getRepairOptions(state,city.id).find(r=>r.tile===plot);
    assert.ok(repair);
    const campus=getProductionOptions(state,city.id).find(q=>q.item==='stanford');
    const site=getWonderSites(state,city.id,'stanford')[0];
    assert.ok(campus?.enabled);assert.ok(site);
    const rate=getCityYield(state,city.id).production;
    const campusTurns=rate?Math.ceil(campus.required/rate):null;
    assert.equal(campus.turns,campusTurns);
    assert.equal(repair.turns,rate?Math.ceil(repair.required/rate):null);
    for(const [item,order] of [['stanford',{type:'produce',city:city.id,item:'stanford',site:site.id}],
      ['repair',{type:'repairSite',city:city.id,tile:plot,expected:city.productionRevision || 0,required:repair.required}]]){
      const assigned=applyAction(state,0,order);
      const next=applyAction(assigned,0,{type:'end'});
      const queued=next.cities.find(c=>c.id===city.id).queue;
      if(queued){assert.equal(queued.item,item);assert.equal(queued.progress,rate);}
      else assert.ok(item==='repair' && repair.required<=rate && !next.board[plot].pillaged);
    }
  }
});

test('the captor keeps a sixth city through the room and receives the penalty only after confirming',async t=>{
  const f=roomFixture(t),host=await f.call('POST',{op:'create',name:'Captor'},null,201),code=host.room.code;
  const guest=await f.call('POST',{op:'join',code,name:'Defender'});await f.launch(code,host.token);
  let state=empire();state.players[0].bot=false;
  state=applyAction(state,0,{type:'end'});
  const pioneer=state.units.find(u=>u.seat===1 && u.type==='settler');
  state=applyAction(state,1,{type:'found',unit:pioneer.id});
  state=applyAction(state,1,{type:'end'});
  const city=state.cities.find(c=>c.seat===1),map=getMap(state);
  const tile=map.neighbors(city.tile).find(id=>!['ocean','mountains'].includes(map.byId[id].terrain));
  city.hp=1;state.units.push({id:'relief',type:'melee',seat:0,tile,hp:100,maxHp:100,moves:2,maxMoves:2});
  f.sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?').run(JSON.stringify(state),code);
  let room=(await f.call('GET',{code},host.token)).room;
  room=(await f.call('POST',{op:'action',code,revision:room.revision,action:{type:'attack',unit:'relief',tile:city.tile}},host.token)).room;
  assert.equal(getCityCapacity(room.game,0).outputPercent,100);
  const decision=getCaptureDecision(room.game,0);
  assert.equal(decision.penaltyPercentAfterKeep,10);assert.ok(decision.canKeep);
  room=(await f.call('POST',{op:'action',code,revision:room.revision,action:{type:'resolveCapture',city:city.id,item:'keep'}},host.token)).room;
  assert.equal(getCityCapacity(room.game,0).outputPercent,90);
  assert.equal(room.game.cities.find(c=>c.id===city.id).seat,0);
  assert.equal(getCityCapacity((await f.call('GET',{code},guest.token)).room.game,0),null);
});
