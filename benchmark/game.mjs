import {createHash} from 'node:crypto';
import {createGame,campaignView,applyAction} from '../docs/rules.js';
import {governorCaptureOrder} from '../docs/city-capture.js';
import {Stop} from './pricing.mjs';
import {makeStrategy} from './strategy.mjs';

export const hash=state=>createHash('sha256').update(JSON.stringify(state)).digest('hex');

export function opening(c,job) {
  const players=job.seats.map((_,i)=>({name:'Seat '+i,bot:false}));
  return createGame(players,c.map,{seed:job.seed,drawInitiative:true,simultaneousTeams:false,
    legacyVictory:c.rules==='civic',victoryMode:'standard'});
}

// Never award a win on a time limit. Separate engine-accepted selections
// from neutral forced passes, including when a capture must first be resolved.
export async function play(c,job,{meter,providers,onEvent=()=>{},mockChoice}) {
  let state=opening(c,job);
  const initialHash=hash(state), firstSeat=state.turn;
  const factions=state.players.map(p=>p.faction);
  const {route,gameId,seats,seed}=job;
  let meta;
  const agents=seats.map(id=>{
    const complete=providers?.get(route+'/'+id);
    if(c.mode==='live' && !complete)throw Error('Missing transport for '+id);
    return makeStrategy({model:c.models.find(m=>m.id===id),route,seed,meter,
      complete,mockChoice:mockChoice?.get(id),onAttempt:e=>{meta=e},faultEvery:c.faultEvery});
  });
  let status='round_limit',stopReason=null,attempts=0,forced=0,seq=0;
  try {
    while(state.phase==='playing' && state.round<=c.rounds){
      const {turn:seat,round}=state,model=seats[seat];
      const base={gameId,route,seed,model,seat,round};
      let rejected=null,used=0,forceReason=null;
      while(state.phase==='playing' && state.turn===seat && state.round===round) {
        if(forceReason || used>=c.turnLimit){
          const action=governorCaptureOrder(campaignView(state,seat),seat) || {type:'end'};
          state=applyAction(state,seat,action);
          forced++;
          onEvent({...base,seq:++seq,kind:'forced',reason:forceReason??'turn_limit',action});
          continue;
        }
        const view=campaignView(state,seat);
        // Protect the authority from nested objects shared by campaignView.
        const context={seat,name:view.players[seat].name,rejected,cityOrderLimit:1};
        const action=await agents[seat](structuredClone(view),context);
        used++;attempts++;
        let error=meta.error??null;
        let reason=null;
        if(!error){
          try{state=applyAction(state,seat,action)}
          catch(e){
            if(e.constructor!==Error)throw e;
            error='engine_rejected';
            reason=e.message;
          }
        }
        onEvent({...base,seq:++seq,kind:'attempt',retry:!!rejected,...meta,error,
          legal:!error,action,...(reason && {reason})});
        if(meter.stopped && state.phase==='playing')throw new Stop(meter.stopped);
        if(!error){rejected=null;continue}
        if(rejected)forceReason='two_failures';
        rejected={action,reason:reason??error};
      }
    }
    if(state.phase==='finished')status='finished';
  } catch(e) {
    if(!(e instanceof Stop))throw e;
    status='stopped'; stopReason=e.message;
  }
  return {...job,firstSeat,factions,initialHash,finalHash:hash(state),attempts,forced,
    status,stopReason,rounds:Math.min(state.round,c.rounds),reason:state.victoryReason??null,
    winners:state.winners.map(i=>seats[i]),scores:state.players.map(p=>p.score)};
}
