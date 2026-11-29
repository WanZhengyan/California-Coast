const highlights=new Set(['attack','cityBattery','capture','found','produce','complete','improve']);
const mapOrders=new Set(['move','claim','contest','train','upgrade']);

export const SPECTATOR_HIGHLIGHT_MS=4000;

export function galleryActionKind(event) {
  if(!event?.tile)return null;
  if(highlights.has(event.type))return 'highlight';
  return mapOrders.has(event.type)?'map':null;
}

// Room snapshots contain a rolling public log. Compare overlapping entries
// in order so trimming old rows or receiving the same revision adds no replay.
export function newSpectatorEvents(previous,current) {
  // Battle reports and log rows expire independently. An expired report link
  // must not turn a row already on screen into a new action.
  const key=e=>JSON.stringify([e.round,e.seat,e.type,e.tile,e.from,e.unit,e.city,e.item,e.text,e.path]);
  const oldKeys=previous.map(key), newKeys=current.map(key);
  if(!oldKeys.length)return current;
  let best=0, end=-1;
  for(let i=0;i<newKeys.length;i++){
    let matched=0;
    while(matched<=i && matched<oldKeys.length && oldKeys[oldKeys.length-1-matched]===newKeys[i-matched])matched++;
    if(matched>best){best=matched;end=i;}
  }
  return current.slice(end+1);
}
