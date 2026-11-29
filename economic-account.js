import {BUILDINGS,UNIT_TYPES,getCityYield,getStats} from './rules.js';
import {RESOURCES,SHIPMENT} from './resources.js';

// A fixed price basis makes old/new formations and different eras comparable.
export const ECONOMIC_VALUES=Object.freeze({center:12,resident:2,development:2,depot:6,road:4,record:3,goldPerPoint:3});
const buildCharges=3;
const v=ECONOMIC_VALUES;
function unitValue(unit,definition){
  const charges=unit.type==='builder' ? buildCharges : definition.charges;
  return charges ? definition.required*Math.max(0,Math.min(charges,unit.charges ?? charges))/charges : definition.required;
}

// The gallery and rival seat shapes do not carry a private treasury. Only the
// owning projection (or a complete local rules state) may open these accounts.
export function getEconomicAccount(state,seat,stats){
  const player=state?.players?.[seat];
  if(!Number.isInteger(seat) || !Number.isFinite(player?.capital) || (state.intel && state.intel.seat!==seat))return null;
  const assets={centers:0,residents:0,buildings:0,units:0,improvements:0,development:0,depots:0,roads:0,records:0,goods:0};
  const counts={...assets}, cities=[], ownIds=new Set(), centers=new Set();
  const structures=new Map(), formations=new Map(), installed=new Map();
  function completedBuilding(cityId,item){
    if(!Object.hasOwn(BUILDINGS,item))return;
    let items=installed.get(cityId);
    if(!items)installed.set(cityId,items=new Set());
    if(items.has(item))return;
    items.add(item);
    counts.buildings++;assets.buildings+=BUILDINGS[item].required;
    structures.set(item,(structures.get(item) || 0)+1);
  }
  const flow={food:0,production:0,science:0,culture:0,gold:0};
  for(const city of state.cities || []){
    if(city.seat!==seat)continue;
    ownIds.add(city.id);centers.add(city.tile);counts.centers++;
    counts.residents+=city.population;
    counts.depots+=Number(Boolean(city.wagonDepot));
    counts.records+=(city.atlasCopies || 0)+Number(Boolean(city.fieldCollection))+Number(Boolean(city.charter));
    for(const item of city.buildings || [])completedBuilding(city.id,item);
    for(const item of Object.keys(city.buildingSites || {}))completedBuilding(city.id,item);
    const {food,production}=getCityYield(state,city.id);
    flow.food+=food;flow.production+=production;
    cities.push({id:city.id,name:city.name,food,production});
  }
  for(const unit of state.units || []){
    if(unit.seat!==seat || unit.hp<=0 || !Object.hasOwn(UNIT_TYPES,unit.type))continue;
    const value=unitValue(unit,UNIT_TYPES[unit.type]);
    assets.units+=value;counts.units++;
    const entry=formations.get(unit.type) || {count:0,value:0};
    entry.count++;entry.value+=value;formations.set(unit.type,entry);
  }
  for(const [tile,holding] of Object.entries(state.board || {})){
    if(holding?.owner!==seat)continue;
    // Historic exterior sites and the city's project register can identify the same building.
    if(holding.facility && ownIds.has(holding.facilityCity))completedBuilding(holding.facilityCity,holding.facility);
    if(holding.wonder && ownIds.has(holding.wonderCity))completedBuilding(holding.wonderCity,holding.wonder);
    // Founding sets the center to at least level 1. This is already in its value.
    counts.development+=Math.max(0,(holding.level || 0)-Number(centers.has(tile)));
    if(!holding.improvement || holding.pillaged)continue;
    counts.improvements++;
    assets.improvements+=holding.improvement==='fishery' ? UNIT_TYPES.workboat.required/UNIT_TYPES.workboat.charges : UNIT_TYPES.builder.required/buildCharges;
  }
  for(const road of new Set(player.wagonRoads || [])){
    // Road records persist after conquest; only serviceable domestic links count.
    let ends;try{ends=JSON.parse(road);}catch{continue;}
    if(Array.isArray(ends) && ends.length===2 && ends[0]!==ends[1] && ends.every(id=>ownIds.has(id)))counts.roads++;
  }
  for(const item of Object.keys(RESOURCES))counts.goods+=player.stockpile?.[item] || 0;
  assets.centers=counts.centers*v.center;assets.residents=counts.residents*v.resident;
  assets.development=counts.development*v.development;assets.depots=counts.depots*v.depot;
  assets.roads=counts.roads*v.road;assets.records=counts.records*v.record;
  assets.goods=counts.goods*SHIPMENT.gold/(SHIPMENT.goods*v.goldPerPoint);
  const council=state.intel?.councilIncome, gross=state.intel?.grossGoldIncome;
  if(!council || !Number.isFinite(gross))stats??=getStats(state,seat);
  flow.science=council?.science ?? stats.scienceIncome;
  flow.culture=council?.culture ?? stats.cultureIncome;
  flow.gold=gross ?? stats.grossCapitalIncome;
  const output=flow.food+flow.production+flow.science+flow.culture+flow.gold/v.goldPerPoint;
  const value=Object.values(assets).reduce((sum,part)=>sum+part,0);
  return {value,output,assets,counts,flow,cities,structures:[...structures],formations:[...formations]};
}

// User-facing snapshots are immutable until the next action or room response.
// The balance and its ledger share one valuation even when panning or translating.
const projections=new WeakMap();
export function playerEconomicAccount(state,seat,stats){
  if(!state?.intel || state.intel.seat!==seat)return getEconomicAccount(state,seat,stats);
  if(!projections.has(state))projections.set(state,getEconomicAccount(state,seat,stats));
  return projections.get(state);
}
