import {buildingWorks} from './operating-buildings.js';
export const SETTLER_MIN_POPULATION = 5;
export const SETTLER_RESIDENT_COST = 1;
export const SETTLER_WAITING = 'Waiting for ' + SETTLER_MIN_POPULATION + ' residents';

export function settlerPopulationReason(city, item = city?.queue?.item) {
  return item === 'settler' && city.population < SETTLER_MIN_POPULATION
    ? 'Settlers need ' + SETTLER_MIN_POPULATION + ' residents in this city.' : '';
}

// A stored unit of food can cover a later lean turn. A city can gain or lose
// at most one citizen per harvest and its founding household always remains.
export function housingCapacity(city) {
  return 3 + (buildingWorks(city,'granary') ? 2 : 0)
    + (buildingWorks(city,'neighborhood') ? 3 : 0)
    + (buildingWorks(city,'californiaAqueduct') ? 2 : 0);
}

// A river mouth counts as fresh water. A settler looking into fog cannot
// rule out a better water source until the neighboring tiles are charted.
export function waterAccess(map, id, explored) {
  let coast = map.byId[id].terrain === 'coast';
  let incomplete = false;
  for (const neighbor of map.neighbors(id)) {
    if (explored && !explored.includes(neighbor)) {
      incomplete = true;
      continue;
    }
    const tile = map.byId[neighbor];
    if (tile.waterway === 'river' || tile.waterway === 'lake') return 'fresh';
    if (tile.terrain === 'ocean') coast = true;
  }
  if (incomplete) return null;
  return coast ? 'coast' : 'inland';
}

export const FIRST_GROWTH_FOOD = {fresh:6, coast:8, inland:10};

export function foodForecast(city, harvest, bonusHousing = 0, water = 'coast') {
  const population = city.population;
  const consumption = population * 2;
  const surplus = harvest - consumption;
  const food = Math.max(0, city.food || 0);
  const threshold = FIRST_GROWTH_FOOD[water] + (population - 1) * 2;
  const housing=housingCapacity(city) + bonusHousing;
  const housingLimited=population >= housing;
  return {
    population, food, harvest, consumption, surplus, water, threshold, housing, housingLimited,
    growthTurns: housingLimited || surplus < 0 ? null : food >= threshold ? 1 :
      surplus > 0 ? Math.max(1, Math.ceil((threshold - food) / surplus)) : null,
    starvationTurns: surplus < 0 && population > 1 ? Math.floor(food / -surplus) + 1 : null
  };
}

export function feedCity(city, report) {
  const remaining = report.food + report.surplus;
  if (remaining < 0) {
    city.food = 0;
    city.population = Math.max(1, city.population - 1);
  } else if (!report.housingLimited && report.surplus >= 0 && remaining >= report.threshold) {
    city.food = remaining - report.threshold;
    city.population++;
  } else {
    city.food = report.housingLimited ? Math.min(report.threshold,remaining) : remaining;
  }
}
