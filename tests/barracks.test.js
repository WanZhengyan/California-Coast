import assert from 'node:assert/strict';
import test from 'node:test';
import {createClassicGame} from './classic-game.js';
import {applyAction,campaignView,getCityYield,getMap,getPortSite,getProductionOptions,getProjectSites,UNIT_TYPES} from '../docs/rules.js';
import {cityReports} from '../docs/city-directory.js';
import {draftOrder,orderReview,trainingSummary} from '../docs/work-orders.js';
import {translate} from '../docs/i18n.js';

function opening() {
  const state=applyAction(createClassicGame(['West','Coast']),0,{type:'end'});
  state.players[1].capital=500;
  state.units=[];
  return state;
}
const city=s=>s.cities.find(c=>c.seat===1);
const offer=(s,item)=>getProductionOptions(s,city(s).id,{replace:true}).find(q=>q.item===item);
const order=(s,item,buy=false,extra={})=>applyAction(s,1,{...draftOrder(city(s),offer(s,item),buy),...extra});
const harvest=s=>applyAction(applyAction(s,1,{type:'end'}),0,{type:'end'});
function barracks() {
  const state=opening();
  state.players[1].technologies=['militaryEngineering'];
  const site=getProjectSites(state,city(state).id,'barracks')[0].id;
  return order(state,'barracks',true,{site});
}
function unit(id,type,tile,seat=1) {
  const stats=UNIT_TYPES[type];
  return {id,type,tile,seat,hp:stats.maxHp,maxHp:stats.maxHp,maxMoves:stats.moves,moves:0};
}

test('a city must learn Military Engineering and choose a vacant land parcel for its barracks',()=>{
  const s=opening(),c=city(s);
  assert.equal(offer(s,'barracks'),undefined);
  s.players[1].technologies=['militaryEngineering'];
  const sites=getProjectSites(s,c.id,'barracks');
  assert.ok(sites.length>=2);
  assert.ok(sites.every(site=>site.id!==c.tile && s.board[site.id].owner===1 && site.terrain!=='ocean'));
  assert.throws(()=>order(s,'barracks'),/construction tile/);
  assert.throws(()=>order(s,'barracks',true,{site:c.tile}),/construction tile/);
  const site=sites[1].id;
  let trained=order(s,'barracks',false,{site});
  assert.equal(city(trained).buildings.includes('barracks'),false);
  while(city(trained).queue) trained=harvest(trained);
  const purchased=order(s,'barracks',true,{site});
  for(const game of [trained,purchased]) {
    assert.equal(city(game).buildingSites.barracks,site);
    assert.equal(game.board[site].facility,'barracks');
    assert.equal(offer(game,'melee').deployment.origin,site);
  }
  assert.equal(s.players[1].capital-purchased.players[1].capital,64);
});

test('armed land and naval recruits earn an exact quarter bonus; cash, civilians and buildings use normal rates',()=>{
  const game=barracks(), c=city(game), base=getCityYield(game,c.id).production;
  c.buildings.push('harbor');
  c.portTile=getPortSite(game,c.id);
  game.players[1].technologies.push('radio');
  for(const item of ['melee','cutter','builder','workboat','signals','granary']){
    const q=offer(game,item), expected=UNIT_TYPES[item]?.strength>0 ? 1.25 : 1;
    assert.equal(q.productionRate,base*expected,item);
    assert.equal(q.gold,q.required*14,item);
    if (q.deployment) assert.equal(q.deployment.source,UNIT_TYPES[item].domain==='sea'?'harbor':expected>1?'barracks':'city');
  }
  const initial=offer(game,'melee'),queued=order(game,'melee'),after=harvest(queued);
  assert.equal(city(after).queue.progress,base*1.25);
  assert.ok(!Number.isInteger(city(after).queue.progress));
  const quote=offer(after,'melee');
  assert.equal(quote.gold,Math.ceil((initial.required-base*1.25)*14));
  assert.equal(quote.turns,cityReports(after,1)[0].turns);
  const parked=order(after,'builder');
  const resumed=order(JSON.parse(JSON.stringify(parked)),'melee');
  assert.equal(city(resumed).queue.progress,base*1.25);
  const markup=orderReview(draftOrder(c,initial,false),c,initial,[],String);
  assert.ok(markup.includes(base+' × 1.25 = '+base*1.25));
  assert.ok(trainingSummary(initial).includes(initial.deployment.tile));
  for(const label of ['Barracks','Barracks training +25%','Deployment tile','production / turn'])
    assert.match(translate(label,'zh-CN'),/\p{Script=Han}/u);
});

test('barracks overflow uses the same friendly stack rules on the quote, purchase and harvest',()=>{
  let s=opening();
  s.players[1].technologies=['militaryEngineering'];
  const map=getMap(s), center=city(s).tile;
  const nearby=new Set([center,...map.neighbors(center)]);
  const inner=getProjectSites(s,city(s).id,'barracks')[0].id;
  const site=map.neighbors(inner).find(id=>!nearby.has(id) && map.byId[id].terrain!=='ocean' && !map.byId[id].landmark);
  s.board[site]={...s.board[site],owner:1};
  s=order(s,'barracks',true,{site});
  const c=city(s);
  s.units.push(unit('cityGuard','melee',c.tile));
  assert.match(offer(s,'ranged').buyReason,/garrison/);
  assert.equal(offer(s,'ranged').deployment.tile,site);
  s.units=[];
  s.units.push(unit('crew','builder',site));
  const first=offer(s,'ranged'),draft=draftOrder(c,first,true);
  assert.equal(first.deployment.buyTile,site);
  const built=order(s,'ranged',true);
  assert.deepEqual(built.units.filter(u=>u.tile===site).map(u=>u.type).sort(),['builder','ranged']);
  s.units.push(unit('guard','melee',site));
  const overflow=offer(s,'ranged').deployment.buyTile;
  assert.ok(getMap(s).neighbors(site).includes(overflow));
  assert.deepEqual(offer(campaignView(s,1),'ranged').deployment,offer(s,'ranged').deployment);
  assert.throws(()=>applyAction(s,1,draft),/deployment tile changed/);
  const purchased=order(s,'ranged',true);
  assert.equal(purchased.units.find(u=>u.type==='ranged').tile,overflow);
  const queued=order(s,'ranged');
  city(queued).queue.progress=city(queued).queue.required;
  assert.equal(harvest(queued).units.find(u=>u.type==='ranged').tile,overflow);
  for(const tile of getMap(s).neighbors(site)) s.units.push(unit('block'+tile,'builder',tile,0));
  assert.equal(offer(s,'ranged').deployment.tile,null);
  const treasury=s.players[1].capital;
  assert.throws(()=>order(s,'ranged',true),/No deployment tile/);
  assert.equal(s.players[1].capital,treasury);
  const waiting=order(s,'ranged');
  city(waiting).queue.progress=city(waiting).queue.required;
  const blocked=harvest(waiting);
  assert.equal(city(blocked).queue.progress,city(blocked).queue.required);
  assert.equal(blocked.units.some(u=>u.type==='ranged'),false);
});

test('a temporary production festival scales for exactly its remaining harvest forecast',()=>{
  const s=barracks(),c=city(s);
  s.campaignVariety=1;c.festival='crafts';c.festivalHarvests=1;
  const plain=getCityYield({...s,campaignVariety:0},c.id).production;
  const rate=(plain+3)*1.25;
  const o=offer(s,'ranged');
  assert.equal(o.productionRate,rate);
  assert.equal(o.turns,1+Math.ceil((o.required-rate)/(plain*1.25)));
  const first=harvest(order(s,'ranged'));
  assert.equal(city(first).queue.progress,rate);
  assert.equal(city(first).festival,undefined);
});
