import test from 'node:test';
import assert from 'node:assert/strict';
import { makeMesh, createMeshRenderer, projectMeshPoint } from '../docs/scene-mesh.js';
import { buildSiteMesh } from '../docs/site-meshes.js';

const identity = { cx: 0, cy: 0, width: 64, height: 64, scale: 2, pitch: 1 };
function fakeDocument() {
  return {
    createElement() {
      return {
        getContext(type) {
          if (type !== '2d') return null;
          return {
            createImageData(width, height) {
              return { width, height, data: new Uint8ClampedArray(width * height * 4) };
            },
            putImageData: (image) => {
              this.image = image;
            }
          };
        }
      };
    }
  };
}

function drawSoftware(meshes, camera = identity) {
  let image = null;
  const ctx = {
    save() {},
    restore() {},
    setTransform() {},
    drawImage(surface) {
      image = surface.image;
    }
  };
  const renderer = createMeshRenderer({ document: fakeDocument() });
  assert.equal(renderer.mode, 'canvas');
  renderer.draw(ctx, camera, meshes);
  renderer.destroy();
  return image;
}

test('solid primitives have positive volume, outward unit normals and finite vertices', () => {
  const mesh = makeMesh().box(0, 0, 0, 6, 4, 2, '#abc').finish();
  assert.equal(mesh.triangleCount, 12);
  assert.deepEqual(mesh.bounds, [-3, -2, 0, 3, 2, 2]);
  const sphere = makeMesh().ellipsoid(0, 0, 4, 4, 4, 4, '#d92', 8, 4).finish();
  const upright = makeMesh().cylinder(0, 0, 0, 4, 8, '#0a1').finish();
  const diagonal = makeMesh().beam([-3, 0, 1], [3, 0, 7], 2, '#211', 6).finish();
  for (const [solid, center] of [
    [mesh, [0, 0, 1]],
    [sphere, [0, 0, 4]],
    [upright, [0, 0, 4]],
    [diagonal, [0, 0, 4]]
  ]) {
    assert.ok(solid.vertices.every(Number.isFinite));
    for (let i = 0; i < solid.vertices.length; i += 27) {
      const [x, y, z, nx, ny, nz] = solid.vertices.subarray(i, i + 6);
      assert.ok(Math.abs(Math.hypot(nx, ny, nz) - 1) < 1e-6);
      assert.ok(
        (x - center[0]) * nx + (y - center[1]) * ny + (z - center[2]) * nz > 0,
        'outward flat shading normal'
      );
    }
  }
  const transformed = makeMesh()
    .append(mesh, 5, 4, 1, 2, Math.PI / 2)
    .finish();
  assert.deepEqual(transformed.bounds, [1, -2, 1, 9, 10, 5]);
});

test('the world camera keeps ground alignment and changes parallax at different pitches', () => {
  assert.deepEqual(projectMeshPoint(identity, 4, 6, 9), [40, 44]);
  const tilted = { ...identity, pitch: 0.6 };
  assert.deepEqual(projectMeshPoint(tilted, 4, 6, 0), [40, 39.2]);
  const high = projectMeshPoint(tilted, 4, 6, 9);
  assert.ok(high[0] === 40 && Math.abs(high[1] - 24.8) < 1e-8);
  const side = projectMeshPoint({ ...tilted, yaw: Math.PI / 2 }, 4, 6, 9);
  assert.ok(Math.abs(side[0] - 20) < 1e-8 && Math.abs(side[1] - 22.4) < 1e-8);
});

test('crossing surfaces occlude by interpolated Z even when draw order is reversed', () => {
  const ramp = makeMesh().triangle([-14, -10, -4], [14, -10, 4], [0, 14, 0], '#ff0000').finish();
  const plane = makeMesh().triangle([-14, -10, 0], [14, -10, 0], [0, 14, 0], '#0000ff').finish();
  for (const order of [
    [ramp, plane],
    [plane, ramp]
  ]) {
    const frame = drawSoftware(order);
    const at = (x, y) => Array.from(frame.data.slice((y * 64 + x) * 4, (y * 64 + x) * 4 + 4));
    const left = at(22, 23),
      right = at(40, 23);
    assert.ok(left[2] > 180 && left[0] === 0 && left[3] === 255);
    assert.ok(right[0] > 180 && right[2] === 0 && right[3] === 255);
    assert.equal(at(1, 1)[3], 0);
  }
});

test('model transforms, seat memory lighting and viewport culling also work without WebGL', () => {
  const geometry = makeMesh().box(0, 0, 0, 6, 10, 4, '#ffffff').finish();
  const frame = drawSoftware([
    { mesh: geometry, x: -10, light: 0.3 },
    { mesh: geometry, x: 10, yaw: Math.PI / 2 },
    { mesh: geometry, x: 4000 }
  ]);
  function at(x, y) {
    return frame.data.subarray((y * 64 + x) * 4, (y * 64 + x) * 4 + 4);
  }
  assert.ok(at(12, 31)[0] > 40 && at(12, 31)[0] < 120);
  assert.ok(at(51, 31)[0] > 220);
  assert.equal(at(42, 31)[3], 255);
  assert.equal(at(51, 38)[3], 0);
  assert.equal(at(32, 31)[3], 0);
});

test('world-space daylight separates roof and wall tones while only grazing faces catch a rim', () => {
  const plinth = makeMesh().box(0, 0, 0, 14, 14, 10, '#999').finish();
  const draw = (yaw, pitch) => drawSoftware([plinth], { ...identity, yaw, pitch });
  const pixel = (image, y) => Array.from(image.data.slice((y * 64 + 32) * 4, (y * 64 + 32) * 4 + 3));
  const fromSouth = draw(0, 0.6), fromWest = draw(-Math.PI / 2, 0.6), high = draw(0, 0.97);
  const roof = pixel(fromSouth, 14), wall = pixel(fromSouth, 32);
  assert.ok(roof[0] > roof[1] && roof[1] > roof[2], 'warm roof');
  assert.ok(wall[0] < wall[1] && wall[1] < wall[2], 'cool wall');
  assert.ok(roof[1] - wall[1] > 65, 'depth is visible even on a neutral miniature');
  assert.ok(pixel(fromWest, 32)[0] > wall[0] + 45, 'orbit exposes the sunlit wall');
  assert.ok(pixel(high, 43)[0] > wall[0] + 5, 'grazing light on the same shaded face');
  assert.deepEqual(pixel(fromWest, 14), roof);
  assert.deepEqual(pixel(high, 32), roof);
});

test('bright paint retains highlight detail and the full light response dims in remembered terrain', () => {
  const white = makeMesh().box(0, 0, 0, 6, 6, 3, '#fff').finish();
  const ivory = makeMesh().box(0, 0, 0, 6, 6, 3, '#eee').finish();
  const frame = drawSoftware([{ mesh: white, x: -10 }, ivory, { mesh: white, x: 10, light: 0.5 }]);
  const at = (x, channel) => frame.data[(32 * 64 + x) * 4 + channel];
  for (let c = 0; c < 3; c++) {
    assert.ok(at(12, c) < 255 && at(12, c) > at(32, c), 'ivory and white remain distinct');
    assert.ok(Math.abs(at(52, c) * 2 - at(12, c)) <= 1, 'all components attenuate in memory');
  }
});

test('software scanlines cover narrow, horizontal and reversed triangle edges', () => {
  const shapes = [
    [
      [-9.25, -3.25],
      [12.25, -3.25],
      [10.25, 10.25]
    ],
    [
      [-7.25, 10.25],
      [13.25, 10.25],
      [1.25, -9.25]
    ],
    [
      [-18.15, -10.8],
      [22.4, 10.7],
      [21.75, 12.15]
    ]
  ];
  function edge(a, b, x, y) {
    return (b[0] - a[0]) * (y - a[1]) - (b[1] - a[1]) * (x - a[0]);
  }
  for (const shape of shapes)
    for (const points of [shape, [...shape].reverse()]) {
      const mesh = makeMesh()
        .triangle(...points.map(([x, y]) => [x, y, 0]), '#eee')
        .finish();
      const frame = drawSoftware([mesh], { ...identity, scale: 1 });
      for (let y = 0; y < 64; y++)
        for (let x = 0; x < 64; x++) {
          const signs = points.map((a, i) => edge(a, points[(i + 1) % 3], x + 0.5 - 32, y + 0.5 - 32));
          const inside = signs.every((n) => n >= -1e-7) || signs.every((n) => n <= 1e-7);
          assert.equal(frame.data[(y * 64 + x) * 4 + 3] === 255, inside, 'pixel ' + x + ',' + y);
        }
    }
});

test('orbiting behind two buildings reverses their visible overlap in the software renderer', () => {
  const red = { mesh: makeMesh().box(0, 0, 0, 16, 2, 22, '#ff0000').finish(), y: 5 };
  const blue = { mesh: makeMesh().box(0, 0, 0, 16, 2, 22, '#0000ff').finish(), y: -5 };
  const pixel = (frame, x, y) => frame.data.subarray((y * 64 + x) * 4, (y * 64 + x + 1) * 4);
  for (const order of [[red, blue], [blue, red]]) {
    const front = drawSoftware(order, { ...identity, yaw: 0, pitch: 0.6 });
    const back = drawSoftware(order, { ...identity, yaw: Math.PI, pitch: 0.6 });
    assert.ok(pixel(front, 32, 20)[0] > 80 && pixel(front, 32, 20)[2] === 0);
    assert.ok(pixel(back, 32, 20)[2] > 80 && pixel(back, 32, 20)[0] === 0);
  }
});

test('a worked citrus grove shows ripe fruit across its crown rows at ordinary map zoom', () => {
  const grove = buildSiteMesh({ kind: 'improvement', item: 'orchard' }, { terrain: 'plains' });
  // A tile spans about 52 CSS pixels here. Check the final visible colour so
  // fruit buried inside a larger canopy cannot satisfy the regression.
  for (const yaw of [0, Math.PI / 2, Math.PI, -Math.PI / 2]) {
    const camera = { ...identity, pitch: Math.SQRT1_2, scale: 0.72, yaw };
    const { data, width } = drawSoftware([{ mesh: grove }], camera);
    let pixels = 0, minX = width, maxX = -1;
    for (let i = 0; i < data.length; i += 4) {
      const r = data[i], g = data[i + 1], b = data[i + 2];
      if (!data[i + 3] || r < 160 || r < 1.35 * g || g < 1.8 * b) continue;
      const x = (i / 4) % width;
      pixels++;
      minX = Math.min(minX, x);
      maxX = Math.max(maxX, x);
    }
    assert.ok(pixels >= 35 && maxX - minX >= 16, 'visible fruit at bearing ' + yaw);
  }
});
