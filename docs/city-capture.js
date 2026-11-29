import {rememberScenicWorks} from './scenic-works.js';
import {getCityCapacity} from './city-capacity.js';
import {cityTerritory,naturalCityParcel,releaseReservedBerth} from './city-territory.js';
import {hexDistance} from './hex-distance.js';
import {updateCampusRegistry} from './wonders.js';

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
  const candidates=[...held].filter(id=>!founding.has(id) && naturalCityParcel(state,city,id));
  const built=id=>{
    const h=state.board[id];
    return Number(Boolean(h.facility || h.wonder || h.improvement || city.portTile===id || Object.values(city.buildingSites || {}).includes(id)));
  };
  candidates.sort((a,b)=>built(a)-built(b) || hexDistance(city.tile,b)-hexDistance(city.tile,a) || a.localeCompare(b));
  const lost=[],residents=city.population-Math.max(1,Math.floor(city.population/2));
  let original=connected(city.tile,held,map);
  for(const id of candidates){
    if(lost.length>=residents)break;
    held.delete(id);
    const reach=connected(city.tile,held,map);
    if(reach.size<original.size-Number(original.has(id))){held.add(id);continue;}
    original=reach;lost.push(id);
  }
  return {held,lost};
}

// The siege has already destroyed the garrison. Ownership and elimination are
// resolved only when the captor chooses; its own provisional city earns nothing.
export function occupyCity(state,city,seat,map){
  rememberScenicWorks(state,city.buildings);
  releaseReservedBerth(state,city);
  city.queue=null;delete city.parkedProduction;delete city.parkedBaseRequired;city.productionRevision=(city.productionRevision||0)+1;
  city.occupiedBy=seat;
  updateCampusRegistry(state);
  const {held,lost}=captureLand(state,city,map);
  const foundingTiles=[...new Set([city.tile,...city.foundingTiles || []])].filter(id=>held.has(id)).length;
  state.players[seat].pendingCapture={city:city.id,from:city.seat,population:city.population,foundingTiles,heldTiles:held.size+lost.length,retainedTiles:held.size};
}

export function getCaptureDecision(state,seat){
  if(state.intel && state.intel.seat!==seat)return null;
  const pending=state.players?.[seat]?.pendingCapture;
  if(!pending)return null;
  const city=state.cities.find(c=>c.id===pending.city);
  const capacity=getCityCapacity(state,seat);
  if(!city || !capacity)return null;
  return {...pending,cityName:city.name,tile:city.tile,keptPopulation:Math.max(1,Math.floor(pending.population/2)),
    canKeep:capacity.remaining>0,limit:capacity.limit,count:capacity.used,penalty:RAZE_PENALTY};
}

export function governorCaptureOrder(state,seat){
  const choice=getCaptureDecision(state,seat);
  return choice ? {type:'resolveCapture',city:choice.city,item:choice.canKeep?'keep':'raze'} : null;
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
  if(keep && !decision.canKeep)throw new Error('Your city limit is full. Raze this city or increase capacity before capturing another.');
  const city=state.cities.find(c=>c.id===decision.city),{held,lost}=captureLand(state,city,map);
  const retained=[...held],released=keep ? lost : retained.concat(lost);
  const releaseSet=new Set(released),removed=new Set();
  for(const id of released){
    const h=state.board[id];
    if(h?.facilityCity===city.id)removed.add(h.facility);
    if(h?.wonderCity===city.id)removed.add(h.wonder);
    clearParcel(state,id);
  }
  delete city.occupiedBy;
  if(keep){
    for(const id of retained)state.board[id]={...state.board[id],owner:seat,cityId:city.id};
    city.seat=seat;city.population=decision.keptPopulation;city.borderProgress=0;
    city.food=Math.min(city.food || 0,6+city.population*2);
    for(const key of ['festival','festivalHarvests','festivalRecovery'])delete city[key];
    if(releaseSet.has(city.portTile)){removed.add('harbor');removed.add('shipyard');delete city.portTile;}
    for(const [item,id] of Object.entries(city.buildingSites||{}))if(releaseSet.has(id))removed.add(item);
    city.buildings=city.buildings.filter(item=>!removed.has(item));
    if(city.campusHonors)city.campusHonors=city.campusHonors.filter(item=>!removed.has(item));
    if(city.buildingSites)city.buildingSites=Object.fromEntries(Object.entries(city.buildingSites).filter(([item])=>!removed.has(item)));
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
