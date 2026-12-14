import assert from 'node:assert/strict';
import test from 'node:test';
import {createClassicGame} from './classic-game.js';
import {applyAction,BUILDINGS,UNIT_TYPES,campaignView,chooseBotAction,getBatteryTargets,getMap,combatPreview,getProductionOptions,getProjectSites,migrateGame} from '../docs/rules.js';
import {batteryOrder} from '../docs/city-defenses.js';
import {draftOrder,orderReview} from '../docs/work-orders.js';
import {describeBattle} from '../docs/battle-history.js';

const fresh=()=>createClassicGame(['Pacific','Sierra']);
function buy(state,item,site){
  const city=state.cities[0],option=getProductionOptions(state,city.id,{replace:true}).find(o=>o.item===item);
  return applyAction(state,0,{type:'buyProduction',city:city.id,item,site,...{gold:option.gold,expected:city.productionRevision||0}});
}

test('construction and direct purchases always place city fortifications in the center',()=>{
  let s=fresh();const city=s.cities[0],edge=getMap(s).neighbors(city.tile)[0];s.players[0].capital=650;
  assert.equal(getProjectSites(s,city.id,'walls').length,0);
  s.players[0].technologies=['tactics'];
  assert.deepEqual(getProjectSites(s,city.id,'walls').map(t=>t.id),[city.tile]);
  assert.ok(!getProductionOptions(s,city.id).some(o=>o.item==='modernWalls'));
  assert.throws(()=>applyAction(s,city.seat,{type:'produce',city:city.id,item:'modernWalls'}),/available production/);
  assert.throws(()=>buy(s,'walls',edge),/construction tile/);
  assert.throws(()=>applyAction(s,0,{type:'produce',city:city.id,item:'walls',site:edge}),/construction tile/);
  s=buy(s,'walls');assert.equal(s.cities[0].buildingSites.walls,city.tile);
  assert.equal(s.cities[0].hp,150);
  s.players[0].technologies.push('motorization');
  const option=getProductionOptions(s,city.id).find(o=>o.item==='modernWalls');
  assert.equal(option.baseRequired,38);assert.equal(option.upgradeFrom,'walls');
  const review=orderReview(draftOrder(s.cities[0],option,false),s.cities[0],option,[],String);
  assert.match(review,/City center/);assert.ok(review.includes(city.tile));assert.doesNotMatch(review,/data-work-site/);
  s=buy(s,'modernWalls');assert.equal(s.cities[0].hp,185);assert.equal(s.cities[0].buildingSites.modernWalls,city.tile);
  assert.equal(s.board[city.tile].facility,undefined);
});

test('legacy off-center walls keep health and investment while releasing only their own marker',()=>{
  const old=fresh(),city=old.cities[0],land=getMap(old).neighbors(city.tile)[0];
  city.buildings.push('walls');city.hp=83;city.maxHp=150;city.buildingSites={walls:land};
  old.board[land]={...old.board[land],facility:'walls',facilityCity:city.id};
  const next=migrateGame(old);
  assert.equal(next.cities[0].buildingSites.walls,city.tile);assert.equal(next.cities[0].hp,83);assert.equal(next.cities[0].maxHp,150);
  assert.equal(next.board[land].facility,undefined);assert.equal(old.board[land].facility,'walls');
  assert.equal(migrateGame(next),next);
  const saved=fresh(),host=saved.cities[0];
  host.queue={item:'walls',required:14,progress:8,site:land};
  const resumed=migrateGame(saved);assert.equal(resumed.cities[0].queue.site,host.tile);assert.equal(resumed.cities[0].queue.progress,8);
  assert.equal(saved.cities[0].queue.site,land);
  old.board[land].facility='academy';assert.equal(migrateGame(old).board[land].facility,'academy');
});

function battlefield(){
  const s=fresh(),map=getMap(s),city=s.cities[0];city.buildings=['walls','modernWalls'];s.units=[];
  const [foe,friend,civilian,otherCity,raider]=map.neighbors(city.tile);
  function add(id,type,tile,seat){const def=UNIT_TYPES[type];s.units.push({id,type,tile,seat,hp:def.maxHp,maxHp:def.maxHp,moves:1,maxMoves:def.moves});}
  add('enemy','melee',foe,1); add('friend','ranged',friend,0);add('civilian','settler',civilian,1);add('garrison','melee',otherCity,1);
  s.cities[1].tile=otherCity;s.barbarians={camps:[],parties:[{id:'raiding',type:'raider',tile:raider,hp:8,maxHp:35}],nextPiece:9};
  return {s,city,foe,raider};
}
test('modern city fire uses a visible target, actual health, round, range and city ownership',()=>{
  const {s,city,foe}=battlefield();
  const list=getBatteryTargets(s,0,city.id),t=list.find(t=>t.tile===foe);assert.deepEqual(list.map(t=>t.id),['raiding','enemy']);
  assert.deepEqual(getBatteryTargets(campaignView(s,0),0,city.id),list);
  const shot=batteryOrder(city,s.round,t);
  assert.throws(()=>applyAction(s,0,{...shot,expectedHp:t.hp-1}),/changed/);
  assert.throws(()=>applyAction(s,0,{...shot,target:'garrison'}),/changed/);
  assert.throws(()=>applyAction(s,0,{...shot,round:s.round+1}),/changed/);
  assert.equal(getBatteryTargets(s,1,city.id).length,0);
  assert.equal(getBatteryTargets({...s,teams:[0,0]},0,city.id).some(t=>t.id==='enemy'),false);
  const v=campaignView(s,0);assert.equal(getBatteryTargets({...v,intel:{...v.intel,visible:[city.tile]}},0,city.id).length,0);
  const fired=applyAction(s,0,shot);assert.equal(fired.units.find(u=>u.id===t.id).hp,t.hp-32);
  assert.equal(fired.cities[0].hp,city.hp);assert.equal(fired.actionsLeft,s.actionsLeft);
  assert.throws(()=>applyAction(fired,0,shot),/changed/);
  const report=fired.battleReports[0].at(-1);assert.equal(report.attacker.kind,'city');assert.equal(report.attackMode,'ranged');
  assert.ok(describeBattle(report,s.players,getMap(s),0,'en').source.includes(city.name));
  const advanced=applyAction(applyAction(fired,0,{type:'end'}),1,{type:'end'});
  assert.ok(getBatteryTargets(advanced,0,city.id).length);
  assert.throws(()=>applyAction(advanced,0,shot),/changed/);
});
test('a governor can fire a city battery and defeat a hostile field party without retaliation',()=>{
  const {s,city}=battlefield(),shot=chooseBotAction(s,'hard');
  assert.equal(shot.type,'cityBattery');assert.equal(shot.city,city.id);
  const next=applyAction(s,0,shot);
  assert.equal(next.barbarians.parties.length,0);assert.equal(s.barbarians.parties.length,1);
  assert.equal(next.battleReports[0].at(-1).outcome,'destroyed');assert.equal(next.battleReports[0].at(-1).retaliation,0);
  assert.equal(BUILDINGS.modernWalls.tech,'motorization');
});

test('the producing city offers only its era and gives full credit for completed or unfinished defenses',()=>{
  let state=fresh();
  const city=state.cities[0],seat=state.players[0];
  seat.capital=10000;seat.technologies=['tactics'];
  const options=(s)=>getProductionOptions(s,city.id,{replace:true});
  const wallKeys=['walls','industrialWalls','modernWalls','futureWalls'];
  const offered=(s)=>options(s).filter(o=>wallKeys.includes(o.item));
  state=applyAction(state,0,{type:'produce',city:city.id,item:'walls'});
  state.cities[0].queue.progress=8;
  state.players[0].civics=['conservation'];
  state.players[0].technologies.push('steam');
  assert.deepEqual(offered(state),[]);
  assert.deepEqual(getProjectSites(state,city.id,'walls'),[]);
  state.players[0].technologies.push('metallurgy');
  const [industrial]=offered(state);
  assert.equal(industrial.item,'industrialWalls');assert.equal(industrial.required,32);
  assert.equal(industrial.saved,8);assert.equal(industrial.gold,(32-8)*8);
  state=applyAction(state,0,{type:'switchProduction',city:city.id,item:'industrialWalls',expected:1});
  assert.equal(state.cities[0].queue.progress,8);assert.equal(state.cities[0].parkedProduction.walls,undefined);
  state=buy(state,'industrialWalls');
  assert.equal(state.cities[0].maxHp,170);assert.deepEqual(offered(state),[]);
  state.players[0].technologies.push('distributedInfrastructure');
  const [future]=offered(state);
  assert.equal(future.item,'futureWalls');assert.equal(future.required,88-32);assert.equal(future.gold,(88-32)*16);
  state.cities[0].hp=31;
  state=buy(state,'futureWalls');
  assert.equal(state.cities[0].maxHp,220);assert.equal(state.cities[0].hp,31);
  assert.deepEqual(state.cities[0].buildings,['futureWalls']);
  assert.deepEqual(state.cities[0].buildingSites,{futureWalls:city.tile});
  state.players[0].technologies=['metallurgy'];assert.deepEqual(offered(state),[],'captured advanced defenses cannot be downgraded');
});
test('switching via another project retains older wall investment and the current era controls direct purchase',()=>{
  let state=fresh();const city=state.cities[0];
  state.players[0].capital=5000;state.players[0].technologies=['tactics'];
  state=applyAction(state,0,{type:'produce',city:city.id,item:'walls'});
  state.cities[0].queue.progress=9;
  state=applyAction(state,0,{type:'switchProduction',city:city.id,item:'granary',expected:1});
  state=migrateGame(JSON.parse(JSON.stringify(state)));
  state.players[0].technologies.push('motorization');
  const modern=getProductionOptions(state,city.id,{replace:true}).find(o=>o.item==='modernWalls');
  assert.equal(modern.saved,9);assert.equal(modern.baseRequired,52);assert.equal(modern.gold,(52-9)*14);
  assert.ok(!getProductionOptions(state,city.id,{replace:true}).some(o=>o.item==='walls'));
  state=buy(state,'modernWalls');assert.equal(state.cities[0].maxHp,185);
  assert.deepEqual(state.cities[0].buildings,['modernWalls']);
});
test('legacy layered defenses normalize once, and an older queued fortification can still finish after an era change',()=>{
  let state=fresh();const city=state.cities[0];
  city.buildings=['walls','modernWalls'];city.buildingSites={walls:city.tile,modernWalls:city.tile};
  city.maxHp=185;city.hp=73;
  const restored=migrateGame(state);
  assert.deepEqual(restored.cities[0].buildings,['modernWalls']);assert.equal(restored.cities[0].hp,73);
  assert.equal(restored.cities[0].maxHp,185);assert.equal(migrateGame(restored),restored);
  state=fresh();state.players[0].technologies=['tactics','motorization'];
  state.cities[0].queue={item:'walls',required:14,progress:13,site:state.cities[0].tile};
  state=applyAction(state,0,{type:'end'});
  assert.equal(state.cities[0].maxHp,150);assert.ok(state.cities[0].buildings.includes('walls'));
});
test('stronger city perimeters change field forecasts, and future batteries reach visible field forces three hexes away',()=>{
  const {s,city}=battlefield();const map=getMap(s),attacker=s.units.find(u=>u.id==='enemy');
  s.turn=1;attacker.type='riflemen';attacker.moves=2;
  const profiles=['walls','industrialWalls','modernWalls','futureWalls'].map(item=>{
    city.buildings=[item];return combatPreview(s,attacker.id,city.tile);
  });
  assert.ok(profiles.every(Boolean));
  for(let i=1;i<profiles.length;i++){
    assert.ok(profiles[i].damage<profiles[i-1].damage);
    assert.ok(profiles[i].retaliation>profiles[i-1].retaliation);
  }
  s.turn=0;
  const [q,r]=city.tile.split(',').map(Number);
  const far=(q-3)+','+r;assert.ok(map.byId[far]);
  attacker.tile=far;
  const observer={...attacker,id:'observer',type:'scout',seat:0,tile:(q-2)+','+r};
  s.units.push(observer);
  city.buildings=['modernWalls'];assert.ok(!getBatteryTargets(s,0,city.id).some(t=>t.id===attacker.id));
  city.buildings=['futureWalls'];
  const target=getBatteryTargets(s,0,city.id).find(t=>t.id===attacker.id);
  assert.equal(target.damage,36);assert.equal(target.distance,3); // 48 into a rifle company's 25% defense.
  assert.deepEqual(getBatteryTargets(campaignView(s,0),0,city.id).find(t=>t.id===attacker.id),target);
  const fired=applyAction(s,0,batteryOrder(city,s.round,target));
  assert.equal(fired.units.find(u=>u.id===attacker.id).hp,attacker.hp-36);
  assert.deepEqual(getBatteryTargets(fired,0,city.id),[]);
});

test('a defending veteran earns XP from surviving a battery shot and takes the quoted guard reduction',()=>{
  const {s,city}=battlefield();
  s.campaignVariety=1;
  const soldier=s.units.find(u=>u.id==='enemy');
  Object.assign(soldier,{drill:'guard',combatXP:15});
  const target=getBatteryTargets(s,0,city.id).find(t=>t.id===soldier.id);
  assert.equal(target.damage,26);
  assert.deepEqual(getBatteryTargets(campaignView(s,0),0,city.id).find(t=>t.id===soldier.id),target);
  const after=applyAction(s,0,batteryOrder(city,s.round,target));
  const survivor=after.units.find(u=>u.id===soldier.id);
  assert.equal(survivor.hp,soldier.hp-26);
  assert.equal(survivor.combatXP,16);
  assert.equal(after.battleReports[1].at(-1).target.serviceLevel,3,'the report records the pre-strike rank');
  assert.equal(campaignView(after,0).units.find(u=>u.id===soldier.id).serviceLevel,3,'earning XP never spends a promotion');
  const ready=applyAction(after,0,{type:'end'});
  const promoted=applyAction(ready,1,{type:'promote',unit:soldier.id});
  assert.equal(campaignView(promoted,0).units.find(u=>u.id===soldier.id).serviceLevel,4);
  assert.equal(promoted.units.find(u=>u.id===soldier.id).drill,'guard');
});

test('a breached city cannot fire and no longer shelters a field target from nearby batteries',()=>{
  const {s,city}=battlefield();
  const rival=s.cities[1];
  rival.hp=1;
  const exposed=state=>getBatteryTargets(state,0,city.id).find(t=>t.id==='garrison');
  assert.equal(exposed(s),undefined);
  rival.hp=0;
  const target=exposed(s);
  assert.ok(target);
  assert.deepEqual(exposed(campaignView(s,0)),target);
  const shot=batteryOrder(city,s.round,target);
  const fired=applyAction(s,0,shot);
  assert.equal(fired.cities[1].hp,0);
  assert.equal(fired.cities[1].seat,1);
  assert.equal(fired.units.find(u=>u.id==='garrison').hp,target.hpAfter);
  city.hp=0;
  assert.deepEqual(getBatteryTargets(s,0,city.id),[]);
  assert.throws(()=>applyAction(s,0,shot),/changed/);
});
