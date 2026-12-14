import assert from 'node:assert/strict';
import {test} from 'node:test';
import {elect} from '../iteration/election.mjs';

const agentId = i => 'A' + String(i + 1).padStart(3, '0');
const submit = texts => texts.map((text, i) => ({agent: agentId(i), text}));
const firstFive = (_, options) => options.slice(0, 5).map(o => o.id);
const fixtures = submit(Array.from({length: 12}, (_, i) => 'Proposal ' + i));

test('one 100-agent cohort casts 500 votes, excluding all coauthors before shuffling', async () => {
  const comments = Array.from({length: 100}, (_, i) => ({
    agent: agentId(i), key: 'item-' + i % 23, text: agentId(i) + ' GPT-6: Change ' + i % 23 + ' for reason ' + i
  }));
  const menus = new Map(), ids = new Set();
  const result = await elect({comments, seed: 17, vote: async (agent, options) => {
    assert.equal(options.length, 22);
    for (const o of options) {
      assert.deepEqual(Object.keys(o).sort(), ['id', 'text']);
      assert.doesNotMatch(o.text, /A\d{3}|GPT/i);
      assert.ok(!ids.has(o.id));
      ids.add(o.id);
    }
    menus.set(agent, options.map(o => o.text));
    return firstFive(agent, options);
  }});
  const {clusters, ballots, ranking, top} = result;
  assert.equal(clusters.length, 23);
  assert.equal(new Set(ballots.map(b => b.agent)).size, 100);
  assert.notDeepEqual(menus.get('A001'), menus.get('A024'));
  for (const {agent, choices} of ballots) {
    assert.equal(new Set(choices).size, 5);
    const mine = clusters.find(c => c.authors.includes(agent));
    assert.ok(!menus.get(agent).includes(mine.text));
    assert.ok(!choices.includes(mine.id));
  }
  assert.equal(ranking.reduce((n, p) => n + p.votes, 0), 500);
  for (const [i, p] of ranking.entries()) {
    assert.equal(p.eligible, 100 - clusters.find(c => c.id === p.id).authors.length);
    assert.equal(p.support, p.votes / p.eligible);
    assert.ok(!i || ranking[i - 1].support >= p.support);
  }
  assert.deepEqual(top, ranking.slice(0, 10));
  assert.deepEqual(top, (await elect({comments: comments.reverse(), seed: 17, vote: firstFive})).top);
});

test('lexical grouping handles near duplicates while retaining targets, numbers and direction', async () => {
  const comments = submit([
    'Agent A001 (Claude): Please cut the Granary price to ９!', 'OpenAI A002: Lower Granary costs to 9.',
    '智能体 A003（Gemini）请考虑上调港口产量。', 'DeepSeek 建议提高港口产量',
    'Reduce Workshop cost to 9', 'Reduce Granary cost to 8', 'Raise Granary cost to 9',
    'Do not reduce Granary cost to 9', '降低港口产量', '提高农场产量', 'Gold +3', 'Gold -3'
  ]);
  const {clusters, top} = await elect({comments, seed: 1, vote: firstFive});
  assert.equal(clusters.length, 10);
  assert.deepEqual(clusters.filter(c => c.authors.length > 1).flatMap(c => c.authors).sort(),
    ['A001', 'A002', 'A003', 'A004']);
  assert.doesNotMatch(JSON.stringify(top.map(p => p.text)), /agent|智能体|A00\d|Claude|OpenAI|Gemini|DeepSeek/i);
});

test('a tied election uses the seed independently of author or submission order', async () => {
  const vote = (agent, options) => Array.from({length: 5}, (_, i) =>
    options.find(o => o.text === 'Proposal ' + ((Number(agent.slice(1)) + i) % 12)).id);
  const {ranking} = await elect({comments: fixtures, seed: 20, vote});
  assert.ok(ranking.every(p => p.votes === 5));
  assert.deepEqual(ranking, (await elect({comments: [...fixtures].reverse(), seed: 20, vote})).ranking);
  assert.notDeepEqual(ranking, (await elect({comments: fixtures, seed: 21, vote})).ranking);
});

test('partial, repeated, foreign or invented votes and incomplete pools fail closed', async () => {
  let previous;
  for (const vote of [
    () => null, (_, o) => [o[0].id], (_, o) => o.slice(0, 6).map(x => x.id),
    (_, o) => Array(5).fill(o[0].id), (_, o) => ['invented', ...firstFive(null, o).slice(1)],
    (_, o) => previous ??= firstFive(null, o)
  ]) await assert.rejects(elect({comments: fixtures, seed: 0, vote}), /five distinct/);

  const run = comments => elect({comments, seed: 0, vote: () => assert.fail('no votes expected')});
  await assert.rejects(run([...fixtures, fixtures[0]]), /one comment/);
  await assert.rejects(run([...fixtures, {agent: 'A013', text: 'A013 GPT'}]), /comment text/);
  await assert.rejects(run([...fixtures, {agent: 'A013', text: 'Test', key: false}]), /comment key/);
  await assert.rejects(run(fixtures.map(c => ({...c, text: 'Same idea'}))), /10 distinct/);
});
