import {getMap} from './rules.js';
import {cityTransferText} from './city-events.js';
import {observedRank} from './combat-training.js';
import {buildingWorks} from './operating-buildings.js';
import {completedCityParcels} from './city-parcels.js';
import {CIVILIZATIONS,foundedCapital} from './civilizations.js';
import {VESSELS} from './maritime.js';
import {REGIMENTS} from './regiments.js';
import {observeContacts,diplomacyView} from './diplomacy.js';
import {alliedFreightPorts} from './coastal-freight.js';
import {chartedWaterways} from './waterways.js';
import {usesNavalRules} from './water-navigation.js';
import {actingPerspective,publicTeamPhase} from './team-turns.js';
import {sameTeam} from './teams.js';
import {NATURAL_WONDERS} from './natural-wonders.js';
import {observedScenicWorks} from './scenic-works.js';
import {allowsScience,FUTURE_TECH_IDS,FINAL_SCIENCE_TECH} from './victory-rules.js';
// All regions use the same odd-row, point-up hex grid. Cached footprints contain
// only public geometry; never cache occupancy, observations, or player data here.
const footprints = new Map();
const fieldSight = 2;

// A handbook or a historical game without discoveries uses the basic radius.
export function getSightRadius(type,player) {
  const definition=VESSELS[type] || REGIMENTS[type];
  return definition?.domain==='sea' && player?.technologies?.includes('celestialNavigation') ? 3 : fieldSight;
}
export {getSightRadius as unitSight};

function observesSeat(state,seat,owner) {
  return owner!=null && (owner===seat || Boolean(state.teams && sameTeam(state,seat,owner)));
}

function footprint(id, radius) {
  const key=id+'@'+radius;
  if (footprints.has(key)) return footprints.get(key);
  const [col,row] = id.split(',').map(Number);
  const q = col-Math.floor(row/2);
  const tiles=[];
  for (let dr=-radius; dr<=radius; dr++) {
    for (let dq=Math.max(-radius,-dr-radius); dq<=Math.min(radius,-dr+radius); dq++) {
      const r=row+dr;
      tiles.push((q+dq+Math.floor(r/2))+','+r);
    }
  }
  footprints.set(key,tiles);
  return tiles;
}

export function sightFrom(state, tile) {
  return footprint(tile,fieldSight).filter(id=>Object.hasOwn(state.board,id));
}

export function getVisibleTiles(state, seat, scenery) {
  if (state.intel?.seat===seat) return new Set(state.intel.visible);
  const visible = new Set();
  const reveal=(tile,radius)=>{
    for (const id of footprint(tile,radius)) {
      if (Object.hasOwn(state.board,id)) visible.add(id);
      else scenery?.add(id);
    }
  };
  const observes=owner=>observesSeat(state,seat,owner);
  for (const unit of state.units) if (observes(unit.seat)) reveal(unit.tile,getSightRadius(unit.type,state.players?.[unit.seat]));
  for (const city of state.cities) if (observes(city.seat)) {
    reveal(city.tile,state.players?.[city.seat]?.technologies?.includes('aerialSurvey') ? 3 : fieldSight);
    const berth=state.board[city.portTile];
    if (berth?.owner===city.seat && (!berth.cityId || berth.cityId===city.id) &&
        buildingWorks(city,'harbor') && state.players[city.seat]?.technologies?.includes('radar')) reveal(city.portTile,4);
  }
  for (const [id,holding] of Object.entries(state.board)) if (observes(holding.owner)) visible.add(id);
  return visible;
}

// Merge only discoveries, never private city or army snapshots. Older games
// already have one chart per seat and can share them on their first reload.
function teamMemory(state,seat) {
  const own=state.exploration?.[seat] || {};
  if (!state.teams) return own;
  let chart=own;
  for (let i=0;i<state.teams.length;i++) {
    if (i===seat || !sameTeam(state,seat,i)) continue;
    for (const [id,deposit] of Object.entries(state.exploration?.[i] || {})) {
      if (Object.hasOwn(chart,id) && (chart[id] || !deposit)) continue;
      if (chart===own) chart={...own};
      chart[id]=deposit;
    }
  }
  return chart;
}

export function getVision(state, seat, memory=state.intel ? null : teamMemory(state,seat), scenery) {
  const visible=getVisibleTiles(state,seat,scenery);
  const explored=new Set(state.intel?.seat===seat ? state.intel.explored : Object.keys(memory || {}));
  for (const id of visible) explored.add(id);
  return {visible,explored};
}

function teamSurveyed(state,seat) {
  return state.players[seat].surveyEnabled!==false ||
    Boolean(state.teams && state.players.some((p,i)=>sameTeam(state,seat,i) && p.surveyEnabled===true));
}

// Immutable map of previously observed terrain and its deposit, per seat.
// Ownership, military positions and improvements are live intelligence, never remembered as facts.
export function rememberVision(state, previous) {
  if (!state || state.intel) return state;
  const teamSight=new Map(),teamScenery=new Map();
  const sights=state.players.map((_,seat)=>{
    const team=state.teams?.[seat] ?? seat;
    if (!teamSight.has(team)) {
      const scenery=new Set();
      teamSight.set(team,getVisibleTiles(state,seat,scenery));
      teamScenery.set(team,scenery);
    }
    return teamSight.get(team);
  });
  // Only public coordinates enter this separate chart. An off-board hex never
  // becomes a legal destination, city plot, observed holding or resource.
  const sceneryCharts=state.players.map((_,seat)=>{
    const previous=state.sceneryCharts?.[seat] || [];
    const seen=teamScenery.get(state.teams?.[seat] ?? seat);
    if(!seen.size)return previous;
    const chart=new Set(previous);for(const id of seen)chart.add(id);
    return chart.size===previous.length ? previous : [...chart];
  });
  const discoveries=[];
  const exploration=sights.map((visible,seat)=>{
    const old=state.exploration?.[seat] || {};
    let known=old;
    const surveyed=teamSurveyed(state,seat);
    for(const id of visible) {
      const wonder=state.board[id].naturalWonder;
      if(wonder && !Object.hasOwn(old,id))discoveries.push({round:state.round,seat,type:'discovery',tile:id,wonder,text:'Discovered '+NATURAL_WONDERS[wonder].name+'.'});
      const resource=surveyed ? state.board[id].resource ?? null : null;
      if(known[id]===resource) continue;
      if(known===old) known={...old};
      known[id]=resource;
    }
    return known;
  });
  const oldLog=new Set(previous?.log || state.log);
  const log=state.log.map(entry=>{
    if(oldLog.has(entry) || entry.audience!=null || !entry.tile) return entry;
    const audience=sights.reduce((mask,visible,seat)=>visible.has(entry.tile) ? mask|(1<<seat) : mask,0);
    return {...entry,audience};
  });
  const contacts=sights.map((visible,seat)=>observeContacts(state,seat,visible));
  const introductions=[];
  if (previous?.contacts && state.phase==='playing') contacts.forEach((records,seat)=>{
    let earlier;
    for(const id of Object.keys(records)) {
      if(previous.contacts[seat]?.[id]) continue;
      // A loaded game can already have a diplomatic contact in present sight
      // before its first order writes that observation to the save.
      earlier ??= observeContacts(previous,seat,getVisibleTiles(previous,seat));
      if(earlier[id]) continue;
      const civ=CIVILIZATIONS[state.players[id].faction];
      if(civ) introductions.push({round:state.round,seat,type:'contact',target:Number(id),text:'First contact with '+civ.name+'.'});
    }
  });
  const firstOrder=introductions.length ? state.log.findIndex(e=>!oldLog.has(e)) : -1;
  const split=firstOrder<0 ? log.length : firstOrder;
  return {...state,contacts,exploration,...(sceneryCharts.some(chart=>chart.length) && {sceneryCharts}),log:introductions.length || discoveries.length
    ? [...log.slice(0,split),...introductions,...log.slice(split),...discoveries].slice(-160) : log};
}

const publicShape=(object,keys)=>Object.fromEntries(keys.filter(key=>Object.hasOwn(object,key)).map(key=>[key,object[key]]));
function observedEvent(entry,seat,knownSeats) {
  if (entry.type==='end' && !knownSeats.has(entry.seat)) {
    return {round:entry.round,type:'end',text:'An unmet civilization ended its turn.'};
  }
  if(entry.seat===seat || ['start','end','finish','victory'].includes(entry.type)) {
    const {audience,...copy}=entry;
    return copy;
  }
  if(['capture','raze'].includes(entry.type) && (entry.from===seat || entry.audience & (1<<seat)))
    return publicShape(entry,['round','seat','type','tile','city','cityName','from','text']);
  if((entry.audience & (1<<seat)) && ['pillage','buyRepair','repairComplete'].includes(entry.type))
    return publicShape(entry,['round','seat','type','tile','item','text']);
  if (!(entry.audience & (1<<seat)) || !['move','found'].includes(entry.type)) return null;
  // Enemy orders must not reveal the route from fog, the hidden target's city name,
  // composition, queue, or the seat IDs that also witnessed this event.
  return {round:entry.round,seat:entry.seat,tile:entry.tile,type:'observation',text:'Activity spotted in view.'};
}

// A room snapshot already contains only this seat's observations. Reconcile
// old fog masks with the political cells actually delivered to the client.
// Building ledgers, past contacts and remembered terrain do not confer sight.
function reconcileSeatSight(view,seat) {
  const visible=new Set(view.intel.visible),explored=new Set(view.intel.explored);
  const previousVisible=visible.size,previousExplored=explored.size;
  for(const id in view.board){
    if(observesSeat(view,seat,view.board[id].owner))visible.add(id);
  }
  for(const id of visible)explored.add(id);
  if(visible.size===previousVisible && explored.size===previousExplored)return view;
  return {...view,intel:{...view.intel,visible:[...visible],explored:[...explored]}};
}

export function projectForSeat(state,seat) {
  if(!state) return state;
  if(state.intel?.seat===seat) return reconcileSeatSight(state,seat);
  state=actingPerspective(state,seat);
  const memory=teamMemory(state,seat);
  const edgeSight=new Set();
  const {visible,explored}=getVision(state,seat,memory,edgeSight);
  const edgeChart=new Set(edgeSight);
  for(const [index,chart] of (state.sceneryCharts || []).entries()) {
    if(observesSeat(state,seat,index)) for(const id of chart)edgeChart.add(id);
  }
  const surveyed=teamSurveyed(state,seat);
  // Rival construction and city accounts stay private. Only completed structures
  // missing from a currently sighted tile's board record belong here.
  const sightedBuildings=new Map();
  for(const city of state.cities){
    if(city.seat===seat)continue;
    for(const [item,id] of completedCityParcels(city,state.board)){
      const cell=state.board[id];
      if(!visible.has(id) || !cell || cell.facility===item || cell.wonder===item)continue;
      if(!sightedBuildings.has(id))sightedBuildings.set(id,{visibleBuildings:[],visibleBuildingSeat:city.seat});
      sightedBuildings.get(id).visibleBuildings.push(item);
    }
  }
  const knownLandmarks=new Set();
  const board=Object.fromEntries(Object.entries(state.board).map(([id,cell])=>{
    if (cell.naturalWonder && explored.has(id)) knownLandmarks.add(cell.naturalWonder);
    if(visible.has(id)) {
      const {resource,repairWork,...fields}=cell;
      if(repairWork && seat===cell.owner)fields.repairWork=repairWork;
      if (resource && surveyed) fields.resource=resource;
      return [id,Object.assign(fields,sightedBuildings.get(id))];
    }
    const cellMemory={owner:null,level:0,improvement:null};
    if(explored.has(id) && cell.fieldStation)cellMemory.fieldStation=cell.fieldStation;
    if(explored.has(id) && cell.naturalWonder)cellMemory.naturalWonder=cell.naturalWonder;
    if (memory[id] && surveyed) cellMemory.resource=memory[id];
    return [id,cellMemory];
  }));
  const players=state.players.map((player,index)=>index===seat ? player :
    publicShape(player,['name','bot','faction','color','eliminated',...(state.phase==='finished'?['score']:[])]));
  const cities=state.cities.filter(c=>c.seat===seat || visible.has(c.tile)).map(c=>c.seat===seat ? c :
    {...publicShape(c,['id','name','seat','tile','hp','maxHp','population','originalSeat','occupiedBy','occupationHarvests','breach']),buildings:[]});
  const units=state.units.filter(u=>u.seat===seat || visible.has(u.tile)).map(u=>u.seat===seat ? u :
    {...publicShape(u,['id','seat','type','tile','hp','maxHp','maxMoves','fortified','drill']),
      ...observedRank(state,u)});
  // A founder remembers their first capital even after losing sight of it.
  // Campaigns predating the settler opening began with a capital for every seat.
  const hasFoundedCapital=foundedCapital(state,seat);
  const diplomacy=diplomacyView(state,seat,visible),knownSeats=new Set(diplomacy.map(record=>record.seat));
  const view={...publicShape(state,['rulesVersion','campaignVariety','manualPromotions','warSupportRules','influencePlanning','fieldCommandRevision','researchPace','civilizationTraits','opening','mapId','mapShape','mapSize','waterLayout','openingFootprint','scoreTarget','victoryMode','futureCouncil','scienceVictoryMethod','practice','difficulty','firstSeat','naturalWonderVersion','round','turn','phase','victoryReason','winners','wonderRegistry']),
    ...(state.teams ? {teams:[...state.teams]} : {}),
    ...(state.teamPhase ? {teamPhase:publicTeamPhase(state,seat)} : {}),
    actionsLeft:state.turn===seat?state.actionsLeft:0, board,players,cities,units,
    log:state.log.map(e=>observedEvent(e,seat,knownSeats)).filter(Boolean),intel:{seat,diplomacy,hasFoundedCapital,...(edgeChart.size && {edgeSight:[...edgeSight],edgeChart:[...edgeChart]}),...(state.teams ? {teamSurveyed:surveyed} : {}),visible:[...visible],explored:[...explored],battles:state.battleReports?.[seat] || []}};
  // Publish the last milestone only to seats that have met the rival. Recompute
  // on each projection so first contact, elimination and reloads need no log.
  if(state.phase==='playing' && allowsScience(state) && !state.practice && !players[seat].eliminated){
    const rivals=diplomacy.filter(row=>{
      if(row.relation!=='rival' || row.eliminated)return false;
      const known=state.players[row.seat].technologies;
      return known && !known.includes(FINAL_SCIENCE_TECH) &&
        FUTURE_TECH_IDS.every(id=>id===FINAL_SCIENCE_TECH || known.includes(id));
    });
    if(rivals.length)view.intel.scienceRivals=rivals.map(row=>row.seat);
  }
  const scenicRegistry=observedScenicWorks(state,knownLandmarks);
  if (Object.keys(scenicRegistry).length) view.scenicRegistry=scenicRegistry;
  if (state.waterways) view.waterways=chartedWaterways(state.waterways,explored,getMap(state));
  if (usesNavalRules(state)) {
    const occupied=state.cities.flatMap(city=>[city.portTile,city.queue?.portTile]);
    view.intel.visibleBerths=[...new Set(occupied.filter(id=>id && visible.has(id)))].sort();
  }
  if (state.campaignVariety===1) view.intel.alliedFreightPorts=alliedFreightPorts(state,seat,visible);
  if (state.barbarians) {
    const shown=entries=>(entries||[]).filter(e=>visible.has(e.tile))
      .map(e=>publicShape(e,['id','tile','type','hp','maxHp']));
    view.barbarians={camps:shown(state.barbarians.camps),parties:shown(state.barbarians.parties)};
  }
  // External seats read these projected strings directly, without the HUD.
  for(const entry of view.log) {
    if((entry.type!=='capture' && entry.type!=='raze') || (entry.seat!==seat && entry.from!==seat))continue;
    const text=cityTransferText(view,entry,seat);
    if(text)entry.text=text;
  }
  return view;
}
