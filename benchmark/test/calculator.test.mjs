import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,rmSync,readFileSync} from 'node:fs';
import {join} from 'node:path';
import {tmpdir} from 'node:os';
import {runInNewContext} from 'node:vm';
import {parseConfig} from '../config.mjs';
import {estimate,compareRates} from '../pricing.mjs';
import {writeCalculator} from '../calculator.mjs';

test('offline HTML compares the same trace at three tariffs, supports input, invalid state, toggles and reset',t=>{
  const dir=mkdtempSync(join(tmpdir(),'cc-estimate-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  const file=join(dir,'budget.html');
  const c=parseConfig(['mock']);
  const rows=c.models.map(m=>({model:m.id,route:'native',attempts:100,inputTokens:40000,outputTokens:300,
    unknownUsage:0,estimateUSD:0,gamesLogged:16,finished:16,wins:4,gamesForWins:16,legalRate:1,winRate:.25}));
  const tariffComparison=compareRates(c,rows);
  assert.equal(tariffComparison.projections[0].forecastUSD,.03592);
  assert.equal(tariffComparison.projections[0].forecastUSD,tariffComparison.projections[1].forecastUSD);
  assert.ok(tariffComparison.projections[2].forecastUSD<tariffComparison.projections[1].forecastUSD);
  writeCalculator(file,c,{rows,mode:'mock',attempts:400,legal:400,estimateUSD:.031,tariffComparison},estimate(c));
  const html=readFileSync(file,'utf8');
  assert.doesNotMatch(html,/<script[^>]+src|<iframe|fetch\s*\(/i);
  assert.match(html,/400 次决策/);
  const inputs=[...html.matchAll(/type="number"[^>]* value="(\d+)"/g)].map(m=>({
    value:+m[1],defaultValue:+m[1],validity:{valid:true},get valueAsNumber(){return +this.value}
  }));
  const checks=[...html.matchAll(/type="checkbox"([^>]*)>/g)].map(m=>({
    checked:m[1].includes('checked'),defaultChecked:m[1].includes('checked')
  }));
  const els=Object.fromEntries([...html.matchAll(/ id="([a-z0-9-]+)"/g)].map(m=>[m[1],{}]));
  let reset,paint;
  els.reset.addEventListener=(_,fn)=>{reset=fn};
  const document={getElementById:id=>els[id],querySelectorAll:q=>q.includes('checkbox')?checks:inputs,addEventListener:(_,fn)=>{paint=fn}};
  runInNewContext(html.match(/<script>([\s\S]+?)<\/script>/)[1],{document},{timeout:2000});
  assert.equal(els.total.textContent,'$11.05');
  checks.forEach(x=>x.checked=true);paint();assert.equal(els.total.textContent,'$29.507');
  inputs[0].value=2;paint();assert.equal(els.total.textContent,'$14.753');
  inputs[0].validity.valid=false;paint();assert.equal(els.total.textContent,'—');
  inputs[0].validity.valid=true;reset();assert.equal(els.total.textContent,'$11.05');
});
