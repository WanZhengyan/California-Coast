const highlights=new Set(['attack','cityBattery','capture','raze','pillage','repairSite','buyRepair','repairComplete','found','produce','complete','improve']);
const mapOrders=new Set(['move','claim','contest','train','promote','upgrade']);

export const SPECTATOR_HIGHLIGHT_MS=4000;
export const SPECTATOR_MAP_MS=3000;
export const WATCH_SPEEDS=Object.freeze([1,2,4,8,16,32]);

export function galleryActionKind(event) {
  if(!event?.tile)return null;
  if(highlights.has(event.type))return 'highlight';
  return mapOrders.has(event.type)?'map':null;
}

export function spectatorActionMs(event) {
  return galleryActionKind(event)==='highlight' ? SPECTATOR_HIGHLIGHT_MS : SPECTATOR_MAP_MS;
}

// Advance one visible action at a time. Remaining work is measured at 1× so a
// speed change keeps the elapsed fraction of the current action without replay.
export function createSpectatorPlayback({show,settle,now=()=>performance.now(),later=setTimeout,cancel=clearTimeout}) {
  const pending=[];
  let current=null,speed=1,left=0,started=0,timer=null;
  function schedule() {
    started=now();
    timer=later(advance,left/speed);
  }
  function advance() {
    timer=null;
    current=pending.shift() || null;
    if(!current){settle();return;}
    left=current.ms;
    show(current,speed);
    schedule();
  }
  return {
    get current(){return current;},
    get length(){return pending.length+Number(!!current);},
    append(frames){pending.push(...frames);if(!current && pending.length)advance();},
    setSpeed(value){
      const next=WATCH_SPEEDS.includes(value) ? value : 1;
      if(next===speed)return;
      if(current){left=Math.max(0,left-(now()-started)*speed);cancel(timer);}
      speed=next;
      if(current)schedule();
    },
    clear(){cancel(timer);timer=null;pending.length=0;current=null;speed=1;}
  };
}

// Only rows explicitly stamped by the authority share a scene. Neighboring
// harvest completions, unit movements and battles retain their own playback.
export function spectatorScenes(events) {
  const scenes=[];
  for(const event of events){
    if(!galleryActionKind(event))continue;
    const previous=scenes.at(-1);
    if(event.cityBatch && previous?.cityBatch===event.cityBatch && event.seat===previous.seat &&
        event.round===previous.round && ['produce','complete'].includes(event.type) && ['produce','complete'].includes(previous.type)){
      if(previous.cityEvents)previous.cityEvents.push(event);
      else scenes[scenes.length-1]={...previous,cityEvents:[previous,event]};
    }else scenes.push(event);
  }
  return scenes;
}

// A poll can contain several moves. Walk backwards from its public snapshot:
// for an earlier frame, a unit with a later recorded move is still at its origin.
export function spectatorFrames(previous,state,events) {
  const mapEvents=events.flatMap(event=>event.cityEvents || [event]).filter(galleryActionKind);
  const frames=new Map();
  let units=state.units,cities=state.cities,board=state.board;
  for(let i=mapEvents.length-1;i>=0;i--){
    const event=mapEvents[i];
    frames.set(event,{event,ms:spectatorActionMs(event),state:{...state,units,cities,board}});
    if(!i)break;
    if(event.unit && event.from){
      const unit=units.find(u=>u.id===event.unit) || previous?.units.find(u=>u.id===event.unit);
      if(unit)units=[...units.filter(u=>u.id!==unit.id),{...unit,tile:event.from}];
    }
    if(event.type==='complete'){
      const city=cities.find(c=>c.id===event.city), before=previous?.cities.find(c=>c.id===event.city);
      if(city?.buildings?.includes(event.item) && !before?.buildings?.includes(event.item)){
        const sites={...city.buildingSites}, site=sites[event.item];
        delete sites[event.item];
        cities=cities.map(c=>c===city ? {...city,buildings:city.buildings.filter(b=>b!==event.item),buildingSites:sites} : c);
        if(site && board[site]?.facility===event.item)board={...board,[site]:{...board[site],facility:previous?.board[site]?.facility}};
      }
    }
  }
  return spectatorScenes(mapEvents).map(event=>{
    const after=frames.get(event.cityEvents?.at(-1) || event);
    return {...after,event};
  });
}

// Room snapshots contain a rolling public log. Compare overlapping entries
// in order so trimming old rows or receiving the same revision adds no replay.
export function newSpectatorEvents(previous,current) {
  // Battle reports and log rows expire independently. An expired report link
  // must not turn a row already on screen into a new action.
  const key=e=>JSON.stringify([e.round,e.seat,e.type,e.tile,e.from,e.unit,e.city,e.item,e.text,e.path,e.cityBatch]);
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
