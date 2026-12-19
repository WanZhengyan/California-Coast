import { makeMesh } from './scene-mesh.js';
import { material } from './surface-light.js';
import {
  architecture,
  cityHall,
  mast,
  palette,
  perimeter,
  scaffolding,
  wallKinds
} from './architecture-mesh.js';
import { improvements, naturalPlaces, scenicProjects, stations } from './landscape-site-mesh.js';

const buildings = { ...architecture, ...scenicProjects };
const surfaceColors = {
  ocean: '#9fb3a2',
  river: '#93a598',
  lake: '#a1ab99',
  coast: '#bcb391',
  hills: '#b7a27c',
  forest: '#94a27d',
  mountains: '#a9a598',
  plains: '#b8ba89',
  urban: '#c2b6a1',
  desert: '#cbb18a',
  wetland: '#8b9d85',
  scrub: '#b8ad88'
};
const meshCache = new Map();
const pavingHeight = 0.65;

function parcel(m, terrain, burnt) {
  // Beveled stone coping and an inset strip frame the plaza. Place a soft
  // band of darker paving under the footprint to ground the entire model.
  const sides = [
    [0, -24], [17, -20], [25, -12], [25, 12], [17, 20],
    [0, 24], [-17, 20], [-25, 12], [-25, -12], [-17, -20]
  ];
  const surface = burnt ? '#99937d' : surfaceColors[terrain] || surfaceColors.plains;
  const band = [
    [1, -1.25, '#716250'],
    [1, 0.26, burnt ? '#92755c' : '#d3bd92'],
    [0.96, pavingHeight, burnt ? '#a99077' : '#f0d6a7'],
    [0.91, pavingHeight, surface],
    [0.72, pavingHeight, burnt ? '#806b57' : '#9c9575']
  ];
  const point = ([x, y], [scale, z]) => [x * scale, y * scale, z];
  for (let i = 0; i < sides.length; i++) {
    const a = sides[i], b = sides[(i + 1) % sides.length];
    for (let j = 0; j < band.length - 1; j++) {
      const row = band[j], next = band[j + 1];
      m.triangle(point(a, row), point(b, row), point(b, next), row[2]);
      m.triangle(point(a, row), point(b, next), point(a, next), row[2]);
    }
    const inner = band.at(-1);
    m.triangle([0, 0, pavingHeight], point(a, inner), point(b, inner), inner[2]);
  }
}

function ruins(m) {
  for (const [x, y, s] of [
    [-8, 5, 1.2],
    [2, -4, 1],
    [6, 7, 0.78],
    [-14, -5, 0.7]
  ]) {
    m.ellipsoid(x, y, 1.2, 5 * s, 3 * s, 2 * s, '#675e52', 6, 2);
    m.box(x + 1, y + 1, 2, 3.4 * s, 2 * s, 2 * s, '#a28469');
  }
  m.beam([-8, 5, 2.4], [-3, 6, 8.5], 1.1, '#564434', 5);
  m.beam([5, 9, 1.8], [12, 5, 5.8], 1, '#6e5140', 5);
}

function buildCity(m, site, color, era) {
  const center = makeMesh();
  cityHall(center, era, color, site.city?.population || 1);
  const annex = buildings[site.annex];
  m.append(center.finish(), annex ? -5 : 0, 0, 0, annex ? 0.89 : 1);
  if (annex) {
    const addition = makeMesh();
    annex(addition, color);
    m.append(addition.finish(), 11, 6, 0, 0.47, -0.12);
  }
  if (site.wall) perimeter(m, site.wall);
}

function builderFor(site) {
  switch (site.kind) {
    case 'facility':
    case 'campus':
    case 'harbor':
      return buildings[site.item];
    case 'improvement':
      return improvements[site.item];
    case 'nature':
      return naturalPlaces[site.item];
    case 'station':
      return stations[site.item];
    case 'camp':
      return stations.camp;
    case 'settlement':
      return stations.village;
    case 'works':
      return scaffolding;
    default:
      return undefined;
  }
}

function usesParcel(site) {
  return (
    !['nature', 'harbor', 'station', 'camp', 'settlement'].includes(site.kind) &&
    !['harbor', 'shipyard', 'fishery'].includes(site.item)
  );
}

export function hasSiteModel(site) {
  return site.kind === 'city' || wallKinds.includes(site.item) || Boolean(builderFor(site));
}

export function siteMeshKey(site, tile = {}, options = {}) {
  const population = site.city?.population || 1;
  const era = options.era?.id || options.era || 'frontier';
  const fields = [
    site.kind,
    site.item,
    usesParcel(site) ? tile.terrain : '',
    options.color || palette.blue,
    !!site.pillaged,
    !!site.construction
  ];
  if (site.kind === 'city')
    fields.push(era, population >= 7 ? 7 : population >= 3 ? 3 : 1, site.annex, site.wall);
  return fields.join('|');
}

export function buildSiteMesh(site, tile = {}, options = {}) {
  const key = siteMeshKey(site, tile, options);
  if (meshCache.has(key)) return meshCache.get(key);
  const model = makeMesh(),
    contents = makeMesh();
  const color = options.color || palette.blue;
  const base = usesParcel(site) ? pavingHeight : 0;
  if (base) parcel(model.material(material.paving), tile.terrain, site.pillaged);
  model.material(material.scenery);
  if (site.kind === 'city') buildCity(contents, site, color, options.era?.id || options.era || 'frontier');
  else if (site.kind !== 'works' && wallKinds.includes(site.item)) perimeter(contents, site.item);
  else builderFor(site)?.(contents, color);
  // The wider perimeter towers need a little more clearance at the hex edge.
  const fortified = site.wall || wallKinds.includes(site.item);
  const scale = fortified ? 1.04 : site.kind === 'city' ? 1.18 : 1.22;
  if (site.pillaged) {
    model.append(contents.finish(), 0, -2, base - 0.55, scale * 0.78, -0.18);
    ruins(model);
  } else {
    model.append(contents.finish(), 0, 0, base, scale, -0.18);
  }
  if (site.construction) {
    const works = makeMesh();
    scaffolding(works);
    model.append(works.finish(), 11, 6, base, 0.5, -0.3);
  }
  if (['facility', 'campus', 'harbor'].includes(site.kind) && !site.pillaged) {
    const atPier = ['harbor', 'shipyard'].includes(site.item);
    if (atPier) mast(model, -22.1, 12.7, 4.55, 13, color);
    else mast(model, -19.3, 10.2, base, 11, color);
  }
  const mesh = model.finish();
  // Late campaigns revisit a small, finite number of visual combinations.
  if (meshCache.size >= 192) meshCache.delete(meshCache.keys().next().value);
  meshCache.set(key, mesh);
  return mesh;
}
