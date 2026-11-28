// Persist the server's handoff deadline with the move that changes sides.
// Different machines can then obey the same clock without holding a request open.
const HANDOFF_MS = 1000;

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
