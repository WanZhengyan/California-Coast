import assert from 'node:assert/strict';
import test from 'node:test';
import {applyAction,campaignView,createGame,getCityCapacity,getCivicOptions,getMap,getResearchOptions,getSettlementAssessment,getUnitOptions,hexDistance,migrateGame} from '../docs/rules.js';
import {CITY_CAPACITY_ERAS,CITY_CAPACITY_REASON} from '../docs/city-capacity.js';
import {FUTURE_TECH_IDS} from '../docs/victory-rules.js';
import {galleryGame} from '../lib/room-gallery.js';
import {translate} from '../docs/i18n.js';

test('city limits derive from era and cumulative individual completed projects in every selectable mode',()=>{
  for(const victoryMode of ['standard','conquest','science']){
    for(const researchPace of [0,2]){
      const s=createGame(['West','East'],'la',{victoryMode,researchPace,seed:781});
      const p=s.players[0];
      assert.deepEqual(getCityCapacity(s,0),{era:'frontier',base:5,technologyBonus:0,civicBonus:0,limit:5,used:0,remaining:5});
      for(const [era,rule] of Object.entries(CITY_CAPACITY_ERAS)){
        const tech=getResearchOptions(s,0).find(o=>o.item===rule.research);
        const civic=getCivicOptions(s,0).find(o=>o.item===rule.civic);
        assert.deepEqual([tech.era,tech.cityLimitBonus,civic.era,civic.cityLimitBonus],[era,1,era,1]);
        assert.equal(getResearchOptions(s,0).filter(o=>o.era===era && o.cityLimitBonus).length,1);
        assert.equal(getCivicOptions(s,0).filter(o=>o.era===era && o.cityLimitBonus).length,1);
        p.civics.push(civic.item);
        const byCivic=getCityCapacity(s,0);
        assert.equal(byCivic.base,rule.base);
        assert.equal(byCivic.civicBonus,byCivic.technologyBonus+1);
        p.technologies.push(tech.item);
        assert.equal(getCityCapacity(s,0).limit,byCivic.limit+1);
      }
      assert.equal(getCityCapacity(s,0).limit,19);
      p.technologies.push('distributedInfrastructure','civics');p.civics.push('charter');
      assert.equal(getCityCapacity(s,0).limit,19);
      assert.equal(getCityCapacity(s,1).limit,5);
      const rival=campaignView(s,1);
      assert.equal(getCityCapacity(rival,0),null);
      assert.equal(getCityCapacity(galleryGame(s,[0]),0),null);
      assert.deepEqual(getCityCapacity(campaignView(s,0),0),getCityCapacity(s,0));
      if(victoryMode==='conquest'){
        assert.deepEqual(getResearchOptions(s,0).filter(o=>o.era==='future').map(o=>o.item),['distributedInfrastructure']);
        assert(!FUTURE_TECH_IDS.includes('distributedInfrastructure'));
      }
    }
  }
});

test('settlers at the limit get the same preview and authority rejection, then can found after completing a project',()=>{
  let s=createGame([{bot:true,difficulty:'hard',name:'West'},{name:'East'}],'la',{mapSize:'large',seed:771,researchPace:2});
  assert.equal(getCityCapacity(s,0).used,5);assert.equal(getCityCapacity(s,0).remaining,0);
  const tile=getMap(s).tiles.find(t=>!['ocean','mountains'].includes(t.terrain)
    && s.board[t.id].owner===null && !s.board[t.id].naturalWonder && !s.board[t.id].facility
    && !s.units.some(u=>u.tile===t.id) && !s.barbarians.camps.some(c=>c.tile===t.id)
    && s.cities.every(c=>hexDistance(c.tile,t.id)>=3));
  const settler={...s.units.find(u=>u.type==='settler'),id:'arriving-settler',seat:0,tile:tile.id};
  s.units.push(settler);
  s=applyAction(s,0,{type:'research',item:'civics'});
  assert.equal(getCityCapacity(s,0).limit,5,'selected projects do not grant places');
  for(const board of [s,campaignView(s,0)]){
    assert.equal(getUnitOptions(board,settler.id).canFound,false);
    assert.equal(getUnitOptions(board,settler.id).foundReason,CITY_CAPACITY_REASON);
    assert.equal(getSettlementAssessment(board,settler.id,settler.tile).reason,CITY_CAPACITY_REASON);
  }
  assert.throws(()=>applyAction(s,0,{type:'found',unit:settler.id}),{message:CITY_CAPACITY_REASON});
  s.players[0].science=getResearchOptions(s,0).find(o=>o.item==='civics').cost;
  s=applyAction(s,0,{type:'end'});
  s=applyAction(s,1,{type:'end'});
  assert.equal(getCityCapacity(s,0).limit,6);
  assert.equal(getUnitOptions(s,settler.id).canFound,true);
  s=applyAction(s,0,{type:'found',unit:settler.id});
  assert.equal(getCityCapacity(s,0).used,6);
  const archived=JSON.parse(JSON.stringify(s));archived.players[0].technologies=[];
  const resumed=migrateGame(archived);
  assert.deepEqual(resumed.cities.map(c=>c.id),archived.cities.map(c=>c.id));
  assert.deepEqual([getCityCapacity(resumed,0).used,getCityCapacity(resumed,0).limit,getCityCapacity(resumed,0).remaining],[6,5,0]);
  assert.notEqual(translate(CITY_CAPACITY_REASON,'zh-CN'),CITY_CAPACITY_REASON);
});

test('the new Future capacity branch opens in conquest and can itself advance the era without ending the match',()=>{
  let s=createGame(['West','East'],'sf',{seed:9,victoryMode:'conquest',researchPace:2});
  s=applyAction(s,0,{type:'found',unit:s.units[0].id});
  s.players[0].technologies.push('radio','motorization');
  const option=getResearchOptions(s,0).find(o=>o.item==='distributedInfrastructure');
  assert(option.enabled);assert.equal(option.cost,360);assert.equal(getCityCapacity(s,0).limit,9);
  s.players[0].science=option.cost;
  s=applyAction(s,0,{type:'research',item:option.item});
  assert.equal(s.phase,'playing');assert.deepEqual([getCityCapacity(s,0).era,getCityCapacity(s,0).limit],['future',12]);
});
