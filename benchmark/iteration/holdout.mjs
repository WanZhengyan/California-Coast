import {createHash} from 'node:crypto';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {isDeepStrictEqual} from 'node:util';

const maps = ['la', 'sf', 'sd'];
const validRounds = n => Number.isInteger(n) && n >= 1 && n <= 30;
const validSeed = n => Number.isInteger(n) && n >= 0 && n <= 0xffffffff;
const digest = value => createHash('sha256').update(JSON.stringify(value)).digest('hex');

// Use the same built-in policy for both seats. Setting bot:true would give a
// governor extra opening cities. No proposals, ballots or model labels enter.
function trial({createGame, chooseBotAction, applyAction}, map, seed, rounds) {
  let state = createGame([{name:'A'}, {name:'B'}], map, {seed, drawInitiative:true});
  const initialHash = digest(state);
  const trace = createHash('sha256');
  const development = [];
  let orders = 0, eliminationRound = null;
  for (let round = 1; round <= rounds; round++) {
    while (state.phase === 'playing' && state.round === round) {
      if (++orders > 256 * round) throw Error('Holdout order limit exceeded');
      const action = chooseBotAction(state);
      trace.update(JSON.stringify([state.turn, action]) + '\n');
      state = applyAction(state, state.turn, action);
    }
    if (state.phase === 'finished') {
      if (!state.winners.length) throw Error('Missing holdout winner');
    } else if (state.phase !== 'playing' || state.round !== round + 1) {
      throw Error('Incomplete holdout round');
    }
    if (state.players.some(p => p.eliminated)) eliminationRound ??= round;
    // Carry a terminal state to the same horizon so early finishes cannot
    // change the denominator. Never assign a winner at the time limit.
    const counts = state.players.map(p => p.technologies.length + p.civics.length);
    for (const city of state.cities) counts[city.seat] += city.buildings.length;
    development.push(counts);
  }
  const replayHash = trace.update(JSON.stringify(state)).digest('hex');
  return {map, seed, initialHash, replayHash, orders, eliminationRound, development};
}

function metrics(games) {
  let trailing = 0, total = 0, gap = 0, n = 0;
  for (const game of games) for (const [a, b] of game.development) {
    trailing += Math.min(a, b);
    total += a + b;
    gap += Math.abs(a - b);
    n++;
  }
  return {trailing:trailing/n, mean:total/(2*n), gap:gap/n};
}

// Each immutable snapshot has its own directory, hence a separate ESM graph.
export async function evaluate(docsDir, {seeds, rounds = 12}) {
  if (!Array.isArray(seeds) || !seeds.length || ![...seeds].every(validSeed) ||
      new Set(seeds).size !== seeds.length || !validRounds(rounds)) throw Error('Invalid holdout plan');
  const engine = await import(pathToFileURL(join(docsDir, 'rules.js')).href);
  const games = seeds.map((seed, i) => {
    const map = maps[i % maps.length];
    const game = trial(engine, map, seed, rounds);
    if (!isDeepStrictEqual(game, trial(engine, map, seed, rounds)))
      throw Error('Holdout replay diverged for seed ' + seed);
    return {...game, replayed:true};
  });
  return {rounds, games, metrics:metrics(games)};
}

function complete({rounds, games}) {
  if (!validRounds(rounds) || !Array.isArray(games) || !games.length) return false;
  const seeds = new Set();
  for (const [i, g] of games.entries()) {
    if (g?.replayed !== true || !validSeed(g.seed) || seeds.has(g.seed) || g.map !== maps[i % maps.length])
      return false;
    seeds.add(g.seed);
    if (!Number.isSafeInteger(g.orders) || g.orders < 1 || !/^[a-f0-9]{64}$/.test(g.initialHash) ||
        !/^[a-f0-9]{64}$/.test(g.replayHash)) return false;
    if (g.eliminationRound !== null && (!validRounds(g.eliminationRound) || g.eliminationRound > rounds))
      return false;
    if (!Array.isArray(g.development) || g.development.length !== rounds) return false;
    for (const row of g.development) {
      if (!Array.isArray(row) || row.length !== 2 || ![...row].every(x => Number.isSafeInteger(x) && x >= 0))
        return false;
    }
  }
  return true;
}

// The gate measures early development independently of the game score.
// Require a strict gain for the trailing seat on average, no lower overall
// mean, no wider mean gap, and no earlier elimination on ANY paired seed.
export function compare(reference, candidate) {
  if (!reference || !candidate || !complete(reference) || !complete(candidate) ||
      reference.rounds !== candidate.rounds || reference.games.length !== candidate.games.length ||
      reference.games.some(({seed, initialHash}, i) => seed !== candidate.games[i].seed ||
        initialHash !== candidate.games[i].initialHash)) {
    return {pass:false, reasons:['incomplete_or_unpaired_holdout'], deltas:null};
  }
  const before = metrics(reference.games), after = metrics(candidate.games);
  const deltas = {
    trailing:after.trailing - before.trailing,
    mean:after.mean - before.mean,
    gap:after.gap - before.gap
  };
  const reasons = [];
  if (deltas.trailing <= 0) reasons.push('no_trailing_gain');
  if (deltas.mean < 0) reasons.push('lower_mean_development');
  if (deltas.gap > 0) reasons.push('wider_seat_gap');
  const earlierEliminations = candidate.games.filter((g, i) =>
    (g.eliminationRound ?? Infinity) < (reference.games[i].eliminationRound ?? Infinity)).map(g => g.seed);
  if (earlierEliminations.length) reasons.push('earlier_elimination');
  return {pass:!reasons.length, reasons, deltas, earlierEliminations};
}
