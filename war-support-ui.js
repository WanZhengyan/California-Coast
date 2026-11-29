const signed=n=>n>0?'+'+n:String(n);

export function warSupportCopy(offer,lang) {
  const L=(en,zh)=>lang==='zh-CN'?zh:en;
  const button=offer.active?L('Rally war support','争取战争支持度'):L('Mobilize and declare war','动员并宣战');
  const detail=offer.active
    ? L('Team support '+signed(offer.support)+' → '+signed(offer.after)+'. Your damage penalty: '+offer.penalty+'% → '+offer.afterPenalty+'%. Rival penalty: '+offer.rivalPenalty+'% → '+offer.rivalAfterPenalty+'%.',
        '己方阵营支持度 '+signed(offer.support)+' → '+signed(offer.after)+'。己方伤害减益：'+offer.penalty+'% → '+offer.afterPenalty+'%。敌方伤害减益：'+offer.rivalPenalty+'% → '+offer.rivalAfterPenalty+'%。')
    : L('No hostilities yet. A first strike opens war at −1 support (5% less damage). Mobilizing first declares war at 0 for both teams (full damage).',
        '双方尚未交战。直接先攻会以 −1 支持度开战（造成伤害降低 5%）。先动员再宣战，双方均以 0 支持度开战（伤害无减益）。');
  return {button,detail};
}

export function warSupportRulesText(lang) {
  return lang==='zh-CN'
    ? '支持度由同阵营共享，对每个敌方阵营单独计算。每两轮可争取一次支持，范围为 −3 至 +3。每个负点数使本方攻击、反击和城防炮伤害降低 5%。'
    : 'Teammates share support against each opposing team. Rally once every two rounds, from −3 to +3. Each negative point reduces attack, retaliation and battery damage by 5%.';
}
