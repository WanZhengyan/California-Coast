import {test} from 'node:test';
import assert from 'node:assert/strict';
import {createClassicGame} from './classic-game.js';
import {applyAction,getProductionOptions,getMap} from '../docs/rules.js';
import {revisionOf} from '../docs/works.js';
const fresh=()=>{const s=createClassicGame(['Pacific','Sierra']);s.players[0].civics=['publicWorks'];return s;};
const city=s=>s.cities.find(c=>c.seat===0);
const order=(s,type,item,extra={})=>applyAction(s,0,{type,city:city(s).id,item,...extra});
const cycle=s=>applyAction(applyAction(s,0,{type:'end'}),1,{type:'end'});
test('city owners explicitly replace a project with an optimistic revision',()=>{
 let s=order(fresh(),'produce','granary');
 assert.throws(()=>order(s,'switchProduction','builder',{expected:0}),/changed/);
 s=order(s,'switchProduction','builder',{expected:revisionOf(city(s))});
 assert.equal(city(s).queue.item,'builder');
 assert.throws(()=>order(s,'produce','granary'));
});
test('suspended work stays in the host city and resumes after saving',()=>{
 let s=cycle(order(fresh(),'produce','neighborhood')),n=city(s).queue.progress;
 s=order(s,'switchProduction','builder',{expected:revisionOf(city(s))});
 assert.equal(city(s).parkedProduction.neighborhood,n);
 s=order(JSON.parse(JSON.stringify(s)),'switchProduction','neighborhood',{expected:revisionOf(city(s))});
 assert.equal(city(s).queue.progress,n);
 assert.equal(city(s).parkedProduction.neighborhood,undefined);
});
import {getWonderSites} from '../docs/rules.js';
test('suspending a university returns its charter fee and releases its parcel',()=>{
 let s=fresh(); s.players[0].capital=20;s.players[0].civics=['charter'];
 const site=getWonderSites(s,city(s).id,'ucla')[0].id;
 s=order(s,'produce','ucla',{site});assert.equal(s.players[0].capital,15);
 s=order(s,'switchProduction','monument',{expected:revisionOf(city(s))});
 assert.equal(s.players[0].capital,20);assert(!s.wonderRegistry.ucla);
 assert(getWonderSites(s,city(s).id,'ucla').some(o=>o.id===site));
});
test('the advertised gold cost discounts completed work and excludes wonders',()=>{
 let s=cycle(order(fresh(),'produce','neighborhood'));s.players[0].capital=100;
 const opts=getProductionOptions(s,city(s).id,{replace:true}),q=city(s).queue;
 assert.equal(opts.find(o=>o.item==='neighborhood').gold,(q.required-q.progress)*4);
 assert(opts.find(o=>o.item==='neighborhood').buyEnabled);
 s.players[0].civics=['charter'];assert.match(getProductionOptions(s,city(s).id,{replace:true}).find(o=>o.item==='ucla').buyReason,/wonders/);
});
test('the owner’s completed technologies and civics set the same purchase rate for old buildings and units',()=>{
  const s=fresh(), c=city(s), owner=s.players[0];
  s.players[1].technologies=['radio'];
  owner.research='radio';
  c.queue={item:'granary',required:10,progress:4,site:c.tile};
  const offers=state=>getProductionOptions(state,c.id,{replace:true});
  for(const [era,rate,technologies,civics] of [
    ['frontier',4,[],[]],
    ['industrial',8,['steam'],[]],
    ['modern',14,[],['publicRadio']],
    ['future',22,['distributedInfrastructure'],[]]
  ]) {
    Object.assign(owner,{technologies,civics,capital:200});
    const view=campaignView(s,0);
    for(const state of [s,view]) {
      const quoted=offers(state);
      const granary=quoted.find(o=>o.item==='granary'),scout=quoted.find(o=>o.item==='scout');
      assert.equal(granary.purchaseEra,era);
      assert.equal(granary.gold,6*rate);
      assert.equal(scout.gold,scout.required*rate);
    }
    const offer=offers(view).find(o=>o.item==='granary');
    const bought=applyAction(s,0,draftOrder(c,offer,true));
    assert.equal(bought.players[0].capital,200-6*rate);
    assert.ok(city(bought).buildings.includes('granary'));
  }
});
test('parked work keeps its credit across eras and a stale quote cannot charge a higher price',()=>{
  const s=fresh(), c=city(s);
  c.parkedProduction={granary:4};
  s.players[0].capital=120;
  const quote=()=>getProductionOptions(s,c.id).find(o=>o.item==='granary');
  const frontier=quote(),draft=draftOrder(c,frontier,true);
  s.players[0].civics.push('conservation');
  const industrial=quote();
  assert.equal(industrial.gold,8*(industrial.required-4));
  assert.throws(()=>applyAction(s,0,draft),/purchase price changed/);
  assert.equal(s.players[0].capital,120);
  const html=orderReview(draftOrder(c,industrial,true),c,industrial,[],String);
  assert.ok(html.includes('<span>Industrial</span> · 8 <span>gold per production point</span>'));
  s.players[0].capital=industrial.gold-1;
  assert.equal(quote().buyEnabled,false);
  assert.throws(()=>applyAction(s,0,draftOrder(c,industrial,true)),/Not enough gold/);
  s.players[0].capital=industrial.gold;
  assert.equal(quote().buyEnabled,true);
  assert.equal(applyAction(s,0,draftOrder(c,industrial,true)).players[0].capital,0);
});
test('buying a building finishes immediately without advancing food, charging twice or accepting a stale quote',()=>{
 let s=fresh();s.players[0].capital=100;
 const quote=getProductionOptions(s,city(s).id).find(o=>o.item==='granary');
 const args={expected:0,gold:quote.gold},food=city(s).food;
 assert.throws(()=>order(s,'buyProduction','granary',{...args,gold:1}),/price/);
 const bought=order(s,'buyProduction','granary',args);
 assert.equal(bought.players[0].capital,100-quote.gold);assert.equal(city(bought).queue,null);
 assert.equal(city(bought).food,food);assert(city(bought).buildings.includes('granary'));
 assert.throws(()=>order(bought,'buyProduction','granary',args),/changed/);
 assert.equal(s.players[0].capital,100);
});
test('a blocked unit purchase leaves production and the treasury untouched',()=>{
 let s=fresh();s.players[0].capital=100;
 const c=city(s),map=getMap(s);
 for (const id of [c.tile,...map.neighbors(c.tile)]) s.units.push({id:'occupant'+id,type:'builder',seat:0,tile:id,hp:80,maxHp:80,moves:0});
 const quote=getProductionOptions(s,c.id).find(o=>o.item==='builder');
 assert.match(quote.buyReason,/deployment/);
 assert.throws(()=>order(s,'buyProduction','builder',{expected:0,gold:quote.gold}),/deployment/);
 assert.equal(s.players[0].capital,100);assert.equal(c.queue,null);
});
import {getProjectSites} from '../docs/rules.js';
test('ordinary construction selects a specific connected, non-resource city tile',()=>{
 const s=fresh(),c=city(s),map=getMap(s);
 const t=map.neighbors(c.tile).find(id=>map.byId[id].terrain==='urban'||map.byId[id].terrain==='plains');
 s.board[t]={owner:0,level:0,improvement:null};
 assert(getProjectSites(s,c.id,'granary').some(k=>k.id===t));
 assert.equal(order(s,'produce','granary',{site:t}).cities[0].queue.site,t);
 assert.throws(()=>order(s,'produce','granary',{site:'999,999'}),/construction tile/);
 s.board[t].resource='grain';assert(!getProjectSites(s,c.id,'granary').some(k=>k.id===t));
 assert.equal(order(s,'produce','granary').cities[0].queue.site,c.tile);
});
test('completed facilities retain their parcel and protect it from new construction',()=>{
 let s=fresh();const c=city(s),map=getMap(s);
 const t=map.neighbors(c.tile).find(id=>!['mountains','ocean'].includes(map.byId[id].terrain));
 s.board[t]={owner:0,level:0,improvement:null};s.players[0].capital=100;
 const price=getProductionOptions(s,c.id).find(o=>o.item==='granary').gold;
 s=order(s,'buyProduction','granary',{site:t,expected:0,gold:price});
 assert.equal(city(s).buildingSites.granary,t);assert.equal(s.board[t].facility,'granary');
 assert(!getProjectSites(s,c.id,'workshop').some(o=>o.id===t));s.players[0].civics=['charter'];
 assert(!getWonderSites(s,c.id,'ucla').some(o=>o.id===t));
});
import {campaignView} from '../docs/rules.js';
test('every available berth is selectable and the private map receives the owner’s harbor sites',()=>{
 let s=applyAction(fresh(),0,{type:'end'});const c=s.cities.find(x=>x.seat===1);
 const sites=getProjectSites(s,c.id,'harbor');
 assert(sites.length>=1);assert(sites.every(t=>t.terrain==='ocean'));
 const view=campaignView(s,1);assert.deepEqual(getProjectSites(view,c.id,'harbor').map(t=>t.id),sites.map(t=>t.id));
 const t=sites.at(-1).id;s=applyAction(s,1,{type:'produce',item:'harbor',city:c.id,site:t});
 const q=s.cities.find(x=>x.id===c.id).queue;assert.equal(q.portTile,t);assert.equal(q.site,t);
});
test('a rush keeps the chosen site and resumed work lowers the bill',()=>{
 let s=fresh();s.players[0].capital=120;
 s=cycle(order(s,'produce','neighborhood'));const c=city(s),q=c.queue;
 const quote=getProductionOptions(s,c.id,{replace:true}).find(o=>o.item===q.item);
 assert.throws(()=>order(s,'buyProduction',q.item,{gold:quote.gold,expected:revisionOf(c),site:'-1,-1'}),/construction tile/);
 const bought=order(s,'buyProduction',q.item,{expected:revisionOf(c),gold:quote.gold});
 assert.equal(city(bought).buildingSites.neighborhood,q.site);
 assert.equal(bought.players[0].capital,s.players[0].capital-quote.gold);
});
import {draftOrder,orderButtons,orderReview} from '../docs/work-orders.js';
test('production cards show both methods, quote and work at risk before an order',()=>{
 let s=cycle(order(fresh(),'produce','neighborhood'));s.players[0].capital=100;
 const c=city(s),o=getProductionOptions(s,c.id,{replace:true}).find(o=>o.item==='granary');
 const draft=draftOrder(c,o,true);
 assert.equal(draft.gold,o.gold);assert.equal(draft.expected,revisionOf(c));
 assert(orderButtons(o,true).includes('Buy with gold'));
 const html=orderReview(draft,c,o,getProjectSites(s,c.id,o.item),key=>key);
 assert(html.includes('Confirm purchase')&&html.includes('Work saved')&&html.includes('data-work-site'));
});
import {siteOrderAllowed} from '../docs/work-orders.js';
test('map selection checks the actual city, matching quote, legal hexes and active seat',()=>{
 const s=fresh(),c=city(s),o=getProductionOptions(s,c.id).find(x=>x.item==='granary'),sites=getProjectSites(s,c.id,o.item);
 const draft={...draftOrder(c,o,false),site:sites[0].id};
 assert(siteOrderAllowed(draft,c,o,sites,true));assert(!siteOrderAllowed(draft,c,o,sites,false));
 assert(!siteOrderAllowed({...draft,site:'-1,-1'},c,o,sites,true));
 assert(!siteOrderAllowed({...draft,expected:999},c,o,sites,true));
});
import {paintWorkSurvey} from '../docs/construction-art.js';
test('map selection contours draw only visible project sites',()=>{
 const drawn=[],ctx=new Proxy({},{get:()=>()=>{},set:()=>true});
 const byId=new Map([['a',{q:2,r:3}],['b',{q:5,r:5}]]);
 paintWorkSurvey(ctx,{byId,workSites:['a','b'],fog:{visible:new Set(['a'])}},1,(q,r)=>drawn.push([q,r]),()=>[0,0]);
 assert.deepEqual(drawn,[[2,3]]);
});
import {paintSiteBar} from '../docs/work-orders.js';
test('map order bar supports a keyboard tile choice, confirmation, cancellation and suited terrain',()=>{
 const s=fresh(),c=city(s),o={item:'ucla',label:'UCLA',enabled:true,kind:'building',turns:4,required:18},sites=[{id:'4,3',name:'City <A>',favored:true,terrain:'hills'}];
 const draft={...draftOrder(c,o,false),site:'4,3',university:true};const bar={dataset:{}};
 assert.ok(!orderButtons(o,true).includes('data-buy'));
 paintSiteBar(bar,draft,c,o,sites,true);
 for (const label of ['data-site-back','data-site-list','data-site-confirm','data-site-cancel','Terrain','Hills','Specialty terrain','&lt;A&gt;','data-model="ucla"','>4 turns<','>18<','Charter fee','5 <span>gold']) assert(bar.innerHTML.includes(label));
});
test('the selected campus review uses the current quote and queue without bypassing order checks',()=>{
 const s=order(fresh(),'produce','granary'),c=city(s),bar={dataset:{}};
 Object.assign(s.players[0],{capital:20,civics:['publicWorks','charter']});
 c.queue.progress=4;
 const option=getProductionOptions(s,c.id,{replace:true}).find(o=>o.item==='ucla');
 const sites=getProjectSites(s,c.id,option.item),draft={...draftOrder(c,option,false),university:true};
 paintSiteBar(bar,draft,c,option,sites,true);
 assert.doesNotMatch(bar.innerHTML,/data-site-details/);
 assert.match(bar.innerHTML,/data-site-confirm type="button" disabled/);
 draft.site=sites[0].id;
 paintSiteBar(bar,draft,c,option,sites,true);
 assert.match(bar.innerHTML,/data-site-details aria-expanded="false"/);
 assert.match(bar.innerHTML,/site-fee.*Charter fee.*5 <span>gold/);
 assert.match(bar.innerHTML,/site-saved.*4 \/ 10/);
 assert.doesNotMatch(bar.innerHTML,/data-site-confirm type="button" disabled/);
 c.queue.progress=6.5;
 paintSiteBar(bar,draft,c,{...option,grant:7},sites,true);
 assert.match(bar.innerHTML,/site-fee.*Charter fee.*7 <span>gold/);
 assert.match(bar.innerHTML,/site-saved.*6\.5 \/ 10/);
 assert.match(bar.innerHTML,/data-site-confirm type="button" disabled/);
 assert.equal(translate('Details','zh-CN'),'详情');
});
import {drawCivicBuilding,drawWorkInProgress} from '../docs/construction-art.js';
test('civic building and construction markers render separately from city flags',()=>{
 const strokes=[];const g=new Proxy({},{get:(_,k)=>(...args)=>strokes.push([k,...args]),set:()=>true});
 for(const id of ['granary','monument','workshop','neighborhood','walls','shipyard'])drawCivicBuilding(g,id,20,20,'#efe');
 drawWorkInProgress(g,10,15);assert.equal(strokes.filter(x=>x[0]==='save').length,7);
 assert(strokes.filter(x=>x[0]==='lineTo').length>60);
});
test('inspectable building and worksite data remains limited to observed ground',()=>{
 let s=fresh();const c=city(s);
 const target=getProjectSites(s,c.id,'granary').find(t=>t.id!==c.tile);
 assert(target);s.players[0].capital=120;
 const quote=getProductionOptions(s,c.id).find(o=>o.item==='granary');
 s=order(s,'buyProduction','granary',{site:target.id,expected:0,gold:quote.gold});
 assert.equal(campaignView(s,0).board[target.id].facility,'granary');
 const opponent=campaignView(s,1);if(!opponent.intel.visible.includes(target.id))assert.equal(opponent.board[target.id].facility,undefined);
});
import {translate} from '../docs/i18n.js';
test('Chinese construction prompts preserve costs, project carryover and placement rules',()=>{
 for(const k of ['Buy with gold','Confirm project change','Work saved if you switch','Choose a highlighted tile on the map.','Confirm site','Gold cost','Standard purchase rate. Select a project to see its gold quote after construction credit.','Current purchase rate','gold per production point','University wonders require city production.','No deployment tile is available. Move a unit before buying.'])assert.match(translate(k,'zh-CN'),/\p{Script=Han}/u,k);
});
test('old partially built city projects can be resumed, rushed and located without a migration',()=>{
 let s=fresh();const c=city(s);c.queue={item:'workshop',required:13,progress:5};s.players[0].capital=120;
 const o=getProductionOptions(s,c.id,{replace:true}).find(x=>x.item==='workshop');
 assert.equal(o.gold,32);
 s=order(s,'buyProduction','workshop',{expected:0,gold:o.gold});
 assert.equal(city(s).buildingSites.workshop,c.tile);
 assert.equal(s.players[0].capital,88);
});

test('the final review keeps the chosen illustration and quotes banked work or instant purchase',()=>{
 const s=fresh(),c=city(s);
 c.parkedProduction={scout:2};
 const o=getProductionOptions(s,c.id,{replace:true}).find(x=>x.item==='scout');
 const review=orderReview(draftOrder(c,o,false),c,o,[],String,'Explore & survey');
 for(const evidence of ['data-model="scout"','Explore &amp; survey','Estimated completion','>'+o.turns+' turn','Production remaining</dt><dd>'+(o.required-2),'Stored production</dt><dd>2 / '+o.required])assert.ok(review.includes(evidence),evidence);
 const purchase=orderReview(draftOrder(c,o,true),c,o,[],String);
 assert.ok(purchase.includes('Immediately') && purchase.includes('Gold cost</dt><dd>'+(o.required-2)+' × 4 = '+o.gold));
 assert.ok(!purchase.includes('Production remaining'));
 for(const phrase of ['Estimated completion','Immediately','Production remaining'])assert.match(translate(phrase,'zh-CN'),/\p{Script=Han}/u,phrase);
});
test('purchase review and map placement show the price calculation after stored work is credited',()=>{
  const s=fresh(), c=city(s);
  Object.assign(s.players[0],{technologies:['steam'],capital:100});
  for(const [stored,calculation] of [[0,'10 × 8 = 80'],[4,'6 × 8 = 48'],[7.95,'⌈2.05 × 8⌉ = 17']]) {
    c.parkedProduction={granary:stored};
    const option=getProductionOptions(s,c.id).find(o=>o.item==='granary');
    const sites=getProjectSites(s,c.id,'granary'),draft={...draftOrder(c,option,true),site:c.tile};
    const bar={dataset:{}};
    paintSiteBar(bar,draft,c,option,sites,true);
    for(const html of [orderReview(draft,c,option,sites,String),bar.innerHTML]) {
      assert.ok(html.includes('Gold cost</dt><dd>'+calculation+' <span>gold</span>'));
      assert.equal(html.includes('Stored production</dt><dd>'+stored+' / 10'),stored>0);
    }
  }
});

test('garrisoned city cards keep training available and show the disabled purchase price and reason before selection',()=>{
 const state=fresh(),town=city(state);
 state.players[0].capital=500;
 state.units=[{id:'city-guard',seat:0,tile:town.tile,type:'melee',moves:2,maxMoves:2,hp:100,maxHp:100}];
 for(const view of [state,campaignView(state,0)]){
   const quote=getProductionOptions(view,town.id,{replace:true}).find(o=>o.item==='scout');
   const controls=orderButtons(quote,true);
   assert.match(controls,/data-produce="scout"\s*><span>Train in city/);
   assert.ok(controls.includes('data-buy="scout" disabled aria-describedby="work-reason-scout-buy"'));
   assert.ok(controls.includes('<b>'+quote.gold+'</b>'));
   assert.ok(controls.includes('id="work-reason-scout-buy"'));
   assert.match(controls,/garrison before buying/);
   assert.match(translate(quote.buyReason,'zh-CN'),/驻军移出市中心/);
 }
});
