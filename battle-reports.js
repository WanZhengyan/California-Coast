import {observedRank} from './combat-training.js';
import {getVisibleTiles} from './vision.js';

const historyLimit = 48;

function combatant(state,kind,piece,hpAfter) {
  return {
    kind, seat:piece.seat ?? null, type:piece.type ?? 'city', tile:piece.tile,
    hpBefore:piece.hp, hpAfter,
    ...(kind==='unit' && observedRank(state,piece)),
    ...(kind === 'city' ? {name:piece.name} : {})
  };
}

// Capture what the seats witnessed before a death or conquest changes their sight.
export function prepareBattle(state, attacker, target, result, details = {}) {
  const source = combatant(state,details.attackerKind ?? (attacker.seat == null ? 'wild' : 'unit'), attacker, result.attackerHpAfter);
  const victim = combatant(state,result.defenderType, target, result.defenderHpAfterHit);
  const outcome = details.outcome ?? (result.capture ? 'captured' : result.defeated ? 'destroyed' : 'hit');
  const siege=details.siegeStage ? {siegeStage:details.siegeStage,cityName:details.cityName,citySeat:details.citySeat} : {};
  const garrisonHits=result.cityGarrison?.map(({seat,type,hpBefore,hpAfter})=>({seat,type,hpBefore,hpAfter}));
  const witnesses = [];
  for (let seat = 0; seat < state.players.length; seat++) {
    const visible = getVisibleTiles(state, seat);
    if (seat === source.seat || seat === victim.seat || result.cityGarrison?.some(g=>g.seat===seat) || visible.has(victim.tile)) {
      witnesses.push({seat, sawOrigin:seat === source.seat || visible.has(source.tile)});
    }
  }
  return function recordResult() {
    if (Array.isArray(state.spectatorReports)) {
      const id=(state.spectatorReports.at(-1)?.id || 0)+1;
      state.spectatorReports=[...state.spectatorReports.slice(1-historyLimit),{id,round:state.round,
        attacker:source,target:victim,outcome,...siege,...(garrisonHits?.length && {garrisonHits}),damage:result.damage,retaliation:result.retaliation,
        attackerLost:Boolean(result.attackerDefeated),targetLost:Boolean(result.defeated)}];
    }
    const journals = [...(state.battleReports || [])];
    for (const {seat, sawOrigin} of witnesses) {
      let observedAttacker = {kind:'unknown'};
      if (sawOrigin) observedAttacker = source;
      else if (result.advances && getVisibleTiles(state,seat).has(victim.tile)) {
        // The capturing unit can cross a long bridge out of fog. Only its arrival was visible.
        observedAttacker = {kind:source.kind, seat:source.seat, type:source.type, hpAfter:source.hpAfter,
          ...(source.serviceLevel && {serviceLevel:source.serviceLevel})};
      }
      const previous = journals[seat] || [];
      const report = {
        id:(previous.at(-1)?.id ?? 0) + 1, round:state.round,
        attacker:observedAttacker, target:victim,...siege,
        damage:result.damage, retaliation:sawOrigin ? result.retaliation : null, outcome,
        attackerLost:sawOrigin && Boolean(result.attackerDefeated), targetLost:Boolean(result.defeated)
      };
      if (sawOrigin && result.attackMode) report.attackMode=result.attackMode;
      if (garrisonHits?.length) {
        report.garrisonHits=garrisonHits;
        if(result.capture)report.garrisonLost=result.cityGarrison.map(({seat,type})=>({seat,type}));
      }
      if (details.garrison) report.garrison = details.garrison;
      if (details.loot != null && seat === victim.seat) report.loot = details.loot;
      // Gaps in a shared sequence would disclose battles elsewhere on the map.
      journals[seat] = [...previous.slice(1 - historyLimit), report];
    }
    state.battleReports = journals;
  };
}
