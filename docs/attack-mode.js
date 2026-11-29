import {unitRank} from './combat-training.js';

// The attack command uses one mode for each formation. Ships fire even when
// their range is only one hex. Target distance never turns a shot into melee.
export function attackMode(definition) {
  if (!definition?.range) return null;
  return definition.domain==='sea' || definition.range>1 ? 'ranged' : 'melee';
}

// Wounds scale base strength. Earned rank then adds its flat attack bonus.
export function currentAttackStrength(unit,definition,state) {
  const maxHp=unit.maxHp ?? definition.maxHp;
  return Math.round(definition.strength*(0.75+0.25*(unit.hp??maxHp)/maxHp))+(unitRank(state,unit,definition)?.attack || 0);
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

export const captureOrderHint='Finish the capture with a ground unit such as Militia.';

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
    if(forecast.capture)return 'A surviving ground melee attacker defeats the last guard and occupies the city in this assault.';
    if(forecast.defeated)return 'This attack removes the guard. A ground melee unit that can occupy cities must take the city.';
    return 'The city stays at 1 HP. This strike hits the defending combat unit.';
  }
  if(forecast.siegeStage==='occupation')return 'No armed garrison remains. A capture-capable ground melee unit can enter without retaliation.';
  if(forecast.siegeStage==='city' && forecast.garrisonType)return 'This strike hits the city first. Each garrison unit loses 25% of the HP actually lost by the city. At 1 city HP, attack the surviving guard directly.';
  if(forecast.defenderType==='city' && forecast.cityGarrison?.length)
    return forecast.capture?'On capture, the city garrison is defeated and removed.':'Each garrison unit loses 25% of the HP lost by the city, rounded to the nearest whole point.';
  if(forecast.defenderType==='city' && !definition.captures)return 'This unit can weaken a city down to 1 HP.';
  return '';
}

// A teammate may change a siege while the confirmation dialog is open.
export function siegeQuote(forecast) {
  if(!Array.isArray(forecast?.cityGarrison))return forecast?.warSupportQuote;
  return JSON.stringify([forecast.siegeCity,forecast.siegeStage,forecast.cityHpAfter,forecast.garrisonType,forecast.garrisonHp,forecast.defenderId,forecast.defenderHpBefore,forecast.defenderHpAfterHit,
    forecast.attackerHpAfter,forecast.capture,forecast.cityGarrison.map(g=>JSON.stringify([g.id,g.seat,g.type,g.hpBefore,g.hpAfter])).sort()]);
}
