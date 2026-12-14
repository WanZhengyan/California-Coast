import test from 'node:test';
import assert from 'node:assert/strict';
import {formationChoices} from '../docs/regiments.js';
import {createClassicGame} from './classic-game.js';
import {applyAction,campaignView,combatPreview,getCityYield,getStats,getProjectSites,getMap,getProductionOptions,getRouteDetail,neighbors,UNIT_TYPES,CIVICS,TECHS} from '../docs/rules.js';
import {currentAttackStrength} from '../docs/attack-mode.js';

const game=()=>createClassicGame(['Coast','Valley']);
function piece(id,type,seat,tile) {
  const {moves,maxHp}=UNIT_TYPES[type];
  return {id,type,seat,tile,moves,maxMoves:moves,hp:maxHp,maxHp};
}
const canTrain=(s,type)=>getProductionOptions(s,s.cities[0].id).some(o=>o.item===type && o.enabled);

test('field defense scales attacks and counters across eras, including old saves and private forecasts',()=>{
  for(const [attacker,defender,strength,damage,counter] of [
    ['melee','melee',42,42,25],
    ['melee','riflemen',42,32,43],
    ['melee','armor',42,21,73],
    ['armor','melee',122,100,13],
    ['armor','armor',122,61,37]
  ]) {
    const s=game();
    s.units=[piece('a',attacker,0,'10,7'),piece('d',defender,1,'11,8')];
    const loaded=JSON.parse(JSON.stringify(s));
    assert.equal(currentAttackStrength(loaded.units[0],UNIT_TYPES[attacker],loaded),strength);
    const forecast=combatPreview(campaignView(loaded,0),'a','11,8');
    assert.equal(forecast.damage,damage);
    assert.equal(forecast.retaliation,counter);
    const next=applyAction(loaded,0,{type:'attack',unit:'a',tile:'11,8'});
    assert.equal(next.units.find(u=>u.id==='a').hp,UNIT_TYPES[attacker].maxHp-counter);
    assert.equal(next.units.find(u=>u.id==='d')?.hp ?? 0,UNIT_TYPES[defender].maxHp-damage);
    assert.equal(next.battleReports[1].at(-1).damage,damage);
  }
});

test('woodland and foothill routes have a lower cost for light infantry',()=>{
  const s=game(), map=getMap(s);
  for (const terrain of ['forest','hills']) {
    const t=map.tiles.find(t=>t.terrain===terrain && !s.cities.some(c=>c.tile===t.id));
    const start=neighbors(t.id).find(id=>map.byId[id].terrain==='plains'||map.byId[id].terrain==='urban'||map.byId[id].terrain==='coast');
    assert.ok(start);
    s.units=[piece('a','skirmisher',0,start)];
    assert.equal(getRouteDetail(s,'a',t.id).cost,1);
    s.units=[piece('a','melee',0,start)];
    assert.equal(getRouteDetail(s,'a',t.id).cost,2);
  }
});

test('pike and cavalry forecasts show their asymmetric modifiers and match the actual battle',()=>{
  const s=game();
  assert.equal(canTrain(s,'pikes'),false);
  s.players[0].civics=Object.keys(CIVICS);
  assert.ok(canTrain(s,'pikes'));
  for (const [attacker,defender,adjust] of [['pikes','cavalry',14],['cavalry','pikes',-14]]) {
    s.units=[piece('a',attacker,0,'10,7'),piece('b',defender,1,'11,8')];
    const forecast=combatPreview(s,'a','11,8');
    const hit=Math.round(UNIT_TYPES[attacker].strength*(1-UNIT_TYPES[defender].defense/100));
    assert.equal(forecast.damage,hit+adjust);
    assert.equal(forecast.roleNotes.length,1);
    const next=applyAction(s,0,{type:'attack',unit:'a',tile:'11,8'});
    assert.equal(next.units.find(u=>u.id==='b').hp,forecast.defenderHpAfter);
  }
});

test('engineers exploit walls even when a garrison is present and friendly signal coverage does not stack',()=>{
  const s=game(), town=s.cities[1];
  town.tile='11,8';
  town.buildings=['walls'];
  s.units=[piece('a','sappers',0,'10,7')];
  const unsupported=combatPreview(s,'a',town.tile);
  assert.equal(unsupported.damage,UNIT_TYPES.sappers.strength+18-7);
  s.units.push(piece('signal','signals',0,'10,8'),piece('signal-2','signals',0,'9,7'));
  const covered=combatPreview(s,'a',town.tile);
  assert.equal(covered.damage,unsupported.damage+8);
  assert.equal(covered.roleNotes.length,2);
  s.units.push(piece('g','melee',1,town.tile));
  const garrison=combatPreview(s,'a',town.tile);
  assert.equal(garrison.roleNotes.length,2);
  assert.equal(garrison.damage,covered.damage-garrison.garrisonDefense);
  assert.equal(garrison.defenderId,town.id);
  const next=applyAction(s,0,{type:'attack',unit:'a',tile:town.tile});
  assert.equal(next.units.find(u=>u.id==='g').hp,s.units.find(u=>u.id==='g').hp-Math.round(garrison.damage/4));
  assert.equal(next.cities[1].hp,garrison.defenderHpAfter);
});

test('specialist shipyards, coastal bombardment and fleet damage use the same rules in orders and forecasts',()=>{
  const s=game();
  s.players[0].technologies=Object.keys(TECHS);
  s.cities[0].buildings=['harbor'];
  for (const type of ['ironclad','destroyer']) assert.ok(!canTrain(s,type));
  s.cities[0].buildings.push('shipyard');
  for (const type of ['ironclad','destroyer']) assert.ok(canTrain(s,type));
  // Isolate the unit matchup from the flat bonuses offered by researched combat doctrines.
  s.players[0].technologies=[];
  const town=s.cities[1];
  town.tile='4,7';
  s.units=[piece('a','ironclad',0,'3,7')];
  const siege=combatPreview(s,'a',town.tile);
  assert.equal(siege.damage,54);
  assert.equal(siege.roleNotes.length,1);
  town.hp=12;
  assert.equal(combatPreview(s,'a',town.tile).defenderHpAfter,0);
  s.units=[piece('a','destroyer',0,'3,7'),piece('b','frigate',1,'3,8')];
  const escort=combatPreview(s,'a','3,8');
  assert.equal(escort.damage,71+18); // 94 field strength against 24% defense.
  assert.equal(escort.roleNotes.length,1);
  const next=applyAction(s,0,{type:'attack',unit:'a',tile:'3,8'});
  assert.equal(next.units.find(u=>u.id==='b').hp,escort.defenderHpAfter);
  s.units[1]=piece('b','workboat',1,'3,8');
  assert.equal(combatPreview(s,'a','3,8').damage,UNIT_TYPES.workboat.maxHp);
});

test('adjacent teammate signals assist a visible attack once without treating friendly riders as enemies',()=>{
  const state=createClassicGame(['Coast','Valley','Sierras']);
  state.teams=[0,1,0];
  state.cities=[];
  state.units=[piece('a','melee',0,'10,7'),piece('b','melee',1,'11,8')];
  const solo=combatPreview(state,'a','11,8');
  state.units.push(piece('ally-signal','signals',2,'10,8'),piece('signal','signals',0,'9,7'));
  const ally=combatPreview(state,'a','11,8');
  assert.equal(ally.damage,solo.damage+8);
  assert.equal(applyAction(state,0,{type:'attack',unit:'a',tile:'11,8'}).units.find(u=>u.id==='b').hp,ally.defenderHpAfter);
  state.units=[piece('mounted','cavalry',2,'10,7')];
  state.cities=[{seat:2}];
  const response=()=>formationChoices(state,{seat:0},[],()=>0,[]);
  assert.deepEqual(response(),[]);
  state.teams[2]=1;
  assert.deepEqual(response(),['sappers','pikes']);
});


test('new specialists use their advertised counters in the battle forecast and on the board',()=>{
  for(const [attacker,target,other,baseAfterDefense,bonus] of [
    ['crossbow','riflemen','cavalry',29,8],['corvette','frigate','workboat',39,10],['tankDestroyer','armor','pikes',45,20]
  ]){
    const state=game();
    state.cities=[];
    state.units=[piece('a',attacker,0,'10,7'),piece('d',other,1,'11,8')];
    assert.equal(combatPreview(state,'a','11,8').roleNotes.length,0);
    state.units[1]=piece('d',target,1,'11,8');
    const forecast=combatPreview(state,'a','11,8');
    assert.equal(forecast.damage,baseAfterDefense+bonus);
    assert.equal(forecast.roleNotes.length,1);
    const next=applyAction(state,0,{type:'attack',unit:'a',tile:'11,8'});
    assert.equal(next.units.find(u=>u.id==='d').hp,forecast.defenderHpAfter);
  }
});

test('training and buying the new formations respects research and local shipbuilding facilities',()=>{
  const state=game(),town=state.cities[0],find=id=>getProductionOptions(state,town.id).find(o=>o.item===id);
  for(const item of ['crossbow','tankDestroyer','corvette']) assert.equal(find(item),undefined);
  state.players[0].technologies=Object.keys(TECHS);
  state.players[0].capital=1000;
  assert.ok(find('crossbow').enabled && find('tankDestroyer').enabled);
  assert.equal(find('corvette'),undefined);
  town.buildings=['harbor'];
  assert.equal(find('corvette'),undefined);
  town.buildings.push('shipyard');
  assert.equal(find('corvette').upkeep,4);
  assert.ok(find('corvette').enabled);
});

test('the Produce Exchange and Research Laboratory require a local parent and provide their city yields',()=>{
  for(const [id,parent,tech,food,gold,science] of [
    ['exchange','shop','agriculturalScience',1,4,0],['laboratory','academy','radio',0,0,6]
  ]){
    const s=game(),city=s.cities[0];
    s.players[0].capital=600;
    const rows=()=>getProductionOptions(s,city.id);
    city.buildings=[parent];
    assert.equal(rows().some(o=>o.item===id),false);
    s.players[0].technologies=[tech];
    city.buildings=[];
    assert.equal(rows().some(o=>o.item===id),false);
    city.buildings=[parent];
    const offer=rows().find(o=>o.item===id);
    assert.ok(offer?.buyEnabled && offer.enabled);
    const location=getProjectSites(s,city.id,id).at(-1)?.id;
    assert.ok(location);
    const before=getCityYield(s,city.id),stats=getStats(s,0);
    const after=applyAction(s,0,{type:'buyProduction',city:city.id,item:id,site:location,expected:0,gold:offer.gold});
    const result=getCityYield(after,city.id),next=getStats(after,0);
    assert.ok(after.cities.find(c=>c.id===city.id).buildings.includes(id));
    assert.deepEqual([result.food-before.food,result.capital-before.capital,next.capitalIncome-stats.capitalIncome,next.scienceIncome-stats.scienceIncome],[food,gold,gold,science]);
  }
});
