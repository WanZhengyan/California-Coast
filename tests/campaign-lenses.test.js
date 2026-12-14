import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,campaignView,createGame,getMap} from '../docs/rules.js';
import {surveyLayer} from '../docs/campaign-lenses.js';
const fresh=()=>createGame([{name:'Planner',civilization:'arroyo'}],'la',{seed:624101,practice:true});
function capital(){
  const start=fresh();return applyAction(start,0,{type:'found',unit:start.units[0].id});
}
test('a survey paints only projected memories, separating current sight and uncharted hexes',()=>{
  const raw=fresh(),state=campaignView(raw,0),tile=state.intel.visible[0];
  assert.equal(surveyLayer(raw,0,'survey').size,0);
  assert.equal(surveyLayer(state,1,'survey').size,0);
  const visible=surveyLayer(state,0,'survey');
  assert.equal(visible.get(tile).band,0);
  assert.equal(visible.size,state.intel.explored.length);
  const memory={...state,intel:{...state.intel,visible:[]}};
  assert.equal(surveyLayer(memory,0,'survey').get(tile).band,1);
});

test('potential quotes the food, production and science of a real eligible job',async()=>{
  const {getCitizenWorkforce}=await import('../docs/rules.js'),s=campaignView(capital(),0);
  const rows=surveyLayer(s,0,'land'),work=getCitizenWorkforce(s,s.cities[0].id);
  assert.ok(work.eligibleTiles.length);
  for(const job of work.eligibleTiles)assert.equal(rows.get(job.id).rank,job.output.reduce((a,b)=>a+b,0));
});

test('work assignments agree with current city workforce and do not list rival cities',async()=>{
  const {getCitizenWorkforce}=await import('../docs/rules.js'),s=campaignView(capital(),0),c=s.cities[0];
  const rows=surveyLayer(s,0,'jobs'),work=getCitizenWorkforce(s,c.id);
  assert.equal(rows.get(c.tile).band,0);
  assert.deepEqual([...rows].filter(([,r])=>r.band===2).map(([id])=>id).sort(),work.workedTiles.filter(j=>!j.specialist).map(j=>j.id).sort());
});

test('three alternate focus maps show exact marginal yields without changing an order',async()=>{
  const {getCitizenWorkforce}=await import('../docs/rules.js'),s=campaignView(capital(),0),c=s.cities[0],snap=JSON.stringify(s);
  for(const focus of ['food','industry','science']){
    const projected=getCitizenWorkforce(s,c.id,focus),active=getCitizenWorkforce(s,c.id);
    const next=surveyLayer(s,0,'focus-'+focus),gain=['food','production','science'].reduce((a,k)=>a+Math.abs(projected.yields[k]-active.yields[k]),0);
    assert.equal(next.get(c.tile).rank,gain);
  } assert.equal(JSON.stringify(s),snap);
});

test('supply map hides unsurveyed resources and names the matching site improvement',()=>{
  const s=campaignView(capital(),0),id=s.cities[0].tile;
  s.board[id]={...s.board[id],owner:0,resource:'iron',improvement:null};
  assert.match(surveyLayer(s,0,'supply').get(id).en,/Mine/);
  s.board[id].improvement='mine';
  assert.match(surveyLayer(s,0,'supply').get(id).en,/1 good/);
  assert.equal(surveyLayer(campaignView(fresh(),0),0,'supply').size,0);
});

test('city frontier marks the authoritative next annexation and quotes influence and wait',async()=>{
  const {getCityExpansions,getBorderCharter}=await import('../docs/rules.js'),s=campaignView(capital(),0),c=s.cities[0];
  const report=getCityExpansions(s,0).get(c.id),quote=getBorderCharter(s,0,c.id);
  assert.ok(report.tile);
  const row=surveyLayer(s,0,'borders').get(report.tile);
  assert.equal(row.band,quote.enabled?2:1);assert.ok(row.en.includes(report.turns+' turns'));
  assert.ok(row.en.includes(quote.cost+' influence'));
});

test('reconnaissance maps real scout destinations with the exact new-hex count',async()=>{
  const {getUnitOptions}=await import('../docs/rules.js'),{scoutingRoutes}=await import('../docs/scout-routes.js');
  let raw=capital();raw=applyAction(raw,0,{type:'produce',city:raw.cities[0].id,item:'scout'});
  while(!raw.units.some(u=>u.type==='scout') && raw.round<12)raw=applyAction(raw,0,{type:'end'});
  const s=campaignView(raw,0),u=s.units.find(u=>u.type==='scout'),routes=scoutingRoutes(s,u,getUnitOptions(s,u.id).moves),rows=surveyLayer(s,0,'recon');
  assert.ok(routes.length);assert.equal(rows.size,routes.length);
  routes.forEach(r=>assert.equal(rows.get(r.tile).rank,r.newHexes));
});

test('water links trace only charted water and never disclose isolated waters beyond fog',()=>{
  const s=campaignView(capital(),0),map=getMap(s),water=map.tiles.filter(t=>t.terrain==='ocean');
  const first=water.find(t=>map.neighbors(t.id).some(n=>map.byId[n].terrain==='ocean'));
  const near=map.neighbors(first.id).find(n=>map.byId[n].terrain==='ocean'),far=water.find(t=>t.id!==first.id && t.id!==near && !map.neighbors(near).includes(t.id) && !map.neighbors(first.id).includes(t.id));
  s.intel.explored=[first.id,near,far.id];s.cities[0].portTile=first.id;
  const rows=surveyLayer(s,0,'water');assert.equal(rows.size,3);assert.equal(rows.get(first.id).band,0);
  assert.match(rows.get(near).en,/1 water hexes/);assert.equal(rows.get(far.id).band,3);
});

test('campus survey uses the researched school and authoritative specialty terrain',async()=>{
  const {getWonderSites,hexDistance}=await import('../docs/rules.js'),raw=capital(),c=raw.cities[0];
  for(const tile of getMap(raw).tiles)if(hexDistance(tile.id,c.tile)<=2 && !['ocean','mountains'].includes(tile.terrain))raw.board[tile.id]={owner:0,level:0};
  assert.equal(surveyLayer(campaignView(raw,0),0,'campus').size,0);
  raw.players[0].technologies=['industry'];raw.players[0].capital=100;
  const s=campaignView(raw,0),sites=getWonderSites(s,c.id,'stanford'),rows=surveyLayer(s,0,'campus');
  assert.ok(sites.length);sites.forEach(site=>{
    assert.equal(rows.get(site.id).band,Number(site.favored));assert.match(rows.get(site.id).en,/Stanford/);
  });
});

test('food relief distinguishes housing, starvation and readiness to recruit a settler',async()=>{
  const {getPopulationReport}=await import('../docs/rules.js'),s=campaignView(capital(),0),c=s.cities[0];
  const base=surveyLayer(s,0,'growth').get(c.tile);assert.match(base.en,/more residents/);
  c.population=40;c.food=0;
  const f=getPopulationReport(s,c.id),short=surveyLayer(s,0,'growth').get(c.tile);
  assert.equal(short.band,3);assert.match(short.en,/Can sponsor a settler/);
  assert.ok(short.en.includes('Resident lost in '+f.starvationTurns+' turns.'));
});

test('works register places an active order and a completed building at their campaign sites',()=>{
  const raw=capital(),city=raw.cities[0],ordered=applyAction(raw,0,{type:'produce',city:city.id,item:'granary'}),s=campaignView(ordered,0),c=s.cities[0];
  const site=c.queue.site || c.tile;assert.match(surveyLayer(s,0,'works').get(site).en,/Granary.*production/);
  c.queue=null;c.buildings=['granary'];c.buildingSites={granary:site};
  assert.match(surveyLayer(s,0,'works').get(site).en,/Granary operating/);
});

test('medical service maps capped healing and removes the rest bonus when no movement remains',()=>{
  const s=campaignView(capital(),0),c=s.cities[0];
  const unit={id:'survivor',type:'melee',seat:0,tile:c.tile,hp:30,maxHp:100,maxMoves:2,moves:2};s.units=[unit];
  const row=surveyLayer(s,0,'recovery').get(c.tile);assert.equal(row.rank,16);assert.equal(row.band,3);
  unit.moves=0;assert.equal(surveyLayer(s,0,'recovery').get(c.tile).rank,12);
  unit.hp=99;assert.equal(surveyLayer(s,0,'recovery').get(c.tile).rank,1);
  unit.hp=100;assert.equal(surveyLayer(s,0,'recovery').size,0);
});

test('station routes separate available exchanges from visits already redeemed by this seat',()=>{
  const s=campaignView(capital(),0),tile=s.cities[0].tile;s.campaignVariety=1;s.board[tile].fieldStation='post';
  assert.match(surveyLayer(s,0,'stations').get(tile).en,/Bring a scout.*8 gold/);
  s.units=[{id:'s',tile,seat:0,type:'scout',moves:1,hp:50,maxHp:50}];
  assert.equal(surveyLayer(s,0,'stations').get(tile).band,2);
  s.players[0].stationVisits=[tile];
  assert.equal(surveyLayer(s,0,'stations').get(tile).band,3);
  assert.doesNotMatch(surveyLayer(s,0,'stations').get(tile).en,/8 gold/);
});

test('lens finder ranks actionable records, filters bilingual text, and orders by selected parcel distance',async()=>{
  const {findLensSites}=await import('../docs/lens-finder.js'),s=campaignView(capital(),0),map=getMap(s),[first,second]=s.intel.visible;
  const rows=new Map([[first,{en:'Université campus',zh:'大学',rank:1}],[second,{en:'Port campus',zh:'港口',rank:9}]]);
  assert.deepEqual(findLensSites(rows,map,'campus').map(s=>s.id),[second,first]);
  assert.deepEqual(findLensSites(rows,map,'universite').map(s=>s.id),[first]);
  assert.deepEqual(findLensSites(rows,map,'港口').map(s=>s.id),[second]);
  assert.deepEqual(findLensSites(rows,map,'','distance',first).map(s=>s.id),[first,second]);
  assert.deepEqual(findLensSites(rows,map,'nonsense'),[]);
});

test('pinned parcels cannot reveal concealed names or a different seat’s records',async()=>{
  const {lensParcel}=await import('../docs/campaign-lenses.js'),s=campaignView(capital(),0),rows=surveyLayer(s,0,'survey');
  const known=s.intel.explored[0],unknown=getMap(s).tiles.find(t=>!s.intel.explored.includes(t.id)).id;
  rows.set(unknown,{en:'concealed name'});assert.equal(lensParcel(s,0,rows,unknown),null);
  assert.equal(lensParcel(s,1,rows,known),null);assert.equal(lensParcel(s,0,rows,known).row,rows.get(known));
  assert.equal(lensParcel(s,0,new Map(),known).row,null);
});

test('HUD lens controls locate a charted site, compare two observations, and clear private pins on seat changes',async()=>{
  const {mountCampaignLenses}=await import('../docs/campaign-lenses.js');
  class Control {
    constructor(tag){this.tag=tag;this.children=[];this.attrs={};this.style={};this.classList={toggle(){}};this.value='';}
    append(...nodes){this.children.push(...nodes);}
    prepend(node){this.children.unshift(node);}
    after(node){this.sibling=node;}
    replaceChildren(...nodes){this.children=nodes;}
    setAttribute(key,value){this.attrs[key]=value;}
    get all(){return this.children.filter(c=>typeof c==='object').flatMap(c=>[c,...c.all]);}
  }
  const previous=globalThis.document;globalThis.document={createElement:tag=>new Control(tag)};
  try{
    let state=campaignView(capital(),0),seat=0,selection=state.intel.visible[0],model,inspections=0;
    const menu=new Control('div'),details=new Control('div');
    const draw=()=>{model=update(state,seat,selection,'room');},locate=id=>{selection=id;draw();};
    const update=mountCampaignLenses(menu,details,draw,locate,()=>inspections++);draw();
    const picker=menu.all.find(c=>c.tag==='select');picker.value='survey';picker.onchange();
    assert.equal(inspections,1);assert.ok(model.rows.size);
    const actions=details.sibling.all.filter(c=>c.tag==='button');
    actions[0].onclick();assert.equal(model.anchor,selection);
    const finder=menu.all.find(c=>c.tag==='details');finder.open=true;finder.ontoggle();
    const match=menu.all.find(c=>c.className==='lens-matches');assert.ok(match.children.length>1);
    const old=selection;
    match.children.find(c=>!c.children[0].textContent.endsWith(' · '+old)).onclick();
    assert.notEqual(selection,old);assert.equal(model.anchor,old);
    const columns=details.sibling.all.find(c=>c.className==='lens-comparison');assert.equal(columns.children.length,2);
    actions[1].onclick();assert.equal(model.anchor,null);assert.equal(columns.children.length,1);
    actions[0].onclick();seat=1;state={...state,intel:{...state.intel,seat:1}};draw();assert.equal(model,null);
    picker.value='survey';picker.onchange();assert.equal(model.anchor,null);
  } finally {if(previous)globalThis.document=previous;else delete globalThis.document;}
});
