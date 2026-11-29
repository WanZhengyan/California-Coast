import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,applyAction,campaignView,getCivicOptions,getCityYield,getInfluenceIncomeSources,getPendingTurnTasks,getPopulationReport,getResearchOptions,getStats,migrateGame} from '../docs/rules.js';
import {FUTURE_CIVICS} from '../docs/future-civics.js';
import {FUTURE_TECH_IDS} from '../docs/victory-rules.js';
import {councilAgenda} from '../docs/assembly-plan.js';
import {councilTree} from '../docs/progression.js';
import {councilCourse,renderCouncilPath} from '../docs/council-path.js';
import {renderCouncilBrowser} from '../docs/research-catalog.js';
import {translate} from '../docs/i18n.js';

const ids=Object.keys(FUTURE_CIVICS);
const prices=[240,360,540,810,1215];
const pick=(state,item)=>applyAction(state,0,{type:'civic',item});
const preFuture=(state,seat=0)=>Object.keys(councilTree(state,'civic')).filter(item=>!ids.includes(item) && !state.players[seat].civics.includes(item));
function campaign(options={}) {
  return createGame([{name:'West',bot:true},{name:'East'}],'la',
    {seed:624101,difficulty:'normal',victoryMode:'standard',...options});
}

test('all five Future civics are sequential, bilingual, equally priced in historic and current pace, and available across victory modes',()=>{
  for(const victoryMode of ['standard','science','conquest'])for(const researchPace of [0,1,2]){
    const state=campaign({researchPace,victoryMode});
    const future=getCivicOptions(state,0).filter(o=>o.era==='future');
    assert.deepEqual(future.map(o=>o.item),ids);
    assert.deepEqual(future.map(o=>o.cost),prices);
    assert.deepEqual(future.map(o=>o.tier),[1,2,3,4,5]);
    assert.deepEqual(future[0].requires,researchPace===2?['researchEndowments','mobilization']:['exposition','mobilization']);
    for(const [i,option] of future.entries()){
      if(i)assert.deepEqual(option.requires,[ids[i-1]]);
      assert.ok(option.locked);
      assert.notEqual(translate(option.label,'zh-CN'),option.label);
      assert.notEqual(translate(option.description,'zh-CN'),option.description);
    }
  }
});

test('the current goal survives a save and appears on the Future civic tree and its prerequisite route',()=>{
  let state=campaign();state.players[0].civics.push(...preFuture(state));
  state=pick(state,ids[0]);
  const reopened=migrateGame(JSON.parse(JSON.stringify(state)));
  const options=getCivicOptions(campaignView(reopened,0),0);
  assert.equal(options.find(o=>o.active).item,ids[0]);
  assert.equal(reopened.players[0].culture,state.players[0].culture);
  const council={action:'civic',resource:'culture',options,balance:0,rate:getStats(state,0).cultureIncome,
    active:options.find(o=>o.active),completed:options.filter(o=>o.completed).length};
  const path=councilCourse(options,ids.at(-1),0);
  assert.deepEqual(path.steps.filter(o=>!o.completed).map(o=>o.item),ids);
  assert.equal(path.cost,prices.reduce((a,b)=>a+b,0));
  const goal=renderCouncilPath(council,ids.at(-1),true);
  const browser=renderCouncilBrowser(council,{mode:'all',era:'future',selected:ids[0]},
    {buildings:{},units:{},universities:{},policies:{},projects:{}},true);
  assert.ok(browser.includes('data-era="future"'));
  for(const id of ids){
    assert.ok(browser.includes('data-tree-inspect="'+id+'"'));
    assert.ok(goal.includes(FUTURE_CIVICS[id].name));
  }
  assert.equal(campaignView(reopened,1).players[0].civic ?? null,null);
});

test('the final civic spends only its posted culture on adoption and never ends the match; bot and turn prompts run out of civic choices',()=>{
  let state=campaign();
  const cities=state.cities.filter(c=>c.seat===0);
  assert.equal(cities.length,3);
  state.players[0].civics.push(...preFuture(state));
  const before=getStats(state,0);
  const reports=cities.map(c=>({yield:getCityYield(state,c.id),housing:getPopulationReport(state,c.id).housing}));
  state.players[0].culture=prices.reduce((a,b)=>a+b,0)+31;
  for(const [i,id] of ids.entries()){
    assert.ok(getPendingTurnTasks(state,0).some(t=>t.kind==='civics'));
    assert.equal(councilAgenda(campaignView(state,0),0),id);
    if(i+1<ids.length)assert.throws(()=>pick(state,ids[i+1]),/Requires/);
    const bank=state.players[0].culture;
    state=pick(state,id);
    assert.equal(state.players[0].culture,bank-prices[i]);
    assert.equal(state.players[0].civic,null);
    assert.ok(state.players[0].civics.includes(id));
    assert.equal(state.phase,'playing');
    assert.throws(()=>pick(state,id),/already completed/);
  }
  assert.equal(state.players[0].culture,31);
  assert.equal(state.log.filter(row=>row.type==='adoption' && ids.includes(row.item)).length,5);
  assert.equal(getPendingTurnTasks(state,0).some(t=>t.kind==='civics'),false);
  assert.equal(councilAgenda(campaignView(state,0),0),undefined);
  const after=getStats(state,0),n=cities.length,source=getInfluenceIncomeSources(state,0);
  assert.equal(after.capitalIncome-before.capitalIncome,20*n);
  assert.equal(after.influenceIncome-before.influenceIncome,12*n);
  assert.equal(after.scienceIncome-before.scienceIncome,8*n);
  assert.equal(after.cultureIncome-before.cultureIncome,8*n);
  assert.equal(source.participatoryBudgeting,12*n);
  assert.equal(Object.values(source).reduce((sum,v)=>sum+v,0),after.influenceIncome);
  const amounts=cities.map((c,i)=>{
    const declared=getCityYield(state,c.id),base=reports[i].yield;
    assert.equal(declared.food-base.food,2);
    assert.equal(declared.production-base.production,8);
    assert.equal(declared.capital-base.capital,20);
    assert.equal(declared.influence-base.influence,12);
    const pop=getPopulationReport(state,c.id);
    assert.equal(pop.housing-reports[i].housing,4);
    return {production:declared.production,food:pop.food+pop.surplus-(pop.food+pop.surplus>=pop.threshold?pop.threshold:0)};
  });
  for(const c of cities)state=applyAction(state,0,{type:'produce',city:c.id,item:'neighborhood'});
  const purse={...state.players[0]};
  state=applyAction(state,0,{type:'end'});
  for(const [field,rate] of [['culture','cultureIncome'],['science','scienceIncome'],['capital','capitalIncome'],['influence','influenceIncome']]){
    assert.equal(state.players[0][field]-purse[field],after[rate],field);
  }
  state.cities.filter(c=>c.seat===0).forEach((c,i)=>{
    assert.equal(c.food,amounts[i].food);
    assert.equal(c.queue.progress,amounts[i].production);
  });
});

test('a discovery and a civic finishing on the same harvest charge their prices first and begin paying council yields next harvest',()=>{
  let state=campaign();
  state.players[0].civics.push(...preFuture(state),...ids.slice(0,3));
  state.players[0].technologies.push('industry','mechanics');
  const research=getResearchOptions(state,0).find(o=>o.item==='steam');
  assert.ok(research.enabled);
  state=applyAction(state,0,{type:'research',item:research.item});
  state=pick(state,'knowledgeCommons');
  const before=getStats(state,0);
  assert.ok(research.cost>before.scienceIncome);
  state.players[0].science=research.cost-before.scienceIncome;
  state.players[0].culture=FUTURE_CIVICS.knowledgeCommons.cost-before.cultureIncome;
  state=applyAction(state,0,{type:'end'});
  assert.equal(state.players[0].science,0);
  assert.equal(state.players[0].culture,0);
  assert.equal(state.phase,'playing');
  assert.ok(state.players[0].technologies.includes(research.item));
  assert.ok(state.players[0].civics.includes('knowledgeCommons'));
  state=applyAction(state,1,{type:'end'});
  const after=getStats(state,0);
  state=applyAction(state,0,{type:'end'});
  assert.equal(state.players[0].science,after.scienceIncome);
  assert.equal(state.players[0].culture,after.cultureIncome);
});

test('reopening a save carries both council balances and active goals across the old final prices',()=>{
  let state=campaign();
  const player=state.players[0];
  player.technologies.push('rocketry',...FUTURE_TECH_IDS.slice(0,4));
  player.civics.push(...preFuture(state),...ids.slice(0,4));
  player.science=879;
  player.culture=679;
  state=applyAction(state,0,{type:'research',item:'interstellarNavigation'});
  state=pick(state,'participatoryBudgeting');
  const reload=game=>migrateGame(JSON.parse(JSON.stringify(game)));
  const before=getStats(state,0);
  state=reload(state);
  assert.equal(getResearchOptions(state,0).find(o=>o.active).remaining,2025-879);
  assert.equal(getCivicOptions(state,0).find(o=>o.active).remaining,1215-679);
  assert.deepEqual(getStats(state,0),before);
  state=applyAction(state,0,{type:'end'});
  assert.equal(state.phase,'playing');
  assert.equal(state.players[0].research,'interstellarNavigation');
  assert.equal(state.players[0].civic,'participatoryBudgeting');
  assert.equal(state.players[0].science,879+before.scienceIncome);
  assert.equal(state.players[0].culture,679+before.cultureIncome);
  assert.equal(state.players[0].civics.filter(id=>id==='knowledgeCommons').length,1);
  const settled=reload(state);
  assert.deepEqual(settled.players,state.players);
  assert.deepEqual(settled.log,state.log);
});

test('completed archives keep their original civic catalog and a historical score campaign keeps its win rules',()=>{
  const state=campaign({researchPace:1});
  delete state.futureCouncil;state.phase='finished';
  assert.equal(councilTree(state,'civic').climateCompacts,undefined);
  delete state.victoryMode;state.phase='playing';
  assert.equal(councilTree(migrateGame(state),'civic').climateCompacts,undefined);
});
