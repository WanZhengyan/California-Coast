import {getResearchOptions} from './rules.js';
import {TECHS} from './progression.js';
import {CIVILIZATIONS} from './civilizations.js';
import {getLanguage} from './i18n.js';
import {modeDetails,modeLabels,traitLine} from './campaign-choices.js';
import {allowsConquest,allowsScience,scienceProgress} from './victory-rules.js';
import {sameTeam,teamLabel} from './teams.js';

const text=value=>'<span>'+value+'</span>';
function metric(name,value) {
  return '<li class="victory-metric">'+text(name)+'<strong>'+value+'</strong></li>';
}

export function historicalConquestResult(state) {
  return state?.phase==='finished' && ['domination','survival'].includes(state.victoryReason);
}

// A missing signal (including an older room service) is not evidence of
// progress. Never infer it from an era, a score or another player's research.
export function rivalScienceAlert(state,seat,lang=getLanguage()) {
  const intel=state?.intel;
  if(intel?.seat!==seat || !Number.isInteger(seat) || !intel?.scienceRivals?.length ||
     state.phase!=='playing' || !allowsScience(state) || state.practice || state.players[seat]?.eliminated)return null;
  const seats=(intel.diplomacy || []).filter(row=>row.relation==='rival' && !row.eliminated &&
    intel.scienceRivals.includes(row.seat) && !sameTeam(state,seat,row.seat) &&
    state.players[row.seat] && !state.players[row.seat].eliminated).map(row=>row.seat);
  if(!seats.length)return null;
  const zh=lang==='zh-CN';
  const names=seats.map(i=>CIVILIZATIONS[state.players[i].faction][zh?'nameZh':'name']).join(zh?'、':' · ');
  return {seats,label:zh?'对手 4/5':'Rival 4/5',
    title:zh?names+'已完成 4/5 项未来科技，再完成「星际导航」即获胜。':
      names+' · 4/5 Future technologies complete. Interstellar Navigation wins the game.'};
}

export function victoryPanel(state,seat,escape) {
  const finished=state.phase==='finished';
  const winners=state.winners || [];
  const own=state.players[seat];
  let html='<p class="modal-kicker">'+modeLabels[state.victoryMode]+'</p>';
  if(finished){
    const names=state.teams ? [...new Set(winners.map(i=>state.teams[i]))].map(teamLabel)
      : winners.map(i=>CIVILIZATIONS[state.players[i].faction].name);
    const cause={science:state.scienceVictoryMethod==='future'?'The winning side completed Interstellar Navigation.':'The winning side completed the Orbital Survey.',conquest:'Every civilization outside the winning team was eliminated.',domination:'The winning side controls every original capital.',survival:'The winning side is the last surviving side.'};
    html+='<section class="victory-result"><h3>'+(winners.includes(seat)?'Victory':'Campaign ended')+'</h3><p>'+
      names.map(text).join(' · ')+'</p><p>'+cause[state.victoryReason]+'</p></section>';
  }else{
    html+='<p class="modal-copy">'+(state.practice ? modeDetails.science : modeDetails[state.victoryMode])+'</p>';
    const alert=rivalScienceAlert(state,seat);
    if(alert)html+='<section class="victory-result" translate="no"><h3>'+
      (getLanguage()==='zh-CN'?'科技胜利预警':'Rival science alert')+'</h3><p>'+escape(alert.title)+'</p></section>';
  }
  if(allowsConquest(state)){
    html+='<h3 class="journal-heading">Conquest</h3>';
    if(historicalConquestResult(state)) {
      const controlled=state.cities.filter(c=>Number.isInteger(c.originalSeat) && sameTeam(state,seat,c.seat)).length;
      html+='<ul class="victory-metrics">'+metric('Original capitals confirmed under your control',controlled)+'</ul>'+
        '<p class="modal-muted">The chart counts only capitals visible to your side.</p>';
    } else {
      const rivals=state.players.filter((_,other)=>!sameTeam(state,seat,other));
      const eliminated=rivals.filter(player=>player.eliminated).length;
      html+='<ul class="victory-metrics">'+metric('Opposing civilizations remaining',rivals.length-eliminated)+
        metric('Opposing civilizations eliminated',eliminated)+'</ul>'+
        '<p class="modal-muted">A civilization survives while it has a city or a settler.</p>';
    }
  }
  if(allowsScience(state)){
    const p=scienceProgress(state,seat);
    if(p){
      const historical=finished && state.futureCouncil!==1 && state.scienceVictoryMethod!=='future';
      html+='<h3 class="journal-heading">Science victory</h3><ul class="victory-metrics">';
      if(historical){
        html+=metric('Rocketry',text(p.hasRocketry?'Complete':'Pending'))+metric('Orbital Survey',p.production+' / '+p.required)+'</ul>';
      } else {
        html+=metric('Future discoveries',p.completedFuture+' / '+p.futureRequired)+
          metric('Rocketry',text(p.hasRocketry?'Complete':'Pending'))+
          p.future.map(project=>metric(TECHS[project.id].name,project.complete ? text('Complete') : project.cost+' '+text('science'))).join('')+'</ul>';
        if(!finished){
          if(p.hasRocketry && p.nextFuture){
            const next=getResearchOptions(state,seat).find(option=>option.item===p.nextFuture);
            html+='<p class="modal-muted">'+text('Next discovery')+' · '+text(next.label)+'</p><ul class="victory-metrics">'+
              metric('Science still needed',next.remaining)+metric('Estimated turns at current income',next.turns ?? '—')+'</ul>';
          }else if(!p.hasRocketry)html+='<p class="modal-muted">Research Radio Networks and Motorization to unlock Rocketry.</p>';
          html+='<button type="button" class="modal-secondary" data-act="plan-future">Plan the science victory route</button>';
          if(p.cityName)html+='<p class="modal-muted">'+text('Legacy Orbital Survey')+' · <span translate="no">'+escape(p.cityName)+'</span> · '+
            p.production+' / '+p.required+' · '+text('Completing the survey grants 60 science.')+'</p>';
        }
      }
    }
  }
  if(state.civilizationTraits===1 && own) {
    const civ=CIVILIZATIONS[own.faction];
    html+='<h3 class="journal-heading">Your civilization</h3><strong>'+civ.name+'</strong>'+traitLine(civ);
  }
  return html;
}
