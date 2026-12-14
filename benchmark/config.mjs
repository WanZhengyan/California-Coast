import {readFileSync} from 'node:fs';
import {parseArgs} from 'node:util';
import {seededRandom,shuffled} from '../docs/opening.js';
import {validMapId, MAX_ROUNDS} from '../docs/rules.js';

export const routes = ['native','litellm','openrouter'];
const integer = (value, name, low=1, high=1_000_000) => {
  const n = Number(value);
  if (!/^\d+$/.test(String(value)) || !Number.isSafeInteger(n) || n<low || n>high)
    throw Error(`Invalid ${name} (expected integer ${low}..${high})`);
  return n;
};
function list(text, transform=s=>s) {
  const values=text.split(',').map(s=>s.trim()).map(transform);
  if (values.includes('') || new Set(values).size!==values.length) throw Error('Empty or duplicate entry in '+text);
  return values;
}
export const usage=`California Coast | Node >=22.13
  node benchmark/cli.mjs estimate                         offline, default
  node benchmark/cli.mjs mock --rules civic               offline, 30-round civic rules
  node benchmark/cli.mjs mock --routes all --rounds 2     offline short check
  node benchmark/cli.mjs replay PATH_TO_RUN               offline authority replay
  node benchmark/cli.mjs live [options]                    paid, requires three explicit limits/flags
Options:
  --models gpt,claude,gemini,deepseek    2 to 8 different IDs in models.json
  --routes native                        native,litellm,openrouter or all
  --seeds 417003,417004,417005,417006    distinct uint32, one rotation block per seed
  --shuffle-seats                        permute the base order for each seed, then rotate
  --map la   --rules standard|civic      standard = conquest/science, civic = legacy
  --rounds N                             cap (standard 120, civic 30)
  --turn-limit 24   --max-output 128   --timeout-ms 30000
  --expected-rounds N   --calls-per-turn N   --input 1200   --output 16
  --out NEW_DIRECTORY                    exclusive run directory
  --fault-every N                        mock only, periodic bad id
  --allow-paid --budget-usd USD --max-calls N   live only, total for entire run`;

export function parseConfig(args) {
  const stringOpts='models routes seeds map rules rounds turn-limit max-output timeout-ms expected-rounds calls-per-turn input output out fault-every budget-usd max-calls'.split(' ');
  const {values:v,positionals:p}=parseArgs({args,allowPositionals:true, options:{
    ...Object.fromEntries(stringOpts.map(k=>[k,{type:'string'}])),
    'allow-paid':{type:'boolean'},'shuffle-seats':{type:'boolean'},help:{type:'boolean',short:'h'}
  }});
  if(v.help)return {mode:'help'};
  const mode=p[0]??'estimate';
  if(mode==='replay' && p.length===2 && !Object.keys(v).length)return {mode,dir:p[1]};
  if(p.length>1 || !['estimate','mock','live'].includes(mode))throw Error('Use estimate, mock, replay PATH or live. See --help.');
  if(mode==='estimate' && v.out!=null)throw Error('--out is for mock or live runs');
  if(mode!=='live' && (v['allow-paid']||v['max-calls']!=null||v['budget-usd']!=null))throw Error('Paid options are live-only');
  if(mode!=='mock' && v['fault-every']!=null)throw Error('Fault injection is mock-only');
  const budgetUSD=Number(v['budget-usd']);
  if(mode==='live' && !(v['allow-paid'] && Number.isFinite(budgetUSD) && budgetUSD>0 && v['max-calls']))
    throw Error('Live mode requires --allow-paid, positive --budget-usd and --max-calls');
  const catalog=JSON.parse(readFileSync(new URL('./models.json',import.meta.url),'utf8'));
  const ids=list(v.models??'gpt,claude,gemini,deepseek');
  if(ids.length<2 || ids.length>8)throw Error('Use 2–8 models');
  const selected=v.routes==='all'?routes:list(v.routes??'native');
  if(selected.some(r=>!routes.includes(r)))throw Error('Unknown route');
  const models=ids.map(id=>{
    const m=catalog.models.find(m=>m.id===id);
    if(!m || !/^[a-z0-9_-]+$/i.test(id))throw Error('Unknown model '+id);
    for(const r of selected){
      const rate=m.routeRates?.[r]??m;
      if(!m[r] || ![rate.input,rate.output,m.input,m.output].every(x=>Number.isFinite(x)&&x>0))throw Error('Check rates and ID for '+id);
    }
    return m;
  });
  const map=v.map??'la', rules=v.rules??'standard';
  if(!validMapId(map)||!['standard','civic'].includes(rules))throw Error('Invalid map or rules');
  const civic=rules==='civic';
  const seeds=list(v.seeds??'417003,417004,417005,417006',s=>integer(s,'seed',0,0xffffffff));
  const rounds=integer(v.rounds??(civic?MAX_ROUNDS:120),'rounds',1,civic?MAX_ROUNDS:1000);
  const turnLimit=integer(v['turn-limit']??24,'turn-limit',1,192);
  const maxOutputTokens=integer(v['max-output']??128,'max-output',8,4096);
  return {mode,models,priceDate:catalog.asOf,routes:selected,seeds,map,rules,rounds,turnLimit,maxOutputTokens,
    timeoutMs:integer(v['timeout-ms']??30_000,'timeout-ms',1,600_000),
    ...(v['shuffle-seats'] && {shuffleSeats:true}),
    faultEvery:integer(v['fault-every']??0,'fault-every',0),
    forecast:{
      rounds:integer(v['expected-rounds']??Math.min(civic?30:60,rounds),'expected rounds',1,rounds),
      calls:integer(v['calls-per-turn']??Math.min(civic?8:12,turnLimit),'calls per turn',1,turnLimit),
      input:integer(v.input??1200,'input'),output:integer(v.output??Math.min(16,maxOutputTokens),'output',1,maxOutputTokens)
    },
    ...(mode==='live' && {allowPaid:true,budgetUSD,maxCalls:integer(v['max-calls'],'max-calls',1,10_000_000)}),
    ...(v.out && {dir:v.out})};
}

// Same board, initiative and seat labels across routes and rotations.
export function* schedule(c) {
  const ids=c.models.map(m=>m.id);
  for(const [k,seed] of c.seeds.entries())for(let rotation=0;rotation<ids.length;rotation++){
    const order=c.shuffleSeats ? shuffled(ids,seededRandom(seed,'opponents')) : ids;
    const seats=order.slice(rotation).concat(order.slice(0,rotation));
    for(let j=0;j<c.routes.length;j++){
      const route=c.routes[(k+rotation+j)%c.routes.length];
      yield {gameId:`${route}-${seed}-${rotation}`,seed,rotation,route,seats};
    }
  }
}
