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

export function garrisonImpact(unit,cityDamage,captured) {
  const hpAfter=captured ? 0 : Math.max(0,unit.hp-Math.round(cityDamage/4));
  return {id:unit.id,seat:unit.seat,type:unit.type,hpBefore:unit.hp,hpAfter,maxHp:unit.maxHp};
}

export const captureOrderHint='At 0 HP, another ranged or naval strike can take the city once the last guard falls.';

export function combatOutcome(forecast,defender,attackerDefinition) {
  if(forecast.defenderType==='wild' && defender.type==='camp' && forecast.defeated)
    return 'Clearing the camp adds 12 capital to your treasury.';
  if(forecast.capture)return 'Your unit will occupy the city. You will then choose whether to keep or raze it.';
  if(forecast.attackerDefeated && forecast.defeated)return 'Both units will fall.';
  if(forecast.attackerDefeated)return 'Your unit will fall in this attack.';
  if(forecast.defeated)return 'The defending unit will fall.';
  if(forecast.defenderType==='city' && !attackerDefinition.captures)return captureOrderHint;
  return 'Both sides will hold their positions.';
}

export function cityAttackHint(forecast,definition,city) {
  if(!city)return '';
  if(forecast.siegeStage==='garrison'){
    if(forecast.capture)return 'This attack defeats the last guard and occupies the city in this assault.';
    if(forecast.defeated)return 'This attack removes the guard. Clear any remaining guards before taking the city.';
    return 'This strike hits the defending combat unit directly.';
  }
  if(forecast.siegeStage==='occupation')return forecast.advances ?
    'No armed garrison remains. Your unit can enter without retaliation.' :
    'Your unit takes the undefended city from its current position.';
  if(forecast.siegeStage==='city' && forecast.garrisonType)return 'This strike hits the city first. Each garrison unit loses 25% of the city’s HP loss. At 1 HP or less, attack the surviving guard directly.';
  if(forecast.defenderType==='city' && forecast.cityGarrison?.length)
    return forecast.capture?'On capture, the city garrison is defeated and removed.':'Each garrison unit loses 25% of the HP lost by the city, rounded to the nearest whole point.';
  if(forecast.defenderType==='city' && !definition.captures)return 'Reaching 0 HP pauses city repairs for one owner harvest.';
  return '';
}

// A teammate may change a siege while the confirmation dialog is open.
export function siegeQuote(forecast) {
  if(!Array.isArray(forecast?.cityGarrison))return forecast?.warSupportQuote;
  return JSON.stringify([forecast.siegeCity,forecast.siegeStage,forecast.cityHpAfter,forecast.garrisonType,forecast.garrisonHp,forecast.defenderId,forecast.defenderHpBefore,forecast.defenderHpAfterHit,
    forecast.attackerHpAfter,forecast.capture,forecast.cityGarrison.map(g=>JSON.stringify([g.id,g.seat,g.type,g.hpBefore,g.hpAfter])).sort()]);
}
