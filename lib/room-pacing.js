import {galleryActionKind,WATCH_SPEEDS,SPECTATOR_HIGHLIGHT_MS,SPECTATOR_MAP_MS} from '../docs/spectator-actions.js';

// Persist the server's handoff deadline with the move that changes sides.
// Different machines can then obey the same clock without holding a request open.
const HANDOFF_MS = 1000;
const AUDIENCE_LEASE_MS = 30000;
export {WATCH_SPEEDS};

const machine=member=>member.bot===true || member.controller==='agent';

export function machineOnly(room) {
  return room.members.length>=2 && room.members.every(machine);
}

export function watchSpeed(room) {
  const speed=room.members[0].watchSpeed;
  return machineOnly(room) && WATCH_SPEEDS.includes(speed) ? speed : 1;
}

// Rescale only the unfinished fraction of the current public action and turn
// handoff. Absolute deadlines stay authoritative across workers and reconnects.
export function applyWatchSpeed(room,speed,now=Date.now()) {
  const settings=room.members[0], previous=watchSpeed(room);
  for(const key of ['botReadyAt','turnReadyAt']){
    if(settings[key]>now)settings[key]=now+Math.ceil((settings[key]-now)*previous/speed);
  }
  // Sequential seats use revision-based action previews. If only the speed changed,
  // those previous board snapshots still describe the exact same game state.
  if(settings.watchSpeedRevision!==room.revision)settings.speedOnlySince=room.revision;
  settings.watchSpeed=speed;
  settings.watchSpeedRevision=room.revision+1;
}


export function hasSpectators(room) {
  return room.members[0].spectators?.some(slot=>slot.enabled && slot.hash) || false;
}

export function hasBotAudienceSeats(room) {
  return hasSpectators(room) && room.members.some(machine);
}

// One lease serves the whole gallery. Keeping a reconnectable seat after
// closing the last viewer's tab must not slow the remaining players forever.
export function renewBotAudience(room,now=Date.now()) {
  const settings=room.members[0];
  if(!hasBotAudienceSeats(room) || settings.audienceUntil>now+AUDIENCE_LEASE_MS/2)return false;
  settings.audienceUntil=now+AUDIENCE_LEASE_MS;
  return true;
}

function watchingBots(room,now) {
  return hasSpectators(room) && room.members[0].audienceUntil>now;
}

// At fast speeds an agent waiting for its turn should notice the next handoff
// promptly. The client backs off if the room revision stays unchanged.
export function fastAgentPolling(room,now=Date.now()) {
  return watchingBots(room,now) && watchSpeed(room)>=8;
}

export function remainingBotDelay(room,now=Date.now()) {
  return watchingBots(room,now) ? Math.max(0,(room.members[0].botReadyAt || 0)-now) : 0;
}

// Rules retain the original log entry objects across an order even when the log
// trims its first entry or inserts discoveries. A harvest can finish several cities.
export function markBotPlayback(room,previous,now=Date.now()) {
  const settings=room.members[0],game=room.game;
  if(!watchingBots(room,now) || game?.phase!=='playing'){
    delete settings.botReadyAt;
    return;
  }
  let delay=SPECTATOR_MAP_MS;
  if(previous){
    const old=new Set(previous.log);
    const cityGroups=new Set();
    let highlights=0,combatRows=0,mapOrders=0,endDelay=0;
    for(const event of game.log){
      if(old.has(event))continue;
      const kind=galleryActionKind(event);
      if(kind==='highlight'){
        if(event.cityBatch && (event.type==='produce' || event.type==='complete'))cityGroups.add(event.cityBatch);
        else highlights++;
      }
      if(kind==='map')mapOrders++;
      if(event.type==='end')endDelay=room.members[event.seat]?.controller==='agent' ? HANDOFF_MS : SPECTATOR_MAP_MS;
      if(event.type==='attack' || event.type==='cityBattery')combatRows++;
    }
    // Wild raids use private log copy, but their public battle reports still play.
    const lastReport=previous.spectatorReports?.at(-1)?.id || 0;
    const newReports=(game.spectatorReports?.at(-1)?.id || 0)-lastReport;
    highlights+=cityGroups.size+Math.max(0,newReports-combatRows);
    // Private decisions such as setting research can share a batch until
    // there is a visible result. Never replace a hold already in progress.
    delay=highlights*SPECTATOR_HIGHLIGHT_MS+mapOrders*SPECTATOR_MAP_MS || endDelay;
  }
  if(delay)settings.botReadyAt=Math.max(settings.botReadyAt || 0,now+Math.ceil(delay/watchSpeed(room)));
}

function pacedHandoff(room,now) {
  return watchingBots(room,now) && room.members.some(member=>member.controller==='agent');
}

export function remainingTurnDelay(room, now = Date.now()) {
  const readyAt = room.members[0].turnReadyAt;
  return readyAt && pacedHandoff(room,now) ? Math.max(0,readyAt-now) : 0;
}

// A bot or an external controller may not commit another order while a public
// action is playing, even when another machine controls an allied seat.
export function machineOrderDelay(room) {
  return Math.max(remainingTurnDelay(room),remainingBotDelay(room));
}

export function markTurnHandoff(room, previous, now = Date.now()) {
  const game = room.game;
  const settings = room.members[0];
  if (game?.phase !== 'playing' || !pacedHandoff(room,now)) {
    delete settings.turnReadyAt;
    return;
  }
  // Marking one ally ready within a simultaneous team phase is not a handoff.
  const currentSide = game.teamPhase?.team ?? game.turn;
  const previousSide = previous?.teamPhase?.team ?? previous?.turn;
  if (!previous || game.round !== previous.round || currentSide !== previousSide) {
    settings.turnReadyAt = now + Math.ceil(HANDOFF_MS/watchSpeed(room));
  }
}
