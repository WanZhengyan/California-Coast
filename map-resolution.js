// The preference belongs to this device and applies to both command and gallery maps.
const key='civilization-ca.map.standard-resolution';
const listeners=new Set();
let standard=false;
try{standard=globalThis.localStorage?.getItem(key)==='1';}catch{/* Private storage may be unavailable. */}

export function standardMapResolution(){return standard;}
export function setStandardMapResolution(enabled){
  if(standard===enabled)return;
  standard=enabled;
  try{globalThis.localStorage?.setItem(key,enabled?'1':'0');}catch{/* Keep this session's setting. */}
  for(const update of listeners)update(enabled);
}
export function onMapResolutionChange(update){
  listeners.add(update);
  return ()=>listeners.delete(update);
}

// Keep visual preferences out of multiplayer actions, saves and replays.
const motionKey='california-coast.landscape-motion';
let motion=true;
try{motion=globalThis.localStorage?.getItem(motionKey)!=='0';}catch{/* Default to normal playback. */}
export function landscapeMotion(){return motion;}
export function setLandscapeMotion(enabled){
  if(motion===enabled)return;
  motion=enabled;
  try{globalThis.localStorage?.setItem(motionKey,enabled?'1':'0');}catch{/* Use this session's setting. */}
  globalThis.document?.dispatchEvent(new Event('coast-landscape-motion'));
}
