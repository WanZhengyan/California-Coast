import {UNIT_TYPES} from './unit-types.js';
import {waterKind} from './water-navigation.js';

export const EMBARKED_MOVES=2;

export function isEmbarkationWater(tile) {
  return waterKind(tile)==='sea';
}

function landFormation(unit) {
  const definition=UNIT_TYPES[unit?.type];
  return Boolean(definition && definition.domain!=='sea');
}

export function canEmbarkUnit(state,unit) {
  return landFormation(unit) && state.players[unit.seat]?.technologies?.includes('celestialNavigation')===true;
}

// The unit's tile records its mode in existing saves and projected room views.
export function isEmbarkedUnit(unit,map,tile=map?.byId[unit?.tile]) {
  return landFormation(unit) && isEmbarkationWater(tile);
}
