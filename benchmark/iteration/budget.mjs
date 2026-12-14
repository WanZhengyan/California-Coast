import {Meter, Stop, money, promptBytes, rateFor, usd} from '../pricing.mjs';

export const limits = Object.freeze({play:128, comment:256, vote:256, develop:1536});

function rates(model, route) {
  const rate = rateFor(model, route);
  if (![model.input, model.output, rate.input, rate.output].every(n => Number.isFinite(n) && n > 0))
    throw Error('Missing or invalid token prices for ' + model.id);
  return rate;
}

// One pair plays both seats, so N agents play N games. Both experimental
// arms share play, feedback and ballots. Only development is repeated.
// Heavy pricing fills every output allowance at the same assumed input size.
export function forecast(c) {
  const rows = [], n = c.agents, turns = 2 * n * c.rounds;
  for (const cohort of c.models) {
    function add(stage, calls, input, output, maxRequests = calls, model = cohort, arm) {
      const price = rates(model, c.route);
      rows.push({cohort:cohort.id, stage, ...(arm && {arm}), model:model.id, calls, maxRequests,
        inputTokens:input*calls, outputTokens:output*calls,
        estimateUSD:money(usd(price, input*calls, output*calls)),
        heavyUSD:money(usd(price, input*maxRequests, limits[stage]*maxRequests))});
    }
    add('play', turns * Math.min(6, c.turnLimit), 1200, 16, turns * c.turnLimit);
    add('comment', n, 1500, 80);
    add('vote', n, 700 + 60 * (n - 1), 128); // One prompt per ballot before deduplication.
    for (const arm of c.arms)
      add('develop', 1, 2000, 900, 1, arm === 'shared' ? c.developer : cohort, arm);
  }
  const sum = key => rows.reduce((s, r) => s + r[key], 0);
  return {priceDate:c.priceDate, route:c.route, games:n*c.models.length, calls:sum('calls'),
    maxRequests:sum('maxRequests'), estimateUSD:money(sum('estimateUSD')), heavyUSD:money(sum('heavyUSD')), rows};
}

export function checkBudget(c, plan) {
  const live = c.mode === 'live';
  if (!['mock','estimate','live'].includes(c.mode) || live !== (c.allowPaid === true))
    throw Error('Only live mode requires and accepts --allow-paid');
  if ((live || c.budgetUSD != null) && !(Number.isFinite(c.budgetUSD) && c.budgetUSD > 0))
    throw Error('Expected positive --budget-usd');
  if ((live || c.maxCalls != null) && !(Number.isSafeInteger(c.maxCalls) && c.maxCalls > 0))
    throw Error('Expected positive integer --max-calls');
  if (!Number.isFinite(plan.estimateUSD) || !Number.isSafeInteger(plan.calls) ||
      plan.estimateUSD > c.budgetUSD || plan.calls > c.maxCalls)
    throw Error('The iteration forecast exceeds the run limits');
}

const counters = () => ({calls:0, inputTokens:0, outputTokens:0, estimatedUSD:0,
  reportedUSD:0, reportedCount:0, unknownUsage:0, budgetMeterUSD:0});
const totals = row => ({...row, estimatedUSD:money(row.estimatedUSD),
  reportedUSD:money(row.reportedUSD), budgetMeterUSD:money(row.budgetMeterUSD)});

// One serial meter for the entire run, including game retries and both arms.
// In mock mode it enforces simulated caps without constructing any providers.
export class Ledger {
  #pending;
  #meter;
  #mode;
  #route;
  #stage = 'play';
  #total = counters();
  #byStage = Object.fromEntries(Object.keys(limits).map(k => [k, counters()]));
  constructor(c) {
    if (!['live','mock'].includes(c.mode)) throw Error('Cannot run in this mode');
    checkBudget(c, forecast(c));
    this.#mode = c.mode;
    this.#route = c.route;
    this.#meter = new Meter({mode:'live', maxCalls:c.maxCalls ?? Infinity, budgetUSD:c.budgetUSD ?? Infinity});
  }
  get stopped() { return this.#meter.stopped; }
  stage(name) {
    if (this.#pending) throw Error('Concurrent model requests are not supported');
    if (!Object.hasOwn(limits, name)) throw Error('Unknown budget stage');
    this.#stage = name;
    return this;
  }
  before(model, route, prompt) {
    if (this.#pending) throw Error('Concurrent model requests are not supported');
    if (route !== this.#route) throw Error('Unexpected model route');
    const rate = rates(model, route);
    this.#meter.c.maxOutputTokens = limits[this.#stage];
    this.#meter.before(model, route, prompt);
    this.#pending = rate;
  }
  after({inputTokens, outputTokens, reportedUSD, error}) {
    if (!this.#pending) throw Error('Unmetered response');
    const known = [inputTokens, outputTokens].every(x => Number.isSafeInteger(x) && x >= 0);
    const estimateUSD = known ? usd(this.#pending, inputTokens, outputTokens) : null;
    const cost = Number.isFinite(reportedUSD) && reportedUSD >= 0 ? reportedUSD : null;
    this.#pending = null;
    this.#meter.after({estimateUSD, reportedUSD:cost, error});
    for (const row of [this.#total, this.#byStage[this.#stage]]) {
      row.calls++;
      if (known) {
        row.inputTokens += inputTokens;
        row.outputTokens += outputTokens;
        row.estimatedUSD += estimateUSD;
      } else row.unknownUsage++;
      if (cost !== null) { row.reportedUSD += cost; row.reportedCount++; }
      row.budgetMeterUSD += Math.max(cost ?? 0, estimateUSD ?? 0);
    }
  }
  async request(stage, model, prompt, complete, mock) {
    this.stage(stage).before(model, this.#route, prompt);
    this.lastResponse = null;
    let response;
    try {
      if (this.#mode === 'mock') {
        const text = JSON.stringify(await mock());
        response = {text, inputTokens:Math.ceil(promptBytes(prompt)/3)+12,
          outputTokens:Math.ceil(Buffer.byteLength(text)/3)};
      } else response = await complete(prompt);
    } catch (err) {
      this.after({error:'provider_error'});
      if (this.#mode === 'mock') throw err;
      throw new Stop(this.stopped);
    }
    this.after(response ?? {});
    if (this.stopped) throw new Stop(this.stopped);
    this.lastResponse = {resolvedModel:response.resolvedModel ?? null, upstream:response.upstream ?? null};
    return response.text;
  }
  summary() {
    const {calls} = this.#total;
    return {...totals(this.#total), stopped:this.stopped,
      providerRequests:this.#mode === 'live' ? calls : 0, simulatedRequests:this.#mode === 'mock' ? calls : 0,
      byStage:Object.fromEntries(Object.entries(this.#byStage).map(([k,v]) => [k,totals(v)]))};
  }
}
