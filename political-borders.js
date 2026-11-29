import {adjacent, dX, dY, idFor, pos} from './hex-survey.js';

function observed(board, visible, id) {
  return Object.hasOwn(board, id) && (!visible || visible.has(id));
}

// The two sides of a border are sampled together. Unseen parcels and cutouts
// have no political meaning, even when a saved board still contains their owner.
export function frontierEdges(tiles, board, visible) {
  const present = new Set(tiles.map(tile => tile.id));
  const edges = [];
  for (const {id, q, r} of tiles) {
    if (!observed(board, visible, id)) continue;
    const owner = board[id].owner;
    const [x, y] = pos(q, r);
    for (let side = 0; side < 3; side++) {
      const other = idFor(...adjacent(q, r, side));
      if (!present.has(other) || !observed(board, visible, other)) continue;
      const neighbor = board[other].owner;
      if (owner === neighbor || (owner == null && neighbor == null)) continue;
      edges.push({
        cells: [id, other],
        owners: [owner, neighbor],
        a: [x + dX[side], y + dY[side]],
        b: [x + dX[side + 1], y + dY[side + 1]]
      });
    }
  }
  return edges;
}

export function frontierSeatsAt(id, board, visible, byId) {
  const tile = byId[id];
  if (!tile || !observed(board, visible, id) || board[id].owner == null) return [];
  const seats = new Set([board[id].owner]);
  for (let side = 0; side < 6; side++) {
    const other = idFor(...adjacent(tile.q, tile.r, side));
    if (byId[other] && observed(board, visible, other) && board[other].owner != null) {
      seats.add(board[other].owner);
    }
  }
  return seats.size > 1 ? [...seats] : [];
}

// Each group belongs to a single pair of owners. A hex corner has either
// two incident edges of that pair or a single endpoint at a three-way junction.
export function borderChains(edges) {
  const joins = new Map();
  const unused = new Set(edges);
  for (const edge of edges) {
    for (const point of [edge.a, edge.b]) {
      const key = point.join(',');
      if (!joins.has(key)) joins.set(key, []);
      joins.get(key).push(edge);
    }
  }
  const chains = [];
  function trace(key) {
    const chain = [key.split(',').map(Number)];
    let next;
    while ((next = joins.get(key).find(edge => unused.has(edge)))) {
      unused.delete(next);
      const point = next.a.join(',') === key ? next.b : next.a;
      chain.push(point);
      key = point.join(',');
    }
    if (chain.length > 1) chains.push(chain);
  }
  for (const [key, edgesAtCorner] of joins) if (edgesAtCorner.length === 1) trace(key);
  while (unused.size) trace(unused.values().next().value.a.join(','));
  return chains;
}

function outline(edges) {
  const path = new Path2D();
  for (const points of borderChains(edges)) {
    path.moveTo(...points[0]);
    for (const point of points.slice(1)) path.lineTo(...point);
    if (points[0].join(',') === points.at(-1).join(',')) path.closePath();
  }
  return path;
}

export function politicalPaths(tiles, board, visible, hexPath) {
  const neutral = [], pairs = new Map(), borders = new Map();
  for (const edge of frontierEdges(tiles, board, visible)) {
    const [first, second] = edge.owners;
    if (first == null || second == null) {
      neutral.push(edge);
    } else {
      const key = [Math.min(first, second), Math.max(first, second)].join(',');
      if (!pairs.has(key)) pairs.set(key, []);
      pairs.get(key).push(edge);
    }
    for (const [i, seat] of edge.owners.entries()) {
      if (seat == null) continue;
      if (!borders.has(seat)) borders.set(seat, {edges: [], cells: new Set()});
      const border = borders.get(seat);
      border.edges.push(edge);
      border.cells.add(edge.cells[i]);
    }
  }
  const contacts = pairs.size ? new Path2D() : null;
  for (const edges of pairs.values()) contacts.addPath(outline(edges));
  const ribbons = new Map();
  for (const [seat, {edges, cells}] of borders) {
    const clip = new Path2D();
    for (const id of cells) clip.addPath(hexPath(...id.split(',').map(Number)));
    ribbons.set(seat, {clip, perimeter: outline(edges)});
  }
  return {claims: neutral.length ? outline(neutral) : null, contacts, ribbons};
}

export function inkPolitics(ctx, paths, scale, color, pitch = 1) {
  if (!paths?.ribbons.size) return;
  // Relief compresses the ink vertically. Compensate at normal zoom, but cap
  // its footprint in world units when a whole region fits on a phone screen.
  const pen = Math.min(1 / (scale * Math.sqrt(pitch)), 2.1);
  const dark = '#223034', light = '#fff1cf';
  function stroke(path, ink, width) {
    ctx.strokeStyle = ink;
    ctx.lineWidth = width * pen;
    ctx.stroke(path);
  }
  ctx.save();
  ctx.lineCap = 'butt';
  ctx.lineJoin = 'round';
  // The ribbon sits exclusively on the claimed side. Its location identifies
  // which side is owned even when terrain and civilization colors are similar.
  for (const [seat, {clip, perimeter}] of paths.ribbons) {
    ctx.save();
    ctx.clip(clip);
    stroke(perimeter, dark, 13);
    stroke(perimeter, color(seat), 11.2);
    ctx.restore();
  }
  if (paths.claims) {
    stroke(paths.claims, dark, 4.4);
    stroke(paths.claims, light, 1.8);
  }
  if (paths.contacts) {
    stroke(paths.contacts, dark, 3.4);
    ctx.setLineDash([3.6 * pen, 3.8 * pen]);
    stroke(paths.contacts, light, 1.65);
  }
  ctx.restore();
}
