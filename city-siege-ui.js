import {cityLossHint} from './attack-mode.js';
import {sameTeam} from './teams.js';
import {defenseProfile} from './fortifications.js';
import {getCityGarrison,UNIT_TYPES} from './rules.js';
import {cityRecoveryStatus} from './city-capture.js';
import {translate} from './i18n.js';

// Forecast losses are already capped at each unit's remaining health.
export function cityOccupantLoss(hit,lang='en'){
  const zh=lang==='zh-CN',name=translate(UNIT_TYPES[hit.type].name,lang);
  const loss=hit.hpBefore-hit.hpAfter;
  const hp=hit.hpBefore+' → '+hit.hpAfter+(zh?' 生命':' HP');
  const outcome=hit.hpAfter===0 ? (zh?' · 阵亡':' · defeated') : '';
  return name+' · '+hp+(loss?' (−'+loss+')':'')+outcome;
}

export function citySiegeReadout(state,city,lang='en') {
  if(!city || (state.intel && !state.intel.visible?.includes(city.tile)))return [];
  const zh=lang==='zh-CN', lines=[];
  if(Number.isInteger(city.occupiedBy)){
    lines.push(zh?'占领方正在决定城市去留。':'The occupier is deciding this city’s fate.');
    return lines;
  }
  const defenses=defenseProfile(city.buildings) || defenseProfile(state.board?.[city.tile]?.visibleBuildings);
  if(city.hp>0 && defenses){
    const name=translate(defenses.name,lang);
    lines.push(zh ? name+' · 城市减伤 '+defenses.guard+'，近战反击伤害 +'+defenses.counter+'。' :
      name+' · Blocks '+defenses.guard+' damage per hit and adds '+defenses.counter+' melee counterdamage.');
  }
  const guard=getCityGarrison(state,city);
  if(city.hp>0 && guard){
    const def=UNIT_TYPES[guard.unit.type],name=translate(def.name,lang);
    const hp=guard.unit.hp+'/'+(guard.unit.maxHp || def.maxHp);
    lines.push(zh?'驻军 · '+name+'，基础战力 '+def.strength+'，生命 '+hp+'。城防 +'+guard.defense+'，近战反击 +'+guard.retaliation+'。':
      'Garrison · '+name+' · '+def.strength+' base strength · '+hp+' HP. City defense +'+guard.defense+', melee retaliation +'+guard.retaliation+'.');
  }
  if(city.hp===0){
    const occupant=guard?.unit || state.units.find(unit=>unit.tile===city.tile && unit.hp>0);
    const friendly=sameTeam(state,city.seat,state.intel?.seat);
    if(friendly){
      lines.push(occupant ?
        (zh?'城防已归零。敌人可以按野战规则攻击城内单位。守住市中心，阻止敌军进城。':
          'At 0 HP, units inside fight without city protection. Hold the center to prevent occupation.') :
        (zh?'城防已归零。敌方战斗单位一旦进城即可占领。派兵守住市中心。':
          'At 0 HP, enemy troops can take this empty city by entering it. Move a defender into the center.'));
    }else if(occupant){
      const name=translate(UNIT_TYPES[occupant.type].name,lang);
      lines.push(zh?'城防已归零。可按野战规则攻击城内的'+name+'。消灭全部守方单位后，战斗单位进城才能占领。':
        'At 0 HP, the city no longer protects the '+name+'. Defeat all units inside, then enter with a combat unit to capture it.');
    }else lines.push(zh?'城市生命已归零，城内无单位。战斗单位移入即可占领，耗尽剩余移动力。':
      'At 0 HP, this city is empty. Move a combat unit inside to capture it. Entry spends all remaining movement.');
  }else if(city.hp===1)lines.push(zh?'远程攻击可将城市从 1 血打到 0 血，归属不变。这一击的连带伤害四舍五入为 0。':
    'At 1 HP, a ranged strike will bring the city to 0 HP without changing ownership. Damage to units inside rounds to zero.');
  else if(guard || state.units.some(unit=>unit.tile===city.tile && unit.hp>0))
    lines.push(translate(cityLossHint,lang));
  if(city.hp>=city.maxHp && !city.occupationHarvests)return lines;
  const recovery=cityRecoveryStatus(city);
  if(!recovery)return lines;
  const {blockedHarvests:n,healingPerHarvest:rate,nextHealingHarvest:when}=recovery;
  const gain=Math.min(rate,city.maxHp-city.hp);
  if(n)lines.push(zh?'接下来 '+n+' 次城市所属方收获不会回血，第 '+when+' 次收获恢复 '+gain+' 生命。':
    'Recovery paused for '+n+' more owner '+(n===1?'harvest':'harvests')+'. Next repair: +'+gain+' HP on harvest '+when+'.');
  else lines.push(zh?'所属方下次收获恢复 '+gain+' 生命（每次最多 '+rate+'）。':
    'Next owner harvest: +'+gain+' HP (up to '+rate+' per harvest).');
  return lines;
}
