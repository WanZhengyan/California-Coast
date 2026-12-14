import assert from 'node:assert/strict';
import {test} from 'node:test';
import catalog from '../models.json' with {type:'json'};
import {forecast, checkBudget, Ledger} from '../iteration/budget.mjs';
import {usd} from '../pricing.mjs';

const {models} = catalog;
const developer = {...models[0], id:'developer', input:2, output:6};
const config = {mode:'mock', route:'native', models, developer, arms:['shared','self'],
  agents:100, rounds:8, turnLimit:12};
const live = {...config, mode:'live', allowPaid:true, budgetUSD:20, maxCalls:50000};
const prompt = {system:'test', user:'local fixture'};
const answer = {text:'{}', inputTokens:200, outputTokens:20, resolvedModel:'local'};

test('the second arm pays for four developer requests only, with the correct rates', () => {
  const shared = forecast({...config, arms:['shared']});
  const both = forecast(config);
  assert.equal(shared.games, 400);
  assert.equal(shared.calls, 400*2*8*6 + 400 + 400 + 4);
  assert.equal(both.calls, shared.calls + 4);
  assert.equal(both.maxRequests, 400*2*8*12 + 800 + 8);
  assert.equal(both.rows.filter(r => r.arm === 'shared').length, 4);
  for (const r of both.rows.filter(r => r.stage === 'develop')) {
    const model = r.arm === 'shared' ? developer : models.find(m => m.id === r.cohort);
    assert.equal(r.model, model.id);
    assert.equal(r.estimateUSD, usd(model, 2000, 900));
  }
  assert.ok(forecast({...config, route:'openrouter'}).estimateUSD < both.estimateUSD);
  assert.throws(() => forecast({...config, developer:{...developer, input:0}}), /prices/);
});

test('preflight rejects unsafe activation, bad prices and insufficient global limits', () => {
  const plan = forecast(live);
  for (const c of [
    {...live, allowPaid:false}, {...config, allowPaid:true}, {...live, budgetUSD:Infinity},
    {...live, maxCalls:undefined}, {...live, maxCalls:3.5}, {...live, budgetUSD:1},
    {...live, maxCalls:plan.calls-1}, {...config, budgetUSD:-1}, {...config, maxCalls:0}
  ]) assert.throws(() => checkBudget(c, plan));
  assert.doesNotThrow(() => checkBudget({...live, budgetUSD:plan.estimateUSD, maxCalls:plan.calls}, plan));
  assert.throws(() => new Ledger({...config, mode:'estimate'}));
});

test('mock caps and per-stage totals include game attempts and all roles without transport', async () => {
  const ledger = new Ledger(config);
  const model = models[0];
  ledger.stage('play').before(model, config.route, prompt);
  ledger.after(answer);
  for (const stage of ['comment','vote','develop']) {
    const text = await ledger.request(stage, stage === 'develop' ? developer : model,
      prompt, () => assert.fail('unexpected provider'), () => ({ok:true}));
    assert.equal(text, '{"ok":true}');
  }
  const summary = ledger.summary();
  assert.equal(summary.providerRequests, 0);
  assert.equal(summary.simulatedRequests, 4);
  assert.ok(summary.budgetMeterUSD > 0);
  assert.deepEqual(Object.values(summary.byStage).map(x => x.calls), [1,1,1,1]);
  const tiny = {...config, models:[model], agents:2, rounds:1, turnLimit:1, arms:['shared']};
  const cap = forecast(tiny).calls;
  const limited = new Ledger({...tiny, maxCalls:cap});
  for (let i=0; i<cap; i++) await limited.request('vote', model, prompt, null, () => []);
  await assert.rejects(limited.request('develop', developer, prompt, null,
    () => assert.fail('cap bypassed')), /call_limit/);
  assert.equal(limited.summary().simulatedRequests, cap);
});

test('live fixtures reserve development output, honor reported cost and stop before dispatch', async () => {
  const model = models[0];
  const ledger = new Ledger(live);
  let calls = 0;
  const complete = async () => { calls++; return {...answer, reportedUSD:live.budgetUSD-0.005}; };
  assert.equal(await ledger.request('vote', model, prompt, complete), answer.text);
  assert.equal(ledger.lastResponse.resolvedModel, 'local');
  await assert.rejects(ledger.request('develop', developer, prompt, complete), /budget_reserve/);
  assert.equal(calls, 1);
  assert.equal(ledger.summary().budgetMeterUSD, live.budgetUSD-0.005);
  assert.equal(ledger.summary().providerRequests, 1);
});

test('provider failures and unknown usage stop every later stage without leaking error details', async () => {
  for (const [error, response] of [
    ['missing_usage', async () => ({...answer, inputTokens:null})],
    ['provider_error', async () => { throw Error('SECRET'); }]
  ]) {
    const ledger = new Ledger(live);
    await assert.rejects(ledger.request('comment', models[0], prompt, response), {message:error});
    assert.throws(() => ledger.stage('play').before(models[1], live.route, prompt), {message:error});
    assert.equal(ledger.summary().unknownUsage, 1);
    assert.doesNotMatch(JSON.stringify(ledger.summary()), /SECRET/);
  }
});

test('concurrent calls cannot oversubscribe a global reserve or switch stage mid-request', async () => {
  const ledger = new Ledger(live);
  const first = ledger.request('vote', models[0], prompt, async () => answer);
  assert.throws(() => ledger.before(models[1], live.route, prompt), /Concurrent/);
  assert.throws(() => ledger.stage('develop'), /Concurrent/);
  assert.equal(await first, answer.text);
  assert.equal(ledger.summary().providerRequests, 1);
  assert.equal(ledger.summary().byStage.vote.calls, 1);
});
