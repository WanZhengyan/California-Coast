import test from 'node:test';
import assert from 'node:assert/strict';
import { createHash } from 'node:crypto';
import { BUILDINGS, IMPROVEMENTS } from '../docs/rules.js';
import { NATURAL_WONDERS } from '../docs/natural-wonders.js';
import { FIELD_STATIONS } from '../docs/field-stations.js';
import { FORTIFICATIONS } from '../docs/fortifications.js';
import { buildSiteMesh, hasSiteModel, siteMeshKey } from '../docs/site-meshes.js';

const plains = { terrain: 'plains' };
const livery = { color: '#547b73' };

const hash = (mesh) =>
  createHash('sha256')
    .update(Buffer.from(mesh.vertices.buffer, mesh.vertices.byteOffset, mesh.vertices.byteLength))
    .digest('hex');

function validateSolid(site, mesh) {
  const label = site.kind + '/' + site.item;
  const [xmin, ymin, zmin, xmax, ymax, zmax] = mesh.bounds;
  assert.ok(mesh.vertices.every(Number.isFinite), label);
  assert.equal(mesh.vertices.length, mesh.triangleCount * 27, label);
  assert.ok(mesh.triangleCount > 30 && mesh.triangleCount < 1500, label);
  assert.ok(xmin >= -36 && xmax <= 36 && ymin >= -38 && ymax <= 38, label);
  assert.ok(xmax - xmin > 10 && ymax - ymin > 8 && zmax - zmin > 5, label);
  const directions = new Set();
  for (let i = 0; i < mesh.vertices.length; i += 27) {
    const [nx, ny, nz] = mesh.vertices.subarray(i + 3, i + 6);
    assert.ok(Math.abs(Math.hypot(nx, ny, nz) - 1) < 0.001, label);
    for (const [axis, component] of [nx, ny, nz].entries())
      if (Math.abs(component) > 0.75) directions.add(axis + ':' + Math.sign(component));
  }
  assert.ok(directions.size >= 5, label + ' should have surfaces facing five or more directions');
}

test('every buildable site, improvement, landmark and field station has its own volumetric model', () => {
  const records = {
    facility: BUILDINGS,
    improvement: IMPROVEMENTS,
    nature: NATURAL_WONDERS,
    station: FIELD_STATIONS
  };
  const designs = new Set();
  for (const [kind, items] of Object.entries(records)) {
    for (const item of Object.keys(items)) {
      const site = { kind, item };
      assert.ok(hasSiteModel(site), kind + '/' + item);
      const mesh = buildSiteMesh(site, plains, livery);
      validateSolid(site, mesh);
      assert.ok(!designs.has(hash(mesh)), item + ' duplicated another model');
      designs.add(hash(mesh));
    }
  }
  for (const site of [
    { kind: 'camp', item: 'camp' },
    { kind: 'settlement', item: 'village' },
    { kind: 'works', item: 'workshop' }
  ])
    validateSolid(site, buildSiteMesh(site, plains, livery));
});

test('city models distinguish eras, growth, legacy annexes, each wall, and construction', () => {
  const city = { kind: 'city', item: 'cityCenter', city: { population: 1 } };
  const model = (changes = {}, options = {}) =>
    buildSiteMesh({ ...city, ...changes }, plains, { ...livery, ...options });
  const variants = [
    model(),
    model({ city: { population: 3 } }),
    model({ city: { population: 7 } }),
    ...['industrial', 'modern', 'future'].map((era) => model({}, { era })),
    ...Object.keys(FORTIFICATIONS).map((wall) => model({ wall })),
    model({ annex: 'granary' }),
    model({ annex: 'academy' }),
    model({ construction: 'futureWalls' })
  ];
  const geometries = new Set(variants.map(hash));
  assert.equal(geometries.size, variants.length);
  assert.equal(model(), model({ city: { id: 'another-city', population: 2, hp: 70 } }));
});

test('development respects terrain, ownership, pillage and reconstruction', () => {
  const site = { kind: 'facility', item: 'workshop' };
  const original = buildSiteMesh(site, plains, livery);
  for (const changed of [
    buildSiteMesh(site, { terrain: 'hills' }, livery),
    buildSiteMesh(site, plains, { color: '#e2b68b' }),
    buildSiteMesh({ ...site, pillaged: true }, plains, livery),
    buildSiteMesh({ ...site, construction: 'foundry' }, plains, livery)
  ])
    assert.notEqual(hash(changed), hash(original));
  assert.equal(buildSiteMesh({ ...site, owner: 'other-seat' }, plains, livery), original);
  assert.notEqual(siteMeshKey(site, plains, livery), siteMeshKey({ ...site, pillaged: true }, plains, livery));
});

test('city skylines and working piers keep a raised faction banner within the miniature budget', () => {
  const subjects = [
    ...['frontier', 'industrial', 'modern', 'future'].flatMap(era =>
      [1, 3, 7].map(population => [{kind: 'city', item: 'cityCenter', city: {population}}, era])),
    ...['ucla', 'stanford', 'berkeley', 'caltech'].map(item => [{kind: 'campus', item}]),
    ...['harbor', 'shipyard'].map(item => [{kind: 'harbor', item}])
  ];
  for (const [site, era] of subjects) {
    const mesh = buildSiteMesh(site, plains, {...livery, era});
    validateSolid(site, mesh);
    const flag = [], v = mesh.vertices;
    for (let i = 0; i < v.length; i += 9) {
      if ([0x54, 0x7b, 0x73].every((value, j) => Math.round(v[i + 6 + j] * 255) === value)) {
        flag.push(v[i + 2]);
      }
    }
    assert.ok(Math.max(...flag) - Math.min(...flag) >= 4, site.item);
    if (site.kind === 'city') {
      assert.ok(mesh.bounds[5] >= (era === 'future' ? 45 : era === 'modern' ? 40 : 33), era);
      assert.ok(Math.min(...flag) > 12, 'the banner should fly above the ground floor');
    }
  }
});
