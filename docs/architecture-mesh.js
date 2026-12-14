// Architectural pieces are measured on the 72-unit-wide map hex. The doors,
// windows, roofs and viaduct openings have volume and survive camera rotation.
export const palette = {
  limestone: '#e3cba1',
  stucco: '#f1dec0',
  concrete: '#a7a895',
  brick: '#ba6241',
  timber: '#966844',
  brass: '#e5a13b',
  iron: '#475b59',
  tile: '#bb4b2c',
  slate: '#346970',
  glass: '#498b95',
  dark: '#203f46',
  green: '#667e4d',
  blue: '#4e7e92',
  pine: '#386653',
  water: '#5caaa8',
  sand: '#c5aa7a'
};

function quad(m, a, b, c, d, color) {
  m.triangle(a, b, c, color);
  m.triangle(a, c, d, color);
}

export function roof(m, x, y, z, w, d, rise, color = palette.tile) {
  const a = [x - w / 2, y - d / 2, z],
    b = [x + w / 2, y - d / 2, z],
    c = [x + w / 2, y + d / 2, z],
    e = [x - w / 2, y + d / 2, z];
  const l = [x - w / 2, y, z + rise],
    r = [x + w / 2, y, z + rise];
  // Broad ridges across the clay tiles catch light from either camera angle.
  // Narrow roofs (including planted rows) retain a single uninterrupted face.
  if (w >= 10) {
    const clay = color === palette.tile;
    const rows = Math.ceil(w / 2.6);
    for (const side of [-1, 1]) {
      const point = (i, ridge) => [
        x + (i / rows - 0.5) * w,
        y + (ridge ? 0 : side * d * 0.5),
        z + (ridge ? rise : 0) + (i % 1 ? 0.26 : 0)
      ];
      for (let i = 0; i < rows; i++) {
        const a = side === 1 ? i : i + 1, b = i + 0.5, c = side === 1 ? i + 1 : i;
        quad(m, point(a, true), point(b, true), point(b, false), point(a, false),
          clay ? (i % 3 ? '#d76a3e' : '#c45737') : color);
        quad(m, point(b, true), point(c, true), point(c, false), point(b, false), color);
      }
    }
    m.box(x, y, z - 0.65, w, d, 0.67, clay ? '#773f31' : '#404b4e');
  } else {
    quad(m, a, b, r, l, color);
    quad(m, l, r, c, e, color);
    quad(m, e, c, b, a, color);
  }
  m.triangle(a, l, e, color);
  m.triangle(b, c, r, color);
}

// A deep arcade, with open bays and curved intrados under a continuous lintel.
// The building stands behind it, leaving room for shadowed doors and a walkway.
function arcade(m, x, y, z, width, h, count, color = palette.stucco) {
  const span = width / count, r = span * 0.37, spring = z + h - r - 0.7;
  const top = z + h;
  m.box(x, y, top, width + 1, 2.3, 0.6, palette.limestone);
  for (let i = 0; i <= count; i++) {
    const cx = x - width / 2 + span * i;
    m.box(cx, y, z, span - r * 2, 1.7, h, color);
    m.box(cx, y, spring - 0.55, span - r * 2 + 0.6, 2.1, 0.6, palette.limestone);
    if (i === count) break;
    const point = (j, dy, upper = false) => [
      cx + span / 2 - Math.cos(Math.PI * j / 6) * r,
      y + dy * 0.84,
      upper ? top : spring + Math.sin(Math.PI * j / 6) * r
    ];
    for (let j = 0; j < 6; j++) {
      quad(m, point(j, 1), point(j, 1, true), point(j + 1, 1, true), point(j + 1, 1), color);
      quad(m, point(j, -1), point(j, 1), point(j + 1, 1), point(j + 1, -1), '#936442');
      quad(m, point(j, -1), point(j + 1, -1), point(j + 1, -1, true), point(j, -1, true), color);
    }
  }
}

// Recessed glass surrounded by a dark casing. A reflection across the upper
// pane and a broad sill keep even the small production thumbnails legible.
function windowBay(m, x, y, z, w, h, lit = false) {
  m.box(x, y, z, w, 0.54, h, palette.dark);
  const left = x - w * 0.39, right = x + w * 0.39, front = y + 0.3;
  const low = h * 0.1 + z, high = h * 0.89 + z;
  quad(m, [left, front, low], [left, front, high], [right, front, high], [right, front, low],
    lit ? '#ffb747' : palette.glass);
  m.triangle([right, front + 0.03, high], [left, front + 0.03, high], [left, front + 0.03, low],
    lit ? '#ffdf88' : '#9bced1');
  m.box(x, y + 0.26, z - 0.32, w + 0.5, 0.9, 0.43, palette.limestone);
}

export function house(m, x, y, w, d, h, walls = palette.stucco, cap = palette.tile, rise = 3, z = 0) {
  const front = y + d / 2;
  m.box(x, y, z, w + 1.1, d + 1.1, 1, '#9b7e61');
  m.box(x, y, z + 0.95, w, d, h - 0.95, walls);
  roof(m, x, y, z + h, w + 1.8, d + 2, rise, cap);
  m.box(x, y, z + h + rise - 0.28, w + 1.9, 1.1, 0.74, cap === palette.tile ? '#ef925a' : '#8baba4');
  m.box(x, front + 0.18, z + 0.65, Math.min(3.1, w * 0.27), 0.6, Math.min(5, h * 0.76), palette.dark);
  m.box(x, front + 0.9, z + 0.08, Math.min(w * 0.48, 5.5), 2.3, 0.65, palette.concrete);
  for (const side of [-1, 1]) {
    windowBay(m, x + side * w * 0.32, front + 0.12, z + h * 0.35, Math.min(3.5, w * 0.21), h * 0.38, side < 0);
    const edge = x + side * (w / 2 + 0.1);
    const panes = d > 11 ? 2 : 1;
    for (let i = 0; i < panes; i++)
      m.box(edge, y + (i - (panes - 1) / 2) * d * 0.4, z + h * 0.34, 0.46, d * 0.23, h * 0.39, palette.dark);
  }
  if (w >= 12) {
    m.box(x, front + 0.32, z + h * 0.71, 4.5, 1.75, 0.65, palette.timber);
    for (const dx of [-w * 0.25, w * 0.25])
      m.box(x + dx, y - d / 2, z + h * 0.35, w * 0.25, 0.6, h * 0.36, palette.dark);
  }
}

export function flatHall(m, x, y, w, d, h, col = palette.stucco, cap = palette.slate, z = 0) {
  const front = y + d / 2;
  m.box(x, y, z, w + 1.2, d + 1.2, 0.95, palette.concrete);
  m.box(x, y, z + 0.7, w, d, h - 0.7, col);
  m.box(x, y, z + h - 0.38, w + 0.65, d + 0.65, 0.65, palette.dark);
  m.box(x, y, z + h, w + 1.4, d + 1.4, 1.3, cap);
  m.box(x, front + 0.1, z + 0.5, 3.4, 0.55, Math.min(6, h * 0.7), palette.dark);
  m.box(x, front + 0.8, z + h * 0.72, 5.6, 2.5, 0.85, palette.limestone);
  m.box(x, front + 1, z + 0.05, 5, 2.8, 0.6, palette.concrete);
  for (const side of [-1, 1]) {
    windowBay(m, x + side * w * 0.31, front + 0.1, z + h * 0.33, w * 0.24, h * 0.42, side < 0);
    m.box(x + side * (w / 2 + 0.1), y, z + h * 0.33, 0.45, d * 0.65, h * 0.42, palette.glass);
    m.box(x + side * (w / 2 + 0.25), y, z + h * 0.32, 0.55, d * 0.07, h * 0.45, col);
    m.box(x + side * w * 0.25, y - d / 2, z + h * 0.33, w * 0.34, 0.45, h * 0.42, palette.dark);
  }
}

export function tree(m, x, y, h = 11, color = palette.green) {
  m.cylinder(x, y, 0, 1, h * 0.58, palette.timber, 5);
  m.ellipsoid(x, y, h * 0.68, h * 0.33, h * 0.28, h * 0.32, color, 6, 3);
}
export function evergreen(m, x, y, h, color = palette.pine) {
  m.cylinder(x, y, 0, 1.15, h * 0.47, palette.timber, 6);
  m.cone(x, y, h * 0.27, h * 0.23, h * 0.53, color, 7);
  m.cone(x, y, h * 0.47, h * 0.185, h * 0.445, '#497a53', 7);
  m.cone(x, y, h * 0.65, h * 0.135, h * 0.39, '#6c9254', 7);
}

export function mast(m, x, y, z, h, color) {
  m.cylinder(x, y, z, 0.6, h, palette.brass, 5);
  // Folded colors read clearly against a roof, including from the rear.
  const point = (xOffset, drop) => [x + xOffset, y + (xOffset === 3.5 ? 1.25 : 0), z + h - drop];
  quad(m, point(0, 0), point(3.5, 0.7), point(3.5, 5.1), point(0, 4.4), color);
  quad(m, point(3.5, 0.7), point(7.2, 0.4), point(7.2, 4.8), point(3.5, 5.1), color);
  m.cone(x, y, z + h, 0.86, 1.5, palette.brass, 5);
}

export function dome(m, x, y, z, r, height, color) {
  const rings = 4,
    sides = 14;
  const at = (ring, i) => {
    const angle = (i * 2 * Math.PI) / sides,
      latitude = (ring * Math.PI) / (2 * rings);
    return [
      x + r * Math.cos(latitude) * Math.cos(angle),
      y + r * Math.cos(latitude) * Math.sin(angle),
      z + height * Math.sin(latitude)
    ];
  };
  for (let i = 0; i < sides; i++) {
    for (let k = 0; k < rings - 1; k++) quad(m, at(k, i), at(k, i + 1), at(k + 1, i + 1), at(k + 1, i), color);
    m.triangle(at(rings - 1, i), at(rings - 1, i + 1), [x, y, z + height], color);
  }
}
export function crane(m, x, y, h, reach, color = palette.brass) {
  const top = [x, y, h],
    tip = [x + reach, y, h + 4];
  for (const side of [-1, 1]) {
    m.beam([x - 3, y + side * 2.3, 0], top, 1.05, color, 4);
    m.beam([x + 3, y + side * 2.3, 0], top, 1.05, color, 4);
  }
  m.beam([x - 4, y, h - 2], tip, 1.05, color, 4);
  m.beam([x, y, h + 6], tip, 0.53, palette.iron, 4);
  m.beam(top, [x, y, h + 6], 0.7, color, 4);
  m.beam(tip, [tip[0], y, h * 0.5], 0.4, palette.iron, 4);
  m.box(tip[0], y, h * 0.5 - 1, 2.8, 2.4, 1.4, palette.iron);
}

function pier(m, x, y, w, d) {
  m.box(x, y, 0.5, w, d, 3.25, '#744632');
  const horizontal = w > d;
  const run = Math.max(w, d), count = Math.round(run / 2.5);
  const point = (i, side) => {
    const u = run * (i / count - 0.5);
    return [x + (horizontal ? u : w * side), y + (horizontal ? d * side : u), 3.78];
  };
  for (let i = 0; i < count; i++) {
    const side = horizontal ? 0.5 : -0.5;
    quad(m, point(i, -side), point(i + 0.96, -side), point(i + 0.96, side), point(i, side),
      ['#bd8851', '#b57c4b', '#cd9c66'][i % 3]);
  }
}

export function waterfront(m, shipyard = false) {
  for (const y of [-9, 7]) pier(m, -1.5, y, 34, 5.8);
  pier(m, -20, -1, 6, 26);
  for (const x of [-15, -2, 13]) for (const y of [-11.8, 9.8]) {
    m.cylinder(x, y, 0, 1.1, 5.3, palette.iron, 6);
    m.cylinder(x, y, 5.3, 1.25, 0.8, palette.limestone, 6);
  }
  if (shipyard) {
    house(m, -9, -9, 17, 10, 8, palette.iron, palette.glass, 2, 3.75);
    for (const x of [5, 14]) {
      for (const y of [-9, 8]) {
        m.box(x, y, 3.7, 2.6, 3.2, 3, palette.iron);
        m.box(x, y, 6.6, 1.8, 2.2, 13, palette.brass);
      }
      m.box(x, -0.5, 18.7, 2.6, 20.5, 2.3, palette.brass);
      m.box(x, -0.5, 20.9, 1.9, 19.5, 0.7, '#ffe292');
    }
    for (const side of [-9, 8]) {
      m.beam([5, side, 7], [14, side, 18.7], 0.57, '#ba6d32', 4);
      m.beam([14, side, 7], [5, side, 18.7], 0.57, '#ba6d32', 4);
    }
    m.box(9.5, -0.5, 19.2, 9, 2.6, 1.4, palette.iron);
    m.beam([10, 0, 19], [10, 0, 10], 0.45, palette.dark, 4);
    m.box(10, 0, 9, 2, 2.3, 1.3, palette.brass);
    m.ellipsoid(6, -1, 2.2, 12, 3.8, 2.1, palette.brick, 9, 3);
    for (const x of [-1, 2.5, 6, 9.5, 13]) m.box(x, -1, 3.65, 0.9, 5.7, 1.5, palette.iron);
  } else {
    crane(m, -10, -9, 16, 14);
    m.box(-12, -9, 14.6, 6, 4.4, 3.3, '#dd8736');
    m.box(-12, -9, 17.9, 6.5, 4.9, 0.95, palette.stucco);
    m.box(-11, -6.75, 15.7, 3.3, 0.36, 1.7, palette.dark);
    for (const [x, y, col] of [[-12, 7, palette.brick], [-5, 7, palette.blue], [-9, 2.9, '#d79435']]) {
      m.box(x, y, 3.8, 5.5, 3.3, 3.6, col);
      for (const dx of [-1.6, 1.6]) m.box(x + dx, y, 3.8, 0.47, 3.6, 3.78, palette.limestone);
    }
    // A moored work tug has a colored hull band and a sunlit wheelhouse.
    m.ellipsoid(8, -0.2, 2, 10, 3.4, 2.4, '#22586b', 10, 3);
    m.ellipsoid(8, -0.2, 3.9, 8.7, 3, 0.68, palette.limestone, 10, 3);
    m.box(8, -0.2, 4.3, 5.7, 4.2, 2.5, palette.glass);
    m.box(8, -0.2, 6.8, 6.7, 4.7, 0.8, palette.tile);
    m.cylinder(4, -0.2, 4.2, 1.1, 5.1, palette.iron, 6);
    m.cylinder(4, -0.2, 8.7, 1.25, 1.1, palette.brass, 6);
  }
}

function chimney(m, x, y, h, r = 1.9, color = palette.brick) {
  m.cylinder(x, y, 0, r, h, color, 7);
  m.cylinder(x, y, h - 1.7, r + 0.45, 1.6, palette.limestone, 7);
  m.cylinder(x, y, h - 0.06, r * 0.65, 0.2, palette.dark, 7);
}
function silo(m, x, y, h, r) {
  m.cylinder(x, y, 0, r, h, '#ccc6ae', 10);
  m.cone(x, y, h, r + 0.65, 3.7, palette.slate, 10);
  m.cylinder(x, y, h * 0.43, r + 0.23, 0.65, palette.iron, 10);
}
function stripeShop(m) {
  flatHall(m, 0, -3, 28, 13, 12, '#d8af72', palette.slate);
  m.box(0, 4, 12, 27, 2, 3.2, palette.limestone);
  m.box(0, 5.15, 12.6, 13, 0.6, 1.6, palette.dark);
  for (let i = 0; i < 7; i++) m.box((i - 3) * 4, 7.4, 7.7, 4, 6.7, 1.7, i % 2 ? palette.stucco : '#b9573e');
  for (const x of [-13, 13]) m.box(x, 10, 0, 0.85, 0.85, 8, palette.timber);
  m.box(-8, 9, 0, 5, 4, 3, palette.brass);
}
function stage(m) {
  m.box(0, 0, 0, 38, 24, 1.3, palette.limestone);
  for (let row = 0; row < 3; row++) {
    const width = 13 - row * 1.1;
    for (const side of [-1, 1])
      m.box(side * (width / 2 + 1.6), 9 - row * 3.1, 1.25, width, 2.5, 3.4 - row * 0.85, palette.brick);
  }
  m.box(0, -6, 1, 24, 8, 3, palette.timber);
  m.box(0, -10, 3.5, 21, 1, 9.7, palette.dark);
  for (const x of [-11, 11]) {
    m.box(x, -4.5, 1, 2.3, 5, 14, palette.stucco);
    m.box(x * 0.76, -7.7, 4, 3, 1.7, 8.8, '#a35655');
  }
  m.box(0, -5, 12.4, 23, 3, 1.4, palette.brass);
  roof(m, 0, -6, 14, 27, 12, 4, palette.tile);
  for (const x of [-9, 9]) {
    m.cylinder(x, -3, 4, 1.5, 9, '#a53439', 7);
    for (const z of [4.2, 11.5]) m.cylinder(x, -3, z, 1.7, 0.65, palette.brass, 7);
  }
  for (const x of [-6, 0, 6]) m.box(x, -9.3, 6.3, 3, 0.9, 4.8, '#d5a456');
}
function academy(m) {
  flatHall(m, 0, -4, 22, 13, 11, palette.limestone, palette.limestone);
  for (const x of [-8, -3, 3, 8]) m.cylinder(x, 5.4, 1, 1.05, 9.5, palette.stucco, 8);
  m.box(0, 5.5, 0, 23, 8, 1.3, palette.stucco);
  roof(m, 0, 4.2, 10.8, 25.4, 9, 3.2, palette.tile);
  m.box(-3, -4, 11.7, 6, 5, 3, palette.stucco);
  dome(m, -3, -4, 14.7, 3.7, 3.4, palette.blue);
  cypress(m, 14.2, 3.2, 11.4);
  for(const x of [-6, 0, 6]) m.box(x, -4, 12.2, 4, 4.5, 0.5, palette.glass);
}
function wheel(m, x, y, z, r, color) {
  const at = (i) => [x + r * Math.cos((i * Math.PI) / 6), y, z + r * Math.sin((i * Math.PI) / 6)];
  for (let i = 0; i < 12; i++) {
    m.beam(at(i), at(i + 1), 0.88, color, 5);
    if (i % 2 === 0) m.beam([x, y, z], at(i), 0.55, palette.timber, 4);
  }
  m.beam([x, y - 1.6, z], [x, y + 1.6, z], 1.4, palette.iron, 6);
}
function metalWorks(m) {
  flatHall(m, -6, -4, 20, 13, 8, palette.brick, palette.iron);
  for (const [x, h] of [
    [1, 20],
    [7, 24]
  ])
    chimney(m, x, -7, h);
  m.cylinder(7, 5, 0, 5.2, 9, palette.iron, 8);
  m.cone(7, 5, 9, 5.7, 4.5, palette.brick, 8);
  m.box(7, 10.1, 1, 4.2, 0.5, 4, '#de8040');
  m.beam([-8, 5, 12], [4, 5, 12], 1.3, palette.iron);
}
function outerWall(m, level) {
  const color = level >= 2 ? '#7d9391' : level === 1 ? '#9c8f79' : '#b0a081';
  const h = [5, 7, 8, 8.7][level];
  for (const y of [-15.5, 15.5]) for (const x of [-12.4, 12.4]) m.box(x, y, 0, 18.2, 2.8, h, color);
  for (const x of [-20, 20]) m.box(x, 0, 0, 2.8, 31, h, color);
  for (const x of [-20, 20])
    for (const y of [-15.5, 15.5]) {
      m.cylinder(x, y, 0, level > 0 ? 3.7 : 3, h + 2, color, level === 0 ? 4 : 8);
      if (level > 1) {
        m.cylinder(x, y, h + 1, 2.6, 2.8, palette.iron, 7);
        m.beam([x, y, h + 3], [x + 3.2, y + 3.5, h + 4], 0.65, palette.iron, 5);
      }
    }
  if (level === 0) for (const x of [-16, -9, 8, 15]) m.box(x, 15.5, h, 2.6, 3, 1.8, color);
  if (level === 1) {
    for (const x of [-12, 12]) m.cone(x, 15.5, h, 3.6, 2.5, palette.slate, 4);
  }
  if (level === 3) {
    m.beam([15, -14, h], [15, -14, 21], 0.65, palette.iron, 6);
    m.ellipsoid(15, -14, 20, 3.2, 2, 1.5, palette.glass, 7, 3);
  }
}
export const wallKinds = ['walls', 'industrialWalls', 'modernWalls', 'futureWalls'];
export function perimeter(m, kind) {
  const level = wallKinds.indexOf(kind);
  if (level !== -1) outerWall(m, level);
}
// Carved foliage keeps the silhouettes of winding fan palms and slim Italian
// cypresses distinct from the orchard and forest canopies.
function palm(m, x, y, h) {
  const crown = [x + 1.3, y, h];
  m.beam([x, y, 0], crown, 0.86, '#875839', 5);
  for (let i = 0; i < 8; i++) {
    const a = i * Math.PI / 4, dx = Math.cos(a), dy = Math.sin(a);
    const tip = [x + 1.3 + dx * 5, y + dy * 5, h - 1.6 + (i % 2) * 1.8];
    const fold = [x + 1.3 + dx * 2.7, y + dy * 2.7, h + 1.3];
    for (const side of [-1, 1]) {
      const edge = [fold[0] + side * dy * 1.35, fold[1] - side * dx * 1.35, h + 0.5];
      const color = side < 0 ? '#48815b' : '#87a54a';
      m.triangle(crown, edge, fold, color);
      m.triangle(fold, edge, tip, color);
    }
  }
}
function cypress(m, x, y, h) {
  m.box(x, y, 0, 1, 1, h * 0.5, palette.timber);
  m.ellipsoid(x, y, h * 0.56, 2, 1.8, h * 0.52, '#36684d', 5, 3);
}

function clock(m, x, y, z) {
  m.beam([x, y, z], [x, y + 0.6, z], 2.7, palette.dark, 10);
  m.beam([x, y + 0.58, z], [x, y + 0.75, z], 2.15, '#ffe5ad', 10);
  m.box(x + 0.5, y + 0.8, z - 0.18, 1.35, 0.2, 0.4, palette.dark);
  m.box(x, y + 0.8, z, 0.45, 0.2, 1.68, palette.dark);
}
function bellTower(m, industrial) {
  const trim = industrial ? palette.slate : palette.tile;
  m.box(0, -1.4, 9, 9, 8.6, 6.2, industrial ? palette.brick : palette.stucco);
  m.box(0, -1.4, 14.6, 10, 9.6, 1.1, palette.limestone);
  if (industrial) {
    m.box(0, -1.4, 15.7, 7.9, 7.6, 6.5, palette.brick);
    clock(m, 0, 2.4, 19);
    for (const side of [-1, 1]) m.box(side * 4, -1.4, 16.6, 0.4, 3.8, 4.4, palette.dark);
  } else {
    for (const dx of [-3.2, 3.2])
      for (const dy of [-3, 3]) m.box(dx, -1.4 + dy, 15.7, 1.65, 1.65, 6.5, palette.stucco);
    m.cylinder(0, -1.4, 17.1, 1.25, 5.2, palette.timber, 6);
    m.cone(0, -1.4, 16.7, 2.45, 4.2, palette.brass, 8);
  }
  m.box(0, -1.4, 21.7, 9.8, 9.4, 1.2, palette.limestone);
  m.box(0, -1.4, 22.9, 9.2, 9, 0.85, trim);
  dome(m, 0, -1.4, 23.7, 4.65, 4.3, trim);
  m.cylinder(0, -1.4, 27.6, 1.12, 1.55, palette.brass, 6);
}
// The civic tower steps back from the street. Repeated piers carry over the
// low podium into a fluted crown, with two solar wings in the future era.
function civicTower(m, future) {
  const frame = future ? '#d7eddf' : palette.stucco;
  const glass = future ? '#247c8f' : '#386377';
  flatHall(m, 0, -1.5, 25, 14.5, 7.6, frame, '#b2ad8e');
  m.box(0, -2, 8.7, 16, 11.4, 3.8, palette.limestone);
  m.box(0, -2, 12, 13, 10.6, 1.5, palette.dark);
  m.box(0, -2, 13.5, 10, 9.3, 11.8, glass);
  for (const z of [15.5, 18.6, 21.7])
    m.box(0, -2, z, 10.25, 9.55, 0.63, future ? '#82dfdb' : '#92bcca');
  for (const side of [-1, 1]) {
    m.box(side * 4.55, -2, 12, 1.65, 10.1, 13, frame);
    m.box(side * 5.45, -2, 12, 1.05, 2, 12.4, frame);
    for (const y of [-6.79, 2.79]) m.box(side * 1.45, y, 12, 1, 1, 13, frame);
    m.box(side * 9.5, -2, 8.86, 4.4, 9.8, future ? 9.2 : 1.3, glass);
    if (future) {
      for (const z of [12, 17.5]) m.box(side * 9.5, -2, z, 5.5, 10.1, 0.75, '#83d9da');
      m.box(side * 9.5, -2, 18.1, 3.6, 8.5, 2.3, '#3989a4');
    }
  }
  m.box(0, -2, 24.6, 11.5, 10.4, 1.5, palette.limestone);
  m.box(0, -2, 26, 8.7, 7.2, 1.7, frame);
  m.box(0, -2, 27.7, 6.8, 6.2, 1.8, palette.dark);
  m.cone(0, -2, 29.5, 5.6, 4.1, future ? '#65d3d0' : palette.brass, 4);
  m.cylinder(0, -2, 32, 0.78, future ? 6.9 : 2.6, palette.brass, 5);
}

export function cityHall(m, era, color, population) {
  const modern = era === 'modern' || era === 'future';
  // The main axis, terrace and flag remain recognizable across era changes.
  m.box(0, 7, 0, 20, 11, 0.8, '#ad9270');
  m.box(0, 6.5, 0.8, 18, 9, 0.86, palette.limestone);
  m.box(0, 6, 1.66, 16.8, 7.3, 0.7, palette.stucco);
  m.box(0, 14.1, 0, 6.3, 4.1, 0.16, palette.limestone);
  if (modern) {
    civicTower(m, era === 'future');
    for (const x of [-5.6, -2.8, 2.8, 5.6]) m.box(x, 7.5, 2.3, 1.2, 1.3, 5.6, palette.stucco);
    m.box(0, 7.3, 7.7, 13.5, 3.4, 1, palette.brass);
  } else {
    const industrial = era === 'industrial';
    const cap = industrial ? palette.slate : palette.tile;
    house(m, 0, -1.9, 23, 13.6, 9.7, industrial ? palette.brick : palette.stucco, cap, 3.7);
    arcade(m, 0, 8, 2.3, 15, 5.9, 3);
    roof(m, 0, 6.7, 9, 17.6, 6.8, 1.7, cap);
    bellTower(m, industrial);
    if (industrial) chimney(m, -9, -5, 20, 1.55);
  }
  mast(m, 12.3, 6.5, 0, 18, color);
  palm(m, -14.8, 3.4, 13);
  if (population >= 3) house(m, 9, -11, 8, 5, 5.2, palette.limestone, palette.slate, 2);
  if (population >= 7) house(m, -12.3, -8.8, 7, 7, 7.5, '#ce9660', palette.tile, 3);
}

export function scaffolding(m) {
  for (const x of [-12, 3]) for (const y of [-6, 7]) m.box(x, y, 0, 1.4, 1.4, 14, palette.timber);
  for (const z of [5, 11])
    for (const y of [-6, 7]) {
      m.box(-4.5, y, z, 16, 1.6, 1, palette.timber);
      m.beam([-12, y, z], [3, y, z + 5], 0.45, palette.timber, 4);
    }
  m.box(-4.5, 0, 10, 15.8, 14, 1.2, '#b8955f');
  crane(m, 10, -5, 18, 7);
  for (const y of [6, 9, 12]) m.box(9, y, 0, 11, 1.8, 1.2, palette.limestone);
}

// Municipal works and regional buildings. Each model has a characteristic
// silhouette that remains identifiable when faction or lighting changes.
export const architecture = {
  granary(m) {
    for (const [x, y] of [
      [-7, -6],
      [4, -6],
      [-5, 4]
    ])
      silo(m, x, y, 12, 4.7);
    house(m, 9, 5, 9, 7, 5, palette.brick, palette.tile, 3);
    m.box(-13, -3, 0, 3.7, 4.8, 18, palette.timber);
    roof(m, -13, -3, 17.9, 5.2, 6.3, 2, palette.slate);
    m.beam([-12.5, -3, 15.9], [3.5, -6, 12.7], 0.9, palette.limestone, 4);
    m.box(-13, -0.48, 2, 1.15, 0.6, 14, palette.iron);
  },
  neighborhood(m) {
    for (const [x, y, h, cap] of [
      [-9, -6, 9, palette.tile],
      [5, -7, 7, palette.slate],
      [11, 5, 8, palette.tile],
      [-5, 7, 5, '#ae8662']
    ])
      house(m, x, y, 10, 8, h, palette.stucco, cap);
    tree(m, -16, 3, 8);
  },
  workshop(m) {
    flatHall(m, 0, 0, 26, 15, 7.4, palette.brick, palette.iron);
    // A north-light sawtooth roof: opaque sloped backs and steep glazed faces.
    for (const x of [-8, 0, 8]) {
      const low = 8.6,
        ridge = 13,
        left = x - 4,
        peak = x - 2,
        right = x + 4;
      for (const y of [-8, 8]) {
        const tri = [
          [left, y, low],
          [peak, y, ridge],
          [right, y, low]
        ];
        m.triangle(...(y > 0 ? tri : tri.reverse()), palette.brick);
      }
      quad(m, [left, -8, low], [peak, -8, ridge], [peak, 8, ridge], [left, 8, low], palette.glass);
      quad(m, [peak, -8, ridge], [right, -8, low], [right, 8, low], [peak, 8, ridge], palette.slate);
      m.box(peak, 0, ridge - 0.15, 0.7, 16.4, 0.55, palette.limestone);
    }
    chimney(m, -12, -6, 17, 2);
    m.box(5, 9, 0, 5, 4, 2.8, palette.timber);
  },
  barracks(m, col) {
    for (const x of [-9, 5]) house(m, x, -1, 10.5, 17, 6, '#c7bd96', '#64775e', 4);
    mast(m, 14, 9, 0, 14, col);
    for (const x of [-7, 1, 9]) m.box(x, 10, 0, 4, 2.2, 2, palette.timber);
  },
  shop: stripeShop,
  theatreSquare: stage,
  academy,
  grainMill(m) {
    house(m, -4, -2, 21, 11, 10, palette.limestone, palette.tile, 5);
    wheel(m, 6, 5, 6, 6, palette.brass);
    m.box(-12, 8, 0, 15, 3, 1.4, palette.water);
  },
  foundry: metalWorks,
  printingHouse(m) {
    flatHall(m, 1, -2, 23, 13, 12, palette.brick, palette.slate);
    for (const x of [-6, 1, 8]) m.box(x, -2, 13.2, 4.8, 7, 1.5, palette.glass);
    chimney(m, -10, 3, 18, 1.5);
    m.box(2, 8, 0, 13, 5, 3, palette.limestone);
  },
  exchange(m) {
    house(m, 0, -4, 28, 12, 9, '#c49b76', palette.slate);
    for (const x of [-9, 0, 9]) {
      roof(m, x, 7, 6, 8.2, 8.8, 2.4, '#76977b');
      for (const y of [4, 10]) m.box(x - 3, y, 0, 0.8, 0.8, 6, palette.timber);
      m.box(x, 7, 0, 5, 3.6, 3, palette.brass);
    }
  },
  laboratory(m) {
    flatHall(m, -4, 1, 24, 17, 9.7, '#e0dfca', palette.slate);
    flatHall(m, 6, -5, 15, 10, 14.3, '#afc3bd', palette.iron);
    m.box(-8, -2, 11, 6, 7, 2.7, palette.glass);
    for (const x of [3, 7]) m.cylinder(x, -5, 15, 1, 3.6, palette.iron, 6);
  },
  monument(m) {
    for (const [i, w] of [
      [0, 18],
      [1, 13],
      [2, 8]
    ])
      m.box(0, 0, i * 1.6, w, w, 1.6, palette.limestone);
    m.box(0, 0, 4.7, 5.8, 5.8, 11, palette.limestone);
    m.box(0, 0, 15.6, 7.2, 7.2, 1.1, palette.slate);
    m.cone(0, 0, 16.7, 5.1, 6, palette.brass, 4);
    m.box(0, 2.93, 7, 4.1, 0.45, 5.9, palette.iron);
    for (const z of [8.3, 9.6, 10.9]) m.box(0, 3.16, z, 2.7, 0.21, 0.45, palette.brass);
    for (const side of [-1, 1]) cypress(m, side * 13.7, -3, 12.5);
  },
  harbor(m) {
    waterfront(m, false);
  },
  shipyard(m) {
    waterfront(m, true);
  },
  pointLomaLighthouse(m) {
    house(m, 4, 0, 19, 13, 6.5, palette.stucco, '#9a5e43');
    m.cylinder(-5, -1, 0, 4.3, 16.5, palette.stucco, 9);
    m.cylinder(-5, -1, 16.5, 5.1, 1.1, palette.iron, 9);
    m.cylinder(-5, -1, 17.6, 3.1, 3.9, '#f9df9c', 8);
    for (let i = 0; i < 6; i++) {
      const a = i * Math.PI / 3;
      m.box(-5 + 3 * Math.cos(a), -1 + 3 * Math.sin(a), 17.6, 0.62, 0.62, 4, palette.iron);
    }
    m.cone(-5, -1, 21.5, 4.6, 3.1, palette.slate, 8);
    m.cylinder(-5, -1, 23.1, 0.53, 3.5, palette.brass, 5);
    windowBay(m, -5, 3.24, 10.7, 1.9, 3.6);
    cypress(m, 13, -5, 11);
    m.box(3.6, 10, 0, 4.3, 8.7, 0.42, palette.limestone);
  },
  cableCarPowerhouse(m) {
    house(m, -2, 0, 26, 16, 9, palette.brick, palette.iron);
    chimney(m, 10, -6, 22, 2.3);
    for (const x of [-6, 5]) wheel(m, x, 9, 5, 4.2, palette.iron);
  },
  mountWilsonObservatory(m) {
    m.cylinder(-2, -1, 0, 12, 11, palette.limestone, 14);
    dome(m, -2, -1, 11, 13.4, 12.2, '#c4d5d2');
    m.cylinder(-2, -1, 9.8, 13.5, 1.6, palette.iron, 14);
    for (let i = 0; i < 12; i++) {
      const a = i * Math.PI / 6;
      m.cylinder(-2 + 12 * Math.cos(a), -1 + 12 * Math.sin(a), 0, 0.77, 10.6, palette.stucco, 5);
    }
    const slit = i => [-2, -1 + 13.55 * Math.sin(i), 11 + 12.3 * Math.cos(i)];
    for (let i = -3; i < 4; i++) m.beam(slit(i * 0.35), slit((i + 1) * 0.35), 1.5, palette.slate, 5);
    m.beam([-3, -7, 21], [5, -2, 26], 1.8, palette.slate, 8);
    m.beam([5, -2, 26], [6, -1.4, 26.6], 2.45, palette.brass, 8);
    flatHall(m, 10, 6, 12, 8, 5, palette.stucco, palette.iron);
  },
  spreckelsPavilion(m) {
    flatHall(m, 0, -4, 29, 8, 11, palette.stucco, palette.limestone);
    for (const [x, h] of [
      [-7, 12],
      [-4, 15],
      [0, 18],
      [4, 15],
      [7, 12]
    ])
      m.cylinder(x, -1.5, 5, 1.25, h, palette.brass, 8);
    for (const x of [-15, 15]) {
      m.cylinder(x, -3, 0, 3.3, 15, palette.stucco, 8);
      dome(m, x, -3, 15, 4.1, 4, palette.blue);
    }
    for (let row = 0; row < 3; row++) m.box(0, 5 + row * 3, row * 1.15, 26, 2.4, 1.3, palette.brick);
  },
  californiaAqueduct(m) {
    for (const x of [-16, -4, 8, 18]) m.box(x, 0, 0, 3.1, 9, 9, palette.limestone);
    m.box(1, 0, 8.3, 42, 9, 2.2, palette.limestone);
    m.box(1, 0, 10.5, 41, 6, 0.5, palette.water);
    for (const y of [-4.2, 4.2]) m.box(1, y, 10.5, 42, 1.2, 2, palette.limestone);
  },
  hollywoodBowl(m) {
    m.box(0, -6, 0, 27, 13, 2, palette.timber);
    for (let k = 0; k < 3; k++) {
      const r = 8 + k * 3;
      for (let j = 0; j < 10; j++) {
        const a = (j * Math.PI) / 10,
          b = ((j + 1) * Math.PI) / 10;
        m.beam(
          [r * Math.cos(a), -8 - k * 2, r * Math.sin(a) + 1.9],
          [r * Math.cos(b), -8 - k * 2, r * Math.sin(b) + 1.9],
          1.55,
          palette.stucco,
          5
        );
      }
    }
    for (let row = 0; row < 4; row++) {
      const length = 10 + row;
      for (const side of [-1, 1]) {
        const x = side * (length / 2 + 1.5);
        m.box(x, row * 3, 0, length, 2.4, 1 + row * 0.72, palette.brick);
        m.box(x, row * 3 + 0.75, 0.95 + row * 0.72, length, 0.95, 0.72, palette.limestone);
      }
    }
    for (const side of [-1, 1]) evergreen(m, side * 16, -4, 11);
  },
  ucla(m) {
    // Royce Hall's twin towers overlook a three-bay Romanesque loggia.
    const brick = '#b95b39';
    house(m, 0, -5, 22, 11, 13, brick, palette.tile, 4.4);
    m.box(0, 3, 0, 22, 10, 0.85, palette.limestone);
    m.box(0, 2, 0.85, 20, 9, 0.8, palette.stucco);
    arcade(m, 0, 4.5, 1.6, 16.8, 7, 3, palette.limestone);
    roof(m, 0, 2.5, 9.6, 18, 6.8, 1.7);
    for (const side of [-1, 1]) {
      const x = side * 12;
      m.box(x, -2.1, 0, 6.6, 9, 18.6, brick);
      for (const z of [2, 11, 17.6]) m.box(x, -2.1, z, 7, 9.4, 0.85, palette.limestone);
      for (const dx of [-1.2, 1.2]) windowBay(m, x + dx, 2.48, 13.2, 1.8, 3.1);
      windowBay(m, x, 2.5, 4.2, 2.7, 5.3);
      for (const y of [-4, 0]) m.box(x + side * 3.3, y, 13.2, 0.5, 1.8, 3, palette.dark);
      roof(m, x, -2.1, 18.6, 8, 10.7, 3.3);
      cypress(m, x, 6, 10);
      m.box(side * 8, 10, 0, 9, 3.7, 0.45, '#67864d');
    }
    m.box(0, 10.6, 0, 6.2, 6, 0.32, palette.limestone);
  },
  stanford(m) {
    for (const side of [-1, 1]) house(m, side * 12, 0, 7, 22, 5, palette.limestone, palette.tile, 2.8);
    house(m, 0, -8, 19, 7, 9, palette.stucco, palette.tile, 3.2);
    arcade(m, 0, -2, 0, 15, 6.5, 3, palette.limestone);
    roof(m, 0, -3, 7.5, 16, 5, 1.8);
    m.box(7, -7, 0, 5.5, 5.5, 20, palette.limestone);
    m.box(7, -7, 19, 6.2, 6.2, 1.25, palette.stucco);
    dome(m, 7, -7, 20.25, 3.1, 3.2, palette.brass);
    for (const x of [5.9, 8.1]) m.box(x, -4, 14, 1.2, 0.6, 3.9, palette.dark);
    m.box(0, 5, 0, 12, 9, 0.3, '#72914f');
    m.box(0, 6, 0.28, 3.7, 14, 0.3, palette.limestone);
    palm(m, -4.5, 6.5, 11);
  },
  berkeley(m) {
    house(m, -5, 3, 20, 10, 7, palette.limestone, palette.slate, 3);
    m.box(6, -4, 0, 7, 7, 24, palette.stucco);
    m.box(6, -4, 15.5, 7.6, 7.6, 0.85, palette.limestone);
    clock(m, 6, -0.45, 19.9);
    for (const side of [-1, 1]) {
      const x = 6 + side * 3.51;
      m.box(x, -4, 2, 0.45, 3.1, 12, '#c19e6e');
      m.box(x, -4, 18, 0.47, 2.7, 4.2, palette.slate);
    }
    m.box(6, -4, 23, 8.2, 8.2, 1, palette.limestone);
    for (const x of [3.5, 8.5])
      for (const y of [-6.5, -1.5]) m.box(x, y, 24, 1.25, 1.25, 3.8, palette.stucco);
    m.box(6, -4, 27.8, 7.6, 7.6, 0.8, palette.brass);
    m.cone(6, -4, 28.6, 5, 7, palette.slate, 4);
    cypress(m, 12.6, 2, 12);
    tree(m, -11, -6, 9);
  },
  caltech(m) {
    flatHall(m, -4, -4, 24, 10.2, 9, palette.limestone, palette.tile);
    for (const x of [-8, 6]) {
      m.cylinder(x, 5, 0, 5.9, 6.5, palette.stucco, 10);
      m.cylinder(x, 5, 5.5, 6.7, 1.1, palette.brass, 10);
      dome(m, x, 5, 6.6, 6.6, 6.6, palette.slate);
      for (const dx of [-2.3, 2.3]) windowBay(m, x + dx, 10.45, 1.75, 2.1, 2.5);
    }
    m.beam([9, 4, 11], [14, 4, 17], 1.2, palette.glass, 7);
    palm(m, 14, -5, 14);
  }
};
