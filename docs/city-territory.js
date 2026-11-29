import {hexDistance} from './hex-distance.js';

// Stable geometry breaks equal distances even in imported games whose city list
// has been sorted for display. A recorded city or construction ledger wins first.
function closestCity(cities,id) {
  let best=null,range=Infinity;
  for(const city of cities){
    const d=hexDistance(city.tile,id);
    if(!best || d<range || (d===range && (city.tile<best.tile || city.tile===best.tile && city.id<best.id))){
      best=city;range=d;
    }
  }
  return best;
}
const acquisitions={claim:'claim',contest:'claim',charterBorder:'charter',border:'natural'};

export function landCityId(state,id) {
  const cell=state.board?.[id];
  if(cell?.owner==null)return null;
  if(cell.cityId){
    if(state.intel || state.cities.some(city=>city.id===cell.cityId && city.seat===cell.owner))return cell.cityId;
  }
  // Old snapshots and partially restored accounts can be inspected before the
  // first authoritative action migrates them. Never infer a rival from fog.
  const cities=state.cities.filter(c=>c.seat===cell.owner);
  if(state.intel && state.intel.seat!==cell.owner)return null;
  const center=cities.find(c=>c.tile===id);
  if(center)return center.id;
  for(const account of [cell.facilityCity,cell.wonderCity,cell.portCity]){
    if(account && cities.some(c=>c.id===account))return account;
  }
  if(state.cityTerritoryVersion!==1){
    const ordered=[...cities].sort((a,b)=>a.id.localeCompare(b.id));
    const structure=ordered.find(c=>c.portTile===id || Object.values(c.buildingSites || {}).includes(id)) ||
      ordered.find(c=>c.queue?.site===id || c.queue?.portTile===id);
    if(structure)return structure.id;
    const entry=state.log?.findLast(e=>e.tile===id && Object.hasOwn(acquisitions,e.type) && e.city);
    if(entry && cities.some(c=>c.id===entry.city))return entry.city;
  }
  return closestCity(cities,id)?.id || null;
}

export function isCityTile(state,city,id) {
  return Boolean(city && state.board?.[id]?.owner===city.seat && landCityId(state,id)===city.id);
}

export function naturalCityParcel(state,city,id) {
  return isCityTile(state,city,id) && state.board[id].landOrigin==='natural' && !city.foundingTiles?.includes(id);
}

export function releaseReservedBerth(state,city) {
  const q=city.queue;
  if(q?.item!=='harbor' || !q.newBerth)return;
  const id=q.portTile,cell=state.board[id];
  if(cell?.cityId!==city.id || cell.landOrigin!=='harbor' || city.portTile===id)return;
  const {cityId,landOrigin,...rest}=cell;
  state.board[id]={...rest,owner:null};
}

export function cityTerritory(state,city) {
  if(!city)return [];
  return Object.keys(state.board).filter(id=>isCityTile(state,city,id));
}

export function restoreCityTerritory(state,map) {
  if(!state || state.phase!=='playing' || state.intel || state.cityTerritoryVersion===1)return state;
  const board={...state.board},cities=state.cities.map(city=>({...city}));
  const byId=new Map(cities.map(city=>[city.id,city]));
  const centers=new Map(cities.map(city=>[city.tile,city]));
  const expansionHistory=new Map();
  for(const entry of state.log || [])if(Object.hasOwn(acquisitions,entry.type) && entry.tile && entry.city)expansionHistory.set(entry.tile,entry);
  // An unfinished order never supersedes a completed building on the same tile.
  const ledger=new Map(),sorted=[...cities].sort((a,b)=>a.id.localeCompare(b.id));
  for(const city of sorted)for(const id of [city.buildings?.includes('harbor') && city.portTile,...Object.values(city.buildingSites || {})]){
    if(id && !ledger.has(id))ledger.set(id,city);
  }
  for(const city of sorted)for(const id of [city.queue?.site,city.queue?.portTile]){
    if(id && !ledger.has(id))ledger.set(id,city);
  }
  for(const [id,cell] of Object.entries(board)){
    const structure=ledger.get(id);
    // Old shipyards on neutral water had a berth ID but no political cell.
    // Completing or reserving a berth is a claim by that city's own shore.
    if(cell.owner==null){
      const berth=structure && (structure.buildings?.includes('harbor') && structure.portTile===id ||
        structure.queue?.item==='harbor' && structure.queue.portTile===id);
      if(berth && map.byId[id]?.terrain==='ocean'){
        board[id]={...cell,owner:structure.seat,cityId:structure.id,landOrigin:'harbor'};
        if(structure.queue?.item==='harbor' && !structure.portTile)structure.queue={...structure.queue,newBerth:true};
      }else if(cell.cityId || cell.landOrigin){
        const {cityId,landOrigin,...neutral}=cell;
        board[id]=neutral;
      }
      continue;
    }
    const seat=cell.owner,candidates=cities.filter(c=>c.seat===seat);
    const choices=[centers.get(id),byId.get(cell.cityId),byId.get(cell.facilityCity),byId.get(cell.wonderCity),
      byId.get(cell.portCity),structure,byId.get(expansionHistory.get(id)?.city)];
    const city=choices.find(candidate=>candidate && candidate.seat===seat) || closestCity(candidates,id);
    if(city){
      const entry=expansionHistory.get(id);
      const origin=cell.landOrigin || (entry?.city===city.id ? acquisitions[entry.type] :
        cell.portCity===city.id ? 'fishery' : city.portTile===id ? 'harbor' : 'legacy');
      board[id]={...cell,cityId:city.id,landOrigin:origin};
    }
  }
  for(const city of cities){
    if(Array.isArray(city.foundingTiles)){
      for(const id of city.foundingTiles)if(board[id]?.cityId===city.id)board[id].landOrigin='founding';
      continue;
    }
    // Older journals retained only the last 160 events. For a tile without
    // evidence, infer a founding grant only from its own original inner ring.
    const classic=!state.opening && city.originalSeat!=null;
    const original=classic ? map.starts[state.players[city.originalSeat]?.faction] || [] : map.neighbors(city.tile);
    const inner=original.filter(id=>id!==city.tile && board[id]?.cityId===city.id && !expansionHistory.has(id) &&
      !['mountains','ocean'].includes(map.byId[id]?.terrain));
    city.foundingTiles=[city.tile,...inner];
    for(const id of city.foundingTiles)if(board[id]?.cityId===city.id)board[id].landOrigin='founding';
  }
  return {...state,cities,board,cityTerritoryVersion:1};
}
