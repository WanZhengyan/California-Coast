import assert from 'node:assert/strict';
import {test} from 'node:test';
import {
  appendFileSync, mkdtempSync, readFileSync, rmSync, symlinkSync, writeFileSync,
} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {fileURLToPath} from 'node:url';
import {fork, resolveActive, rollback, seal, snapshot} from '../iteration/versions.mjs';

function temporary(t) {
  const dir = mkdtempSync(join(tmpdir(), 'coast-versions-'));
  t.after(() => rmSync(dir, {recursive: true, force: true}));
  return dir;
}

test('branches start from the same game, promote independently and retain rejected files', t => {
  const run = temporary(t);
  const base = snapshot(run);
  const shared = [run, 'shared', 'gpt'], self = [run, 'self', 'gpt'];
  assert.throws(() => snapshot(run), /EEXIST/);
  const first = fork(...shared);
  assert.throws(() => fork(...shared), /EEXIST/);
  assert.equal(resolveActive(...shared), base.docsDir);
  const read = dir => readFileSync(join(dir, 'rules.js'), 'utf8');
  const original = read(base.docsDir);
  appendFileSync(join(first, 'rules.js'), '\n// One version\n');
  const accepted = seal(...shared, {pass: true});
  assert.equal(accepted.active, 'candidate');
  assert.notEqual(accepted.digest, base.digest);
  const second = fork(...self);
  assert.equal(read(second), original);
  appendFileSync(join(second, 'rules.js'), '\n// Another version\n');
  const rejected = seal(...self, {pass: false, reasons: ['regression']});
  assert.equal(rejected.digest, base.digest);
  assert.equal(resolveActive(...self), base.docsDir);
  assert.match(read(second), /Another version/);
  assert.equal(resolveActive(...shared), first);
  assert.throws(() => seal(...self, {pass: true}), /already sealed/);
  appendFileSync(join(first, 'rules.js'), '\n// Later edits\n');
  assert.throws(() => resolveActive(...shared), /digest mismatch/);
  const restored = rollback(...shared);
  assert.deepEqual(rollback(...shared), restored);
  assert.equal(resolveActive(...shared), base.docsDir);
  assert.equal(restored.candidateDigest, accepted.digest);
  assert.equal(read(base.docsDir), original);
});

test('identical versions never advance and a modified baseline cannot be restored', t => {
  const run = temporary(t);
  const {docsDir} = snapshot(run);
  const args = [run, 'shared', 'gemini'];
  fork(...args);
  const result = seal(...args, {pass: true});
  assert.equal(result.active, 'baseline');
  assert.ok(result.reasons.includes('no_change'));
  writeFileSync(join(docsDir, 'art', 'extra.svg'), '');
  assert.throws(() => rollback(...args), /Baseline digest/);
  assert.throws(() => fork(run, 'self', 'claude'), /Baseline digest/);
});

test('version paths reject traversal, nested source outputs and symlinks', t => {
  const run = temporary(t);
  const docs = fileURLToPath(new URL('../../docs/art', import.meta.url));
  assert.throws(() => snapshot(docs), /outside/);
  assert.throws(() => fork(run, '..', 'gpt'), /Unknown arm/);
  assert.throws(() => fork(run, 'self', '../gpt'), /Unknown arm/);
  symlinkSync(temporary(t), join(run, 'shared'), 'junction');
  assert.throws(() => fork(run, 'shared', 'deepseek'), /symlinks/);
});
