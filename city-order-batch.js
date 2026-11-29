import {ERA_UNITS} from './progression.js';
import {REGIMENTS} from './regiments.js';
import {VESSELS} from './maritime.js';
import {FORTIFICATIONS} from './city-defenses.js';

export const MAX_CITY_BATCH=8;

// Only ordinary city work can share a transaction. Special commissions, global
// races, harbor berths and orders acting on a deployed unit keep their own turn.
const buildings=new Set(['granary','neighborhood','workshop','shop','academy','theatreSquare','grainMill',
  'foundry','printingHouse','exchange','laboratory','monument']);
const ordinary=new Set([...buildings,'barracks','settler','builder','scout','melee','ranged',
  ...Object.keys(FORTIFICATIONS),...Object.keys(ERA_UNITS),...Object.keys(REGIMENTS),...Object.keys(VESSELS)]);

export const isOrdinaryCityProject=item=>ordinary.has(item);

export function isCityManagementOrder(state,seat,action) {
  if (!action || typeof action!=='object' || Array.isArray(action) || typeof action.city!=='string' ||
      typeof action.item!=='string' || action.tile!==undefined) return false;
  const city=state.cities.find(c=>c.id===action.city && c.seat===seat);
  if(!city)return false;
  if(['focus','cityCharter','cityFestival'].includes(action.type))return action.site===undefined;
  if(!['produce','switchProduction','buyProduction'].includes(action.type) || !ordinary.has(action.item))return false;
  // Replacing a worldwide commission can release land and refund its charter.
  if(city.queue && !ordinary.has(city.queue.item))return false;
  return action.type!=='buyProduction' || buildings.has(action.item);
}
