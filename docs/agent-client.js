import {chooseBotActionFromView} from './rules.js';
import {captureRoomOrder, roomSeatTurn} from './room-turn.js';

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
// A spectator can speed up a long sequence of project or battle highlights mid-turn.
const MAX_PACE_WAIT_MS = 1200;

export class RoomRequestError extends Error {
  constructor(status, payload, retryAfterMs) {
    super(payload.error || 'Room service returned HTTP ' + status + '.');
    this.status = status;
    this.retryAfterMs = Number(payload.retryAfterMs) || retryAfterMs;
  }
}

// Provide a stable private ticket before joining. Retried joins recover the same seat.
export async function playRoomAgent({
  server, code, name, ticket, chooseAction = view => chooseBotActionFromView(view),
  onEvent = () => {}, fetchImpl = fetch, wait = pause, signal
}) {
  const endpoint = new URL('/api/room', server);
  const joinCode = code.trim().toUpperCase();
  if (!/^[A-HJ-NP-Z2-9]{6}$/.test(joinCode)) throw new Error('Enter the six-character room code.');
  if (!/^[a-f0-9]{48}$/.test(ticket)) throw new Error('A private 24-byte hexadecimal seat ticket is required.');
  if (typeof chooseAction !== 'function') throw new Error('The strategy must be ready before joining a room.');
  let auth;

  async function request(body, revision) {
    const url = new URL(endpoint);
    const headers = {};
    if (auth) headers.Authorization = 'Bearer ' + auth;
    if (body) headers['Content-Type'] = 'application/json';
    else {
      url.searchParams.set('code', joinCode);
      if (revision !== undefined) url.searchParams.set('revision', revision);
    }
    const options = {
      method:body ? 'POST' : 'GET', headers, redirect:'error',
      ...(body && {body:JSON.stringify(body)})
    };
    for (let retry = 0; ; retry++) {
      signal?.throwIfAborted();
      try {
        const timeout = AbortSignal.timeout(30000);
        const requestSignal = signal ? AbortSignal.any([signal, timeout]) : timeout;
        const response = await fetchImpl(url, {...options, signal:requestSignal});
        if (response.status === 204) return null;
        if (!response.ok) {
          const payload = await response.json().catch(() => ({}));
          throw new RoomRequestError(response.status, payload, 1000 * Number(response.headers.get('Retry-After')));
        }
        return await response.json();
      } catch (error) {
        signal?.throwIfAborted();
        // Keep the exact join ticket or action receipt after an uncertain delivery.
        if (retry >= 4 || (error instanceof RoomRequestError && error.status < 500)) throw error;
        onEvent({type:'retry', message:error.message});
        await wait(Math.min(500 * 2 ** retry, 4000));
      }
    }
  }

  const joined = await request({op:'join', code:joinCode, name, ticket, controller:'agent'});
  let room = joined.room;
  auth = joined.token;
  if (!Number.isInteger(room.you) || room.players[room.you]?.controller !== 'agent') {
    throw new Error('This room did not assign an external-agent seat. Check the room setup and server.');
  }
  onEvent({type:'joined', code:joinCode, seat:room.you});

  let rejected = null;
  let attempts = 0;
  let turn = '';
  while (room.phase !== 'finished') {
    signal?.throwIfAborted();
    if (room.phase === 'lobby' && room.readyCheck && !room.players[room.you].ready) {
      try {
        const confirmation = await request({op:'ready', code:joinCode, revision:room.revision, ready:true});
        room = confirmation.room;
      } catch (error) {
        if (!(error instanceof RoomRequestError) || error.status !== 409) throw error;
        // Other seats can join or confirm concurrently, including after our retry reached the server.
        room = (await request()).room;
      }
      if (room.players[room.you].ready) onEvent({type:'ready', seat:room.you});
      continue;
    }
    if (room.phase === 'lobby' || roomSeatTurn(room.game, room.you) !== 'active') {
      turn = '';
      await wait(600);
      const update = await request(null, room.revision);
      if (update) room = update.room;
      continue;
    }
    if (room.turnDelayMs > 0) {
      await wait(Math.min(room.turnDelayMs, MAX_PACE_WAIT_MS));
      room = (await request()).room;
      continue;
    }
    const key = room.game.round + '/' + room.you;
    if (key !== turn) {
      turn = key;
      attempts = 0;
      rejected = null;
      onEvent({type:'turn', seat:room.you, round:room.game.round});
    }
    // A policy sees its projected game and any rejected order, never the spectator board.
    const action = ++attempts > 192 ? {type:'end'} :
      await chooseAction(room.game, {seat:room.you, name, rejected});
    if (!action || typeof action.type !== 'string') throw new Error('The strategy must return one game action.');
    signal?.throwIfAborted();
    const order = captureRoomOrder(room, action);
    try {
      room = (await request(order)).room;
      rejected = null;
      onEvent({type:'order', seat:room.you, action:action.type});
    } catch (error) {
      if (!(error instanceof RoomRequestError)) throw error;
      if (error.status === 429) {
        // An ally may have just taken the next visible action. Keep our order budget.
        attempts--;
        await wait(Math.min(error.retryAfterMs || 1000, MAX_PACE_WAIT_MS));
      } else if (error.status === 422) {
        // Fog can invalidate an order. Let custom policies revise it; pass after a repeat.
        if (rejected && JSON.stringify(rejected.action) === JSON.stringify(action)) attempts = 192;
        rejected = {action, reason:error.message};
        onEvent({type:'rejected', message:error.message});
        if (action.type === 'end') throw error;
      } else if (error.status !== 409 && error.status !== 403) {
        throw error;
      }
      room = (await request()).room;
    }
  }
  onEvent({type:'finished', winners:room.game?.winners || []});
  return room;
}
