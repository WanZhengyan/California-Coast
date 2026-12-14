import assert from 'node:assert/strict';
import {test} from 'node:test';
import {applyAction, campaignView, chooseBotActionFromView, createGame} from '../../docs/rules.js';
import {buildDecision} from '../menu.mjs';

const initial = () => createGame([{name: 'PRIVATE_A'}, {name: 'PRIVATE_B'}], 'la', {seed: 1212});
const viewOf = state => campaignView(state, state.turn);
const context = {seat: 0};

test('menu requires the active private view and excludes player names and unseen holdings', () => {
  const game = initial(), view = viewOf(game);
  assert.throws(() => buildDecision(game, context), /private/);
  assert.throws(() => buildDecision(view, {seat: 1}), /private/);
  const snapshot = structuredClone(view);
  const menu = buildDecision(view, {...context, name: 'PRIVATE_A'});
  assert.deepEqual(view, snapshot);
  assert.doesNotMatch(menu.user, /PRIVATE_|governor/i);
  const other = game.units.find(u => u.seat === 1);
  assert.ok(!view.intel.visible.includes(other.tile));
  assert.ok(!menu.user.includes(other.tile));
  assert.equal(menu.actions[0].type, 'found');
  assert.ok(menu.actions.some(a => a.type === 'move'));
  assert.ok(menu.actions.some(a => a.type === 'end'));
});

test('real opening orders are accepted, numbered correctly and bounded', () => {
  const opening = initial();
  const game = applyAction(opening, 0, {type: 'found', unit: opening.units[0].id});
  const view = viewOf(game);
  const {actions, user} = buildDecision(view, context);
  assert.ok(actions.length <= 16);
  for (const type of ['research', 'civic', 'produce', 'end']) assert.ok(actions.some(a => a.type === type));
  for (const [id, action] of actions.entries()) {
    assert.ok(user.includes('\n' + id + ' ' + JSON.stringify(action)));
    assert.doesNotThrow(() => applyAction(game, 0, action));
  }
  const rejected = {action: structuredClone(actions[0]), reason: 'PRIVATE_REASON'};
  const retry = buildDecision(view, {...context, rejected});
  assert.ok(retry.actions.every(a => JSON.stringify(a) !== JSON.stringify(rejected.action)));
  assert.doesNotMatch(retry.user, /PRIVATE_REASON/);
});

test('seeded menu order is reproducible and keeps the offline control out of the prompt', () => {
  const view = viewOf(initial());
  const proposal = chooseBotActionFromView(view);
  const positions = new Set();
  for (const shuffleSeed of [0, 1, 2, 3, 4, 5]) {
    const d = buildDecision(view, context, {shuffleSeed});
    assert.deepEqual(d, buildDecision(view, context, {shuffleSeed}));
    assert.deepEqual(d.actions[d.governorIndex], proposal);
    assert.doesNotMatch(d.user + d.system, /governor/i);
    for (const [id, action] of d.actions.entries()) assert.ok(d.user.includes('\n' + id + ' ' + JSON.stringify(action)));
    positions.add(d.governorIndex);
  }
  assert.ok(positions.size > 1);
});

test('only keep or raze can resolve an outstanding capture', () => {
  const game = initial();
  const view = structuredClone(viewOf(applyAction(game, 0, {type: 'found', unit: game.units[0].id})));
  view.players[0].pendingCapture = {city: view.cities[0].id, population: 3};
  const d = buildDecision(view, context);
  assert.deepEqual(d.actions.map(a => a.item).sort(), ['keep', 'raze']);
  assert.ok(d.actions.every(a => a.type === 'resolveCapture' && a.city === view.cities[0].id));
});

test('grouped proposals require a room supporting multiple city orders', () => {
  let game = createGame([{bot: true}, {bot: true}], 'la', {seed: 1212});
  for (let i = 0; i < 2; i++) game = applyAction(game, 0, chooseBotActionFromView(viewOf(game)));
  const view = viewOf(game);
  const normal = buildDecision(view, context);
  assert.ok(normal.actions.every(a => a.type !== 'cityOrders'));
  const room = buildDecision(view, {...context, cityOrderLimit: 2});
  const batch = room.actions.find(a => a.type === 'cityOrders');
  assert.equal(batch.orders.length, 2);
  assert.notEqual(batch.orders[0].city, batch.orders[1].city);
});

test('victory objectives match the selected rules', () => {
  for (const victoryMode of ['standard', 'conquest', 'science', 'legacy']) {
    const legacyVictory = victoryMode === 'legacy';
    const view = viewOf(createGame([{}, {}], 'la', {
      seed: 1212, legacyVictory, scoreTarget: 100, victoryMode: legacyVictory ? 'standard' : victoryMode,
    }));
    const {user} = buildDecision(view, context);
    assert.equal(user.includes('Interstellar Navigation'), ['standard', 'science'].includes(victoryMode));
    assert.equal(user.includes('eliminate opponents'), victoryMode !== 'science');
    assert.equal(user.includes('Civic points 0'), legacyVictory);
    if (legacyVictory) assert.match(user, /reaches 100 or round 30 ends/);
    assert.doesNotMatch(user, /undefined|\[object Object\]/);
  }
});
