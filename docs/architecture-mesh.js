// Architectural pieces are measured on the 72-unit-wide map hex. The doors,
// windows, roofs and viaduct openings have volume and survive camera rotation.
export const palette = {
  limestone: '#e3cba1',
  stucco: '#f1dec0',
  concrete: '#a7a895',
  brick: '#b26c50',
  timber: '#966844',
  brass: '#d6a755',
  iron: '#475b59',
  tile: '#ad5639',
  slate: '#537075',
  glass: '#65969c',
  dark: '#344e50',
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
  quad(m, a, b, r, l, color);
  quad(m, l, r, c, e, color);
  m.triangle(a, l, e, color);
  m.triangle(b, c, r, color);
  quad(m, e, c, b, a, color);
}

export function house(m, x, y, w, d, h, walls = palette.stucco, cap = palette.tile, rise = 3, z = 0) {
  const front = y + d / 2;
  m.box(x, y, z, w + 0.9, d + 0.9, 0.85, '#ac9d82');
  m.box(x, y, z + 0.65, w, d, h - 0.65, walls);
  roof(m, x, y, z + h, w + 1.8, d + 2, rise, cap);
  m.box(x, y, z + h + rise - 0.28, w + 1.9, 0.9, 0.66, cap === palette.tile ? '#be7856' : '#768988');
  m.box(x, front + 0.18, z + 0.65, Math.min(3.1, w * 0.27), 0.6, Math.min(5, h * 0.76), palette.dark);
  m.box(x, front + 0.9, z + 0.08, Math.min(w * 0.48, 5.5), 2.3, 0.65, palette.concrete);
  const glassWidth = Math.min(2.7, w * 0.2);
  for (const dx of [-w * 0.32, w * 0.32]) {
    m.box(x + dx, front + 0.18, z + h * 0.42, glassWidth, 0.54, h * 0.33, palette.glass);
    m.box(x + dx, front + 0.34, z + h * 0.42 - 0.25, glassWidth + 0.5, 0.9, 0.4, palette.limestone);
  }
  if (w >= 13) {
    for (const edge of [-1, 1])
      m.box(x + edge * (w / 2 + 0.1), y - d * 0.1, z + h * 0.4, 0.46, d * 0.36, h * 0.34, palette.glass);
  }
}

export function flatHall(m, x, y, w, d, h, col = palette.stucco, cap = palette.slate, z = 0) {
  const front = y + d / 2;
  m.box(x, y, z, w + 1.2, d + 1.2, 0.95, palette.concrete);
  m.box(x, y, z + 0.7, w, d, h - 0.7, col);
  m.box(x, y, z + h, w + 1.4, d + 1.4, 1.3, cap);
  m.box(x, front + 0.1, z + 0.5, 3.4, 0.55, Math.min(6, h * 0.7), palette.dark);
  m.box(x, front + 0.8, z + h * 0.72, 5.6, 2.5, 0.85, palette.limestone);
  m.box(x, front + 1, z + 0.05, 5, 2.8, 0.6, palette.concrete);
  for (const side of [-1, 1]) {
    m.box(x + side * w * 0.31, front + 0.15, z + h * 0.43, w * 0.24, 0.5, h * 0.32, palette.glass);
    m.box(x + side * (w / 2 + 0.1), y, z + h * 0.43, 0.45, d * 0.65, h * 0.32, palette.glass);
  }
}

export function tree(m, x, y, h = 11, color = palette.green) {
  m.cylinder(x, y, 0, 1, h * 0.58, palette.timber, 5);
  m.ellipsoid(x, y, h * 0.68, h * 0.33, h * 0.28, h * 0.32, color, 6, 3);
}
export function evergreen(m, x, y, h, color = palette.pine) {
  m.cylinder(x, y, 0, 1.15, h * 0.47, palette.timber, 6);
  m.cone(x, y, h * 0.27, h * 0.23, h * 0.53, color, 7);
  m.cone(x, y, h * 0.49, h * 0.175, h * 0.51, color, 7);
}

export function mast(m, x, y, z, h, color) {
  m.cylinder(x, y, z, 0.6, h, palette.brass, 5);
  // Folded cloth. Two faces meet at the crease, so the pennant is visible in profile.
  m.triangle([x, y, z + h], [x + 3, y + 0.8, z + h - 0.5], [x, y, z + h - 4], color);
  m.triangle([x + 3, y + 0.8, z + h - 0.5], [x + 6, y + 0.25, z + h - 1.5], [x, y, z + h - 4], color);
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

export function waterfront(m, shipyard = false) {
  for (const y of [-9, 7]) m.box(-5, y, 1, 36, 5.2, 2.8, palette.timber);
  m.box(-19, -1, 1, 7, 26, 3, palette.timber);
  for (const x of [-16, -4, 9]) for (const y of [-10, 8]) m.cylinder(x, y, 0, 0.95, 5.8, palette.iron, 6);
  if (shipyard) {
    house(m, -9, -9, 17, 10, 8, palette.iron, palette.glass, 2, 3);
    for (const x of [6, 15]) for (const y of [-9, 8]) m.box(x, y, 1, 1.8, 2.2, 18, palette.brass);
    for (const x of [6, 15]) m.box(x, -0.5, 18.7, 2.6, 20.5, 2.3, palette.brass);
    m.beam([6, -6, 19], [15, -6, 19], 1.3, palette.iron, 4);
    m.beam([10, -6, 19], [10, -6, 10], 0.45, palette.dark, 4);
    m.ellipsoid(6, 1, 2.2, 11.5, 3.4, 2.1, palette.brick, 9, 3);
  } else {
    crane(m, -10, -9, 14, 10);
    for (const [x, y] of [
      [-12, 7],
      [-5, 7],
      [-10, 3]
    ])
      m.box(x, y, 3.8, 4.8, 3.3, 3.1, palette.brick);
    m.ellipsoid(8, 3, 2.3, 8, 2.45, 1.8, palette.slate, 8, 3);
    m.box(7, 3, 3.2, 4, 2.8, 2.6, palette.stucco);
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
}
function academy(m) {
  flatHall(m, 0, -4, 22, 13, 11, palette.limestone, palette.limestone);
  for (const x of [-8, -3, 3, 8]) m.cylinder(x, 5.4, 1, 1.05, 9.5, palette.stucco, 8);
  m.box(0, 5.5, 0, 23, 8, 1.3, palette.stucco);
  roof(m, 0, 4.2, 10.8, 25.4, 9, 3.2, palette.tile);
  m.box(-3, -4, 11.7, 6, 5, 3, palette.stucco);
  dome(m, -3, -4, 14.7, 3.7, 3.4, palette.blue);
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
export function cityHall(m, era, color, population) {
  const modern = era === 'modern' || era === 'future';
  // A shared civic staircase anchors the seat of government in every era.
  m.box(0, 5.8, 0, 19, 10, 1.05, palette.concrete);
  m.box(0, 5.5, 0.95, 16.5, 8.1, 0.85, palette.limestone);
  if (modern) {
    flatHall(m, 0, -1, 23, 13, 7, palette.stucco, palette.concrete);
    m.box(-1.2, -2, 7, 12, 10, 4.5, palette.limestone);
    m.box(-1.2, -2, 11, 9.2, 8, 10.8, palette.glass);
    for (const side of [-1, 1]) {
      m.box(-1.2 + side * 4, -2, 11, 1.4, 8.6, 11, palette.stucco);
      m.box(-1.2 + side * 2.2, 2, 11, 0.8, 0.75, 10.5, palette.stucco);
    }
    m.box(-1.2, -2, 21, 10, 8.7, 1.6, palette.limestone);
    m.box(-1.2, -2, 22.6, 6.6, 5.9, 3.8, palette.stucco);
    m.cone(-1.2, -2, 26, 4.8, 4.2, palette.brass, 4);
    if (era === 'future') {
      m.cylinder(-1.2, -2, 29.6, 1.75, 2.5, palette.glass, 8);
      m.cone(-1.2, -2, 32, 0.65, 4.4, palette.brass, 6);
      for (const x of [-8, 7]) m.box(x, -2, 8.4, 4.2, 4, 1.5, palette.blue);
    }
  } else {
    const industrial = era === 'industrial';
    house(
      m,
      0,
      -1,
      21,
      13,
      9,
      industrial ? '#c08d70' : palette.stucco,
      industrial ? palette.slate : palette.tile
    );
    for (const x of [-4.2, 4.2]) m.cylinder(x, 7.1, 1.8, 0.85, 6.6, palette.stucco, 6);
    roof(m, 0, 6, 8, 13, 6, 2, palette.tile);
    // Bell chamber with open air between the piers. The bell remains visible in profile.
    m.box(1, -1, 9.1, 8, 7, 5.4, palette.limestone);
    for (const dx of [-2.7, 2.7])
      for (const dy of [-2, 2]) m.box(1 + dx, -1 + dy, 14.5, 1.3, 1.4, 3.9, palette.stucco);
    m.cone(1, -1, 14.7, 2.15, 2.6, palette.brass, 8);
    m.box(1, -1, 18.3, 8, 6.8, 1, palette.limestone);
    dome(m, 1, -1, 19.3, 4.4, 4.3, industrial ? palette.slate : palette.tile);
    if (industrial) {
      chimney(m, -8, -4, 20, 1.4);
      for (const x of [-7, -3, 1]) m.box(x, -3, 12.1, 1.7, 3, 0.8, palette.glass);
    }
  }
  mast(m, 8, 4, 0, 16, color);
  if (population >= 3) house(m, 9, -10, 8, 6, 4, palette.limestone, palette.slate, 2);
  if (population >= 7) house(m, -9, 8, 7, 6, 5, '#bd916b', palette.tile, 2);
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
    m.cone(0, 0, 15.7, 4.1, 6, palette.brass, 4);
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
    m.cone(-5, -1, 21.5, 4.6, 3.1, palette.slate, 8);
  },
  cableCarPowerhouse(m) {
    house(m, -2, 0, 26, 16, 9, palette.brick, palette.iron);
    chimney(m, 10, -6, 22, 2.3);
    for (const x of [-6, 5]) wheel(m, x, 9, 5, 4.2, palette.iron);
  },
  mountWilsonObservatory(m) {
    m.cylinder(-2, -1, 0, 12, 11, palette.limestone, 14);
    dome(m, -2, -1, 11, 13.4, 12.2, '#c4d5d2');
    m.beam([-3, -7, 21], [5, -2, 26], 1.8, palette.slate, 8);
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
    for (let row = 0; row < 4; row++) m.box(0, row * 3, 0, 22 + row * 2, 2.4, 1 + row * 0.72, palette.brick);
  },
  ucla(m) {
    house(m, 0, -5, 26, 12, 10, palette.brick, palette.tile, 5);
    for (const x of [-12, 12]) {
      m.box(x, -4, 0, 5, 6, 15, palette.brick);
      roof(m, x, -4, 15, 6.2, 7.2, 4, palette.tile);
    }
    for (const x of [-8, -3, 3, 8]) m.cylinder(x, 4, 1, 1, 9, palette.limestone, 6);
  },
  stanford(m) {
    for (const side of [-1, 1]) house(m, side * 12, 0, 7, 22, 5, palette.limestone, palette.tile, 2.8);
    house(m, 0, -8, 19, 7, 8, palette.stucco, palette.tile, 3.2);
    m.box(7, -7, 0, 4.5, 4.5, 18, palette.limestone);
    dome(m, 7, -7, 18, 3.1, 3.2, palette.brass);
    tree(m, 0, 3, 7);
  },
  berkeley(m) {
    house(m, -5, 3, 20, 10, 7, palette.limestone, palette.slate, 3);
    m.box(6, -4, 0, 5.2, 5.2, 22, palette.stucco);
    m.box(6, -4, 22, 6.4, 6.4, 2, palette.limestone);
    m.cone(6, -4, 24, 4.5, 7, palette.slate, 4);
  },
  caltech(m) {
    flatHall(m, -5, -4, 24, 10.2, 9, palette.limestone, palette.tile);
    for (const x of [-8, 6]) {
      m.cylinder(x, 5, 0, 5.9, 6.5, palette.stucco, 10);
      dome(m, x, 5, 6.5, 6.6, 6.6, palette.slate);
    }
    m.beam([9, 4, 11], [14, 4, 17], 1.2, palette.glass, 7);
  }
};
