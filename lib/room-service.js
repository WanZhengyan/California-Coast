import {reviewedBatteryTarget} from '../docs/city-defenses.js';
import {siegeQuote} from '../docs/attack-mode.js';
import {CIVILIZATIONS,MAX_PLAYERS,validCivilizationPick} from '../docs/civilizations.js';
import {validVictoryMode} from '../docs/victory-rules.js';
import {DEFAULT_MAP_SIZE,validNewMapSize} from '../docs/maps.js';
import { applyAction, getBatteryTargets, campaignView, chooseBotAction, createGame, migrateGame, validMapId } from "../docs/rules.js";
import {activeTeamSeats,seatMayOrder,teamOrderKey} from '../docs/team-turns.js';
import { validDifficulty } from "../docs/ai-levels.js";
import {markTurnHandoff,remainingTurnDelay} from './room-pacing.js';

import {galleryGame} from './room-gallery.js';

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;
const TOKEN_PATTERN = /^Bearer ([0-9a-f]{48})$/;

class RoomError extends Error {
  constructor(message, status = 400) {
    super(message);
    this.status = status;
  }
}

function json(value, status = 200) {
  return Response.json(value, {
    status,
    headers: { "Cache-Control": "private, no-store", Vary: "Authorization" },
  });
}

function asCode(raw) {
  const code = typeof raw === "string" ? raw.trim().toUpperCase() : "";
  if (!CODE_PATTERN.test(code)) throw new RoomError("Enter the six-character room code.");
  return code;
}

function asName(raw) {
  const name = typeof raw === "string" ? raw.trim() : "";
  if (!name || [...name].length > 24 || /[\u0000-\u001f\u007f]/.test(name)) {
    throw new RoomError("Choose a player name between 1 and 24 characters.");
  }
  return name;
}

function hex(bytes) {
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

async function tokenHash(token) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode(token));
  return hex(new Uint8Array(digest));
}

async function makeMember(name, requestedToken) {
  if (requestedToken !== undefined && (typeof requestedToken !== "string" || !/^[0-9a-f]{48}$/.test(requestedToken))) {
    throw new RoomError("Your seat could not be verified. Rejoin the room.");
  }
  const token = requestedToken || hex(crypto.getRandomValues(new Uint8Array(24)));
  return { token, member: { name, hash: await tokenHash(token) } };
}

// Derive an opaque room-code candidate from a private ticket so a retry after a
// lost creation response can recover the same room without another database index.
async function makeCode(token, attempt) {
  const digest = await crypto.subtle.digest("SHA-256", new TextEncoder().encode("room:" + attempt + ":" + token));
  return Array.from(new Uint8Array(digest).slice(0, 6), byte => ALPHABET[byte % ALPHABET.length]).join("");
}

async function loadRoom(db, code, knownRevision = -1) {
  const row = await db.prepare(
    "SELECT revision, members, CASE WHEN revision = ? THEN NULL ELSE game END AS game FROM game_rooms WHERE code = ?"
  ).bind(knownRevision, code).first();
  if (!row) throw new RoomError("No room matches that code.", 404);
  const game = row.game ? migrateGame(JSON.parse(row.game)) : null;
  return { code, revision: row.revision, members: JSON.parse(row.members), game };
}

function gallery(room) {
  return room.members[0].spectators || [{enabled:false},{enabled:false}];
}

function checkedSeats(raw) {
  if (!Array.isArray(raw) || raw.length!==2 || !Array.from(raw).every(v=>typeof v==='boolean')) {
    throw new RoomError("Choose two spectator seat settings.");
  }
  return raw;
}

function controllerType(value="human") {
  if (value!=="human" && value!=="agent") throw new RoomError("Choose a valid controller.");
  return value;
}

function identify(room,hash) {
  const seat=room.members.findIndex(member=>member.hash===hash);
  if(seat!==-1)return {seat};
  const spectator=gallery(room).findIndex(slot=>slot.enabled && slot.hash===hash);
  return spectator===-1 ? null : {spectator};
}

function hostAccess(room,identity) {
  const gallerySeat=room.members[0].spectatorHost;
  return gallerySeat===undefined ? identity.seat===0 : identity.spectator===gallerySeat;
}

async function whoAmI(request,room) {
  const token=(request.headers.get("Authorization") || "").match(TOKEN_PATTERN)?.[1];
  const identity=token && identify(room,await tokenHash(token));
  if (!identity) throw new RoomError("Join the room to continue.",401);
  return identity;
}

const COUNTDOWN_MS=8000;
function allSeatsReady(room) {
  return room.members.length>=2 && room.members.every(member=>member.bot || (member.hash && member.ready===true));
}
function updateCountdown(room) {
  const settings=room.members[0];
  if(!settings.readyCheck || room.game)return;
  if(allSeatsReady(room))settings.startAt ??= Date.now()+COUNTDOWN_MS;
  else delete settings.startAt;
}
function notifyCountdown(room,previous,schedule) {
  const deadline=room.members[0].startAt;
  if(schedule && deadline!=null && deadline!==previous){
    try { schedule(room.code,deadline); } catch { /* Polling also honors the saved deadline. */ }
  }
}
function countdownDue(room) {
  return room.members[0].readyCheck && room.members[0].startAt!=null && room.members[0].startAt<=Date.now();
}

function view(room,identity) {
  const you=identity.seat ?? null;
  const spectator=identity.spectator ?? null;
  const isHost=hostAccess(room,identity);
  const phase = room.game ? (room.game.phase === "finished" ? "finished" : "playing") : "lobby";
  const configured = room.members[0].configured === true;
  return {
    code: room.code,
    revision: room.revision,
    turnDelayMs:remainingTurnDelay(room),
    mapId: room.game?.mapId || room.members[0].mapId || "la",
    mapSize: room.game?.mapSize || room.members[0].mapSize || "standard",
    victoryMode:room.game ? room.game.victoryMode ?? null : room.members[0].victoryMode ?? null,
    host:room.members[0].spectatorHost===undefined ? 0 : null,
    isHost, role:spectator===null ? "player" : "spectator", you, spectatorSeat:spectator,
    spectators:gallery(room).map((slot,id)=>({id,enabled:slot.enabled,occupied:!!slot.hash,name:slot.name || "",
      host:room.members[0].spectatorHost===id})),
    ...(you!==null && {orderReceipts:room.members[you].orderReceipts || []}),
    configured,
    readyCheck:room.members[0].readyCheck===true,
    startInMs:phase==="lobby" && room.members[0].startAt!=null ? Math.max(0,room.members[0].startAt-Date.now()) : null,
    canStart: !room.members[0].readyCheck && phase === "lobby" && room.members.length >= 2 && room.members.every(member => member.hash || member.bot),
    players: room.members.map((member, id) => ({
      id, ready:!!member.bot || member.ready===true, name:(member.bot && room.game?.players[id]?.name) || member.name || "",
      civilization:room.game ? CIVILIZATIONS[room.game.players[id]?.faction]?.id || "random" : member.civilization || "random",
      controller:member.bot ? "bot" : member.controller || "human", bot:member.bot === true, team:configured ? member.team : id, open:!member.hash && !member.bot,
      ...(member.bot ? {difficulty:member.difficulty} : {})
    })),
    phase,
    game: spectator===null ? campaignView(room.game,you) : galleryGame(room.game, room.game && activeTeamSeats(room.game)),
  };
}

async function save(db, room) {
  const result = await db.prepare(
    "UPDATE game_rooms SET revision = revision + 1, members = ?, game = ? WHERE code = ? AND revision = ?"
  ).bind(JSON.stringify(room.members), room.game === null ? null : JSON.stringify(room.game), room.code, room.revision).run();
  if (result.meta.changes === 0) return false;
  room.revision += 1;
  return true;
}

function civilizationPick(value = "random") {
  if (!validCivilizationPick(value)) throw new RoomError("Choose a valid civilization.");
  return value;
}

function availableCivilization(members, seat, pick) {
  if (pick !== "random" && members.some((member,index) => index !== seat && member.civilization === pick)) {
    throw new RoomError("That civilization has already been chosen.",409);
  }
}

function configuredMembers(host, seats, watching) {
  if (seats === undefined) return [host];
  if (!Array.isArray(seats) || seats.length < 2 || seats.length > MAX_PLAYERS || (!watching && seats[0]?.kind !== "human")) {
    throw new RoomError("Choose two to eight seats with a human host.");
  }
  const members = seats.map((seat, index) => {
    if (!seat || !["human","bot","agent"].includes(seat.kind) || !Number.isInteger(seat.team) || seat.team < 0 || seat.team >= MAX_PLAYERS) {
      throw new RoomError("Choose a seat type and team for every player.");
    }
    const pick = civilizationPick(seat.civilization);
    if (index === 0 && !watching) {
      if (pick !== "random" && host.civilization !== "random" && pick !== host.civilization) {
        throw new RoomError("Choose one civilization for the host.");
      }
      return {...host, team:seat.team, civilization:pick === "random" ? host.civilization : pick};
    }
    if (seat.kind !== "bot") {
      if (pick !== "random") throw new RoomError("Human players choose their own civilization.");
      return {team:seat.team,...(seat.kind==="agent" && {controller:"agent"})};
    }
    const difficulty = seat.difficulty === undefined ? "normal" : seat.difficulty;
    if (!validDifficulty(difficulty)) throw new RoomError("Choose a valid computer difficulty.");
    return {bot:true, name:"Computer " + (index+1), difficulty, team:seat.team, civilization:pick};
  });
  if (new Set(members.map(member => member.team)).size < 2) throw new RoomError("Choose at least two opposing teams.");
  members.forEach((member,index) => availableCivilization(members,index,member.civilization || "random"));
  if(watching) members[0]={...host,...members[0]};
  if(seats.some(seat=>seat.kind==="agent"))members[0].agentSeatsReserved=true;
  members[0].configured = true;
  return members;
}

async function create(db, {name,ticket,mapId="la",mapSize=DEFAULT_MAP_SIZE,seats,victoryMode="standard",
  civilization,spectatorSeats=[false,false],hostRole="player",controller},onCountdown) {
  if (!validVictoryMode(victoryMode)) throw new RoomError("Choose a valid victory mode.");
  if (!validMapId(mapId)) throw new RoomError("Choose a valid campaign map.");
  if (!validNewMapSize(mapSize)) throw new RoomError("Choose a valid map size.");
  const { token, member } = await makeMember(asName(name), ticket);
  // Persist the lobby choice with its host. Existing member arrays and databases remain readable.
  if(!["player","spectator"].includes(hostRole))throw new RoomError("Choose a valid host role.");
  const watching=hostRole==="spectator";
  const settings=checkedSeats(spectatorSeats), spectator=settings.indexOf(true);
  if(watching && spectator<0)throw new RoomError("Open a spectator seat for the host.");
  const creator={...member};
  member.spectators=settings.map((enabled,id)=>({enabled,...(watching && id===spectator ? creator : {})}));
  if(watching){
    delete member.hash;delete member.name;
    member.spectatorHost=spectator;
    seats ??= [{kind:"human",team:0},{kind:"human",team:1}];
  }else if(controllerType(controller)==="agent"){
    member.controller="agent";
  }
  member.readyCheck = true;
  member.influencePlanning = 1;
  member.fieldCommandRevision = 1;
  member.campaignVariety = 1;
  member.researchPace = 2;
  member.waterwayVersion = 1;
  member.victoryMode = victoryMode;
  member.civilization = watching ? "random" : civilizationPick(civilization);
  member.mapId = mapId;
  member.mapSize = mapSize;
  const members = configuredMembers(member, seats, watching);
  for (let i = 0; i < 5; i += 1) {
    const code = await makeCode(token, i);
    const room = { code, revision: 1, members, game: null };
    updateCountdown(room);
    const result = await db.prepare("INSERT INTO game_rooms(code,revision,members,game) VALUES(?,1,?,NULL) ON CONFLICT(code) DO NOTHING")
      .bind(code, JSON.stringify(room.members)).run();
    if(result.meta.changes){
      notifyCountdown(room,null,onCountdown);
      return json({token,room:view(room,watching ? {spectator} : {seat:0})},201);
    }
    const existing = await loadRoom(db, code);
    const identity=identify(existing,creator.hash);
    if(identity && hostAccess(existing,identity))return json({token,room:view(await launchIfDue(db,existing),identity)});
  }
  throw new RoomError("The room could not be created. Please try again.", 503);
}

async function join(db,code,{op,name,ticket,civilization,controller}) {
  const {token,member}=await makeMember(asName(name),ticket);
  const watching=op==="watch";
  const kind=controllerType(controller);
  for(let i=0;i<MAX_PLAYERS+2;i++){
    const room=await launchIfDue(db,await loadRoom(db,code));
    const existing=identify(room,member.hash);
    if(existing){
      if((existing.spectator!==undefined)!==watching)throw new RoomError("This ticket belongs to a different role.",403);
      return json({token,room:view(room,existing)});
    }
    let identity;
    if(watching){
      const slots=gallery(room);
      if(!slots.some(slot=>slot.enabled))throw new RoomError("All spectator seats are closed.",409);
      const id=slots.findIndex(slot=>slot.enabled && !slot.hash);
      if(id===-1)throw new RoomError("All open spectator seats are occupied.",409);
      slots[id]={enabled:true,...member};
      identity={spectator:id};
    }else{
      if(room.game)throw new RoomError("This campaign has already started.",409);
      let seat=room.members.length;
      if(room.members[0].configured){
        const free=m=>!m.hash && !m.bot;
        seat=room.members.findIndex(m=>free(m) && (m.controller || "human")===kind);
        if(seat<0 && kind==="agent" && !room.members[0].agentSeatsReserved){
          seat=room.members.findIndex(m=>free(m) && !m.controller);
        }
        if(seat<0)throw new RoomError(kind==="agent" ? "No agent seats are open." : "No human seats are open.",409);
      }else if(seat>=MAX_PLAYERS){
        throw new RoomError("All eight seats are taken.",409);
      }
      member.civilization=civilizationPick(civilization);
      availableCivilization(room.members,seat,member.civilization);
      room.members[seat]={...room.members[seat],...member,...(kind==="agent" && {controller:kind})};
      identity={seat};
      updateCountdown(room);
    }
    if(await save(db,room))return json({token,room:view(room,identity)});
  }
  throw new RoomError("The lobby changed while you were joining. Please try again.",409);
}

// One server request does bounded work. If a large army or several adjacent
// computer seats need more orders, the next authenticated poll continues from
// the saved revision. The counter also survives reconnects and worker restarts.
const BOT_BATCH = 8;
const BOT_WORK_MS = 12;
const MAX_BOT_ORDERS = 192;
function nextBotSeat(room) {
  return activeTeamSeats(room.game).find(seat=>room.members[seat]?.bot && room.game.players[seat]?.bot);
}
function progressBots(room) {
  const host = room.members[0];
  const deadline = performance.now() + BOT_WORK_MS;
  for (let i=0; i<BOT_BATCH; i++) {
    const game=room.game, seat=nextBotSeat(room);
    if (seat===undefined) break;
    if (remainingTurnDelay(room)) {
      // Wake this bot on the next poll after the handoff, even at campaign start.
      host.botTurn ??= {round:game.round,seat,orders:0};
      break;
    }
    const member=room.members[seat];
    const cursor = host.botTurn;
    const orders = cursor?.round === game.round && cursor.seat === seat ? cursor.orders : 0;
    let next;
    if (orders < MAX_BOT_ORDERS) {
      try {
        const action = chooseBotAction(game,member.difficulty,seat);
        next = applyAction(game,seat,action);
      } catch {
        // A plan made through fog can be rejected by the authoritative board.
        // Pass this seat once rather than repeatedly attempting the same order.
      }
    }
    room.game = next || applyAction(game,seat,{type:"end"});
    markTurnHandoff(room,game);
    host.botTurn = {round:game.round,seat,orders:orders+1};
    if (performance.now() >= deadline) break;
  }
  if (nextBotSeat(room)===undefined) delete host.botTurn;
}

function beginCampaign(room) {
  const host = room.members[0];
  const players = room.members.map(member => ({...(member.bot ? {bot:true,difficulty:member.difficulty || 'normal'} : {name:member.name}),
    civilization:member.civilization || "random"}));
  const options = {mapSize:host.mapSize || "standard",
    influencePlanning:host.influencePlanning===1,
    fieldCommandRevision:host.fieldCommandRevision ?? 0, campaignVariety:host.campaignVariety===1, researchPace:host.researchPace ?? 0, waterways:host.waterwayVersion===1,
    ...(host.victoryMode ? {victoryMode:host.victoryMode} : {legacyVictory:true,civilizationTraits:false})};
  if (host.configured) {
    options.teams = room.members.map(member => member.team);
    options.drawInitiative = true;
    options.simultaneousTeams = true;
  }
  room.game = createGame(players, host.mapId || "la", options);
  markTurnHandoff(room,null);
  if(gallery(room).some(slot=>slot.enabled))room.game.spectatorReports=[];
  delete room.members[0].startAt;
}

// The deadline is stored in D1. Every room access can finalize an elapsed lobby,
// including a conditional poll from a guest or spectator after the host closed its tab.
async function launchIfDue(db,room) {
  while(countdownDue(room)){
    beginCampaign(room);
    if(nextBotSeat(room)!==undefined)progressBots(room);
    if(await save(db,room))break;
    room=await loadRoom(db,room.code);
  }
  return room;
}

export async function wakeRoomCountdown(db,code,deadline) {
  const room=await loadRoom(db,code);
  if(room.members[0].startAt===deadline && countdownDue(room))await launchIfDue(db,room);
}

async function changeRoom(request,db,room,body,onCountdown,retries=body.op==="ready" ? MAX_PLAYERS+2 : room.members.length-1) {
  let identity=await whoAmI(request,room);
  if(countdownDue(room)){
    room=await launchIfDue(db,room);
    identity=await whoAmI(request,room);
  }
  const seat=identity.seat, host=hostAccess(room,identity);
  const previousDeadline=room.members[0].startAt;
  if(body.op==="ready"){
    if(seat===undefined)throw new RoomError("Only a player can change their ready status.",403);
    if(!room.members[0].readyCheck)throw new RoomError("This lobby uses the host start button.",409);
    if(typeof body.ready!=="boolean" || !Number.isInteger(body.revision) || body.revision<1 || body.revision>room.revision){
      throw new RoomError("Choose a valid ready status.");
    }
    const member=room.members[seat];
    if(body.seat!==undefined && body.seat!==seat)throw new RoomError("Only a player can change their own ready status.",403);
    if(!!member.ready===body.ready)return json({room:view(room,identity)});
    if(room.game)throw new RoomError("This campaign has already started.",409);
    if(body.revision<(member.readyRevision || 0))throw new RoomError("The room has changed. Check the latest map before trying again.",409);
    member.ready=body.ready;
    member.readyRevision=room.revision+1;
    updateCountdown(room);
    if(await save(db,room)){
      notifyCountdown(room,previousDeadline,onCountdown);
      return json({room:view(room,identity)});
    }
    if(retries>0)return changeRoom(request,db,await loadRoom(db,room.code),body,onCountdown,retries-1);
    throw new RoomError("The room has changed. Check the latest map before trying again.",409);
  }
  if(body.op==="spectators" || body.op==="leaveWatch"){
    const slots=gallery(room);
    if(body.op==="spectators"){
      if(!host)throw new RoomError("Only the host can change spectator seats.",403);
      const enabled=checkedSeats(body.spectatorSeats);
      if(enabled[room.members[0].spectatorHost]===false)throw new RoomError("The host must keep their spectator seat open.",409);
      const expected=body.expectedSpectatorSeats===undefined ? null : checkedSeats(body.expectedSpectatorSeats);
      // A live match can move between the host seeing a toggle and clicking it.
      // Rebase only when the same gallery configuration is still on screen.
      if(body.revision!==room.revision && !(Number.isInteger(body.revision) && body.revision>0 &&
        body.revision<room.revision && expected?.every((v,i)=>v===slots[i].enabled))){
        throw new RoomError("The room has changed. Check the latest map before trying again.",409);
      }
      if(enabled.every((v,i)=>v===slots[i].enabled))return json({room:view(room,identity)});
      room.members[0].spectators=enabled.map((on,id)=>on ? {...slots[id],enabled:true} : {enabled:false});
      if(room.game && enabled.includes(true))room.game.spectatorReports ??=[];
    }else{
      if(identity.spectator===undefined || host)throw new RoomError("Only a visiting spectator can leave this seat.",403);
      slots[identity.spectator]={enabled:true};
    }
    if(!await save(db,room)){
      if(retries>0 && (body.op==="leaveWatch" || body.expectedSpectatorSeats)) {
        return changeRoom(request,db,await loadRoom(db,room.code),body,onCountdown,retries-1);
      }
      throw new RoomError("The room has changed. Check the latest map before trying again.",409);
    }
    return json(body.op==="leaveWatch" ? {left:true} : {room:view(room,identity)});
  }
  if(seat===undefined && !(host && (body.op==="start" || body.op==="civilization"))) {
    throw new RoomError("Spectators cannot give player orders.",403);
  }
  const receipt = body.op === "action" ? body.actionId : undefined;
  if (receipt !== undefined) {
    if (typeof receipt !== "string" || !/^[a-f0-9]{32}$/.test(receipt)) {
      throw new RoomError("Choose a valid order.", 400);
    }
    if (room.members[seat].orderReceipts?.includes(receipt)) {
      throw new RoomError("The room has already received this order.", 409);
    }
  }
  const keyed = body.op==="action" && body.orderKey!==undefined && body.orderKey!==null;
  const sameOrderWindow = keyed && room.game?.teamPhase && typeof body.orderKey==="string" &&
    body.orderKey===teamOrderKey(room.game,seat) && Number.isInteger(body.revision) &&
    body.revision>0 && body.revision<=room.revision;
  if ((keyed && !sameOrderWindow) || (!keyed && body.revision!==room.revision)) {
    throw new RoomError("The room has changed. Check the latest map before trying again.",409);
  }
  if (body.op === "civilization") {
    if (room.game) throw new RoomError("Civilizations are locked after the campaign starts.",409);
    const target = body.seat === undefined ? seat : body.seat;
    if (!Number.isInteger(target) || !room.members[target]) throw new RoomError("Choose a valid seat.");
    if (target !== seat && !(host && room.members[target].bot)) {
      throw new RoomError("Only the seat owner can choose this civilization.",403);
    }
    if (body.civilization === undefined) throw new RoomError("Choose a valid civilization.");
    const pick = civilizationPick(body.civilization);
    availableCivilization(room.members,target,pick);
    if ((room.members[target].civilization || "random") === pick) return json({room:view(room,identity)});
    room.members[target].civilization = pick;
    if(room.members[0].readyCheck){
      delete room.members[0].startAt;
      room.members[target].ready=false;
      room.members[target].readyRevision=room.revision+1;
      updateCountdown(room);
    }
  } else if (body.op === "start") {
    if (!hostAccess(room,identity)) throw new RoomError("Only the host can start the campaign.", 403);
    if (room.game) throw new RoomError("This campaign has already started.", 409);
    if (room.members.length < 2) throw new RoomError("At least two players are needed to start.", 409);
    if (room.members.some(member => !member.hash && !member.bot)) throw new RoomError("Wait for every human seat to join.", 409);
    if(room.members[0].readyCheck)throw new RoomError("The campaign starts automatically after everyone is ready.",409);
    beginCampaign(room);
  } else {
    if (!room.game) throw new RoomError("The campaign has not started.", 409);
    if (room.game.phase === "finished") throw new RoomError("The campaign has ended.", 409);
    if (!seatMayOrder(room.game,seat)) throw new RoomError("Wait for your turn.", 403);
    const retryAfterMs=remainingTurnDelay(room);
    if (retryAfterMs) {
      const response=json({error:"The next turn is about to begin.",retryAfterMs},429);
      response.headers.set('Retry-After',String(Math.ceil(retryAfterMs/1000)));
      return response;
    }
    const action = body.action;
    if (!action || typeof action !== "object" || Array.isArray(action) || typeof action.type !== "string") {
      throw new RoomError("Choose a valid order.");
    }
    const intel=campaignView(room.game,seat).intel;
    const sight=intel.visible;
    if ((action.tile && !sight.includes(action.tile)) || (action.site && !sight.includes(action.site))) {
      throw new RoomError("Choose a tile within your current sight.",422);
    }
    if (keyed && action.type==='cityBattery' && body.revision!==room.revision &&
      !reviewedBatteryTarget(getBatteryTargets(room.game,seat,action.city),action,room.game.round)) {
      throw new RoomError('City battery orders changed. Review the target again.',409);
    }
    if (keyed && action.type==='attack' && (body.revision!==room.revision || action.defenderId!==undefined)) {
      const forecast=intel.forecasts?.[action.unit]?.[action.tile];
      const quote=siegeQuote(forecast);
      const needsQuote=action.siegeQuote!==undefined || (body.revision!==room.revision && quote!==undefined);
      if (!forecast || action.defenderId!==forecast.defenderId || (needsQuote && action.siegeQuote!==quote)) throw new RoomError("The combat forecast changed. Review the target again.",409);
    }
    try {
      // Old rooms share the current visibility rules without altering their stored opening.
      const previous=room.game;
      room.game = applyAction({...previous,enforceSight:true}, seat, action);
      delete room.game.enforceSight;
      markTurnHandoff(room,previous);
    } catch (error) {
      throw new RoomError(error instanceof Error ? error.message : "That order is unavailable.", 422);
    }
  }
  if (receipt) {
    // Commit the receipt with the action. Each seat can recover recent orders
    // after an interrupted response, including orders from its other tabs.
    const previous = room.members[seat].orderReceipts || [];
    room.members[seat].orderReceipts = [...previous.slice(-7), receipt];
  }
  if (room.game && nextBotSeat(room)!==undefined) progressBots(room);
  if (!await save(db, room)) {
    // Another seat may commit between read and write. Recheck ownership,
    // phase, personal order key, visibility, current board legality and costs.
    if (sameOrderWindow && retries>0) return changeRoom(request,db,await loadRoom(db,room.code),body,onCountdown,retries-1);
    throw new RoomError("The room has changed. Check the latest map before trying again.",409);
  }
  notifyCountdown(room,previousDeadline,onCountdown);
  return json({ room: view(room,identity) });
}

export async function handleRoom(request, db, onCountdown) {
  try {
    if (request.method === "GET") {
      const params = new URL(request.url).searchParams;
      const code = asCode(params.get("code"));
      const known = Number(params.get("revision")) || -1;
      let room = await loadRoom(db, code, known);
      let identity = await whoAmI(request, room);
      if(countdownDue(room)){
        room=await launchIfDue(db,room);
        identity=await whoAmI(request,room);
      }
      if (room.members[0].botTurn && !remainingTurnDelay(room)) {
        if (!room.game) room = await loadRoom(db,code);
        if (room.members[0].botTurn && room.game && !remainingTurnDelay(room)) {
          progressBots(room);
          if (!await save(db,room)) room = await loadRoom(db,code);
        }
        identity=await whoAmI(request,room);
      }
      if (known === room.revision) {
        return new Response(null, { status: 204, headers: { "Cache-Control": "private, no-store", Vary: "Authorization" } });
      }
      return json({ room: view(room,identity) });
    }
    if (request.method !== "POST") throw new RoomError("Unsupported request method.", 405);
    if (Number(request.headers.get("Content-Length")) > 4096) throw new RoomError("The request is too large.", 413);
    const raw = await request.text();
    if (raw.length > 4096) throw new RoomError("The request is too large.", 413);
    let body;
    try {
      body = JSON.parse(raw);
    } catch {
      throw new RoomError("The request could not be read.");
    }
    if (!body || !["create","join","watch","ready","start","action","civilization","spectators","leaveWatch"].includes(body.op)) throw new RoomError("Unknown room operation.");
    if (body.op === "create") return await create(db,body,onCountdown);
    const code = asCode(body.code);
    if (body.op === "join" || body.op === "watch")return await join(db,code,body);
    return await changeRoom(request, db, await loadRoom(db, code), body,onCountdown);
  } catch (error) {
    if (error instanceof RoomError) return json({ error: error.message }, error.status);
    console.error("Room request failed", error);
    return json({ error: "The room service is temporarily unavailable. Please try again." }, 503);
  }
}
