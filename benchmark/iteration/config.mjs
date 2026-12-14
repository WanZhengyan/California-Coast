import {readFileSync} from 'node:fs';
import {resolve} from 'node:path';
import {parseArgs} from 'node:util';
import {parseConfig} from '../config.mjs';
import {seededRandom, shuffled} from '../../docs/opening.js';

export const help = `California Coast | independent model cohorts
  npm run iteration                          offline forecast
  npm run iteration -- mock                  four independent offline candidates
  npm run iteration -- mock --arm both       reuse the same four elections for the ablation
  npm run iteration -- active RUN ARM COHORT
  npm run iteration -- rollback RUN ARM COHORT
  npm run iteration -- live [options]        requires explicit paid opt-in and both limits
  --arm shared|self|both   --developer CATALOG_ID|PROFILE.json   --route native|litellm|openrouter
  --agents 100   --seed 417003   --rounds 8   --turn-limit 12   --holdouts 4   --eval-rounds 12
  --out NEW_DIRECTORY   --budget-usd USD   --max-calls N   --allow-paid (live only)
  Agents per cohort must be even, 12..100. Mock limits apply to simulated usage.`;

function count(text, name, min, max) {
  const n = Number(text);
  if (!/^\d+$/.test(text) || !Number.isSafeInteger(n) || n < min || n > max)
    throw Error('Invalid ' + name);
  return n;
}

function developerProfile(value, models, route) {
  const model = models.find(m => m.id === value);
  if (model) return model;
  if (!value.endsWith('.json')) throw Error('Use a catalog ID or developer profile .json');
  const profile = JSON.parse(readFileSync(value, 'utf8'));
  // Only public model identifiers and the selected route's rates enter the manifest.
  const {vendor, input, output} = profile;
  const name = profile[route];
  if (!['openai', 'anthropic', 'google', 'deepseek'].includes(vendor) ||
      ![input,output].every(n => Number.isFinite(n) && n > 0) ||
      typeof name !== 'string' || !/^[a-z0-9_./:-]+$/i.test(name))
    throw Error('Check developer vendor, route identifier and token rates');
  return {id:'developer',vendor,[route]:name,input,output};
}

export function config(args) {
  const strings = 'arm developer route agents seed rounds turn-limit holdouts eval-rounds out budget-usd max-calls';
  const {values:v,positionals:[mode='estimate',...rest]} = parseArgs({args,allowPositionals:true,options:{
    ...Object.fromEntries(strings.split(' ').map(k=>[k,{type:'string'}])),
    'allow-paid': {type:'boolean'}, help:{type:'boolean',short:'h'}
  }});
  if (v.help) return {mode:'help'};
  if (['active','rollback'].includes(mode) && rest.length===3 && !Object.keys(v).length)
    return {mode,dir:resolve(rest[0]),arm:rest[1],cohort:rest[2]};
  if (rest.length || !['estimate','mock','live'].includes(mode)) throw Error('See iteration --help');
  if (mode!=='live' && v['allow-paid']) throw Error('Paid consent is live-only');
  const arms = v.arm==='both' ? ['shared','self'] : [v.arm ?? 'shared'];
  if (!['shared','self'].includes(arms[0])) throw Error('Invalid arm');
  if (!arms.includes('shared') && v.developer) throw Error('Self uses the cohort developer');
  if (mode==='live' && arms.includes('shared') && !v.developer) throw Error('Choose --developer for live shared development');
  const route = v.route ?? 'native';
  const {models,priceDate,routes,rounds,turnLimit} = parseConfig(['estimate','--routes',route,
    '--rounds',v.rounds??'8','--turn-limit',v['turn-limit']??'12']);
  if (routes.length!==1 || routes[0]!==route) throw Error('Use one common route');
  const agents = count(v.agents??'100','agents',12,100);
  if (agents%2) throw Error('Use an even number of agents');
  const seed = count(v.seed??'417003','seed',0,0xffffffff);
  const holdouts = count(v.holdouts??'4','holdouts',1,100);
  const evalRounds = count(v['eval-rounds']??'12','eval-rounds',1,30);
  const maxCalls = v['max-calls']==null ? undefined : count(v['max-calls'],'max calls',1,1e9);
  const budgetUSD = v['budget-usd']==null ? undefined : Number(v['budget-usd']);
  if (budgetUSD!==undefined && (!Number.isFinite(budgetUSD) || budgetUSD<=0)) throw Error('Invalid budget');
  if (mode==='live' && !(v['allow-paid'] && maxCalls && budgetUSD)) throw Error('Live requires --allow-paid, --max-calls and --budget-usd');
  if (v.out==='' || (v.out && mode==='estimate')) throw Error('Use a new output directory for mock or live');
  return {mode,arms,models,priceDate,route,agents,seed,rounds,turnLimit,holdouts,evalRounds,
    developer:developerProfile(v.developer??'gpt',models,route),allowPaid:!!v['allow-paid'],
    maxCalls,budgetUSD,...(v.out && {dir:resolve(v.out)})};
}

// Identical assignment and opposing-seat rotations in all four cohorts.
// A disjoint high-bit block reserves unseen boards even at uint32 wraparound.
export function assignment(c) {
  const agents = Array.from({length:c.agents},(_,i)=>'A'+String(i+1).padStart(3,'0'));
  const order = shuffled(agents,seededRandom(c.seed,'pairing'));
  const games = [];
  for (let i=0; i<order.length; i+=2) {
    const seed = (c.seed + i/2) >>> 0;
    const map = ['la','sf','sd'][i/2%3];
    for (const rotation of [0,1]) games.push({gameId:seed+'-'+rotation,route:c.route,seed,map,
      rotation,seats:[order[i+rotation],order[i+1-rotation]]});
  }
  const seeds = Array.from({length:c.holdouts},(_,i)=>(c.seed+0x80000000+i)>>>0);
  return {agents,games,holdout:{seeds,rounds:c.evalRounds}};
}
