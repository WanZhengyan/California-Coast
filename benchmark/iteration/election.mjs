import {createHash} from 'node:crypto';
import {seededRandom, shuffled} from '../../docs/opening.js';

const digest = (...parts) => createHash('sha256').update(JSON.stringify(parts)).digest('hex').slice(0, 16);

// The caller routes requests by agent. Only the anonymous options go in the prompt.
function anonymizer(agents) {
  const labels = agents.filter(id => !/^\d+$/.test(id))
    .map(id => id.replace(/[.*+?^${}()|[\]\\]/g, '\\$&'));
  const names = labels.length ? new RegExp('(?<![a-z0-9])(?:' + labels.join('|') + ')(?![a-z0-9])', 'gi') : null;
  return text => {
    let s = text.normalize('NFKC').replace(/\p{Cf}/gu, '')
      .replace(/(?:\bagent|智能体)[\s#:_-]*a?\d+\b/gi, ' ')
      .replace(/(?<![a-z0-9])(?:chatgpt|gpt|claude|gemini|deepseek|openai|anthropic|google)(?:[-_.][a-z0-9]+)*(?![a-z0-9])/gi, ' ');
    if (names) s = s.replace(names, ' ');
    return s.replace(/\s+/gu, ' ').trim();
  };
}

// Conservative fallback for free text. Retain targets, negation, direction and numbers.
function lexicalKey(text) {
  const normalized = text.toLowerCase()
    .replace(/\b(?:please|kindly|consider|the|a|an|i suggest|we should)\b/g, ' ')
    .replace(/\b(?:lower|decrease|cut)\b/g, 'reduce').replace(/\b(?:raise|boost)\b/g, 'increase')
    .replace(/\b(?:prices?|costs?)\b/g, 'cost')
    .replace(/请考虑|我建议|建议|请/g, '').replace(/减少|下调/g, '降低').replace(/增加|上调/g, '提高')
    .replace(/(\p{Script=Han})/gu, ' $1 ');
  return normalized.match(/[+-]?\d+(?:\.\d+)?%?|[\p{L}\p{M}]+|[<>=]/gu)?.join(' ');
}

function groupComments(comments, agents, seed) {
  const clean = anonymizer(agents), groups = new Map();
  for (const {agent, text, key, delta} of comments) {
    const anonymous = typeof text === 'string' && clean(text);
    const lexical = anonymous && lexicalKey(anonymous);
    if (!lexical || !/[\p{L}\d]/u.test(lexical)) throw Error('Missing comment text');
    // Only local code can assign a structured key, e.g. an item and signed change.
    if (key !== undefined && (typeof key !== 'string' || !key.trim())) throw Error('Invalid comment key');
    const identity = key === undefined ? 'text:' + lexical : 'key:' + key.trim();
    if (!groups.has(identity)) groups.set(identity, []);
    groups.get(identity).push({agent, text:anonymous, magnitude:Math.abs(delta ?? 0)});
  }
  const clusters = [];
  for (const [identity, entries] of groups) {
    // For a common target and direction take the lower median magnitude.
    // Pick an actual proposal at that magnitude, preserving its reason.
    entries.sort((a,b)=>a.magnitude-b.magnitude);
    const median = entries[Math.floor((entries.length-1)/2)].magnitude;
    const options = entries.filter(e=>e.magnitude===median);
    const chosen = options.reduce((a,b)=>digest(seed,a.text)<digest(seed,b.text)?a:b);
    clusters.push({id:digest('cluster',identity),text:chosen.text,
      representative:chosen.agent,authors:entries.map(e=>e.agent)});
  }
  return clusters.sort((a,b)=>a.id.localeCompare(b.id));
}

export async function elect({comments, seed, vote, cohort=''}) {
  const agents = comments.map(c => c.agent);
  if (agents.some(id => typeof id !== 'string' || !id.trim()) || new Set(agents).size !== agents.length) {
    throw Error('Expected one comment per distinct agent');
  }
  const clusters = groupComments(comments, agents, seed);
  if (clusters.length < 10) throw Error('Top 10 requires at least 10 distinct proposals');

  const ballots = [], counts = new Map(clusters.map(c => [c.id, 0]));
  for (const agent of agents) {
    const pool = clusters.filter(c => !c.authors.includes(agent));
    const lookup = new Map();
    const options = shuffled(pool, seededRandom(seed, 'ballot/' + agent)).map(c => {
      const id = digest('option', cohort, seed, agent, c.id);
      lookup.set(id, c.id);
      return {id, text: c.text};
    });
    const ids = await vote(agent, options);
    if (!Array.isArray(ids) || ids.length !== 5 || new Set(ids).size !== 5 || [...ids].some(id => !lookup.has(id))) {
      throw Error('Expected exactly five distinct choices from this ballot');
    }
    const choices = ids.map(id => lookup.get(id));
    for (const choice of choices) counts.set(choice, counts.get(choice) + 1);
    ballots.push({agent, choices});
  }

  // Removing every coauthor changes the number of voters who could support an idea.
  // Exact ratio comparison leaves ties in their independent seeded shuffle order.
  const ranking = shuffled(clusters, seededRandom(seed, 'election/ties')).map(({id, text, authors}) => {
    const votes = counts.get(id), eligible = agents.length - authors.length;
    return {id, text, votes, eligible, support: votes / eligible};
  }).sort((a, b) => b.votes * a.eligible - a.votes * b.eligible);
  return {clusters, ballots, ranking, top: ranking.slice(0, 10)};
}
