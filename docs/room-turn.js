import {WATCH_SPEEDS} from './spectator-actions.js';
import {teamLabel} from './teams.js';
import {siegeQuote} from './attack-mode.js';
// Online games send a seat-specific view. Saved sequential campaigns continue
// to use their single turn index.
export function roomSeatTurn(state,seat) {
  if(!state || state.phase!=='playing') return 'closed';
  const phase=state.teamPhase;
  if(!phase) return state.turn===seat?'active':'waiting';
  if(phase.activeSeats.includes(seat)) return 'active';
  if(phase.readySeats.includes(seat)) return 'ready';
  return 'waiting';
}

export function isComputerActing(state) {
  if(!state || state.phase!=='playing') return false;
  return state.teamPhase
    ? state.teamPhase.activeSeats.some(seat=>state.players[seat]?.bot)
    : Boolean(state.players[state.turn]?.bot);
}

export function captureRoomOrder(room,action) {
  const phase=room.game?.teamPhase;
  const orderKey=action.type==='resumeTurn' ? phase?.resumeKey : phase?.orderKey;
  const forecast=orderKey && action.type==='attack' ? room.game.intel?.forecasts?.[action.unit]?.[action.tile] : null;
  const quote=siegeQuote(forecast);
  const order=forecast?.defenderId!=null ? {...action,defenderId:forecast.defenderId,...(quote && {siegeQuote:quote})} : action;
  // Receipt support is advertised by the server so older hosts stay playable.
  const actionId=Array.isArray(room.orderReceipts)
    ? Array.from(crypto.getRandomValues(new Uint8Array(16)),byte=>byte.toString(16).padStart(2,'0')).join('')
    : null;
  return {op:'action',code:room.code,revision:room.revision,action:order,
    ...(actionId && {actionId}),...(orderKey && {orderKey})};
}

export function teamTurnLabels(state,seat) {
  const phase=state?.teamPhase;
  if(!phase || state.phase!=='playing') return null;
  const status=roomSeatTurn(state,seat);
  if(status==='active') return {owner:'Your team is playing',button:'Mark ready'};
  if(status==='ready') return {owner:'Ready for next team',button:phase.resumeKey?'Resume turn':'Waiting for allies…'};
  return {owner:teamLabel(phase.team),button:'Waiting…'};
}

export function teamMemberStatus(state,seat) {
  if(!state?.teamPhase || state.phase!=='playing') return '';
  if(state.players[seat]?.eliminated) return 'Eliminated';
  return {active:'Taking orders',ready:'Ready',waiting:'Waiting for team turn'}[roomSeatTurn(state,seat)];
}

export function mayResumeOrder(room,request) {
  if(!request || room?.code!==request.code || room.phase!=='playing')return false;
  if(request.action?.type==='resumeTurn') {
    return Boolean(request.orderKey) && roomSeatTurn(room.game,room.you)==='ready' && room.game.teamPhase.resumeKey===request.orderKey;
  }
  if(roomSeatTurn(room.game,room.you)!=='active')return false;
  if(request.orderKey) return room.game?.teamPhase?.orderKey===request.orderKey;
  // Sequential rooms use an exact revision for their exclusive order window.
  return !!request.actionId && Array.isArray(room.orderReceipts) && room.revision===request.revision;
}

export function recoveryMessage(room,request) {
  if(request.actionId && room.orderReceipts?.includes(request.actionId)) {
    return 'Your previous order was confirmed.';
  }
  if(mayResumeOrder(room,request)) return null;
  return 'The room has moved on. Review the map before giving another order.';
}


export function availableWatchSpeeds(room) {
  // Older room services support the original three choices.
  const advertised=room?.watchSpeeds || [1,2,4];
  return WATCH_SPEEDS.filter(speed=>advertised.includes(speed));
}

export function canAdjustWatchSpeed(room) {
  return room?.phase==='playing' && room.role==='spectator' && WATCH_SPEEDS.includes(room.watchSpeed);
}

// Respect the server's remaining hold, while still noticing a speed change from
// the other spectator. A quiet external agent should not trigger rapid polling.
export function spectatorPollDelay(speed,remainingHoldMs,unchangedPolls) {
  if(!WATCH_SPEEDS.includes(speed))return 380;
  if(remainingHoldMs>0)return Math.max(24,Math.min(750,Math.ceil(remainingHoldMs+4)));
  const activeDelay=Math.max(48,Math.ceil(380/speed));
  return Math.min(750,activeDelay*2**Math.min(unchangedPolls,4));
}
