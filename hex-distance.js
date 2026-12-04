import {MAP_SCALES,regionalMaps} from './maps.js';

export const COLUMNS=17;
export const ROWS=13;

// Coordinates are shared geometry. Distance checks can be made before a
// campaign starts, independent of the region, footprint or current view.
const distanceGrid=Object.create(null);
const maxMapScale=Math.max(...Object.values(MAP_SCALES));
const charts=Object.values(regionalMaps);
const width=maxMapScale*Math.max(COLUMNS,...charts.map(map=>map.columns));
const height=maxMapScale*Math.max(ROWS,...charts.map(map=>map.rowsCount));
for(let r=0;r<height;r++) for(let q=0;q<width;q++) {
  distanceGrid[q+','+r]={x:q-Math.floor(r/2),z:r};
}
export function hexDistance(a, b) {
  const t = distanceGrid[a], u = distanceGrid[b];
  if (!t || !u) return Infinity;
  const x = t.x-u.x, z=t.z-u.z;
  return Math.max(Math.abs(x), Math.abs(z), Math.abs(x + z));
}
