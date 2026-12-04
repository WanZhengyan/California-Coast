import assert from 'node:assert/strict';
import test from 'node:test';
import {createClassicGame} from './classic-game.js';
import {applyAction,BUILDINGS,campaignView,getConstructionCost,getMap,getProductionOptions,getWonderSites,hexDistance,migrateGame,UNIT_TYPES} from '../docs/rules.js';
import {SCIENCE_PROJECT} from '../docs/victory-rules.js';
import {draftOrder,orderReview,siteOrderAllowed} from '../docs/work-orders.js';

function opening() {
  const state=createClassicGame(['Coast','Valley']);
  Object.assign(state.players[0],{capital:600,technologies:['industry'],civics:['charter']});
  return state;
}

function foundCity(state,seat=0) {
  const map=getMap(state);
  const target=map.tiles.find(tile=>state.board[tile.id].owner===null &&
    ['plains','hills','coast','urban','forest'].includes(tile.terrain) &&
    state.cities.every(city=>hexDistance(city.tile,tile.id)>=3) &&
    !state.units.some(unit=>unit.tile===tile.id));
  assert.ok(target);
  const id='founder-'+state.cities.length;
  const staged={...state,units:[...state.units,{id,seat,type:'settler',tile:target.id,moves:2,maxMoves:2,hp:70,maxHp:70}]};
  return applyAction(staged,seat,{type:'found',unit:id});
}
const offer=(s,c,item)=>getProductionOptions(s,c.id,{replace:true}).find(o=>o.item===item);

test('the same empire-wide percentage reaches every city, all buildings and wonders, with no unit surcharge',()=>{
  const one=opening(),two=foundCity(one),three=foundCity(two);
  for(const [state,extraCities] of [[one,0],[two,1],[three,2]]) {
    const view=campaignView(state,0);
    for(const item of Object.keys(BUILDINGS)){
      const def=BUILDINGS[item];
      const actual=getConstructionCost(state,0,item);
      const expected={baseRequired:def.required,required:Math.ceil(def.required*(10+extraCities)/10),empireSurcharge:10*extraCities,grant:Math.ceil((def.grant || 0)*(10+extraCities)/10)};
      if(def.purchaseBase) expected.purchaseBasis=Math.ceil(def.purchaseBase*(10+extraCities)/10);
      assert.deepEqual(actual,expected,item);
      assert.deepEqual(getConstructionCost(view,0,item),expected,item);
    }
    for(const item of [...Object.keys(UNIT_TYPES),SCIENCE_PROJECT.id]){
      const base=UNIT_TYPES[item]?.required ?? SCIENCE_PROJECT.required;
      assert.deepEqual(getConstructionCost(view,0,item),{baseRequired:base,required:base,empireSurcharge:0,grant:0},item);
    }
    for(const city of state.cities.filter(c=>c.seat===0)) {
      const o=offer(view,city,'workshop');
      assert.equal(o.required,[13,15,16][extraCities]);
      assert.equal(o.gold,4*o.required);
    }
    assert.equal(getConstructionCost(state,1,'granary').required,10);
    assert.equal(getConstructionCost(view,1,'granary'),null);
  }
});

test('founding a city adjusts an active project immediately and rejects old production and purchase confirmations',()=>{
  let state=opening();
  const city=state.cities[0],initial=offer(state,city,'workshop');
  state=applyAction(state,0,draftOrder(city,initial,false));
  const active=state.cities[0];
  active.queue.progress=5;
  const priorBuy=draftOrder(active,offer(state,active,'workshop'),true);
  const priorSwitch={...draftOrder(active,offer(state,active,'granary'),false),site:active.tile};
  const expanded=foundCity(state),host=expanded.cities[0];
  assert.deepEqual([host.queue.baseRequired,host.queue.required,host.queue.progress],[13,15,5]);
  const price=offer(expanded,host,'workshop');
  assert.equal(price.gold,40);
  const next=offer(expanded,host,'granary');
  assert.equal(siteOrderAllowed(priorSwitch,host,next,[{id:host.tile}],true),false);
  for(const draft of [priorBuy,priorSwitch])assert.throws(()=>applyAction(expanded,0,draft),/costs changed/);
  const review=orderReview(draftOrder(host,price,true),host,price,[],String);
  assert.match(review,/13 × 110% → 15/);
  assert.match(review,/10 × 4 = 40/);
  const bought=applyAction(expanded,0,draftOrder(host,price,true));
  assert.equal(bought.players[0].capital,expanded.players[0].capital-40);
  assert.ok(bought.cities[0].buildings.includes('workshop'));
});

test('historic building investment and its base survive expansion, suspension, reload and contraction once',()=>{
  let state=opening();
  const city=state.cities[0];
  city.queue={item:'workshop',required:12,progress:6};
  state=foundCity(state);
  assert.equal(state.cities[0].queue.required,14);
  const switchTo=(game,item)=>applyAction(game,0,draftOrder(game.cities[0],offer(game,game.cities[0],item),false));
  state=switchTo(state,'builder');
  assert.equal(state.cities[0].parkedProduction.workshop,6);
  state=migrateGame(JSON.parse(JSON.stringify(state)));
  const paused=offer(state,city,'workshop');
  assert.deepEqual([paused.required,paused.saved,paused.gold],[14,6,32]);
  state=switchTo(state,'workshop');
  assert.deepEqual([state.cities[0].queue.baseRequired,state.cities[0].queue.progress],[12,6]);
  const settlement=state.cities.find(c=>c.seat===0 && c.id!==city.id);
  settlement.seat=1;
  state=migrateGame(JSON.parse(JSON.stringify(state)));
  assert.equal(state.cities[0].queue.required,12);
  assert.equal(offer(state,city,'workshop').gold,24);
  assert.deepEqual(migrateGame(state).cities,state.cities);
});

test('a charter deposit refunds the amount paid even after the city count rises, and a new contract uses the current fee',()=>{
  let state=opening();
  const city=state.cities[0],site=getWonderSites(state,city.id,'ucla')[0].id;
  const order=(game,item,site)=>applyAction(game,0,{...draftOrder(game.cities[0],offer(game,game.cities[0],item),false),site});
  state=order(state,'ucla',site);
  state=foundCity(state);
  assert.deepEqual([state.players[0].capital,state.cities[0].queue.required,state.cities[0].queue.grant],[595,20,5]);
  state=order(state,'builder');
  assert.equal(state.players[0].capital,600);
  assert.equal(offer(state,city,'ucla').grant,6);
  assert.match(offer(state,city,'ucla').buyReason,/require city production/);
  state=order(state,'ucla',site);
  assert.deepEqual([state.players[0].capital,state.cities[0].queue.grant],[594,6]);
});

test('each era raises the gold cost per outstanding point for civilians and buildings, including Future',()=>{
  const s=foundCity(opening()),city=s.cities[0];
  city.queue={item:'workshop',baseRequired:13,required:15,progress:5};
  for (const [known,era,rate] of [[[],'frontier',4],[['steam'],'industrial',8],[['radio'],'modern',14],[['distributedInfrastructure'],'future',22]]) {
    s.players[0].technologies=['industry',...known];
    const shop=offer(s,city,'workshop'),builder=offer(s,city,'builder');
    assert.equal(shop.purchaseEra,era);
    assert.equal(shop.gold,10*rate);
    assert.equal(builder.gold,UNIT_TYPES.builder.required*rate);
  }
});

test('keeping or razing a city instantly reprices both civilizations’ other projects without erasing work',()=>{
  let s=opening();
  s=applyAction(s,0,{type:'end'});
  s=foundCity(s,1);
  s=applyAction(s,1,{type:'end'});
  const home=s.cities.find(city=>city.seat===0),defender=s.cities.find(city=>city.seat===1);
  const annex=s.cities.find(city=>city.seat===1 && city.id!==defender.id);
  home.queue={item:'granary',required:10,baseRequired:10,progress:6};
  defender.queue={item:'granary',required:11,baseRequired:10,progress:4};
  annex.hp=1;
  const map=getMap(s),approach=map.neighbors(annex.tile).find(id=>!['mountains','ocean'].includes(map.byId[id].terrain));
  s.units.push({id:'siege',type:'melee',seat:0,tile:approach,hp:100,maxHp:100,moves:2,maxMoves:2});
  const pending=applyAction(s,0,{type:'attack',unit:'siege',tile:annex.tile});
  assert.equal(pending.players[0].pendingCapture.city,annex.id);
  for(const [item,required] of [['keep',11],['raze',10]]){
    const settled=applyAction(pending,0,{type:'resolveCapture',city:annex.id,item});
    const ourQueue=settled.cities.find(c=>c.id===home.id).queue,theirQueue=settled.cities.find(c=>c.id===defender.id).queue;
    assert.deepEqual([ourQueue.progress,ourQueue.required],[6,required]);
    assert.deepEqual([theirQueue.progress,theirQueue.required],[4,10]);
    assert.equal(offer(settled,home,'granary').gold,4*(required-6));
  }
});

test('a cost reduction below invested work completes on the next harvest without charging more gold',()=>{
  let state=opening();
  const city=state.cities[0];
  // A historic pre-contraction snapshot still describes the bigger empire.
  city.queue={item:'granary',baseRequired:10,required:11,progress:10.5,site:city.tile};
  state=migrateGame(state);
  const option=offer(state,city,'granary');
  assert.deepEqual([state.cities[0].queue.progress,option.required,option.gold,option.turns],[10.5,10,0,1]);
  assert.equal(option.buyEnabled,false);
  assert.match(option.buyReason,/ready for completion/);
  const completed=applyAction(state,0,{type:'end'});
  assert.ok(completed.cities[0].buildings.includes('granary'));
  assert.equal(completed.cities[0].queue,null);
});
