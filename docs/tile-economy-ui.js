import {BUILDINGS,IMPROVEMENTS,UNIT_TYPES,getCitizenWorkforce,getCityYield,getMap,getStats,getWorkingCity} from './rules.js';
import {RESOURCES,canSeeDeposits,connectedDeposit} from './resources.js';
import {landCityId} from './city-territory.js';
import {indexSiteDamage} from './operating-buildings.js';
import {fisheryPort} from './maritime.js';
import {usesNavalRules} from './water-navigation.js';
import {translate} from './i18n.js';

const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const kinds=['food','production','capital','science','culture','influence'];
const labels={food:['food','食物'],production:['production','生产力'],capital:['gold','金币'],science:['science','科技值'],culture:['culture','文化'],influence:['influence','影响力']};
const baseYield={farm:{food:2},orchard:{food:2},mine:{production:2},quarry:{production:2},lumberCamp:{production:2},fishery:{food:2,capital:1}};
const cached=new WeakMap();
function tileState(state,tile,holding){
  return {...state,board:{...state.board,[tile]:holding}};
}
function model(state,id,seat) {
  if(state.intel && !state.intel.visible.includes(id))return null;
  const map=getMap(state),tile=map.byId[id],cell=state.board[id];
  if(!tile || !cell)return null;
  const ownSeat=Number.isInteger(seat) && (!state.intel || state.intel.seat===seat);
  if(ownSeat && !canSeeDeposits(state,seat))return null;
  const resource=RESOURCES[cell.resource]?cell.resource:null;
  const occupied=cell.facility || cell.wonder || cell.naturalWonder || cell.visibleBuildings?.length ||
    state.cities.some(c=>c.tile===id || c.portTile===id || c.queue?.site===id || Object.values(c.buildingSites||{}).includes(id));
  let item=resource?RESOURCES[resource].improvement:cell.improvement;
  if(!item && ownSeat && cell.owner===seat && !occupied && getWorkingCity(state,id)){
    if(['plains','coast','urban'].includes(tile.terrain))item='farm';
    else if(['forest','hills'].includes(tile.terrain))item='mine';
  }
  if(!baseYield[item])return null;
  const built=cell.improvement===item, damaged=built && !!cell.pillaged;
  const occupiedSite=!built && occupied;
  const output={...baseYield[item]};
  if(resource) {
    const key=['citrus','grain','fish'].includes(resource)?'food':'production';
    output[key]=(output[key] || 0)+1;
  }
  const result={item,resource,built,damaged,occupiedSite,output,scope:'base',owned:ownSeat && cell.owner===seat,canSupply:false,work:null,city:null};
  if(!ownSeat || (cell.owner!=null && cell.owner!==seat))return result;
  const onWater=item==='fishery';
  let city=null,afterCell={...cell,improvement:item,pillaged:false};
  if(onWater){
    if(built)city=getWorkingCity(state,id);
    else if(!occupiedSite){
      const surveyed=usesNavalRules(state) && state.intel ? new Set(state.intel.explored) : null;
      city=fisheryPort(state,seat,id,map.byId,map.neighbors,surveyed);
      if(city)afterCell={...afterCell,owner:seat,cityId:city.id,portCity:city.id};
    }
  }else if(cell.owner===seat)city=getWorkingCity(state,id);
  if(!city || city.seat!==seat || occupiedSite)return result;
  // For each city compute the improvement's marginal return with its actual
  // research, charters and limits. Keep citizen assignments in both snapshots
  // healthy so their underlying terrain output is shown separately.
  const before=tileState(state,id,{...afterCell,improvement:null});
  const after=tileState(state,id,afterCell);
  const oldYield=getCityYield(before,city.id),newYield=getCityYield(after,city.id);
  result.output=Object.fromEntries(kinds.map(key=>[key,(newYield[key]||0)-(oldYield[key]||0)]));
  result.scope='city';
  result.city=city;
  result.canSupply=built && !damaged && (!resource || connectedDeposit(cell));
  if(!onWater){
    const workers=getCitizenWorkforce(damaged?after:state,city.id);
    const job=workers.eligibleTiles.find(j=>j.id===id);
    if(job)result.work={worked:!damaged && workers.workedTiles.some(j=>j.id===id),output:{food:job.output[0],production:job.output[1],science:job.output[2]}};
  }
  return result;
}

export function tileEconomy(state,tile,seat){
  let entries=cached.get(state);
  if(!entries){entries=new Map();cached.set(state,entries);}
  const key=(seat??'gallery')+'|'+tile;
  if(!entries.has(key))entries.set(key,model(state,tile,seat));
  return entries.get(key);
}

function amounts(output,lang) {
  const zh=lang==='zh-CN';
  return kinds.filter(key=>output[key]).map(key=>(output[key]>0?'+':'')+output[key]+' '+labels[key][Number(zh)]).join(zh?'，':', ') || '0';
}

export function tileEconomyRows(state,tile,seat,lang) {
  const m=tileEconomy(state,tile,seat);
  if(!m)return [];
  const zh=lang==='zh-CN', L=(en,cn)=>zh?cn:en;
  const good=m.resource && translate(RESOURCES[m.resource].name,lang);
  const work=translate(IMPROVEMENTS[m.item]?.name || m.item,lang);
  const name=m.city && (m.city.name===getMap(state).byId[m.city.tile]?.name ? translate(m.city.name,lang):m.city.name);
  const row=(label,value)=>({label,value});
  const title=m.damaged?L('Pillaged','已遭掠夺'):m.built?L('Improvement','地块改良'):L('Improvement preview','改良预览');
  const role=translate(UNIT_TYPES[m.item==='fishery'?'workboat':'builder'].name,lang);
  const rows=[row(title,m.built?work:role+' · '+work)];
  if(m.occupiedSite){rows.push(row(L('Site in use','地块已占用'),L('A new improvement cannot be built here.','此处无法新建改良设施。')));return rows;}
  const value=amounts(m.output,lang);
  const stock=good?' +1 '+good:'';
  const gains=row(m.damaged?(m.scope==='city'?L('Supply after repair','修复后每次收获'):L('Restored base yield when supplied','修复并接入城市后的基础收益')):m.canSupply?L('Automatic yield','自动收获'):m.scope==='city'?L('Automatic yield after improvement','改良后自动收获'):L('Base yield when supplied','接入城市后的基础收益'),
    value+(stock?(zh?'；库存':' · Stock')+stock:''));
  rows.push(gains);
  if(m.scope==='city'){
    if(m.damaged)rows.push(row(L('Current supply','当前供应'),L('0 until repaired','修复前为 0')));
    else if(good)rows.push(row(m.canSupply?L('Supplying','供应中'):L('Current supply','当前供应'),m.canSupply?name:L('0 until improved','改良前为 0')));
    if(m.work)rows.push(row(m.work.worked?L('Assigned citizen','已分配市民'):L('Unworked · if assigned','未分配市民 · 分配后'),amounts(m.work.output,lang)));
  }else if(m.owned && !m.built){
    rows.push(row(L('Supply route needed','所需供应路线'),m.item==='fishery'?L('Connect to an operating harbor.','需接入运作中的港口。'):L('Within two connected land steps of its city.','需在所属城市两步相连的领土内。')));
  }else if(m.owned && m.built){
    rows.push(row(L('Current supply','当前供应'),m.damaged?L('0 until repaired','修复前为 0'):m.item==='fishery'?L('0 · operating harbor needed','0 · 需接入运作中的港口'):L('0 · outside the city supply route','0 · 位于城市供应范围外')));
  }
  return rows;
}

// Project only the owner's known, currently pillaged building. City terrain
// output and the civilization's council/treasury rates are evaluated through
// the same machinery as the next harvest, including the restored harbor.
const losses=new WeakMap();
export function offlineInstallationRows(state,tile,seat,lang){
  const cell=state.board[tile];
  if(!cell?.pillaged || cell.owner!==seat || !Number.isInteger(seat) || (state.intel && (state.intel.seat!==seat || !state.intel.visible.includes(tile))))return [];
  const city=state.cities.find(c=>c.id===landCityId(state,tile));
  const offline=Object.entries(city?.damagedBuildings || {}).filter(([,id])=>id===tile).map(([item])=>item);
  if(!offline.length)return [];
  let cache=losses.get(state);if(!cache){cache=new Map();losses.set(state,cache);}
  if(!cache.has(tile)){
    const restored={...city};indexSiteDamage(restored,offline,tile,false);
    const after={...tileState(state,tile,{...cell,pillaged:false}),cities:state.cities.map(c=>c.id===city.id?restored:c)};
    const beforeYield=getCityYield(state,city.id),afterYield=getCityYield(after,city.id);
    const beforeStats=getStats(state,seat),afterStats=getStats(after,seat);
    const output={food:afterYield.food-beforeYield.food,production:afterYield.production-beforeYield.production};
    for(const key of ['capital','science','culture','influence']) output[key]=afterStats[key+'Income']-beforeStats[key+'Income'];
    cache.set(tile,output);
  }
  const result=cache.get(tile);
  if(!kinds.some(k=>result[k]))return [];
  return [{label:lang==='zh-CN'?'修复后的每回合增量':'Per-turn gain from repair',value:amounts(result,lang)}];
}

export function tileEconomyMarkup(rows){
  return rows.length?'<dl class="tile-economy" translate="no">'+rows.map(({label,value})=>'<div><dt>'+escape(label)+'</dt><dd>'+escape(value)+'</dd></div>').join('')+'</dl>':'';
}

export function siteItemNames(items,lang) {
  return items.map(item=>translate((IMPROVEMENTS[item] || BUILDINGS[item])?.name || item,lang)).join(lang==='zh-CN'?'、':', ');
}
