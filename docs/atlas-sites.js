import {BUILDINGS} from './rules.js';
import {completedCityParcels,constructionParcel} from './city-parcels.js';
import {WORLD_WONDERS,WONDERS} from './wonders.js';
import {SCENIC_WORKS} from './scenic-works.js';

const defenses=new Set(['walls','modernWalls']);
const municipal=item=>Object.hasOwn(BUILDINGS,item) && !WORLD_WONDERS[item] && !SCENIC_WORKS[item] && !defenses.has(item) && item!=='harbor';

// Read only the plots in this observer's view. A parcel owns a single main
// model, including in older campaigns where several works share a city center.
export function atlasSites(board,cities,byId,fog=null){
  const sites=new Map(),detached=new Map();
  const live=id=>byId.has(id) && (!fog || fog.visible.has(id));
  const holding=(kind,item,owner)=>({kind,item,owner});
  for(const [id,cell] of Object.entries(board)){
    if(!byId.has(id) || !cell || (fog && !fog.explored.has(id)))continue;
    let site;
    if(live(id)){
      const owner=cell.visibleBuildingSeat ?? cell.owner;
      const physical=cell.visibleBuildings || [];
      if(cell.wonder)site=holding(WONDERS[cell.wonder]?'campus':'facility',cell.wonder,owner);
      else if(cell.facility){
        site=holding(WONDERS[cell.facility]?'campus':'facility',cell.facility,owner);
        if(cell.facilityCity){
          if(!detached.has(cell.facilityCity))detached.set(cell.facilityCity,{});
          detached.get(cell.facilityCity)[id]=cell;
        }
      }else if(physical.includes('harbor'))site=holding('harbor',physical.includes('shipyard')?'shipyard':'harbor',owner);
      else if(physical.length){
        const item=physical.at(-1);
        site=holding(WONDERS[item]?'campus':'facility',item,owner);
      }else if(cell.improvement){
        site={...holding('improvement',cell.improvement,owner),pillaged:!!cell.pillaged};
      }
    }
    if(!site && cell.naturalWonder)site=holding('nature',cell.naturalWonder,null);
    if(!site && cell.fieldStation)site=holding('station',cell.fieldStation,null);
    if(site)sites.set(id,site);
  }
  for(const city of cities){
    const parcels=completedCityParcels(city,detached.get(city.id));
    // Older saves can have a completed land site recorded in the city ledger
    // while its board cell lacks a facility. Do not reconstruct unseen sites.
    for(const [item,id] of parcels){
      if(live(id) && id!==city.tile && id!==city.portTile && !sites.has(id))
        sites.set(id,holding(WONDERS[item]?'campus':'facility',item,city.seat));
    }
    if(city.portTile && city.portTile!==city.tile && live(city.portTile) && parcels.has('harbor')){
      const yard=parcels.get('shipyard')===city.portTile;
      sites.set(city.portTile,holding('harbor',yard?'shipyard':'harbor',city.seat));
    }
    if(live(city.tile)){
      const physical=board[city.tile]?.visibleBuildings || [];
      const structures=[...new Set([...(city.buildings || []).filter(item=>parcels.get(item)===city.tile),...physical])];
      const annex=structures.findLast(municipal);
      const wall=structures.includes('modernWalls')?'modernWalls':structures.includes('walls')?'walls':null;
      sites.set(city.tile,{...holding('city','cityCenter',city.seat),city,annex,wall});
    }
  }
  for(const city of cities){
    const q=city.queue,id=constructionParcel(city,BUILDINGS);
    if(!live(id))continue;
    const site=sites.get(id);
    if(!site)sites.set(id,holding('works',q.item,city.seat));
    else site.construction=q.item;
  }
  for(const [id,site] of sites)if(board[id]?.pillaged && live(id))site.pillaged=true;
  return sites;
}

export function atlasFoundationKind(site) {
  if(site.kind==='city')return site.wall?'fort':'city';
  if(site.kind==='works' || site.kind==='harbor')return site.kind;
  return site.item;
}
