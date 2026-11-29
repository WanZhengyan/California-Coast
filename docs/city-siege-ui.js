import {defenseProfile} from './fortifications.js';
import {getCityGarrison,UNIT_TYPES} from './rules.js';
import {cityRecoveryStatus} from './city-capture.js';
import {translate} from './i18n.js';

export function citySiegeReadout(state,city,lang='en') {
  if(!city || (state.intel && !state.intel.visible?.includes(city.tile)))return [];
  const zh=lang==='zh-CN', lines=[];
  if(Number.isInteger(city.occupiedBy)){
    lines.push(zh?'占领方正在决定城市去留。':'The occupier is deciding this city’s fate.');
    return lines;
  }
  const defenses=defenseProfile(city.buildings) || defenseProfile(state.board?.[city.tile]?.visibleBuildings);
  if(defenses){
    const name=translate(defenses.name,lang);
    lines.push(zh ? name+' · 城市减伤 '+defenses.guard+'，近战反击伤害 +'+defenses.counter+'。' :
      name+' · Blocks '+defenses.guard+' damage per hit and adds '+defenses.counter+' melee counterdamage.');
  }
  const guard=getCityGarrison(state,city);
  if(guard){
    const name=translate(UNIT_TYPES[guard.unit.type].name,lang);
    lines.push(zh?'驻军 · '+name+'。城市减伤 '+guard.defense+'，近战反击伤害 +'+guard.retaliation+'。':
      'Garrison · '+name+'. Blocks '+guard.defense+' damage to the city and adds '+guard.retaliation+' melee counterdamage.');
  }
  if(city.hp<=1)lines.push(guard ?
    (zh?'城市剩 1 生命。下一击打驻军。可占城的地面近战单位若在击败最后一支驻军后存活，即可占领。':
      'At 1 HP, the next attack hits the garrison. A surviving ground melee unit that can occupy cities takes this one if it defeats the last guard.') :
    (zh?'城市剩 1 生命，且无作战驻军。用民兵等可占城的地面近战单位发动攻击即可占领，城市不会反击。':
      'At 1 HP with no defending combat unit. A capture-capable ground melee unit such as Militia can enter without retaliation.'));
  if(city.hp>=city.maxHp && !city.occupationHarvests)return lines;
  const recovery=cityRecoveryStatus(city);
  if(!recovery)return lines;
  const {blockedHarvests:n,healingPerHarvest:rate,nextHealingHarvest:when}=recovery;
  const gain=Math.min(rate,city.maxHp-city.hp);
  if(n)lines.push(zh?'争夺期 · 接下来 '+n+' 次城市所属方收获不会回血；第 '+when+' 次收获恢复 '+gain+' 生命。':
    'Recovery paused for '+n+' more owner '+(n===1?'harvest':'harvests')+'. Next repair: +'+gain+' HP on harvest '+when+'.');
  else lines.push(zh?'所属方下次收获恢复 '+gain+' 生命（每次最多 '+rate+'）。':
    'Next owner harvest: +'+gain+' HP (up to '+rate+' per harvest).');
  return lines;
}
