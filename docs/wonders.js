import {operatingCity} from './operating-buildings.js';
import {resumeWork} from './works.js';
import {isCityTile} from './city-territory.js';
// University names are historical inspirations. Their host city belongs to this campaign.
export const WONDERS = {
  ucla: {grant:5, specialty:'culture', terrain:['urban','coast'], name:'UCLA', civic:'charter', required:18, science:1, culture:3,
    description:'A public arts campus generating 3 culture and 1 science per turn.'},
  stanford: {grant:7, specialty:'production', terrain:['plains','urban'], name:'Stanford University', tech:'industry', required:22, science:2, production:2,
    description:'An engineering quad generating 2 production and 2 science per turn.'},
  berkeley: {grant:6, specialty:'science', terrain:['forest','hills'], name:'UC Berkeley', civic:'conservation', required:21, science:4,
    description:'A public research campus generating 4 science per turn.'},
  caltech: {grant:8, specialty:'science', terrain:['hills','plains'], name:'Caltech', tech:'steam', required:25, science:5,
    description:'A research observatory generating 5 science per turn.'}
};

// These world wonders compete internationally but do not grant university honors.
export const CIVIL_WONDERS = {
  pointLomaLighthouse:{name:'Old Point Loma Lighthouse',region:'sd',era:'frontier',tech:'navigation',required:22,grant:5,
    terrain:['coast','plains','hills'],yields:{capital:3,science:1},
    siteHint:'In San Diego, choose open coast, plains or hills within two hexes of the city beside charted open sea.',
    description:'Coastal navigation brings in 3 gold and 1 science per harvest.'},
  cableCarPowerhouse:{name:'Cable Car Powerhouse',region:'sf',era:'industrial',tech:'steam',required:32,grant:8,
    terrain:['urban','plains','hills'],yields:{production:4,capital:3},
    siteHint:'In San Francisco, choose an open hill, or urban land or plains beside a charted hill, within two hexes of the city.',
    description:'The cable works generate 4 production for this city and 3 gold per harvest.'},
  mountWilsonObservatory:{name:'Mount Wilson Observatory',region:'la',era:'modern',tech:'radio',required:40,grant:10,
    terrain:['hills','forest'],yields:{science:8},laboratoryScience:2,
    siteHint:'In Los Angeles, choose an open hill, or forest beside a charted hill or mountain, within two hexes of the city.',
    description:'Generates 8 science per harvest, plus 2 if this city has a working Research Laboratory.'},
  spreckelsPavilion:{name:'Spreckels Organ Pavilion',region:'sd',era:'modern',civic:'publicRadio',building:'theatreSquare',required:38,grant:9,
    terrain:['urban','plains'],yields:{culture:7,capital:2},
    siteHint:'In San Diego, choose open urban land or plains within two hexes of a city with a working Theatre Square.',
    description:'Public organ concerts generate 7 culture and 2 gold per harvest.'},
  californiaAqueduct:{name:'California Aqueduct',era:'industrial',tech:'hydrography',required:32,grant:8,
    terrain:['plains','urban','coast'],
    siteHint:'Choose open flat land within two hexes of the city beside a river or a working friendly farm or orchard.',
    description:'Adds 2 housing and 1 food per working farm or orchard assigned to this city, up to 3 extra food.'},
  hollywoodBowl:{name:'Hollywood Bowl',era:'modern',civic:'exposition',required:36,grant:10,
    terrain:['hills'],yields:{culture:5},
    siteHint:'Choose an open hill within two hexes of the city.',
    description:'Earns 5 culture per harvest. While this city hosts a festival, earn another 3 culture and 2 influence per harvest.'},
  liveOakGrove:{name:'Coast Live Oak Grove',naturePreserve:true,era:'frontier',civic:'publicWorks',required:16,grant:3,
    terrain:['urban','coast','forest','plains','hills'],yields:{food:1,culture:1},
    siteHint:'Choose any open land within two hexes of the city.',
    description:'The grove provides 1 food and 1 culture per harvest.'},
  poppyReserve:{name:'California Poppy Reserve',naturePreserve:true,era:'frontier',civic:'irrigationDistricts',required:18,grant:3,
    terrain:['plains'],yields:{food:2,culture:1},
    siteHint:'Choose open plains within two hexes of the city.',
    description:'The flowering meadow provides 2 food and 1 culture per harvest.'},
  ridgeLookout:{name:'Ridge Lookout Trail',naturePreserve:true,era:'industrial',tech:'cartography',required:20,grant:4,
    terrain:['urban','coast','forest','plains','hills'],yields:{science:2,production:1},
    siteHint:'Choose open foothills, or open land beside a charted mountain, within two hexes of the city.',
    description:'Ridge surveys generate 2 science and 1 production per harvest.'}
};
export const WORLD_WONDERS={...WONDERS,...CIVIL_WONDERS};

export function universityYield(city, yieldName) {
  return operatingCity(city).buildings.reduce((total, item) => total + (WONDERS[item]?.[yieldName] || 0) + Number(city.campusHonors?.includes(item) && WONDERS[item]?.specialty===yieldName || false), 0);
}

export function universitiesUnlockedBy(project) {
  return Object.values(WONDERS).filter(w => (w.tech || w.civic) === project).map(w => w.name);
}

// Screen, AI and authoritative orders use the same catalogue of possible sites.
export function surveyCampus(state, city, item, map, distance) {
  const campus=WORLD_WONDERS[item];
  if (!city || !campus) return [];
  const reserved=new Set(state.cities.flatMap(c=>[c.tile,c.portTile,c.id===city.id ? null : c.queue?.site]).filter(Boolean));
  const sites=[];
  for (const [id,holding] of Object.entries(state.board)) {
    if (!isCityTile(state,city,id) || holding.improvement || holding.facility || holding.resource || holding.naturalWonder || holding.wonder || reserved.has(id)) continue;
    const tile=map.byId[id], range=distance(city.tile,id);
    if (range>2 || !tile || ['ocean','mountains'].includes(tile.terrain)) continue;
    const favored=campus.terrain.includes(tile.terrain);
    sites.push({id,name:tile.name,q:tile.q,r:tile.r,range,terrain:tile.terrain,favored});
  }
  return sites.sort((a,b)=>Number(b.favored)-Number(a.favored)||a.range-b.range||a.r-b.r||a.q-b.q);
}

export function campusStatus(state,item) {
  if (state.wonderRegistry?.[item]==='complete' || state.cities.some(c=>c.buildings.includes(item))) return 'complete';
  if (state.wonderRegistry?.[item]==='commissioned' || state.cities.some(c=>c.queue?.item===item)) return 'commissioned';
  return 'open';
}

export function updateCampusRegistry(state) {
  // Availability is public. Host cities, positions and queue progress are private to each view.
  const registry={};
  for (const city of state.cities) {
    if (WORLD_WONDERS[city.queue?.item]) registry[city.queue.item]='commissioned';
  }
  for (const city of state.cities) {
    for (const id of city.buildings) if (WORLD_WONDERS[id]) registry[id]='complete';
  }
  // Once built, a wonder's charter stays closed even if the building is destroyed.
  for(const [item,status] of Object.entries(state.wonderRegistry || {})){
    if(status==='complete' && Object.hasOwn(WORLD_WONDERS,item))registry[item]='complete';
  }
  state.wonderRegistry=registry;
}

export function settleCampusRace(state, winner, item, record) {
  for (const city of state.cities) {
    const project=city.queue;
    if (city.id===winner.id || project?.item!==item) continue;
    const refund=project.grant||0;
    state.players[city.seat].capital+=refund;
    city.queue=null;
    city.productionRevision=(city.productionRevision || 0)+1;
    record(state,city.seat,'wonder-refund',CIVIL_WONDERS[item] ? 'A competing city completed this world wonder. Your construction deposit was returned.' : 'A competing campus opened first. The charter fee was returned.',city.tile,
      {item,city:city.id,refund});
  }
  // A parked project loses the same global race as one still in the queue.
  for (const city of state.cities) resumeWork(city,item);
  state.wonderRegistry={...state.wonderRegistry,[item]:'complete'};
}
