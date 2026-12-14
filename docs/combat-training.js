export const TRAINING_XP=3;
// Thresholds are lifetime XP. A drill and a formation upgrade both preserve rank.
export const SERVICE_RANKS=[
  {level:1,xp:0,attack:0,en:'Recruit',zh:'新兵'},
  {level:2,xp:3,attack:2,en:'Private',zh:'列兵'},
  {level:3,xp:8,attack:4,en:'Private First Class',zh:'一等兵'},
  {level:4,xp:16,attack:6,en:'Corporal',zh:'下士'},
  {level:5,xp:28,attack:8,en:'Sergeant',zh:'中士'}
];
const highestRank=SERVICE_RANKS.at(-1);
const drills={
  assault:{name:'Assault training',effect:'Deal 6 additional damage when attacking.'},
  guard:{name:'Guard training',effect:'Reduce damage received by 6, including counterattacks.'}
};
function lifetimeXP(unit) {
  const earned=Number.isFinite(unit.combatXP)?Math.max(0,Math.trunc(unit.combatXP)):0;
  // Some older trained units stored only the chosen drill.
  return Math.min(highestRank.xp,Math.max(earned,Object.hasOwn(drills,unit.drill)?TRAINING_XP:0));
}

export function serviceRank(unit,legacy=false) {
  // A foreign formation's observed level is safe to display without exact XP.
  if(unit.serviceLevel)return SERVICE_RANKS[unit.serviceLevel-1] || SERVICE_RANKS[0];
  if(!legacy || (!unit.combatXP && !unit.drill))return SERVICE_RANKS[0];
  const xp=lifetimeXP(unit);
  return SERVICE_RANKS.findLast(rank=>xp>=rank.xp);
}

// Old saves awarded ranks as soon as XP crossed each threshold. Preserve
// those ranks exactly once without healing or spending any movement.
export function restoreServiceRanks(state) {
  if(state?.campaignVariety!==1 || state.manualPromotions===1)return state;
  return {...state,manualPromotions:1,units:state.units.map(unit=>{
    const rank=serviceRank(unit,true);
    return rank.level>1?{...unit,serviceLevel:rank.level}:unit;
  })};
}

// Keep pending promotions and exact XP private, even on a visible formation.
export function observedRank(state,unit) {
  if(state.campaignVariety!==1)return {};
  const rank=serviceRank(unit,state.manualPromotions!==1);
  return rank.level>1?{serviceLevel:rank.level}:{};
}

export function unitRank(state,unit,definition) {
  if (state?.campaignVariety!==1 || !unit || unit.type==='scout' || !definition?.strength) return null;
  return serviceRank(unit,state.manualPromotions!==1);
}

export function militaryTraining(state,unit,definition) {
  const rank=unitRank(state,unit,definition);
  if(!rank)return null;
  return {xp:lifetimeXP(unit),rank,next:SERVICE_RANKS[rank.level],drill:drills[unit.drill] || null};
}

export function recordExperience(state,unit,definition,finishedOpponent,wild=false) {
  const training=militaryTraining(state,unit,definition);
  if(!training || unit.hp<=0)return;
  if(state.manualPromotions!==1)unit.serviceLevel=training.rank.level;
  const cap=wild?TRAINING_XP:highestRank.xp;
  if(training.xp<cap)unit.combatXP=Math.min(cap,training.xp+1+(finishedOpponent?1:0));
}

export const PROMOTION_HEAL=50;
export function promotionOffer(training,unit) {
  if(!training?.next || training.xp<training.next.xp || unit.hp<=0)return null;
  return {level:training.next.level,attack:training.next.attack-training.rank.attack,
    hpAfter:Math.min(unit.maxHp,unit.hp+PROMOTION_HEAL)};
}

export function promoteUnit(state,unit,definition) {
  const offer=promotionOffer(militaryTraining(state,unit,definition),unit);
  if(!offer || !(unit.moves>=1))throw new Error('Promotion needs enough combat XP and at least 1 movement.');
  unit.serviceLevel=offer.level;
  unit.hp=offer.hpAfter;
  unit.moves=0;
}

export function rankLabel(rank,locale) {
  return locale==='zh-CN'?rank.level+' 级 · '+rank.zh:'Lv. '+rank.level+' · '+rank.en;
}

export function rankReadout(training,own,locale) {
  if(!training)return '';
  const {rank,next,xp}=training,zh=locale==='zh-CN';
  const progress=own?(next?(xp<next.xp?xp+' / '+next.xp:xp)+(zh?' 经验':' XP'):(zh?'最高军衔':'Max rank')):'';
  const bonus=rank.attack?' · +'+rank.attack+(zh?' 攻击伤害':' attack damage'):'';
  return '<div class="unit-sight" translate="no"><span>'+rankLabel(rank,locale)+bonus+'</span><strong>'+progress+'</strong></div>';
}

export const rankAttackNote=rank=>'Rank '+rank.level+' adds '+rank.attack+' attack damage.';
export function chooseDrill(state,unit,definition,id) {
  const training=militaryTraining(state,unit,definition);
  if (!training || training.xp<TRAINING_XP || training.drill || !Object.hasOwn(drills,id) || !unit.moves)
    throw new Error('Choose an untrained military unit with 3 combat XP and movement left.');
  unit.drill=id;
  unit.moves=0;
}
export function drillAttack(state,unit) {
  return state.campaignVariety===1 && unit.drill==='assault' ? 6 : 0;
}
export function drillDefense(state,unit) {
  return state.campaignVariety===1 && unit?.drill==='guard' ? 6 : 0;
}
export const attackTrainingNote='Assault training adds 6 attack damage.';
export const defenseTrainingNote='Guard training absorbs up to 6 incoming damage.';
export const counterTrainingNote='Guard training absorbs up to 6 counterdamage.';
export function promotionPanel(training,unit,disabled,locale) {
  const offer=promotionOffer(training,unit);
  if(!offer)return '';
  const zh=locale==='zh-CN',spent=!(unit.moves>=1);
  const title=zh?'免费晋升至 '+offer.level+' 级':'Promote to Lv. '+offer.level+' · Free';
  const benefit='+'+offer.attack+(zh?' 攻击 · 生命 ':' attack · HP ')+unit.hp+' → '+offer.hpAfter;
  const cost=spent?(zh?'至少需要 1 点移动力':'Needs 1 movement'):
    (zh?'耗尽剩余移动力':'Uses all remaining movement');
  return '<button type="button" class="service-commit" data-order="promote" translate="no" '+
    (disabled || spent?'disabled':'')+'><b>'+title+'</b><span>'+benefit+'</span><span>'+cost+'</span></button>';
}

export function trainingPanel(training,own,disabled) {
  if (!training || (!own && !training.drill)) return '';
  const title=training.drill ? training.drill.name : 'Combat experience';
  const summary=training.drill ? training.drill.effect :
    'Survive a battle against an armed unit or city for 1 XP. A victory grants 1 extra XP. Barbarians train units up to 3 XP.';
  const ready=own && !training.drill && training.xp>=TRAINING_XP;
  const choices=ready ? '<div>Choose one permanent drill. Training spends remaining movement.</div>'+
    Object.entries(drills).map(([id,drill])=>'<button type="button" class="service-commit" data-order="train:'+id+
      '" '+(disabled?'disabled':'')+'><b>'+drill.name+'</b><br><span>'+drill.effect+'</span></button>').join('') : '';
  return '<section class="recovery-panel"><header><span>'+title+'</span></header><div>'+summary+'</div>'+choices+'</section>';
}

export const trainingTranslations=`
Combat experience|战斗经验
Promotion needs enough combat XP and at least 1 movement.|晋升需要足够的战斗经验和至少 1 点移动力。
The unit advanced one rank.|部队晋升了一级。
Assault training|突击训练
Guard training|防护训练
Deal 6 additional damage when attacking.|主动攻击额外造成 6 点伤害。
Reduce damage received by 6, including counterattacks.|每次受到的伤害减少 6 点，也可抵消反击伤害。
Survive a battle against an armed unit or city for 1 XP. A victory grants 1 extra XP. Barbarians train units up to 3 XP.|与武装部队或城市交战并存活可得 1 点经验，击败目标再得 1 点。与蛮族交战最多升至 3 点经验。
${SERVICE_RANKS.filter(rank=>rank.attack).map(rank=>rankAttackNote(rank)+'|'+rank.level+' 级军衔增加 '+rank.attack+' 点攻击伤害。').join('\n')}
Choose one permanent drill. Training spends remaining movement.|永久选择一种训练，消耗本回合剩余移动力。
Choose an untrained military unit with 3 combat XP and movement left.|选择有 3 点战斗经验、尚未受训且仍有移动力的军事单位。
The unit completed assault training.|该单位已完成突击训练。
The unit completed guard training.|该单位已完成防护训练。
${attackTrainingNote}|突击训练使攻击伤害增加 6 点。
${defenseTrainingNote}|防护训练抵消最多 6 点来袭伤害。
${counterTrainingNote}|防护训练抵消最多 6 点反击伤害。
`;
