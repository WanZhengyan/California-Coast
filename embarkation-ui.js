import {EMBARKED_MOVES,isEmbarkedUnit} from './embarkation.js';
import {UNIT_TYPES} from './unit-types.js';
import {unitLayer} from './unit-occupancy.js';
import {voyageAllowance} from './voyage-stores.js';

export function unitMapModel(unit,tile) {
  if(!isEmbarkedUnit(unit,null,tile))return unit.type;
  return unitLayer(unit.type,UNIT_TYPES)==='combat'?'troopTransport':'civilTransport';
}
export function mapMoveAllowance(unit,tile) {
  return isEmbarkedUnit(unit,null,tile)?EMBARKED_MOVES:voyageAllowance(unit);
}
export function shoreOrder(unit,map,destination) {
  const atSea=isEmbarkedUnit(unit,map),nextAtSea=isEmbarkedUnit(unit,map,destination);
  if(atSea===nextAtSea)return null;
  return atSea?'Disembark':'Embark';
}
