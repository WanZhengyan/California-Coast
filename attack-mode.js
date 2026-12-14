import {unitRank} from './combat-training.js';

// The attack command uses one mode for each formation. Ships fire even when
// their range is only one hex. Target distance never turns a shot into melee.
export function attackMode(definition) {
  if (!definition?.range) return null;
  return definition.domain==='sea' || definition.range>1 ? 'ranged' : 'melee';
}

// Scale formation combat by equipment era. Against city structures, retain
// the separate siege values that walls and garrison bonuses are priced for.
export function fieldStrength(definition) {
  const factor=definition.era==='modern' ? 1.8 : definition.era==='industrial' ? 1.3 : 1;
  return Math.round(definition.strength*factor);
}

export function afterDefense(power,defender) {
  return Math.round(power*(100-(defender?.defense ?? 0))/100);
}

// Defense applies to the wounded formation's power before flat bonuses.
export function currentAttackStrength(unit,definition,state,{defender,againstCity}={}) {
  const maxHp=unit.maxHp ?? definition.maxHp;
  const base=againstCity ? definition.strength : fieldStrength(definition);
  const power=Math.round(base*(0.75+0.25*(unit.hp??maxHp)/maxHp));
  return afterDefense(power,defender)+(unitRank(state,unit,definition)?.attack || 0);
}

export function witnessedMode(report,definitions) {
  // Early saves have no explicit mode. A seat that saw the attacker may
  // reconstruct it from the recorded unit type, never from the current map.
  if (report.attacker.kind==='unknown' || report.retaliation==null) return null;
  return report.attackMode || (report.attacker.kind==='unit' ? attackMode(definitions[report.attacker.type]) : null);
}

export function forecastCounterLabel(result) {
  const loss=result.retaliation+' retaliation damage';
  if (result.attackMode==='ranged') return 'Ranged strike · '+loss;
  if (result.attackMode==='melee') return 'Melee strike · '+loss;
  return result.retaliation ? loss : 'No retaliation';
}

export const cityLossHint='Each unit inside takes 25% of the HP the city loses, rounded to the nearest point.';
export const captureOrderHint='At 0 HP, clear the city and move a combat unit inside to capture it.';

export function combatOutcome(forecast,defender,attackerDefinition) {
  if(forecast.defenderType==='wild' && defender.type==='camp' && forecast.defeated)
    return 'Clearing the camp adds 12 capital to your treasury.';
  if(forecast.capture)return 'Your unit will occupy the city. You will then choose whether to keep or raze it.';
  if(forecast.attackerDefeated && forecast.defeated)return 'Both units will fall.';
  if(forecast.attackerDefeated)return 'Your unit will fall in this attack.';
  if(forecast.defeated)return 'The defending unit will fall.';
  if(forecast.defenderType==='city' && forecast.cityHpAfter===0)
    return 'The city will fall to 0 HP and stay under its current owner.';
  if(forecast.defenderType==='city' && !attackerDefinition.captures)return captureOrderHint;
  return 'Both sides will hold their positions.';
}

export function cityAttackHint(forecast,definition,city) {
  if(!city)return '';
  if(forecast.siegeStage==='garrison'){
    if(forecast.capture)return 'Your unit will defeat the last defender and enter the city.';
    if(forecast.defeated)return forecast.siegeOccupants?.length>1 ?
      'Other units will remain in the city. Defeat them before entering.' :
      'The city will be empty. Move a combat unit inside to capture it.';
    return 'At 0 HP, the city offers no protection. Field combat rules apply.';
  }
  if(forecast.cityGarrison?.length || forecast.siegeOccupants?.length || forecast.garrisonType)
    return cityLossHint;
  if(forecast.defenderType==='city' && forecast.cityHpAfter===0)
    return 'Move a combat unit into the undefended city to occupy it.';
  if(forecast.defenderType==='city' && !definition.captures)return 'Reaching 0 HP pauses city repairs for one owner harvest.';
  return '';
}

// A teammate may change a siege while the confirmation dialog is open.
export function siegeQuote(forecast) {
  if(!Array.isArray(forecast?.cityGarrison))return forecast?.warSupportQuote;
  return JSON.stringify([forecast.siegeCity,forecast.siegeStage,forecast.cityHpAfter,forecast.garrisonType,forecast.garrisonHp,forecast.defenderId,forecast.defenderHpBefore,forecast.defenderHpAfterHit,
    forecast.attackerHpAfter,forecast.capture,forecast.siegeOccupants,forecast.cityGarrison.map(g=>JSON.stringify([g.id,g.seat,g.type,g.hpBefore,g.hpAfter])).sort()]);
}
