import {galleryActionKind,SPECTATOR_HIGHLIGHT_MS} from '../docs/spectator-actions.js';

// Persist the server's handoff deadline with the move that changes sides.
// Different machines can then obey the same clock without holding a request open.
const HANDOFF_MS = 1000;
const MAP_ACTION_MS = 3000;
const AUDIENCE_LEASE_MS = 30000;

export function hasSpectators(room) {
  return room.members[0].spectators?.some(slot=>slot.enabled && slot.hash) || false;
}

export function hasBotAudienceSeats(room) {
  return hasSpectators(room) && room.members.some(member=>member.bot);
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
  let delay=MAP_ACTION_MS;
  if(previous){
    const old=new Set(previous.log);
    let highlights=0,combatRows=0,hasMapAction=false;
    for(const event of game.log){
      if(old.has(event))continue;
      const kind=galleryActionKind(event);
      if(kind==='highlight')highlights++;
      if(kind==='map' || event.type==='end')hasMapAction=true;
      if(event.type==='attack' || event.type==='cityBattery')combatRows++;
    }
    // Wild raids use private log copy, but their public battle reports still play.
    const lastReport=previous.spectatorReports?.at(-1)?.id || 0;
    const newReports=(game.spectatorReports?.at(-1)?.id || 0)-lastReport;
    highlights+=Math.max(0,newReports-combatRows);
    // Private decisions such as setting research can share a batch until
    // there is a visible result. Never replace a hold already in progress.
    delay=highlights ? highlights*SPECTATOR_HIGHLIGHT_MS : hasMapAction ? MAP_ACTION_MS : 0;
  }
  if(delay)settings.botReadyAt=Math.max(settings.botReadyAt || 0,now+delay);
}

function pacedRoom(members) {
  return members[0].spectators?.some(slot => slot.enabled)
    && members.some(member => member.controller === 'agent');
}

export function remainingTurnDelay(room, now = Date.now()) {
  const readyAt = room.members[0].turnReadyAt;
  return readyAt && pacedRoom(room.members) ? Math.max(0, readyAt - now) : 0;
}

export function markTurnHandoff(room, previous, now = Date.now()) {
  const game = room.game;
  const settings = room.members[0];
  if (game?.phase !== 'playing' || !pacedRoom(room.members)) {
    delete settings.turnReadyAt;
    return;
  }
  // Marking one ally ready within a simultaneous team phase is not a handoff.
  const currentSide = game.teamPhase?.team ?? game.turn;
  const previousSide = previous?.teamPhase?.team ?? previous?.turn;
  if (!previous || game.round !== previous.round || currentSide !== previousSide) {
    settings.turnReadyAt = now + HANDOFF_MS;
  }
}
