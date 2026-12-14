import {mkdirSync, writeFileSync, appendFileSync, readdirSync, readFileSync} from 'node:fs';
import {join} from 'node:path';
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {schedule} from './config.mjs';
import {play} from './game.mjs';
import {Meter,estimate,money} from './pricing.mjs';
import {createProvider} from './providers.mjs';

// Archives may have neither Git metadata nor a Git executable.
function revision() {
  try {
    return execFileSync('git',['rev-parse','--verify','HEAD'],{
      cwd:new URL('../',import.meta.url),encoding:'utf8',stdio:['ignore','pipe','ignore'],timeout:2000
    }).trim();
  } catch {
    return null;
  }
}
export const writeJSON=(dir,name,data)=>writeFileSync(join(dir,name),JSON.stringify(data,null,2)+'\n');
export function engineDigest(){
  const dir=new URL('../docs/',import.meta.url);
  const h=createHash('sha256');
  for(const file of readdirSync(dir).filter(f=>f.endsWith('.js')).sort()){
    h.update(file+'\n').update(readFileSync(new URL(file,dir),'utf8').replaceAll('\r\n','\n'));
  }
  return h.digest('hex');
}
export async function run(c,{progress=()=>{},factory=createProvider}={}) {
  if(!['live','mock'].includes(c.mode))throw Error('Cannot run in this mode');
  const providers=new Map(), meter=new Meter(c), plan=estimate(c);
  if(c.mode==='live'){
    if(!c.allowPaid || !(c.budgetUSD>0) || !Number.isSafeInteger(c.maxCalls) || c.maxCalls<1)throw Error('Paid run not enabled');
    if(plan.estimateUSD>c.budgetUSD || plan.calls>c.maxCalls)
      throw Error('The forecast exceeds your limits. Reduce the schedule first.');
    for(const route of c.routes)for(const model of c.models){
      providers.set(route+'/'+model.id,factory({route,model,maxOutputTokens:c.maxOutputTokens,timeoutMs:c.timeoutMs}));
    }
  }
  const dir=c.dir??join('benchmark-runs',c.mode+'-'+new Date().toISOString().replace(/[:.]/g,'-'));
  mkdirSync(join(dir,'..'),{recursive:true});
  mkdirSync(dir);
  writeJSON(dir,'manifest.json',{config:c,plan,source:revision(),engine:engineDigest(),node:process.version});
  for(const file of ['actions.jsonl','games.jsonl'])writeFileSync(join(dir,file),'');
  const log=(file,row)=>appendFileSync(join(dir,file),JSON.stringify(row)+'\n');
  let n=0;
  for(const job of schedule(c)){
    const game=await play(c,job,{meter,providers,onEvent:e=>log('actions.jsonl',e)});
    log('games.jsonl',game);
    progress(game,++n,plan.games,dir);
    if(meter.stopped)break;
  }
  writeJSON(dir,'status.json',{stopped:meter.stopped,providerRequests:meter.calls,
    budgetMeterUSD:money(meter.used),gamesLogged:n,plannedGames:plan.games});
  return dir;
}
