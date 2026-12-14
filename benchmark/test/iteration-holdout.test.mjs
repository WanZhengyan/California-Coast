import assert from 'node:assert/strict';
import {mkdtempSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {compare, evaluate} from '../iteration/holdout.mjs';

const docs = fileURLToPath(new URL('../../docs', import.meta.url));

test('held-out standard games repeat from fresh states and have no gain against themselves', async () => {
  const result = await evaluate(docs, {seeds:[0, 17], rounds:2});
  assert.deepEqual(result.games.map(g => g.map), ['la','sf']);
  assert.ok(result.games.every(g => g.replayed && g.orders > 0 && g.development.length === 2));
  assert.notEqual(result.games[0].initialHash, result.games[1].initialHash);
  const unchanged = compare(result, JSON.parse(JSON.stringify(result)));
  assert.equal(unchanged.pass, false);
  assert.deepEqual(unchanged.reasons, ['no_trailing_gain']);
  for (const plan of [{seeds:[]}, {seeds:[0,0]}, {seeds:[-1]}, {seeds:[1],rounds:31}])
    await assert.rejects(evaluate(docs, plan), /Invalid holdout/);
});

test('a snapshot with divergent replays is rejected', async t => {
  const dir = mkdtempSync(join(tmpdir(), 'cc-holdout-'));
  t.after(() => rmSync(dir, {recursive:true, force:true}));
  writeFileSync(join(dir, 'package.json'), '{"type":"module"}');
  writeFileSync(join(dir, 'rules.js'), `
    export * from '${new URL('../../docs/rules.js', import.meta.url).href}';
    import {createGame as start} from '${new URL('../../docs/rules.js', import.meta.url).href}';
    let run = 0;
    export const createGame = (...args) => ({...start(...args), run: ++run});
  `);
  await assert.rejects(evaluate(dir, {seeds:[17], rounds:1}), /replay diverged/);
});

function fixture(a, b) {
  return {rounds:1, games:[{
    map:'la', seed:1, initialHash:'a'.repeat(64), replayHash:'b'.repeat(64), replayed:true,
    orders:8, eliminationRound:null, development:[[a,b]]
  }]};
}

test('the gate recomputes paired progress and guards equity and survival', () => {
  const base = fixture(1, 5), better = fixture(3, 5);
  const result = compare(base, better);
  assert.ok(result.pass);
  assert.deepEqual(result.deltas, {trailing:2, mean:1, gap:-2});
  assert.deepEqual(compare(base, fixture(2,2)).reasons, ['lower_mean_development']);
  assert.deepEqual(compare(base, fixture(2,7)).reasons, ['wider_seat_gap']);
  better.games[0].eliminationRound = 1;
  assert.deepEqual(compare(base, better).reasons, ['earlier_elimination']);
  assert.deepEqual(compare(base, {...base, metrics:{trailing:99}}).reasons, ['no_trailing_gain']);
});

test('missing games, invalid evidence and differences in seed, map or opening fail closed', () => {
  const base = fixture(1, 5);
  for (const patch of [{seed:9}, {map:'sf'}, {initialHash:'e'.repeat(64)}, {replayed:false},
      {development:[]}, {development:[[NaN,Infinity]]}]) {
    const candidate = fixture(3, 5);
    Object.assign(candidate.games[0], patch);
    assert.deepEqual(compare(base, candidate).reasons, ['incomplete_or_unpaired_holdout']);
  }
  assert.equal(compare(base, {rounds:1,games:[]}).pass, false);
});
