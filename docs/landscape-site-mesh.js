import { palette, house, flatHall, roof, evergreen, tree } from './architecture-mesh.js';

// The shape of the land and the type of public work are independent: e.g. the
// boardwalk goes on an adjacent buildable parcel, not on the wetland itself.
function stone(m, x, y, z, w, d, h, color = palette.concrete) {
  m.ellipsoid(x, y, z + h * 0.38, w, d, h * 0.62, color, 6, 3);
}
function pool(m, x, y, w, d, color = palette.water) {
  m.ellipsoid(x, y, 1.1, w, d, 0.75, color, 10, 3);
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
  for (let i = 0; i < 6; i++) {
    const x = -15 + i * 5.6;
    m.box(x, 0, 0.7, 4.6, 22, 1, i % 2 ? '#b6b260' : '#ccaf59');
    m.box(x, 2, 1.7, 0.8, 20, 0.85, i % 2 ? '#ebbe60' : '#e6ce8a');
  }
  house(m, -7, -7, 9, 7, 4.8, palette.brick, palette.tile, 3.4);
}
function quarry(m) {
  for (let i = 0; i < 4; i++) {
    const x = -12 + i * 7.8,
      h = 3.4 + i * 2.5;
    m.box(x, -2, 0, 8.6, 16 - i * 1.1, h, i % 2 ? '#c2bca9' : '#a4a69a');
    for (const y of [-5, 0, 5]) m.box(x + 1.3, y, h, 3.4, 3.7, 1.2, palette.limestone);
  }
  m.box(-11, 9, 0, 7, 4, 2.7, palette.concrete);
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
    for (const y of [-8, 2, 11])
      for (const x of [-11, 0, 11]) {
        tree(m, x, y, 8.5 + (x === 0 ? 1 : 0), '#5f8650');
        m.ellipsoid(x + 1.8, y + 1.45, 6.9, 1.1, 1.05, 1.12, '#d49441', 5, 2);
      }
  },
  mine(m) {
    for (const [x, y, r, h] of [
      [-6, -3, 10, 12],
      [3, -7, 8, 13],
      [10, -2, 8, 8]
    ])
      stone(m, x, y, 0, r, r * 0.7, h, '#797c6e');
    for (const x of [-5, 5]) m.box(x, 3.8, 0, 2.1, 4.4, 8.9, palette.timber);
    m.box(0, 4, 8.5, 13.5, 5, 2.2, palette.timber);
    m.box(0, 2.7, 0, 8.1, 1.5, 8.4, palette.dark);
    for (const x of [-2, 2]) m.box(x, 8, 0.5, 0.55, 10, 0.7, palette.iron);
    m.box(0, 10, 1.3, 5.7, 3.8, 2.3, palette.timber);
  },
  lumberCamp(m) {
    house(m, -7, -4, 15, 9, 5.5, palette.timber, palette.slate);
    evergreen(m, -14, 6, 14);
    for (const [y, z] of [
      [0, 2],
      [4.5, 2],
      [2.1, 5.1],
      [9, 2]
    ])
      m.beam([1, y, z], [16, y, z], 2.15, palette.timber, 7);
    m.box(4, -7, 0.3, 8, 4, 3, palette.brass);
  },
  quarry,
  fishery(m) {
    walk(m, -13, -2, 3, 13, -2, 3, 4, false);
    house(m, -9, -4, 8, 6, 4.7, palette.concrete, palette.blue, 2.8, 3);
    for (const x of [-1, 11]) m.box(x, 4, 0, 0.85, 0.85, 8, palette.timber);
    for (let i = 0; i < 5; i++) {
      m.beam([-1, 4, 3 + i], [11, 4, 1.5 + i], 0.25, '#8aa198', 4);
      m.beam([-1 + 3 * i, 4, 3 - i * 0.35], [-1 + 3 * i, 4, 7 - i * 0.35], 0.25, '#8aa198', 4);
    }
    m.ellipsoid(2, 8, 1.5, 5.6, 1.9, 1.3, palette.timber, 7, 3);
  }
};
export const naturalPlaces = {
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
    stone(m, -7, -3, 0, 11, 8, 13, '#a58362');
    stone(m, 7, -5, 0, 8, 7, 10, '#bd966d');
    torrey(m, 2, 4, 12);
    tree(m, -12, 5, 6.8);
  },
  mountTam(m) {
    m.cone(-5, 0, 0, 15, 22, '#75876e', 7);
    m.cone(8, 2, 0, 11, 14, '#82916f', 6);
    stone(m, -5, 0.5, 17, 3, 3, 4, '#adb3a0');
    evergreen(m, 10, -5, 9);
  },
  southBayMarsh(m) {
    marsh(m, true);
  },
  torreyPines(m) {
    stone(m, 0, -1, 0, 15, 9, 5, '#bca67e');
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
      stone(m, x, y, 0, w, d, h, '#ad927d');
    pool(m, 0, 5, 4.2, 12, palette.water);
  }
};
export const scenicProjects = {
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
  archive(m) {
    flatHall(m, 0, -2, 23, 13, 10, palette.limestone, palette.slate);
    m.box(0, -2, 11, 8, 7, 2.4, palette.glass);
    m.box(-10, 7, 0, 4.4, 4, 7, palette.timber);
    m.box(-10, 7, 6.4, 6.8, 1.5, 3.2, palette.green);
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
