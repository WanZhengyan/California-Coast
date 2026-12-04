import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,campaignView,createGame,getCityYield,getMap,getPillageOffer,getProductionOptions,getRepairOptions,getStats} from '../docs/rules.js';
import {openHostilities} from '../docs/war-support.js';
import {campusStatus,universityYield} from '../docs/wonders.js';
import {galleryGame} from '../lib/room-gallery.js';
import {revisionOf} from '../docs/works.js';

function campaign(item){
  let state=createGame(['Coast','Valley'],'la',{seed:365,mapSize:'large'});
  for(const seat of [0,1]){
    const settler=state.units.find(u=>u.type==='settler' && u.seat===seat);
    state=applyAction(state,seat,{type:'found',unit:settler.id});
    state=applyAction(state,seat,{type:'end'});
  }
  state.barbarians={camps:[],parties:[]};
  const city=state.cities.find(c=>c.seat===1),map=getMap(state);
  const tile=map.neighbors(city.tile).find(id=>state.board[id].owner===1 && !['mountains','ocean'].includes(map.byId[id].terrain));
  const cell=state.board[tile];
  if(item==='farm'){cell.improvement=item;cell.resource='grain';}
  else{
    city.buildings.push(item);city.buildingSites={[item]:tile};
    if(item==='ucla'){Object.assign(cell,{wonder:item,wonderCity:city.id});city.campusHonors=[item];}
    else Object.assign(cell,{facility:item,facilityCity:city.id});
  }
  state.units=state.units.filter(u=>u.tile!==tile);
  state.units.push({id:'raider',type:'melee',seat:0,hp:100,maxHp:100,moves:2,maxMoves:2,tile});
  state.players[1].capital=2000;
  return {state,tile,city:city.id};
}
const roster=(state,id)=>state.cities.find(c=>c.id===id);
function pillage(state,tile){
  return applyAction(state,0,{type:'pillage',unit:'raider',tile});
}
function offer(state,id,tile){
  return getRepairOptions(state,id).find(row=>row.tile===tile);
}
function repairOrder(state,id,tile,type,extra={}){
  const row=offer(state,id,tile);
  return {type,city:id,tile,expected:revisionOf(roster(state,id)),...(type==='buyRepair'?{gold:row.gold}:{required:row.required}),...extra};
}

test('only a ready hostile formation at war can loot the same developed tile once',()=>{
  const {state,tile}=campaign('farm'),unit=state.units.find(u=>u.id==='raider');
  assert.equal(getPillageOffer(state,unit.id).enabled,false);
  assert.throws(()=>pillage(state,tile),/at war/);
  openHostilities(state,0,1);
  const quote=getPillageOffer(state,unit.id);
  assert.deepEqual(getPillageOffer(campaignView(state,0),unit.id),quote);
  assert.equal(quote.gold,3);assert.deepEqual(quote.items,['farm']);
  assert.equal(getPillageOffer(galleryGame(state,[0]),unit.id),null);
  for(const type of ['settler','builder','workboat']){
    const other=structuredClone(state);other.units.find(u=>u.id===unit.id).type=type;
    assert.throws(()=>pillage(other,tile),/Choose an enemy site/);
  }
  for(const owner of [null,0]){
    const other=structuredClone(state);other.board[tile].owner=owner;
    assert.equal(getPillageOffer(other,unit.id),null);
  }
  const ally=structuredClone(state);ally.teams=[0,0];assert.equal(getPillageOffer(ally,unit.id),null);
  assert.throws(()=>pillage(state,roster(state,quote.city).tile),/beneath your unit/);
  const gold=state.players[0].capital,next=pillage(state,tile);
  assert.equal(state.board[tile].pillaged,undefined);assert.equal(next.board[tile].pillaged,true);
  assert.equal(next.players[0].capital,gold+3);assert.equal(next.units.find(u=>u.id===unit.id).moves,0);
  assert.throws(()=>pillage(next,tile),/already pillaged/);
  assert.equal(next.board[tile].resource,'grain');assert.equal(next.board[tile].owner,1);
});

test('wonder income goes offline, its world reservation survives, and a stale or hostile-site purchase cannot charge gold',()=>{
  let {state,city,tile}=campaign('ucla');
  const original=universityYield(roster(state,city),'culture'),before=getStats(state,1).cultureIncome;
  assert(original>0);openHostilities(state,0,1);state=pillage(state,tile);
  assert.equal(universityYield(roster(state,city),'culture'),0);
  assert.equal(getStats(state,1).cultureIncome,before-original);
  assert.equal(getStats(state,1).score,state.players[1].score);
  assert.equal(campusStatus(state,'ucla'),'complete');
  assert.equal(getPillageOffer(campaignView(state,1),'raider'),null);
  state=applyAction(state,0,{type:'end'});
  assert.equal(offer(state,city,tile).canBuy,false);
  assert.throws(()=>applyAction(state,1,repairOrder(state,city,tile,'buyRepair')),/Clear hostile/);
  state.units=state.units.filter(u=>u.id!=='raider');
  state=JSON.parse(JSON.stringify(state));
  assert.deepEqual(getRepairOptions(galleryGame(state,[1]),city),[]);
  assert.deepEqual(getRepairOptions(campaignView(state,0),city),[]);
  assert.deepEqual(offer(campaignView(state,1),city,tile),offer(state,city,tile));
  for (const [technology,rate] of [[null,4],['steam',6],['radio',8],['distributedInfrastructure',10]]) {
    state.players[1].technologies=technology ? [technology] : [];
    const quote=offer(state,city,tile);
    assert.equal(quote.gold,Math.ceil((quote.required-quote.progress)*rate));
  }
  const row=offer(state,city,tile),gold=state.players[1].capital;
  assert.throws(()=>applyAction(state,1,repairOrder(state,city,tile,'buyRepair',{gold:row.gold-1})),/price changed/);
  const order=repairOrder(state,city,tile,'buyRepair');
  state=applyAction(state,1,order);
  assert.equal(state.players[1].capital,gold-row.gold);
  assert.equal(universityYield(roster(state,city),'culture'),original);
  assert.equal(state.board[tile].wonder,'ucla');assert.equal(state.board[tile].pillaged,undefined);
  assert.throws(()=>applyAction(state,1,order),/Production changed/);
});

test('explicit switches preserve both ordinary work and parcel-specific repair progress; pay to finish without interrupting another queue',()=>{
  let {state,city,tile}=campaign('barracks');
  assert.equal(getProductionOptions(state,city).find(o=>o.item==='melee').trainingBonus,.25);
  openHostilities(state,0,1);state=pillage(state,tile);
  assert.equal(getProductionOptions(state,city).find(o=>o.item==='melee').trainingBonus,0);
  state.units=state.units.filter(u=>u.id!=='raider');state=applyAction(state,0,{type:'end'});
  const town=roster(state,city);town.queue={item:'builder',progress:3,required:9};
  const order=repairOrder(state,city,tile,'repairSite');
  assert.equal(offer(state,city,tile).replaces,true);
  assert.throws(()=>applyAction(state,1,order),/Confirm switching/);
  state=applyAction(state,1,{...order,replace:true});
  assert.equal(roster(state,city).parkedProduction.builder,3);
  // End one owner harvest while enough work remains for a genuine partial quote.
  const rate=getCityYield(state,city).production;
  assert.ok(roster(state,city).queue.required>rate);
  state=applyAction(state,1,{type:'end'});state=applyAction(state,0,{type:'end'});
  assert.equal(offer(state,city,tile).progress,rate);
  state=applyAction(state,1,{type:'switchProduction',city,item:'builder',expected:revisionOf(roster(state,city))});
  assert.equal(state.board[tile].repairWork,rate);assert.equal(roster(state,city).queue.progress,3);
  const unrelated={...roster(state,city).queue};
  state=applyAction(state,1,repairOrder(state,city,tile,'buyRepair'));
  assert.deepEqual(roster(state,city).queue,unrelated);assert.equal(state.board[tile].repairWork,undefined);
  assert.equal(getProductionOptions(state,city,{replace:true}).find(o=>o.item==='melee').trainingBonus,.25);
});

test('a paid or worked repair restores the exact improvement and a reoccupied repair waits for a clear owner harvest',()=>{
  let {state,city,tile}=campaign('farm');openHostilities(state,0,1);
  const output=getCityYield(state,city).food;
  state=pillage(state,tile);
  assert.ok(getCityYield(state,city).food<output);
  state.units=state.units.filter(u=>u.id!=='raider');state=applyAction(state,0,{type:'end'});
  state=applyAction(state,1,repairOrder(state,city,tile,'repairSite'));
  state.units.push({id:'raider2',seat:0,type:'scout',tile,hp:65,moves:1,maxMoves:3,maxHp:65});
  state=applyAction(state,1,{type:'end'});assert.equal(roster(state,city).queue.progress,0);
  state.units=state.units.filter(u=>u.id!=='raider2');state=applyAction(state,0,{type:'end'});
  state=applyAction(state,1,{type:'end'});
  assert.equal(roster(state,city).queue,null);assert.equal(state.board[tile].pillaged,undefined);
  assert.equal(state.board[tile].improvement,'farm');assert.equal(state.board[tile].resource,'grain');
  assert.equal(state.log.filter(e=>e.type==='repairComplete').length,1);
});

test('keeping a city transfers a damaged workshop and its partial repair while razing clears the parcel',()=>{
  let {state,city,tile}=campaign('workshop');openHostilities(state,0,1);
  const town=roster(state,city);town.originalSeat=null;
  state=pillage(state,tile);
  state.units=state.units.filter(u=>u.id!=='raider' && u.tile!==town.tile);
  state=applyAction(state,0,{type:'end'});
  state=applyAction(state,1,repairOrder(state,city,tile,'repairSite'));
  // The next siege interrupts work previously invested in the same physical parcel.
  state=applyAction(state,1,{type:'end'});
  const target=roster(state,city),work=target.queue.progress;
  assert.ok(work>0 && work<target.queue.required);
  target.hp=1;
  const from=getMap(state).neighbors(target.tile).find(id=>!['ocean','mountains'].includes(getMap(state).byId[id].terrain));
  state.units.push({id:'occupier',type:'melee',seat:0,tile:from,moves:2,maxMoves:2,hp:100,maxHp:100});
  state.units.push({id:'defender-founder',type:'settler',seat:1,tile:tile,moves:2,maxMoves:2,hp:60,maxHp:60});
  const pending=applyAction(state,0,{type:'attack',unit:'occupier',tile:target.tile});
  assert.equal(pending.players[0].pendingCapture.city,city);
  const kept=applyAction(pending,0,{type:'resolveCapture',city,item:'keep'});
  assert.equal(kept.board[tile].owner,0);assert.equal(kept.board[tile].pillaged,true);
  assert.equal(roster(kept,city).damagedBuildings.workshop,tile);
  assert.equal(offer(kept,city,tile).progress,work);
  const razed=applyAction(pending,0,{type:'resolveCapture',city,item:'raze'});
  assert.equal(razed.board[tile].owner,null);assert.equal(razed.board[tile].pillaged,undefined);
  assert.equal(razed.board[tile].facility,undefined);assert.equal(razed.board[tile].repairWork,undefined);
});
