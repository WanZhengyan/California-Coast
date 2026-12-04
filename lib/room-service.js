import {governorCaptureOrder} from '../docs/city-capture.js';
import {advanceGovernorOrders,applyCityOrderBatch,groupCityWork} from '../docs/apply-city-order-batch.js';
import {MAX_CITY_BATCH} from '../docs/city-order-batch.js';
import {reviewedBatteryTarget} from '../docs/city-defenses.js';
import {siegeQuote} from '../docs/attack-mode.js';
import {CIVILIZATIONS,MAX_PLAYERS,validCivilizationPick} from '../docs/civilizations.js';
import {validVictoryMode} from '../docs/victory-rules.js';
import {validWaterLayout} from '../docs/water-layout.js';
import {DEFAULT_MAP_SIZE,validNewMapSize} from '../docs/maps.js';
import { applyAction, getBatteryTargets, campaignView, chooseBotAction, createGame, migrateGame, validMapId } from "../docs/rules.js";
import {activeTeamSeats,seatMayOrder,teamOrderKey,teamResumeKey} from '../docs/team-turns.js';
import { validDifficulty } from "../docs/ai-levels.js";
import {WATCH_SPEEDS,applyWatchSpeed,fastAgentPolling,hasBotAudienceSeats,hasSpectators,machineOnly,machineOrderDelay,markBotPlayback,markTurnHandoff,remainingBotDelay,remainingTurnDelay,renewBotAudience,watchSpeed} from './room-pacing.js';

import {galleryGame} from './room-gallery.js';

const ALPHABET = "ABCDEFGHJKLMNPQRSTUVWXYZ23456789";
const CODE_PATTERN = /^[A-HJ-NP-Z2-9]{6}$/;
const TOKEN_PATTERN = /^Bearer ([0-9a-f]{48})$/;
const COMPRESSED_GAME_PREFIX = "cc-gzip-v1:";
const COMPRESS_ISLAND_GAME_BYTES = 1_000_000;
const D1_ROW_LIMIT = 2_000_000;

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

async function storedGame(game, membersJSON) {
  if (!game) return null;
  const json = JSON.stringify(game);
  if (game.mapId !== "channel-islands") return json;
  // Include the lobby metadata and reserve space for the code, SQLite record
  // header, revision, and the spectator lease merged by the UPDATE.
  const budget = D1_ROW_LIMIT - new Blob([membersJSON]).size - 256;
  const content = new Blob([json]);
  if (content.size < Math.min(COMPRESS_ISLAND_GAME_BYTES, budget)) return json;
  const stream = content.stream().pipeThrough(new CompressionStream("gzip"));
  const compressed = new Uint8Array(await new Response(stream).arrayBuffer());
  if (COMPRESSED_GAME_PREFIX.length + 4 * Math.ceil(compressed.length / 3) > budget) {
    throw new RoomError("This campaign exceeds the room storage limit.", 413);
  }
  let binary = "";
  for (let i = 0; i < compressed.length; i += 8192) {
    binary += String.fromCharCode(...compressed.subarray(i, i + 8192));
  }
  return COMPRESSED_GAME_PREFIX + btoa(binary);
}

async function readStoredGame(value) {
  if (!value.startsWith(COMPRESSED_GAME_PREFIX)) return JSON.parse(value);
  const binary = atob(value.slice(COMPRESSED_GAME_PREFIX.length));
  const bytes = Uint8Array.from(binary, c => c.charCodeAt(0));
  const stream = new Blob([bytes]).stream().pipeThrough(new DecompressionStream("gzip"));
  return JSON.parse(await new Response(stream).text());
}

async function loadRoom(db, code, knownRevision = -1) {
  const row = await db.prepare(
    "SELECT revision, members, game IS NOT NULL AS started, CASE WHEN revision = ? THEN NULL ELSE game END AS game FROM game_rooms WHERE code = ?"
  ).bind(knownRevision, code).first();
  if (!row) throw new RoomError("No room matches that code.", 404);
  const game = row.game ? migrateGame(await readStoredGame(row.game)) : null;
  return { code, revision: row.revision, members: JSON.parse(row.members), game, started:!!row.started };
}

function gallery(room) {
  return room.members[0].spectators || [{enabled:false},{enabled:false}];
}

// Old clients keep their historical API. A modern lobby read/entry can upgrade a
// waiting room only when its original host is a uniquely authenticated human.
async function upgradeWaitingLobby(db,room) {
  while(!room.started && !room.game && !room.members[0].organizer && room.members[0].readyCheck===true){
    if(countdownDue(room))return launchIfDue(db,room);
    const settings=room.members[0],slots=gallery(room);
    const spectator=settings.spectatorHost;
    const host=spectator===undefined ? settings : Number.isInteger(spectator) && slots[spectator]?.enabled && slots[spectator];
    if(typeof host?.name!=="string" || !host.name || typeof host.hash!=="string" || !/^[0-9a-f]{64}$/.test(host.hash) || host.bot || (host.controller && host.controller!=="human"))break;
    if([...room.members,...slots].filter(member=>member.hash===host.hash).length!==1)break;
    settings.organizer={name:host.name,hash:host.hash};
    settings.visitors=[];
    settings.spectators=slots;
    delete settings.spectatorHost;
    settings.lobbyUpgradeRevision=room.revision+1;
    if(settings.startAt!=null)settings.startRevision ??= room.revision;
    if(await save(db,room))break;
    room=await loadRoom(db,room.code);
  }
  return room;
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
  const organizer=room.members[0].organizer;
  const isOrganizer=!!organizer && organizer.hash===hash;
  const seat=room.members.findIndex(member=>member.hash===hash);
  if(seat!==-1)return {seat,isOrganizer};
  const spectator=gallery(room).findIndex(slot=>slot.enabled && slot.hash===hash);
  if(spectator!==-1)return {spectator,isOrganizer};
  if(isOrganizer || room.members[0].visitors?.some(person=>person.hash===hash))return {visitor:hash,isOrganizer};
  return null;
}

function hostAccess(room,identity) {
  if(room.members[0].organizer)return identity.isOrganizer===true;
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
function computerOnly(room) {
  return room.members.length>=2 && room.members.every(member=>member.bot===true);
}
function hostSpectatorSlot(room) {
  const settings=room.members[0];
  return gallery(room).find((slot,id)=>slot.enabled && slot.hash &&
    (settings.organizer ? slot.hash===settings.organizer.hash : id===settings.spectatorHost));
}
function allSeatsReady(room) {
  if(computerOnly(room))return hostSpectatorSlot(room)?.hostReady===true;
  return room.members.length>=2 && room.members.every(member=>member.bot || (member.hash && member.ready===true));
}

// Before the spectator vote existed, every computer-only lobby was immediately
// scheduled. Disarm that saved deadline even if its alarm has already arrived.
function needsHostVoteRepair(room) {
  const settings=room.members[0];
  return !room.started && !room.game && computerOnly(room) &&
    (!settings.readyCheck || (settings.startAt!=null && !allSeatsReady(room)));
}
function updateCountdown(room,commitRevision=room.revision+1) {
  const settings=room.members[0];
  if(!settings.readyCheck || room.game)return;
  if(allSeatsReady(room)){
    if(settings.startAt==null){
      settings.startAt=Date.now()+COUNTDOWN_MS;
      settings.startRevision=commitRevision;
    }
  }else{
    delete settings.startAt;
    delete settings.startRevision;
  }
}
function notifyCountdown(room,previous,schedule) {
  const deadline=room.members[0].startAt;
  if(schedule && deadline!=null && deadline!==previous){
    try { schedule(room.code,deadline); } catch { /* Polling also honors the saved deadline. */ }
  }
}
function countdownDue(room) {
  return !room.started && !room.game && room.members[0].readyCheck && room.members[0].startAt!=null && room.members[0].startAt<=Date.now() && allSeatsReady(room);
}

function view(room,identity) {
  const you=identity.seat ?? null;
  const spectator=identity.spectator ?? null;
  const isHost=hostAccess(room,identity);
  const phase = room.game ? (room.game.phase === "finished" ? "finished" : "playing") : "lobby";
  const configured = room.members[0].configured === true;
  const hostSpectatorRequired=phase==="lobby" && computerOnly(room);
  const organizer=room.members[0].organizer;
  const role=you!==null ? "player" : spectator!==null ? "spectator" : isHost ? "organizer" : "visitor";
  const hostSeat=organizer ? room.members.findIndex(member=>member.hash===organizer.hash) : room.members[0].spectatorHost===undefined ? 0 : -1;
  return {
    code: room.code,
    revision: room.revision,
    turnDelayMs:you!==null && room.members[you].controller==="agent" ? machineOrderDelay(room) : remainingTurnDelay(room),
    ...(spectator!==null && phase==="playing" && machineOnly(room) && {watchSpeed:watchSpeed(room),watchSpeeds:WATCH_SPEEDS}),
    ...(you!==null && room.members[you].controller==="agent" && phase==="playing" && fastAgentPolling(room) && {agentPollMs:100}),
    ...(spectator!==null && {botDelayMs:remainingBotDelay(room)}),
    mapId: room.game?.mapId || room.members[0].mapId || "la",
    waterLayout: room.game?.waterLayout || room.members[0].waterLayout || "coast",
    mapSize: room.game?.mapSize || room.members[0].mapSize || "standard",
    victoryMode:room.game ? room.game.victoryMode ?? null : room.members[0].victoryMode ?? null,
    host:hostSeat<0 ? null : hostSeat,
    ...(organizer && {unifiedLobby:true}), isHost, role, you, spectatorSeat:spectator,
    ...(organizer && !configured && !room.game && room.members.length<MAX_PLAYERS &&
      room.members.every(member=>member.hash || member.bot) && {nextOpenSeat:room.members.length}),
    spectators:gallery(room).map((slot,id)=>({id,enabled:slot.enabled,occupied:!!slot.hash,name:slot.name || "",
      host:organizer ? slot.hash===organizer.hash : room.members[0].spectatorHost===id})),
    ...(you!==null && phase==='playing' && room.members[you].controller==='agent' && {cityOrderLimit:MAX_CITY_BATCH}),
    ...(you!==null && {orderReceipts:room.members[you].orderReceipts || []}),
    configured,
    readyCheck:room.members[0].readyCheck===true,
    hostSpectatorRequired,hostSpectatorReady:hostSpectatorRequired && allSeatsReady(room),
    startInMs:phase==="lobby" && room.members[0].startAt!=null ? Math.max(0,room.members[0].startAt-Date.now()) : null,
    canStart: phase === "lobby" && (room.members[0].readyCheck || hostSpectatorRequired ? allSeatsReady(room)
      : room.members.length >= 2 && room.members.every(member => member.hash || member.bot)),
    players: room.members.map((member, id) => ({
      id, ready:!!member.bot || member.ready===true, name:(member.bot && room.game?.players[id]?.name) || member.name || "",
      civilization:room.game ? CIVILIZATIONS[room.game.players[id]?.faction]?.id || "random" : member.civilization || "random",
      controller:member.bot ? "bot" : member.controller || "human", bot:member.bot === true, team:configured ? member.team : id, open:!member.hash && !member.bot,
      ...(member.bot ? {difficulty:member.difficulty} : {})
    })),
    phase,
    game: you!==null ? campaignView(room.game,you) : spectator!==null ? galleryGame(room.game, room.game && activeTeamSeats(room.game)) : null,
  };
}

async function save(db, room) {
  const settings=room.members[0];
  const watched=hasBotAudienceSeats(room);
  if(!watched){delete settings.audienceUntil;delete settings.botReadyAt;delete settings.turnReadyAt;}
  // A spectator may refresh the lease during this write without changing the
  // game revision. Preserve the later value at the database write boundary.
  const membersValue=watched ? "json_set(?, '$[0].audienceUntil', max(coalesce(json_extract(members,'$[0].audienceUntil'),0),?))" : "?";
  const membersJSON=JSON.stringify(room.members);
  const membersArgs=[membersJSON,...(watched ? [settings.audienceUntil || 0] : [])];
  const gameValue=await storedGame(room.game,membersJSON);
  // If a viewer returned while an unpaced batch was computing, discard it.
  const audienceGuard=room.unwatchedSince===undefined ? "" : " AND coalesce(json_extract(members,'$[0].audienceUntil'),0)<=?";
  const result = await db.prepare(
    "UPDATE game_rooms SET revision = revision + 1, members = "+membersValue+", game = ? WHERE code = ? AND revision = ?"+audienceGuard
  ).bind(...membersArgs, gameValue, room.code, room.revision,
    ...(audienceGuard ? [room.unwatchedSince] : [])).run();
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

function configuredMembers(host, seats, unseated) {
  if (seats === undefined) return [host];
  if (!Array.isArray(seats) || seats.length < 2 || seats.length > MAX_PLAYERS || (!unseated && seats[0]?.kind !== "human")) {
    throw new RoomError(unseated ? "Choose two to eight player seats." : "Choose two to eight seats with a human host.");
  }
  const members = seats.map((seat, index) => {
    if (!seat || !["human","bot","agent"].includes(seat.kind) || !Number.isInteger(seat.team) || seat.team < 0 || seat.team >= MAX_PLAYERS) {
      throw new RoomError("Choose a seat type and team for every player.");
    }
    const pick = civilizationPick(seat.civilization);
    if (index === 0 && !unseated) {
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
  if(unseated) members[0]={...host,...members[0]};
  if(seats.some(seat=>seat.kind==="agent"))members[0].agentSeatsReserved=true;
  members[0].configured = true;
  return members;
}

async function create(db, {name,ticket,mapId="la",mapSize=DEFAULT_MAP_SIZE,waterLayout="coast",seats,victoryMode="standard",
  civilization,spectatorSeats=[false,false],hostRole="player",controller},onCountdown) {
  if (!validVictoryMode(victoryMode)) throw new RoomError("Choose a valid victory mode.");
  if (!validMapId(mapId)) throw new RoomError("Choose a valid campaign map.");
  if (!validWaterLayout(mapId,waterLayout)) throw new RoomError("Choose a water layout available for this map.");
  if (!validNewMapSize(mapSize)) throw new RoomError("Choose a valid map size.");
  const { token, member } = await makeMember(asName(name), ticket);
  // Persist the lobby choice with its host. Existing member arrays and databases remain readable.
  if(!["player","spectator","organizer"].includes(hostRole))throw new RoomError("Choose a valid host role.");
  const watching=hostRole==="spectator",unified=hostRole==="organizer";
  if(unified && controllerType(controller)!=="human")throw new RoomError("Only a human can organize a room.");
  const settings=checkedSeats(spectatorSeats), spectator=settings.indexOf(true);
  if(watching && spectator<0)throw new RoomError("Open a spectator seat for the host.");
  const creator={...member};
  member.spectators=settings.map((enabled,id)=>({enabled,...(watching && id===spectator ? creator : {})}));
  if(watching || unified){
    delete member.hash;delete member.name;
    if(unified){member.organizer=creator;member.visitors=[];}
    else member.spectatorHost=spectator;
    seats ??= [{kind:"human",team:0},{kind:"human",team:1}];
  }else if(controllerType(controller)==="agent"){
    member.controller="agent";
  }
  member.readyCheck = true;
  member.influencePlanning = 1;
  member.warSupportRules = 1;
  member.fieldCommandRevision = 1;
  member.campaignVariety = 1;
  member.researchPace = 2;
  member.waterwayVersion = 1;
  member.victoryMode = victoryMode;
  member.civilization = watching || unified ? "random" : civilizationPick(civilization);
  member.mapId = mapId;
  member.mapSize = mapSize;
  member.waterLayout = waterLayout;
  const members = configuredMembers(member, seats, watching || unified);
  for (let i = 0; i < 5; i += 1) {
    const code = await makeCode(token, i);
    const room = { code, revision: 1, members, game: null };
    if(watching)renewBotAudience(room);
    updateCountdown(room,room.revision);
    const result = await db.prepare("INSERT INTO game_rooms(code,revision,members,game) VALUES(?,1,?,NULL) ON CONFLICT(code) DO NOTHING")
      .bind(code, JSON.stringify(room.members)).run();
    if(result.meta.changes){
      notifyCountdown(room,null,onCountdown);
      return json({token,room:view(room,identify(room,creator.hash))},201);
    }
    const existing = await loadRoom(db, code);
    const identity=identify(existing,creator.hash);
    if(identity && hostAccess(existing,identity))return json({token,room:view(await launchIfDue(db,existing),identity)});
  }
  throw new RoomError("The room could not be created. Please try again.", 503);
}

function openSeat(members,eligible,requested,message) {
  if(requested!==undefined && (!Number.isInteger(requested) || requested<0 || requested>=members.length))throw new RoomError("Choose a valid seat.");
  const seat=requested ?? members.findIndex(eligible);
  if(seat<0 || !eligible(members[seat]))throw new RoomError(message,409);
  return seat;
}

function assignRole(room,person,role,requested,kind="human",civilization="random") {
  const settings=room.members[0];
  if(settings.organizer){
    person={...person,choiceRevision:room.revision+1};
    if(person.hash===settings.organizer.hash)settings.organizer.choiceRevision=person.choiceRevision;
  }
  if(role==="visitor"){
    if(settings.organizer?.hash!==person.hash)settings.visitors.push(person);
  }else if(role==="spectator"){
    const slots=gallery(room);
    if(!slots.some(slot=>slot.enabled))throw new RoomError("All spectator seats are closed.",409);
    const seat=openSeat(slots,slot=>slot.enabled && !slot.hash,requested,requested===undefined ? "All open spectator seats are occupied." : "That spectator seat is unavailable.");
    const firstViewer=!hasSpectators(room);
    slots[seat]={enabled:true,...person,choiceRevision:room.revision+1};
    renewBotAudience(room);
    if(firstViewer && room.game && !remainingBotDelay(room) && nextBotSeat(room)!==undefined)markBotPlayback(room,null);
  }else{
    if(room.game)throw new RoomError("This campaign has already started.",409);
    let seat=room.members.length;
    if(settings.configured){
      const accepts=member=>!member.hash && !member.bot && ((member.controller || "human")===kind ||
        (kind==="agent" && (!settings.organizer || settings.lobbyUpgradeRevision) && !settings.agentSeatsReserved && !member.controller));
      seat=openSeat(room.members,accepts,requested,kind==="agent" ? "No agent seats are open." : requested===undefined ? "No human seats are open." : "That player seat is unavailable.");
    }else{
      // A flexible historical lobby can add another player without requiring all
      // eight seats to join. Reuse a vacated row first; never renumber its peers.
      const vacancy=room.members.findIndex(member=>!member.hash && !member.bot);
      seat=requested ?? (vacancy===-1 ? seat : vacancy);
      if(!Number.isInteger(seat) || seat<0 || seat>room.members.length)throw new RoomError("Choose a valid seat.");
      if(seat>=MAX_PLAYERS)throw new RoomError("All eight seats are taken.",409);
      if(room.members[seat]?.hash || room.members[seat]?.bot)throw new RoomError("That player seat is unavailable.",409);
    }
    const pick=civilizationPick(civilization);
    availableCivilization(room.members,seat,pick);
    room.members[seat]={...room.members[seat],...person,civilization:pick,...(settings.organizer && {readyRevision:room.revision+1}),...(kind==="agent" && {controller:kind})};
  }
}

async function join(db,code,{op,name,ticket,civilization,controller,seat}) {
  const {token,member}=await makeMember(asName(name),ticket);
  const kind=controllerType(controller);
  for(let i=0;i<MAX_PLAYERS+2;i++){
    let room=await launchIfDue(db,await loadRoom(db,code));
    if(op==="enter")room=await upgradeWaitingLobby(db,room);
    const existing=identify(room,member.hash);
    if(existing){
      if(op!=="enter" && (op==="watch" ? existing.spectator===undefined : existing.seat===undefined))throw new RoomError("This ticket belongs to a different role.",403);
      return json({token,room:view(room,existing)});
    }
    const role=op==="watch" ? "spectator" : op==="enter" && room.members[0].organizer ? "visitor" : "player";
    if(role==="visitor" && kind!=="human")throw new RoomError("Agents must join a player seat.",403);
    assignRole(room,member,role,room.members[0].organizer && !room.members[0].lobbyUpgradeRevision ? seat : undefined,kind,civilization);
    if(role==="player")updateCountdown(room);
    if(await save(db,room))return json({token,room:view(room,identify(room,member.hash))});
  }
  throw new RoomError("The lobby changed while you were joining. Please try again.",409);
}

function participant(room,identity) {
  if(identity.seat!==undefined)return room.members[identity.seat];
  if(identity.spectator!==undefined)return gallery(room)[identity.spectator];
  return identity.isOrganizer ? room.members[0].organizer : room.members[0].visitors.find(person=>person.hash===identity.visitor);
}

// Move only the seat identity. The first player row also holds durable room settings.
function releaseRole(room,identity) {
  const settings=room.members[0],record=participant(room,identity);
  const person={name:record.name,hash:record.hash};
  if(identity.seat!==undefined){
    for(const key of ["name","hash","ready","civilization","orderReceipts","choiceRevision"])delete record[key];
    record.readyRevision=room.revision+1;
  }else if(identity.spectator!==undefined){
    gallery(room)[identity.spectator]={enabled:true,choiceRevision:room.revision+1};
  }else if(!identity.isOrganizer){
    settings.visitors=settings.visitors.filter(visitor=>visitor!==record);
  }
  return person;
}

async function chooseSeat(db,room,identity,body,onCountdown,retries=MAX_PLAYERS+2) {
  if(!room.members[0].organizer)throw new RoomError("This room uses its original seat assignments.",409);
  if(!["visitor","spectator","player"].includes(body.role) || (body.role==="visitor" && body.seat!==undefined))throw new RoomError("Choose a valid seat.");
  if(identity.seat!==undefined && room.members[identity.seat].controller==="agent")throw new RoomError("Agents must stay in their player seat.",403);
  const current=body.role==="player" ? identity.seat : body.role==="spectator" ? identity.spectator : identity.visitor;
  if(current!==undefined && (body.seat===undefined || current===body.seat))return json({room:view(room,identity)});
  if(room.game && (identity.seat!==undefined || body.role==="player"))throw new RoomError("Player seats are locked after the campaign starts.",409);
  if(body.revision!==room.revision && !(room.members[0].lobbyUpgradeRevision===room.revision && body.revision===room.revision-1)){
    // During live play, most revisions refer to board orders. Rebase an explicit gallery
    // choice only if neither this identity nor its requested seat changed in the interim.
    const destination=body.role==="spectator" && Number.isInteger(body.seat) ? gallery(room)[body.seat] : null;
    const valid=room.game && Number.isInteger(body.revision) && body.revision>0 && body.revision<room.revision &&
      (body.role==="visitor" || destination) && body.revision>=(participant(room,identity).choiceRevision || 1) &&
      body.revision>=(destination?.choiceRevision || 1);
    if(!valid)throw new RoomError("The room has changed. Check the latest map before trying again.",409);
  }
  const previous=room.members[0].startAt;
  const person=releaseRole(room,identity);
  assignRole(room,person,body.role,body.seat);
  if(!room.game && (identity.seat!==undefined || body.role==="player" || (identity.isOrganizer && computerOnly(room)))){
    delete room.members[0].startAt;
    updateCountdown(room);
  }
  if(!await save(db,room)){
    // Resolve a duplicate click or a retry after the winner has already claimed its slot.
    const latest=await loadRoom(db,room.code),currentIdentity=identify(latest,person.hash);
    if(currentIdentity && retries>0)return chooseSeat(db,latest,currentIdentity,body,onCountdown,retries-1);
    throw new RoomError("The room has changed. Check the latest map before trying again.",409);
  }
  notifyCountdown(room,previous,onCountdown);
  return json({room:view(room,identify(room,person.hash))});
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
function botMayAdvance(room) {
  return !machineOrderDelay(room);
}
function progressBots(room) {
  const host = room.members[0];
  const now=Date.now();
  if(hasBotAudienceSeats(room) && !(host.audienceUntil>now))room.unwatchedSince=now;
  const deadline = performance.now() + BOT_WORK_MS;
  for (let i=0; i<BOT_BATCH;) {
    const game=room.game, seat=nextBotSeat(room);
    if (seat===undefined) break;
    if (!botMayAdvance(room)) {
      // Wake this bot on the next poll after the handoff, even at campaign start.
      host.botTurn ??= {round:game.round,seat,orders:0};
      break;
    }
    const member=room.members[seat];
    const cursor = host.botTurn;
    const orders = cursor?.round === game.round && cursor.seat === seat ? cursor.orders : 0;
    let next,count=1;
    if (orders < MAX_BOT_ORDERS) {
      try {
        const action = chooseBotAction(game,member.difficulty,seat);
        const step=advanceGovernorOrders(game,seat,action,Math.min(MAX_CITY_BATCH,MAX_BOT_ORDERS-orders),member.difficulty);
        next=step.state;count=step.count;
      } catch {
        // A plan made through fog can be rejected by the authoritative board.
        // Pass this seat once rather than repeatedly attempting the same order.
      }
    }
    room.game=next || groupCityWork(game,applyAction(game,seat,governorCaptureOrder(game,seat) || {type:"end"}),seat);
    markTurnHandoff(room,game);
    markBotPlayback(room,game);
    host.botTurn = {round:game.round,seat,orders:orders+count};
    i+=count;
    if (performance.now() >= deadline) break;
  }
  if (nextBotSeat(room)===undefined) delete host.botTurn;
}

function beginCampaign(room) {
  const host = room.members[0];
  const players = room.members.map(member => ({...(member.bot ? {bot:true,difficulty:member.difficulty || 'normal'} : {name:member.name}),
    civilization:member.civilization || "random"}));
  const options = {mapSize:host.mapSize || "standard", waterLayout:host.waterLayout || "coast",
    influencePlanning:host.influencePlanning===1, warSupportRules:host.warSupportRules===1,
    fieldCommandRevision:host.fieldCommandRevision ?? 0, campaignVariety:host.campaignVariety===1, researchPace:host.researchPace ?? 0, waterways:host.waterwayVersion===1,
    ...(host.victoryMode ? {victoryMode:host.victoryMode} : {legacyVictory:true,civilizationTraits:false})};
  if (host.configured) {
    options.teams = room.members.map(member => member.team);
    options.drawInitiative = true;
    options.simultaneousTeams = true;
  }
  room.game = createGame(players, host.mapId || "la", options);
  markTurnHandoff(room,null);
  if(nextBotSeat(room)!==undefined)markBotPlayback(room,null);
  if(gallery(room).some(slot=>slot.enabled))room.game.spectatorReports=[];
  delete room.members[0].startAt;
  delete room.members[0].startRevision;
}

// The deadline is stored in D1. Every room access can finalize an elapsed lobby,
// including a conditional poll from a guest or spectator after the host closed its tab.
async function launchIfDue(db,room) {
  while(needsHostVoteRepair(room) || countdownDue(room)){
    if(needsHostVoteRepair(room)){
      room.members[0].readyCheck=true;
      updateCountdown(room);
    }else{
      beginCampaign(room);
      if(nextBotSeat(room)!==undefined)progressBots(room);
    }
    if(await save(db,room))break;
    room=await loadRoom(db,room.code);
  }
  return room;
}

export async function wakeRoomCountdown(db,code,deadline) {
  const room=await loadRoom(db,code);
  if(room.members[0].startAt===deadline)await launchIfDue(db,room);
}

async function changeRoom(request,db,room,body,onCountdown,retries=["ready","start","watchSpeed"].includes(body.op) ? MAX_PLAYERS+2 : room.members.length-1) {
  let identity=await whoAmI(request,room);
  if(needsHostVoteRepair(room) || countdownDue(room)){
    room=await launchIfDue(db,room);
    identity=await whoAmI(request,room);
  }
  const seat=identity.seat, host=hostAccess(room,identity);
  const previousDeadline=room.members[0].startAt;
  if(body.op==="watchSpeed"){
    if(identity.spectator===undefined)throw new RoomError("Only a seated spectator can change playback speed.",403);
    if(room.game?.phase!=="playing")throw new RoomError("Playback speed can be changed during a live match.",409);
    if(!machineOnly(room))throw new RoomError("Playback speed is available when every player is a computer or an external agent.",403);
    if(!WATCH_SPEEDS.includes(body.speed))throw new RoomError("Choose an available match speed.");
    if(!Number.isInteger(body.revision) || body.revision<1 || body.revision>room.revision)throw new RoomError("Choose a valid room revision.");
    if(body.speed===watchSpeed(room))return json({room:view(room,identity)});
    // Ignore intervening board orders, while preserving a newer choice from either viewer.
    const lastChange=Math.max(room.members[0].watchSpeedRevision || 0,gallery(room)[identity.spectator].choiceRevision || 0);
    if(body.revision<lastChange)throw new RoomError("The playback speed changed. Review the current speed.",409);
    renewBotAudience(room);
    applyWatchSpeed(room,body.speed);
    if(await save(db,room))return json({room:view(room,identity)});
    if(retries>0)return changeRoom(request,db,await loadRoom(db,room.code),body,onCountdown,retries-1);
    throw new RoomError("The room has changed. Check the latest map before trying again.",409);
  }
  if(body.op==="chooseSeat"){
    room=await upgradeWaitingLobby(db,room);
    return chooseSeat(db,room,await whoAmI(request,room),body,onCountdown);
  }
  if(body.op==="ready"){
    const showcase=computerOnly(room);
    const votingHost=showcase && host && identity.spectator!==undefined && hostSpectatorSlot(room)===gallery(room)[identity.spectator];
    if(showcase && !votingHost)throw new RoomError("Only the host in a spectator seat can ready a computer-only match.",403);
    if(!votingHost && seat===undefined)throw new RoomError("Only a player can change their ready status.",403);
    if(!room.members[0].readyCheck)throw new RoomError("This lobby uses the host start button.",409);
    if(typeof body.ready!=="boolean" || !Number.isInteger(body.revision) || body.revision<1 || body.revision>room.revision){
      throw new RoomError("Choose a valid ready status.");
    }
    const member=votingHost ? gallery(room)[identity.spectator] : room.members[seat];
    const field=votingHost ? "hostReady" : "ready";
    if(body.seat!==undefined && body.seat!==seat)throw new RoomError("Only a player can change their own ready status.",403);
    if(!!member[field]===body.ready)return json({room:view(room,identity)});
    if(room.game)throw new RoomError("This campaign has already started.",409);
    if(body.revision<Math.max(member.readyRevision || 0,member.choiceRevision || 0))throw new RoomError("The room has changed. Check the latest map before trying again.",409);
    member[field]=body.ready;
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
      if(room.members[0].organizer){
        for(const [id,slot] of slots.entries()){
          if(!enabled[id] && slot.hash)assignRole(room,{name:slot.name,hash:slot.hash},"visitor");
        }
      }
      room.members[0].spectators=enabled.map((on,id)=>on===slots[id].enabled ? slots[id] :
        {enabled:on,...(room.members[0].organizer && {choiceRevision:room.revision+1})});
      if(!room.game && computerOnly(room))updateCountdown(room);
      if(room.game && enabled.includes(true))room.game.spectatorReports ??=[];
    }else{
      if(identity.spectator===undefined || host)throw new RoomError("Only a visiting spectator can leave this seat.",403);
      slots[identity.spectator]={enabled:true,...(room.members[0].organizer && {choiceRevision:room.revision+1})};
    }
    if(!await save(db,room)){
      if(retries>0 && (body.op==="leaveWatch" || body.expectedSpectatorSeats)) {
        return changeRoom(request,db,await loadRoom(db,room.code),body,onCountdown,retries-1);
      }
      throw new RoomError("The room has changed. Check the latest map before trying again.",409);
    }
    return json(body.op==="leaveWatch" ? {left:true} : {room:view(room,host && room.members[0].organizer ? identify(room,room.members[0].organizer.hash) : identity)});
  }
  if(seat===undefined && !(host && (body.op==="start" || body.op==="civilization"))) {
    throw new RoomError("Spectators cannot give player orders.",403);
  }
  if(body.op==="start"){
    if(!host)throw new RoomError("Only the host can start the campaign.",403);
    // A timer or a retry may have already completed this same launch.
    if(room.game && room.members[0].readyCheck)return json({room:view(room,identity)});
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
  const batch=body.op==='action' && body.action?.type==='cityOrders';
  if(batch && (room.members[seat]?.controller!=='agent' || !receipt)){
    throw new RoomError('City order batches require an agent seat and an order receipt.',room.members[seat]?.controller==='agent'?400:403);
  }
  const keyed = body.op==="action" && body.orderKey!==undefined && body.orderKey!==null;
  const resuming=body.op==='action' && body.action?.type==='resumeTurn';
  const sameOrderWindow = keyed && room.game?.teamPhase && typeof body.orderKey==="string" &&
    body.orderKey===(resuming ? teamResumeKey(room.game,seat) : teamOrderKey(room.game,seat)) && Number.isInteger(body.revision) &&
    body.revision>0 && body.revision<=room.revision;
  // Watching, entering or leaving the gallery cannot revoke a unanimous vote.
  // A cancellation, seat change or new civilization pick creates a new vote window.
  const sameReadyWindow=body.op==="start" && room.members[0].readyCheck && allSeatsReady(room) && room.members[0].startAt!=null &&
    Number.isInteger(body.revision) && Number.isInteger(room.members[0].startRevision) &&
    body.revision>=room.members[0].startRevision && body.revision<=room.revision;
  const agentOrder=body.op==="action" && room.members[seat]?.controller==="agent";
  const settings=room.members[0];
  const identicalAgentBoard=agentOrder && settings.watchSpeedRevision===room.revision &&
    Number.isInteger(settings.speedOnlySince) && Number.isInteger(body.revision) &&
    body.revision>=settings.speedOnlySince && body.revision<=room.revision;
  if ((batch && body.revision!==room.revision && !identicalAgentBoard) || (keyed && !sameOrderWindow) || (!keyed && body.revision!==room.revision && !sameReadyWindow && !identicalAgentBoard)) {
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
    if (room.game) throw new RoomError("This campaign has already started.", 409);
    if (room.members.length < 2) throw new RoomError("At least two players are needed to start.", 409);
    if (room.members.some(member => !member.hash && !member.bot)) throw new RoomError("Wait for every human seat to join.", 409);
    if(computerOnly(room) && !allSeatsReady(room))throw new RoomError("The host must take a spectator seat and ready up before starting.",409);
    if(room.members[0].readyCheck && !allSeatsReady(room))throw new RoomError("Wait for every player to be ready.",409);
    beginCampaign(room);
  } else {
    if (!room.game) throw new RoomError("The campaign has not started.", 409);
    if (room.game.phase === "finished") throw new RoomError("The campaign has ended.", 409);
    if (resuming ? !teamResumeKey(room.game,seat) : !seatMayOrder(room.game,seat)) throw new RoomError("Wait for your turn.", 403);
    const retryAfterMs=agentOrder ? machineOrderDelay(room) : remainingTurnDelay(room);
    if (retryAfterMs) {
      const response=json({error:"The next turn is about to begin.",retryAfterMs},429);
      response.headers.set('Retry-After',String(Math.ceil(retryAfterMs/1000)));
      return response;
    }
    if(agentOrder && hasBotAudienceSeats(room) && !(room.members[0].audienceUntil>Date.now()))room.unwatchedSince=Date.now();
    const action = body.action;
    if (!action || typeof action !== "object" || Array.isArray(action) || typeof action.type !== "string") {
      throw new RoomError("Choose a valid order.");
    }
    const intel=campaignView(room.game,seat,{includeCouncilIncome:false}).intel;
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
      const current={...previous,enforceSight:true};
      room.game=batch ? applyCityOrderBatch(current,seat,action.orders) : applyAction(current,seat,action);
      if(action.type==='end' && (agentOrder || previous.teamPhase))room.game=groupCityWork(previous,room.game,seat);
      delete room.game.enforceSight;
      markTurnHandoff(room,previous);
      if(agentOrder || nextBotSeat(room)!==undefined)markBotPlayback(room,previous);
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
    if (retries>0 && (sameOrderWindow || agentOrder || (body.op==='start' && room.members[0].readyCheck))) {
      return changeRoom(request,db,await loadRoom(db,room.code),body,onCountdown,retries-1);
    }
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
      if(params.get("lobby")==="unified" && !room.started && !room.members[0].organizer){
        room=await upgradeWaitingLobby(db,room);
        identity=await whoAmI(request,room);
      }
      const previousAudienceUntil=room.members[0].audienceUntil || 0;
      if(identity.spectator!==undefined && params.get('background')!=='1' && renewBotAudience(room)){
        const until=room.members[0].audienceUntil;
        // A heartbeat neither rewrites the map nor invalidates player orders.
        await db.prepare("UPDATE game_rooms SET members=json_set(members,'$[0].audienceUntil',?) WHERE code=? AND revision=? AND coalesce(json_extract(members,'$[0].audienceUntil'),0)=?")
          .bind(until,code,room.revision,previousAudienceUntil).run();
      }
      if(needsHostVoteRepair(room) || countdownDue(room)){
        room=await launchIfDue(db,room);
        identity=await whoAmI(request,room);
      }
      if (room.members[0].botTurn && botMayAdvance(room)) {
        if (!room.game) room = await loadRoom(db,code);
        if (room.members[0].botTurn && room.game && botMayAdvance(room)) {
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
    if (!body || !["create","enter","join","watch","chooseSeat","watchSpeed","ready","start","action","civilization","spectators","leaveWatch"].includes(body.op)) throw new RoomError("Unknown room operation.");
    if (body.op === "create") return await create(db,body,onCountdown);
    const code = asCode(body.code);
    if (["enter","join","watch"].includes(body.op))return await join(db,code,body);
    return await changeRoom(request, db, await loadRoom(db, code), body,onCountdown);
  } catch (error) {
    if (error instanceof RoomError) return json({ error: error.message }, error.status);
    console.error("Room request failed", error);
    return json({ error: "The room service is temporarily unavailable. Please try again." }, 503);
  }
}
