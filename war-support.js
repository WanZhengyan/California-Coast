import {getTeamId} from './teams.js';
import {seatMayOrder} from './team-turns.js';
import {influenceCost} from './influence-cost.js';

const LIMIT=3, RECOVERY=2;
const penalty=support=>Math.max(0,-support)*5;
const warKey=(a,b)=>a<b?a+'-'+b:b+'-'+a;

function front(state,seat,target) {
  const own=getTeamId(state,seat),enemy=getTeamId(state,target);
  if(state.warSupportRules!==1 || own===null || enemy===null || own===enemy)return null;
  const key=warKey(own,enemy),sign=own<enemy?1:-1;
  const war=state.wars?.[key];
  return {own,key,sign,war,support:war?war.balance*sign || 0:0};
}

// During an attack preview, model the exact first-strike penalty before committing a new war.
export function battleSupport(state,seat,target) {
  if(state.warSupportRules!==1 || !Number.isInteger(target))return {attack:0,counter:0};
  // City batteries and private bot policies can calculate their forecast on the projection.
  const report=state.intel?.diplomacy?.find(row=>row.seat===target)?.warSupport;
  const pair=front(state,seat,target);
  if(!pair)return {attack:0,counter:0};
  const support=report ? (report.active?report.support:-1) : pair.war?pair.support:-1;
  return {attack:penalty(support),counter:penalty(-support)};
}
export const supportedDamage=(amount,percent)=>amount>0?Math.max(1,Math.round(amount*(100-percent)/100)):0;

// A declaration identifies its participants to both teams without revealing positions.
function introduceOpponents(state,seat,target) {
  const speakers=state.players.map((_,member)=>getTeamId(state,member)===getTeamId(state,seat)?target:
    getTeamId(state,member)===getTeamId(state,target)?seat:null);
  state.contacts=speakers.map((speaker,member)=>{
    const previous=state.contacts?.[member] || {};
    return speaker===null || previous[speaker]?previous:{...previous,[speaker]:{firstMetRound:state.round}};
  });
}
export function openHostilities(state,seat,target) {
  const pair=front(state,seat,target);
  if(pair && !pair.war){
    introduceOpponents(state,seat,target);
    state.wars={...state.wars,[pair.key]:{balance:-pair.sign}};
  }
}

export function warOffer(state,seat,target,contacted) {
  const pair=front(state,seat,target);
  if(!pair || !contacted)return null;
  const {war,own,support}=pair;
  const cost=influenceCost(state.players[seat],8),nextRound=war?.recovery?.[own] || 0;
  const after=war?Math.min(LIMIT,support+1):0;
  let reason='';
  if(state.phase!=='playing')reason='The campaign has ended.';
  else if(state.players[target].eliminated)reason='This civilization has been eliminated.';
  else if(!seatMayOrder(state,seat) || state.players[seat].eliminated)reason='Wait for your turn.';
  else if(support>=LIMIT)reason='War support is at its limit.';
  else if(state.round<nextRound)reason='Rally again in round '+nextRound+'.';
  else if(state.players[seat].influence<cost)reason='You need '+cost+' influence.';
  return {active:!!war,support,after,penalty:penalty(support),afterPenalty:penalty(after),rivalPenalty:penalty(-support),rivalAfterPenalty:penalty(-after),
    cost,nextRound,enabled:!reason,reason};
}

export function fundWar(state,seat,action,contacted) {
  const offer=warOffer(state,seat,action.target,contacted);
  if(!offer)throw new Error('Choose a contacted rival.');
  if(offer.active!==(action.type==='rallySupport'))throw new Error('The war status changed. Review the diplomacy panel.');
  if(!offer.enabled)throw new Error(offer.reason);
  const pair=front(state,seat,action.target);
  if(!offer.active)introduceOpponents(state,seat,action.target);
  const recovery={...pair.war?.recovery,[pair.own]:state.round+RECOVERY};
  state.wars={...state.wars,[pair.key]:{balance:offer.after*pair.sign || 0,recovery}};
  state.players[seat].influence-=offer.cost;
}

export function proposeWarSupport(rows) {
  const rival=rows.filter(row=>row.warSupport?.enabled && row.warSupport.active && row.warSupport.support<0)
    .sort((a,b)=>a.warSupport.support-b.warSupport.support)[0];
  return rival?{type:'rallySupport',target:rival.seat}:null;
}
