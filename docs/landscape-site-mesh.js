import { palette, house, flatHall, roof, evergreen, tree } from './architecture-mesh.js';
import { material } from './surface-light.js';

// The shape of the land and the type of public work are independent: e.g. the
// boardwalk goes on an adjacent buildable parcel, not on the wetland itself.
function stone(m, x, y, z, w, d, h, color = palette.concrete) {
  m.ellipsoid(x, y, z + h * 0.38, w, d, h * 0.62, color, 6, 3);
}
function pool(m, x, y, w, d, color = palette.water) {
  m.ellipsoid(x, y, 0.9, w + 1.1, d + 1.1, 0.6, '#407778', 10, 3);
  m.ellipsoid(x, y, 1.1, w, d, 0.75, color, 10, 4);
  for (const side of [-1, 1]) {
    const px = x + side * w * 0.26, py = y - side * d * 0.24;
    m.triangle([px - w * 0.35, py, 1.83], [px + w * 0.12, py - 0.46, 1.89], [px, py + 0.47, 1.9], '#b9ddd0');
  }
}
function reeds(m, x, y, h) {
  for (const [dx, dy, v] of [
    [-1.8, 0, 0.7],
    [0, 0.7, 1],
    [2.2, 0, 0.79]
  ]) {
    m.beam([x + dx, y + dy, 1], [x + dx + 0.6, y + dy - 0.5, h * v], 0.52, palette.green, 4);
    m.ellipsoid(x + dx + 0.7, y + dy - 0.55, h * v, 0.59, 0.55, 1.15, palette.timber, 5, 2);
  }
}
function walk(m, x1, y1, z1, x2, y2, z2, w = 5, rail = true) {
  // A planked trail of any direction, with supports down to the terrain.
  const length = Math.hypot(x2 - x1, y2 - y1),
    steps = Math.max(1, Math.ceil(length / 3.3));
  const sx = (-(y2 - y1) * w) / (2 * length),
    sy = ((x2 - x1) * w) / (2 * length);
  const at = (t, side, above = 0) => [
    x1 + t * (x2 - x1) + side * sx,
    y1 + t * (y2 - y1) + side * sy,
    z1 + t * (z2 - z1) + above
  ];
  for (let i = 0; i < steps; i++) {
    const a = at(i / steps, 1),
      b = at(i / steps, -1),
      c = at((i + 0.96) / steps, -1),
      d = at((i + 0.96) / steps, 1);
    const color = i % 3 === 0 ? '#c09a65' : '#ad845c';
    m.triangle(a, b, c, color);
    m.triangle(a, c, d, color);
    const plank = [a, b, c, d];
    for (let edge = 0; edge < plank.length; edge++) {
      const u = plank[edge],
        v = plank[(edge + 1) % plank.length];
      const lowU = [u[0], u[1], u[2] - 0.45],
        lowV = [v[0], v[1], v[2] - 0.45];
      m.triangle(lowU, lowV, v, color);
      m.triangle(lowU, v, u, color);
    }
  }
  for (const side of [-1, 1]) {
    m.beam(at(0, side, -0.6), at(1, side, -0.6), 0.75, palette.timber, 4);
    if (rail) m.beam(at(0, side, 3.4), at(1, side, 3.4), 0.47, palette.limestone, 4);
    for (const t of [0, 0.5, 1]) {
      const p = at(t, side);
      m.beam([p[0], p[1], 0], at(t, side, rail ? 3.5 : 0.2), 0.58, palette.timber, 4);
    }
  }
}
function torrey(m, x, y, h) {
  m.beam([x, y, 0], [x + 1.8, y, h * 0.61], 1.1, palette.timber, 6);
  m.beam([x + 1, y, h * 0.32], [x - 3.3, y - 1, h * 0.7], 0.85, palette.timber, 6);
  m.ellipsoid(x - 3.5, y - 1, h * 0.7, h * 0.33, h * 0.19, h * 0.16, '#557753', 7, 3);
  m.ellipsoid(x + 2.1, y, h * 0.9, h * 0.38, h * 0.23, h * 0.19, palette.pine, 7, 3);
  if (h > 9) {
    m.beam([x + 1.4, y, h * 0.47], [x + h * 0.32, y + 1, h * 0.69], 0.65, palette.timber, 5);
    m.ellipsoid(x + h * 0.32, y + 1, h * 0.69, h * 0.27, h * 0.23, h * 0.14, '#629650', 7, 3);
    m.ellipsoid(x - 0.6, y - 0.6, h, h * 0.26, h * 0.24, h * 0.135, '#738f50', 6, 3);
  }
}
function marsh(m, salt = false) {
  pool(m, -3, 1, 16, 6, salt ? '#7ca6a1' : '#54948f');
  for (const [x, y, h] of [
    [-13, 6, 7],
    [-8, -6, 8],
    [2, 4, 9],
    [9, -2, 8],
    [15, -7, 9]
  ])
    reeds(m, x, y, h);
  if (salt) {
    pool(m, 12, 7, 7, 3.2, palette.water);
    stone(m, 12, -8, 0.5, 4.6, 3, 2, '#b4af95');
  }
}
function farmhouse(m) {
  // Straight wheat beds, a red barn and a cylindrical grain silo read as
  // agriculture even when the camera is too far away to see individual ears.
  for (const x of [-17, -10, -3, 4, 11, 18]) {
    const d = 33 - Math.abs(x) * 0.38;
    m.box(x, 1, 0.1, 5.9, d, 1.2, '#835b32');
    roof(m, x, 1, 1.3, 5.4, d, 2.3, x < 0 ? '#dfae42' : '#e7bd55');
  }
  house(m, -9, -9, 14, 10, 7.2, '#a14c37', '#774337', 4.6);
  m.cylinder(3, -11, 0.6, 3.2, 11.8, '#c6be99', 8);
  m.cone(3, -11, 12.4, 3.45, 2.1, palette.slate, 8);
  for (const x of [-10, 1])
    m.beam([x - 3.5, 11.5, 4.6], [x + 3.5, 11.5, 4.6], 2.6, '#e8ad42', 7);
}
// Trace the same seam around every face. The quarry has nearly level cuts,
// while the iron lode dips sharply through a broken ridge.
function rockLayers(m, x, y, w, d, h, outline, layers) {
  let lower;
  for (const [height, scale, color] of layers) {
    const upper = outline.map(([u, v, rise]) => {
      const shift = rise * height * .5;
      return [x + w * (u * scale + shift), y + d * (v * scale - shift), h * height * (1 + rise)];
    });
    if (lower) {
      for (let i = 0; i < upper.length; i++) {
        const j = (i + 1) % upper.length;
        m.triangle(lower[i], lower[j], upper[i], color);
        m.triangle(upper[i], lower[j], upper[j], color);
      }
    }
    lower = upper;
  }
  const top = layers.at(-1)[2];
  for (let i = 0; i < lower.length; i++)
    m.triangle(lower[i], lower[(i + 1) % lower.length], [x, y, h], top);
}

function tailings(m, x, y, size, color) {
  // Loose angular spalls tipped onto the yard below the working face.
  const apex = [x + .32 * size, y - .17 * size, size];
  const foot = [[-1,-.2],[-.12,-.81],[.76,-.55],[1,.32],[-.21,.75]]
    .map(([u,v]) => [x + size * u, y + size * v, 0]);
  for (let i = 0; i < foot.length; i++) m.triangle(foot[i], foot[(i + 1) % foot.length], apex, color);
}

function quarry(m) {
  m.material(material.stone);
  // Each bench is split along vertical saw cuts. The setback at right
  // leaves the derrick a clear swing from the cut face to the stacked blocks.
  const cut = [[-1,-.68,0],[-.72,-1,.06],[.89,-1,.02],[1,.72,-.02],
    [.64,1,-.035],[-.79,1,.01],[-1,.59,-.065]];
  for (const [x, y, w, d, h, lip] of [
    [-9,-10,6.5,4.7,13.1,'#e9d9b9'],[2,-10.5,4.3,5.1,15.2,'#fff0ce'],[10,-9,3.5,4.8,11.5,'#e6d4b5'],
    [-13,-1,5.8,5.8,9.6,'#ffebc7'],[.1,-1.5,7,4.6,8.7,'#e9daba'],[12.4,-1,5,5.4,9.4,'#f7e3be'],
    [-12,7.3,5.1,3.4,5.2,'#ead4b0'],[-.1,6.1,6.5,3.5,3.7,'#f6e7ce']
  ]) {
    rockLayers(m, x, y, w, d, h, cut, [
      [0,1], [.57,.98,'#b9a682'], [.65,.95,'#7f6949'], [.89,.97,'#e8cd9a'], [1,.84,lip]
    ]);
  }
  for (const [x,y,size] of [[-15,10,2.3],[-13,11.7,1.34],[-12,10.6,1.8],[-16.3,9.5,1.25],[7.9,6,2.2],[7.4,8,1.2]]) {
    tailings(m, x, y, size, '#f7e6bc');
  }
  for (const [x, y, z] of [[-7, 14, 0], [2, 14, 0], [-4.4, 14, 3.5]]) {
    m.box(x, y, z, 8.1, 4.8, 3.4, '#ecdcbb');
    m.box(x, y, z + 3.4, 7.8, 4.4, .1, '#fff0cd');
  }
  m.shadeRock().material(material.scenery);
  const crown = [13, 9, 18], boom = [2, 14, 13];
  for (const foot of [[10,7,0],[16,7,0],[12,13,0]]) m.beam(foot, crown, .85, palette.timber, 4);
  m.box(13,9,0,3,3,4,'#765637');
  m.beam([13,9,3], boom, .9, '#bc8747', 4);
  m.beam(crown, boom, .31, palette.dark, 4);
  m.beam(boom, [2,14,4.5], .25, palette.dark, 4);
  m.box(2,14,3.5,1.6,1.6,1.4,palette.iron);
}
function campfire(m) {
  for (let i = 0; i < 7; i++) {
    const angle = (i * 2 * Math.PI) / 7;
    stone(m, 4.1 * Math.cos(angle), 4.1 * Math.sin(angle), 0.1, 1.25, 1.3, 1.7, palette.concrete);
  }
  m.cone(0, 0, 0.4, 2.5, 5, '#d3733b', 6);
  m.cone(-0.6, 0.4, 0.3, 1.35, 3.8, '#eeae55', 6);
}
function tent(m, x, y, sz, col) {
  const w = sz * 0.52,
    d = sz * 0.68,
    h = sz * 0.9;
  const a = [x - w, y - d, 0.3],
    b = [x + w, y - d, 0.3],
    c = [x + w, y + d, 0.3],
    e = [x - w, y + d, 0.3];
  const ridgeBack = [x, y - d, h],
    ridgeFront = [x, y + d, h];
  m.triangle(a, ridgeBack, ridgeFront, col);
  m.triangle(a, ridgeFront, e, col);
  m.triangle(ridgeBack, b, c, col);
  m.triangle(ridgeBack, c, ridgeFront, col);
  m.triangle(b, ridgeBack, a, col);
  // The front flaps leave a deep triangular opening in the canvas.
  const throat = [x, y + d - 0.7, h * 0.79];
  m.triangle([x - w * 0.64, y + d - 0.6, 0.4], [x + w * 0.64, y + d - 0.6, 0.4], throat, palette.dark);
  m.triangle(e, ridgeFront, [x - w * 0.4, y + d + 0.2, 0.35], '#d9b285');
  m.triangle([x + w * 0.43, y + d + 0.2, 0.35], ridgeFront, c, '#d2a27d');
  m.beam(ridgeBack, ridgeFront, 0.38, palette.timber, 5);
  for (const side of [-1, 1]) {
    m.beam(
      [x + side * w * 0.65, y + d, h * 0.4],
      [x + side * (w + 2.5), y + d + 1.9, 0.35],
      0.27,
      palette.limestone,
      4
    );
  }
}
export const improvements = {
  farm: farmhouse,
  orchard(m) {
    // Regular rows and a harvest bin distinguish a working orchard from a
    // wild citrus grove. Fruit sits on the outside and top of every crown.
    for (const y of [-8, 7]) {
      m.box(0, y, 0.12, 40, 7.4, 0.6, '#996f46');
      for (const x of [-15, 0, 15]) {
        const h = x === 0 ? 9.6 : 8.8;
        m.cylinder(x, y, 0.7, 1.3, h - 0.7, palette.timber, 5);
        m.ellipsoid(x, y, h, 6.7, 5.9, 5, y < 0 ? '#4b7848' : '#62894a', 7, 3);
        for (const [dx, dy, dz] of [[4.8, 1.8, 1.6], [-3.6, 3.6, 1.6], [-1, -3.4, 3.5], [1.7, 0.3, 4.6]])
          m.ellipsoid(x + dx, y + dy, h + dz, 2, 2, 2.1, dz > 3 ? '#ffac42' : '#f28a28', 6, 2);
      }
    }
    m.box(0, 16.3, 0, 9.2, 5.5, 3.3, '#986942');
    m.box(0, 16.3, 3.3, 7.9, 4.3, 0.75, '#ec9637');
  },
  mine(m) {
    m.material(material.stone);
    const fault = [[-1,-.12,-.14],[-.54,-.83,.17],[.22,-1,.09],[1,-.33,-.08],
      [.71,.55,-.19],[.24,.98,.07],[-.45,.65,-.19],[-.92,.61,.12]];
    for (const [x,y,w,d,h] of [[-9,-5,11,9,15],[-13,3,7,7,7.7],[3,-9,10,6,11.5],[12,-3,6,7,8]]) {
      rockLayers(m, x, y, w, d, h, fault, [
        [0,1], [.31,.79,'#4f4340'], [.49,.87,'#ad4323'], [.56,.74,'#f08c46'],
        [.93,.51,'#3f434b'], [1,.37,'#94a1a6']
      ]);
    }
    for (const [x,y,size] of [[-10,8,3.5],[-14,10,1.8],[-8,11,1.5],[13,5,3.8],[15,7,2.2],[11,8,1.65],[8,11,1.1]]) {
      tailings(m, x, y, size, size > 2.5 ? '#4f4241' : '#c66a39');
    }
    m.shadeRock().material(material.scenery);
    // Sloping headframe and a dark portal over the ore-cart tracks.
    const back = -5, front = 3.8;
    for (const x of [-4.2, 7.2]) {
      m.beam([x - 2, back - 5, 0], [x, back, 19.3], 1.25, palette.timber, 5);
      m.beam([x, front + 1.9, 0], [x, back, 19.3], 1.25, palette.timber, 5);
    }
    m.box(1.5, back, 18.8, 14.7, 4.2, 2.6, '#c28855');
    m.beam([-3, back, 21.8], [6, back, 21.8], 2.4, palette.iron, 8);
    for (const x of [-3,6]) m.beam([x-.43, back, 21.8], [x+.43, back, 21.8], 3, '#a3a8a5', 8);
    for (const x of [-4.2,7.2]) m.beam([x,0,10.5],[3-x,back,19.3],.54,'#cd9254',4);
    m.box(1.5, 0.4, 0, 9.8, 4.1, 9.3, palette.dark);
    for (const x of [-4.2, 7.2]) m.box(x, front, 0, 2, 3.3, 9.6, '#a16c45');
    m.box(1.5, front, 9.2, 14.1, 3.3, 2.2, '#bc8a59');
    for (const y of [7, 11, 15]) m.box(1.5, y, 0.2, 10.5, 1.3, 0.8, palette.timber);
    for (const x of [-1.5, 4.5]) m.box(x, 10.8, 1, 1, 15.2, 0.65, palette.iron);
    for (const x of [-1.5,4.5]) for (const y of [11,14.3])
      m.beam([x-.56,y,2.6],[x+.56,y,2.6],1,'#303538',6);
    m.box(1.5, 12.6, 2.8, 7.5, 5, 2.9, '#69594d');
    m.box(1.5, 12.6, 5.5, 8, 5.5, .55, '#98a1a0');
    m.material(material.stone);
    stone(m, 1, 12.8, 6, 3, 2, 2.7, '#b9613a');
    stone(m, 3.6, 12.2, 6, 1.55, 1.8, 2.2, '#4a4750');
    m.material(material.scenery);
  },
  lumberCamp(m) {
    house(m, -5, -7, 16, 10, 6.8, palette.timber, palette.slate);
    evergreen(m, -16, -1.5, 19);
    evergreen(m, -10.5, 4.6, 15, '#567753');
    // The exposed pale cross-sections make the stack readable from either end.
    for (const [y, z] of [[0, 2.9], [5.5, 2.9], [11, 2.9], [2.75, 7.35], [8.25, 7.35]]) {
      m.beam([-1.3, y, z], [18.8, y, z], 2.55, '#e2ae6f', 7);
      m.beam([-1, y, z], [18.5, y, z], 2.9, '#785136', 7);
    }
  },
  quarry,
  fishery(m) {
    walk(m, -17, -3.5, 3.5, 16, -3.5, 3.5, 5.4, false);
    house(m, -8, -8.5, 11, 7.5, 6.4, palette.stucco, '#467a88', 3.8, 3.5);
    // A floating seine pen has a teal net bed, a timber float line and buoys.
    m.box(4.5, 5.2, 0.3, 19, 11.8, 0.5, '#3d777b');
    for (const x of [-5, 14]) m.box(x, 5.2, 1.1, 1.2, 12.8, 1, palette.timber);
    for (const y of [-0.7, 11.1]) m.box(4.5, y, 1.1, 19.8, 1.2, 1, palette.timber);
    for (const x of [-5, 4.5, 14]) {
      m.ellipsoid(x, 11.1, 2, 1.3, 1.3, 1.5, '#edbd73', 6, 2);
      m.ellipsoid(x, -0.7, 2, 1.3, 1.3, 1.5, '#edbd73', 6, 2);
    }
    for (const [x,y] of [[0,3],[6.8,6.4]]) {
      m.ellipsoid(x, y, 1, 3.5, 1.2, 1.3, '#d7e6da', 6, 2);
      m.triangle([x - 2.3,y,1.2],[x - 5.8,y - 1.55,1.2],[x - 5.8,y + 1.55,1.2],'#bed8cf');
    }
    m.ellipsoid(-12.5, 5.5, 1.3, 2.3, 7.8, 1.8, '#c07950', 8, 3);
    m.box(-12.5, 5.5, 2.7, 2.7, 7.4, 0.7, '#ebcd9a');
  }
};
// Eroded coastal outcrops have sloping strata and weathered edges. Keep the
// formation deterministic so the inspector shows the same facets as the board.
function crag(m, x, y, w, d, h, colors) {
  const profile = [[0, 1], [0.34, 0.84], [0.46, 0.8], [0.77, 0.61], [0.92, 0.49]];
  const rows = profile.map(([lift, radius], level) => Array.from({ length: 9 }, (_, i) => {
    const angle = i * 2 * Math.PI / 9 + x * 0.12 + level * 0.055;
    const r = radius * (1 + 0.16 * Math.cos(i * 3.4 + y));
    return [
      x + w * (r * Math.cos(angle) + lift * 0.1),
      y + d * (r * Math.sin(angle) - lift * 0.12),
      h * lift * (1 + 0.14 * Math.sin(angle * 2))
    ];
  }));
  for (let level = 0; level < rows.length; level++) {
    const row = rows[level], next = rows[level + 1];
    for (let i = 0; i < row.length; i++) {
      const j = (i + 1) % row.length;
      if (!next) m.triangle(row[i], row[j], [x, y, h * 1.04], colors[4]);
      else {
        m.triangle(row[i], row[j], next[i], colors[level]);
        m.triangle(next[i], row[j], next[j], colors[level]);
      }
    }
  }
}
const sandstone = ['#956040', '#d3a872', '#af7650', '#c99563', '#dcbe86'];
const chaparral = ['#8a7353', '#a59368', '#807543', '#9b9d53', '#c1ad63'];
const coastalRock = ['#756559', '#b99a70', '#978473', '#afa084', '#b0a478'];

function spur(m, x, y, w, h, crest) {
  // A spur has an off-center summit, incised lower gullies and a rocky crest.
  const peak = [x - w * 0.23, y, h];
  const ridge = Array.from({ length: 12 }, (_, i) => {
    const a = i * Math.PI / 6;
    const point = (r, z) => [x + Math.cos(a) * w * r, y + Math.sin(a) * w * r * 0.8, z];
    return [point(i % 2 ? 0.8 : 1, 0), point(i % 2 ? 0.28 : 0.5, h * (0.53 + Math.cos(a * 3) * 0.085))];
  });
  for (let i = 0; i < ridge.length; i++) {
    const [a, b] = ridge[i], [c, d] = ridge[(i + 1) % ridge.length];
    m.triangle(a, c, b, i % 2 ? '#a4925a' : '#778446');
    m.triangle(c, d, b, i % 3 ? '#878851' : '#b0a070');
    m.triangle(b, d, peak, i % 2 ? crest : '#cdb48b');
  }
}

export const naturalPlaces = {
  paintedCave(m) {
    pool(m,0,4,17,13,'#599895');
    crag(m, -12, 0, 9, 9, 16, coastalRock);
    crag(m, 12, 0, 9, 9, 16, coastalRock);
    stone(m,.2,-1,12,15,7.5,8,'#918476');
    stone(m,-2,-7,2,10,4,12,'#4b4d51');
    for(const [x,y,z] of [[-14,5,8],[10,6,9],[5,3,17]])stone(m,x,y,z,2.4,1.5,1.6,'#c6a467');
  },
  torreyPinesGrove(m) {
    stone(m,2,-2,0,16,8,5,'#a09a6e');
    torrey(m,-12,4,15);torrey(m,0,-4,23);torrey(m,11,4,18);
  },
  mountOrizaba(m) {
    spur(m, -7, -3, 13, 16, '#ab855c');
    spur(m, 6, 0, 16, 24, '#ab855c');
    for (const [x, y] of [[-9, 6], [-5, 8], [12, 8]]) grassTuft(m, x, y, 4.5);
    for(const [x,y] of [[-14,4],[-7,8],[11,7]])stone(m,x,y,0,4,3,3,'#758056');
  },
  islandSignalPeak(m) {
    crag(m, -2, -1, 18, 12, 13, chaparral);
    crag(m, 11, 3, 9, 7, 7, chaparral);
    for(const [x,y,z] of [[-11,-3,9],[-5,5,10],[1,1,12],[9,4,7]])stone(m,x,y,z,2,1.5,1.4,'#e9bd52');
  },
  littleHarbor(m) {
    pool(m,-10,5,12,7,'#68afae');pool(m,12,5,9,6,'#6bb3ae');
    crag(m, 0, -3, 8, 10, 13, chaparral);
    crag(m, -16, -2, 6, 7, 8, coastalRock);
    reeds(m, 0, 8, 6);
  },
  laBrea(m) {
    pool(m, -4, 1, 14, 9, '#3f4941');
    pool(m, 8, -7, 6, 3.9, '#505048');
    for (const x of [-10, -5, 0, 5]) {
      m.beam([x, -1, 1.5], [x - 1.7, -1.8, 4.2], 0.6, palette.stucco);
      m.beam([x, -1, 1.5], [x + 1.5, 0.6, 3.7], 0.6, palette.stucco);
    }
    reeds(m, 11, 6, 7);
  },
  topanga(m) {
    crag(m, -7, -3, 11, 8, 13, sandstone);
    crag(m, 7, -5, 8, 7, 10, sandstone);
    torrey(m, 2, 4, 12);
    tree(m, -12, 5, 6.8);
  },
  mountTam(m) {
    spur(m, -5, 0, 15, 22, '#677c64');
    spur(m, 8, 2, 11, 14, '#879377');
    evergreen(m, -8, 9, 9);
    stone(m, -5, 0.5, 17, 3, 3, 4, '#adb3a0');
    evergreen(m, 10, -5, 9);
  },
  southBayMarsh(m) {
    marsh(m, true);
  },
  torreyPines(m) {
    crag(m, 0, -1, 15, 9, 5, sandstone);
    grassTuft(m, -2, 8.5, 5.7);
    torrey(m, -6, 1, 19);
    torrey(m, 7, -2, 14);
  },
  cabrilloTidePools(m) {
    for (const [x, y, w, d] of [
      [-8, -4, 7, 4.4],
      [7, 4, 8.8, 5.6],
      [-3, 8, 4.8, 3.3]
    ]) {
      stone(m, x, y, 0.1, w + 1.8, d + 1.4, 2.8, '#998b75');
      pool(m, x, y, w * 0.83, d * 0.72, '#69adad');
    }
    stone(m, 9, -8, 0.5, 6, 3.7, 6, palette.concrete);
  },
  ballonaWetlands(m) {
    marsh(m);
    tree(m, 13, 4, 8.3, '#749568');
  },
  muirWoods(m) {
    for (const [x, y, h] of [
      [-11, -6, 26],
      [0, -6, 34],
      [11, -3, 27],
      [-7, 7, 19],
      [6, 8, 23]
    ])
      evergreen(m, x, y, h);
  },
  missionGorge(m) {
    for (const [x, y, w, d, h] of [
      [-12, -5, 7, 5, 18],
      [-9, 4, 6, 6, 12],
      [10, -1, 8, 7, 19],
      [13, 8, 5, 4, 10]
    ])
      crag(m, x, y, w, d, h, sandstone);
    for (const x of [-5, 6]) grassTuft(m, x, 10, 6);
    pool(m, 0, 5, 4.2, 12, palette.water);
  }
};
// The live oak spreads out on bent limbs, unlike the upright orchard trees.
function liveOak(m, x, y, s) {
  const point = (dx, dy, z) => [x + dx * s, y + dy * s, z * s];
  m.beam(point(0, 0, 0), point(-1, 1, 7), 2.25 * s, '#684e39', 7);
  for (const [dx, dy, z, tint] of [
    [-7, 1, 12, '#526e45'], [5, -4, 15, '#496544'],
    [6, 4, 11, '#68804c'], [-2, -3, 17, '#738653']
  ]) {
    m.beam(point(-1, 1, 6), point(dx, dy, z), 1.25 * s, '#78583f', 6);
    m.ellipsoid(...point(dx, dy, z), 7.3 * s, 6 * s, 4.4 * s, tint, 8, 4);
  }
}

function grassTuft(m, x, y, h) {
  for (const [dx, dy, tint] of [[1, 0, '#83925f'], [-0.6, 0.8, '#9aa368'], [-0.4, -0.9, '#708055']])
    m.triangle([x - dy, y + dx, 0.5], [x + dy, y - dx, 0.5], [x + dx * 2, y + dy * 2, h], tint);
}

function poppy(m, x, y, h, radius) {
  m.beam([x - 0.7, y, 0.4], [x, y, h], 0.4, '#68814e', 4);
  // Each cup has four folded, open petals around a golden center.
  for (let i = 0; i < 4; i++) {
    const tip = (angle, r, z) => [x + r * Math.cos(angle), y + r * Math.sin(angle), z];
    const a = i * Math.PI / 2 + 0.3;
    const lip = tip(a, radius, h + radius * 0.82);
    const left = tip(a - 0.65, radius * 0.9, h + radius * 0.71);
    const right = tip(a + 0.65, radius * 0.9, h + radius * 0.68);
    m.triangle([x, y, h], left, lip, '#ffae32');
    m.triangle([x, y, h], lip, right, '#ef862d');
  }
  m.ellipsoid(x, y, h + radius * 0.34, radius * 0.38, radius * 0.38, radius * 0.23, '#ffd663', 5, 2);
}

export const scenicProjects = {
  liveOakGrove(m) {
    m.ellipsoid(-1, -1, 0.65, 18, 13, 1.3, '#839165', 9, 3);
    liveOak(m, -5, -4, 1.1);
    liveOak(m, 9, 4, 0.77);
    for (const [x, y] of [[-13, 4], [-9, 8], [-2, 7], [3, 4], [12, -6], [14, 0]]) grassTuft(m, x, y, 3.4);
    for (const [x, y] of [[-12, 7], [5, -9], [-3, 9]])
      stone(m, x, y, 0.3, 2.7, 2.1, 1.8, '#ad9b79');
  },
  poppyReserve(m) {
    m.ellipsoid(0, 0, 0.85, 19, 14, 1.5, '#8a975c', 10, 3);
    for (const [x, y, r] of [[-9, -5, 7], [2, -7, 6], [10, -2, 5], [-2, 2, 8], [8, 6, 6], [-10, 6, 4]])
      m.ellipsoid(x, y, 1.9, r, r * 0.66, 0.85, '#ada25b', 8, 4);
    for (const [x, y] of [[-14, -1], [-8, -9], [-3, -5], [3, -4], [10, -7], [14, 2], [6, 9], [-3, 9], [-10, 1]])
      grassTuft(m, x, y, 4.5);
    for (const [x, y, h] of [[-10, -5, 3], [-8, -2, 4], [0, -7, 4], [1, -3, 3], [8, -2, 4], [11, 2, 3], [5, 4, 4], [-1, 1, 4], [-9, 5, 3], [-6, 6, 4]])
      poppy(m, x, y, h, 1.75);
    for (const [x, y, h, r] of [
      [-12, -4, 5, 2.9], [-5, -7, 7, 3.5], [3, -8, 5, 3.1], [11, -3, 6, 3.2],
      [-12, 5, 4, 2.7], [-4, 2, 5.5, 3.3], [2, 5, 7, 3.6], [10, 7, 4.5, 2.9]
    ]) poppy(m, x, y, h, r);
  },
  ridgeLookout(m) {
    m.ellipsoid(-2, -1.5, 2, 19, 12, 6, '#8d9368', 9, 4);
    m.ellipsoid(-5, -4, 6, 13, 9, 10, '#a39279', 7, 5);
    m.ellipsoid(7, 1, 4, 10, 8, 5, '#b7a789', 7, 4);
    stone(m, -14, 1, 0, 6, 5, 9, '#9a8e77');
    stone(m, -7, 8, 0, 4.5, 3, 4, '#baab91');
    evergreen(m, -12, -6.5, 15, '#526f4f');
    walk(m, -14, 11, 1, 12, 7, 6, 3.8, false);
    walk(m, 12, 7, 6, -4, 0, 15.1, 3.8, false);
    m.box(-5, -3, 15.2, 10, 7.5, 1.2, '#b79467');
    for (const x of [-9.5, -0.5]) {
      m.box(x, -6.3, 14.5, 0.9, 0.9, 4.8, palette.timber);
      m.box(x, 0.3, 14.5, 0.9, 0.9, 4.8, palette.timber);
      m.beam([x, -6.3, 19], [x, 0.3, 19], 0.55, palette.limestone, 4);
    }
    m.beam([-9.5, -6.3, 19], [-0.5, -6.3, 19], 0.55, palette.limestone, 4);
    evergreen(m, 13.5, -5, 10, '#647858');
  },
  paintedCaveGauge(m) {
    pool(m,0,4,16,9,'#63a39e');house(m,10,-5,11,8,6,palette.stucco,palette.green,3);
    walk(m,-14,6,3,9,2,3,4.5,false);
    m.cylinder(-10,6,1,1.15,13,palette.limestone,6);
    for(const z of [5,8,11])m.cylinder(-10,6,z,1.2,1.4,'#ac604b',6);
  },
  islandPineNursery(m) {
    for(const y of [-5,3]) {
      m.box(-5,y,1,19,5,1.3,'#967853');
      for(const x of [-12,-5,2])torrey(m,x,y,7);
    }
    house(m,11,4,10,8,6,palette.stucco,palette.green,3);
  },
  orizabaSurvey(m) {
    stone(m,-10,-3,0,11,8,9,'#ac9c71');house(m,7,1,14,10,9,palette.stucco,palette.blue,4);
    for(const [x,y] of [[-14,1],[-5,3],[-9,-7]])m.beam([x,y,4],[-10,-2,17],.75,palette.timber,5);
    m.cylinder(-10,-2,16,2.3,2.5,palette.brass,7);
  },
  signalPeakBlind(m) {
    stone(m,-8,1,0,11,8,6,'#a59e71');flatHall(m,2,0,19,12,8,'#b29e73',palette.green,3);
    m.box(2,6.2,8,13,.8,2,palette.dark);walk(m,15,8,1,9,1,3,4.5);
  },
  littleHarborLanding(m) {
    pool(m,-6,5,15,8,'#64aaa8');house(m,7,-5,13,9,6,palette.stucco,palette.green,3);
    walk(m,-16,3,3,1,1,3,4.8,false);walk(m,1,1,3,15,8,3,4.8,false);
    m.box(13,5,3,5,4,3,palette.timber);
  },
  laBreaFieldLab(m) {
    pool(m, -8, 5, 7, 4.2, '#464b41');
    flatHall(m, 6, -3, 15, 11, 8, palette.stucco, palette.slate);
    for (const x of [-13, -4]) for (const y of [-7, 0]) m.box(x, y, 0, 0.8, 0.8, 7.9, palette.timber);
    roof(m, -8.5, -3.5, 7.9, 12.5, 10, 2.6, '#d4b675');
  },
  topangaTrail(m) {
    walk(m, -15, 7, 1, -4, 0, 3, 4, false);
    walk(m, -4, 0, 3, 13, -5, 5, 4, false);
    stone(m, 6, 6, 0, 5, 4, 5, palette.sand);
    torrey(m, -10, -8, 13);
    m.box(13, -4, 0, 0.8, 0.8, 8, palette.timber);
    m.box(13, -4, 6.6, 5.4, 0.9, 2.5, palette.brass);
  },
  ballonaBoardwalk(m) {
    pool(m, 0, 1, 15, 6.5, palette.water);
    walk(m, -14, 7, 3, -3, 3, 3, 5.4);
    walk(m, -3, 3, 3, 11, -5, 4, 5.4);
    reeds(m, -8, -4, 6);
    reeds(m, 12, 6, 8);
  },
  tamLookout(m) {
    for (const x of [-5, 5])
      for (const y of [-5, 5]) m.beam([x * 1.4, y * 1.4, 0], [x, y, 15], 1.2, palette.timber, 5);
    for (const y of [-5, 5]) m.beam([-6, y, 2], [5, y, 13], 0.7, palette.timber, 4);
    m.box(0, 0, 14, 15, 15, 1.7, palette.timber);
    house(m, 0, 0, 10, 8, 5, palette.stucco, palette.slate, 3, 15.5);
  },
  marshHide(m) {
    pool(m, 3, 3, 12, 6, palette.water);
    for (const x of [-5, 4]) for (const y of [-3, 4]) m.box(x, y, 0, 1, 1, 5, palette.timber);
    flatHall(m, 0, 0, 14, 10, 5.5, '#92885f', palette.green, 5);
    m.box(0, 5.3, 8.2, 10.2, 0.65, 1.5, palette.dark);
    walk(m, -15, 7, 1, -6, 2, 5, 4.2);
    reeds(m, 12, 3, 8);
  },
  muirGroveWalk(m) {
    evergreen(m, -11, -2, 25);
    evergreen(m, 10, -6, 29);
    walk(m, -15, 6, 7, 0, 1, 11, 4.5);
    walk(m, 0, 1, 11, 15, -5, 8, 4.5);
  },
  torreyOverlook(m) {
    stone(m, -8, -3, 0, 8, 6, 8, palette.sand);
    torrey(m, -9, 0, 18);
    walk(m, -5, 8, 1.5, 8, -2, 5.1, 5);
    m.box(10, -5, 4.6, 13, 10, 1.6, palette.timber);
    for (const x of [4, 16]) {
      m.box(x, -6, 0, 1, 1, 9, palette.timber);
      m.beam([x, -9, 8], [x, -1, 8], 0.55, palette.timber, 4);
    }
  },
  cabrilloStation(m) {
    pool(m, -7, 6, 8, 4.5, palette.water);
    house(m, 1, -3, 14, 9, 6, palette.stucco, palette.blue, 3);
    m.cylinder(11, -4, 0, 1.2, 14, palette.iron, 6);
    m.ellipsoid(11, -4, 14, 2.1, 2.1, 2.1, palette.stucco, 7, 3);
    walk(m, -13, 8, 2, -5, 2, 3, 4.2, false);
  },
  missionGorgeTrail(m) {
    stone(m, -8, -5, 0, 10, 6, 14, '#ac8f71');
    stone(m, 9, 3, 0, 6, 5, 9, '#a98a73');
    walk(m, -14, 8, 1, -3, 4, 2, 4.2, false);
    walk(m, -3, 4, 2, 12, -7, 4.2, 4.2, false);
    for (const x of [5, 11]) m.box(x, -9, 0, 0.8, 0.8, 7, palette.timber);
    m.box(8, -9, 5, 8, 0.9, 4, palette.green);
  }
};
export const stations = {
  post(m, col) {
    house(m, -3, -2, 19, 12, 7, '#b18760', palette.tile, 4);
    roof(m, 7, 6, 5.5, 11, 7, 2.5, '#c5aa76');
    for (const x of [3, 11]) m.box(x, 7, 0, 0.7, 0.7, 6, palette.timber);
    m.box(-10, 7, 0, 4, 4, 3, palette.brass);
  },
  lodge(m) {
    house(m, 0, -2, 21, 14, 7.4, palette.timber, palette.green, 6);
    evergreen(m, -13, 3, 12);
    m.cylinder(7, -4, 0, 1.5, 14, palette.concrete, 6);
  },
  camp(m) {
    tent(m, -9, -5, 10, '#ad7252');
    m.cylinder(8, -6, 0, 4.8, 4.8, '#af8157', 7);
    m.cone(8, -6, 4.7, 5.9, 7.5, '#d3ac78', 7);
    m.box(8, -1.9, 0.12, 2.9, 1.4, 4, palette.dark);
    m.beam([8, -6, 10], [8, -6, 13.1], 0.38, palette.timber, 5);
    campfire(m);
    for (const x of [-13, -9, 10, 14]) m.cone(x, 10, 0, 1.25, 5.1, palette.timber, 4);
  },
  village(m) {
    // Bungalows cluster around a low fieldstone courtyard and a communal cistern.
    m.box(-1, 1, 0.08, 25, 13, 0.65, '#b6a88c');
    house(m, -7, 4, 12.6, 8, 6.3, palette.stucco, palette.tile);
    house(m, 4, -5, 14, 8, 7, palette.limestone, palette.slate);
    roof(m, -7, 8.5, 4.5, 8.5, 4.1, 1.8, palette.tile);
    for (const x of [-10.4, -3.6]) m.box(x, 9.4, 0.3, 0.65, 0.65, 4.4, palette.timber);
    m.box(7, -5, 7.5, 2.1, 2.5, 4.5, palette.brick);
    for (const x of [10, 14]) m.box(x, 4, 0, 0.9, 1.3, 4.7, palette.timber);
    m.cylinder(12, 4, 4.3, 3.4, 4.1, '#a8845e', 8);
    m.cone(12, 4, 8.4, 3.9, 2.8, palette.slate, 8);
    tree(m, 9, 10, 6.7);
  }
};
