import test from 'node:test';
import assert from 'node:assert/strict';
import {foodForecast, feedCity, waterAccess} from '../docs/population.js';
import {createGame,applyAction,campaignView,getCityYield,getPopulationReport,getSettlementAssessment,getUnitOptions} from '../docs/rules.js';
import {harvestCalendar} from '../docs/city-profile-growth.js';

function settled() {
  let state=createGame([{name:'Agronomist'},{name:'Neighbor'}],'la',{seed:323});
  if (!state.cities.length) {
    const u=state.units.find(u=>u.seat===0 && u.type==='settler');
    assert.ok(getUnitOptions(state,u.id).canFound);
    state=applyAction(state,0,{type:'found',unit:u.id});
  }
  return state;
}
test('food uses stored reserves before losing a citizen and protects the founding household',()=>{
  const city={population:4,food:5};
  let report=foodForecast(city,5);
  assert.equal(report.surplus,-3); assert.equal(report.starvationTurns,2);
  feedCity(city,report);assert.deepEqual(city,{population:4,food:2});
  feedCity(city,foodForecast(city,5));assert.deepEqual(city,{population:3,food:0});
  const minimum={population:1,food:0};
  feedCity(minimum,foodForecast(minimum,0));assert.equal(minimum.population,1);
});
test('actual owner turn feeds the city, carries surplus beyond a growth threshold and leaves prior revision intact',()=>{
  const state=settled(), city=state.cities.find(c=>c.seat===0);
  city.food=getPopulationReport(state,city.id).threshold-1;
  const before=getPopulationReport(state,city.id);
  assert.equal(before.harvest,getCityYield(state,city.id).food);
  assert.equal(before.consumption,2);assert.equal(before.growthTurns,1);
  const next=applyAction(state,0,{type:'end'}), updated=next.cities.find(c=>c.id===city.id);
  assert.equal(updated.population,2);
  assert.ok(next.log.some(entry=>entry.type==='population' && entry.city===city.id && entry.tile===city.tile));
  assert.equal(updated.food,before.food + before.surplus - before.threshold);
  assert.equal(city.food,before.threshold-1); assert.equal(city.population,1);
});

test('settler previews, city calendars and harvests agree at equal food surplus on three water sources',()=>{
  for(const [region,seed,water,turns] of [['la',12,'fresh',3],['sf',11,'coast',4],['la',3,'inland',5]]){
    let s=createGame(['A','B'],region,{seed,mapSize:'large'});
    const unit=s.units.find(u=>u.seat===0 && u.type==='settler');
    assert.equal(getSettlementAssessment(campaignView(s,0),unit.id,unit.tile).water,water);
    s=applyAction(s,0,{type:'found',unit:unit.id});
    const city=s.cities[0];
    const report=getPopulationReport(s,city.id);
    assert.equal(report.water,water);
    assert.equal(report.surplus,2);
    assert.equal(report.growthTurns,turns);
    assert.deepEqual(getPopulationReport(campaignView(s,0),city.id),report);
    assert.equal(harvestCalendar(s,city).find(row=>row.population===2).turn,turns);
    for(let t=1;t<=turns;t++){
      s=applyAction(applyAction(s,0,{type:'end'}),1,{type:'end'});
      assert.equal(s.cities[0].population,t===turns?2:1);
    }
    assert.equal(getPopulationReport(s,city.id).threshold,report.threshold+2);
  }
});

test('fresh water takes priority at the coast and an unexplored lake stays private',()=>{
  const map={neighbors:()=>['bay','pond'],byId:{site:{terrain:'coast'},bay:{terrain:'ocean'},pond:{terrain:'ocean',waterway:'lake'}}};
  assert.equal(waterAccess(map,'site',['site','bay']),null);
  assert.equal(waterAccess(map,'site',['site','pond']),'fresh');
  assert.equal(waterAccess(map,'site'),'fresh');
});
