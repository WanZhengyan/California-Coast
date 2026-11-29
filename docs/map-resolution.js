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
