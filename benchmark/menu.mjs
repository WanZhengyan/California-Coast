import {isDeepStrictEqual} from 'node:util';
import {seededRandom, shuffled} from '../docs/opening.js';
import {
  chooseBotActionFromView, getActions, getCaptureDecision, getCityCapacity,
  getCivicOptions, getMap, getProductionOptions, getProjectSites,
  getResearchOptions, getScoreTarget, getUnitOptions, MAX_ROUNDS, planCityOrders,
} from '../docs/rules.js';

const LIMIT = 16;
const SYSTEM = 'Play California Coast to win. Found a city to start earning income. '
  + 'You can issue multiple orders in a turn. End passes play. '
  + 'Choose ONE numbered order. Reply only with {"id":N} where N is the chosen '
  + 'zero-based integer. No explanation.';

function council(view, seat, add) {
  const p = view.players[seat];
  for (const [type, options] of [['research', getResearchOptions], ['civic', getCivicOptions]]) {
    if (p[type]) continue;
    for (const o of options(view, seat).filter(o => o.enabled).slice(0, 4)) {
      add({type, item: o.item}, `${o.cost} points. ${o.description}`);
    }
  }
}

// Offer both construction and recruitment, even on a long late-game tech tree.
function production(view, city, add) {
  const open = getProductionOptions(view, city.id).filter(o => o.enabled);
  const buildings = open.filter(o => o.kind !== 'unit');
  const units = open.filter(o => o.kind === 'unit');
  for (const o of [...buildings.slice(0, 2), ...units.slice(0, 3), buildings.at(-1), units.at(-1)]) {
    if (!o) continue;
    const action = {type: 'produce', city: city.id, item: o.item};
    if (o.kind === 'building') {
      const site = getProjectSites(view, city.id, o.item)[0];
      if (!site) continue;
      action.site = site.id;
    }
    add(action, o.turns == null ? '' : `${o.turns} turns`);
  }
}

function field(view, units, add) {
  const map = getMap(view);
  const explored = new Set(view.intel.explored);
  const moves = [];
  for (const {id: unit} of units) {
    const o = getUnitOptions(view, unit);
    if (o.canFound) add({type: 'found', unit});
    for (const tile of o.attacks.slice(0, 2)) {
      const f = view.intel.forecasts?.[unit]?.[tile];
      add({type: 'attack', unit, tile}, f ? `damage ${f.damage} retaliation ${f.retaliation}` : '');
    }
    for (const item of o.improvements) add({type: 'improve', unit, item});
    if (o.promotion) add({type: 'promote', unit}, `+${o.promotion.attack} attack, HP to ${o.promotion.hpAfter}, spends remaining movement`);
    if (o.upgrade?.enabled) add({type: 'upgrade', unit, item: o.upgrade.to}, `${o.upgrade.cost} gold`);
    // Include both a nearby and a more distant destination when available.
    for (const tile of new Set([o.moves[0], o.moves.at(-1)])) {
      if (tile) moves.push([{type: 'move', unit, tile}, explored.has(tile) ? map.byId[tile].terrain : 'unexplored']);
    }
  }
  for (const [action, hint] of moves.slice(0, 4)) add(action, hint);
}

function describe(view, seat, cities, ready, capture) {
  const p = view.players[seat], cap = getCityCapacity(view, seat);
  const objectives = [];
  if (view.victoryMode !== 'science') objectives.push('eliminate opponents');
  if (!view.victoryMode) {
    objectives.push('hold all original capitals',
      `lead in civic points at round end once a score reaches ${getScoreTarget(view)} or round ${MAX_ROUNDS} ends`);
  } else if (view.victoryMode !== 'conquest') {
    objectives.push('research Interstellar Navigation');
  }
  const lines = [
    `Round ${view.round}, seat ${seat}. To win, ${objectives.join(' or ')}.`,
    `Gold ${p.capital}, influence ${p.influence}, science ${p.science} (${p.research || 'idle'}), culture ${p.culture} (${p.civic || 'idle'}).`,
    `Cities ${cap.used}/${cap.limit} (${cap.era}), units ${view.units.filter(u => u.seat === seat).length}.`,
  ];
  if (!view.victoryMode) lines.push(`Civic points ${p.score}. Gain points from land, cities, population, buildings and improvements.`);
  for (const c of cities.slice(0, 5)) {
    const q = c.queue;
    lines.push(`${c.id}@${c.tile} pop ${c.population} HP ${c.hp} ${q ? q.item + ' ' + q.progress + '/' + q.required : 'idle'}`);
  }
  for (const u of ready) lines.push(`${u.id} ${u.type}@${u.tile} HP ${u.hp} moves ${u.moves}`);
  for (const t of [...view.cities, ...view.units].filter(t => t.seat !== seat).slice(0, 5)) {
    lines.push(`Seat ${t.seat} ${t.type || 'city'}@${t.tile} HP ${t.hp}`);
  }
  if (capture) lines.push(`Keep: output ${capture.outputPercentAfterKeep}%. Raze: lose ${capture.penalty.gold} gold and ${capture.penalty.influence} influence per turn for ${capture.penalty.turns} turns.`);
  return lines;
}

// This is a bounded choice task, not an exhaustive legal-action enumerator.
// Do not probe the authoritative game to prune the menu or resolve fog of war.
export function buildDecision(view, {seat, rejected = null, cityOrderLimit = 1}, {shuffleSeed} = {}) {
  if (!Number.isInteger(seat) || view.intel?.seat !== seat || view.turn !== seat) {
    throw new Error('Expected the active seat’s private campaignView.');
  }
  const first = chooseBotActionFromView(view);
  const candidates = [], hints = new Map();
  function add(action, hint = '') {
    if (isDeepStrictEqual(action, rejected?.action)) return;
    const existing = candidates.find(other => isDeepStrictEqual(action, other));
    if (!existing && candidates.length < LIMIT) candidates.push(action);
    if (hint) hints.set(existing || action, hint);
  }
  add(first);
  const capture = getCaptureDecision(view, seat);
  const cities = view.cities.filter(c => c.seat === seat).sort((a, b) => Number(!!a.queue) - Number(!!b.queue));
  const ready = view.units.filter(u => u.seat === seat && u.moves > 0 && !u.sleeping && u.skippedRound !== view.round).slice(0, 5);
  if (capture) {
    for (const item of ['keep', 'raze']) add({type: 'resolveCapture', city: capture.city, item});
  } else {
    // Reserve a slot for passing even on a crowded turn.
    add({type: 'end'});
    if (cityOrderLimit >= 2 && first.city && !isDeepStrictEqual(first, rejected?.action)) {
      const orders = planCityOrders(view, seat, first, undefined, cityOrderLimit);
      if (orders.length > 1) add({type: 'cityOrders', orders});
    }
    if (cities.length) council(view, seat, add);
    field(view, ready, add);
    if (cities.length && !cities[0].queue) production(view, cities[0], add);
    for (const tile of (view.intel.districtChoices || []).slice(0, 2)) {
      const [order] = getActions(view, seat, tile);
      if (order?.enabled) add({type: order.type, tile}, `${order.cost.capital} gold + ${order.cost.influence} influence`);
    }
  }
  if (!candidates.length) throw new Error('No alternative to the rejected action.');
  const actions = shuffleSeed === undefined ? candidates : shuffled(candidates, seededRandom(shuffleSeed, 'menu'));
  const lines = describe(view, seat, cities, ready, capture);
  if (rejected) lines.push('Previous order rejected. Choose again.');
  for (const [id, action] of actions.entries()) {
    lines.push(`${id} ${JSON.stringify(action)}${hints.has(action) ? ' ' + hints.get(action) : ''}`);
  }
  return {system: SYSTEM, user: lines.join('\n'), actions, governorIndex: actions.indexOf(candidates[0])};
}
