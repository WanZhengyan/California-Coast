import {applyAction,planCityOrders} from './rules.js';
import {getVisibleTiles,projectForSeat} from './vision.js';
import {galleryActionKind} from './spectator-actions.js';
import {isCityManagementOrder,isOrdinaryCityProject,MAX_CITY_BATCH} from './city-order-batch.js';

// No intermediate state escapes if a later quote, placement or payment fails.
export function applyCityOrderBatch(state,seat,orders) {
  if(!Array.isArray(orders) || orders.length<2 || orders.length>MAX_CITY_BATCH)
    throw new Error('Choose between two and eight city orders.');
  const cities=new Set(),sites=new Set();
  let next=state;
  for(const order of orders){
    if(!isCityManagementOrder(next,seat,order) || cities.has(order.city))
      throw new Error('Choose one ordinary management order per city you control.');
    cities.add(order.city);
    if(order.site!==undefined){
      if(typeof order.site!=='string' || sites.has(order.site) || !getVisibleTiles(next,seat).has(order.site))
        throw new Error('Choose distinct construction tiles within your current sight.');
      sites.add(order.site);
    }
    next=applyAction(next,seat,order);
  }
  return groupCityWork(state,next,seat);
}

// Simultaneous harvest completions and accepted city choices share one gallery
// scene per uninterrupted run. Battles, wonders, handoffs and map actions split it.
export function groupCityWork(previous,next,seat) {
  const old=new Set(previous.log), labels=new Map();
  const harvestSeats=new Set([seat,...(previous.teamPhase?.readySeats || [])]);
  const sequences={...previous.cityOrderSequence};
  let run=[];
  const flush=()=>{
    if(run.length>1){
      const owner=run[0].seat;
      sequences[owner]=(sequences[owner] || 0)+1;
      const marker=run[0].round+'-'+owner+'-'+sequences[owner];
      for(const event of run)labels.set(event,marker);
    }
    run=[];
  };
  for(const event of next.log){
    if(old.has(event))continue;
    const cityWork=event.type==='complete' ? harvestSeats.has(event.seat) : event.type==='produce' && event.seat===seat;
    if(cityWork && event.city && event.tile && isOrdinaryCityProject(event.item)){
      if(run.length && (run[0].seat!==event.seat || run.some(row=>row.city===event.city)))flush();
      run.push(event);
    }else if(galleryActionKind(event) || ['barbarian','end','victory','finish'].includes(event.type)){
      flush();
    }
  }
  flush();
  if(!labels.size)return next;
  return {...next,cityOrderSequence:sequences,log:next.log.map(event=>labels.has(event)?{...event,cityBatch:labels.get(event)}:event)};
}

export function advanceGovernorOrders(state,seat,first,limit=MAX_CITY_BATCH,difficulty=state.players[seat]?.difficulty || state.difficulty || 'normal') {
  if(limit>=2 && isCityManagementOrder(state,seat,first) && state.cities.some(c=>c.seat===seat && c.id!==first.city)){
    try{
      const view=projectForSeat(state,seat);
      const orders=planCityOrders(view,seat,first,difficulty,Math.min(limit,MAX_CITY_BATCH));
      if(orders.length>=2)return {state:applyCityOrderBatch(state,seat,orders),count:orders.length};
    }catch{
      // An unobserved reservation or a changed treasury can invalidate a later
      // projected choice. The original order still gets normal rules validation.
    }
  }
  const next=applyAction(state,seat,first);
  return {state:first.type==='end' ? groupCityWork(state,next,seat) : next,count:1};
}
