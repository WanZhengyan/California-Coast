import {join} from 'node:path';
import {parseConfig,usage} from './config.mjs';
import {estimate} from './pricing.mjs';
import {run} from './run.mjs';
import {readJSON,writeReport} from './report.mjs';
import {replay} from './replay.mjs';

async function main(){
  const c=parseConfig(process.argv.slice(2));
  if(c.mode==='help')return console.log(usage);
  if(c.mode==='replay'){
    console.log('Replayed from orders using local rules.',await replay(c.dir));
    return;
  }
  const p=estimate(c);
  console.log(`Price snapshot ${p.priceDate} | ${c.rules} | ${p.games} games | ${c.seeds.length} seeds | ${c.models.length} seats`);
  console.log(`Assumes ${p.forecast.rounds} rounds, ${p.forecast.calls} calls/seat/round, ${p.forecast.input} input and ${p.forecast.output} output tokens/call.`);
  console.table(p.rows);
  for(const route of c.routes){
    const subtotal=p.rows.filter(r=>r.route===route).reduce((s,r)=>s+r.estimateUSD,0);
    console.log(route+' $'+subtotal.toFixed(5));
  }
  console.log(`${p.calls} expected requests: $${p.estimateUSD.toFixed(5)} total. Heavy scenario: $${p.heavyUSD.toFixed(5)} at the same input length, all ${p.maxRequests} attempts and maximum output. Neither is a hard price cap.`);
  if(c.mode==='estimate')return console.log('Estimate only. No network or model charges.');
  if(c.mode==='mock')console.log('OFFLINE CONTROL: identical governor policy for every label. No network or charges.');
  else console.log(`LIVE: limits for this run are ${c.maxCalls} calls and $${c.budgetUSD} estimated spend.`);

  const dir=await run(c,{progress(g,n,total,path){
    if(n===1)console.log('Output:',path);
    console.log(`[${n}/${total}] ${g.gameId} ${g.reason??g.status} (${g.rounds} rounds, ${g.attempts} calls, ${g.forced} forced)`);
  }});
  const report=await writeReport(dir);
  console.table(report.rows.map(({route,model,gamesForWins,wins,winRate,attempts,legalRate,forced,estimateUSD,reportedUSD})=>
    ({route,model,gamesForWins,wins,winRate,attempts,legalRate,forced,estimateUSD,reportedUSD})));
  if(report.tariffComparison){
    console.log('Same offline volume, repriced. forecastUSD uses '+c.forecast.output+' output tokens per attempt.');
    console.table(report.tariffComparison.projections);
  }
  console.log('Results:',join(dir,'budget.html'),join(dir,'report.md'),join(dir,'summary.csv'),join(dir,'summary.json'));
  if(c.mode==='mock')console.log('These are offline controls. Actual provider cost: $0.');
  const {stopped}=readJSON(dir,'status.json');
  if(stopped){console.error('Stopped:',stopped);process.exitCode=2}
}

main().catch(e=>{console.error(e.message);process.exitCode=1});
