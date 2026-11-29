import assert from 'node:assert/strict';
import test from 'node:test';
import {applyAction,createGame,campaignView,getCityYield,getPopulationReport} from '../docs/rules.js';
import {cityProfilePage} from '../docs/city-profile.js';
import {cityTerritory} from '../docs/city-territory.js';

function capital(){
  const start=createGame([{civilization:'arroyo'}],'la',{seed:624101,practice:true});
  return applyAction(start,0,{type:'found',unit:start.units[0].id});
}
test('city accounts use the real local harvest and stay private to the owner',()=>{
  const state=capital(),view=campaignView(state,0),city=state.cities[0];
  const report=cityProfilePage(view,0,city.id);
  assert.ok(report.includes('Food grown</th><td>'+getCityYield(state,city.id).food));
  assert.ok(report.includes('Food consumed</th><td>-'+getPopulationReport(state,city.id).consumption));
  assert.equal(cityProfilePage(view,1,city.id),'');
});
test('a workforce profile locates worked land and accounts for every resident',()=>{
  const state=capital(),city=state.cities[0];
  const text=cityProfilePage(campaignView(state,0),0,city.id,'people');
  assert.match(text,/district workers and/);
  assert.match(text,/data-study-command="tile"/);
});
import {harvestCalendar} from '../docs/city-profile-growth.js';
test('constant-land harvest calendar grows and credits the same next harvest without touching the save',()=>{
  const state=capital(),city=state.cities[0];
  const before=JSON.stringify(state),rows=harvestCalendar(state,city);
  const actual=applyAction(state,0,{type:'end'}).cities[0];
  assert.equal(rows[0].food,actual.food);assert.equal(rows[0].population,actual.population);
  assert.ok(rows.at(-1).population>=rows[0].population);
  assert.equal(JSON.stringify(state),before);
});
test('workforce comparisons open a preview for each alternative while leaving the current focus intact',()=>{
  const state=capital(),c=state.cities[0];
  const html=cityProfilePage(state,0,c.id,'people');
  assert.equal((html.match(/data-study-command="focus"/g)||[]).length,3);
  assert.equal(c.focus||'balanced','balanced');
});
import {nextHire} from '../docs/city-profile-land.js';
test('the next workforce forecast identifies an actual additional employee',()=>{
  const state=capital(),c=state.cities[0],draft=nextHire(state,c);
  assert.ok(draft.job.workers>(draft.current.workedTiles.find(j=>j.id===draft.job.id)?.workers||0));
  assert.equal(draft.next.workedTiles.reduce((n,j)=>n+j.workers,0),c.population+1);
});
import {buildingReturns} from '../docs/city-profile-works.js';
test('a prospective granary agrees with the actual food and housing after construction',()=>{
  let state=capital();const c=state.cities[0],quote=buildingReturns(campaignView(state,0),c).find(r=>r.item==='granary');
  assert.equal(quote.changes.housing,2);assert.equal(quote.changes.food,2);
  const control={...state,cities:state.cities.map(c=>({...c,buildings:[...c.buildings,'granary']}))};
  assert.equal(getCityYield(control,c.id).food-getCityYield(state,c.id).food,quote.changes.food);
  assert.ok(!buildingReturns(state,c).some(r=>r.item==='academy'));
});
test('a partially finished order quotes the remaining gold and credits parked production',()=>{
  const state=capital(),c=state.cities[0];
  c.queue={item:'scout',progress:3,required:7};c.parkedProduction={builder:2};state.players[0].capital=100;
  const markup=cityProfilePage(state,0,c.id,'works');
  assert.match(markup,/Scout \(current\).*?3 \/ 7.*?<td>16<\/td><td>84/);
  assert.match(markup,/Builder \(paused\)/);
  assert.match(markup,/data-study-command="rush-quote"/);
});
import {cityDeposits} from '../docs/city-profile-land.js';
test('supply catchments distinguish active and damaged deposits and exclude foreign holdings',()=>{
  const state=capital(),c=state.cities[0],id=c.tile;
  Object.assign(state.board[id],{resource:'grain',improvement:'farm'});
  assert.equal(cityDeposits(state,c).find(r=>r.id===id).connected,true);
  state.board[id].pillaged=true;
  assert.equal(cityDeposits(state,c).find(r=>r.id===id).repair,true);
  state.board[id].owner=1;
  assert.ok(!cityDeposits(state,c).some(r=>r.id===id));
});
import {landmarkJobs} from '../docs/city-profile-land.js';
import {assignWorkforce} from '../docs/workforce.js';
test('landmark employment separates unrealized income and stacks actual adjacent landmark bonuses',()=>{
  const workforce=assignWorkforce({population:1},[
    {id:'a',name:'A',terrain:'plains',naturalWonders:['laBrea','topanga']},
    {id:'b',name:'B',terrain:'plains',naturalWonders:['laBrea']}]);
  const [a,b]=landmarkJobs(workforce);
  assert.deepEqual(a.premium,[0,1,3]);
  assert.equal(a.worked,true);assert.equal(b.worked,false);
  assert.deepEqual(workforce.yields,{food:3,production:1,science:3});
});
import {getCityExpansion} from '../docs/rules.js';
test('charter comparison locates the same parcel that an approved influence purchase actually claims',()=>{
  const state=capital(),c=state.cities[0];state.players[0].influence=16;c.borderProgress=2;
  const parcel=getCityExpansion(state,c.id).tile,html=cityProfilePage(campaignView(state,0),0,c.id,'land');
  assert.ok(html.includes(cityTerritory(state,c).length+' city tiles stay in sight even after units leave.'));
  assert.ok(html.includes('data-study-value="'+parcel+'"'));
  assert.match(html,/Border charter<\/th><td>Now<\/td><td>4/);
  const next=applyAction(state,0,{type:'charterBorder',city:c.id,tile:parcel});
  assert.equal(next.board[parcel].owner,0);assert.equal(next.cities[0].borderProgress,0);
});
import {festivalBudget} from '../docs/city-profile-civic.js';
test('market days compare their opening fee against income and never deduct it a second time',()=>{
  const state=capital(),c=state.cities[0];c.population=2;c.food=9;
  state.players[0].civics.push('charter');state.players[0].capital=20;
  const row=festivalBudget(state,c).find(r=>r.option.id==='market');
  assert.equal(row.gold,7);assert.equal(row.influence,3);assert.equal(row.food,-4);
  const next=applyAction(state,0,{type:'cityFestival',city:c.id,item:'market'});
  const active=festivalBudget(next,next.cities[0])[0];assert.equal(active.gold,15);
  assert.equal(next.players[0].capital,12);assert.equal(active.food,0);
  const after=applyAction(next,0,{type:'end'});assert.equal(festivalBudget(after,after.cities[0])[0].gold,10);
});
test('charters plan prerequisite buildings before signing and show only the permanent return once signed',()=>{
  const state=capital(),c=state.cities[0];c.population=2;state.players[0].capital=40;
  assert.match(cityProfilePage(state,0,c.id,'civic'),/Plan Granary/i);
  c.buildings.push('monument');
  assert.match(cityProfilePage(state,0,c.id,'civic'),/data-study-command="charter" data-study-value="merchants"/);
  const next=applyAction(state,0,{type:'cityCharter',city:c.id,item:'merchants'});
  const result=cityProfilePage(next,0,c.id,'civic');
  assert.match(result,/In force/);assert.doesNotMatch(result,/Machinists/);assert.equal(next.players[0].capital,22);
});
import {municipalHistory} from '../docs/city-profile-records.js';
test('the city journal includes its founding and purchase receipt without exposing other owners or cities',()=>{
  const state=capital(),c=state.cities[0];
  state.log.push({round:2,seat:1,type:'produce',city:c.id,text:'secret rival'},
    {round:2,seat:0,type:'found',city:'another',tile:c.tile,text:'another city'},
    {round:2,seat:0,type:'purchase',city:c.id,item:'scout',gold:12,text:'<receipt>'});
  assert.deepEqual(municipalHistory(state,c).map(r=>r.type),['purchase','found']);
  const html=cityProfilePage(state,0,c.id,'history');
  assert.match(html,/12 gold spent/);assert.match(html,/&lt;receipt&gt;/);assert.doesNotMatch(html,/secret rival|another city/);
});
import {cityComparison} from '../docs/city-profile-comparison.js';
test('city comparisons use the selected baseline and exclude rivals, including from selection commands',()=>{
  const state=capital(),c=state.cities[0];
  const second={...c,id:'other',name:'Another <city>',buildings:['workshop'],population:2};
  const enemy={...second,id:'enemy',seat:1,name:'Hidden camp'};
  state.cities.push(second,enemy);
  const report=cityComparison(state,c);
  assert.equal(report.length,2);assert.equal(report[0].productionDelta,0);
  assert.equal(report[1].productionDelta,-cityComparison(state,second)[1].productionDelta);
  const html=cityProfilePage(state,0,c.id,'comparison');
  assert.match(html,/data-study-command="compare-city" data-study-value="other"/);
  assert.match(html,/Another &lt;city&gt;/);assert.doesNotMatch(html,/Hidden camp|enemy/);
});
import {productionCard,settlerPopulationCard} from '../docs/settler-population-card.js';
import {orderButtons} from '../docs/work-orders.js';
import {getProductionOptions} from '../docs/rules.js';
test('production lists a named bilingual city-specific lock and two disabled buttons below five residents',()=>{
  const state=capital(),c=state.cities[0];c.name='Oak <Park>';state.players[0].capital=200;
  for(const population of [1,2,3,4,5]){
    c.population=population;
    const quote=getProductionOptions(state,c.id,{replace:true}).find(o=>o.item==='settler');
    const en=settlerPopulationCard(state,c,'settler','en'),zh=settlerPopulationCard(state,c,'settler','zh-CN');
    const controls=orderButtons(quote,true,getPopulationReport(state,c.id));
    const rendered=productionCard({item:quote.item,icon:'',name:quote.label,description:'',timing:'',controls,lock:en});
    if(population<5){
      assert.match(rendered,/data-project="settler" data-population-locked/);
      assert.ok(rendered.indexOf('Locked · population requirement')<rendered.indexOf('data-produce="settler"'));
      assert.ok(en.includes('Oak &lt;Park&gt; has '+population+' of 5 residents'));
      assert.ok(zh.includes('已锁定'));assert.ok(zh.includes('再增加 '+(5-population)+' 名居民'));
      assert.equal(quote.enabled,false);assert.equal(quote.buyEnabled,false);
      assert.equal((orderButtons(quote,true,getPopulationReport(state,c.id)).match(/ disabled /g)||[]).length,2);
    }else{
      assert.doesNotMatch(rendered,/data-population-locked/);
      assert.equal(en,'');assert.equal(zh,'');assert.equal(quote.enabled,true);assert.equal(quote.buyEnabled,true);
      const next=applyAction(state,0,{type:'buyProduction',item:'settler',city:c.id,gold:quote.gold,expected:0});
      assert.equal(next.cities[0].population,4);
      assert.ok(cityProfilePage(state,0,c.id,'growth').includes('After deployment</th><td>4</td><td>'+getPopulationReport(next,c.id).surplus));
    }
  }
});
