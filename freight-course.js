// Plan only from the captain's projected chart. A remembered channel can be
// charted, but only the normal move preview can authorize sailing its next leg.
import {blockedUnitTiles} from './unit-occupancy.js';
import {getFreightManifest,getMap,UNIT_TYPES} from './rules.js';
import {seatMayOrder} from './team-turns.js';
import {voyageAllowance} from './voyage-stores.js';
import {sameTeam} from './teams.js';
import {navigableStep,waterDistances} from './water-navigation.js';

export function freightCourse(state,unit,berth,legalMoves) {
  if(!unit || !state.intel || state.intel.seat!==unit.seat)return null;
  const manifest=getFreightManifest(state,unit);
  const port=manifest?.routes.find(route=>route.berth===berth);
  if(!port)return null;
  const waters=new Set(state.intel.explored);
  const visible=new Set(state.intel.visible);
  const blocked=blockedUnitTiles(state,unit,UNIT_TYPES);
  for(const city of state.cities)if(!sameTeam(state,unit.seat,city.seat))blocked.add(city.tile);
  for(const piece of [...(state.barbarians?.parties || []),...(state.barbarians?.camps || [])])blocked.add(piece.tile);
  for(const tile of blocked)if(tile!==unit.tile && visible.has(tile))waters.delete(tile);
  const map=getMap(state);
  const distance=waterDistances(berth,map.byId,map.neighbors,Infinity,waters);
  const steps=distance.get(unit.tile);
  const course={port,path:[],steps,leg:null,unloadRound:null,cargo:manifest.cargo};
  if(steps===undefined)return course;
  const moves=new Set(legalMoves);
  let current=unit.tile;
  course.path.push(current);
  while(current!==berth) {
    const nextSteps=distance.get(current)-1;
    const candidates=map.neighbors(current).filter(id=>distance.get(id)===nextSteps && navigableStep(map.byId[current],map.byId[id]));
    current=candidates.find(id=>moves.has(id)) || candidates[0];
    course.path.push(current);
    if(manifest.cargo && moves.has(current))course.leg=current;
  }
  if(state.phase!=='playing' || !seatMayOrder(state,unit.seat) || (!manifest.cargo && !manifest.ready))return course;
  // Loading uses this turn. Unloading needs one movement point after arrival.
  const now=manifest.cargo ? unit.moves : 0;
  const next=voyageAllowance({...unit,voyageUnderway:unit.voyageStores});
  const afterToday=steps+1-now;
  const turns=afterToday<=0 ? 0 : 1+Math.ceil(Math.max(0,afterToday-next)/unit.maxMoves);
  course.unloadRound=state.round+turns;
  return course;
}
