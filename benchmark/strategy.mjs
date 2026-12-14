import {createHash} from 'node:crypto';
import {buildDecision} from './menu.mjs';
import {promptBytes, rateFor, usd} from './pricing.mjs';

export function decode(text,length) {
  let o;
  try{o=JSON.parse(text)}catch{return {error:'invalid_json'}}
  if(!o || typeof o!=='object' || Array.isArray(o) || Object.keys(o).length!==1 ||
      !Number.isSafeInteger(o.id) || o.id<0 || o.id>=length)return {error:'invalid_id'};
  return {id:o.id};
}

// Only the two strings cross the transport boundary. Index and action mapping
// stay local, including the engine policy used as an offline control.
export function makeStrategy({model,route,complete,meter,onAttempt,mockChoice,seed=0,faultEvery=0}) {
  let sequence=0;
  return async function chooseAction(view, context) {
    const index=++sequence;
    const shuffleSeed=createHash('sha256').update([seed,context.seat,view.round,index].join('/')).digest().readUInt32BE();
    const {system,user,actions,governorIndex}=buildDecision(view,context,{shuffleSeed});
    const prompt={system,user};
    const event={promptHash:createHash('sha256').update(JSON.stringify(prompt)).digest('hex'),
      options:actions.length,requestedModel:model[route],inputTokens:null,outputTokens:null,
      reportedUSD:null,estimateUSD:null,resolvedModel:null,upstream:null,latencyMs:null};
    meter.before(model,route,prompt);
    let text;
    if(complete) {
      const start=performance.now();
      try {
        const answer=await complete(prompt);
        text=answer.text;
        const {inputTokens,outputTokens,reportedUSD,resolvedModel,upstream}=answer;
        Object.assign(event,{inputTokens,outputTokens,reportedUSD,resolvedModel,upstream});
      } catch(err) {
        event.error=/^(timeout|network|http_\d+|invalid_response)$/.test(err.code)?err.code:'provider_error';
      }
      event.latencyMs=Math.round(performance.now()-start);
    } else {
      const choice=mockChoice?.(actions,governorIndex,view.round) ?? governorIndex;
      text=JSON.stringify({id:faultEvery && index%faultEvery===0?actions.length:choice});
      event.inputTokens=Math.ceil(promptBytes(prompt)/3)+12;
      event.outputTokens=Math.ceil(Buffer.byteLength(text)/3);
    }
    event.estimateUSD=usd(rateFor(model,route),event.inputTokens,event.outputTokens);
    meter.after(event);
    const parsed=event.error?{error:event.error}:decode(text,actions.length);
    onAttempt({...event,...parsed});
    return actions[parsed.id]??null;
  };
}

// Direct --strategy entry point is intentionally offline. A room client
// expects a game action, without a telemetry wrapper.
export async function chooseAction(view,context) {
  const {actions,governorIndex}=buildDecision(view,context);
  return actions[governorIndex];
}
