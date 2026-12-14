import {config, help} from './config.mjs';
import {checkBudget, forecast} from './budget.mjs';
import {runIteration} from './run.mjs';
import {resolveActive, rollback} from './versions.mjs';

async function main() {
  const c = config(process.argv.slice(2));
  if (c.mode==='help') return console.log(help);
  if (['active','rollback'].includes(c.mode)) {
    if (c.mode==='rollback') rollback(c.dir,c.arm,c.cohort);
    return console.log(resolveActive(c.dir,c.arm,c.cohort));
  }
  const plan = forecast(c);
  checkBudget(c,plan);
  console.log(c.mode==='live' ? 'LIVE | Spending limits $'+c.budgetUSD+' / '+c.maxCalls+' requests'
    : 'OFFLINE | No provider requests or charges');
  console.log(c.arms.join(' + ')+' | '+c.models.length+' cohorts of '+c.agents+' | '+plan.games+' games');
  console.table(plan.rows);
  console.log('Forecast $'+plan.estimateUSD+' / '+plan.calls+' calls. Heavy scenario $'+plan.heavyUSD+
    ' / '+plan.maxRequests+' calls. Prices as of '+plan.priceDate+'.');
  if (c.mode==='estimate') return;
  const run = await runIteration(c,{progress:console.log});
  console.log('Provider requests',run.usage.providerRequests,'| Simulated requests',run.usage.simulatedRequests);
  console.log('Report',run.dir+'/report.md');
}

main().catch(error=>{ console.error(error.message); process.exitCode=1; });
