import {governorCaptureOrder} from './city-capture.js';
import {chooseBotActionFromView,planCityOrders} from './rules.js';
import {isCityManagementOrder,MAX_CITY_BATCH} from './city-order-batch.js';
import {captureRoomOrder, roomSeatTurn} from './room-turn.js';

const pause = ms => new Promise(resolve => setTimeout(resolve, ms));
// A spectator can speed up a long sequence of project or battle highlights mid-turn.
const MAX_PACE_WAIT_MS = 1200;

function governorOrder(view,{seat,cityOrderLimit}) {
  const first=chooseBotActionFromView(view);
  if(cityOrderLimit<2 || !first.city)return first;
  const orders=planCityOrders(view,seat,first,undefined,cityOrderLimit);
  return orders.length>1 ? {type:'cityOrders',orders} : first;
}

export class RoomRequestError extends Error {
  constructor(status, payload, retryAfterMs) {
    super(payload.error || 'Room service returned HTTP ' + status + '.');
    this.status = status;
    this.retryAfterMs = Number(payload.retryAfterMs) || retryAfterMs;
  }
}

// Provide a stable private ticket before joining. Retried joins recover the same seat.
export async function playRoomAgent({
  server, code, name, ticket, chooseAction = governorOrder,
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
  let retrySingle = null;
  let attempts = 0;
  let turn = '';
  let idlePolls = 0;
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
      await wait(Math.min(600,(room.agentPollMs || 600)*2**idlePolls));
      const update = await request(null, room.revision);
      idlePolls=update ? 0 : Math.min(3,idlePolls+1);
      if (update) room = update.room;
      continue;
    }
    idlePolls=0;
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
      retrySingle = null;
      onEvent({type:'turn', seat:room.you, round:room.game.round});
    }
    // A policy sees its projected game and any rejected order, never the spectator board.
    const cityOrderLimit=Number.isInteger(room.cityOrderLimit) ? Math.min(room.cityOrderLimit,MAX_CITY_BATCH) : 1;
    const fallback=retrySingle && retrySingle.revision===room.revision ? retrySingle.action : null;
    retrySingle=null;
    let action;
    if(++attempts>192)action=governorCaptureOrder(room.game,room.you) || {type:'end'};
    else action=fallback || await chooseAction(room.game, {seat:room.you, name, rejected,cityOrderLimit});
    if (!action || typeof action.type !== 'string') throw new Error('The strategy must return one game action.');
    if(action.type==='cityOrders'){
      const orders=action.orders;
      if(!Array.isArray(orders) || orders.length<2 || orders.length>MAX_CITY_BATCH ||
        orders.some(order=>!isCityManagementOrder(room.game,room.you,order)) ||
        new Set(orders.map(order=>order.city)).size!==orders.length){
        throw new Error('Group two to eight eligible orders from different cities you control.');
      }
      // Older hosts do not advertise groups. Make one decision, then let the
      // policy see the next authoritative view before committing anything else.
      if(orders.length>cityOrderLimit)action=orders[0];
    }
    signal?.throwIfAborted();
    const order = captureRoomOrder(room, action);
    try {
      room = (await request(order)).room;
      rejected = null;
      onEvent({type:'order', seat:room.you, action:action.type,
        ...(action.type==='cityOrders' && {cities:action.orders.length})});
    } catch (error) {
      if (!(error instanceof RoomRequestError)) throw error;
      if (error.status === 429) {
        // An ally may have just taken the next visible action. Keep our order budget.
        attempts--;
        await wait(Math.min(error.retryAfterMs || 1000, MAX_PACE_WAIT_MS));
      } else if (error.status === 422) {
        // Fog can invalidate an order. Let custom policies revise it; pass after a repeat.
        if (fallback || (rejected && JSON.stringify(rejected.action) === JSON.stringify(action))) attempts = 192;
        rejected = {action, reason:error.message};
        // A hidden reservation can invalidate a later city in an otherwise
        // sensible governor plan. Retry its first decision from the same view.
        if(chooseAction===governorOrder && action.type==='cityOrders'){
          retrySingle={revision:room.revision,action:action.orders[0]};
        }
        onEvent({type:'rejected', message:error.message});
        if (action.type === 'end') {
          if (!room.game.players?.[room.you]?.pendingCapture) throw error;
          attempts=192;
        }
      } else if (error.status !== 409 && error.status !== 403) {
        throw error;
      }
      room = (await request()).room;
    }
  }
  onEvent({type:'finished', winners:room.game?.winners || []});
  return room;
}
