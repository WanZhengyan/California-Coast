import {landCityId} from './city-territory.js';
import {sameTeam} from './teams.js';
import {seatMayOrder} from './team-turns.js';
import {warOffer} from './war-support.js';
import {advanceProduction,verifyProduction} from './works.js';
import {indexSiteDamage} from './operating-buildings.js';

// Restoring a pillaged asset uses a lower tariff than commissioning a new one.
const repairGoldPerProduction = Object.freeze({frontier:4, industrial:6, modern:8, future:10});

function installation(state,tile,buildings,improvements){
  const cell=state.board[tile];
  if(cell?.owner==null || state.cities.some(city=>city.tile===tile))return null;
  const cityId=cell.cityId || landCityId(state,tile) || cell.wonderCity || cell.facilityCity || cell.portCity;
  const city=state.cities.find(c=>c.id===cityId);
  const items=new Set([cell.facility,cell.wonder,cell.improvement,...(cell.visibleBuildings || [])].filter(Boolean));
  if(city){
    for(const [item,site] of Object.entries(city.buildingSites || {}))if(site===tile && city.buildings.includes(item))items.add(item);
    if(city.portTile===tile){
      for(const item of ['harbor','shipyard'])if(city.buildings.includes(item) && (!city.buildingSites?.[item] || city.buildingSites[item]===tile))items.add(item);
    }
  }
  const known=[...items].filter(id=>Object.hasOwn(buildings,id) || Object.hasOwn(improvements,id)).sort();
  return known.length ? {tile,city:cityId,owner:cell.owner,items:known} : null;
}

export function pillageOffer(state,unit,units,buildings,improvements){
  if(!unit || (state.intel && state.intel.seat!==unit.seat) || !units[unit.type]?.strength)return null;
  const cell=state.board[unit.tile];
  if(cell?.owner==null || sameTeam(state,unit.seat,cell.owner))return null;
  const site=installation(state,unit.tile,buildings,improvements);
  if(!site)return null;
  const war=state.intel ? state.intel.diplomacy?.find(c=>c.seat===cell.owner)?.warSupport : warOffer(state,unit.seat,cell.owner,true);
  let reason='';
  if(state.cities.some(city=>city.id===site.city && city.occupiedBy!=null))reason='This city is under occupation.';
  else if(cell.pillaged)reason='This site is already pillaged.';
  else if(state.warSupportRules===1 && !war?.active)reason='You must be at war with the owner to pillage this site.';
  else if(state.phase!=='playing' || state.players[unit.seat].eliminated || !seatMayOrder(state,unit.seat))reason='Wait for your turn.';
  else if(unit.hp<=0 || !unit.moves || unit.fortified || unit.skippedRound===state.round)reason='This unit must be ready to pillage.';
  const base=site.items.reduce((n,id)=>n+(buildings[id]?.purchaseBase ?? buildings[id]?.required ?? 8),0);
  return {...site,enabled:!reason,reason,gold:Math.max(3,Math.min(12,Math.ceil(base/4)))};
}

export function commitPillage(state,seat,order,offer,record){
  const unit=state.units.find(u=>u.id===order.unit && u.seat===seat);
  if(!unit || !offer || order.tile!==unit.tile)throw new Error('Choose an enemy site beneath your unit.');
  if(!offer.enabled)throw new Error(offer.reason);
  state.board[order.tile]={...state.board[order.tile],pillaged:true};
  indexSiteDamage(state.cities.find(c=>c.id===offer.city),offer.items,offer.tile,true);
  state.players[seat].capital+=offer.gold;
  unit.moves=0;
  record(state,seat,'pillage','Site pillaged.',offer.tile,{city:offer.city,unit:unit.id,item:offer.items[0],gold:offer.gold,target:offer.owner});
}

export function occupiedRepairSite(state,tile,seat){
  return state.units.some(u=>u.tile===tile && u.hp>0 && !sameTeam(state,u.seat,seat)) ||
    Boolean(state.barbarians?.parties?.some(p=>p.tile===tile && p.hp>0));
}

export function repairOptions(state,city,{buildings,improvements,requiredFor,era,turns}){
  if(!city || city.occupiedBy!=null || (state.intel && state.intel.seat!==city.seat))return [];
  const player=state.players[city.seat],rows=[];
  for(const [tile,cell] of Object.entries(state.board)){
    if(!cell.pillaged || cell.owner!==city.seat)continue;
    const site=installation(state,tile,buildings,improvements);
    if(site?.city!==city.id)continue;
    const queued=city.queue?.item==='repair' && city.queue.site===tile;
    const required=queued ? city.queue.required : Math.max(4,Math.ceil(.4*site.items.reduce((n,item)=>n+requiredFor(item),0)));
    const progress=queued ? city.queue.progress : (cell.repairWork || 0);
    const remaining=Math.max(0,required-progress);
    const gold=Math.ceil(remaining*repairGoldPerProduction[era]);
    const blocked=occupiedRepairSite(state,tile,city.seat);
    let common='';
    if(state.phase!=='playing' || !seatMayOrder(state,city.seat))common='Wait for your turn.';
    else if(blocked)common='Clear hostile units from the site before repairing it.';
    const replaces=Boolean(city.queue && !queued);
    const reason=common || (queued?'This repair is already in production.':'');
    const buyReason=common || (player.capital<gold?'Your treasury cannot cover this repair.':'');
    rows.push({...site,required,progress,gold,turns:blocked ? null : turns(remaining),queued,replaces,canProduce:!reason,canBuy:!buyReason,reason,buyReason});
  }
  return rows;
}

export function completeRepair(state,city,tile,items){
  const {pillaged,repairWork,...working}=state.board[tile];
  state.board[tile]=working;
  indexSiteDamage(city,items,tile,false);
  if(city.queue?.item==='repair' && city.queue.site===tile)city.queue=null;
  advanceProduction(city);
}

export function orderRepair(state,seat,order,city,offers,pause,record){
  if(!city || city.seat!==seat)throw new Error('Choose one of your cities.');
  verifyProduction(city,order.expected);
  const row=offers.find(o=>o.tile===order.tile);
  if(!row)throw new Error('Choose a pillaged site belonging to this city.');
  const detail={city:city.id,item:row.items[0]};
  if(order.type==='buyRepair'){
    if(!row.canBuy)throw new Error(row.buyReason);
    if(order.gold!==row.gold)throw new Error('The repair price changed. Review the new quote.');
    state.players[seat].capital-=row.gold;
    completeRepair(state,city,row.tile,row.items);
    record(state,seat,'buyRepair','Site repaired with gold.',row.tile,{...detail,gold:row.gold});
  }else{
    if(!row.canProduce)throw new Error(row.reason);
    if(order.required!==row.required)throw new Error('The repair price changed. Review the new quote.');
    if(row.replaces){
      if(order.replace!==true)throw new Error('Confirm switching the current city project to repairs.');
      pause(state,city);
    }
    city.queue={item:'repair',site:row.tile,required:row.required,progress:row.progress};
    advanceProduction(city);
    record(state,seat,'repairSite','Site repairs started.',row.tile,detail);
  }
}
