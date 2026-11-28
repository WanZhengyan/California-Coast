import {sameTeam} from './teams.js';

export function unitLayer(type, definitions) {
  return definitions[type]?.strength > 0 ? 'combat' : 'civilian';
}

function canShare(state, unit, resident, definitions) {
  return (resident.seat === unit.seat || sameTeam(state, unit.seat, resident.seat)) &&
    unitLayer(unit.type, definitions) !== unitLayer(resident.type, definitions);
}

// An incoming formation can join a single friendly resident of the other class.
// Check identity as well as position so a unit can leave a stack or act in place.
export function canPlaceUnit(state, tile, unit, definitions) {
  let partner = false;
  for (const resident of state.units) {
    if (resident.tile !== tile || (unit.id != null && resident.id === unit.id)) continue;
    if (partner || !canShare(state, unit, resident, definitions)) return false;
    partner = true;
  }
  return true;
}

// Path searches visit many tiles. Index the same two slots once per search.
export function blockedUnitTiles(state, unit, definitions) {
  const occupied = new Set(), blocked = new Set();
  for (const resident of state.units) {
    if (unit.id != null && resident.id === unit.id) continue;
    if (occupied.has(resident.tile) || !canShare(state, unit, resident, definitions)) blocked.add(resident.tile);
    occupied.add(resident.tile);
  }
  return blocked;
}
