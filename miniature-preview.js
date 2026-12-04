import { BUILDINGS, IMPROVEMENTS, UNIT_TYPES } from './rules.js';
import { atlasSites } from './atlas-sites.js';
import { wildAt } from './barbarians.js';
import { createMeshRenderer } from './scene-mesh.js';
import { buildSiteMesh, hasSiteModel } from './site-meshes.js';
import {unitMapModel} from './embarkation-ui.js';
import { buildUnitMesh } from './unit-meshes.js';

const defaultColor = '#638caf',
  defaultYaw = -0.42,
  cardSize = 128;
const unitCache = new Map(),
  renderers = new WeakMap(),
  selections = new WeakMap();

export function catalogModel(id) {
  if (Object.hasOwn(UNIT_TYPES, id)) return { kind: 'unit', item: id };
  if (Object.hasOwn(BUILDINGS, id)) return { kind: 'facility', item: id };
  if (Object.hasOwn(IMPROVEMENTS, id)) return { kind: 'improvement', item: id };
  return null;
}

// Keep the inspector and the atlas in agreement about contested or shared
// parcels, including old saves where a shipyard is only in the city's ledger.
const mapSites = new WeakMap();
export function inspectMapModel(state, tile, mapById, unit = null) {
  let cached = mapSites.get(state);
  if (!cached) {
    const fog = state.intel
      ? { visible: new Set(state.intel.visible), explored: new Set(state.intel.explored) }
      : null;
    const byId = mapById instanceof Map ? mapById : { has: (id) => Object.hasOwn(mapById, id) };
    cached = { fog, sites: atlasSites(state.board, state.cities, byId, fog) };
    mapSites.set(state, cached);
  }
  const visible = !cached.fog || cached.fog.visible.has(tile.id);
  if (unit && visible) return { kind: 'unit', item: unitMapModel(unit,tile), owner: unit.seat };
  const site = cached.sites.get(tile.id);
  if (site) return site;
  if (!visible) return null;
  const wild = wildAt(state, tile.id);
  if (wild) return { kind: wild.type === 'camp' ? 'camp' : 'unit', item: wild.type };
  const holding = state.board[tile.id];
  return holding?.owner != null && holding.level > 0 && !tile.landmark
    ? { kind: 'settlement', item: 'village', owner: holding.owner }
    : null;
}

export function miniatureMesh(site, tile = {}, options = {}) {
  if (!site) return null;
  if (site.kind !== 'unit') return hasSiteModel(site) ? buildSiteMesh(site, tile, options) : null;
  const color = options.color || defaultColor,
    key = site.item + '|' + color;
  if (!unitCache.has(key)) {
    if (unitCache.size >= 72) unitCache.delete(unitCache.keys().next().value);
    unitCache.set(key, buildUnitMesh(site.item, color));
  }
  return unitCache.get(key);
}

// Fit the actual silhouette so a tall observatory and a broad ship share the
// same margins. The lighting remains fixed in world coordinates as it turns.
export function miniatureCamera(mesh, yaw, width, height) {
  const ca = Math.cos(yaw),
    sa = Math.sin(yaw),
    pitch = 0.52,
    lift = Math.sqrt(1 - pitch * pitch);
  const vertices = mesh.vertices;
  let left = Infinity,
    right = -Infinity,
    top = Infinity,
    bottom = -Infinity;
  for (let i = 0; i < vertices.length; i += 9) {
    const x = vertices[i],
      y = vertices[i + 1],
      z = vertices[i + 2];
    const u = x * ca - y * sa,
      v = (x * sa + y * ca) * pitch - z * lift;
    left = Math.min(left, u);
    right = Math.max(right, u);
    top = Math.min(top, v);
    bottom = Math.max(bottom, v);
  }
  const scale = 0.88 * Math.min(width / Math.max(1, right - left), height / Math.max(1, bottom - top));
  return { cx: (left + right) / 2, cy: (top + bottom) / (2 * pitch), pitch, scale, width, height };
}

function previewTools(doc) {
  if (!renderers.has(doc))
    renderers.set(doc, { renderer: createMeshRenderer({ document: doc }), cards: new Map() });
  return renderers.get(doc);
}

function paint(canvas, mesh, yaw) {
  const ctx = canvas.getContext('2d');
  if (!ctx) return;
  ctx.clearRect(0, 0, canvas.width, canvas.height);
  const camera = miniatureCamera(mesh, yaw, canvas.width, canvas.height);
  previewTools(canvas.ownerDocument).renderer.draw(ctx, camera, [{ mesh, yaw }]);
}

function paintCard(element) {
  if (!element.isConnected || element.firstElementChild) return;
  const id = element.dataset.model,
    model = catalogModel(id);
  if (!model) return;
  const doc = element.ownerDocument,
    { cards } = previewTools(doc);
  let image = cards.get(id);
  if (!image) {
    const mesh = miniatureMesh(model);
    if (!mesh) return;
    image = doc.createElement('canvas');
    image.width = image.height = cardSize;
    paint(image, mesh, defaultYaw);
    cards.set(id, image);
  }
  const canvas = doc.createElement('canvas');
  canvas.width = canvas.height = cardSize;
  canvas.getContext('2d')?.drawImage(image, 0, 0);
  element.append(canvas);
}

if (typeof customElements !== 'undefined' && !customElements.get('coast-miniature')) {
  const observer =
    typeof IntersectionObserver === 'undefined'
      ? null
      : new IntersectionObserver(
          (entries) => {
            for (const { target, isIntersecting } of entries)
              if (isIntersecting) {
                observer.unobserve(target);
                paintCard(target);
              }
          },
          { rootMargin: '96px' }
        );
  customElements.define(
    'coast-miniature',
    class extends HTMLElement {
      connectedCallback() {
        if (observer) observer.observe(this);
        else paintCard(this);
      }
      disconnectedCallback() {
        observer?.unobserve(this);
      }
    }
  );
}

// Rotation is explicitly driven by the native button. Repainting the HUD or
// toggling languages keeps the selected model's angle.
export function inspectMiniature(canvas, site, tile, options = {}, language = 'en') {
  const mesh = miniatureMesh(site, tile, options);
  const parent = canvas.parentElement;
  let selected = selections.get(canvas);
  canvas.hidden = !mesh;
  parent?.classList.toggle('model-inspector', Boolean(mesh));
  if (!mesh) {
    if (selected) {
      selected.button.hidden = true;
      selected.mesh = null;
    }
    return false;
  }
  if (!parent || typeof canvas.getContext !== 'function') return false;
  if (!selected) {
    const button = canvas.ownerDocument.createElement('button');
    button.type = 'button';
    button.className = 'rotate-miniature';
    button.textContent = '↻';
    selected = { button, mesh: null, angle: defaultYaw };
    selections.set(canvas, selected);
    button.addEventListener('click', () => {
      if (!selected.mesh) return;
      selected.angle = (selected.angle + Math.PI / 4) % (2 * Math.PI);
      paint(canvas, selected.mesh, selected.angle);
    });
    parent.append(button);
    canvas.width = canvas.height = 200;
  }
  selected.button.title = language === 'zh-CN' ? '旋转模型' : 'Rotate model';
  selected.button.setAttribute('aria-label', selected.button.title);
  selected.button.hidden = false;
  if (selected.mesh !== mesh) {
    selected.mesh = mesh;
    selected.angle = defaultYaw;
    paint(canvas, mesh, selected.angle);
  }
  return true;
}
