import {createHash, randomUUID} from 'node:crypto';
import {
  lstatSync, mkdirSync, readFileSync, readdirSync, realpathSync,
  renameSync, writeFileSync,
} from 'node:fs';
import {dirname, isAbsolute, join, sep} from 'node:path';
import {fileURLToPath} from 'node:url';

const source = fileURLToPath(new URL('../../docs', import.meta.url));

function directory(path) {
  if (!lstatSync(path).isDirectory()) throw Error('Expected a directory without symlinks');
  return path;
}

function root(runDir) {
  if (!isAbsolute(runDir)) throw Error('Expected an absolute run directory');
  const path = realpathSync(directory(runDir));
  const docs = realpathSync(directory(source));
  if (path === docs || path.startsWith(docs + sep)) throw Error('Keep runs outside the game source');
  return path;
}

// Check the nearest existing ancestor before even creating a run folder.
export function ensureOutput(dir) {
  if (!isAbsolute(dir)) throw Error('Expected an absolute run directory');
  let path = dir;
  while (!lstatSync(path, {throwIfNoEntry:false})) path = dirname(path);
  root(path);
}

function branch(rootDir, arm, cohort, create = false) {
  if (!['shared', 'self'].includes(arm) || !['gpt', 'claude', 'gemini', 'deepseek'].includes(cohort))
    throw Error('Unknown arm or cohort');
  const parent = join(rootDir, arm);
  if (create && !lstatSync(parent, {throwIfNoEntry: false})) mkdirSync(parent);
  const path = join(directory(parent), cohort);
  if (create) mkdirSync(path);
  return directory(path);
}

// Hash exact bytes and framed relative names, including all art and nested assets.
// Copies always create fresh files. No symlinks or hard links back to the checkout.
function tree(dir, copyTo, mode = 0o644) {
  const hash = createHash('sha256');
  function walk(prefix) {
    const path = directory(join(dir, prefix));
    if (copyTo) mkdirSync(join(copyTo, prefix));
    for (const name of readdirSync(path).sort()) {
      const key = prefix + name, file = join(dir, key);
      const entry = lstatSync(file);
      if (entry.isDirectory()) {
        walk(key + '/');
      } else {
        if (!entry.isFile()) throw Error('Unexpected link or special file in version');
        const data = readFileSync(file);
        hash.update(JSON.stringify([key, data.length])).update(data);
        if (copyTo) writeFileSync(join(copyTo, key), data, {flag: 'wx', mode});
      }
    }
  }
  walk('');
  return hash.digest('hex');
}

function readRecord(path) {
  if (!lstatSync(path).isFile()) throw Error('Invalid version record');
  return JSON.parse(readFileSync(path, 'utf8'));
}

function record(dir, name, value) {
  const tmp = join(dir, '.' + randomUUID());
  writeFileSync(tmp, JSON.stringify(value, null, 2) + '\n', {flag: 'wx'});
  renameSync(tmp, join(dir, name));
  return value;
}

export function snapshot(runDir) {
  const base = join(root(runDir), 'baseline');
  mkdirSync(base);
  const docsDir = join(base, 'docs');
  const digest = tree(source, docsDir, 0o444);
  record(base, 'version.json', {digest});
  return {docsDir, digest};
}

function baseline(rootDir, copyTo) {
  const base = directory(join(rootDir, 'baseline'));
  const {digest} = readRecord(join(base, 'version.json'));
  const docsDir = join(base, 'docs');
  if (tree(docsDir, copyTo) !== digest) throw Error('Baseline digest mismatch');
  return {docsDir, digest};
}

export function fork(runDir, arm, cohort) {
  const rootDir = root(runDir);
  const dir = branch(rootDir, arm, cohort, true);
  const docsDir = join(dir, 'docs');
  const {digest} = baseline(rootDir, docsDir);
  // Interrupted development or a failed test leaves this local pointer on the baseline.
  record(dir, 'active.json', {active: 'baseline', status: 'pending', digest,
    baselineDigest: digest, candidateDigest: null, reasons: []});
  return docsDir;
}

function open(runDir, arm, cohort) {
  const rootDir = root(runDir);
  const dir = branch(rootDir, arm, cohort);
  const base = baseline(rootDir);
  const state = readRecord(join(dir, 'active.json'));
  if (state.baselineDigest !== base.digest) throw Error('Wrong baseline for this candidate');
  return {dir, state, base};
}

export function seal(runDir, arm, cohort, {pass, reasons = []}) {
  const {dir, state, base} = open(runDir, arm, cohort);
  if (state.status !== 'pending') throw Error('Version already sealed');
  if (typeof pass !== 'boolean' || !Array.isArray(reasons)) throw Error('Invalid evaluation');
  const candidateDigest = tree(join(dir, 'docs'));
  if (candidateDigest === base.digest) reasons = [...reasons, 'no_change'];
  const accept = pass && !reasons.length;
  return record(dir, 'active.json', {...state, status: accept ? 'accepted' : 'rejected',
    active: accept ? 'candidate' : 'baseline', digest: accept ? candidateDigest : base.digest,
    candidateDigest, reasons});
}

export function rollback(runDir, arm, cohort) {
  const {dir, state, base} = open(runDir, arm, cohort);
  if (state.status === 'rolled_back') return state;
  return record(dir, 'active.json', {...state, active: 'baseline', digest: base.digest,
    status: 'rolled_back', priorStatus: state.status});
}

export function resolveActive(runDir, arm, cohort) {
  const {dir, state, base} = open(runDir, arm, cohort);
  if (state.active === 'baseline' && state.digest === base.digest) return base.docsDir;
  const docsDir = join(dir, 'docs');
  if (state.active !== 'candidate' || state.status !== 'accepted' ||
      state.digest !== state.candidateDigest || tree(docsDir) !== state.digest)
    throw Error('Invalid active version or candidate digest mismatch');
  return docsDir;
}
