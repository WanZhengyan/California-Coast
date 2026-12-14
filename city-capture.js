import {rememberScenicWorks} from './scenic-works.js';
import {cityOutputPercent,getCityCapacity} from './city-capacity.js';
import {cityTerritory,naturalCityParcel,releaseReservedBerth} from './city-territory.js';
import {hexDistance} from './hex-distance.js';
import {updateCampusRegistry} from './wonders.js';

export const OCCUPATION_HARVESTS=3;
export const CITY_REPAIR_HP=20;

export function cityRecoveryStatus(city){
  if(!city)return null;
  const blockedHarvests=Math.max(city.breach ? 1 : 0,city.occupationHarvests || 0);
  return {blockedHarvests,healingPerHarvest:CITY_REPAIR_HP,nextHealingHarvest:blockedHarvests+1};
}

// Cities repair on their own harvest. Allied turns, round changes, repeated
// requests and the occupation decision itself never advance the clock.
export function repairCityAtHarvest(city,mutualAid){
  if(city.occupiedBy!=null)return;
  // Give nearby formations one turn to enter the breach. This
  // pause runs alongside occupation recovery and never marks land disputed.
  const breached=city.breach;
  delete city.breach;
  if(city.occupationHarvests>0){
    city.occupationHarvests--;
    return;
  }
  if(breached || city.hp>=city.maxHp)return;
  city.hp=Math.min(city.maxHp,city.hp+CITY_REPAIR_HP);
  if(mutualAid)city.food=(city.food || 0)+2;
}

export const RAZE_PENALTY=Object.freeze({gold:4,influence:3,turns:3});

export function getRazePenalty(state,seat){
  const entries=state.intel && state.intel.seat!==seat ? [] : state.players?.[seat]?.razePenalties || [];
  return {gold:entries.length*RAZE_PENALTY.gold,influence:entries.length*RAZE_PENALTY.influence,turns:Math.max(0,...entries)};
}
export function ageRazePenalties(player){
  if(!player.razePenalties)return;
  const remaining=player.razePenalties.map(n=>n-1).filter(n=>n>0);
  if(remaining.length)player.razePenalties=remaining;
  else delete player.razePenalties;
}

function connected(start,held,map){
  const reachable=new Set([start]);
  for(const id of reachable)for(const next of map.neighbors(id))if(held.has(next))reachable.add(next);
  return reachable;
}

function captureLand(state,city,map){
  const held=new Set(cityTerritory(state,city));
  held.add(city.tile);
  const founding=new Set([city.tile,...city.foundingTiles || []]);
  const foundingTiles=[...founding].filter(id=>held.has(id)).length;
  const heldTiles=held.size,disputed=city.occupationHarvests>0;
  const keptPopulation=disputed ? city.population : Math.max(1,Math.floor(city.population/2));
  const residentsLost=city.population-keptPopulation;
  const lost=[];
  if(residentsLost){
    // A city's completed works, their sites, and the land that connects them
    // transfer intact. Only empty parcels added by natural growth may go.
    const protectedTiles=new Set([...founding,...Object.values(city.buildingSites || {}),city.portTile]);
    const candidates=[...held].filter(id=>{
      const h=state.board[id];
      return !protectedTiles.has(id) && naturalCityParcel(state,city,id) &&
        !(h.facility || h.wonder || h.improvement || h.naturalWonder || h.fieldStation || h.portCity);
    }).sort((a,b)=>hexDistance(city.tile,b)-hexDistance(city.tile,a) || a.localeCompare(b));
    let original=connected(city.tile,held,map);
    for(const id of candidates){
      if(lost.length>=residentsLost)break;
      held.delete(id);
      const reach=connected(city.tile,held,map);
      if(reach.size<original.size-Number(original.has(id))){held.add(id);continue;}
      original=reach;
      lost.push(id);
    }
  }
  return {held,lost,forecast:{population:city.population,keptPopulation,foundingTiles,
    heldTiles,retainedTiles:held.size,disputed}};
}

// An unfinished occupation saved by an older client may still include a
// demolition forecast for built land. Upgrade that private preview once.
export function restoreCaptureForecasts(state,mapFor){
  if(state?.phase!=='playing' || state.intel ||
    !state.players.some(p=>p.pendingCapture && p.pendingCapture.disputed===undefined))return state;
  const map=mapFor(state);
  const players=state.players.map(player=>{
    const pending=player.pendingCapture;
    if(!pending || pending.disputed!==undefined)return player;
    const city=state.cities.find(c=>c.id===pending.city);
    if(!city)return player;
    return {...player,pendingCapture:{...pending,...captureLand(state,city,map).forecast}};
  });
  return {...state,players};
}

// The occupier has entered the cleared city. Ownership and elimination are
// resolved only when the captor chooses; its own provisional city earns nothing.
export function occupyCity(state,city,seat,map){
  rememberScenicWorks(state,city.buildings);
  if(city.queue?.item==='repair' && state.board[city.queue.site]?.pillaged){
    const tile=city.queue.site;
    state.board[tile]={...state.board[tile],repairWork:city.queue.progress};
  }
  releaseReservedBerth(state,city);
  city.queue=null;delete city.parkedProduction;delete city.parkedBaseRequired;city.productionRevision=(city.productionRevision||0)+1;
  city.hp=1;
  delete city.breach;
  city.occupiedBy=seat;
  updateCampusRegistry(state);
  state.players[seat].pendingCapture={city:city.id,from:city.seat,...captureLand(state,city,map).forecast};
}

export function getCaptureDecision(state,seat){
  if(state.intel && state.intel.seat!==seat)return null;
  const pending=state.players?.[seat]?.pendingCapture;
  if(!pending)return null;
  const city=state.cities.find(c=>c.id===pending.city);
  const capacity=getCityCapacity(state,seat);
  if(!city || !capacity)return null;
  const outputPercentAfterKeep=cityOutputPercent(capacity.used+1,capacity.limit);
  return {...pending,keptPopulation:pending.keptPopulation ?? Math.max(1,Math.floor(pending.population/2)),
    disputed:pending.disputed===true,cityName:city.name,tile:city.tile,occupationHarvests:OCCUPATION_HARVESTS,recoveryHp:CITY_REPAIR_HP,
    canKeep:true,outputPercentAfterKeep,penaltyPercentAfterKeep:100-outputPercentAfterKeep,limit:capacity.limit,count:capacity.used,penalty:RAZE_PENALTY};
}

export function governorCaptureOrder(state,seat){
  const choice=getCaptureDecision(state,seat);
  return choice ? {type:'resolveCapture',city:choice.city,item:choice.disputed || choice.penaltyPercentAfterKeep<=10?'keep':'raze'} : null;
}

function clearParcel(state,id){
  const old=state.board[id];
  if(!old)return;
  // Resources, natural wonders and independent survey stations belong to the landscape.
  const clean={owner:null,level:0,improvement:null};
  for(const key of ['resource','naturalWonder','fieldStation'])if(old[key])clean[key]=old[key];
  state.board[id]=clean;
}

export function resolveCityCapture(state,seat,action,map,record){
  const decision=getCaptureDecision(state,seat);
  if(!decision || decision.city!==action.city || !['keep','raze'].includes(action.item))throw new Error('Choose how to resolve the occupied city.');
  const keep=action.item==='keep';
  const city=state.cities.find(c=>c.id===decision.city),{held,lost,forecast}=captureLand(state,city,map);
  for(const id of keep ? lost : [...held,...lost])clearParcel(state,id);
  delete city.occupiedBy;
  if(keep){
    for(const id of held)state.board[id]={...state.board[id],owner:seat,cityId:city.id};
    city.seat=seat;city.hp=1;city.occupationHarvests=OCCUPATION_HARVESTS;
    city.population=forecast.keptPopulation;city.borderProgress=0;
    city.food=Math.min(city.food || 0,6+city.population*2);
    for(const key of ['festival','festivalHarvests','festivalRecovery'])delete city[key];
  }else{
    if(city.originalSeat!=null)state.players[city.originalSeat].originalCapitalRazed=true;
    state.cities=state.cities.filter(c=>c.id!==city.id);
    const player=state.players[seat];
    player.razePenalties=[...(player.razePenalties || []),RAZE_PENALTY.turns];
  }
  delete state.players[seat].pendingCapture;
  updateCampusRegistry(state);
  record(state,seat,keep?'capture':'raze',city.name+(keep?' was retained.':' was razed.'),city.tile,
    {city:city.id,cityName:city.name,from:decision.from});
}
