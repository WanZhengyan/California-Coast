import {isCityTile} from './city-territory.js';
import {hexDistance} from './hex-distance.js';
import {influenceOrderFees,influenceCost} from './influence-cost.js';

export const MAX_CITY_RADIUS = 5;

// New cities track purchases directly. For old cities count the paid parcels
// still documented in the journal, without charging for free natural growth.
export function paidBorderPurchases(state,city) {
  if(!city)return 0;
  return city.borderPurchases ?? (state.log || []).filter(entry=>entry.city===city.id && entry.seat===city.seat &&
    ['claim','contest','charterBorder'].includes(entry.type)).length;
}

// Beyond the inner two rings, each additional ring attracts the same surcharge
// as a previous purchase by this city. Only the first six purchases add to it.
export function borderPriceDetails(state,seat,city,tile,type) {
  if((type!=='charter' && type!=='claim') || (tile && state.board[tile]?.owner!==null))return null;
  const fees=influenceOrderFees(state.players[seat]);
  const outer=city && tile?Math.max(0,hexDistance(city.tile,tile)-2):0;
  const surveys=Math.min(6,paidBorderPurchases(state,city));
  const distanceFee=fees.surcharge*outer,repeatFee=fees.surcharge*surveys;
  return {base:fees[type],distanceFee,repeatFee,total:fees[type]+distanceFee+repeatFee};
}

export function borderFee(state,seat,city,tile,type) {
  return borderPriceDetails(state,seat,city,tile,type)?.total ?? null;
}

// Direct claims must connect back to a city inside its five-hex footprint.
// Older land outside a footprint stays owned, but cannot become an expansion origin.
export function districtOrigin(state, seat, target, map) {
  if (state.board[target]?.owner !== null) return null;
  const cities = state.cities.filter(city => city.seat === seat && hexDistance(city.tile, target) <= MAX_CITY_RADIUS)
    .sort((a,b) => hexDistance(a.tile, target) - hexDistance(b.tile, target) || a.tile.localeCompare(b.tile) || a.id.localeCompare(b.id));
  for (const city of cities) {
    const connected = new Set([target]);
    for (const tile of connected) {
      for (const neighbor of map.neighbors(tile)) {
        if (neighbor === city.tile) return city;
        if (isCityTile(state,city,neighbor) && map.byId[neighbor]?.terrain!=='ocean' && hexDistance(city.tile, neighbor) <= MAX_CITY_RADIUS) {
          connected.add(neighbor);
        }
      }
    }
  }
  return null;
}

export function borderBudget(city, player) {
  const progress = city.borderProgress || 0;
  const residents = Math.max(1, city.population);
  const surveying = player?.technologies?.includes('civics') ? 1 : 0;
  const federation = player?.civics?.includes('federation') ? 2 : 0;
  const rate = residents + surveying + federation;
  const required = influenceCost(player,8 + Math.min(8, (city.borderClaims || 0) * 2));
  return {progress, rate, residents, surveying, federation, required, turns: Math.ceil((required - progress) / rate)};
}

const availableLand = new Set(['coast', 'plains', 'urban', 'hills', 'forest']);

// Follow contiguous land that this city can reach without crossing another civilization.
export function borderParcels(state, city, map, visible) {
  const occupied = new Set([...state.units.filter(u=>u.seat!==city.seat),
    ...(state.barbarians?.camps || []), ...(state.barbarians?.parties || []), ...state.cities].map(e=>e.tile));
  const overlapping = state.cities.some(c=>c.seat===city.seat && c.id!==city.id && hexDistance(c.tile,city.tile)<=2*MAX_CITY_RADIUS);
  const visited = new Set([city.tile]), parcels = [];
  let ring = [city.tile];
  while (ring.length) {
    const next = [];
    for (const source of ring) {
      for (const id of map.neighbors(source)) {
        if (visited.has(id)) continue;
        visited.add(id);
        const distance = hexDistance(city.tile, id);
        if (distance > MAX_CITY_RADIUS) continue;
        const holding = state.board[id];
        if (!holding || !availableLand.has(map.byId[id].terrain)) continue;
        if (isCityTile(state,city,id)) next.push(id);
        else if (holding.owner === null && (!visible || visible.has(id)) && !occupied.has(id) &&
          !holding.improvement && !holding.wonder && !holding.facility && !holding.naturalWonder) {
          // Direct purchases, charters, the border lens, and automatic growth
          // must all name the same connected city, independent of list order.
          if (!overlapping || districtOrigin(state,city.seat,id,map)?.id===city.id) parcels.push({id, distance});
        }
      }
    }
    ring = next;
  }
  return parcels.sort((a,b) => a.distance-b.distance || map.byId[a.id].r-map.byId[b.id].r || map.byId[a.id].q-map.byId[b.id].q);
}


// Fix all nominations against one snapshot. Nearby cities can never promise the same parcel.
export function planCityBorders(state, seat, map, visible) {
  const reports = new Map();
  for (const city of state.cities.filter(c=>c.seat===seat)) {
    const budget = borderBudget(city, state.players[seat]);
    const [parcel] = borderParcels(state,city,map,visible);
    reports.set(city.id, {...budget, tile:parcel?.id || null, turns:parcel ? budget.turns : null});
  }
  return reports;
}

export function advanceCityBorder(state, city, report) {
  if (!report?.tile || hexDistance(city.tile,report.tile)>MAX_CITY_RADIUS || state.board[report.tile]?.owner!==null) return null;
  const balance = report.progress + report.rate;
  if (balance < report.required) {
    city.borderProgress = balance;
    return null;
  }
  state.board[report.tile] = {...state.board[report.tile], owner:city.seat,cityId:city.id,landOrigin:'natural'};
  city.borderProgress = Math.min(report.required - 1, balance - report.required);
  city.borderClaims = (city.borderClaims || 0) + 1;
  return report.tile;
}
