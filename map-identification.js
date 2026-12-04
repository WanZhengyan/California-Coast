import {completedCityParcels,constructionParcel} from './city-parcels.js';
// Identify what is physically on a surveyed hex, using the receiver's map view.
import {BUILDINGS,IMPROVEMENTS} from './rules.js';
import {TERRAIN_LABELS} from './maps.js';
import {waterKind} from './water-key.js';
import {NATURAL_WONDERS} from './natural-wonders.js';
import {FIELD_STATIONS} from './field-stations.js';
import {WONDERS,CIVIL_WONDERS} from './wonders.js';
import {SCENIC_WORKS} from './scenic-works.js';
import {translate} from './i18n.js';

function buildingKind(id){
  if(WONDERS[id])return 'University wonder';
  if(CIVIL_WONDERS[id]?.naturePreserve)return 'Nature preserve';
  if(CIVIL_WONDERS[id])return 'World wonder';
  if(SCENIC_WORKS[id])return 'Natural wonder project';
  if(id==='harbor')return 'Harbor district';
  return 'Municipal building';
}

export function mapIdentification(state,tile){
  if(!tile || (state.intel && !state.intel.explored.includes(tile.id)))return null;
  const id=tile.id, cell=state.board?.[id] || {};
  const surface=waterKind(tile) || TERRAIN_LABELS[tile.terrain];
  const features=[];
  function add(item,name,kind){
    if(name && !features.some(feature=>feature.item===item))features.push({item,name,kind});
  }
  add(cell.naturalWonder,NATURAL_WONDERS[cell.naturalWonder]?.name,'Natural wonder');
  add(cell.fieldStation,FIELD_STATIONS[cell.fieldStation]?.name,'Field station');
  if(state.intel && !state.intel.visible.includes(id))return {surface,features};
  const addBuilding=item=>{
    add(item,BUILDINGS[item]?.name,buildingKind(item));
    const feature=cell.pillaged && features.find(f=>f.item===item);
    if(feature)feature.pillaged=true;
  };
  addBuilding(cell.wonder);
  addBuilding(cell.facility);
  for(const item of cell.visibleBuildings || [])addBuilding(item);
  for(const city of state.cities){
    if(city.tile===id || city.portTile===id){
      for(const [item,site] of completedCityParcels(city,state.board))if(site===id)addBuilding(item);
    }else{
      for(const [item,site] of Object.entries(city.buildingSites || {})){
        if(site===id && city.buildings?.includes(item))addBuilding(item);
      }
    }
    const queue=city.queue;
    if(queue && constructionParcel(city,BUILDINGS)===id)
      add('construction:'+queue.item,BUILDINGS[queue.item].name,'Construction site');
  }
  const improvement=IMPROVEMENTS[cell.improvement];
  if(improvement)features.push({item:cell.improvement,name:improvement.name,kind:'Improvement',pillaged:Boolean(cell.pillaged)});
  return {surface,features};
}

export function mapFeatureText(feature,locale){
  const name=translate(feature.name,locale);
  if(feature.pillaged)return locale==='zh-CN' ? name+'（已遭掠夺）' : name+' (pillaged)';
  if(feature.kind!=='Construction site')return name;
  return locale==='zh-CN' ? name+'（在建）' : name+' (under construction)';
}
