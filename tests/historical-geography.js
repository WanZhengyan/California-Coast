import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';

// Saved at 07eba15 (v7.4.0). These turn-one maps are for replays with specific harbors, landmarks and survey
// routes. Fresh-start tests always use the current start selection algorithm.
const games=JSON.parse(gunzipSync(readFileSync(new URL('./fixtures/historical-geography.json.gz',import.meta.url))));
export function historicalOpening(name){
  if(!Object.hasOwn(games,name))throw new Error('Unknown historical opening '+name);
  return structuredClone(games[name]);
}
