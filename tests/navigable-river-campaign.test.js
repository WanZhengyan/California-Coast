import {historicalOpening} from './historical-geography.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,applyAction,campaignView,chooseBotAction,getMap,getProjectSites,getUnitOptions,UNIT_TYPES} from '../docs/rules.js';
import {waterDistances} from '../docs/water-navigation.js';

function playToFirstLakeStrike(researchPace=2) {
 const fresh=()=>historicalOpening('river-strike-'+researchPace);
 let s=fresh();
 const map=getMap(s),destination=s.units[1].tile;
 const lakeside=map.neighbors(destination).find(id=>map.byId[id].waterway);
 const distances=waterDistances(lakeside,map.byId,map.neighbors),trace=[],passage=new Set();
 let report;
 while(s.round<=18 && !report){
  const seat=s.turn,port=s.cities.find(c=>c.seat===seat);
  const ship=s.units.find(u=>u.seat===seat && u.type==='cutter');
  let action={type:'end'};
  if(!port)action={type:'found',unit:s.units.find(u=>u.seat===seat && u.type==='settler').id};
  else if(!port.queue && !port.buildings.includes('harbor')){
   const site=getProjectSites(s,port.id,'harbor').find(o=>seat===0 ? o.id==='11,20' : o.waterway);
   assert.ok(site);action={type:'produce',city:port.id,item:'harbor',site:site.id};
  }else if(seat===0 && !ship && !port.queue)action={type:'produce',city:port.id,item:'cutter'};
  else if(seat===0 && ship?.moves){
   const opts=getUnitOptions(campaignView(s,0),ship.id);
   passage.add(map.byId[ship.tile].waterway||'sea');
   if(map.byId[ship.tile].waterway && opts.attacks.includes(destination))action={type:'attack',unit:ship.id,tile:destination};
   else {
    const best=opts.moves.filter(t=>distances.get(t)<distances.get(ship.tile)).sort((a,b)=>distances.get(a)-distances.get(b))[0];
    if(best)action={type:'move',unit:ship.id,tile:best};
   }
  }
  const next=applyAction(s,seat,action);trace.push([seat,action]);
  if(action.type==='attack')report=next.battleReports[seat].at(-1);
  s=next;
 }
 return {s,fresh,trace,report,passage,map};
}

test('a newly founded coastal city launches a cutter which sails into a generated lake and attacks a river port',()=>{
 const {s,fresh,trace,report,passage,map}=playToFirstLakeStrike();
 assert.deepEqual([...passage],['sea','river','lake']);
 assert.equal(report?.damage,34); // 36 naval damage with the 5% first-strike penalty.
 assert.equal(report.retaliation,0);
 assert.equal(report.attacker.hpAfter,85);assert.equal(report.target.hpAfter,66);
 const rival=s.cities.find(c=>c.seat===1);
 assert.ok(rival.portTile && map.byId[rival.portTile].waterway);
 let replay=fresh();for(const [seat,a] of trace)replay=applyAction(replay,seat,a);
 assert.deepEqual(s,replay);
});

for(const researchPace of [1,2])test('a governor sends a ground force but the cutter enters the breached capital first with council profile '+researchPace,()=>{
 let {s}=playToFirstLakeStrike(researchPace);
 const objective=s.cities.find(city=>city.seat===1).tile;
 const siege=[],train=[],checked=new Set();
 while(s.phase==='playing' && s.round<=20){
  const seat=s.turn,action=seat===0 ? chooseBotAction(s) : {type:'end'};
  const unit=s.units.find(other=>other.id===action.unit);
  if(action.type==='produce' && UNIT_TYPES[action.item]?.captures)train.push(action.item);
  if(['attack','move'].includes(action.type) && action.tile===objective)
   siege.push({round:s.round,type:unit.type,order:action.type,hp:s.cities.find(city=>city.tile===objective).hp});

  const decision=action.type==='produce' && UNIT_TYPES[action.item]?.captures ? 'commission' :
    action.type==='move' && UNIT_TYPES[unit.type].captures ? 'advance' : null;
  if(decision && !checked.has(decision)){
   const view=campaignView(s,seat),explored=new Set(view.intel.explored),map=getMap(s);
   const tile=map.tiles.find(t=>!explored.has(t.id) && t.terrain==='plains' && !s.units.some(u=>u.tile===t.id));
   assert.ok(tile);
   const alt=structuredClone(s);alt.waterways.lake.push(tile.id);
   alt.units.push({id:'unseen-cutter',seat:1,type:'cutter',tile:tile.id,hp:85,maxHp:85,moves:3,maxMoves:3});
   assert.deepEqual(campaignView(alt,seat),view);
   assert.deepEqual(chooseBotAction(alt),action);
   checked.add(decision);
  }
  s=applyAction(s,seat,action);
 }
 assert.deepEqual(checked,new Set(['commission','advance']));
 assert.equal(train.length,1);assert.ok(UNIT_TYPES[train[0]].captures);
 assert.equal(siege.at(-2).type,'cutter');assert.equal(siege.at(-2).order,'attack');
 assert.equal(siege.at(-1).order,'move');
 assert.equal(siege.at(-1).type,'cutter');assert.equal(siege.at(-1).hp,0);
 assert.ok(siege.at(-2).hp>0);assert.ok(siege.at(-1).round<=18);
 assert.equal(s.units.some(unit=>unit.type==='cutter' && unit.tile===objective),true);
 assert.deepEqual(s.winners,[0]);assert.equal(s.victoryReason,'conquest');
});

test('a normal fleet order is identical when only an uncharted lake and an unseen rival ship change',()=>{
 let state=createGame([{bot:true},{bot:true}],'la',{seed:42,mapSize:'large',difficulty:'normal',victoryMode:'conquest'});
 let found=false;
 while(state.phase==='playing' && state.round<=20 && !found){
  const seat=state.turn,action=chooseBotAction(state);
  const unit=state.units.find(u=>u.id===action.unit);
  if(unit && UNIT_TYPES[unit.type].domain==='sea' && ['move','haulFish','landCatch'].includes(action.type)){
   const before=campaignView(state,seat),seen=new Set(before.intel.explored),map=getMap(state);
   const distant=map.tiles.find(t=>!seen.has(t.id) && ['plains','urban','forest'].includes(t.terrain) && !state.units.some(u=>u.tile===t.id));
   const other=structuredClone(state);
   other.waterways.lake.push(distant.id);
   other.units.push({id:'hidden-skiff',seat:1-seat,type:'cutter',tile:distant.id,moves:3,maxMoves:3,hp:85,maxHp:85});
   assert.equal(getMap(other).byId[distant.id].waterway,'lake');
   assert.deepEqual(campaignView(other,seat),before);
   assert.deepEqual(chooseBotAction(other),action);assert.doesNotThrow(()=>applyAction(other,seat,action));found=true;
  }
  state=applyAction(state,seat,action);
 }
 assert.ok(found);
});

test('an autonomous fishing crew loads, sails and lands cargo once on the original campaign authority',()=>{
 let state=createGame([{bot:true},{bot:true}],'la',{seed:42,mapSize:'large',difficulty:'normal',victoryMode:'conquest'});
 const laden=new Map();let completed=false;
 while(state.phase==='playing' && state.round<=24 && !completed){
  const seat=state.turn,action=chooseBotAction(state),unit=state.units.find(u=>u.id===action.unit);
  if(action.type==='haulFish')laden.set(unit.id,unit.tile);
  const next=applyAction(state,seat,action);
  if(action.type==='landCatch'){
   const port=state.cities.find(c=>c.seat===seat && c.portTile===unit.tile);
   assert.ok(laden.has(unit.id));assert.notEqual(laden.get(unit.id),port.portTile);
   assert.equal(next.cities.find(c=>c.id===port.id).food,port.food+3);
   assert.equal(next.players[seat].stockpile.fish,(state.players[seat].stockpile?.fish||0)+1);
   assert.equal(next.units.find(u=>u.id===unit.id).moves,0);
   assert.throws(()=>applyAction(next,seat,action));completed=true;
  }
  state=next;
 }
 assert.ok(completed);
});
