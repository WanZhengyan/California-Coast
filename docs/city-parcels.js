import {WORLD_WONDERS} from './wonders.js';
import {SCENIC_WORKS} from './scenic-works.js';

// Older cities can have completed buildings but no parcel register. A campus
// or scenic work always has its own site and must never be assumed downtown.
export function completedCityParcels(city,board){
  const parcels=new Map(),unsited=[];
  for(const item of city.buildings || []){
    const site=city.buildingSites?.[item];
    if(site)parcels.set(item,site);
    else if(item==='harbor' || item==='shipyard'){
      if(city.portTile)parcels.set(item,city.portTile);
    }
    else if(!WORLD_WONDERS[item] && !SCENIC_WORKS[item])unsited.push(item);
  }
  if(unsited.length){
    for(const [id,cell] of Object.entries(board || {})){
      if(cell?.facilityCity===city.id && unsited.includes(cell.facility))parcels.set(cell.facility,id);
    }
    for(const item of unsited)if(!parcels.has(item))parcels.set(item,city.tile);
  }
  return parcels;
}

// Construction is public only when the caller can see this city's queue.
export function constructionParcel(city,buildings){
  const queue=city.queue;
  if(!queue || !Object.hasOwn(buildings,queue.item))return null;
  if(queue.site || queue.portTile)return queue.site || queue.portTile;
  return queue.item==='harbor' || WORLD_WONDERS[queue.item] || SCENIC_WORKS[queue.item] ? null : city.tile;
}
