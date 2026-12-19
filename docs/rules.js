import {UNIT_TYPES} from './unit-types.js';
import {EMBARKED_MOVES,canEmbarkUnit,isEmbarkedUnit,isEmbarkationWater} from './embarkation.js';
export {UNIT_TYPES};
import {buildingDamaged,buildingWorks,operatingCity} from './operating-buildings.js';
import {completeRepair,commitPillage,occupiedRepairSite,orderRepair,pillageOffer,repairOptions} from './site-repairs.js';
import {ageRazePenalties,repairCityAtHarvest,restoreCaptureForecasts,getCaptureDecision,getRazePenalty,governorCaptureOrder,occupyCity,resolveCityCapture} from './city-capture.js';
export {getCaptureDecision,getRazePenalty};
import {cityLimitBonus,cityOutputPercent,getCityCapacity} from './city-capacity.js';
import {capacityOutput,roundHarvest} from './harvest-math.js';
export {getCityCapacity};
import {isCityManagementOrder,MAX_CITY_BATCH} from './city-order-batch.js';
import {unitLayer, canPlaceUnit, blockedUnitTiles} from './unit-occupancy.js';
import {ARREARS_REASON,rosterUpkeep,settlePayroll,unitUpkeep} from './unit-upkeep.js';
import {wallForEra,strongestWall,defenseProfile,creditedWallTiers} from './fortifications.js';
import {FORTIFICATIONS,cityCenterProject,restoreCityDefenses,batteryTargets,batteryOrder,fireBattery} from './city-defenses.js';
import {tradeCorridors,dispatchCaravan,harvestCaravans,workTimber,recallWagon,diversionRoads,divertWagon,establishDepot,gradeRoad,planOverlandCommerce,scheduleFoodLine,cancelFoodLine,fulfillFoodLine} from './land-commerce.js';
import {expeditionOrder,expeditionScout,runAtlasOrder} from './regional-atlas.js';
import {constructionTurns,councilFestivalIncome,incomeHorizon} from './harvest-forecast.js';
import {restoreFieldStations,placeFieldStations,visitFieldStation,nearestKnownStation,volunteerStationOrder} from './field-stations.js';
import {battleSupport,fundWar,openHostilities,proposeWarSupport,supportedDamage} from './war-support.js';
import {observeContacts,sendDelegation,proposeDelegation} from './diplomacy.js';
import {councilProjectCost} from './council-costs.js';
import {allowsConquest,allowsScience,SCIENCE_PROJECT,FUTURE_TECH_IDS,FINAL_SCIENCE_TECH,validVictoryMode} from './victory-rules.js';
import {endFestivalHarvest,festivalBenefit,openFestival,proposeFestival} from './city-festivals.js';
import {charterBenefit,grantCharter,proposeCharter} from './city-charters.js';
import {isCityTile,landCityId,releaseReservedBerth,restoreCityTerritory} from './city-territory.js';
import {advanceCityBorder, borderFee, paidBorderPurchases, planCityBorders, districtOrigin, MAX_CITY_RADIUS} from './city-expansion.js';
import {hexDistance,COLUMNS,ROWS} from './hex-distance.js';
import {canFundInfluenceOrder,checkInfluenceQuote,influenceOrderFees} from './influence-cost.js';
export {hexDistance,MAX_CITY_RADIUS};
import {advancementRoutes,trainedAs,serviceSpecialties,promotionOutcome,modernizeFormations,recoveryAt,nearestServiceStation} from './unit-service.js';
import {fleetBasin,flotillaMove} from './naval-plan.js';
import {usesNavalRules,navigableTile,navigableStep,waterKind} from './water-navigation.js';
import {waterLayoutFor} from './water-layout.js';
import {freightManifest,carryFreight} from './coastal-freight.js';
import {buyVoyageStores,beginVoyageTurn,navalStoresOrder,chartSortie} from './voyage-stores.js';
import {sailTo} from './naval-plan.js';
import {harborSites,fishingTask,runFishingTask} from './maritime.js';
import {revisionOf, advanceProduction, verifyProduction, parkedProduction, parkProject, resumeWork, purchasePrice, goldPerProduction, constructionQuote} from './works.js';
import {NATURAL_WONDERS, placeNaturalWonders, neighboringWonders} from './natural-wonders.js';
import {SCENIC_WORKS, getScenicWorkStatus,rememberScenicWorks} from './scenic-works.js';
export {SCENIC_WORKS,getScenicWorkStatus};
import {matchup, formationChoices, signalPosition} from './regiments.js';
import {WONDERS, CIVIL_WONDERS, WORLD_WONDERS, universityYield, surveyCampus, campusStatus, updateCampusRegistry, settleCampusRace} from './wonders.js';
import {getSightRadius, getVision, getVisibleTiles, projectForSeat, rememberVision, sightFrom} from './vision.js';
import {RESOURCES, populateDeposits, canSeeDeposits, canSurvey, SPECIAL_IMPROVEMENTS, serviceCity, connectedDeposit, resourceAccounts, bankHarvest, isProduce, shipGoods, planShipment} from './resources.js';
export {RESOURCES, canSeeDeposits, canSurvey};
import { assignWorkforce, CITY_FOCUS } from "./workforce.js";
import {FUTURE_CIVICS} from './future-civics.js';
import {councilAgenda,proposePolicy} from './assembly-plan.js';
import {ratifyPolicy} from "./policy.js";
import {extraHousing} from "./civic-agenda.js";
import { foodForecast, feedCity, waterAccess, settlerPopulationReason, SETTLER_RESIDENT_COST, SETTLER_MIN_POPULATION } from "./population.js";
// Shared rules for the browser and the authoritative room service.
import {campaignSeed, selectStarts, seededRandom, planGovernorTowns, MIN_CITY_DISTANCE} from './opening.js';
import {CIVILIZATIONS, MAX_PLAYERS, allocateCivilizations, capitalBonus, foundedCapital} from './civilizations.js';
import {validDifficulty,AI_STARTING_CITIES} from './ai-levels.js';
import {actingPerspective,activeTeamSeats,newTeamPhase,nextTeamPhase,seatMayOrder,teamResumeKey} from './team-turns.js';
import {getTeamId,sameTeam,teamLabel} from './teams.js';
export {getTeamId,sameTeam,teamLabel};
import { PORT_BUILDINGS, findPortSite, fisheryPort } from "./maritime.js";
import {nextTechnology} from './applied-science.js';
import {TECHS, CIVICS, ERAS, eraFor, councilTree} from './progression.js';
export {TECHS, CIVICS, ERAS, councilTree} from './progression.js';
export function getTradeDiversions(state,seat,id) {
  if(!state?.players[seat] || state.intel && state.intel.seat!==seat)return [];
  return diversionRoads(state,seat,id,getMap(state),getVision(state,seat).explored);
}
export function getLandRoutes(state,seat,origin) {
  if (!state?.players[seat] || state.intel && state.intel.seat!==seat) return [];
  return tradeCorridors(state,seat,origin,getMap(state),getVision(state,seat).explored);
}
export function getEra(state, seat) { return eraFor(state.players[seat]?.technologies, state.players[seat]?.civics); }
import {planWaterways, waterwayChart} from './waterways.js';
import {campaignChart, largeCampaignChart, neighborCoordinates, REGIONAL_SHAPE} from './region-shapes.js';
import {LOS_ANGELES, regionalMaps, MAP_SCALES, validMapId, validMapSize} from './maps.js';
export {CAMPAIGN_MAPS, validMapId, validMapSize} from './maps.js';
import {prepareBattle} from './battle-reports.js';
import {TRAINING_XP,militaryTraining,promotionOffer,promoteUnit,restoreServiceRanks,unitRank,rankAttackNote,chooseDrill,drillAttack,drillDefense,recordExperience,attackTrainingNote,defenseTrainingNote,counterTrainingNote} from './combat-training.js';
import {fieldPosition,holdGround} from './field-position.js';
import {attackMode,currentAttackStrength,fieldStrength,afterDefense} from './attack-mode.js';
import {barbarianRound,seedCamps,wildAt,wildForecast,resolveWildAttack} from "./barbarians.js";

export const MAX_ROUNDS = 30;
export const TARGET_SCORE = 125;
export const SCORE_TARGETS = Object.freeze([100,TARGET_SCORE,150]);
export function getScoreTarget(state) {
  const perSeat=SCORE_TARGETS.includes(state?.scoreTarget) ? state.scoreTarget : TARGET_SCORE;
  if (!state?.teams?.length) return perSeat;
  const counts=[0,0,0,0];
  for (const team of state.teams) counts[team]++;
  return perSeat*Math.max(...counts);
}
export const ACTIONS_PER_TURN = 2;
export const FACTIONS = CIVILIZATIONS;
export const TERRAIN_NAMES = {
  ocean: "Open water", coast: "Coast", plains: "Lowlands", urban: "Urban",
  forest: "Woodland", hills: "Foothills", mountains: "Mountains"
};

const SHORE = [0, 0, 0, 0, 0, 1, 2, 4, 5, 5, 6, 6, 7];
const STARTING_TERRITORY = [
  ["11,7", "10,7", "11,8"],
  ["4,7", "5,7", "5,8"],
  ["10,2", "9,2", "10,1"],
  ["15,3", "14,3", "15,4"]
];
// A district can mark a landmark, override its terrain, or both.
const DISTRICTS = {
  "0,4": ["Malibu", "coast"],
  "2,3": ["Topanga", "mountains"],
  "3,4": ["Topanga Canyon", "forest"],
  "3,5": ["Pacific Palisades", "hills"],
  "4,6": ["Palisades Park", "forest"],
  "4,7": ["Santa Monica", "coast", "pier"],
  "5,7": ["Wilshire Montana", "urban"],
  "5,8": ["Venice", "coast"],
  "5,9": ["Marina del Rey", "coast"],
  "6,10": ["Playa del Rey", "coast"],
  "6,11": ["El Segundo", "coast"],
  "7,12": ["Manhattan Beach", "coast"],
  "6,5": ["Brentwood", "hills"],
  "6,6": ["Westwood", "urban", "westwood"],
  "7,4": ["Bel Air", "hills"],
  "7,7": ["Century City", "urban"],
  "7,8": ["Culver City", "urban"],
  "8,6": ["Beverly Hills", "urban"],
  "8,5": ["West Hollywood", "urban"],
  "8,7": ["Pico-Robertson", "urban"],
  "8,8": ["Baldwin Hills", "hills"],
  "8,9": ["View Park", "hills"],
  "6,9": ["Playa Vista", "plains"],
  "7,10": ["Westchester", "plains"],
  "7,11": ["Los Angeles International", "plains", "airport"],
  "8,11": ["Hawthorne", "plains"],
  "8,10": ["Inglewood", "urban"],
  "9,8": ["West Adams", "urban"],
  "10,9": ["Exposition Park", "forest"],
  "9,6": ["Fairfax", "urban"],
  "10,6": ["Koreatown", "urban"],
  "10,7": ["Pico-Union", "urban"],
  "11,7": ["Downtown LA", "urban", "downtown"],
  "11,8": ["South Park", "urban"],
  "12,7": ["Boyle Heights", "urban"],
  "12,8": ["Arts District", "urban"],
  "13,7": ["East Los Angeles", "urban"],
  "11,6": ["Echo Park", "urban"],
  "12,6": ["Lincoln Heights", "urban"],
  "11,5": ["Silver Lake", "hills"],
  "9,5": ["Hollywood", "urban"],
  "9,4": ["Hollywood Hills", "hills", "hollywood"],
  "10,4": ["Los Feliz", "hills"],
  "11,4": ["Griffith Park", "forest", "griffith"],
  "11,3": ["Verdugo Hills", "mountains"],
  "12,3": ["Glendale", "urban"],
  "13,4": ["Eagle Rock", "hills"],
  "14,4": ["Highland Park", "urban"],
  "13,5": ["Mount Washington", "hills"],
  "15,4": ["South Pasadena", "urban"],
  "15,3": ["Pasadena", "urban", "rosebowl"],
  "14,3": ["Arroyo Seco", "hills"],
  "15,2": ["Altadena", "forest"],
  "16,3": ["San Marino", "plains"],
  "15,5": ["Alhambra", "urban"],
  "16,6": ["San Gabriel", "urban"],
  "9,2": ["North Hollywood", "urban"],
  "10,2": ["Burbank", "urban", "studios"],
  "10,1": ["Sun Valley", "plains"],
  "8,3": ["Studio City", "urban"],
  "6,3": ["Sherman Oaks", "urban"],
  "5,2": ["Encino", "urban"],
  "7,1": ["Van Nuys", "urban"],
  "3,2": ["Woodland Hills", "hills"],
  "3,1": ["Canoga Park", "urban"],
  "1,2": ["Calabasas", "hills"],
  "2,0": ["Chatsworth", "hills"],
  "13,2": ["La Cañada Flintridge", "hills"],
  "13,0": ["Angeles National Forest", "mountains"],
  "14,8": ["Montebello", "urban"],
  "13,9": ["Commerce", "urban"],
  "12,9": ["Vernon", "urban"],
  "12,10": ["Huntington Park", "urban"],
  "14,11": ["Downey", "urban"],
  "11,11": ["Watts", "urban"],
  "10,12": ["Gardena", "plains"],
  "12,12": ["Compton", "urban"],
  "13,12": ["Lynwood", "urban"]
};
function terrainAt(q, r) {
  if (q < SHORE[r]) return "ocean";
  if (r >= 4 && q === SHORE[r]) return "coast";
  if ((r === 0 && q > 9) || (r <= 1 && q >= 13)) return "mountains";
  if (r <= 1 && q >= 9) return "hills";
  if (q < 10 && (r === 4 || (r === 3 && q < 6))) {
    return (q + r) % 3 === 0 ? "forest" : "mountains";
  }
  if ((r === 3 && q >= 10) || (r === 5 && q < 6) || (r < 3 && q === 0)) {
    return (q + r) % 3 === 0 ? "forest" : "hills";
  }
  if (r < 3 || (r >= 9 && (q * 3 + r) % 5 < 3)) return "plains";
  if (r === 4 && q >= 11) return "forest";
  return (q * 3 + r) % 7 === 0 ? "plains" : "urban";
}
const namedDistricts = Object.entries(DISTRICTS).map(([id, [name]]) => {
  const [q, r] = id.split(",").map(Number);
  return { q, r, name };
});
function nearbyName(q, r, terrain) {
  if (terrain === "ocean") return "Pacific Ocean";
  let nearest, best = Infinity;
  for (const district of namedDistricts) {
    const dx = q + (r % 2) / 2 - district.q - (district.r % 2) / 2;
    const distance = dx * dx + 0.75 * (r - district.r) ** 2;
    if (distance < best) { best = distance; nearest = district.name; }
  }
  const label = { urban: "district", hills: "foothills", mountains: "ridge", forest: "woodland", plains: "lowlands", coast: "coast" }[terrain];
  return nearest + " " + label;
}
export const TILES = [];
export const TILE_BY_ID = Object.create(null);
const adjacent = Object.create(null);
for (let r = 0; r < ROWS; r++) {
  for (let q = 0; q < COLUMNS; q++) {
    const id = q + "," + r;
    const district = DISTRICTS[id];
    const terrain = district?.[1] || terrainAt(q, r);
    const seat = FACTIONS.findIndex(faction => faction.capital === id);
    const tile = { id, q, r, name: district?.[0] || nearbyName(q, r, terrain), terrain, landmark: district?.[2] || null, capitalFor: seat < 0 ? null : seat };
    TILES.push(tile);
    TILE_BY_ID[id] = tile;
  }
}
for (const {id, q, r} of TILES) {
  adjacent[id] = neighborCoordinates(q,r).map(([x,y])=>x+','+y).filter(key=>TILE_BY_ID[key]);
}
const losAngeles = {...LOS_ANGELES, columns:COLUMNS, rowsCount:ROWS, tiles:TILES, byId:TILE_BY_ID, starts:STARTING_TERRITORY};
const sources = [losAngeles,...Object.values(regionalMaps)];
const classicCharts = Object.fromEntries(sources.map(map=>[map.id,campaignChart(map,false)]));
const regionalCharts = Object.fromEntries(sources.map(map=>[map.id,campaignChart(map,true)]));
const largeCharts = new Map();
export function getMap(stateOrId, mapSize='standard') {
  const isState = stateOrId && typeof stateOrId === 'object';
  const id = isState ? stateOrId.mapId : stateOrId;
  const key = Object.hasOwn(regionalCharts,id) ? id : 'la';
  if (isState && stateOrId.mapShape !== REGIONAL_SHAPE) return classicCharts[key];
  const size=(isState?(stateOrId.openingFootprint || stateOrId.mapSize):mapSize)||'standard';
  const scale=MAP_SCALES[size];
  let base=regionalCharts[key];
  if(scale>1){
    const cacheKey=key+'.'+size;
    if(!largeCharts.has(cacheKey))largeCharts.set(cacheKey,largeCampaignChart(base,size,scale));
    base=largeCharts.get(cacheKey);
  }
  return isState ? waterwayChart(base,stateOrId.waterways) : base;
}
export function getCityExpansion(state, cityId) {
  const city = state.cities.find(c => c.id === cityId);
  if (!city || (state.intel && state.intel.seat !== city.seat)) return null;
  return getCityExpansions(state, city.seat).get(city.id);
}

export function getCityExpansions(state, seat) {
  if (state.intel && state.intel.seat!==seat) return new Map();
  return planCityBorders(state,seat,getMap(state),getVisibleTiles(state,seat));
}

// Kept for clients that display the Frontier minimum outside a city quote.
export const BORDER_CHARTER_COST=influenceOrderFees(null).charter;

export function getBorderCharter(state, seat, cityId, expansions) {
  const city = cityOrNull(state, cityId);
  const owned = city && city.seat === seat && (!state.intel || state.intel.seat === seat);
  const nomination = owned ? (expansions || getCityExpansions(state, seat)).get(cityId) : null;
  const report = nomination?.tile && state.board[nomination.tile]?.owner!==null ? {...nomination,tile:null,turns:null} : nomination;
  const cost=borderFee(state,seat,owned?city:null,report?.tile,'charter');
  let reason = '';
  if (!owned) reason = 'Choose one of your cities.';
  else if (state.intel && !state.intel.borderCharters) reason = 'This room does not support border charters.';
  else if (state.phase !== 'playing') reason = 'The campaign has ended.';
  else if (!seatMayOrder(state, seat) || state.players[seat].eliminated) reason = 'Wait for your turn.';
  else if (city.borderCharterRound === state.round) reason = 'This city already expanded by charter this round.';
  else if (!report?.tile) reason = 'No visible neutral district is available.';
  else if (state.players[seat].influence < cost) reason = 'You need '+cost+' influence.';
  return {
    cost, enabled: !reason, reason,
    tile: report?.tile ?? null, progress: report?.progress ?? 0,
    required: report?.required ?? 0, turns: report?.turns ?? null
  };
}

export function neighbors(id,stateOrId) {
  return [...(stateOrId ? getMap(stateOrId).neighbors(id) : adjacent[id] || [])];
}
function isProductive(terrain) {
  return terrain === "coast" || terrain === "plains" || terrain === "urban";
}
export const BUILDINGS = {
  ...WORLD_WONDERS,
  ...SCENIC_WORKS,
  ...PORT_BUILDINGS,
  granary: {name:"Granary", required:10, description:"Provides 2 food and housing for 2 more citizens."},
  neighborhood: {name:"Residential quarter", era:"frontier", civic:"publicWorks", required:16, description:"Provides housing for 3 more citizens."},
  workshop: {name:"Workshop", tech:"industry", era:"frontier", required:13, description:"Adds 2 production per turn in this city."},
  barracks: {name:'Barracks', era:'frontier', tech:'militaryEngineering', required:16,
    description:'Adds 25% production when training units that can attack. Land combat units deploy here or on an adjacent open tile.'},
  shop: {name:'Shop', era:'frontier', tech:'civics', required:12, yields:{capital:3},
    description:'Earns 3 gold per turn for the treasury.'},
  theatreSquare: {name:'Theatre Square',era:'frontier',civic:'charter',required:18,yields:{culture:2},
    description:'Generates 2 culture per harvest for civics.'},
  academy: {name:'Academy', era:'industrial', tech:'cartography', required:32, purchaseBase:22, yields:{science:2},
    description:'Generates 2 science per turn for research.'},
  grainMill: {name:'Grain mill', era:'industrial', tech:'agriculturalScience', required:30, purchaseBase:21, yields:{food:2,production:1},
    description:'Supplies 2 food and 1 production per turn to this city.'},
  foundry: {name:'Foundry', era:'industrial', tech:'metallurgy', building:'workshop', required:42, purchaseBase:27, yields:{production:4},
    description:'Adds 4 production per harvest, or 6 with Regional Power Grids. Requires a Workshop to build.'},
  printingHouse: {name:'Printing house', era:'industrial', tech:'electricity', required:38, purchaseBase:26, yields:{culture:3},
    description:'Generates 3 culture per turn for civics.'},
  exchange: {name:'Produce Exchange', era:'industrial', tech:'agriculturalScience', building:'shop', required:38, purchaseBase:26, yields:{food:1,capital:4},
    description:'A wholesale market that supplies 1 food and 4 gold per turn. Requires a Shop.'},
  laboratory: {name:'Research Laboratory', era:'modern', tech:'radio', building:'academy', required:68, purchaseBase:38, yields:{science:6},
    description:'Generates 6 science per harvest. Requires an Academy to build.'},
  monument: {name:"Monument", required:10},
  ...FORTIFICATIONS
};
export const IMPROVEMENTS = {
  ...SPECIAL_IMPROVEMENTS,
  farm: {name:"Farm"}, mine: {name:"Mine"}, fishery: {name:"Fishery"}
};
function knows(state, seat, technology) {
  return state.players[seat]?.technologies?.includes(technology) === true;
}
function adopted(state, seat, civic) {
  return state.players[seat]?.civics?.includes(civic) === true;
}
function tradesBySea(state, city) {
  const map=getMap(state);
  if (!knows(state,city.seat,'navigation')) return false;
  const {byId,neighbors}=map;
  return buildingWorks(city,'harbor') || byId[city.tile].terrain==='coast'
    || neighbors(city.tile).some(id=>waterKind(byId[id]));
}
function hasPark(state, city) {
  const map=getMap(state);
  return [city.tile,...map.neighbors(city.tile)].some(id => isCityTile(state,city,id)
    && ['forest','hills'].includes(map.byId[id].terrain));
}
const PRODUCTS = {...UNIT_TYPES, ...BUILDINGS, [SCIENCE_PROJECT.id]:SCIENCE_PROJECT};

export function getConstructionCost(state,seat,item) {
  if(!Object.hasOwn(PRODUCTS,item) || (state?.intel && state.intel.seat!==seat))return null;
  const count=state?.cities?.filter(city=>city.seat===seat).length || 0;
  return constructionQuote(PRODUCTS[item],count,Object.hasOwn(BUILDINGS,item));
}

// A save stores work already done as absolute production. For historic queues
// the old (unsurcharged) target is the base. A new target never compounds itself.
function repriceBuildingQueues(state) {
  if(!state?.cities?.some(city=>city.queue && Object.hasOwn(BUILDINGS,city.queue.item)))return state;
  const counts=new Map();
  for(const city of state.cities)counts.set(city.seat,(counts.get(city.seat) || 0)+1);
  let cities=state.cities;
  state.cities.forEach((city,index)=>{
    const queue=city.queue;
    if(!queue || !Object.hasOwn(BUILDINGS,queue.item))return;
    const base=queue.baseRequired ?? queue.required;
    const {required}=constructionQuote(BUILDINGS[queue.item],counts.get(city.seat),true,base);
    if(required===queue.required)return;
    if(cities===state.cities)cities=[...cities];
    cities[index]={...city,queue:{...queue,baseRequired:base,required}};
  });
  return cities===state.cities?state:{...state,cities};
}
const terrainCost = {coast:1, urban:1, plains:1, hills:2, forest:2};
function mint(state, prefix) { return prefix + state.nextId++; }
function spawn(state,seat,type,tile) {
  const def = UNIT_TYPES[type];
  const maxHp = def.maxHp + (def.strength && adopted(state,seat,'mobilization') ? 20 : 0);
  const movement = def.moves + Number(def.domain==='sea' && knows(state,seat,'hydrography'));
  const unit = {id:mint(state,'u'),seat,type,tile,hp:maxHp,maxHp,moves:movement,maxMoves:movement,charges:type === 'builder' ? 3 : def.charges || 0};
  state.units.push(unit);
  return unit;
}
function establish(state,seat,tile,original = false) {
  const map=getMap(state);
  const city = {id:mint(state,'c'),name:map.byId[tile].name,seat,tile,hp:100,maxHp:100,population:1,food:0,borderPurchases:0,buildings:[],queue:null,originalSeat:original ? seat : null};
  state.cities.push(city);
  city.foundingTiles=[tile];
  state.board[tile] = {...state.board[tile],owner:seat,cityId:city.id,landOrigin:'founding',level:Math.max(1,state.board[tile].level)};
  if (!original || state.opening==='settlers') for (const next of map.neighbors(tile)) {
    const holding = state.board[next];
    if (!wildAt(state,next) && holding.owner === null && terrainCost[map.byId[next].terrain] && !state.units.some(u=>u.tile===next && u.seat!==seat)) {
      state.board[next] = {...holding,owner:seat,cityId:city.id,landOrigin:'founding'};
      city.foundingTiles.push(next);
    }
  }
  if(original && !state.opening){
    for(const id of map.starts[state.players[seat].faction] || []){
      const cell=state.board[id];
      if(id===tile || cell?.owner!==seat || cell.cityId)continue;
      state.board[id]={...cell,cityId:city.id,landOrigin:'founding'};
      city.foundingTiles.push(id);
    }
  }
  return city;
}
function addResearch(state) {
  const hasBots = state.players.some(player => player.bot);
  const players = state.players.map((player, seat) => {
    const faction = FACTIONS[player.faction];
    let name = player.name;
    if (player.bot && player.name === faction.nameZh) name = faction.name;
    if (hasBots && seat === 0 && !player.bot && player.name === "你") name = "You";
    return {...player, name, research: null, science: 0, technologies: [], culture: 0, civic: null, civics: []};
  });
  return {...state, rulesVersion: 3, players};
}
export function migrateGame(state) {
  if (state?.intel) return state;
  let migrated=repriceBuildingQueues(restoreCityDefenses(modernizeFormations(migrateCore(state),UNIT_TYPES)));
  migrated=restoreFieldStations(migrated);
  migrated=restoreServiceRanks(migrated);
  const restoreTerritory=migrated?.phase==='playing' && migrated.cityTerritoryVersion!==1;
  if(restoreTerritory)migrated=restoreCityTerritory(migrated,getMap(migrated));
  migrated=restoreCaptureForecasts(migrated,getMap);
  if (migrated?.phase==='playing' && validVictoryMode(migrated.victoryMode) && migrated.futureCouncil!==1) {
    migrated={...migrated,futureCouncil:1,players:migrated.players.map(player=>{
      if(!player.research || Object.hasOwn(councilTree(migrated,'research'),player.research))return player;
      return {...player,research:null};
    })};
  }
  if (migrated?.opening==='settlers' && migrated.resourceVersion!==1 && Number.isInteger(migrated.seed)) {
    migrated={...migrated,board:{...migrated.board},players:migrated.players.map((p,seat)=>({
      ...p,surveyEnabled:p.surveyEnabled ?? migrated.cities.some(city=>city.seat===seat)
    }))};
    populateDeposits(migrated,getMap(migrated),migrated.seed,getMap(migrated).neighbors);
    return rememberVision(migrated);
  }
  return migrated && (restoreTerritory || !migrated.exploration) ? rememberVision(migrated) : migrated;
}
function migrateCore(state) {
  if (!state) return state;
  if (state.rulesVersion === 3) {
    if (state.players.every(p => Array.isArray(p.civics) && Number.isFinite(p.culture) && Object.hasOwn(p,'civic'))) return state;
    return {...state, players: state.players.map(p => ({culture: 0, civic: null, civics: [], ...p}))};
  }
  if (state.rulesVersion === 2) return addResearch(state);
  const next = {...state,rulesVersion:2,nextId:1,units:[],cities:[],
    board:Object.fromEntries(Object.entries(state.board).map(([id,tile])=>[id,{...tile,improvement:null}])),
    players:state.players.map(player=>({...player}))};
  next.players.forEach((player,seat)=>{
    const home = getMap(state).starts[player.faction][0];
    establish(next,seat,home,true);
    spawn(next,seat,'settler',getMap(state).starts[seat][1]);
    spawn(next,seat,'melee',getMap(state).starts[seat][2]);
  });
  if (state.phase === 'playing') refreshScores(next);
  else next.legacyFinalScores = state.players.map(p=>p.score);
  return addResearch(next);
}
function drawOpeningSeat(seed,teams,count) {
  const members=new Map();
  for(let seat=0;seat<count;seat++) {
    const team=teams?.[seat] ?? seat;
    if (!members.has(team)) members.set(team,[]);
    members.get(team).push(seat);
  }
  const random=seededRandom(seed,'initiative');
  const pick=options=>options[Math.floor(random()*options.length)];
  return pick(pick([...members.values()]));
}
export function createGame(players = [{name:"You"}, ...Array.from({length:3},()=>({bot:true}))], mapId = "la", options = {}) {
  return createCampaign(players,mapId,options,options.mapSize ?? 'standard');
}

function createCampaign(players,mapId,options,footprint) {
  const {seed: requestedSeed, mapSize='standard', scoreTarget=TARGET_SCORE, practice=false, teams, difficulty='normal', drawInitiative=false, simultaneousTeams=false, civilizationTraits=true, waterways=true, victoryMode='standard', legacyVictory=false, researchPace=legacyVictory ? 0 : 2, campaignVariety=!legacyVictory && researchPace===2, fieldCommandRevision=campaignVariety ? 1 : 0, influencePlanning=fieldCommandRevision===1, warSupportRules=campaignVariety} = options;
  if (!validMapId(mapId)) throw new Error("Choose a valid campaign map.");
  if (!validVictoryMode(victoryMode)) throw new Error('Choose a valid victory mode.');
  if (!legacyVictory && practice && victoryMode==='conquest') throw new Error('Conquest requires a rival civilization.');
  if (!validMapSize(mapSize)) throw new Error("Choose a valid map size.");
  if (!SCORE_TARGETS.includes(scoreTarget)) throw new Error("Choose a valid civic victory target.");
  if (practice) {
    if (practice!==true || !Array.isArray(players) || players.length!==1 || players[0]?.bot===true) {
      throw new Error('Practice needs one human player.');
    }
  } else if (!Array.isArray(players) || players.length<2 || players.length>MAX_PLAYERS) {
    throw new Error('A campaign needs two to eight factions.');
  }
  if (!validDifficulty(difficulty)) throw new Error('Choose a valid AI difficulty.');
  const quotas=players.map(player=>{
    if(player?.bot!==true)return 0;
    const level=player.difficulty===undefined ? difficulty : player.difficulty;
    if(!validDifficulty(level))throw new Error('Choose a valid AI difficulty.');
    return AI_STARTING_CITIES[level];
  });
  if (teams!==undefined) {
    if (!Array.isArray(teams) || teams.length!==players.length || !Array.from(teams).every(id=>Number.isInteger(id) && id>=0 && id<MAX_PLAYERS)) {
      throw new Error('Choose a team for every seat.');
    }
    if (!practice && new Set(teams).size<2) throw new Error('A campaign needs at least two opposing teams.');
  }
  const seed = campaignSeed(requestedSeed);
  const firstSeat=drawInitiative===true ? drawOpeningSeat(seed,teams,players.length) : 0;
  const allocation = allocateCivilizations(players.map(player=>player?.civilization),seed,legacyVictory);
  function largerOpening(){
    const largerFootprint=Object.keys(MAP_SCALES).find(size=>MAP_SCALES[size]>MAP_SCALES[footprint]);
    if(!largerFootprint)throw new Error('This region has too few separate settlement sites.');
    return createCampaign(players,mapId,{...options,seed},largerFootprint);
  }
  const base=getMap(mapId,footprint);
  const waterLayout=waterLayoutFor(mapId,options.waterLayout);
  const waterPlan=waterways ? planWaterways(base,seed,waterLayout) : null;
  const map=waterwayChart(base,waterPlan);
  const near=options.firstHomeDistrict && map.tiles.find(tile=>tile.name===options.firstHomeDistrict)?.id;
  const starts = selectStarts(map, players.length, seed, map.neighbors, hexDistance,near);
  if(!starts)return largerOpening();
  const next = {seed, mapId, ...(options.waterLayout!=null && {waterLayout}), ...(footprint!==mapSize && {openingFootprint:footprint}), cityTerritoryVersion:1, formationVersion:1, ...(warSupportRules && campaignVariety && {warSupportRules:1}), ...(influencePlanning && campaignVariety ? {influencePlanning:1} : {}), ...(campaignVariety ? {campaignVariety:1,manualPromotions:1} : {}), ...(campaignVariety && fieldCommandRevision===1 ? {fieldCommandRevision} : {}), ...(waterPlan ? {waterways:waterPlan} : {}), ...([1,2].includes(researchPace) ? {researchPace} : {}), ...(civilizationTraits ? {civilizationTraits:1} : {}), ...(legacyVictory ? {} : {victoryMode,futureCouncil:1}), ...(mapSize!=='standard' ? {mapSize} : {}), ...(practice ? {practice:true} : {}),
    ...(teams ? {teams:[...teams]} : {}), ...(difficulty!=='normal' ? {difficulty} : {}),
    ...(drawInitiative===true ? {firstSeat} : {}), ...(!legacyVictory || scoreTarget===TARGET_SCORE ? {} : {scoreTarget}), mapShape:REGIONAL_SHAPE, naturalWonderVersion:2, opening:'settlers', rulesVersion:3, nextId:1, cities:[], units:[], round:1,turn:firstSeat,actionsLeft:ACTIONS_PER_TURN,phase:'playing',winners:[],
    board:Object.fromEntries(map.tiles.map(tile=>[tile.id,{owner:null,level:0,improvement:null}])),
    players:players.map((player,seat)=>({
      name:(typeof player === 'string' ? player : player?.name)?.trim().slice(0,32) || FACTIONS[allocation[seat]].name,
      bot:player?.bot===true,...(player?.bot===true && player.difficulty ? {difficulty:player.difficulty} : {}),faction:allocation[seat],color:FACTIONS[allocation[seat]].color,capital:12,influence:6,score:0
    })),log:[{round:1,seat:firstSeat,type:'start',text:'The campaign has begun.'}]};
  if (simultaneousTeams && teams && new Set(teams).size<teams.length) {
    next.teamPhase=newTeamPhase(next,teams[firstSeat],()=>ACTIONS_PER_TURN);
  }
  starts.forEach(([site],seat)=>spawn(next,seat,'settler',site));
  const protectedHexes=placeNaturalWonders(next,map);
  const homes=starts.map(([tile])=>tile);
  const towns=planGovernorTowns(map,homes,quotas,seed,hexDistance,protectedHexes);
  if(!towns)return largerOpening();
  for(const [seat,quota] of quotas.entries()){
    next.players[seat].surveyEnabled=quota>0;
    if(quota){
      establish(next,seat,homes[seat],true);
      for(const tile of towns[seat])establish(next,seat,tile);
    }
  }
  next.units=next.units.filter(unit=>!quotas[unit.seat]);
  seedCamps(next,map,map.neighbors,hexDistance,protectedHexes);
  refreshScores(next);
  populateDeposits(next,map,seed,map.neighbors,homes,protectedHexes);
  placeFieldStations(next,map,hexDistance,protectedHexes);
  return rememberVision(addResearch(next));
}
function cityOrNull(state,id) { return state.cities.find(c=>c.id === id); }
export function getWonderSites(state,cityId,item) {
  const city=cityOrNull(state,cityId), campus=WORLD_WONDERS[item];
  if (!city || !campus || (state.intel && state.intel.seat!==city.seat) || !cityProjectUnlocked(state,city,item,campus)) return [];
  const map=getMap(state);
  const sites=surveyCampus(state,city,item,map,hexDistance);
  if (!CIVIL_WONDERS[item]) return sites;
  if (campusStatus(state,item)==='complete') return [];
  const explored=getVision(state,city.seat).explored;
  return sites.filter(({id,terrain})=>{
    if (!campus.terrain.includes(terrain) || map.byId[id].landmark || state.board[id].fieldStation || wildAt(state,id)) return false;
    const beside=predicate=>map.neighbors(id).some(near=>explored.has(near) && predicate(map.byId[near]));
    if (item==='pointLomaLighthouse') return beside(tile=>waterKind(tile)==='sea');
    if (item==='cableCarPowerhouse') return terrain==='hills' || beside(tile=>tile.terrain==='hills');
    if (item==='mountWilsonObservatory') return terrain==='hills' || beside(tile=>tile.terrain==='hills' || tile.terrain==='mountains');
    if (item==='ridgeLookout') return terrain==='hills' || beside(tile=>tile.terrain==='mountains');
    if (item!=='californiaAqueduct') return true;
    return map.neighbors(id).some(near=>{
      if (!explored.has(near)) return false;
      const tile=map.byId[near], plot=state.board[near];
      return (tile.terrain==='ocean' && tile.waterway==='river') ||
        (plot.owner===city.seat && !plot.pillaged && ['farm','orchard'].includes(plot.improvement));
    });
  });
}
// A city can work on land within two hexes; its neighboring landmark can be
// one hex farther away. Only the seat's chart may supply a landmark location.
function nearbyScenery(state,city,map,explored) {
  const landmarks=new Map();
  const center=map.byId[city.tile];
  for (let r=center.r-3;r<=center.r+3;r++) for (let q=center.q-3;q<=center.q+3;q++) {
    const id=q+','+r, landmark=state.board[id]?.naturalWonder;
    if (landmark && explored.has(id) && hexDistance(city.tile,id)<=3) landmarks.set(landmark,id);
  }
  return landmarks;
}

function scenicSites(state,city,map,landmark) {
  if (!landmark) return [];
  const reserved=new Set(state.cities.flatMap(c=>[c.tile,c.portTile,c.id===city.id ? null : c.queue?.site]));
  return map.neighbors(landmark).filter(id=>{
    const plot=state.board[id], tile=map.byId[id];
    return isCityTile(state,city,id) && hexDistance(city.tile,id)<=2 && terrainCost[tile.terrain] &&
      !reserved.has(id) && !tile.landmark && !plot.naturalWonder && !plot.fieldStation &&
      !plot.wonder && !plot.facility && !plot.improvement && !plot.resource && !wildAt(state,id);
  }).map(id=>({...map.byId[id],range:hexDistance(city.tile,id),favored:false}))
    .sort((a,b)=>a.range-b.range || a.r-b.r || a.q-b.q);
}

export function getProjectSites(state,cityId,item) {
  const city=cityOrNull(state,cityId),map=getMap(state);
  if (!city || !Object.hasOwn(BUILDINGS,item) || (state.intel && state.intel.seat!==city.seat)) return [];
  const definition=BUILDINGS[item];
  if (!cityProjectUnlocked(state,city,item,definition)) return [];
  if (SCENIC_WORKS[item]) {
    if (getScenicWorkStatus(state,item)!=='open') return [];
    const chart=nearbyScenery(state,city,map,getVision(state,city.seat).explored);
    return scenicSites(state,city,map,chart.get(definition.landmark));
  }
  if (WORLD_WONDERS[item]) return getWonderSites(state,cityId,item);
  const describe=id=>({...map.byId[id],range:hexDistance(city.tile,id),favored:false});
  if (cityCenterProject(item)) return [describe(city.tile)];
  if (item==='harbor') {
    const visible=state.intel ? new Set(state.intel.visible) :
      ((state.opening==='settlers' || state.enforceSight) ? getVisibleTiles(state,city.seat) : null);
    const berths=state.intel?.harborSites?.[cityId] || harborSites(state,city,map.byId,map.neighbors,visible);
    return berths.map(describe);
  }
  const sites=item==='barracks' ? [] : [describe(city.tile)];
  if (item==='shipyard' && city.portTile && isCityTile(state,city,city.portTile)) sites.push(describe(city.portTile));
  const reserved=new Set(state.cities.filter(c=>c.id!==cityId).map(c=>c.queue?.site));
  for (const tile of cityWorkArea(state,city)) {
    const cell=state.board[tile.id];
    if (cell.naturalWonder || cell.wonder || cell.resource || cell.facility || cell.improvement || reserved.has(tile.id)) continue;
    if (item==='barracks' && (cell.fieldStation || tile.landmark || wildAt(state,tile.id))) continue;
    sites.push(describe(tile.id));
  }
  return sites;
}
export function getPortSite(state, cityId) {
  const map=getMap(state);
  const city=cityOrNull(state,cityId);
  if (!city) return null;
  if (state.intel?.portSites) return state.intel.portSites[cityId] ?? null;
  const visible=(state.opening==='settlers' || state.enforceSight) ? getVisibleTiles(state,city.seat) : null;
  return findPortSite(state,city,map.byId,map.neighbors,visible);
}
function unitOrNull(state,id) { return state.units.find(u=>u.id === id); }
function cityWorkArea(state, city) {
  const map=getMap(state);
  const neighborsInRange=new Set([city.tile]);
  let ring=[city.tile];
  for (let distance=0;distance<2;distance++) {
    const next=[];
    for (const tile of ring) for (const id of map.neighbors(tile)) {
      if (neighborsInRange.has(id) || !isCityTile(state,city,id) || !terrainCost[map.byId[id].terrain]) continue;
      neighborsInRange.add(id);next.push(id);
    }
    ring=next;
  }
  return [...neighborsInRange].filter(id=>id!==city.tile && !state.cities.some(c=>c.tile===id)).map(id=>map.byId[id]);
}
export function getCitizenWorkforce(state,cityId,focus) {
  const city=cityOrNull(state,cityId);
  if(!city)return null;
  const map=getMap(state);
  const known=state.exploration?.[city.seat] || {};
  let visible;
  const canIdentify=id=>{
    if(Object.hasOwn(known,id) || state.intel?.explored?.includes(id))return true;
    visible ??= getVisibleTiles(state,city.seat);
    return visible.has(id);
  };
  const tiles=cityWorkArea(state,city).filter(tile=>
    !state.board[tile.id].pillaged && !state.board[tile.id].naturalWonder && getWorkingCity(state,tile.id)?.id===city.id)
    .map(tile=>{
      const wonders=neighboringWonders(state.board,map,tile.id,canIdentify);
      return wonders.length ? {...tile,naturalWonders:wonders} : tile;
    });
  return assignWorkforce(city,tiles,focus);
}
export function getCityYield(state,cityId) {
  const city = operatingCity(cityOrNull(state,cityId));
  if (!city) return {food:0,production:0,capital:0,influence:0};
  const work=getCitizenWorkforce(state,cityId).yields;
  const has = key=>city.buildings.includes(key);
  // Each improvement supplies its own city through that city's two-step work area.
  let farms = 0, mines = 0, fisheries = 0, cropBonus = 0, materialBonus = 0;
  let mineralWorks = 0;
  for (const tile of getMap(state).tiles) {
    const holding = state.board[tile.id];
    if (holding?.owner !== city.seat || !holding.improvement || holding.pillaged || getWorkingCity(state,tile.id)?.id !== city.id) continue;
    if (holding.improvement==='fishery') fisheries++;
    if (['farm','orchard'].includes(holding.improvement)) farms++;
    if (['mine','lumberCamp','quarry'].includes(holding.improvement)) mines++;
    if (connectedDeposit(holding)) {
      if (['grain','citrus','fish'].includes(holding.resource)) cropBonus++;
      else materialBonus++;
      if (holding.resource==='iron' || holding.resource==='stone') mineralWorks++;
    }
  }
  const civics = knows(state, city.seat, 'civics');
  const steam = has('workshop') && knows(state, city.seat, 'steam');
  const trade = tradesBySea(state,city);
  const result = {
    food: 4 + work.food + cropBonus + fisheries * 2 + (adopted(state,city.seat,'conservation') && hasPark(state,city) ? 1 : 0) + farms * (knows(state,city.seat,'agriculturalScience') ? 3 : 2) + (has('granary') ? 2 : 0) + (knows(state, city.seat, 'agronomy') ? 2 : 0),
    production:universityYield(city,'production')+ 3 + work.production + materialBonus + (knows(state,city.seat,'metallurgy') ? 2*mineralWorks : 0) + (has('shipyard') ? 2 : 0) + Number(adopted(state,city.seat,'publicWorks')) + Math.floor(city.population / 2) + mines * 2 + (has('workshop') ? 2 : 0) + (knows(state, city.seat, 'industry') ? 2 : 0) + (steam ? 2 : 0) + (knows(state, city.seat, 'motorization') ? 2 : 0),
    capital: city.population + fisheries + (has('harbor') ? 2 : 0) + (civics ? 2 : 0) + (trade ? 2 : 0),
    influence: (has('monument') ? 3 : 0) + (civics ? 1 : 0)
  };
  for (const item of city.buildings) {
    const yields=BUILDINGS[item]?.yields;
    if (!yields) continue;
    result.food+=yields.food || 0;
    result.production+=yields.production || 0;
    result.capital+=yields.capital || 0;
  }
  const festival=festivalBenefit(state,city);
  if (festival) {
    result.production+=festival.production || 0;
    result.capital+=festival.capital || 0;
    result.influence+=festival.influence || 0;
  }
  const charter=charterBenefit(state,city);
  if (charter) for (const key of ['food','production','capital','influence']) result[key]+=charter[key] || 0;
  const bonus=capitalBonus(state,city.seat,city);
  result.food+=bonus.food || 0;
  result.production+=bonus.production || 0;
  result.capital+=bonus.capital || 0;
  result.influence+=bonus.influence || 0;
  if (state.campaignVariety===1 && city.atlasCopies) result.influence+=city.atlasCopies;
  if (adopted(state,city.seat,'climateCompacts')) result.food+=FUTURE_CIVICS.climateCompacts.food;
  if (adopted(state,city.seat,'circularProcurement')) result.production+=FUTURE_CIVICS.circularProcurement.production;
  if (adopted(state,city.seat,'participatoryBudgeting')) {
    result.capital+=FUTURE_CIVICS.participatoryBudgeting.capital;
    result.influence+=FUTURE_CIVICS.participatoryBudgeting.influence;
  }
  if (has('californiaAqueduct')) result.food+=Math.min(farms,3);
  if (farms && adopted(state,city.seat,'irrigationDistricts')) result.food += 2;
  if (has('harbor') && adopted(state,city.seat,'harborCommission')) result.capital += 3;
  if (adopted(state,city.seat,'exposition')) result.influence += 2 * city.buildings.filter(id=>WONDERS[id]).length;
  if (has('workshop') && knows(state,city.seat,'mechanics')) result.production++;
  if (adopted(state,city.seat,'landRegistry')) result.capital++;
  if (has('shop') && adopted(state,city.seat,'marketCharters')) result.capital+=2;
  if (has('foundry') && knows(state,city.seat,'powerDistribution')) result.production+=2;
  if (knows(state,city.seat,'weatherForecasting')) result.food+=Math.min(4,farms+fisheries);
  if (city.population>=5 && adopted(state,city.seat,'regionalPlanning')) result.production++;
  const policy=state.players[city.seat].policy;
  if (policy==='contracts') { result.production+=2; result.food-=1; }
  if (policy==='relief') { result.food+=2; result.production-=1; }
  if (policy==='portDues') { if (has('harbor')) result.capital+=3; result.influence-=1; }
  if (policy==='grants') result.capital-=2;
  const percent=getCityCapacity(state,city.seat)?.outputPercent ?? 100;
  if(percent<100){
    for(const key of ['production','capital','influence'])result[key]=capacityOutput(result[key],percent);
  }
  return result;
}
function cityFoodForecast(state,city,harvest) {
  const housing = extraHousing(state.players[city.seat]) + (capitalBonus(state,city.seat,city).housing || 0);
  return foodForecast(city,harvest,housing,waterAccess(getMap(state),city.tile));
}
export function getPopulationReport(state, cityId) {
  const city = cityOrNull(state, cityId);
  return city ? cityFoodForecast(state,city,getCityYield(state,cityId).food) : null;
}
export function getStats(state,seat) {
  return calculateStats(state,seat);
}

// Use the same signed contributions for the bank deposit and the player's receipt.
export function getInfluenceIncomeSources(state,seat) {
  return calculateStats(state,seat,true).influenceSources;
}

function holdingScore(tile,holding) {
  return (holding.landOrigin==='harbor' ? 0 : 2)+holding.level+(tile.landmark ? 2 : 0)+(holding.improvement ? 1 : 0);
}
function cityScore(city) { return 3+city.population+2*city.buildings.length; }

function calculateStats(state,seat,includeSources=false) {
  let score=0;
  let territories=0,harborBerths=0,developments=0,landmarks=0,improvements=0,productive=0,fisheries=0;
  for (const tile of getMap(state).tiles) {
    const holding = state.board[tile.id];
    if (holding?.owner !== seat) continue;
    score+=holdingScore(tile,holding);
    territories++; developments+=holding.level;
    if(holding.landOrigin==='harbor')harborBerths++;
    if (tile.landmark) landmarks++;
    if (holding.improvement) improvements++;
    if (holding.improvement==='fishery' && !holding.pillaged && (!holding.portCity || !buildingDamaged(cityOrNull(state,holding.portCity),'harbor'))) fisheries++;
    if (isProductive(tile.terrain)) productive+=holding.level;
  }
  const ownedCities=(state.cities||[]).filter(c=>c.seat===seat);
  const cities=ownedCities.map(operatingCity);
  const count=cities.length,population=cities.reduce((sum,c)=>sum+c.population,0);
  const buildings=ownedCities.reduce((sum,city)=>sum+city.buildings.length,0);
  const monuments=cities.filter(c=>c.buildings.includes('monument')).length;
  const settled = count > 0 || state.opening !== 'settlers';
  // A reserved slipway is controlled water. Its harbor generates port dues;
  // the slipway itself earns no separate land taxes, influence or score.
  const assessedTerritory=territories-harborBerths;
  for(const city of ownedCities)score+=cityScore(city);
  const sources = {
    settlement:2*Number(settled), territory:Math.floor(assessedTerritory/3), development:developments-productive,
    monuments:3*monuments, civics:knows(state,seat,'civics') ? count : 0,
    festivals:0, charters:0, atlases:0, exposition:0, portDues:0
  };
  const stats = {territories,developments,landmarks,improvements,cities:count,population,buildings,units:(state.units||[]).filter(u=>u.seat===seat).length,
    score:state.legacyFinalScores?.[seat] ?? score,
    cultureIncome:cities.reduce((n,c)=>n+universityYield(c,'culture'),0)+Number(settled)+count+2*monuments+(adopted(state,seat,'charter') ? count : 0)
      +(adopted(state,seat,'conservation') ? cities.filter(c=>hasPark(state,c)).length : 0),
    scienceIncome:cities.reduce((n,c)=>n+universityYield(c,'science'),0)+2*Number(settled)+count+cities.reduce((sum,c)=>sum+getCitizenWorkforce(state,c.id).yields.science,0)+Math.floor(population/3)+(knows(state,seat,'radio') ? 2*count : 0)
      +(adopted(state,seat,'publicRadio') ? 2*count : 0),
    capitalIncome:3*Number(settled)+fisheries+2*cities.filter(c=>c.buildings.includes('harbor')).length+Math.floor(assessedTerritory/2)+productive+population+(knows(state,seat,'civics') ? 2*count : 0)
      +2*cities.filter(c=>tradesBySea(state,c)).length,
    influenceIncome:0};
  for (const city of cities) {
    for (const item of city.buildings) {
      const yields=BUILDINGS[item]?.yields;
      if (!yields) continue;
      stats.capitalIncome+=yields.capital || 0;
      stats.scienceIncome+=yields.science || 0;
      stats.cultureIncome+=yields.culture || 0;
    }
    if (city.buildings.includes('mountWilsonObservatory') && city.buildings.includes('laboratory')) {
      stats.scienceIncome+=CIVIL_WONDERS.mountWilsonObservatory.laboratoryScience;
    }
    const festival=festivalBenefit(state,city);
    stats.cultureIncome+=festival?.culture || 0;
    stats.capitalIncome+=festival?.capital || 0;
    sources.festivals+=festival?.influence || 0;
    const charter=charterBenefit(state,city);
    stats.capitalIncome+=charter?.capital || 0;
    sources.charters+=charter?.influence || 0;
  }
  const bonus=capitalBonus(state,seat,cities.find(city=>city.originalSeat===seat));
  stats.scienceIncome+=bonus.science || 0;
  stats.cultureIncome+=bonus.culture || 0;
  if(bonus.influence)sources.trait=bonus.influence;
  if (state.campaignVariety===1) sources.atlases=cities.reduce((n,city)=>n+(city.atlasCopies || 0),0);
  stats.capitalIncome+=bonus.capital || 0;
  if (adopted(state,seat,'harborCommission')) stats.capitalIncome += 3 * cities.filter(c=>c.buildings.includes('harbor')).length;
  if (adopted(state,seat,'normalSchools')) stats.scienceIncome += 2 * cities.filter(c=>c.population>=3).length;
  if (adopted(state,seat,'exposition')) {
    const campuses=cities.reduce((n,c)=>n+c.buildings.filter(id=>WONDERS[id]).length,0);
    stats.cultureIncome += 2 * campuses;
    sources.exposition=2 * campuses;
  }
  if (knows(state,seat,'electricity')) stats.scienceIncome+=2*cities.filter(c=>c.buildings.includes('workshop')).length;
  if (adopted(state,seat,'landRegistry')) stats.capitalIncome+=count;
  if (adopted(state,seat,'knowledgeCommons')) {
    stats.scienceIncome+=FUTURE_CIVICS.knowledgeCommons.science*count;
    stats.cultureIncome+=FUTURE_CIVICS.knowledgeCommons.culture*count;
  }
  if (adopted(state,seat,'participatoryBudgeting')) {
    stats.capitalIncome+=FUTURE_CIVICS.participatoryBudgeting.capital*count;
    sources.participatoryBudgeting=FUTURE_CIVICS.participatoryBudgeting.influence*count;
  }
  if (adopted(state,seat,'publicLibraries')) stats.cultureIncome+=2*monuments;
  if (adopted(state,seat,'marketCharters')) stats.capitalIncome+=2*cities.filter(c=>c.buildings.includes('shop')).length;
  if (adopted(state,seat,'researchEndowments')) stats.scienceIncome+=3*cities.reduce((sum,c)=>sum+c.buildings.filter(id=>WONDERS[id]).length,0);
  if (adopted(state,seat,'regionalPlanning')) stats.cultureIncome+=cities.filter(c=>c.population>=5).length;
  stats.influenceIncome=Object.values(sources).reduce((total,n)=>total+n,0);
  const policy=state.players[seat].policy;
  if (policy==='lectures') { stats.cultureIncome+=count; stats.scienceIncome-=count; }
  if (policy==='grants') { stats.scienceIncome+=2*count; stats.capitalIncome-=2*count; }
  if (policy==='portDues') {
    stats.capitalIncome+=3*cities.filter(c=>c.buildings.includes('harbor')).length;
    sources.portDues=-Math.min(stats.influenceIncome,count);
    stats.influenceIncome+=sources.portDues;
  }
  const percent=getCityCapacity(state,seat)?.outputPercent ?? 100;
  if(percent<100){
    const fullInfluence=stats.influenceIncome;
    for(const key of ['capitalIncome','scienceIncome','cultureIncome','influenceIncome'])stats[key]=capacityOutput(stats[key],percent);
    sources.cityCapacity=roundHarvest(stats.influenceIncome-fullInfluence);
  }
  const penalty=getRazePenalty(state,seat);
  if(penalty.turns){
    stats.capitalIncome=roundHarvest(stats.capitalIncome-penalty.gold);
    sources.raze=-penalty.influence;
    stats.influenceIncome=roundHarvest(stats.influenceIncome-penalty.influence);
  }
  stats.grossCapitalIncome=stats.capitalIncome;
  stats.unitMaintenance=rosterUpkeep(state.units || [],seat);
  stats.capitalIncome=roundHarvest(stats.capitalIncome-stats.unitMaintenance);
  if (includeSources) stats.influenceSources=sources;
  return stats;
}
function refreshScores(state) {
  const scores=state.players.map(()=>0);
  for(const tile of getMap(state).tiles){
    const cell=state.board[tile.id];
    if(cell?.owner!=null)scores[cell.owner]+=holdingScore(tile,cell);
  }
  for(const city of state.cities || [])scores[city.seat]+=cityScore(city);
  state.players.forEach((player,seat)=>{player.score=state.legacyFinalScores?.[seat] ?? scores[seat];});
}
function record(state,seat,type,text,tile,detail={}) {
  state.log.push({round:state.round,seat,type,text,...(tile ? {tile}:{}),...detail});
  if (state.log.length>160) state.log.shift();
}
const BORDER_ORDER_COST=1;
function territoryOrder(state,seat,tile) {
  if (tile.terrain==='ocean' || wildAt(state,tile.id)) return null;
  const {owner}=state.board[tile.id];
  if (state.board[tile.id].facility || state.board[tile.id].wonder || state.board[tile.id].naturalWonder || state.cities.some(c=>c.queue?.site===tile.id)) return null;
  if (owner!==null) return null;
  if (state.cities.some(c=>c.tile===tile.id) || state.units.some(u=>u.tile===tile.id && u.seat!==seat)) return null;
  return {type:'claim',label:'Claim district'};
}
export function getActions(state,seat,id,visible) {
  state=actingPerspective(state,seat);
  const tile=getMap(state).byId[id], player=state.players[seat];
  if (!tile || !player) return [];
  if (state.intel && !state.intel.visible.includes(id)) return [];
  if (!state.intel && (state.opening==='settlers' || state.enforceSight) && !(visible || getVisibleTiles(state,seat)).has(id)) return [];
  const order=territoryOrder(state,seat,tile);
  if (!order) return [];
  const adjacent=getMap(state).neighbors(id).some(key=>state.board[key].owner===seat);
  const city=adjacent?districtOrigin(state,seat,id,getMap(state)):null;
  order.cost={capital:4,influence:borderFee(state,seat,city,id,order.type)};
  let reason='';
  if (state.phase!=='playing') reason='The campaign has ended.';
  else if (state.turn!==seat) reason='Wait for your turn.';
  else if (state.actionsLeft<BORDER_ORDER_COST) reason='You have used all border orders this turn.';
  else if (!adjacent) reason='Choose a district next to your territory.';
  else if (!city) reason='Choose a district connected to one of your cities within its five-hex border.';
  else if (player.capital<order.cost.capital) reason='You need '+order.cost.capital+' capital.';
  else if (player.influence<order.cost.influence) reason='You need '+order.cost.influence+' influence.';
  if (!reason && state.intel?.districtChoices && !state.intel.districtChoices.includes(id)) return [];
  return [{...order,city:city?.id ?? null,enabled:!reason,reason}];
}

function movementCost(state,unit,tileId,map=getMap(state)) {
  const tile=map.byId[tileId],terrain=tile.terrain;
  if(UNIT_TYPES[unit.type].domain==='sea')return Number(navigableTile(tile));
  if(tile.waterway==='river')return 1;
  if(terrain==='ocean')return Number(isEmbarkationWater(tile) && canEmbarkUnit(state,unit));
  const reconnaissance = trainedAs(unit,'scout') || trainedAs(unit,'cavalry');
  if (terrain==='hills' && reconnaissance && knows(state,unit.seat,'cartography')) return 1;
  if (trainedAs(unit,'skirmisher') && (terrain==='forest'||terrain==='hills')) return 1;
  return terrainCost[terrain];
}
function bridgeTo(state,from,to,map=getMap(state)) {
  return map.bridgesByTile?.[from]?.find(bridge=>bridge.to===to);
}
function routeStepCost(state,unit,from,to,map=getMap(state),remaining=unit.moves) {
  const ground=UNIT_TYPES[unit.type].domain!=='sea';
  if(!ground)return Number(navigableStep(map.byId[from],map.byId[to]));
  const crossing=bridgeTo(state,from,to,map);
  if (crossing?.kind==='ferry') return 2;
  const step=crossing ? 2 : movementCost(state,unit,to,map);
  if(!step)return 0;
  if(!crossing && isEmbarkationWater(map.byId[from])!==isEmbarkationWater(map.byId[to])){
    if(!canEmbarkUnit(state,unit))return 0;
    return Math.max(1,remaining);
  }
  if (step===2 && state.board[from].owner===unit.seat && state.board[to].owner===unit.seat && knows(state,unit.seat,'railways')) return 1;
  return step;
}
export function getRouteDetail(state,unitId,target) {
  const unit=unitOrNull(state,unitId);
  if(!active(state,unit) || target===unit.tile)return null;
  const {parents,costs,entries}=findRoutes(state,unit);
  if(!parents.has(target))return null;
  const path=[target],map=getMap(state);
  while(path[0]!==unit.tile)path.unshift(parents.get(path[0]));
  const crossings=[];
  for(let i=1;i<path.length;i++){
    const bridge=bridgeTo(state,path[i-1],path[i],map);if(bridge && UNIT_TYPES[unit.type].domain!=='sea')crossings.push(bridge.name);
  }
  return {path,cost:entries.has(target)?unit.moves:costs.get(target),crossings,...(entries.has(target) && {capture:entries.get(target)})};
}
// The search budget is the unit's remaining movement on this turn.
function orderSight(state,unit) {
  return (state.intel || state.opening==='settlers' || state.enforceSight) && getVisibleTiles(state,unit.seat);
}

function routeObstacles(state,unit) {
  const blocked=blockedUnitTiles(state,unit,UNIT_TYPES);
  // A hostile city is a destination, never a shortcut. Occupancy and the
  // normal terrain, sight, landing and bridge checks still apply.
  const entries=new Map();
  for(const city of state.cities){
    if(city.occupiedBy!=null)blocked.add(city.tile);
    else if(!sameTeam(state,city.seat,unit.seat)){
      if(city.hp===0 && UNIT_TYPES[unit.type].strength>0)entries.set(city.tile,city.id);
      else blocked.add(city.tile);
    }
  }
  for (const group of [state.barbarians?.camps,state.barbarians?.parties]) for (const p of group || []) blocked.add(p.tile);
  return {blocked,entries};
}
function routeNeighbors(map,unit,here) {
  const bridges=UNIT_TYPES[unit.type].domain!=='sea' && map.bridgesByTile?.[here];
  const nearby=map.neighbors(here);
  return bridges ? [...nearby,...bridges.map(link=>link.to)] : nearby;
}
function findRoutes(state,unit,seen=orderSight(state,unit)) {
  const map=getMap(state);
  const costs=new Map([[unit.tile,0]]),parents=new Map(),queue=[unit.tile];
  const {blocked,entries}=routeObstacles(state,unit);
  for (let i=0;i<queue.length;i++) {
    const here=queue[i];
    for (const next of routeNeighbors(map,unit,here)) {
      if (blocked.has(next) || (seen && !seen.has(next))) continue;
      const step=routeStepCost(state,unit,here,next,map,unit.moves-costs.get(here));
      if (!step)continue;
      const cost=costs.get(here)+step;
      if (cost>unit.moves || cost>=(costs.get(next)??Infinity)) continue;
      costs.set(next,cost);parents.set(next,here);
      if(!entries.has(next))queue.push(next);
    }
  }
  return {costs,parents,entries};
}
function active(state,unit) {
  return unit && seatMayOrder(state,unit.seat) && unit.moves>0 && !state.players[unit.seat]?.pendingCapture;
}
export function getMovePath(state,unitId,target) {
  return getRouteDetail(state,unitId,target)?.path || [];
}
function nearestSettlement(state, tileId) {
  let nearest = null;
  for (const city of state.cities) {
    const distance = hexDistance(city.tile, tileId);
    if (!nearest || distance < nearest.distance) {
      nearest = {id: city.id, name: city.name, tile: city.tile, distance};
    }
  }
  return nearest;
}
function settlementRestriction(state, seat, tile, nearest) {
  if (state.board[tile.id].naturalWonder) return 'protected';
  if (!terrainCost[tile.terrain]) return 'terrain';
  if (state.board[tile.id].facility || state.board[tile.id].wonder || state.cities.some(c=>c.queue?.site===tile.id)) return 'construction';
  const owner = state.board[tile.id].owner;
  if (owner !== null && owner !== seat) return 'ownership';
  if (nearest && nearest.distance < MIN_CITY_DISTANCE) return 'spacing';
  if(landCityId(state,tile.id))return 'cityLand';
  if (state.intel?.unavailableSites?.includes(tile.id)) return 'unsuitable';
  return null;
}
function canSettle(state, seat, id, unit) {
  return !settlementRestriction(state, seat, getMap(state).byId[id], nearestSettlement(state, id)) &&
    canPlaceUnit(state,id,unit || {type:'settler',seat},UNIT_TYPES);
}

// A forecast, never an order. Known terrain may extend past current sight.
// For a recruit start on its projected deployment tile on its first active
// turn. For a field unit use its actual movement. A zero-turn ETA means now.
export function getSettlementRoute(state,seat,{unitId,cityId}={}) {
  if(!Number.isInteger(seat) || !state?.players[seat] || (state.intel && state.intel.seat!==seat) || state.phase!=='playing' ||
    !seatMayOrder(state,seat) || state.players[seat].pendingCapture || (unitId==null)===(cityId==null))return null;
  const view=state.intel ? state : campaignView(state,seat);
  const city=cityId!=null && cityOrNull(view,cityId);
  if(cityId!=null && (city?.seat!==seat || city.occupiedBy!=null))return null;
  const unit=city ? {type:'settler',seat,tile:unitDeployment(view,city,'settler').tile,moves:UNIT_TYPES.settler.moves}
    : unitOrNull(view,unitId);
  if(unit?.seat!==seat || unit.type!=='settler' || !unit.tile)return null;
  const explored=new Set(view.intel.explored),visible=new Set(view.intel.visible),map=getMap(view);
  if(!explored.has(unit.tile))return null;
  const {blocked}=routeObstacles(view,unit);
  const sight=getSightRadius(unit.type,view.players[seat]);
  const remembered=[];
  for(const contact of view.intel.diplomacy || [])for(const site of contact.knownCities || []){
    if(!visible.has(site.tile) && explored.has(site.tile)){
      blocked.add(site.tile);
      remembered.push(site.tile);
    }
  }

  // Visit by earliest possible founding turn, then most movement left.
  // Each step advances to a later bucket. A spent last point forces a
  // refresh before founding. A costly step can require waiting to move.
  const stride=Math.max(UNIT_TYPES.settler.moves,EMBARKED_MOVES,unit.moves);
  const best=new Map(),buckets=[];
  function allowance(tile){
    return isEmbarkationWater(map.byId[tile]) ? EMBARKED_MOVES : UNIT_TYPES.settler.moves;
  }
  function offer(tile,turns,left,parent,firstStop){
    if(!left){turns++;left=allowance(tile);}
    const time=turns*stride+stride-left;
    if(time>=(best.get(tile)??Infinity))return;
    best.set(tile,time);
    (buckets[time]??=[]).push({tile,turns,left,parent,firstStop});
  }
  offer(unit.tile,0,unit.moves,null,null);
  for(let time=0;time<buckets.length;time++)for(const node of buckets[time] || []){
    const {tile,turns,left,firstStop}=node;
    if(time!==best.get(tile))continue;
    if(canSettle(view,seat,tile,unit) && !remembered.some(id=>hexDistance(id,tile)<MIN_CITY_DISTANCE)){
      const path=[];
      for(let p=node;p;p=p.parent)path.push(p.tile);
      const capacity=getCityCapacity(view,seat);
      const penaltyPercentAfterFound=capacity ? 100-cityOutputPercent(capacity.used+1,capacity.limit) : 0;
      return {tile,path:path.reverse(),turns,firstStop,penaltyPercentAfterFound};
    }
    for(const next of routeNeighbors(map,unit,tile)){
      if(!explored.has(next) || blocked.has(next))continue;
      // An adjacent recruit will bring its own sight. Long bridges still
      // require someone to see the far bank before the crossing is possible.
      if(!visible.has(next) && ((!turns && !city) || hexDistance(tile,next)>sight))continue;
      let depart=turns,remaining=left;
      const step=routeStepCost(view,unit,tile,next,map,left);
      if(!step)continue;
      if(step>left){depart++;remaining=allowance(tile);}
      if(step<=remaining)offer(next,depart,remaining-step,node,depart ? firstStop : next);
    }
  }
  return null;
}
// Four-hex spacing extends beyond a settler's sight. Humans and governors
// can check their current tile, without receiving a map of hidden exclusions.
function unavailableSettlerSites(state,seat) {
  if(state.phase!=='playing' || state.turn!==seat)return [];
  return state.units.filter(u=>u.seat===seat && u.type==='settler' && !canSettle(state,seat,u.tile,u))
    .map(u=>u.tile);
}
function settlementWonderProspects(state, seat, tileId) {
  const map=getMap(state),prospects=new Map();
  for(const workTile of map.neighbors(tileId)) {
    const holding=state.board[workTile];
    if(!terrainCost[map.byId[workTile].terrain] || holding.naturalWonder ||
      holding.owner!==null || wildAt(state,workTile) ||
      state.cities.some(city=>city.tile===workTile) ||
      state.units.some(unit=>unit.tile===workTile && unit.seat!==seat)) continue;
    for(const id of neighboringWonders(state.board,map,workTile)) {
      const current=prospects.get(id);
      if(current) current.districts++;
      else prospects.set(id,{id,name:NATURAL_WONDERS[id].name,effect:NATURAL_WONDERS[id].effect,bonus:[...NATURAL_WONDERS[id].bonus],districts:1});
    }
  }
  return [...prospects.values()].sort((a,b)=>a.name.localeCompare(b.name));
}
export function getSettlementAssessment(state, unitId, tileId) {
  const unit = unitOrNull(state, unitId);
  const tile = getMap(state).byId[tileId];
  const charted=!state.intel || state.intel.explored.includes(tileId);
  const nearest = tile && charted ? nearestSettlement(state, tileId) : null;
  const assessment = {
    status: 'invalid', reason: '', canFoundThisTurn: false, canFoundNextTurn: false,
    reachable: false, nearestCity: nearest, distanceToNearestCity: nearest?.distance ?? null,
    terrainCost: tile && charted ? terrainCost[tile.terrain] ?? null : null, moveCost: null, movesAfter: null,
    naturalWonderProspects: []
  };
  if (!tile) return {...assessment, reason: 'Select a tile on the map.'};
  if (!charted) return {...assessment,reason:'Uncharted territory. Move closer to explore.'};
  if (unit?.type !== 'settler') return {...assessment, reason: 'Select a settler to survey this tile.'};
  if (state.phase !== 'playing') return {...assessment, reason: 'The campaign has ended.'};
  if (!seatMayOrder(state,unit.seat)) return {...assessment, reason: 'Wait for the settler’s turn.'};
  const capacity=getCityCapacity(state,unit.seat);
  if(capacity)assessment.penaltyPercentAfterFound=100-cityOutputPercent(capacity.used+1,capacity.limit);
  assessment.naturalWonderProspects=settlementWonderProspects(state,unit.seat,tileId);

  const cost = tileId === unit.tile ? 0 : findRoutes(state, unit).costs.get(tileId);
  assessment.reachable = cost !== undefined;
  assessment.moveCost = cost ?? null;
  assessment.movesAfter = assessment.reachable ? unit.moves - cost : null;

  const restriction = settlementRestriction(state, unit.seat, tile, nearest);
  if (restriction === 'protected') {
    assessment.reason='This protected site cannot host a city, improvement or campus.';
  } else if (restriction === 'terrain') {
    assessment.reason = tile.terrain === 'ocean' ? 'Cities need land. This tile is open water.' : 'Mountain terrain is impassable.';
  } else if (restriction === 'construction') {
    assessment.reason='A building or construction project already uses this tile.';
  } else if (restriction === 'ownership') {
    const owner = state.board[tileId].owner;
    assessment.reason = FACTIONS[state.players[owner].faction].name+' owns this tile. Settle on neutral land.';
  } else if (restriction === 'cityLand') {
    assessment.reason='This tile already belongs to a city. Found a new city on neutral land.';
  } else if (restriction === 'unsuitable') {
    assessment.reason = 'This site is unavailable for settlement.';
  } else if (restriction === 'spacing') {
    assessment.reason = nearest.distance === 0
      ? nearest.name+' already occupies this tile. Cities must be at least 4 hexes apart.'
      : nearest.name+' is '+nearest.distance+(nearest.distance === 1 ? ' hex' : ' hexes')+' away. Cities must be at least 4 hexes apart.';
  } else if (!canPlaceUnit(state,tileId,unit,UNIT_TYPES)) {
    assessment.reason = 'Another unit occupies this tile.';
  } else if (!assessment.reachable) {
    assessment.reason = 'This tile is outside the settler’s remaining movement range.';
  } else if (assessment.movesAfter === 0) {
    assessment.status = 'next-turn';
    assessment.canFoundNextTurn = true;
    assessment.reason = cost === 0 ? 'Movement is spent. Found here next turn.' : 'Reaching this tile uses all movement. Found here next turn.';
  } else {
    assessment.status = 'now';
    assessment.canFoundThisTurn = true;
    assessment.reason = cost === 0 ? 'Found a city here this turn.' : 'Move here and found a city this turn.';
  }
  if (assessment.status !== 'invalid') assessment.water = waterAccess(getMap(state),tileId,state.intel?.explored);
  return assessment;
}
export function getResourceLedger(state,seat) {
  const map=getMap(state);
  return resourceAccounts(state,seat,map.byId,map.neighbors);
}
export function getWorkingCity(state,id) {
  const map=getMap(state);
  return serviceCity(state,id,map.byId,map.neighbors);
}
function improvementAt(state,seat,id) {
  if(state.board[id].facility || state.board[id].naturalWonder || state.board[id].wonder || state.cities.some(c=>c.queue?.site===id)) return null;
  if (state.board[id].owner!==seat || state.board[id].improvement || state.cities.some(c=>c.tile===id)) return null;
  if (!getWorkingCity(state,id) || state.board[id].wonder || state.cities.some(city=>city.queue?.site===id)) return null;
  const deposit=RESOURCES[state.board[id].resource];
  if (deposit) return deposit.improvement;
  const terrain=getMap(state).byId[id].terrain;
  return isProductive(terrain) ? 'farm' : terrain==='forest' || terrain==='hills' ? 'mine' : null;
}
function unitImprovement(state,unit,tile) {
  const map=getMap(state);
  if (!unit.charges || (unit.type==='builder' && waterKind(map.byId[tile]))) return null;
  if (state.intel?.workSites) return state.intel.workSites[unit.id]?.[tile] ?? null;
  if (unit.type==='workboat') {
    if(unit.fishCargo || unit.freight)return null;
    const chart=usesNavalRules(state) ? getVision(state,unit.seat).explored : null;
    return fisheryPort(state,unit.seat,tile,map.byId,map.neighbors,chart) ? 'fishery' : null;
  }
  return unit.type==='builder' ? improvementAt(state,unit.seat,tile) : null;
}
// Field formations can share a center with a civilian. For stacked historical
// armies use the strongest remaining defender, then the stable unit ID.
export function getCityGarrison(state,city) {
  if(!city)return null;
  let guard=null,power=-1;
  for(const unit of state.units){
    if(unit.tile!==city.tile || !(unit.hp>0) || !sameTeam(state,unit.seat,city.seat))continue;
    const type=UNIT_TYPES[unit.type];
    if(!type?.strength)continue;
    const ready=type.strength*unit.hp/(unit.maxHp || type.maxHp);
    if(ready>power || (ready===power && unit.id<guard.id)){guard=unit;power=ready;}
  }
  if(!guard)return null;
  const bonus=Math.round(power*.3);
  return {unit:guard,defense:bonus,retaliation:bonus};
}
// A ground formation may reach the far bank with two movement points.
// All other attacks use the formation's printed hex range.
function attackRangeBlocker(unit,tile,range,crossings){
  if(hexDistance(unit.tile,tile)<=range)return '';
  if(crossings?.some(bridge=>bridge.to===tile))
    return unit.moves>=2?'':'This bridge attack needs 2 movement points.';
  return 'The city is outside this unit’s attack range.';
}
function siegeCrossings(state,unit){
  return UNIT_TYPES[unit.type].captures ? getMap(state).bridgesByTile?.[unit.tile] : undefined;
}
const DISEMBARK_FIRST='Disembark on land before giving this order.';
function siegeBlocker(state,unit,city){
  if(isEmbarkedUnit(unit,getMap(state)))return DISEMBARK_FIRST;
  if(city.occupiedBy!=null)return 'This city is awaiting an occupation decision.';
  const def=UNIT_TYPES[unit.type];
  if(!def.range)return 'This unit has no attack.';
  if(city.hp===0)return state.units.some(other=>other.tile===city.tile && !sameTeam(state,other.seat,unit.seat))
    ? '' : 'Move a combat unit into the undefended city to occupy it.';
  if(unit.type==='scout')return 'Scouts can fight in the field but cannot attack cities.';
  return '';
}
export function getCityAttackBlocker(state,unitId,cityId){
  const unit=unitOrNull(state,unitId);
  if(!unit || (state.intel && state.intel.seat!==unit.seat))return 'Choose one of your units.';
  if(state.phase!=='playing')return 'The campaign has ended.';
  if(!seatMayOrder(state,unit.seat))return 'Wait for your turn.';
  if(state.players[unit.seat]?.pendingCapture)return 'Decide whether to keep or raze the occupied city first.';
  if(!(unit.moves>0))return 'This unit has spent its movement for the turn.';
  const city=cityOrNull(state,cityId),sight=orderSight(state,unit);
  if(!city || (sight && !sight.has(city.tile)))return 'Bring the city into sight with a friendly unit or city.';
  if(sameTeam(state,unit.seat,city.seat))return 'This city belongs to your team.';
  return siegeBlocker(state,unit,city) || attackRangeBlocker(unit,city.tile,UNIT_TYPES[unit.type].range,siegeCrossings(state,unit));
}
function attackTargets(state,unit,sight) {
  const range=UNIT_TYPES[unit.type].range;
  if (!range || isEmbarkedUnit(unit,getMap(state))) return [];
  if(sight===undefined)sight=orderSight(state,unit);
  const crossings=siegeCrossings(state,unit);
  const inRange=tile=>(!sight || sight.has(tile)) && !attackRangeBlocker(unit,tile,range,crossings);
  const hostileTowns=state.cities.filter(c=>!sameTeam(state,c.seat,unit.seat));
  const cityTiles=new Set(hostileTowns.map(c=>c.tile));
  const occupied=state.units.filter(u=>!cityTiles.has(u.tile) && !sameTeam(state,u.seat,unit.seat) && inRange(u.tile)).map(u=>u.tile);
  const cities=hostileTowns.filter(c=>inRange(c.tile) && !siegeBlocker(state,unit,c)).map(c=>c.tile);
  const wilds=[...(state.barbarians?.camps||[]),...(state.barbarians?.parties||[])].filter(t=>!cityTiles.has(t.tile) && inRange(t.tile) && (t.type!=="camp" || unit.type!=="scout" && (t.hp>1 || UNIT_TYPES[unit.type].captures)));
  return [...new Set([...occupied,...cities,...wilds.map(p=>p.tile)])];
}
export function getUpgradePlans(state,unitId,seat) {
  const unit=unitOrNull(state,unitId);
  if (!unit || unit.seat!==seat || (state.intel && state.intel.seat!==seat)) return [];
  const routes=advancementRoutes(unit.type,UNIT_TYPES);
  if (!routes.length) return [];
  const current=UNIT_TYPES[unit.type];
  const player=state.players[seat], era=getEra(state,seat);
  const sea=current.domain==='sea', owner=state.board[unit.tile]?.owner;
  const map=getMap(state),tile=map.byId[unit.tile],terrain=tile?.terrain;
  const workingYard=sea && navigableTile(tile) && (owner==null || owner===seat) && state.cities.some(city=>
    city.seat===seat && city.portTile && buildingWorks(city,'harbor') && buildingWorks(city,'shipyard') &&
    (city.portTile===unit.tile || (map.neighbors(city.portTile).includes(unit.tile) && navigableStep(map.byId[city.portTile],tile))));
  return routes.map(route=>{
    const target=UNIT_TYPES[route.to], legalSite=sea ? workingYard : owner===seat && Boolean(terrainCost[terrain]);
    const eraReady=era.rank>=ERAS[target.era].rank;
    const techReady=!target.tech || knows(state,seat,target.tech);
    const civicReady=!target.civic || adopted(state,seat,target.civic);
    const qualified=eraReady && techReady && civicReady;
    const blockers=[];
    if (!qualified) blockers.push('Complete the required era and council projects.');
    if (!legalSite) blockers.push(sea ? 'Refit on friendly or neutral water within one hex of your shipyard.' : 'Move into your territory to upgrade.');
    if (player.maintenanceArrears>0 && unitUpkeep(route.to)>unitUpkeep(unit.type)) blockers.push(ARREARS_REASON);
    if (player.capital<route.cost) blockers.push('Your treasury cannot cover this upgrade.');
    if (unit.moves<=0) blockers.push('This unit has spent its movement for the turn.');
    if (!seatMayOrder(state,seat)) blockers.push('Wait for your turn.');
    return {...route,era:target.era,tech:target.tech,civic:target.civic,eraReady,techReady,civicReady,
      future:advancementRoutes(route.to,UNIT_TYPES).map(p=>p.to),
      from:unit.type, retained:[...new Set([...(unit.serviceHistory || []),unit.type])].filter(type=>serviceSpecialties[type]),
      current:{strength:current.strength,range:current.range,maxMoves:unit.maxMoves,hp:unit.hp,maxHp:unit.maxHp},
      outcome:promotionOutcome(unit,current,target,knows(state,seat,'hydrography')),
      qualified,legalSite,station:sea?'shipyard':'territory',capital:player.capital,moves:unit.moves,enabled:!blockers.length,reason:blockers[0]||'',blockers};
  });
}
function fieldUpgrade(state,unit) {
  const plans=getUpgradePlans(state,unit.id,unit.seat);
  return plans.find(p=>p.enabled) || plans.find(p=>p.qualified) || null;
}
export function getRecoveryForecast(state,unitId,seat) {
  const unit=unitOrNull(state,unitId);
  if (!unit || unit.seat!==seat || (state.intel && state.intel.seat!==seat) || isEmbarkedUnit(unit,getMap(state))) return null;
  const definition=UNIT_TYPES[unit.type];
  const forecast=recoveryAt(state,unit,definition,hexDistance);
  return {...forecast,nearest:nearestServiceStation(state,unit,definition,hexDistance)};
}
export function getPillageOffer(state,unitId){
  const unit=unitOrNull(state,unitId);
  if(!unit || !Number.isFinite(state.players[unit.seat]?.capital) || isEmbarkedUnit(unit,getMap(state)))return null;
  return pillageOffer(state,unit,UNIT_TYPES,BUILDINGS,IMPROVEMENTS);
}
export function getRepairOptions(state,cityId){
  const city=cityOrNull(state,cityId);
  if(!city || !Number.isFinite(state.players[city.seat]?.capital) || (state.intel && state.intel.seat!==city.seat))return [];
  let rate;
  return repairOptions(state,city,{buildings:BUILDINGS,improvements:IMPROVEMENTS,era:getEra(state,city.seat).id,
    requiredFor:item=>{
      const cost=getConstructionCost(state,city.seat,item);
      return cost?.purchaseBasis ?? cost?.required ?? 8;
    },
    turns:remaining=>cityProjectTurns(state,city,remaining,rate??=getCityYield(state,city.id).production,'repair')});
}
export function getUnitOptions(state,unitId) {
  return optionsForUnit(state,unitOrNull(state,unitId));
}

function optionsForUnit(state,unit,sight) {
  if(!active(state,unit))return {moves:[],attacks:[],canFound:false,improvements:[],upgrade:null};
  if(sight===undefined)sight=orderSight(state,unit);
  const improvement=unitImprovement(state,unit,unit.tile);
  const capacity=unit.type==='settler' ? getCityCapacity(state,unit.seat) : null;
  const promotion=unit.moves>=1 && (unit.combatXP>=TRAINING_XP || unit.drill) && !isEmbarkedUnit(unit,getMap(state))
    && promotionOffer(militaryTraining(state,unit,UNIT_TYPES[unit.type]),unit);
  return {...(promotion && {promotion}),moves:[...findRoutes(state,unit,sight).parents.keys()],attacks:attackTargets(state,unit,sight),upgrade:fieldUpgrade(state,unit),
    canFound:unit.type==='settler' && canSettle(state,unit.seat,unit.tile,unit),
    ...(capacity && {penaltyPercentAfterFound:100-cityOutputPercent(capacity.used+1,capacity.limit)}),improvements:improvement ? [improvement]:[]};
}
function productionUnlocked(state,seat,definition,era=getEra(state,seat)) {
  return (!definition.region || definition.region===(state.mapId || 'la'))
    && (!definition.era || era.rank>=ERAS[definition.era].rank)
    && (!definition.tech || knows(state,seat,definition.tech))
    && (!definition.civic || adopted(state,seat,definition.civic));
}

// Requirements belong to the producing city. A reserved berth or an unfinished
// building must not open its successors in the production or purchase list.
function missingProductionBuilding(city, definition) {
  if (definition.domain==='sea' && !buildingWorks(city,'harbor')) return 'harbor';
  if (definition.shipyard && !buildingWorks(city,'shipyard')) return 'shipyard';
  return definition.building && !buildingWorks(city,definition.building) ? definition.building : null;
}

export function productionNeedsRepair(city){
  const definition=PRODUCTS[city?.queue?.item];
  if(!definition)return false;
  const missing=missingProductionBuilding(city,definition);
  return missing && buildingDamaged(city,missing) ? missing : null;
}

const buildingOrderReasons = {
  harbor:'Build a harbor in this city first.',
  shipyard:'Build a shipyard in this city first.',
  theatreSquare:'This city needs a working Theatre Square.',
  workshop:'Build a workshop in this city first.',
  walls:'Build city walls in this city first.'
};

// Historic non-wall orders keep their invested work when prerequisites change.
function cityProjectUnlocked(state,city,item,definition,era) {
  if (cityCenterProject(item)) {
    const eraNow=era ?? getEra(state,city.seat);
    const previous=defenseProfile(city.buildings);
    return definition.era===eraNow.id && (!previous || definition.required>previous.required) &&
      (productionUnlocked(state,city.seat,definition,eraNow) || city.queue?.item===item || parkedProduction(city,item)>0);
  }
  if ((item==='workshop' || item===SCIENCE_PROJECT.id || definition.naturePreserve) &&
      (city.queue?.item===item || parkedProduction(city,item)>0)) return true;
  return productionUnlocked(state,city.seat,definition,era) && !missingProductionBuilding(city,definition);
}

function trainingMultiplier(city,item) {
  return buildingWorks(city,'barracks') && UNIT_TYPES[item]?.strength>0 ? 1.25 : 1;
}

export function cityProjectTurns(state,city,remaining,baseRate,item=city.queue?.item) {
  // Measure the remaining work in ordinary city production so temporary
  // festival yields receive the same training multiplier as each harvest.
  // A contraction can lower the target below work already invested. The
  // finished structure still opens at the next harvest, without a gold charge.
  if(remaining<=0 && Object.hasOwn(BUILDINGS,item))return 1;
  return constructionTurns(state,city,remaining/trainingMultiplier(city,item),baseRate);
}

export function getProductionOptions(state,cityId,{replace=false}={}) {
  const city=cityOrNull(state,cityId);
  if (!city || city.occupiedBy!=null || (state.intel && state.intel.seat!==city.seat)) return [];
  const rate=getCityYield(state,city.id).production;
  const era=getEra(state,city.seat), berth=getPortSite(state,city.id);
  const map=getMap(state);
  const explored=getVision(state,city.seat).explored;
  const scenery=nearbyScenery(state,city,map,explored);
  const hasCoast=buildingWorks(city,'harbor') || berth || findPortSite(
    state,city,map.byId,map.neighbors,explored,true);
  const available=Object.entries(PRODUCTS).filter(([item,def])=>
    (item!==SCIENCE_PROJECT.id || (allowsScience(state) && (city.queue?.item===item || parkedProduction(city,item)>0))) && cityProjectUnlocked(state,city,item,def,era) &&
    (!SCENIC_WORKS[item] || scenery.has(def.landmark)) &&
    (hasCoast || !(Object.hasOwn(PORT_BUILDINGS,item) || def.domain==='sea')));
  const ownedCities=state.cities.filter(owned=>owned.seat===city.seat).length;
  const deployments=new Map();
  return available.map(([item,def])=>{
    const kind=item===SCIENCE_PROJECT.id ? 'project' : Object.hasOwn(UNIT_TYPES,item) ? 'unit':'building';
    const current=city.queue?.item===item;
    const wall=cityCenterProject(item);
    const upgradeFrom=wall && strongestWall(city.buildings);
    const base=current ? city.queue.baseRequired ?? city.queue.required : city.parkedBaseRequired?.[item] ??
      (upgradeFrom ? def.required-FORTIFICATIONS[upgradeFrom].required :
        // A parked order without an explicit target predates the longer construction schedule.
        def.purchaseBase && parkedProduction(city,item)>0 ? def.purchaseBase : def.required);
    const quote=constructionQuote(def,ownedCities,kind==='building',base);
    const {required,grant}=quote;
    const layer=kind==='unit' && unitLayer(item,UNIT_TYPES);
    const key=layer && (def.domain || 'land')+layer;
    if (key && !deployments.has(key)) deployments.set(key,unitDeployment(state,city,item));
    const deployment=deployments.get(key);
    const populationReason=settlerPopulationReason(city,item);
    const financing=state.players[city.seat].maintenanceArrears>0 && unitUpkeep(item)>0 ? ARREARS_REASON : '';
    const scenicStatus=SCENIC_WORKS[item] && getScenicWorkStatus(state,item);
    let reason='';
    if (state.phase!=='playing') reason='The campaign has ended.';
    else if (!seatMayOrder(state,city.seat)) reason='Wait for the city owner’s turn.';
    else if (populationReason) reason=populationReason;
    else if (financing) reason=financing;
    else if (city.queue && (!replace || city.queue.item===item)) reason='This city already has a project in progress.';
    else if (scenicStatus==='complete') reason='This scenic work is complete.';
    else if (scenicStatus==='commissioned') reason='This scenic work is already under construction.';
    else if (scenicStatus && !scenicSites(state,city,map,scenery.get(def.landmark)).length) reason='Claim an empty land tile next to the landmark within two hexes of this city.';
    else if (city.buildings.includes(item)) reason='This city already has that building.';
    else if (item==='barracks' && !getProjectSites(state,city.id,item).length) reason='Claim an empty land tile within two hexes of the city.';
    else if (WORLD_WONDERS[item] && campusStatus(state,item)==='complete') reason=CIVIL_WONDERS[item] ? 'This world wonder has already been built.' : 'This university has already opened.';
    else if (WORLD_WONDERS[item] && state.cities.some(c=>c.seat===city.seat && c.queue?.item===item)) reason=CIVIL_WONDERS[item] ? 'One of your cities is already building this world wonder.' : 'One of your cities already holds this charter.';
    else if (item==='harbor' && !berth) reason='Settle on the shore or claim a shore district connected to this city within two hexes.';
    else if (WORLD_WONDERS[item] && state.players[city.seat].capital+(replace ? city.queue?.grant || 0 : 0)<grant) reason='You need '+grant+' capital.';
    else if (WORLD_WONDERS[item] && !getWonderSites(state,city.id,item).length) reason=def.siteHint || 'Claim an empty land tile within two hexes of the city.';
    const saved=wall && !current ? creditedWallTiers(city,item).reduce((work,tier)=>
      work+(city.queue?.item===tier ? city.queue.progress : parkedProduction(city,tier)),0) : parkedProduction(city,item);
    const work=current ? city.queue.progress : saved;
    const purchaseRate=def.purchaseRate ?? goldPerProduction[era.id];
    const fullGold=(quote.purchaseBasis ?? required)*purchaseRate;
    const gold=purchasePrice(city,item,required,era.id,work,fullGold);
    const buyReason=kind==='project' ? 'Orbital Survey requires city production.' : CIVIL_WONDERS[item] ? 'World wonders require city production.' : WONDERS[item] ? 'University wonders require city production.' : scenicStatus ? 'Scenic works require city production.' :
      (current && state.phase==='playing' && seatMayOrder(state,city.seat) ? populationReason || financing : reason) ||
      deployment?.buyReason ||
      (!gold ? 'This project is ready for completion.' : '') ||
      (state.players[city.seat].capital+(replace && !current ? city.queue?.grant || 0 : 0)<gold ? 'Not enough gold.' : '');
    const multiplier=trainingMultiplier(city,item);
    return {...quote,...(current && city.queue.grant!=null && {paidGrant:city.queue.grant}),gold,fullGold,purchaseRate,purchaseEra:era.id,productionRate:rate*multiplier,trainingBonus:multiplier-1,...(deployment && {deployment}),buyReason,buyEnabled:!buyReason,item,label:def.name,kind,...(upgradeFrom && {upgradeFrom}),...(scenicStatus && {scenicWonder:def.landmark}),...(kind==='unit' && {upkeep:unitUpkeep(item)}),era:def.era || null,saved,turns:populationReason?null:cityProjectTurns(state,city,required-work,rate,item),enabled:!reason,reason};
  });
}
const SCIENCE = {bank:'science', income:'scienceIncome', known:'technologies', focus:'research',
  order:'research', event:'discovery', verb:'discovered'};
const CULTURE = {bank:'culture', income:'cultureIncome', known:'civics', focus:'civic',
  order:'civic', event:'adoption', verb:'adopted'};

function councilOptions(state, seat, track) {
  const player = state.players[seat];
  if (!player) return [];
  const known = player[track.known] || [];
  const bank = player[track.bank] || 0;
  const income = state.intel?.seat===seat && state.intel.councilIncome
    ? state.intel.councilIncome[track.bank] : getStats(state,seat)[track.income];
  const bonuses=councilFestivalIncome(state,seat,track.bank);
  const tree=councilTree(state,track.focus);
  return Object.entries(tree).filter(([item])=>item!=='rocketry' || tree[FINAL_SCIENCE_TECH] || allowsScience(state)).map(([item, project]) => {
    const completed = known.includes(item);
    const active = player[track.focus] === item;
    const missing = project.requires.filter(key => !known.includes(key));
    let reason = "";
    if (state.phase !== "playing") reason = "The campaign has ended.";
    else if (!seatMayOrder(state,seat)) reason = "Wait for your turn.";
    else if (completed) reason = "Your faction has already completed this project.";
    else if (active) reason = "This is your current project.";
    else if (missing.length) reason = "Requires " + missing.map(key=>tree[key].name).join(" + ") + ".";
    const cost=councilProjectCost(state,track.focus,tree,item);
    const remaining = Math.max(0, cost - bank);
    const turns = completed ? 0 : incomeHorizon(remaining,income,0,0,bonuses);
    return {item, label: project.name, description: project.description, cityLimitBonus:cityLimitBonus(track.focus,item), cost, remaining, era: project.era,
      requires: project.requires, ...(project.tier ? {tier:project.tier} : {}), locked: missing.length>0, completed, active, turns, enabled: !reason, reason};
  });
}
export function getResearchOptions(state, seat) { return councilOptions(state,seat,SCIENCE); }
export function getCivicOptions(state, seat) { return councilOptions(state,seat,CULTURE); }

function availableUnit(state, seat, unit) {
  return !!unit && unit.seat === seat && unit.hp > 0 && unit.moves > 0
    && !unit.fortified && !unit.sleeping && unit.skippedRound !== state.round
    && !state.players[seat]?.eliminated && seatMayOrder(state, seat);
}

export function canSkipUnit(state, seat, unitId) {
  return (!state.intel || state.intel.turnReadiness === true)
    && availableUnit(state, seat, unitOrNull(state, unitId));
}

export function canSetUnitSleep(state, seat, unitId) {
  const unit=unitOrNull(state,unitId);
  return (!state.intel || state.intel.unitSleep===true) && seatMayOrder(state,seat)
    && unit?.seat===seat && unit.hp>0 && !unit.fortified && !state.players[seat]?.eliminated;
}

export function unitNeedsOrders(state, seat, unit) {
  if (!availableUnit(state, seat, unit)) return false;
  const choices = getUnitOptions(state, unit.id);
  return choices.moves.length > 0 || choices.attacks.length > 0
    || choices.canFound || choices.improvements.length > 0 || Boolean(getPillageOffer(state,unit.id)?.enabled);
}

// Review the same visible choices on the map and on the room authority.
export function getPendingTurnTasks(state, seat) {
  if (!state?.players[seat] || state.players[seat].eliminated || !seatMayOrder(state, seat)) return [];
  const pending=state.players[seat].pendingCapture;
  if(pending)return [{kind:'capture',city:pending.city}];
  const view = state.intel ? state : campaignView(state, seat, {includeCouncilIncome:false});
  const player = view.players[seat];
  const cities = view.cities.filter(city => city.seat === seat);
  const tasks = [];
  if (cities.length && !player.research && getResearchOptions(view, seat).some(option => option.enabled))
    tasks.push({kind:'research'});
  if (cities.length && !player.civic && getCivicOptions(view, seat).some(option => option.enabled))
    tasks.push({kind:'civics'});

  for (const city of cities) {
    if (city.queue) continue;
    const canProduce = getProductionOptions(view, city.id).some(option =>
      option.enabled && (option.kind !== 'building' || getProjectSites(view, city.id, option.item).length));
    if (canProduce) tasks.push({kind:'production', id:city.id, tile:city.tile});
  }
  for (const unit of view.units) {
    if (unitNeedsOrders(view, seat, unit)) tasks.push({kind:'unit', id:unit.id, tile:unit.tile});
  }
  return tasks;
}

function finishProject(state, seat, track) {
  const player = state.players[seat], item = player[track.focus];
  if (!item) return;
  const tree=councilTree(state,track.focus);
  const cost=councilProjectCost(state,track.focus,tree,item);
  if (player[track.bank] < cost) return;
  player[track.bank] -= cost;
  player[track.known] = [...player[track.known], item];
  player[track.focus] = null;
  record(state, seat, track.event, FACTIONS[state.players[seat].faction].name+' '+track.verb+' '+tree[item].name+'.', null, {item});
  if(track===SCIENCE && item===FINAL_SCIENCE_TECH && allowsScience(state) && FUTURE_TECH_IDS.every(id=>player.technologies.includes(id))){
    state.scienceVictoryMethod='future';
    finish(state,membersOfTeam(state,seat),'science');
  }
}
function selectProject(state, seat, item, track) {
  const option = councilOptions(state, seat, track).find(project => project.item === item);
  if (!option?.enabled) throw new Error(option?.reason || "Choose an available council project.");
  state.players[seat][track.focus] = item;
  const verb = track === SCIENCE ? ' began researching ' : ' began debating ';
  record(state, seat, track.order, FACTIONS[state.players[seat].faction].name+verb+option.label+'.', null, {item});
  finishProject(state, seat, track);
}
function cloneGame(state) {
  // Records are cloned at the action boundary so optimistic retries cannot mutate the old revision.
  return {...state,board:{...state.board},players:state.players.map(p=>({...p})),units:state.units.map(u=>({...u})),
    cities:state.cities.map(c=>({...c,buildings:[...c.buildings],queue:c.queue ? {...c.queue}:null})),log:[...state.log]};
}
function produceCityTurn(state,city) {
  const yieldNow=getCityYield(state,city.id);
  const previousPopulation=city.population;
  feedCity(city, cityFoodForecast(state,city,yieldNow.food));
  if (city.population!==previousPopulation) {
    const verb=city.population>previousPopulation?' grew to ':' fell to ';
    record(state,city.seat,'population',city.name+verb+city.population+' residents.',city.tile,{city:city.id});
  }
  const queue=city.queue;
  if (!queue || settlerPopulationReason(city)) return;
  if(queue.item==='repair'){
    if(occupiedRepairSite(state,queue.site,city.seat))return;
    queue.progress=Math.min(queue.required,roundHarvest(queue.progress+yieldNow.production));
    if(queue.progress>=queue.required){
      const repair=getRepairOptions(state,city.id).find(row=>row.tile===queue.site);
      if(repair){
        completeRepair(state,city,queue.site,repair.items);
        record(state,city.seat,'repairComplete','Site repairs completed.',queue.site,{city:city.id,item:repair.items[0]});
      }
    }
    return;
  }
  if(productionNeedsRepair(city))return;
  queue.progress=Math.min(queue.required,roundHarvest(queue.progress+yieldNow.production*trainingMultiplier(city,queue.item)));
  if (queue.progress>=queue.required) completeCityProject(state,city);
}
function pauseCityProject(state,city){
  releaseReservedBerth(state,city);
  if(city.queue.item==='repair'){
    const tile=city.queue.site;
    state.board[tile]={...state.board[tile],repairWork:city.queue.progress};
  }else parkProject(city,BUILDINGS[city.queue.item]?.purchaseBase ?? BUILDINGS[city.queue.item]?.required);
  if(city.queue.grant)state.players[city.seat].capital+=city.queue.grant;
  city.queue=null;
  updateCampusRegistry(state);
}
function queueCityProject(state,city,option,chosenSite) {
  if (option.kind==='project' && chosenSite!=null) throw new Error('Orbital Survey launches from the city.');
  let site;
  if (WORLD_WONDERS[option.item]) {
    const candidate=getWonderSites(state,city.id,option.item).find(s=>s.id===chosenSite);
    if (!candidate) throw new Error(CIVIL_WONDERS[option.item]?.siteHint || 'Choose a surveyed campus site.');
    site=candidate.id;
    state.players[city.seat].capital-=option.grant;
    state.wonderRegistry={...state.wonderRegistry,[option.item]:'commissioned'};
  }
  if (!WORLD_WONDERS[option.item] && option.kind==='building') {
    const sites=getProjectSites(state,city.id,option.item);
    const scenic=SCENIC_WORKS[option.item];
    const selected=chosenSite==null && !scenic && option.item!=='barracks' ? sites[0] : sites.find(s=>s.id===chosenSite);
    if (!selected) throw new Error(scenic ? 'Choose an eligible plot beside the natural wonder.' : 'Choose an available construction tile.');
    site=selected.id;
  } else if (option.kind==='unit' && chosenSite!=null) throw new Error('The deployment tile is assigned by the city.');
  const berth=option.item==='harbor' ? site : null;
  const newBerth=berth && state.board[berth].owner==null;
  if(newBerth)state.board[berth]={...state.board[berth],owner:city.seat,cityId:city.id,landOrigin:'harbor'};
  const progress=cityCenterProject(option.item) ? creditedWallTiers(city,option.item).reduce((sum,tier)=>sum+resumeWork(city,tier),0) : resumeWork(city,option.item);
  city.queue={item:option.item,required:option.required,...(option.kind==='building' && {baseRequired:option.baseRequired}),progress,...(site ? {site} : {}),...(WORLD_WONDERS[option.item] ? {grant:option.grant} : {}),...(berth ? {portTile:berth} : {}),...(newBerth ? {newBerth:true} : {})};
}
function unitDeployment(state,city,item) {
  const map=getMap(state), vessel=UNIT_TYPES[item].domain==='sea';
  const combat=unitLayer(item,UNIT_TYPES)==='combat';
  const barracks=combat && !vessel && buildingWorks(city,'barracks') && city.buildingSites?.barracks;
  const source=vessel ? 'harbor' : barracks ? 'barracks' : 'city';
  const origin=(vessel ? city.portTile : barracks || city.tile) || null;
  const candidates=origin ? [origin,...map.neighbors(origin)] : [];
  const visible=barracks ? getVisibleTiles(state,city.seat) : null;
  const tile=candidates.find(id=>(!visible || visible.has(id)) &&
    (vessel ? waterKind(map.byId[id]) : terrainCost[map.byId[id].terrain]) &&
    !wildAt(state,id) && canPlaceUnit(state,id,{type:item,seat:city.seat},UNIT_TYPES) &&
    !state.cities.some(c=>c.tile===id && c.seat!==city.seat) &&
    (state.board[id].owner===null || state.board[id].owner===city.seat)) || null;
  const armedAt=id=>id && state.units.some(u=>u.tile===id && unitLayer(u.type,UNIT_TYPES)==='combat');
  let buyReason='';
  if(combat && armedAt(city.tile)) buyReason="Move the city's garrison before buying another combat unit.";
  else if(combat && vessel && armedAt(origin)) buyReason='Move the warship from the harbor before buying another combat vessel.';
  else if(!tile || (combat && !barracks && tile!==origin)) buyReason='No deployment tile is available. Move a unit before buying.';
  return {source,origin,tile,buyTile:buyReason ? null : tile,buyReason};
}
function completeCityProject(state,city,purchased=false) {
  if(city.queue.item===SCIENCE_PROJECT.id) {
    city.queue=null;
    advanceProduction(city);
    state.players[city.seat].science+=SCIENCE_PROJECT.required;
    record(state,city.seat,'complete',city.name+' completed Orbital Survey.',city.tile,{item:SCIENCE_PROJECT.id,city:city.id,science:SCIENCE_PROJECT.required});
    return;
  }
  const queue=city.queue,map=getMap(state);
  if (Object.hasOwn(UNIT_TYPES,queue.item)) {
    const deployment=unitDeployment(state,city,queue.item);
    const spawnTile=purchased ? deployment.buyTile : deployment.tile;
    if (!spawnTile || settlerPopulationReason(city)) return;
    const recruit=spawn(state,city.seat,queue.item,spawnTile);
    if (queue.item==='settler') city.population-=SETTLER_RESIDENT_COST;
    recruit.moves=0;
    if(UNIT_TYPES[queue.item].domain==='sea' && usesNavalRules(state))recruit.launchedFrom=city.id;
  } else {
    if(queue.site && !isCityTile(state,city,queue.site)){
      if(purchased)throw new Error('Choose an available construction tile.');
      // An imported construction order may point into another city's land.
      // Keep its work available for a new, legal site without taking the parcel.
      parkProject(city,BUILDINGS[city.queue.item]?.purchaseBase ?? BUILDINGS[city.queue.item]?.required);
      if(queue.grant)state.players[city.seat].capital+=queue.grant;
      city.queue=null;advanceProduction(city);updateCampusRegistry(state);
      return;
    }
    if (queue.item==='harbor') {
      const tile = queue.portTile || getPortSite(state,city.id);
      if (!tile || (state.board[tile].owner!=null && !isCityTile(state,city,tile))) return;
      if(state.board[tile].owner==null)state.board[tile]={...state.board[tile],owner:city.seat,cityId:city.id,landOrigin:'harbor'};
      city.portTile = tile;
    }
    if (WONDERS[queue.item] && queue.site) {
      const terrain=map.byId[queue.site].terrain;
      state.board[queue.site]={...state.board[queue.site],wonder:queue.item,wonderCity:city.id};
      if (WONDERS[queue.item].terrain.includes(terrain)) city.campusHonors=[...(city.campusHonors||[]),queue.item];
    }
    if(WORLD_WONDERS[queue.item]) settleCampusRace(state,city,queue.item,record);
    if (SCENIC_WORKS[queue.item]) {
      rememberScenicWorks(state,[queue.item]);
      // Another city may have parked work before this commission was awarded.
      for (const rival of state.cities) resumeWork(rival,queue.item);
    }
    if (!WONDERS[queue.item]) {
      const site=queue.site || (queue.item==='harbor' ? city.portTile : city.tile);
      city.buildingSites={...city.buildingSites,[queue.item]:site};
      if (site!==city.tile && site!==city.portTile) {
        state.board[site]={...state.board[site],facility:queue.item,facilityCity:city.id};
      }
    }
    if (cityCenterProject(queue.item)) {
      const old=defenseProfile(city.buildings);
      const bonus=FORTIFICATIONS[queue.item].health-(old?.health || 0);
      city.buildings=city.buildings.filter(item=>!cityCenterProject(item));
      city.buildingSites=Object.fromEntries(Object.entries(city.buildingSites).filter(([id])=>!cityCenterProject(id) || id===queue.item));
      const intact=city.hp===city.maxHp && !(city.occupationHarvests>0);
      city.maxHp+=bonus;
      if(intact)city.hp=city.maxHp;
    }
    city.buildings.push(queue.item);
  }
  const departure=queue.item==='settler';
  const message=departure ? city.name+' sent out a settler. One resident left the city.' : city.name+' completed '+PRODUCTS[queue.item].name+'.';
  record(state,city.seat,'complete',message,CIVIL_WONDERS[queue.item] ? queue.site : city.tile,{item:queue.item,city:city.id,...(departure?{residentsDeparted:SETTLER_RESIDENT_COST}:{})});
  city.queue=null;
  advanceProduction(city);
}
function membersOfTeam(state,seat) {
  return state.players.flatMap((_,other)=>sameTeam(state,seat,other) ? [other] : []);
}
function controlsOriginalCapitals(state,seat) {
  // An unfounded civilization can still establish its capital later.
  return state.players.every((_,founder)=>{
    const capital=state.cities.find(city=>city.originalSeat===founder);
    return capital && sameTeam(state,capital.seat,seat);
  });
}
function civicLeaders(state) {
  const scores=new Map();
  state.players.forEach((player,seat)=>{
    if (player.eliminated) return;
    const team=getTeamId(state,seat);
    scores.set(team,(scores.get(team) ?? 0)+player.score);
  });
  const top=Math.max(...scores.values());
  const winners=state.players.flatMap((_,seat)=>scores.get(getTeamId(state,seat))===top ? [seat] : []);
  return {top,winners};
}
function finish(state,winners,reason,score) {
  if(state.players.some(player=>player.pendingCapture)){
    state.deferredVictory ??= {winners,reason,score};
    return;
  }
  state.phase='finished';state.winners=winners;state.actionsLeft=0;state.victoryReason=reason;
  if (reason==='science' || reason==='conquest') {
    const winner=winners[0];
    const name=state.teams ? teamLabel(getTeamId(state,winner)) : FACTIONS[state.players[winner].faction].name;
    record(state,winner,'finish',name+' won a '+reason+' victory.');
    return;
  }
  if (reason==='practice') {
    const result=winners.length ? 'Practice goal reached' : 'Practice complete';
    record(state,0,'finish',result+' with '+state.players[0].score+' civic points.');
    return;
  }
  if (state.teams) {
    const teams=[...new Set(winners.map(seat=>getTeamId(state,seat)))];
    const names=teams.map(teamLabel).join(' and ');
    const result=reason==='survival' ? ' is the last team standing.' : reason==='domination' ? ' controls every original capital.' :
      (teams.length>1 ? ' shared victory' : ' won')+' with '+score+' civic points.';
    record(state,winners[0],'finish',names+result);
    return;
  }
  const names=winners.map(i=>FACTIONS[state.players[i].faction].name).join(' and ');
  const message=reason==='survival' ? names+' is the last civilization standing.' : reason==='domination' ? names+' controls every original capital.' : names+(winners.length===1 ? ' won' : ' shared victory')+' with '+state.players[winners[0]].score+' civic points.';
  record(state,winners[0],'finish',message);
}
function settleSeatEconomy(state,seat) {
  const map=getMap(state);
  const income=getStats(state,seat),player=state.players[seat];
  bankHarvest(state,seat,map.byId,map.neighbors);
  settlePayroll(player,income.capitalIncome);
  player.influence=Math.max(0,roundHarvest(player.influence+income.influenceIncome));
  ageRazePenalties(player);
  harvestCaravans(state,seat);
  fulfillFoodLine(state,seat,getLandRoutes);
  const borders = getCityExpansions(state,seat);
  for (const city of state.cities) if (city.seat===seat) {
    const parcel=advanceCityBorder(state,city,borders.get(city.id));
    if (parcel) record(state,seat,'border','The city incorporated a district.',parcel,{city:city.id});
    if(city.queue?.item!=='repair' && !productionNeedsRepair(city))workTimber(city);
    produceCityTurn(state,city);
    repairCityAtHarvest(city,adopted(state,seat,'mutualAid'));
    endFestivalHarvest(state,city);
    if (state.phase==='finished') {refreshScores(state); return;}
  }
  player.science=roundHarvest(player.science+income.scienceIncome);
  player.culture=roundHarvest(player.culture+income.cultureIncome);
  finishProject(state, seat, SCIENCE);
  if(state.phase==='finished'){refreshScores(state);return;}
  finishProject(state, seat, CULTURE);
  refreshScores(state);
  record(state,seat,'end',FACTIONS[state.players[seat].faction].name+' ended its turn.');
}
function startNextRound(state) {
  const map=getMap(state);
  if (!state.victoryMode) {
    const {top,winners}=civicLeaders(state);
    const targetReached=top>=getScoreTarget(state);
    if (state.round>=MAX_ROUNDS || targetReached) {
      if (state.practice) finish(state,targetReached ? [0] : [],'practice');
      else finish(state,winners,'civic',top);
      return false;
    }
  }
  state.round++;
  barbarianRound(state,map,map.neighbors,hexDistance,UNIT_TYPES,record);
  return true;
}
// A skip applies only when the seat's turn actually closes. Teammates may unready
// and use their remaining movement until the last allied seat commits.
function restIdleUnits(state,seat) {
  const map=getMap(state);
  for (const unit of state.units) {
    if (unit.seat!==seat || unit.hp<=0 || unit.moves<=0 || unit.sleeping || unit.fortified || unit.skippedRound===state.round) continue;
    if (unit.hp<unit.maxHp) {
      const care=recoveryAt(state,unit,UNIT_TYPES[unit.type],hexDistance,isEmbarkedUnit(unit,map));
      if (care.restGain>care.gain) unit.resting=true;
    }
    unit.moves=0;
  }
}
function refreshSeat(state,next) {
  const map=getMap(state);
  for (const unit of state.units) if (unit.seat===next) {
    const def=UNIT_TYPES[unit.type];
    if (def.domain==='sea' && knows(state,next,'hydrography')) unit.maxMoves=def.moves+1;
    const embarked=isEmbarkedUnit(unit,map);
    if(embarked)unit.maxMoves=EMBARKED_MOVES;
    unit.moves=unit.maxMoves;
    if(state.campaignVariety===1 && def.domain==='sea')beginVoyageTurn(unit);
    unit.hp=recoveryAt(state,unit,def,hexDistance,embarked).hpAfter;
    if (unit.resting) delete unit.resting;
  }
}
function advanceTeamIfReady(state) {
  let active=activeTeamSeats(state);
  if (!active.length) {
    // Until everyone commits, a player may still reopen their orders. Once the
    // window closes, harvest in readiness order (also resolves contested wonders).
    for(const seat of state.teamPhase.readySeats) {
      const order=state.teamPhase.pendingEnds?.[seat];
      if(!order || state.players[seat].eliminated)continue;
      state.turn=seat;
      state.actionsLeft=state.teamPhase.orders[seat];
      if(order==='skip')restIdleUnits(state,seat);
      settleSeatEconomy(state,seat);
      if(state.phase==='finished')return;
    }
    const next=nextTeamPhase(state);
    if (!next || (next.wrap && !startNextRound(state))) return;
    state.teamPhase=newTeamPhase(state,next.team,()=>ACTIONS_PER_TURN);
    active=activeTeamSeats(state);
    for (const id of active) refreshSeat(state,id);
  }
  state.turn=active[0];
  state.actionsLeft=state.teamPhase.orders[state.turn];
}
function endTurn(state,seat,skipRemaining=false) {
  if (state.teamPhase) {
    const phase=state.teamPhase;
    phase.readySeats.push(seat);
    phase.pendingEnds={...phase.pendingEnds,[seat]:skipRemaining?'skip':'end'};
    phase.sequence[seat]++;
    advanceTeamIfReady(state);
    return;
  }
  if(skipRemaining)restIdleUnits(state,seat);
  settleSeatEconomy(state,seat);
  if (state.phase==='finished') return;
  let next=(seat+1)%state.players.length;
  while (state.players[next].eliminated && next!==seat) next=(next+1)%state.players.length;
  const count=state.players.length;
  const roundPosition=id=>(id-(state.firstSeat ?? 0)+count)%count;
  if (roundPosition(next)<=roundPosition(seat)) {
    if (!startNextRound(state)) return;
  }
  state.turn=next;state.actionsLeft=ACTIONS_PER_TURN;
  refreshSeat(state,next);
}
// Compute spotter-assisted forecasts on the authority without disclosing rival
// research or a city's private construction queue to the attacking client.
export function campaignView(state, seat, {includeCouncilIncome=true}={}) {
  if(!state || state.intel?.seat===seat) return projectForSeat(state,seat);
  if(state.phase==='playing' && state.cityTerritoryVersion!==1)state=restoreCityTerritory(state,getMap(state));
  state=actingPerspective(repriceBuildingQueues(restoreCityDefenses(restoreCaptureForecasts(state,getMap))),seat);
  const view=projectForSeat(state,seat), forecasts={}, unavailableSites=unavailableSettlerSites(state,seat), portSites={}, workSites={}, districtChoices=[];
  const harborChoices={},visible=new Set(view.intel.visible);
  for(const city of view.cities) if(city.seat===seat) {
    const map=getMap(state);
    const berths=harborSites(state,city,map.byId,map.neighbors,(state.opening==='settlers'||state.enforceSight) ? visible : null);
    harborChoices[city.id]=berths;
    portSites[city.id]=berths[0] || null;
  }
  if(state.phase==='playing' && state.turn===seat) {
    if (state.actionsLeft) {
      for (const tile of visible) if (getActions(state,seat,tile,visible)[0]?.enabled) districtChoices.push(tile);
    }
    for(const unit of view.units) {
      if(unit.seat!==seat || !unit.moves)continue;
      if(unit.charges) {
        const sites={};
        for (const tile of [unit.tile,...findRoutes(view,unit,visible).parents.keys()]) {
          const allowed=unitImprovement(state,unit,tile);
          if (allowed) sites[tile]=allowed;
        }
        workSites[unit.id]=sites;
      }
      if(!UNIT_TYPES[unit.type].range || !active(state,unit))continue;
      for(const target of attackTargets(state,unit,visible)) {
        const forecast=state.intel ? combatPreview(state,unit.id,target) : forecastTarget(state,unit,target);
        if(forecast)(forecasts[unit.id]??={})[target]=forecast;
      }
    }
  }
  if(includeCouncilIncome){
    const {scienceIncome,cultureIncome,grossCapitalIncome}=getStats(state,seat);
    view.intel.councilIncome={science:scienceIncome,culture:cultureIncome};
    view.intel.grossGoldIncome=grossCapitalIncome;
  }
  return {...view,intel:{...view.intel,turnReadiness:true,skipRemaining:true,unitSleep:true,borderCharters:true,forecasts,unavailableSites,portSites,harborSites:harborChoices,workSites,districtChoices}};
}

export function getBatteryTargets(state,seat,cityId) {
  const city=cityOrNull(state,cityId);
  return city?.occupiedBy!=null ? [] : batteryTargets(state,seat,city,hexDistance,UNIT_TYPES);
}

export function combatPreview(state, unitId, target) {
  if(state.intel) return state.players[state.intel.seat]?.pendingCapture ? null : state.intel.forecasts?.[unitId]?.[target] ?? null;
  return calculateCombatPreview(state,unitId,target);
}

function calculateCombatPreview(state,unitId,target) {
  const unit = unitOrNull(state, unitId);
  if (!active(state, unit) || !attackTargets(state, unit).includes(target)) return null;
  return forecastTarget(state,unit,target);
}

// The city loses HP first. Round once from that capped loss, then clamp
// each occupant separately. A field attack against a breached tile never
// applies this second time, even if other units share the center.
function siegeLosses(occupants,cityDamage){
  const loss=Math.round(cityDamage/4);
  return occupants.map(({id,seat,type,hp,maxHp})=>({
    id,seat,type,hpBefore:hp,hpAfter:Math.max(0,hp-loss),maxHp:maxHp ?? UNIT_TYPES[type].maxHp
  }));
}

function forecastTarget(state,unit,target) {
  const town = state.cities.find(city => city.tile === target && !sameTeam(state,city.seat,unit.seat));
  const wild=!town && wildAt(state,target);
  if (wild) return wildForecast(unit,UNIT_TYPES[unit.type],wild,state);

  const occupants=state.units.filter(other=>other.tile===target && !sameTeam(state,other.seat,unit.seat));
  // Only a city already at zero exposes its occupants to direct attacks.
  const protectedCity=town && town.hp>0;
  const garrison=protectedCity && getCityGarrison(state,town);
  const defender = protectedCity ? null :
    (occupants.find(other=>unitLayer(other.type,UNIT_TYPES)==='combat') || occupants[0]);
  const opponent = defender || town;
  const mode=attackMode(UNIT_TYPES[unit.type]);
  const melee=mode==='melee';
  const walls=!defender && town && (defenseProfile(town.buildings) || defenseProfile(state.board[target]?.visibleBuildings));
  const terrain = getMap(state).byId[target].terrain;
  const terrainDefense = terrain === 'hills' || terrain === 'forest' ? 4 : 0;
  const strength = currentAttackStrength(unit,UNIT_TYPES[unit.type],state,{
    defender:defender && UNIT_TYPES[defender.type],againstCity:!defender
  });
  const attackBonus = (knows(state, unit.seat, 'tactics') ? 7 : 0)
    + (UNIT_TYPES[unit.type].range > 1 && knows(state, unit.seat, 'ballistics') ? 5 : 0);
  const role=matchup(unit,defender,defender ? null : town,state,hexDistance,UNIT_TYPES);
  const position=defender?.fortified && fieldPosition(state,defender,UNIT_TYPES[defender.type],terrain);
  if (position) role.notes.push(position.benefit);
  const assault=drillAttack(state,unit), guard=drillDefense(state,defender);
  const rank=unitRank(state,unit,UNIT_TYPES[unit.type]);
  if(rank?.attack)role.notes.push(rankAttackNote(rank));
  if (assault) role.notes.push(attackTrainingNote);
  if (guard) role.notes.push(defenseTrainingNote);
  const support=battleSupport(state,unit.seat,opponent.seat);
  if(support.attack)role.notes.push('War support reduces attack damage by '+support.attack+'%.');
  if(support.counter && melee)role.notes.push('War support reduces retaliation by '+support.counter+'%.');
  const shield=!defender && garrison ? garrison.defense : 0;
  const hit=Math.max(1,strength + role.damage + attackBonus + assault - guard - terrainDefense - (position?.guard || 0) - (walls?.guard || 0) - shield);
  const damage=Math.min(opponent.hp,supportedDamage(hit,support.attack));
  let retaliation = 0;
  if (melee) {
    if (defender) {
      const military = fieldStrength(UNIT_TYPES[defender.type]);
      retaliation = Math.round(military * (0.45 + 0.15 * defender.hp / defender.maxHp));
      retaliation = afterDefense(retaliation,UNIT_TYPES[unit.type]);
      if (military && knows(state, defender.seat, 'tactics')) retaliation += 3;
    } else {
      retaliation = afterDefense(15+(walls?.counter || 0)+(garrison?.retaliation || 0),UNIT_TYPES[unit.type]);
    }
  }
  const counterGuard=drillDefense(state,unit);
  if (counterGuard && retaliation) {
    role.notes.push(counterTrainingNote);
    retaliation=Math.max(0,retaliation-counterGuard);
  }
  retaliation = Math.min(supportedDamage(retaliation,support.counter), unit.hp);
  const attackerHpAfter = unit.hp - retaliation;
  // A victorious ground formation can advance ashore. Launching its transport
  // is a separate movement order, even when the last offshore defender falls.
  const mayAdvance=melee && attackerHpAfter>0 && (Boolean(terrainCost[terrain]) || getMap(state).byId[target].waterway==='river');
  const defenderHpAfterHit=opponent.hp-damage;
  const defeated=Boolean(defender && defenderHpAfterHit===0);
  const cityGarrison=protectedCity ? siegeLosses(occupants,damage) : [];
  const cleared=protectedCity ? cityGarrison.every(hit=>hit.hpAfter===0) : occupants.length===1;
  const advances=mayAdvance && defenderHpAfterHit===0 && cleared;
  const capture=Boolean(town && advances);
  const cityHpAfter=town && (capture ? 1 : defender ? town.hp : defenderHpAfterHit);
  const defenderHpAfter=town && !defender ? cityHpAfter : defenderHpAfterHit;
  return {
    attackMode:mode, ...(state.warSupportRules===1 && {warSupportQuote:support.attack+','+support.counter}), defenderType: defender ? 'unit' : 'city', defenderId: opponent.id, roleNotes:role.notes,
    ...(town && {siegeStage:defender?'garrison':'city',siegeCity:town.id,cityHpAfter,
      ...(garrison && {garrisonType:garrison.unit.type,garrisonHp:garrison.unit.hp,garrisonMaxHp:garrison.unit.maxHp,
        garrisonDefense:garrison.defense,garrisonRetaliation:garrison.retaliation}),
      cityGarrison,siegeOccupants:occupants.map(other=>other.id).sort()}),
    damage, retaliation, capture:Boolean(capture), defeated, advances:Boolean(advances), attackerDefeated:attackerHpAfter===0,
    attackerHpBefore:unit.hp,defenderHpBefore:opponent.hp,attackerHpAfter,defenderHpAfterHit,defenderHpAfter
  };
}
function resolveAttack(state, unit, target) {
  const result = combatPreview(state, unit.id, target);
  if (!result) throw new Error('Choose an enemy unit or city within range.');
  if (result.defenderType==="wild") {
    resolveWildAttack(state,unit,wildAt(state,target),result,record);
    if (result.damage>0 || result.retaliation>0) recordExperience(state,unit,UNIT_TYPES[unit.type],result.defeated,true);
    return;
  }
  const from = unit.tile;
  const isUnit = result.defenderType === 'unit';
  const defender = isUnit ? unitOrNull(state, result.defenderId) : cityOrNull(state, result.defenderId);
  const siegeCity=result.siegeCity && cityOrNull(state,result.siegeCity);
  openHostilities(state,unit.seat,defender.seat);
  if(siegeCity && siegeCity.seat!==defender.seat)openHostilities(state,unit.seat,siegeCity.seat);
  const recordResult = prepareBattle(state,unit,defender,result,{
    ...(result.capture && {outcome:'occupied'}),...(siegeCity && {siegeStage:result.siegeStage,cityName:siegeCity.name,citySeat:siegeCity.seat})});
  const name = isUnit ? UNIT_TYPES[defender.type].name+' in '+getMap(state).byId[target].name : defender.name;
  defender.hp = result.defenderHpAfter;
  for(const hit of result.cityGarrison || [])unitOrNull(state,hit.id).hp=hit.hpAfter;
  if(result.capture){
    occupyCity(state,siegeCity,unit.seat,getMap(state));
  }else if(siegeCity?.hp===0){
    siegeCity.breach=true;
  }
  unit.hp = result.attackerHpAfter;
  unit.moves = 0;
  if (result.damage>0 || result.retaliation>0) {
    if(!isUnit || UNIT_TYPES[defender.type].strength>0)recordExperience(state,unit,UNIT_TYPES[unit.type],result.defeated || result.capture);
    if (isUnit) recordExperience(state,defender,UNIT_TYPES[defender.type],result.attackerDefeated);
  }
  if (result.advances) unit.tile = target;
  if(result.attackerDefeated || result.defeated || result.cityGarrison?.some(hit=>hit.hpAfter===0))
    state.units=state.units.filter(other=>other.hp>0);
  const text = UNIT_TYPES[unit.type].name+(result.capture ? ' occupied '+siegeCity.name : ' attacked '+name)+' for '+result.damage+' damage.';
  record(state, unit.seat, 'attack', text, target, {unit: unit.id, from, ...result});
  recordResult();
  if(!result.capture)settleAfterCombat(state,unit.seat,false);
}
function settleAfterCombat(state,seat,captured) {
  if(state.practice || state.players.some(player=>player.pendingCapture))return;
  if (state.opening==='settlers') {
    for (const [seat,player] of state.players.entries()) {
      if (player.eliminated || state.cities.some(c=>c.seat===seat) || state.units.some(u=>u.seat===seat && u.type==='settler')) continue;
      player.eliminated=true;
      state.units=state.units.filter(u=>u.seat!==seat);
      for (const [id,h] of Object.entries(state.board)) if(h.owner===seat){
        const {cityId,landOrigin,...rest}=h;
        state.board[id]={...rest,owner:null,level:0};
      }
    }
  }
  if(state.deferredVictory){
    const {winners,reason,score}=state.deferredVictory;
    delete state.deferredVictory;
    finish(state,winners,reason,score);
    return;
  }
  const remaining=state.players.map((p,i)=>p.eliminated ? -1 : i).filter(i=>i>=0);
  const lastTeam=remaining.length>0 && remaining.every(seat=>sameTeam(state,seat,remaining[0]));
  if (allowsConquest(state)) {
    if (!state.victoryMode && captured && controlsOriginalCapitals(state,seat)) {
      refreshScores(state);
      finish(state,membersOfTeam(state,seat),'domination');
    } else if (state.opening==='settlers' && lastTeam && state.players.some((_,seat)=>!sameTeam(state,seat,remaining[0]))) {
      refreshScores(state);
      finish(state,membersOfTeam(state,remaining[0]),state.victoryMode ? 'conquest' : 'survival');
    }
  }
}
export function getFreightManifest(state,unit) {
  if(state.campaignVariety!==1 || !unit || unit.type!=='workboat' || state.intel && state.intel.seat!==unit.seat)return null;
  return freightManifest(state,unit,getMap(state),getVision(state,unit.seat),hexDistance);
}
const freightOrders=['loadFreight','landFreight','returnFreight'];
const unitOrders=['move','attack','found','improve','upgrade','survey','recover','haulFish','landCatch','fortify','train','promote','provisionVoyage',...freightOrders];
const fieldOrders=['pillage','recordTransect','fileTransect','visitStation'];
function unitOrder(state,seat,action) {
  const unit=unitOrNull(state,action.unit);
  if (!unit || unit.seat!==seat) throw new Error('Choose one of your units.');
  if (!unit.moves) throw new Error('This unit has spent its movement for the turn.');
  if (action.type!=='move' && isEmbarkedUnit(unit,getMap(state))) throw new Error(DISEMBARK_FIRST);
  const id=unit.tile, label=UNIT_TYPES[unit.type].name;
  if (unit.fortified && action.type!=='fortify') delete unit.fortified;
  if (unit.sleeping) delete unit.sleeping;
  if (action.type==='promote') {
    promoteUnit(state,unit,UNIT_TYPES[unit.type]);
    record(state,seat,'promote','The unit advanced one rank.',id,{unit:unit.id});
  } else if (action.type==='train') {
    chooseDrill(state,unit,UNIT_TYPES[unit.type],action.item);
    record(state,seat,'train',action.item==='assault'?'The unit completed assault training.':'The unit completed guard training.',id,{unit:unit.id,item:action.item});
  } else if (action.type==='fortify') {
    holdGround(state,unit,UNIT_TYPES[unit.type],getMap(state).byId[id].terrain);
    record(state,seat,'fortify','The unit prepared a defensive position.',id,{unit:unit.id});
  } else if (action.type==='move') {
    const route=getRouteDetail(state,unit.id,action.tile);
    if (!route || (action.capture!==undefined && action.capture!==route.capture))
      throw new Error('Choose a reachable tile with an open slot for this unit.');
    const map=getMap(state),wasEmbarked=isEmbarkedUnit(unit,map),{path,cost}=route;
    unit.moves-=cost;
    unit.tile=action.tile;
    const embarked=isEmbarkedUnit(unit,map);
    if(embarked!==wasEmbarked)unit.maxMoves=embarked ? EMBARKED_MOVES : UNIT_TYPES[unit.type].moves;
    if(route.capture){
      const city=cityOrNull(state,route.capture);
      openHostilities(state,seat,city.seat);
      occupyCity(state,city,seat,map);
    }
    record(state,seat,'move',label+' moved to '+map.byId[unit.tile].name+'.',unit.tile,{from:id,unit:unit.id,path});
  } else if (action.type==='survey') {
    if (!canSurvey(state,unit)) throw new Error('This unit cannot start a resource survey.');
    unit.moves--;
    state.players[seat].surveyEnabled=true;
    record(state,seat,'survey','Resource survey completed.',id,{unit:unit.id});
  } else if (action.type==='provisionVoyage') {
    if (state.fieldCommandRevision===1 && action.chartSortie===true) {
      const view=projectForSeat(state,seat);
      const route=chartSortie(view,unit,getMap(view),UNIT_TYPES,hexDistance);
      if(route)unit.voyagePlan=route;
    }
    buyVoyageStores(state,unit,UNIT_TYPES[unit.type]);
    record(state,seat,action.type,'Voyage supplies stowed for the next sailing turn.',id,{unit:unit.id});
  } else if (freightOrders.includes(action.type)) {
    const manifest=getFreightManifest(state,unit);
    carryFreight(state,unit,action,manifest);
    const message={loadFreight:'Loaded 4 food for coastal freight.',landFreight:'Coastal freight delivered.',returnFreight:'Cargo returned to its departure city.'};
    record(state,seat,action.type,message[action.type],id,{unit:unit.id,food:manifest.food,gold:manifest.delivery?.gold || 0});
  } else if (action.type==='haulFish' || action.type==='landCatch') {
    runFishingTask(state,unit,action,getMap(state).byId);
    record(state,seat,action.type,action.type==='haulFish'?'Fishing crew loaded a catch.':'The harbor received 3 food and 1 stored fish.',id,{unit:unit.id});
  } else if (action.type==='recover') {
    if (!recoveryAt(state,unit,UNIT_TYPES[unit.type],hexDistance).canRest)
      throw new Error('Choose a wounded unit with movement on a valid recovery site.');
    unit.resting=true;
    unit.moves=0;
    record(state,seat,'recover','The unit is resting until its next turn.',id,{unit:unit.id});
  } else if (action.type==='upgrade') {
    const upgrade=action.item===undefined ? fieldUpgrade(state,unit) :
      getUpgradePlans(state,unit.id,unit.seat).find(plan=>plan.to===action.item);
    if (!upgrade?.enabled) throw new Error(upgrade?.reason || 'No field upgrade is available.');
    const def=UNIT_TYPES[upgrade.to];
    const {hp,maxHp,moves,maxMoves}=upgrade.outcome;
    unit.serviceHistory=[...new Set([...(unit.serviceHistory || []),unit.type])];
    Object.assign(unit,{type:upgrade.to,hp,maxHp,moves,maxMoves});
    state.players[seat].capital-=upgrade.cost;
    record(state,seat,'upgrade',label+' upgraded to '+def.name+'.',id,{unit:unit.id,item:upgrade.to});
  } else if (action.type==='attack') {
    resolveAttack(state,unit,action.tile);
  } else if (action.type==='found') {
    if (unit.type!=='settler' || !canSettle(state,seat,id,unit)) throw new Error('Found a city on neutral land at least four hexes from every other city.');
    const first=!foundedCapital(state,seat);
    const city=establish(state,seat,id,first);
    state.players[seat].surveyEnabled=true;
    state.units=state.units.filter(u=>u.id!==unit.id);
    record(state,seat,'found',FACTIONS[state.players[seat].faction].name+' founded a city at '+city.name+'.',id,{city:city.id,unit:unit.id});
    if (first && !state.victoryMode && state.teams && allowsConquest(state) && controlsOriginalCapitals(state,seat)) {
      refreshScores(state);
      finish(state,membersOfTeam(state,seat),'domination');
    }
  } else {
    const item=unitImprovement(state,unit,id);
    if (!item || item!==action.item) throw new Error(unit.type==='workboat'
      ? 'Build a fishery within two connected sea steps or three charted inland water steps of your harbor.'
      : 'Build a suitable improvement on one of your unimproved districts.');
    const port=item==='fishery' ? fisheryPort(state,seat,id,getMap(state).byId,getMap(state).neighbors,
      usesNavalRules(state) ? getVision(state,seat).explored : null) : null;
    state.board[id]={...state.board[id],improvement:item,...(port ? {owner:seat,cityId:port.id,portCity:port.id,landOrigin:state.board[id].owner==null?'fishery':state.board[id].landOrigin || 'legacy'} : {})};
    unit.moves=0;unit.charges--;
    if (!unit.charges) state.units=state.units.filter(u=>u.id!==unit.id);
    record(state,seat,'improve',label+' built a '+IMPROVEMENTS[item].name.toLowerCase()+' in '+getMap(state).byId[id].name+'.',id,{unit:unit.id,item});
  }
}
// Operations debit whole prices from fractional harvest balances.
function observeOrder(next,previous){
  for(const player of next.players){
    for(const key of ['capital','influence','science','culture']){
      if(Number.isFinite(player[key]) && !Number.isInteger(player[key]))player[key]=roundHarvest(player[key]);
    }
  }
  return rememberVision(next,previous);
}
export function applyAction(source,seat,action) {
  const current=migrateGame(source);
  if(current.players[seat]?.pendingCapture && action?.type!=='resolveCapture')
    throw new Error('Decide whether to keep or raze the occupied city first.');
  if (action?.type === 'skipUnit') {
    const unit = unitOrNull(current, action.unit);
    if (unit && unit.seat === seat && unit.skippedRound === current.round && seatMayOrder(current, seat))
      return current;
  }
  if (action?.type==='sleepUnit' || action?.type==='wakeUnit') {
    const unit=unitOrNull(current,action.unit);
    if (!canSetUnitSleep(current,seat,action.unit)) throw new Error('Choose a unit you control on your turn.');
    if (Boolean(unit.sleeping)===(action.type==='sleepUnit')) return current;
  }
  if(action?.type==='resumeTurn') {
    if(!teamResumeKey(current,seat))throw new Error('This team turn can no longer be resumed.');
    const next=cloneGame(current), phase=current.teamPhase;
    const pendingEnds={...phase.pendingEnds};
    delete pendingEnds[seat];
    next.teamPhase={...phase,pendingEnds,readySeats:phase.readySeats.filter(id=>id!==seat),sequence:[...phase.sequence]};
    next.teamPhase.sequence[seat]++;
    advanceTeamIfReady(next);
    return observeOrder(next,current);
  }
  if (!current.teamPhase) return observeOrder(resolveOrder(current,seat,action),current);
  if (!seatMayOrder(current,seat)) throw new Error('Wait for your turn.');
  const phase=current.teamPhase;
  const actor=actingPerspective(current,seat);
  const next=resolveOrder({...actor,teamPhase:{...phase,orders:[...phase.orders],
    sequence:[...phase.sequence],readySeats:[...phase.readySeats]}},seat,action);
  if (action.type!=='end' && next.phase==='playing') {
    next.teamPhase.orders[seat]=next.actionsLeft;
    next.teamPhase.sequence[seat]++;
    advanceTeamIfReady(next);
  }
  return observeOrder(next,current);
}
function resolveOrder(source,seat,action) {
  const state=migrateGame(source);
  if (state.phase!=='playing') throw new Error('The campaign has ended.');
  if (!Number.isInteger(seat) || seat!==state.turn) throw new Error('Wait for your turn.');
  if (!action || typeof action!=='object') throw new Error('Choose an action.');
  const next=cloneGame(state);
  if(action.type==='resolveCapture'){
    resolveCityCapture(next,seat,action,getMap(next),record);
    settleAfterCombat(next,seat,true);
    refreshScores(next);
    return repriceBuildingQueues(next);
  }
  if(action.city && next.cities.some(city=>city.id===action.city && city.occupiedBy!=null && city.seat===seat))
    throw new Error('This city is under occupation.');
  if (action.type==='end') {
    if (action.requireReady === true && getPendingTurnTasks(state, seat).length)
      throw new Error('Review your remaining turn decisions.');
    endTurn(next,seat,action.skipRemaining===true);
    return next;
  }
  if (action.type==='retireUnit') {
    const unit=unitOrNull(next,action.unit);
    if (!unit || unit.seat!==seat || unit.type!==action.expectedType || !unitUpkeep(unit.type))
      throw new Error('Choose a maintained unit you control.');
    next.units=next.units.filter(u=>u.id!==unit.id);
    record(next,seat,'retireUnit','Unit retired from service.',unit.tile,{unit:unit.id,item:unit.type});
    return next;
  }
  if (action.type==='skipUnit') {
    if (!canSkipUnit(state, seat, action.unit)) throw new Error('Choose a ready unit you control.');
    unitOrNull(next, action.unit).skippedRound = next.round;
    return next;
  }
  if (action.type==='sleepUnit' || action.type==='wakeUnit') {
    const unit=unitOrNull(next,action.unit);
    if (action.type==='sleepUnit') {
      unit.sleeping=true;
      delete unit.skippedRound;
    } else delete unit.sleeping;
    return next;
  }
  // A deliberate order wakes its actor. Validation still runs on this copy,
  // so a rejected order leaves the original stance intact.
  if (fieldOrders.includes(action.type)) {
    const unit=unitOrNull(next,action.unit);
    if (unit?.seat===seat && isEmbarkedUnit(unit,getMap(next))) throw new Error(DISEMBARK_FIRST);
    if (unit?.seat===seat && unit.sleeping) delete unit.sleeping;
  }
  if(action.type==='pillage'){
    commitPillage(next,seat,action,getPillageOffer(next,action.unit),record);
  } else if(action.type==='repairSite' || action.type==='buyRepair'){
    orderRepair(next,seat,action,cityOrNull(next,action.city),getRepairOptions(next,action.city),pauseCityProject,record);
  } else if (action.type==='recordTransect' || action.type==='fileTransect') {
    const entry=runAtlasOrder(next,seat,action,getMap(next),hexDistance);
    record(next,seat,action.type,entry.text,entry.tile,{unit:action.unit});
  } else if (action.type==='visitStation') {
    const visit=visitFieldStation(next,seat,action);
    record(next,seat,'visitStation',visit.text,visit.tile,{unit:action.unit});
  } else if (action.type==='cityBattery') {
    fireBattery(next,seat,action,getBatteryTargets(next,seat,action.city),record,UNIT_TYPES);
  } else if (action.type==='charterBorder') {
    const offer = getBorderCharter(next, seat, action.city);
    if (!offer.enabled) throw new Error(offer.reason);
    if (action.tile !== offer.tile) throw new Error('The next district changed. Review the border charter again.');
    const city = cityOrNull(next, action.city);
    checkInfluenceQuote(action.expectedInfluence,offer.cost);
    next.players[seat].influence -= offer.cost;
    next.board[offer.tile] = {...next.board[offer.tile],owner:seat,cityId:city.id,landOrigin:'charter'};
    city.borderPurchases=paidBorderPurchases(next,city)+1;
    city.borderCharterRound = next.round;
    city.borderProgress = 0;
    city.borderClaims = (city.borderClaims || 0) + 1;
    record(next, seat, 'charterBorder', 'The city spent '+offer.cost+' influence to incorporate its next district.', offer.tile, {city:city.id,influence:offer.cost});
  } else if (action.type==='rallySupport' || action.type==='mobilizeWar') {
    const contacts=observeContacts(next,seat,getVisibleTiles(next,seat));
    fundWar(next,seat,action,contacts[action.target]);
    record(next,seat,action.type,action.type==='mobilizeWar'?'War mobilization approved.':'War support increased.',null,{target:action.target});
  } else if (action.type==='delegation') {
    const cost=sendDelegation(next,seat,action.target,getVisibleTiles(next,seat),action.expectedInfluence);
    record(next,seat,'delegation','Diplomatic delegation dispatched.',null,{target:action.target,influence:cost});
  } else if (action.type==='scheduleFoodLine') {
    scheduleFoodLine(next,seat,action,getLandRoutes(next,seat,action.origin));
  } else if (action.type==='cancelFoodLine') {
    cancelFoodLine(next,seat);
  } else if (action.type==='gradeRoad') {
    gradeRoad(next,seat,action,getLandRoutes(next,seat,action.origin));
  } else if (action.type==='establishDepot') {
    establishDepot(next,seat,action.origin);
  } else if (action.type==='divertWagon') {
    divertWagon(next,seat,action,getTradeDiversions(next,seat,action.wagon));
  } else if (action.type==='recallWagon') {
    recallWagon(next,seat,action.wagon);
  } else if (action.type==='dispatchCaravan') {
    dispatchCaravan(next,seat,action,getLandRoutes(next,seat,action.origin));
  } else if (action.type==='shipment') {
    const destination=cityOrNull(next,action.city);
    if(action.market==='city' && destination?.seat===seat && !isProduce(action.resource) && productionNeedsRepair(destination))
      throw new Error('Repair the required building before supplying this project.');
    shipGoods(next,seat,action);
    record(next,seat,'shipment','Resource shipment dispatched.');
  } else if (action.type==='research' || action.type==='civic') {
    selectProject(next, seat, action.item, action.type==='research' ? SCIENCE : CULTURE);
  } else if (action.type==='policy') {
    const name=ratifyPolicy(next,seat,action.item);
    record(next,seat,'policy','Ruling policy · '+name,null,{item:action.item});
  } else if (action.type==='cityFestival') {
    const city=cityOrNull(next,action.city);
    openFestival(next,seat,city,action.item);
    record(next,seat,'cityFestival','City festival opened.',city.tile,{city:city.id,item:action.item});
  } else if (action.type==='cityCharter') {
    const city=cityOrNull(next,action.city);
    grantCharter(next,seat,city,action.item);
    record(next,seat,'cityCharter','Municipal charter granted.',city.tile,{city:city.id,item:action.item});
  } else if (action.type==='focus') {
    const city=cityOrNull(next,action.city);
    if(!city || city.seat!==seat) throw new Error('Choose one of your cities.');
    if(!Object.hasOwn(CITY_FOCUS,action.item)) throw new Error('Choose a valid citizen focus.');
    city.focus=action.item;
    city.focusRound=state.round;
  } else if (['produce','switchProduction','buyProduction'].includes(action.type)) {
    const city=cityOrNull(next,action.city);
    if (!city || city.seat!==seat) throw new Error('Choose one of your cities.');
    const buying=action.type==='buyProduction';
    const finishing=buying && city.queue?.item===action.item;
    const replacing=action.type==='switchProduction' || (buying && city.queue && !finishing);
    if (buying || replacing || action.expected!=null) verifyProduction(city,action.expected);
    if (replacing && !city.queue) throw new Error('This city has no project to switch.');
    const def=Object.hasOwn(PRODUCTS,action.item) ? PRODUCTS[action.item] : null;
    if (def && productionUnlocked(next,seat,def)) {
      const missing=missingProductionBuilding(city,def);
      if (missing) throw new Error(buildingOrderReasons[missing] || 'Complete the required building in this city first.');
    }
    const option=getProductionOptions(next,city.id,{replace:replacing}).find(o=>o.item===action.item);
    if (option && ((action.required!=null && action.required!==option.required) || (action.grant!=null && action.grant!==option.grant)))
      throw new Error('Construction costs changed. Review the new quote.');
    if (buying) {
      if (!option?.buyEnabled) throw new Error(option?.buyReason || 'Choose a purchasable project.');
      if (finishing && action.site!=null && action.site!==city.queue.site) throw new Error('This project already has a construction tile.');
      if (action.deploymentTile!=null && action.deploymentTile!==option.deployment?.buyTile)
        throw new Error('The deployment tile changed. Review the new location.');
      if (action.gold!==option.gold) throw new Error('The purchase price changed. Review the new quote.');
    } else if (!option?.enabled) throw new Error(option?.reason || 'Choose an available production project.');
    if (replacing) pauseCityProject(next,city);
    if (!finishing) queueCityProject(next,city,option,action.site);
    if (buying) {
      next.players[seat].capital-=option.gold;
      city.queue.progress=city.queue.required;
      completeCityProject(next,city,true);
      if (city.queue) throw new Error('No deployment tile is available. Move a unit before buying.');
      record(next,seat,'purchase','Project purchased.',city.tile,{city:city.id,item:option.item,gold:option.gold});
    } else {
      advanceProduction(city);
      record(next,seat,'produce',city.name+' started production of '+option.label+'.',CIVIL_WONDERS[option.item] ? city.queue.site : city.tile,{city:city.id,item:option.item});
    }
  } else if (unitOrders.includes(action.type)) {
    unitOrder(next,seat,action);
  } else {
    if (typeof action.tile!=='string') throw new Error('Choose a district.');
    const [order]=getActions(next,seat,action.tile);
    if (!order || action.type!==order.type) throw new Error('That order is unavailable in this district.');
    if (!order.enabled) throw new Error(order.reason);
    if(action.city!==undefined && action.city!==order.city)throw new Error('The sponsoring city changed. Review this land claim.');
    const tile=getMap(state).byId[action.tile],prior=next.board[tile.id],player=next.players[seat];
    checkInfluenceQuote(action.expectedInfluence,order.cost.influence);
    player.capital-=order.cost.capital;player.influence-=order.cost.influence;
    const origin=cityOrNull(next,order.city);
    origin.borderPurchases=paidBorderPurchases(next,origin)+1;
    next.board[tile.id]={...prior,owner:seat,cityId:origin.id,landOrigin:'claim'};
    next.actionsLeft-=BORDER_ORDER_COST;
    record(next,seat,'claim',FACTIONS[state.players[seat].faction].name+' claimed '+tile.name+'.',tile.id,{city:order.city,influence:order.cost.influence});
  }
  refreshScores(next);
  return action.type==='found' ? repriceBuildingQueues(next) : next;
}
function pursuingScienceVictory(state,seat) {
  return state.campaignVariety===1 && state.victoryMode==='science' && !knows(state,seat,FINAL_SCIENCE_TECH);
}

// Keep the last buildable plot for a known scenic work when another site is available.
function botBuildingSites(state,city,item,options) {
  const sites=getProjectSites(state,city.id,item);
  if (sites.length<2) return sites;
  const reserved=new Set();
  for (const option of options) {
    if (!option.scenicWonder || !option.enabled || option.item===item) continue;
    const candidates=getProjectSites(state,city.id,option.item);
    if (candidates.length===1) reserved.add(candidates[0].id);
  }
  const alternatives=sites.filter(site=>!reserved.has(site.id));
  return alternatives.length ? alternatives : sites;
}

// A colony needs a safe, charted route and land that can support its first residents.
function settlementRoute(state,seat,origin,commissioning=false,settler) {
  const capacity=getCityCapacity(state,seat);
  if(!capacity?.remaining)return null;
  const map=getMap(state), charted=new Set(state.intel.explored);
  const pioneer=settler || {type:'settler',seat};
  const blocked=blockedUnitTiles(state,pioneer,UNIT_TYPES);
  const range=canEmbarkUnit(state,pioneer) ? 12 : 6;
  const threats=state.units.filter(unit=>!sameTeam(state,seat,unit.seat) && UNIT_TYPES[unit.type].strength)
    .map(unit=>({tile:unit.tile,range:Math.max(2,UNIT_TYPES[unit.type].range)}));
  for(const camp of [...(state.barbarians?.camps || []),...(state.barbarians?.parties || [])]) {
    threats.push({tile:camp.tile,range:camp.type==='raider'?2:1});
  }
  const exposed=tile=>threats.some(enemy=>hexDistance(enemy.tile,tile)<=enemy.range);
  if(commissioning && exposed(origin))return null;
  const from=new Map([[origin,null]]),depth=new Map([[origin,0]]),queue=[origin];
  let best=null,rating=-Infinity;
  for (let i=0;i<queue.length;i++) {
    const tile=queue[i],steps=depth.get(tile);
    const neighbors=map.neighbors(tile);
    if((tile!==origin || !exposed(tile)) && canSettle(state,seat,tile,settler)){
      const plots=neighbors.filter(id=>charted.has(id) && terrainCost[map.byId[id].terrain] &&
        state.board[id].owner===null && !state.board[id].naturalWonder);
      const fields=plots.filter(id=>['coast','plains','forest'].includes(map.byId[id].terrain)).length;
      const industry=plots.filter(id=>['urban','forest','hills'].includes(map.byId[id].terrain)).length;
      if(plots.length>=3 && fields && industry){
        const score=Math.min(fields,2)+Math.min(industry,2)+
          2*Number(plots.some(id=>state.board[id].resource))-2*steps;
        if(score>rating){best=tile;rating=score;}
      }
    }
    if(steps===range || (best && 6-2*(steps+1)<=rating))continue;
    const bridges=map.bridgesByTile?.[tile] || [];
    for(const next of [...neighbors,...bridges.map(link=>link.to)]){
      if(from.has(next) || !charted.has(next) || blocked.has(next) || !movementCost(state,pioneer,next,map))continue;
      const owner=state.board[next].owner;
      if((owner!=null && owner!==seat) || exposed(next))continue;
      from.set(next,tile);depth.set(next,steps+1);queue.push(next);
    }
  }
  if(!best)return null;
  const path=[best];
  while(from.get(path[0])!=null)path.unshift(from.get(path[0]));
  return path;
}

function botProject(state,city,difficulty) {
  const units=state.units.filter(u=>u.seat===city.seat);
  const cities=state.cities.filter(c=>c.seat===city.seat);
  const count=type=>units.filter(u=>u.type===type).length+cities.filter(c=>c.queue?.item===type).length;
  const choices=[];
  const survey=Array.isArray(state.intel.visibleBerths), region=getMap(state);
  const vacant=!buildingWorks(city,'harbor') && survey ? harborSites(state,city,region.byId,region.neighbors,new Set(state.intel.visible)) : [];
  const surveyedPorts=vacant.map(id=>({id,basin:fleetBasin(state,city,id,region)}))
    .filter(p=>p.basin.available.length).sort((a,b)=>b.basin.score-a.basin.score);
  let preferredBerth=surveyedPorts[0]?.id;
  // A locked launch project must leave the production list open for university proposals.
  const rivals=state.units.filter(unit=>!sameTeam(state,city.seat,unit.seat));
  const hostileCities=state.cities.filter(other=>!sameTeam(state,city.seat,other.seat));
  // A bombardment needs one healthy ground formation to occupy the city.
  if (survey && difficulty!=='easy' && allowsConquest(state) &&
      !units.some(readyToOccupy) && !cities.some(own=>UNIT_TYPES[own.queue?.item]?.captures)) {
    const [target]=citiesUnderNavalFire(state,city.seat);
    if (target) {
      const distance=own=>hexDistance(own.tile,target.tile);
      const nearest=cities.reduce((best,own)=>distance(own)<distance(best)?own:best);
      if (city.id===nearest.id) choices.push('armor','cavalry','riflemen','melee');
    }
  }
  const eraWall=wallForEra(getEra(state,city.seat).id);
  if (strongestWall(city.buildings) && rivals.some(u=>UNIT_TYPES[u.type]?.strength && hexDistance(city.tile,u.tile)<=3)) choices.push(eraWall);
  const forecast=getPopulationReport(state,city.id);
  if (state.campaignVariety===1 && city.population>=SETTLER_MIN_POPULATION && forecast.starvationTurns===null && !count('settler') &&
      cities.length < AI_STARTING_CITIES[difficulty]+1+Math.floor((state.round-1)/16) &&
      !cities.some(town=>town.originalSeat==null && town.population<2 && !town.buildings.length) &&
      city.hp===city.maxHp && !rivals.some(u=>UNIT_TYPES[u.type].strength && hexDistance(city.tile,u.tile)<=4) &&
      settlementRoute(state,city.seat,city.tile,true)) choices.push('settler');
  if(difficulty==='easy') {
    const danger=rivals.some(unit=>UNIT_TYPES[unit.type].strength && hexDistance(unit.tile,city.tile)<=2);
    if(danger && !count('melee'))choices.push('melee');
    choices.push('granary','monument');
    if(!count('melee'))choices.push('melee');
    choices.push('workshop');
  }
  if(difficulty==='hard') {
    const near=rivals.some(u=>UNIT_TYPES[u.type].strength && hexDistance(u.tile,city.tile)<=4) ||
      state.barbarians?.parties.some(p=>p.type==='raider' && hexDistance(p.tile,city.tile)<=3);
    if(near && !count('melee'))choices.push('melee');
    if(near && !count('ranged'))choices.push('ranged');
    if(state.campaignVariety!==1 && city.population>=SETTLER_MIN_POPULATION && cities.length<2 && !count('settler') && (count('melee') || count('ranged'))) {
      const map=getMap(state),charted=new Set(state.intel.explored);
      const site=state.intel.visible.some(id=>hexDistance(city.tile,id)<=5 && canSettle(state,city.seat,id) &&
        !rivals.some(unit=>UNIT_TYPES[unit.type].strength && hexDistance(unit.tile,id)<=2) &&
        map.neighbors(id).filter(near=>charted.has(near) && terrainCost[map.byId[near].terrain] &&
          state.board[near].owner===null && !state.board[near].naturalWonder).length>=3);
      if(site)choices.push('settler');
    }
    if(!count('melee'))choices.push('melee');
    if(!city.buildings.includes('workshop'))choices.push('workshop');
  }
  if (state.opening==='settlers' && count('scout')===0 && state.round<8) choices.push('scout');
  if (preferredBerth && !rivals.some(u=>UNIT_TYPES[u.type].strength>0 && hexDistance(u.tile,city.tile)<=2)) choices.push('harbor');
  if (forecast.housingLimited && !city.buildings.includes('granary')) choices.push('granary');
  if (forecast.housingLimited && !city.buildings.includes('neighborhood')) choices.push('neighborhood');
  const defensible=units.some(u=>UNIT_TYPES[u.type]?.strength>0 && UNIT_TYPES[u.type]?.domain!=='sea')
    && !rivals.some(u=>UNIT_TYPES[u.type]?.strength>0 && hexDistance(u.tile,city.tile)<=2);
  const available=getProductionOptions(state,city.id);
  if (!choices.length && defensible && state.players[city.seat].capital>=12 && (state.round>=5 || cities.length>1)) {
    const preferences=[
      ['ucla','berkeley','stanford','caltech'],['stanford','caltech','ucla','berkeley'],
      ['berkeley','ucla','caltech','stanford'],['caltech','stanford','berkeley','ucla']
    ][state.players[city.seat].faction%4];
    const university=preferences.find(item=>available.some(o=>o.item===item && o.enabled));
    if(university && !cities.some(c=>WONDERS[c.queue?.item])) {
      const site=botBuildingSites(state,city,university,available)[0];
      if(site) return {type:'produce',city:city.id,item:university,site:site.id};
    }
  }
  if(!buildingWorks(city,'harbor') && !survey) {
    const map=getMap(state);
    const berth=findPortSite(state,city,map.byId,map.neighbors,new Set(state.intel.visible),false,
      id=>observedCoast(state,city.seat,id));
    if(berth){preferredBerth=berth;choices.push('harbor');}
  }
  if (buildingWorks(city,'harbor')) {
    const worked=Object.values(state.board).filter(tile=>tile.portCity===city.id).length;
    const basin=survey ? fleetBasin(state,city,city.portTile,region) : null;
    const countFleet=basin?.count || count;
    if (worked<2 && !countFleet('workboat') && (!basin || basin.available.some(id=>basin.tiles.get(id)<=2))) choices.push('workboat');
    const haveYard=buildingWorks(city,'shipyard');
    const hullLimit=basin && haveYard && basin.tiles.size>=8 && state.round>=14 ? 2 : 1;
    if (!countFleet('cutter') && (!basin || (!basin.armed && basin.tiles.size>=4))) choices.push('cutter');
    if (haveYard && (!basin || (basin.tiles.size>=8 && basin.armed<hullLimit))) {
      if (!count('destroyer') && (state.round>=14 || rivals.some(u=>UNIT_TYPES[u.type].domain==='sea'))) choices.push('destroyer');
      if (!count('ironclad') && hostileCities.length) choices.push('ironclad');
      if (!count('corvette') && rivals.some(u=>UNIT_TYPES[u.type].domain==='sea' && UNIT_TYPES[u.type].strength)) choices.push('corvette');
      if (!count('frigate')) choices.push('frigate');
    } else if (knows(state,city.seat,'steam') && (!basin || basin.tiles.size>=8)) choices.push('shipyard');
  }
  if (defensible) {
    if (buildingWorks(city,'mountWilsonObservatory')) choices.push('laboratory','academy');
    if (buildingWorks(city,'laboratory')) choices.push('mountWilsonObservatory');
    choices.push(...Object.keys(CIVIL_WONDERS),...Object.keys(SCENIC_WORKS));
    if (forecast.surplus<=1 && !forecast.housingLimited) choices.push('grainMill');
    const shop=available.find(option=>option.item==='shop');
    if (shop && state.players[city.seat].capital<shop.gold) choices.push('exchange','shop');
    if (pursuingScienceVictory(state,city.seat)) {
      choices.push('laboratory','academy');
      if (knows(state,city.seat,'metallurgy') && !city.buildings.includes('foundry')) {
        choices.push(city.buildings.includes('workshop') ? 'foundry' : 'workshop');
      }
    }
    if (state.players[city.seat].civic) choices.push('printingHouse','theatreSquare');
  }
  if (count('builder')===0) choices.push('builder');
  if (units.some(u=>UNIT_TYPES[u.type].strength>0) && (rivals.length || city.population>=3)) choices.push('barracks');
  const charted=new Set(state.intel.explored),map=getMap(state);
  const nearby=map.neighbors(city.tile).filter(id=>charted.has(id)).map(id=>map.byId[id].terrain);
  choices.push(...formationChoices(state,city,units,count,nearby));
  for (const type of ['armor','artillery','cannon','riflemen','cavalry']) {
    if (knows(state,city.seat,UNIT_TYPES[type].tech) && !count(type)) choices.push(type);
  }
  if (count('ranged')<Math.max(1,cities.length-1)) choices.push('ranged');
  if (count('melee')<2) choices.push('melee');
  if (state.campaignVariety!==1 && cities.length<3 && count('settler')===0) choices.push('settler');
  if (buildingWorks(city,'harbor') && !survey) choices.push('shipyard');
  choices.push(eraWall,'workshop','monument','granary','foundry','academy','shop','grainMill','theatreSquare','printingHouse','exchange','laboratory');
  if (count('melee')<4) choices.push('melee');
  const canCommissionSettler=!choices.includes('settler') || getCityCapacity(state,city.seat)?.remaining>0;
  const netIncome=getStats(state,city.seat).capitalIncome;
  const committed=cities.reduce((sum,c)=>sum+unitUpkeep(c.queue?.item),0);
  const reserve=state.players[city.seat].capital;
  const enabled=new Set(available.filter(o=>
    o.enabled && (!o.upkeep || o.upkeep+committed<=netIncome+Math.floor(reserve/6))).map(o=>o.item));
  const option=choices.find(key=>enabled.has(key) && (key!=='settler' || canCommissionSettler));
  if (!option) return null;
  const order={type:'produce',city:city.id,item:option};
  if (Object.hasOwn(BUILDINGS,option)) {
    const sites=botBuildingSites(state,city,option,available);
    // Keep at least one vacant campus parcel while placing civic works in town.
    const chosen=option==='harbor' ? sites.find(s=>s.id===preferredBerth) : sites.length>=3 ? sites[1] : sites[0];
    if (chosen) order.site=chosen.id;
  }
  return order;
}
// March toward terrain the faction has yet to chart. Only revealed terrain
// contributes movement costs; the shape of the hex grid is public geography.
function exploreFrontier(state,unit,moves) {
  const explored=new Set(state.intel.explored);
  const newlyVisible=id=>sightFrom(state,id).reduce((total,tile)=>total+Number(!explored.has(tile)),0);
  let best=unit.tile, gain=newlyVisible(best);
  for (const tile of moves) {
    const count=newlyVisible(tile);
    if (count>gain) {best=tile;gain=count;}
  }
  if (best!==unit.tile) return {type:'move',unit:unit.id,tile:best};
  // A unit behind its own lines can still walk to a reachable chart edge.
  const frontier=[...explored].filter(id=>movementCost(state,unit,id) && getMap(state).neighbors(id).some(tile=>!explored.has(tile)));
  if(!frontier.length) return null;
  const distance=id=>Math.min(...frontier.map(tile=>hexDistance(id,tile)));
  const closer=moves.reduce((best,tile)=>distance(tile)<distance(best)?tile:best,unit.tile);
  return closer===unit.tile ? null : {type:'move',unit:unit.id,tile:closer};
}
// Building a harbor and improving fishing water both require an unreserved
// berth. Only look at the surveyed shoreline and plausible host sites, never
// at a rival city's private berth or construction queue.
function observedCoast(state,seat,id) {
  if (Array.isArray(state.intel.visibleBerths)) return state.intel.visible.includes(id) && !state.intel.visibleBerths.includes(id);
  const map=getMap(state),seen=new Set([id]),charted=new Set(state.intel.explored),visible=new Set(state.intel.visible);
  const towns=state.cities.filter(city=>city.seat===seat);
  let ring=[id];
  for(let distance=1;distance<=3;distance++){
    const next=[];
    for(const here of ring)for(const tile of map.neighbors(here)){
      if(seen.has(tile))continue;
      seen.add(tile);
      if(!charted.has(tile))return false;
      if(['ocean','mountains'].includes(map.byId[tile].terrain))continue;
      if(!visible.has(tile) && !towns.some(city=>hexDistance(city.tile,tile)<3))return false;
      if(state.cities.some(city=>city.seat!==seat && city.tile===tile))return false;
      next.push(tile);
    }
    ring=next;
  }
  return true;
}

function surveyedFishery(state,unit,id) {
  return observedCoast(state,unit.seat,id) && unitImprovement(state,unit,id);
}

function readyToOccupy(unit) {
  // Even a walled city's strongest return strike deals 24 damage.
  return UNIT_TYPES[unit.type].captures && unit.hp>24;
}

function citiesUnderNavalFire(state,seat) {
  const ships=state.units.filter(unit=>unit.seat===seat && UNIT_TYPES[unit.type].domain==='sea' && UNIT_TYPES[unit.type].strength>0);
  return state.cities.filter(city=>!sameTeam(state,seat,city.seat) &&
    ships.some(ship=>hexDistance(ship.tile,city.tile)<=UNIT_TYPES[ship.type].range))
    .sort((a,b)=>Number(b.originalSeat!=null)-Number(a.originalSeat!=null));
}

// Trace a short overland approach backward from the observed city. A river
// detour can take infantry farther away by hex distance while saving turns.
function shoreApproach(state,unit,target,moves,charted,occupied,landfall) {
  const map=getMap(state);
  const queue=landfall ? map.neighbors(target).filter(id=>charted.has(id) && terrainCost[map.byId[id].terrain] &&
    (id===unit.tile || !occupied.has(id))) : [target];
  const costs=new Map(queue.map(id=>[id,0]));
  for (let i=0;i<queue.length;i++) {
    const here=queue[i],bridges=map.bridgesByTile?.[here] || [];
    const incoming=[...map.neighbors(here),...bridges.map(bridge=>bridge.to)];
    for (const from of incoming) {
      if (!charted.has(from) || !movementCost(state,unit,from) || (occupied.has(from) && from!==unit.tile)) continue;
      const step=routeStepCost(state,unit,from,here,map,unit.maxMoves),cost=costs.get(here)+step;
      if (!step || cost>18 || cost>=(costs.get(from)??Infinity)) continue;
      costs.set(from,cost);
      queue.push(from);
    }
  }
  const distance=id=>costs.get(id)??Infinity;
  const next=moves.reduce((best,id)=>distance(id)<distance(best)?id:best,unit.tile);
  if (next!==unit.tile && costs.has(unit.tile)) return {tile:next,cost:costs.get(unit.tile)};
}

function shoreAssault(state,plans) {
  const seat=state.turn;
  const troops=plans.filter(([unit])=>readyToOccupy(unit));
  if (!troops.length) return {};
  const map=getMap(state),charted=new Set(state.intel.explored);
  const targets=citiesUnderNavalFire(state,seat);
  const supported=new Set(targets.map(city=>city.id));
  if(troops.some(([unit])=>canEmbarkUnit(state,unit))){
    for(const city of state.cities){
      if(!sameTeam(state,seat,city.seat) && !supported.has(city.id) &&
        map.neighbors(city.tile).some(id=>charted.has(id) && isEmbarkationWater(map.byId[id])))targets.push(city);
    }
  }
  if (!targets.length) return {};
  const obstacles=[...state.cities,...(state.barbarians?.camps||[]),...(state.barbarians?.parties||[])];
  let advance,bestCost=Infinity;
  for (const city of targets) {
    for (const [unit,options] of troops) {
      if (options.attacks.includes(city.tile)) {
        if (forecastTarget(state,unit,city.tile).capture) return {attack:{type:'attack',unit:unit.id,tile:city.tile}};
        const battery=plans.find(([ship,orders])=>UNIT_TYPES[ship.type].domain==='sea' && orders.attacks.includes(city.tile));
        if (battery) return {attack:{type:'attack',unit:battery[0].id,tile:city.tile}};
        continue;
      }
      if (!options.moves.length || hexDistance(unit.tile,city.tile)>12) continue;
      const garrison=state.cities.some(home=>home.seat===seat && home.tile===unit.tile);
      if (garrison && state.units.some(enemy=>!sameTeam(state,seat,enemy.seat) && UNIT_TYPES[enemy.type].strength && hexDistance(enemy.tile,unit.tile)<=2)) continue;
      const occupied=blockedUnitTiles(state,unit,UNIT_TYPES);
      for(const piece of obstacles)occupied.add(piece.tile);
      const here=map.byId[unit.tile],there=map.byId[city.tile];
      const landfall=isEmbarkedUnit(unit,map) || canEmbarkUnit(state,unit) &&
        ((here.island && there.island && here.island!==there.island) || options.moves.some(id=>isEmbarkationWater(map.byId[id])));
      if(!supported.has(city.id) && !landfall)continue;
      const approach=shoreApproach(state,unit,city.tile,options.moves,charted,occupied,landfall);
      if (approach && approach.cost<bestCost) {
        bestCost=approach.cost;
        advance={type:'move',unit:unit.id,tile:approach.tile};
      }
    }
  }
  return {advance};
}

function botMovement(state,unit,options,difficulty) {
  const map=getMap(state);
  if (!options.moves.length) return null;
  const settle=unit.type==='settler', builder=unit.type==='builder';
  const candidates=[unit.tile,...options.moves];
  const explored=new Set(state.intel.explored);
  let goals;
  const hostile=other=>!sameTeam(state,unit.seat,other.seat);
  if(difficulty==='easy' && UNIT_TYPES[unit.type].strength>0 && unit.type!=='scout') {
    const towns=state.cities.filter(c=>c.seat===unit.seat);
    if(towns.length) {
      const distance=tile=>Math.min(...towns.map(c=>hexDistance(c.tile,tile)));
      if(distance(unit.tile)>3){
        const best=options.moves.reduce((prior,tile)=>distance(tile)<distance(prior)?tile:prior,unit.tile);
        return best===unit.tile ? null : {type:'move',unit:unit.id,tile:best};
      }
      options={...options,moves:options.moves.filter(tile=>distance(tile)<=3)};
      if(!options.moves.length)return null;
    }
  }
  if(UNIT_TYPES[unit.type].domain==='sea' && Array.isArray(state.intel.visibleBerths)){
    return flotillaMove(state,unit,options.moves,map,UNIT_TYPES,hexDistance,sameTeam,id=>surveyedFishery(state,unit,id));
  }
  if (unit.type==='signals') return signalPosition(state,unit,options.moves,UNIT_TYPES,hexDistance);
  if (trainedAs(unit,'scout')) {
    const station=nearestKnownStation(state,unit,options.moves,hexDistance);
    return station ? {type:'move',unit:unit.id,tile:station} : exploreFrontier(state,unit,options.moves);
  }
  // Expansion settlers wait for a viable route instead of scouting an unsafe frontier.
  if (settle && state.campaignVariety===1 && state.cities.some(c=>c.seat===unit.seat)) return null;
  if (settle) {
    const capacity=getCityCapacity(state,unit.seat);
    if(!capacity?.remaining)return null;
    goals=state.intel.visible.filter(id=>canSettle(state,unit.seat,id,unit));
  }
  else if (unit.type==='workboat') {
    const site=options.moves.find(id=>surveyedFishery(state,unit,id));
    return site ? {type:'move',unit:unit.id,tile:site} : null;
  } else if (builder) {
    const eligible=map.tiles.filter(t=>explored.has(t.id) && improvementAt(state,unit.seat,t.id));
    const rich=eligible.filter(t=>state.board[t.id].resource);
    goals=(rich.length?rich:eligible).map(t=>t.id);
  }
  else if (UNIT_TYPES[unit.type].domain==='sea') {
    const range=UNIT_TYPES[unit.type].range;
    goals=[...state.units,...state.cities].filter(target=>hostile(target) && (
      movementCost(state,unit,target.tile) || (map.tiles.some(t=>explored.has(t.id) && navigableTile(t) && hexDistance(t.id,target.tile)<=range))
    )).map(target=>target.tile);
  } else goals=state.cities.filter(hostile).map(c=>c.tile);
  if (!goals.length) return builder ? null : exploreFrontier(state,unit,options.moves);
  const costs=findRoutes(state,unit).costs;
  function value(tile) {
    const distance=Math.min(...goals.map(g=>hexDistance(g,tile)));
    if (settle && distance===0) {
      const territory=map.neighbors(tile).filter(k=>explored.has(k) && terrainCost[map.byId[k].terrain] && state.board[k].owner===null).length;
      return 20+territory*0.3+(map.byId[tile].landmark ? 1:0)-costs.get(tile)*0.2;
    }
    if (!builder && !settle) {
      // A transport cannot fight from an offshore firing position.
      if(UNIT_TYPES[unit.type].domain!=='sea' && isEmbarkationWater(map.byId[tile]))return -distance-1-costs.get(tile)*0.04;
      const inRange=state.units.some(u=>hostile(u) && hexDistance(u.tile,tile)<=UNIT_TYPES[unit.type].range) ||
        state.cities.some(c=>hostile(c) && hexDistance(c.tile,tile)<=UNIT_TYPES[unit.type].range);
      const immediate=inRange && costs.get(tile)<unit.moves;
      return -distance + (immediate ? 3 : inRange ? 0.5:0) - costs.get(tile)*0.04;
    }
    return -distance - costs.get(tile)*0.05;
  }
  let best=unit.tile, rating=value(best);
  for (const tile of candidates) {
    const v=value(tile);
    if (v>rating) {best=tile;rating=v;}
  }
  return best===unit.tile ? null : {type:'move',unit:unit.id,tile:best};
}
// Buy an early parcel only when residents will actually work it. Natural border
// growth is free, so preserve a reserve for diplomacy and skip imminent growth.
function botBorderCharter(state,difficulty) {
  const seat=state.turn;
  if (state.influencePlanning!==1 || difficulty==='easy') return null;
  const expansions=getCityExpansions(state,seat);
  for (const [city,report] of expansions) {
    if (!report.tile || report.turns<3) continue;
    const offer=getBorderCharter(state,seat,city,expansions);
    if (!offer.enabled || !canFundInfluenceOrder(state.players[seat].influence,offer.cost)) continue;
    const tile=offer.tile;
    const after={...state,board:{...state.board,[tile]:{...state.board[tile],owner:seat,cityId:city,landOrigin:'charter'}}};
    const beforeYields=getCitizenWorkforce(state,city).yields;
    const afterYields=getCitizenWorkforce(after,city).yields;
    const gains=Object.keys(beforeYields).map(resource=>afterYields[resource]-beforeYields[resource]);
    if (gains.every(gain=>gain>=0) && gains.some(gain=>gain>0)) return {type:'charterBorder',city,tile};
  }
  return null;
}
function botDistrict(state,difficulty) {
  const map=getMap(state);
  if (!state.actionsLeft) return null;
  let choice=null,best=-Infinity,bestIndex=Infinity;
  const explored=new Set(state.intel.explored);
  for (const id of state.intel.visible) {
    const tile=map.byId[id];
    const [order]=getActions(state,state.turn,tile.id);
    if (!order?.enabled || !canFundInfluenceOrder(state.players[state.turn].influence,order.cost.influence)) continue;
    const frontier=map.neighbors(tile.id).filter(id=>explored.has(id) && terrainCost[map.byId[id].terrain] && state.board[id].owner===null).length;
    const variety=((tile.q*67+tile.r*31+state.round*19+state.turn*11+state.actionsLeft*7)%29)/29;
    let value=2+Number(Boolean(tile.landmark))*3+frontier*0.1;
    if(difficulty==='hard')value+=Number(Boolean(state.board[id].resource))*2;
    const rating=value+variety,index=tile.r*map.columns+tile.q;
    if (rating>best || (rating===best && index<bestIndex)) {
      best=rating;bestIndex=index;choice={type:order.type,tile:tile.id};
    }
  }
  return choice;
}
export function chooseBotAction(source,difficulty,seat=source.turn) {
  if(difficulty===undefined)difficulty=source.players[seat]?.difficulty || source.difficulty || 'normal';
  if(source.intel)return chooseBotActionFromView(source,difficulty);
  const current=migrateGame(source);
  if (!seatMayOrder(current,seat)) throw new Error('Wait for your turn.');
  const state=actingPerspective(current,seat),view=projectForSeat(state,seat);
  view.intel.unavailableSites=unavailableSettlerSites(state,seat);
  return chooseBotActionFromView(view,difficulty);
}

function governorObservations(view,seat) {
  const {visible,explored,hasFoundedCapital,teamSurveyed}=view.intel;
  const observedBerths=Array.isArray(view.intel.visibleBerths) ? {visibleBerths:view.intel.visibleBerths.filter(id=>visible.includes(id))} : {};
  const friendlyHarbors=view.campaignVariety===1 ? {alliedFreightPorts:(view.intel.alliedFreightPorts || []).filter(port=>
    visible.includes(port.portTile) && sameTeam(view,seat,port.seat))} : {};
  const unavailableSites=(view.intel.unavailableSites || []).filter(id=>view.units.some(u=>u.seat===seat && u.type==='settler' && u.tile===id));
  return {...view,intel:{seat,visible,explored,hasFoundedCapital,teamSurveyed,unavailableSites,diplomacy:view.intel.diplomacy,borderCharters:view.influencePlanning===1,...observedBerths,...friendlyHarbors}};
}

// Use only the active governor's observed holdings. A pillage removes the
// immediate benefit of a site, so recover existing works before starting new ones.
function governorRepair(state,seat) {
  const damagedCities=new Set();
  for (const tile in state.board) {
    const holding=state.board[tile];
    if(holding?.owner===seat && holding.pillaged)damagedCities.add(landCityId(state,tile));
  }
  for(const cityId of damagedCities){
    const city=cityOrNull(state,cityId);
    if(!city)continue;
    const treasury=state.players[seat].capital;
    const options=getRepairOptions(state,cityId);
    // Leave money for the next payroll and front-line reinforcements.
    const cash=options.filter(o=>o.canBuy && o.gold<=treasury*.4);
    const repair=cash.sort((a,b)=>a.gold-b.gold)[0];
    const expected=city.productionRevision || 0;
    if(repair)return {type:'buyRepair',city:cityId,tile:repair.tile,gold:repair.gold,expected};
    if(!city.queue){
      const work=options.filter(o=>o.canProduce).sort((a,b)=>a.required-b.required)[0];
      if(work)return {type:'repairSite',city:cityId,tile:work.tile,required:work.required,expected};
    }
  }
  return null;
}

function governorFocus(state,city) {
  if(city.focusRound===state.round)return null;
  const seat=city.seat,player=state.players[seat];
  const food=getPopulationReport(state,city.id);
  const focusResearch=player.research && pursuingScienceVictory(state,seat);
  const formingSettler=city.queue?.item==='settler' && city.population<=SETTLER_MIN_POPULATION;
  const focus=food.surplus<0 || formingSettler ? 'food' : food.housingLimited && !focusResearch ? 'industry' :
    (city.population>=3 && player.research ? 'science' : 'balanced');
  return (city.focus || 'balanced')!==focus ? {type:'focus',city:city.id,item:focus} : null;
}

// Plan only the current run of independent municipal decisions. Reuse the
// governor's observed map, respecting earlier queue/site and treasury commitments.
export function planCityOrders(view,seat,first,difficulty=view.players[seat]?.difficulty || view.difficulty || 'normal',limit=MAX_CITY_BATCH) {
  const orders=[first];
  if(view.intel?.seat!==seat || !seatMayOrder(view,seat) || !isCityManagementOrder(view,seat,first))return orders;
  const owned=view.cities.filter(city=>city.seat===seat);
  const count=Math.min(owned.length,limit,MAX_CITY_BATCH);
  if(count<2 || view.players[seat].pendingCapture)return orders;
  const state=governorObservations(view,seat);
  state.cities=state.cities.map(city=>city.seat===seat ? {...city} : city);
  state.players=state.players.map((player,i)=>i===seat ? {...player} : player);
  const cities=state.cities.filter(city=>city.seat===seat);
  const used=new Set();
  while(orders.length<count){
    const last=orders.at(-1);
    const city=cities.find(other=>other.id===last.city);
    used.add(city.id);
    let next;
    if(last.type==='produce'){
      // These queued projects have no immediate board effect or commission. The
      // observed queue is sufficient to reserve the site and count future units.
      city.queue={item:last.item,site:last.site,progress:0};
      for(const other of cities){
        if(other.queue)continue;
        next=botProject(state,other,difficulty);
        if(next)break;
      }
    }else if(last.type==='focus'){
      city.focus=last.item;
      city.focusRound=state.round;
      for(const other of cities){
        next=governorFocus(state,other);
        if(next)break;
      }
    }else if(last.type==='cityCharter'){
      grantCharter(state,seat,city,last.item);
      next=proposeCharter(state,seat);
    }else if(last.type==='cityFestival'){
      openFestival(state,seat,city,last.item);
      next=proposeFestival(state,seat);
    }else break;
    if(!next || used.has(next.city) || !isCityManagementOrder(state,seat,next))break;
    orders.push(next);
  }
  return orders;
}

// Score orders from the observations themselves. The presentation projection
// also contains authority-generated legal-site lists and precise forecasts,
// which can depend on a rival's unobserved queue, berth or military research.
export function chooseBotActionFromView(view,difficulty=view.players[view.turn]?.difficulty || view.difficulty || 'normal') {
  const seat=view.turn;
  if(view.phase!=='playing')throw new Error('The campaign has ended.');
  if(view.intel?.seat!==seat)throw new Error('The active seat needs its own observations.');
  if(!validDifficulty(difficulty))throw new Error('Choose a valid AI difficulty.');
  const occupation=governorCaptureOrder(view,seat);
  if(occupation)return occupation;
  const state=governorObservations(view,seat);
  const player = state.players[seat];
  const available=state.units.filter(u=>u.seat===seat && u.moves>0 && !u.sleeping);
  for(const city of state.cities.filter(c=>c.seat===seat && defenseProfile(c.buildings)?.battery)){
    const [target]=getBatteryTargets(state,seat,city.id);
    if(target)return batteryOrder(city,state.round,target);
  }
  if (!state.cities.some(c=>c.seat===seat)) {
    const pioneer=available.find(u=>u.type==='settler');
    if (pioneer && canSettle(state,seat,pioneer.tile,pioneer)) return {type:'found',unit:pioneer.id};
  }
  if (state.victoryMode && allowsConquest(state)) {
    const rivalCities=state.cities.filter(city=>!sameTeam(state,seat,city.seat))
      .sort((a,b)=>Number(b.originalSeat!=null)-Number(a.originalSeat!=null));
    for (const unit of available) {
      const def=UNIT_TYPES[unit.type];
      if (!def.range) continue;
      for (const city of rivalCities) {
        if(city.hp===0 && getRouteDetail(state,unit.id,city.tile)?.capture)
          return {type:'move',unit:unit.id,tile:city.tile};
        if (!def.captures && city.hp!==0) continue;
        if (hexDistance(unit.tile,city.tile)<=def.range && calculateCombatPreview(state,unit.id,city.tile)?.capture) {
          return {type:'attack',unit:unit.id,tile:city.tile};
        }
      }
    }
  }
  const rally=proposeWarSupport(view.intel.diplomacy || []);
  if(rally)return rally;
  const technologyTree=councilTree(state,'research');
  if (!player.research && Object.keys(technologyTree).some(id=>!player.technologies.includes(id))) {
    const threatened = state.cities.some(city => city.seat === seat && state.units.some(
      unit => !sameTeam(state,seat,unit.seat) && UNIT_TYPES[unit.type].range > 0 && hexDistance(unit.tile, city.tile) <= 2));
    const modernRival=state.victoryMode!=='science' && (view.intel.diplomacy || []).some(row=>['modern','future'].includes(row.delegation?.era));
    const project=nextTechnology(state,seat,threatened || modernRival,technologyTree);
    if (project) return {type: 'research', item: project};
  }
  if (!player.civic && player.civics.length < Object.keys(councilTree(state,'civic')).length) {
    const openFrontier=!adopted(state,seat,'federation') && [...getCityExpansions(state,seat).values()].some(report=>report.turns>1);
    const project=councilAgenda(state,seat,openFrontier);
    if (project) return {type:'civic',item:project};
  }
  const sight=new Set(state.intel.visible);
  const plans=available.map(unit=>[unit,optionsForUnit(state,unit,sight)]);
  const assault=difficulty!=='easy' && usesNavalRules(state) && allowsConquest(state) ? shoreAssault(state,plans) : {};
  if(assault.attack)return assault.attack;
  // Wounded veterans can spend this turn recovering and gaining a rank.
  const wounded=plans.find(([u,o])=>o.promotion && u.maxHp-u.hp>=25);
  if(wounded)return {type:'promote',unit:wounded[0].id};
  let raid=null;
  for(const unit of available){
    const holding=state.board[unit.tile];
    if(holding?.owner==null || sameTeam(state,seat,holding.owner) || !UNIT_TYPES[unit.type].strength || holding.pillaged)continue;
    const offer=getPillageOffer(state,unit.id);
    if(offer?.enabled && (!raid || offer.gold>raid.gold))raid={unit:unit.id,tile:unit.tile,gold:offer.gold};
  }
  let combinedAttack=null,bestValue=-Infinity;
  for (const [unit,options] of plans) {
    if (unit.type==='settler' && state.campaignVariety===1 && state.cities.some(c=>c.seat===seat)) {
      const path=settlementRoute(state,seat,unit.tile,false,unit);
      if(options.canFound && path?.length===1)return {type:'found',unit:unit.id};
      const next=path?.filter(id=>options.moves.includes(id)).at(-1);
      if(next)return {type:'move',unit:unit.id,tile:next};
    } else if (options.canFound) return {type:'found',unit:unit.id};
    if(unit.type==='workboat' && Array.isArray(state.intel.visibleBerths)){
      const freight=getFreightManifest(state,unit);
      if(freight?.ready && (freight.type==='landFreight' || freight.type==='loadFreight' && freight.origin.food>=8))
        return {type:freight.type,unit:unit.id};
      if(freight?.cargo){
        const destinations=freight.routes.filter(r=>canPlaceUnit(state,r.berth,unit,UNIT_TYPES)).map(r=>r.berth);
        const sail=sailTo(state,unit,options.moves,destinations,getMap(state));
        if(sail)return sail;
        if(freight.ready && freight.type==='returnFreight' && !freight.routes.length)return {type:'returnFreight',unit:unit.id};
      }
      const task=fishingTask(state,unit,getMap(state).byId);
      if(task && (task.type==='landCatch' || unit.charges<2 || !options.improvements.length))
        return {type:task.type,unit:unit.id};
    }
    if(difficulty!=='easy' && !options.attacks.length && unit.moves===1 && UNIT_TYPES[unit.type].domain==='sea'){
      const supplies=navalStoresOrder(state,unit,UNIT_TYPES,getMap(state),hexDistance);
      if(supplies)return supplies;
    }
    if (options.improvements.length && (unit.type!=='workboat' || surveyedFishery(state,unit,unit.tile))) return {type:'improve',unit:unit.id,item:options.improvements[0]};
    if (options.attacks.length) {
      if(difficulty==='easy' && !raid)return {type:'attack',unit:unit.id,tile:options.attacks[0]};
      for(const tile of options.attacks) {
        const result=forecastTarget(state,unit,tile);
        let value=Number(result.capture)*500+Number(result.defeated)*80+result.damage-result.retaliation
          -Number(result.attackerDefeated)*40-result.defenderHpAfterHit*.1;
        if(difficulty==='hard') {
          if(result.attackerDefeated && !result.defeated && !result.capture)continue;
          if(result.defenderType==='city' && !result.capture && !result.damage)continue;
          if(UNIT_TYPES[unit.type].range>1 && result.damage>0)value+=10;
        }
        if(value>bestValue){bestValue=value;combinedAttack={type:'attack',unit:unit.id,tile};}
      }
      if(!raid && difficulty!=='hard' && combinedAttack)return combinedAttack;
    }
  }
  if (state.campaignVariety===1) {
    const veteran=plans.find(([,o])=>o.promotion);
    if(veteran && bestValue<80)return {type:'promote',unit:veteran[0].id};
    const ready=available.find(unit=>unit.type!=='scout' && !unit.drill && unit.combatXP>=TRAINING_XP &&
      UNIT_TYPES[unit.type].strength && !isEmbarkedUnit(unit,getMap(state)));
    // A finishing blow takes priority over spending the formation's turn on training.
    if (ready && bestValue<80) {
      const defending=state.cities.some(city=>city.seat===seat && city.tile===ready.tile);
      return {type:'train',unit:ready.id,item:defending || ready.hp*2<ready.maxHp?'guard':'assault'};
    }
  }
  // A decisive attack takes precedence. Otherwise a raider can disable the
  // infrastructure underfoot before another formation makes a costly assault.
  if(raid && bestValue<80)return {type:'pillage',unit:raid.unit,tile:raid.tile};
  if(combinedAttack)return combinedAttack;
  const repair=governorRepair(state,seat);
  if(repair)return repair;
  if(assault.advance)return assault.advance;
  if (state.campaignVariety===1 && difficulty!=='easy') {
    const guard=available.find(unit=>!unit.fortified && unit.moves===unit.maxMoves &&
      fieldPosition(state,unit,UNIT_TYPES[unit.type],getMap(state).byId[unit.tile].terrain) &&
      state.cities.some(city=>city.seat===seat && city.tile===unit.tile) &&
      state.units.some(other=>!sameTeam(state,seat,other.seat) && UNIT_TYPES[other.type].strength && hexDistance(other.tile,unit.tile)<=2));
    if (guard) return {type:'fortify',unit:guard.id};
  }
  const policy=proposePolicy(state,seat,getPopulationReport);
  if (policy) return policy;
  const shipment=planShipment(state,seat);
  if(shipment)return shipment;
  const wagon=planOverlandCommerce(state,seat,getLandRoutes);
  if(wagon)return wagon;
  for (const city of state.cities) if (city.seat===seat) {
    const focus=governorFocus(state,city);
    if(focus)return focus;
  }
  const charter=proposeCharter(state,seat);
  if (charter) return charter;
  const festival=proposeFestival(state,seat);
  if (festival) return festival;
  const surveyor=expeditionScout(state,seat,hexDistance,UNIT_TYPES);
  const veteran=plans.find(([unit,options])=>unit.id!==surveyor && options.upgrade?.enabled && player.capital >= options.upgrade.cost + 8);
  if (veteran) return {type:'upgrade',unit:veteran[0].id,item:veteran[1].upgrade.to};
  for (const city of state.cities) if (city.seat===seat && !city.queue) {
    const order=botProject(state,city,difficulty);
    if (order) return order;
  }
  for (const [unit,options] of plans) {
    const embarked=isEmbarkedUnit(unit,getMap(state));
    const station=!embarked && volunteerStationOrder(state,unit);
    if(station)return station;
    if(!embarked && trainedAs(unit,'scout')){
      const fieldwork=expeditionOrder(state,unit,options.moves,getMap(state),hexDistance);
      if(fieldwork)return fieldwork;
    }
    const move=botMovement(state,unit,options,difficulty);
    if (move) return move;
  }
  const envoy=proposeDelegation(view.intel.diplomacy || [],state.round,player.influence,difficulty);
  if (envoy) return envoy;
  return botDistrict(state,difficulty) || botBorderCharter(state,difficulty) || {type:'end'};
}
