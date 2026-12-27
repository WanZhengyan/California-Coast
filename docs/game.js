import {configuredApiOrigin} from './api-origin.js';
import {cityCenterProject} from './fortifications.js';
import {siteEventText} from './site-orders-ui.js';
import {cityTransferText,cityLossTracker} from './city-events.js';
import {governorCaptureOrder} from './city-capture.js';
import {playerEconomicAccount} from './economic-account.js';
import {economicBreakdown,retirementForecast} from './economic-account-ui.js';
import {unitUpkeep} from './unit-upkeep.js';
import {newGazetteer,gazetteerContent,gazetteerAction,bindGazetteer,districtProfiles} from './gazetteer.js';
import {fieldGuideOrders} from './campaign-field-guide.js';
import {installSoundtrack,soundtrackControls} from './music-controls.js';
import {fishingGuide,inlandGuide,freightGuide,voyageGuide} from './maritime-guide.js';
import {availableWatchSpeeds,canAdjustWatchSpeed,captureRoomOrder,isComputerActing,recoveryMessage,roomSeatTurn,spectatorPollDelay,teamMemberStatus} from './room-turn.js';
import {waterLayoutFor,validWaterLayout} from './water-layout.js';
import {CAMPAIGN_SIZES,DEFAULT_MAP_SIZE,setupMapId,validMapSize,validNewMapSize} from './maps.js';
import {advancementGuide,recoveryGuide,formationLogText} from './unit-service-copy.js';
import {naturalWonderArt} from './natural-wonder-art.js';
import {SCENIC_WORKS} from './scenic-works.js';
import {CIVIL_WONDERS} from './wonders.js';
import {scenicProjectFor,scenicProjectDetails,scenicGate,scenicSiteHint} from './scenic-project-ui.js';
import {discoveredNaturalWonders} from './natural-wonders.js';
import {invitationCode, launchDestination} from './launch.js';
import {buildGuideIndex, guideSearchBox, bindGuideSearch} from './guide-search.js';
import {armyHandbook, handbookRows} from './army-handbook.js';
import {freightExchange} from './commerce-ledger.js';
import {ledgerBody} from './resource-ledger.js';
import {getConstructionCost,getResourceLedger} from './rules.js';
import {getLanguage, translate, installLanguage, languageControl, observeCityNames, setLanguage} from './i18n.js';
import {FUTURE_CIVICS} from './future-civics.js';
import {FUTURE_TECHS,FINAL_SCIENCE_TECH} from './victory-rules.js';
import {historicalConquestResult,victoryPanel} from './victory-panel.js';
import {modeLabels,modePicker,civilizationPicker,civilizationName,compareCivilizations,validCivilization} from './campaign-choices.js';
import {mapPicker, sizePicker, sizeName, waterLayoutName, waterLayoutPicker, rivalPicker, installMapStyles} from './regions-ui.js';
import {TUTORIAL_KEY, newTutorial, restoreTutorial, tutorialProgressAfter} from './tutorial-save.js';
import {newSolo, restoreSolo, soloSlotKey, SOLO_KEY} from './solo-saves.js';
import {changeRoomSetup,difficultyField,difficultyLabel,newRoomSetup,roomSetupFields,spectatorSeatFields,teamLabel,validRoomTeams} from './room-setup.js';
import { campaignView, FACTIONS, UNIT_TYPES, BUILDINGS, IMPROVEMENTS, applyAction, chooseBotAction, getStats, getMap } from './rules.js';
import {advanceGovernorOrders} from './apply-city-order-batch.js';

import {councilTree, ERAS, getEra, getScoreTarget, TARGET_SCORE, MAX_ROUNDS} from './rules.js';

const SEATS_KEY = 'angel-basin.room-seats.v1';
const WATCH_KEY = 'civilization-ca.watch-seats.v1';
const LOBBY_ROLE_KEY = 'civilization-ca.lobby-roles.v1';
const TAB_SEAT_KEY = 'civilization-ca.active-tab-seat.v1';
const LAST_ROLE_KEY = 'civilization-ca.last-room-role.v1';
const LAST_ROOM_KEY = 'angel-basin.active-room.v1';
const NAME_KEY = 'angel-basin.name.v1';
const TICKET_KEY = 'angel-basin.pending-seat.v1';
const FACTION_NAMES = FACTIONS.map(faction => faction.name);
const validCode = value => /^[A-Z0-9]{6}$/.test(value);
const escapeHTML = value => String(value ?? '').replace(/[&<>"']/g, char => (
  { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[char]
));

function read(key, fallback) {
  try {
    const value = localStorage.getItem(key);
    return value === null ? fallback : JSON.parse(value);
  } catch { return fallback; }
}

function save(key, value) {
  try {
    if (value === null) localStorage.removeItem(key);
    else localStorage.setItem(key, JSON.stringify(value));
  } catch { /* Play can continue when device storage is unavailable. */ }
}

// The global snapshot remains readable by older releases and the homepage.
const multiSoloKey=SOLO_KEY+'.multiple-maps';
const slotOf=game=>soloSlotKey(getMap(game).id,game.mapSize,game.waterLayout);
let previousSoloJSON;
function writeSnapshot(key,encoded) {
  try { localStorage.setItem(key,encoded); return true; } catch { return false; }
}
function persistCampaign() {
  try {
    const slot=slotOf(solo), encoded=JSON.stringify(solo);
    const previous=localStorage.getItem(SOLO_KEY);
    let globalAvailable=true, multiple=Boolean(localStorage.getItem(multiSoloKey));
    if (previous && previous!==previousSoloJSON) {
      let displaced;
      try { displaced=restoreSolo(JSON.parse(previous)); } catch { /* Replace a malformed legacy save. */ }
      if (displaced && slotOf(displaced)!==slot) {
        const displacedSlot=slotOf(displaced);
        if (!multiple || localStorage.getItem(displacedSlot)===null)
          globalAvailable=writeSnapshot(displacedSlot,previous);
        multiple=true;
        writeSnapshot(multiSoloKey,'1');
      }
    }
    if (multiple) writeSnapshot(slot,encoded);
    // A full storage area may refuse a new slot but still permit an update to
    // the existing one. Never replace another map's sole surviving copy.
    if (globalAvailable && writeSnapshot(SOLO_KEY,encoded)) previousSoloJSON=encoded;
  } catch { /* The campaign can continue without device storage. */ }
}
function archiveSolo() {
  if (solo && !tutorial && !read(multiSoloKey,false)) save(slotOf(solo),solo);
}
function campaignSave(mapId, size, layout=selectedWaterLayout) {
  const matches = state => state && getMap(state).id === mapId && (state.mapSize || 'standard') === size && waterLayoutFor(mapId,state.waterLayout)===layout;
  const ordinary = tutorial ? previousSolo : solo;
  if (matches(ordinary)) return ordinary;
  const saved = read(soloSlotKey(mapId,size,layout),null);
  return matches(saved) ? restoreSolo(saved) : null;
}
function selectCampaignSettings(state) {
  selectedMap = setupMapId(getMap(state).id);
  selectedWaterLayout=waterLayoutFor(selectedMap,state?.waterLayout);
  selectedSize=validNewMapSize(state?.mapSize)?state.mapSize:DEFAULT_MAP_SIZE;
  selectedRivals = state?.players ? state.players.length - 1 : 3;
  selectedMode = 'standard';
  selectedCivilization = 'random';
  selectedDifficulty = state?.difficulty || 'normal';
}

let tutorial = null, lastTutorial = null, previousSolo = null;
function persistSolo() {
  if (tutorial) {
    tutorial.game = solo;
    save(TUTORIAL_KEY,tutorial);
  } else persistCampaign();
}
function leaveTutorialSlot() {
  if (!tutorial) return;
  lastTutorial = tutorial;
  tutorial = null;
  solo = previousSolo;
  previousSolo = null;
}
function enterTutorial(fresh=false) {
  if (pending) return;
  if (!tutorial) previousSolo = solo;
  tutorial = fresh ? newTutorial() : (tutorial || lastTutorial || restoreTutorial(read(TUTORIAL_KEY,null)) || newTutorial());
  solo = tutorial.game;
  resultShown = '';
  persistSolo();
  returnToSolo();
}
function setTutorialProgress(patch) {
  if (mode !== 'solo' || !tutorial) return;
  tutorial.progress = {...tutorial.progress,...patch};
  persistSolo();
  emit();
}

let soundtrack;
let renderView, locateDistrict, toast, dialog, solo, room = null, token = null;
let mode = 'home', modal = '', roomTab = 'create', joinCode = '', formName = '';
let selectedMap = 'la', selectedWaterLayout='coast';
let selectedSize = DEFAULT_MAP_SIZE, selectedRivals = 3, selectedDifficulty = 'normal';
let selectedMode='standard', selectedCivilization='random', roomVictoryMode='standard';
let roomSetup=newRoomSetup();
let supplyCity='', retirement=null;
let gazetteer = newGazetteer();
let pending = false, errorMessage = '', playingBots = false;
let unconfirmedOrder=null;
let pollTimer, polling = false, roomEpoch = 0, offline = false, initialized = false;
let lobbyStartAt=null,lobbyClockTimer;
let spectatorHoldUntil=0,unchangedPolls=0,foregroundGalleryCheck=null;
let inviteOpen = false, resultShown = '', guideTab = 'start';
let renderedSource, renderedSeat, renderedView;
const cityLosses=cityLossTracker();
const spectating=()=>mode==='online' && room?.role==='spectator';
function getState() {
  if(mode==='online' && (!room?.game || spectating()))return room?.game ?? null;
  const source=mode==='online' ? room.game : solo;
  const seat=currentSeat();
  if (source!==renderedSource || renderedSeat!==seat) {
    renderedSource=source;
    renderedSeat=seat;
    renderedView=campaignView(source,seat);
  }
  return renderedView;
}
const currentSeat = () => mode === 'online' && room ? room.you : 0;
const regionArtwork = {la:'ballonaWetlands', sf:'muirWoods', sd:'missionGorge', catalina:'littleHarbor', 'channel-islands':'paintedCave'};
let gameDialogParent;

function setupPageVisible() {
  return mode === 'home' || (mode === 'online' && !room?.game);
}

function updateSetupRegion() {
  const picture = document.getElementById('setup-region-art');
  if (!picture) return;
  const choosingMap = modal === 'campaign-atlas' || modal === 'restart' ||
    (modal === 'multiplayer' && (room || roomTab === 'create'));
  const map = choosingMap ? getMap(room?.mapId || selectedMap,room?.mapSize || selectedSize) : null;
  const art = './art/' + (regionArtwork[map?.id] || 'california-coast') + '.webp';
  if (picture.getAttribute('src') !== art) picture.setAttribute('src',art);
  document.getElementById('setup-region-label').textContent = translate('Campaign map');
  document.getElementById('setup-region-name').textContent = translate(map?.name || 'Pacific coast');
  for (const [id,value] of [['setup-region-coordinates',map?.coordinates],['setup-region-summary',map?.description]]) {
    const field = document.getElementById(id);
    field.textContent = translate(value || '');
    field.hidden = !value;
  }
}

function showTitle(visible) {
  const screen = document.getElementById('title-screen');
  const leavingSetup = !visible && !screen.hidden;
  screen.hidden = !visible;
  document.body.classList.toggle('on-title', visible);
  const parent = visible ? document.getElementById('setup-form') : gameDialogParent;
  if (parent && dialog.parentNode !== parent) {
    if (dialog.open) dialog.close();
    parent.appendChild(dialog);
  }
  if (visible) soundtrack?.music.setScene(null);
  document.dispatchEvent(new Event('civitas-screen'));
  if (leavingSetup) requestAnimationFrame(() => {
    if (screen.hidden && !dialog?.open) document.getElementById('board-nav')?.focus({preventScroll:true});
  });
}

function goHome(replace=false) {
  if (pending) return;
  const home = new URL('./',location.href);
  if (replace) location.replace(home.href);
  else location.assign(home.href);
}

function updateSetupAddress(leaveInvitation=false) {
  if (mode !== 'home') return;
  const url = new URL(location.href);
  if (url.searchParams.has('room') && modal === 'multiplayer' && roomTab !== 'create' && !leaveInvitation) return;
  url.searchParams.delete('watch');
  url.searchParams.delete('room');
  const setup = modal === 'campaign-atlas' || modal === 'restart' ? 'solo' :
    modal === 'multiplayer' ? (roomTab === 'create' ? 'host' : roomTab) : modal === 'help' ? 'guide' : modal === 'about' ? 'about' : null;
  if (!setup) return;
  url.hash = '';
  url.searchParams.delete('play');
  url.searchParams.set('setup',setup);
  if (setup === 'solo' || setup === 'host') {
    url.searchParams.set('region',selectedMap);
    url.searchParams.set('size',selectedSize);
    url.searchParams.set('waterLayout',selectedWaterLayout);
  } else {
    for(const key of ['region','size','waterLayout'])url.searchParams.delete(key);
  }
  if (url.href !== location.href) history.replaceState(null,'',url);
}

function emit() {
  if (mode === 'home' || (mode === 'online' && !room?.game)) return;
  if(spectating()){
    soundtrack?.music.setScene(null);
    renderView?.({state:room.game,room,mode,session:room.code,seat:null,spectating:true,busy:pending,roomStatus:offline?'Reconnecting…':''});
    return;
  }
  if (['supplies','trade-market','retirement'].includes(modal) && dialog?.open) drawDialog();
  const state = getState();
  soundtrack?.music.setScene(state ? getEra(state,currentSeat()).id : null);
  if (state) observeCityNames(state.cities || [], getMap(state).byId);
  const session=mode==='solo' ? (tutorial?.id ?? solo.seed) : room?.code;
  const losses=state ? cityLosses.update(state,currentSeat(),[mode,session]) : [];
  renderView?.({
    state, seat: currentSeat(), room, session,
    tutorial:mode==='solo' && Boolean(tutorial), tutorialId:mode==='solo' ? tutorial?.id : undefined,
    tutorialProgress:mode==='solo' ? tutorial?.progress : undefined,
    mode, roomStatus:mode==='online' ? (offline?'Reconnecting…':unconfirmedOrder && !pending?'Checking order…':'') : '',
    busy: pending || (mode==='online' && offline) || (mode==='online' && !!unconfirmedOrder) || (mode === 'solo' && playingBots) || (mode === 'online' && !room?.game)
  });
  if(losses.length)toast?.(losses.map(eventText).join(' '));
}
function savedSeats(watching) {
  const seats=read(watching?WATCH_KEY:SEATS_KEY,{}) || {};
  const otherSeats=read(watching?SEATS_KEY:WATCH_KEY,{}) || {};
  for(const [code,role] of Object.entries(read(LOBBY_ROLE_KEY,{}) || {})){
    if(!seats[code] && (role==='spectator')!==watching && otherSeats[code])seats[code]=otherSeats[code];
  }
  try{
    const tab=JSON.parse(sessionStorage.getItem(TAB_SEAT_KEY));
    if(tab && (tab.unified || tab.watching===watching) && validCode(tab.code) && tab.token)seats[tab.code]=tab.token;
  }catch{ /* Device storage can still restore a fresh tab. */ }
  return seats;
}
function rememberSeat(code, seatToken, watching, unified) {
  const key=watching?WATCH_KEY:SEATS_KEY;
  const saved=read(key,{}) || {};
  saved[code]=seatToken;
  save(key,saved);
  const roles=read(LOBBY_ROLE_KEY,{}) || {};
  if(unified)roles[code]=watching?'spectator':'member';
  else delete roles[code];
  save(LOBBY_ROLE_KEY,roles);
  try{ sessionStorage.setItem(TAB_SEAT_KEY,JSON.stringify({code,watching,unified,token:seatToken})); }
  catch{ /* The device copy remains available across tabs. */ }
}
function forgetSeat(code,watching,expiredToken) {
  const key=watching?WATCH_KEY:SEATS_KEY;
  const saved=read(key,{}) || {};
  if(saved[code]===expiredToken){delete saved[code];save(key,saved);}
  try{
    const tab=JSON.parse(sessionStorage.getItem(TAB_SEAT_KEY));
    if(tab?.code===code && tab.watching===watching && tab.token===expiredToken)sessionStorage.removeItem(TAB_SEAT_KEY);
  }catch{ /* No tab credential to clear. */ }
}
function forgetCredential(code,expiredToken) {
  const roles=read(LOBBY_ROLE_KEY,{}) || {};
  if(read(roles[code]==='spectator'?WATCH_KEY:SEATS_KEY,{})?.[code]===expiredToken){
    delete roles[code];save(LOBBY_ROLE_KEY,roles);
  }
  forgetSeat(code,false,expiredToken);
  forgetSeat(code,true,expiredToken);
}
function roomURL(code,watching=false) {
  const url = new URL(location.href);
  url.search = '';
  url.hash = '';
  url.searchParams.set('room', code);
  if(watching)url.searchParams.set('watch','1');
  return url.href;
}
function updateURL(code, board = false, watching=false) {
  const url = new URL(location.href);
  const fromSetup = url.searchParams.get('setup');
  for (const item of ['setup','region','size','waterLayout','play','watch']) url.searchParams.delete(item);
  if(watching)url.searchParams.set('watch','1');
  if (code) url.searchParams.set('room', code);
  else url.searchParams.delete('room');
  if (board) url.hash = tutorial && mode==='solo' ? 'tutorial' : 'campaign';
  else if (['#tutorial','#campaign'].includes(url.hash)) url.hash = '';
  if (url.href === location.href) return;
  if (fromSetup && fromSetup !== 'tutorial' && (board || code)) history.pushState(null,'',url);
  else history.replaceState(null,'',url);
}
function checkFinished() {
  if (mode === 'home' || spectating()) return;
  const state = getState();
  if (!state || state.phase !== 'finished') return;
  const key = mode === 'solo' ? 'solo' : room?.code;
  if (key !== resultShown) {
    resultShown = key;
    open('standings');
  }
}
function sleep(ms) { return new Promise(resolve => setTimeout(resolve, ms)); }

async function runBots() {
  if (playingBots || mode !== 'solo' || !solo || solo.phase !== 'playing' || !solo.players[solo.turn].bot) return;
  playingBots = true;
  emit();
  let activeSeat = -1, orders = 0;
  try {
    while (mode === 'solo' && solo.phase === 'playing' && solo.players[solo.turn].bot) {
      await sleep(80);
      if (mode !== 'solo' || solo.phase !== 'playing' || !solo.players[solo.turn].bot) break;
      if (activeSeat !== solo.turn) { activeSeat = solo.turn; orders = 0; }
      try {
        const remaining = 192 - orders;
        const action = remaining > 0 ? chooseBotAction(solo) : governorCaptureOrder(solo,solo.turn) || {type:'end'};
        const step = advanceGovernorOrders(solo, solo.turn, action, remaining);
        solo = step.state;
        orders += step.count;
      } catch {
        solo = applyAction(solo, solo.turn, governorCaptureOrder(solo,solo.turn) || {type:'end'});
      }
      persistSolo();
      emit();
      if (modal === 'log' || modal === 'standings') drawDialog();
    }
  } catch (error) { toast?.(error.message || 'This turn could not be completed.'); }
  finally {
    playingBots = false;
    emit();
    checkFinished();
  }
}

async function requestRoom({ op, code, revision, auth, ...payload }) {
  const isGet = !op;
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 12000);
  try {
    const query = isGet ? '?' + new URLSearchParams({code,lobby:'unified', ...(revision !== undefined && {revision}),
      ...(document.hidden && spectating() && {background:1})}) : '';
    const externalOrigin = configuredApiOrigin();
    const endpoint = externalOrigin ? new URL('/api/room' + query, externalOrigin).href : '/api/room' + query;
    const response = await fetch(endpoint, {
      method: isGet ? 'GET' : 'POST', cache: 'no-store', signal: controller.signal,
      headers: {
        ...(!isGet && { 'Content-Type': 'application/json' }),
        ...(auth && { Authorization: 'Bearer ' + auth })
      },
      body: isGet ? undefined : JSON.stringify({op,code,revision,...payload})
    });
    if(response.ok && op==='leaveWatch' && response.status===204)return {left:true};
    if (response.status === 204 && isGet && revision !== undefined) return { unchanged: true };
    let data;
    try { data = await response.json(); } catch { data = {}; }
    if (!response.ok) {
      const error = new Error(data.error || 'The room could not be reached.');
      error.status = response.status;
      throw error;
    }
    if(op==='leaveWatch' && data.left===true)return data;
    if (!data.room || !validCode(data.room.code)) throw new Error('The room did not load. Please try again.');
    return data;
  } catch (error) {
    if (error.name === 'AbortError' || error instanceof TypeError) throw new Error('Connection lost. Check your connection and try again.');
    throw error;
  } finally { clearTimeout(timeout); }
}

function syncRoom(incoming) {
  if (room?.code === incoming.code && room.revision >= incoming.revision) return;
  const previous=room;
  room = incoming;
  unchangedPolls=0;
  spectatorHoldUntil=Date.now()+Math.max(0,room.botDelayMs || 0,room.turnDelayMs || 0);
  if(!previous || room.role!==previous.role || room.you!==previous.you){
    foregroundGalleryCheck=null;
    const watching=room.role==='spectator';
    // A seat change keeps its credential. Remove only this identity from its previous role.
    forgetSeat(room.code,!watching,token);
    rememberSeat(room.code,token,watching,room.unifiedLobby);
    save(LAST_ROLE_KEY,room.role || 'player');
    save(LAST_ROOM_KEY,room.code);
    updateURL(room.code,false,watching);
    unconfirmedOrder=room.you==null?null:restoreOrder(room);
  }
  lobbyStartAt=room.phase==='lobby' && Number.isFinite(room.startInMs) ? Date.now()+room.startInMs : null;
  mode = 'online';
  showTitle(!room.game);
  emit();
  if (!room.game) {
    open('multiplayer');
  } else {
    if (modal === 'multiplayer' && !previous?.game) {
      close();
      if(previous?.phase==='lobby')toast?.('The campaign has begun.');
    } else if (['standings', 'log', 'multiplayer'].includes(modal)) {
      drawDialog();
    }
    checkFinished();
  }
  updateLobbyClock();
}

function journalKey(code,seat) { return 'civitas.room-order.'+code+'.'+seat; }
function rememberOrder(request) {
  unconfirmedOrder=request;
  if(!room) return;
  try {
    const key=journalKey(room.code,room.you);
    if(request) sessionStorage.setItem(key,JSON.stringify(request));
    else sessionStorage.removeItem(key);
  } catch { /* This tab can recover in memory when storage is unavailable. */ }
}
function restoreOrder(incoming) {
  try {
    const key=journalKey(incoming.code,incoming.you);
    const request=JSON.parse(sessionStorage.getItem(key) || 'null');
    if(request?.op==='action' && request.code===incoming.code && (request.orderKey || request.actionId)) return request;
    sessionStorage.removeItem(key);
  } catch { /* Starting in a fresh tab is safe. */ }
  return null;
}

function settleOrder() {
  if(!unconfirmedOrder) return true;
  const message=recoveryMessage(room,unconfirmedOrder);
  if(!message) return false;
  rememberOrder(null);
  emit();
  toast?.(message);
  return true;
}
function connect(incoming, auth) {
  clearTimeout(pollTimer);
  roomEpoch++;
  polling = false;
  token = auth;
  offline = false;
  inviteOpen = false;
  mode = 'online';
  room = null;
  syncRoom(incoming);
  if(!room.game){
    // Creating a room from the bottom of a long setup form should open at the lobby controls.
    const heading=dialog.querySelector('.modal-title');
    heading?.focus({preventScroll:true});
    if(window.scrollY>0)heading?.scrollIntoView?.({block:'start'});
  }
  settleOrder();
  schedulePoll();
}

function schedulePoll() {
  clearTimeout(pollTimer);
  if (mode !== 'online' || !room || (room.phase === 'finished' && !unconfirmedOrder && !(room.unifiedLobby && room.you==null))) return;
  const computerTurn=!offline && isComputerActing(room.game);
  const activeWatch=spectating() && room.phase==='playing' && !offline;
  let delay=document.hidden || room.phase==='finished' ? 7000 : activeWatch
    ? spectatorPollDelay(room.watchSpeed,spectatorHoldUntil-Date.now(),unchangedPolls) : computerTurn ? 450 : 1400;
  if(!offline && room.phase==='lobby' && lobbyStartAt!==null){
    const remaining=lobbyStartAt-Date.now();
    delay=Math.min(delay,remaining>0 ? remaining+20 : 250);
  }
  pollTimer=setTimeout(poll,delay);
}

async function poll() {
  if (polling || mode !== 'online' || !room) return;
  const epoch = roomEpoch;
  polling = true;
  const foregroundCheck=foregroundGalleryCheck;
  try {
    const data = await requestRoom({ code: room.code, revision: room.revision, auth: token });
    if (epoch !== roomEpoch) return;
    if (offline) { offline = false; emit(); toast?.('Reconnected to the room.'); }
    const previous=room;
    if (data.unchanged)unchangedPolls=Math.min(4,unchangedPolls+1);
    else syncRoom(data.room);
    if(foregroundCheck && foregroundCheck===foregroundGalleryCheck){
      foregroundGalleryCheck=null;
      if(room===previous)document.dispatchEvent(new Event('civitas-watch-current'));
    }
    if(unconfirmedOrder && !pending && !settleOrder()) {
      await mutate('action',unconfirmedOrder.action,unconfirmedOrder);
    }
  } catch (error) {
    if (epoch !== roomEpoch) return;
    if ([401, 403, 404].includes(error.status)) {
      const code = room.code;
      const watching=spectating();
      forgetCredential(code,token);
      beginSetup();
      open('multiplayer', watching?'watch':'join', code);
      showError(error.message);
    } else if (!offline) {
      offline = true;
      emit();
      toast?.('Connection lost. Reconnecting…');
    }
  } finally {
    if (epoch === roomEpoch) {
      polling = false;
      // A tab may return while a background request is still in flight.
      if(foregroundGalleryCheck && foregroundCheck!==foregroundGalleryCheck)poll();
      else schedulePoll();
    }
  }
}

function returnToSolo() {
  roomEpoch++;
  clearTimeout(pollTimer);
  polling = false;
  mode = 'solo';
  // A room can be the first thing a visitor opens. Let them choose their
  // first solo map instead of silently creating one when leaving the room.
  if (!solo) {
    beginSetup();
    open('campaign-atlas');
    return;
  }
  showTitle(false);
  room = token = unconfirmedOrder = null;
  offline = inviteOpen = false;
  updateURL(null,true);
  if (!tutorial) history.replaceState({...history.state,soloSlot:slotOf(solo)},'',new URL(location.href));
  close();
  emit();
  runBots();
  checkFinished();
}

function enterSoloCampaign(target) {
  leaveTutorialSlot();
  archiveSolo();
  solo = target;
  resultShown = '';
  // A map switch in the same tab also needs to archive the previous active slot.
  previousSoloJSON=undefined;
  persistCampaign();
  returnToSolo();
}

function beginSetup() {
  if (pending) return;
  const wasTutorial = Boolean(tutorial);
  if (wasTutorial) leaveTutorialSlot();
  else archiveSolo();
  roomEpoch++;
  clearTimeout(pollTimer);
  polling = false;
  mode = 'home';
  room = token = unconfirmedOrder = null;
  offline = inviteOpen = false;
  close();
  showTitle(true);
  window.scrollTo(0,0);
}

async function seatRequest(form) {
  if (pending) return;
  const values = new FormData(form);
  if (values.get('mapId')) selectedMap = values.get('mapId');
  if (values.get('mapSize')) selectedSize = values.get('mapSize');
  selectedWaterLayout=waterLayoutFor(selectedMap,values.get('waterLayout') || selectedWaterLayout);
  const name = String(values.get('name') || '').trim();
  const rawCode=String(values.get('code') || '').trim();
  const code = invitationCode(rawCode);
  if(roomTab==='join' && code && /^https?:\/\//i.test(rawCode) && new URL(rawCode).searchParams.get('watch')==='1')roomTab='watch';
  formName = name;
  if (!name || name.length > 24) return showError('Enter a name between 1 and 24 characters.');
  const creating=roomTab==='create', watching=roomTab==='watch';
  if (!creating && !validCode(code)) return showError('Enter the six-character room code.');
  if (roomTab === 'create' && !validRoomTeams(roomSetup)) return showError('Assign the seats to at least two different teams.');
  const seats=roomTab==='create' && roomSetup.seats.length ? roomSetup.seats : undefined;
  joinCode = code;
  save(NAME_KEY, name);
  pending = true;
  errorMessage = '';
  drawDialog();
  emit();
  try {
    const savedToken = !creating && savedSeats(watching)[code];
    if (savedToken) {
      try {
        const data = await requestRoom({ code, auth: savedToken });
        connect(data.room, savedToken);
        return;
      } catch (error) {
        if (![401, 403, 404].includes(error.status)) throw error;
        forgetCredential(code,savedToken);
      }
    }
    const payload=creating ? {mapId:selectedMap,mapSize:selectedSize,waterLayout:selectedWaterLayout,seats,victoryMode:roomVictoryMode,
      hostRole:'organizer',
      spectatorSeats:roomSetup.spectatorSeats || [false,false]} : {code};
    const intent=JSON.stringify([roomTab,name,payload]);
    let ticket = read(TICKET_KEY, null);
    if (ticket?.intent !== intent) {
      const bytes = crypto.getRandomValues(new Uint8Array(24));
      ticket = {intent, token:Array.from(bytes, b => b.toString(16).padStart(2, '0')).join('')};
      save(TICKET_KEY, ticket);
    }
    const data = await requestRoom({op:roomTab==='join'?'enter':roomTab,name,ticket:ticket.token,...payload});
    if(creating && !data.room.unifiedLobby)throw new Error('This server cannot create the requested roster. Reload the game and try again.');
    if(watching && data.room.role!=='spectator')throw new Error('This room server does not support spectator seats.');
    if(creating && payload.spectatorSeats.some(Boolean) && !Array.isArray(data.room.spectators))throw new Error('This room server does not support spectator seats.');
    if (seats && !data.room.configured) {
      save(TICKET_KEY,null);
      throw new Error('This server cannot create the requested roster. Reload the game and try again.');
    }
    const adjustedSize=roomTab==='create' && (data.room.mapSize||'standard')!==selectedSize;
    const adjustedWater=creating && (data.room.waterLayout || 'coast')!==selectedWaterLayout;
    connect(data.room, data.token);
    save(TICKET_KEY, null);
    if(adjustedWater)showError('This room opened with a different water layout. Check the layout shown in the lobby.');
    else if(adjustedSize)showError('This room server opened a different chart size. Its map size is shown in the lobby.');
  } catch (error) { showError(error.message); }
  finally {
    pending = false;
    if (modal === 'multiplayer') drawDialog();
    emit();
  }
}

function setWatchSpeed(speed) {
  if(!canAdjustWatchSpeed(room) || pending || offline || !availableWatchSpeeds(room).includes(speed) || speed===room.watchSpeed)return;
  return mutate('watchSpeed',{speed});
}
async function mutate(op, action, retry=null) {
  if (pending || !room || !token || (unconfirmedOrder && !retry)) return;
  if(room.you==null && !['start','spectators','leaveWatch','chooseSeat','civilization','watchSpeed'].includes(op) && !(op==='ready' && canReadyFromGallery()))return;
  if(op==='start' && (room.phase!=='lobby' || !isRoomHost() || !(room.canStart ?? room.players.length>=2)))return;
  const epoch = roomEpoch;
  const request = retry || (op==='action' ? captureRoomOrder(room,action) : {op,code:room.code,revision:room.revision,...(['civilization','spectators','ready','chooseSeat','watchSpeed'].includes(op)?action:{})});
  const journaled=Boolean(request.actionId || request.orderKey);
  if(journaled) rememberOrder(request);
  pending = true;
  errorMessage = '';
  emit();
  if (modal === 'multiplayer') drawDialog();
  try {
    const result = await requestRoom({...request,auth:token});
    if (epoch === roomEpoch) {
      if(op==='leaveWatch' && result.left){
        const code=room.code;forgetCredential(code,token);
        if(read(LAST_ROOM_KEY,'')===code && read(LAST_ROLE_KEY,'')==='spectator')save(LAST_ROOM_KEY,null);
        pending=false;beginSetup();open('multiplayer','watch',code);updateURL(null);updateSetupAddress(true);
        return;
      }
      if(journaled) rememberOrder(null);
      syncRoom(result.room);
      if(retry) toast?.('Your previous order was confirmed.');
    }
  } catch (error) {
    if (epoch !== roomEpoch) return;
    if(journaled && (!error.status || error.status>=500)){
      // The server may have committed this action before the connection dropped.
      // Refresh first; polling replays the saved envelope only while its key lives.
      if(!retry) toast?.('Connection interrupted. Your order will be checked on reconnect.');
      return;
    }
    if (error.status === 409 || error.status === 422 || !error.status) {
      try {
        const fresh=await requestRoom({code:room.code,auth:token});
        if(epoch!==roomEpoch) return;
        syncRoom(fresh.room);
        if(journaled && error.status===409 && settleOrder()) return;
      } catch {
        // A revision conflict can be a duplicate of a committed order. Keep
        // its journal until a successful poll can check the seat's receipts.
        if(journaled && error.status===409) return;
      }
    }
    if(journaled) rememberOrder(null);
    showError(error.message);
  } finally {
    if (epoch === roomEpoch) {
      pending = false;
      if(op==='watchSpeed' || (unconfirmedOrder && room?.phase==='finished'))schedulePoll();
      if (modal === 'multiplayer') drawDialog();
      emit();
    }
  }
}

function doAction(type, tile) {
  if(spectating())return;
  const state = getState();
  if (mode === 'home' || pending || (mode==='online' && (offline || unconfirmedOrder)) || !state) return;
  if (type === 'end') tile = undefined;
  const action = typeof type === 'object' && type ? type : tile === undefined ? {type} : {type, tile};
  const status=roomSeatTurn(state,currentSeat());
  if(action.type==='resumeTurn' ? !(mode==='online' && status==='ready' && state.teamPhase?.resumeKey) : status!=='active')return;
  if (mode === 'online') {
    if (room?.phase === 'playing') return mutate('action', action);
    return;
  }
  if (playingBots) return;
  try {
    const before = solo;
    solo = applyAction(solo, 0, action);
    if (tutorial) tutorial.progress = tutorialProgressAfter(tutorial.progress,before,action);
    persistSolo();
    emit();
    checkFinished();
    runBots();
  } catch (error) { toast?.(error.message); }
}

function showError(message) {
  errorMessage = message;
  if (modal === 'multiplayer') {
    drawDialog();
    dialog.querySelector('[role=alert]')?.focus();
  } else toast?.(message);
}

function open(kind, tab, code) {
  if (!dialog) return;
  const previousModal = modal;
  const changed = modal !== kind;
  modal = kind;
  if (changed) errorMessage = '';
  if (tab) roomTab = tab;
  if (code) joinCode = code;
  if (changed && ['multiplayer','campaign-atlas','restart'].includes(kind) && !['campaign-atlas','restart'].includes(previousModal) && mode !== 'home' && !spectating() && getState()) selectCampaignSettings(getState());
  if (changed && kind === 'multiplayer') inviteOpen = false;
  drawDialog();
  if (!dialog.open) {
    if (setupPageVisible()) dialog.show();
    else dialog.showModal();
  }
  updateSetupAddress();
  if (changed && ['campaign-atlas','restart','about','menu','economy','retirement'].includes(kind)) dialog.querySelector('.modal-body').scrollTop=0;
  if (changed) dialog.querySelector('.modal-title')?.focus({preventScroll:setupPageVisible()});
}
function dismissDialog() {
  if (modal === 'multiplayer' && pending) return;
  if (setupPageVisible()) goHome(true);
  else close();
}
function close() {
  modal = '';
  errorMessage = '';
  if (dialog?.open) dialog.close();
}

const button = (action, label, kind = 'secondary', disabled = false) =>
  `<button type="button" class="modal-${kind}" data-act="${action}"${disabled ? ' disabled' : ''}>${label}</button>`;
const muted = text => `<p class="modal-muted">${text}</p>`;
const desc = text => `<p class="modal-copy">${text}</p>`;
const row = (title, subtitle, value = '', body='') =>
  `<li class="modal-row"><div><strong>${title}</strong>${subtitle ? `<small>${subtitle}</small>` : ''}${body}</div>${value ? `<span class="modal-number">${value}</span>` : ''}</li>`;
const list = items => `<ul class="modal-list">${items.join('')}</ul>`;
const actions = (...items) => `<div class="modal-actions">${items.join('')}</div>`;
const seatFaction = seat => getState()?.players[seat]?.faction ?? seat;
const factionMark = seat => `<i aria-hidden="true" class="modal-faction" style="background:${FACTIONS[seatFaction(seat)].color};display:inline-block;width:.55rem;height:.55rem;border-radius:50%;margin-right:.55rem"></i>`;

// Old campaigns store a sentence alongside the structured order. Match the old
// sentence patterns only, so names in a player's language stay exactly as entered.
const oldUnits = {开拓者:UNIT_TYPES.settler.name, 建设者:UNIT_TYPES.builder.name, 民兵:UNIT_TYPES.melee.name, 游骑兵:UNIT_TYPES.ranged.name};
const products = {...UNIT_TYPES, ...BUILDINGS, ...IMPROVEMENTS};
const oldFactions = ['加州共和国', '太平洋联盟', '山谷联盟', '阿罗约同盟'];

function eventText(entry) {
  if (!entry) return '';
  const siteEvent=siteEventText(getState(),entry,getLanguage());if(siteEvent)return siteEvent;
  if(entry.type==='raze' || (entry.type==='capture' && entry.from!=null)){
    const lang=getLanguage(), map=getMap(getState()), district=map.byId[entry.tile]?.name;
    const city=entry.cityName && entry.cityName!==district ? entry.cityName : translate(district||entry.tile,lang);
    const viewer=spectating()?null:currentSeat();
    return cityTransferText(getState(),entry,viewer,lang,city,cityLosses) || entry.text;
  }
  const text = formationLogText(entry.text);
  if (!/[\u3400-\u9fff]/.test(text)) return text;
  const faction = FACTION_NAMES[seatFaction(entry.seat)] || 'A faction';
  const oldFaction = oldFactions[seatFaction(entry.seat)];
  const item = products[entry.item]?.name;
  let match;
  switch (entry.type) {
    case 'start':
      if (text === '各阵营已经就位，战役开始。' || text === '战役开始。' || text === '洛杉矶战役开始。') return 'The campaign has begun.';
      break;
    case 'end':
      if (text === oldFaction + '结束了回合。') return faction + ' ended its turn.';
      break;
    case 'develop':
    case 'claim':
    case 'contest': {
      const [zh,en] = {develop:['开发了','developed'], claim:['将领地扩张至','claimed'], contest:['夺取了','took control of']}[entry.type];
      const prefix = oldFaction + zh + ' ';
      if (text.startsWith(prefix) && text.endsWith('。')) return faction + ' ' + en + ' ' + text.slice(prefix.length,-1) + '.';
      break;
    }
    case 'found':
      if (text.startsWith(oldFaction + ' 在 ') && text.endsWith(' 建立了新城。')) {
        const city = text.slice((oldFaction + ' 在 ').length, -' 建立了新城。'.length);
        return faction + ' founded ' + city + '.';
      }
      break;
    case 'move':
      match = text.match(/^(开拓者|建设者|民兵|游骑兵)移动到 ([\s\S]+)。$/);
      if (match) return oldUnits[match[1]] + ' moved to ' + match[2] + '.';
      break;
    case 'produce':
    case 'complete':
      match = text.match(/^([\s\S]+) (开始生产|已完成生产：)(?:开拓者|建设者|民兵|游骑兵|粮仓|工坊|纪念碑|城墙)。$/);
      if (match && item) return match[1] + (entry.type === 'produce' ? ' started production of ' : ' completed ') + item + '.';
      break;
    case 'improve':
      match = text.match(/^建设者在 ([\s\S]+) 建成了(?:农场|矿场)。$/);
      if (match && item) return 'A builder completed a ' + item.toLowerCase() + ' in ' + match[1] + '.';
      break;
    case 'attack': {
      match = text.match(/^(开拓者|建设者|民兵|游骑兵)([\s\S]+)，造成 (\d+) 点伤害。$/);
      if (!match) break;
      const attacker = oldUnits[match[1]], order = match[2], damage = match[3];
      if (order.startsWith('占领了 ')) return attacker + ' captured ' + order.slice(4) + ', dealing ' + damage + ' damage.';
      if (order.startsWith('攻击了 ')) return attacker + ' dealt ' + damage + ' damage to ' + order.slice(4) + '.';
      const field = order.match(/^在 ([\s\S]+) 攻击了(开拓者|建设者|民兵|游骑兵)$/);
      if (field) return attacker + ' dealt ' + damage + ' damage to the enemy ' + oldUnits[field[2]] + ' in ' + field[1] + '.';
      break;
    }
    case 'finish': {
      match = text.match(/^(.+?) (占领了所有初始首府。|以 (\d+) 分(并列)?获胜。)$/);
      if (!match) break;
      const names = match[1].split('、').map(name => FACTION_NAMES[oldFactions.indexOf(name)]);
      if (!names.every(Boolean)) break;
      if (!match[3]) return names.join(' and ') + ' captured every original capital.';
      return names.join(' and ') + (names.length > 1 ? ' shared victory with ' : ' won with ') + match[3] + ' points.';
    }
  }
  return text;
}

function countdownLabel(milliseconds) {
  const seconds=Math.max(0,Math.ceil(milliseconds/1000));
  if(seconds===0)return translate('Starting…');
  return getLanguage()==='zh-CN' ? seconds+' 秒后开始战役' : 'Campaign starts in '+seconds+(seconds===1?' second':' seconds');
}
function updateLobbyClock() {
  clearTimeout(lobbyClockTimer);
  if(mode!=='online' || room?.phase!=='lobby' || lobbyStartAt===null || modal!=='multiplayer')return;
  const remaining=lobbyStartAt-Date.now();
  const label=dialog?.querySelector('[data-start-clock]');
  if(label)label.textContent=countdownLabel(remaining);
  if(remaining>0)lobbyClockTimer=setTimeout(updateLobbyClock,(remaining-1)%1000+1);
}
function isRoomHost() {
  return room.isHost ?? (room.you!=null && room.you===room.host);
}
function canReadyFromGallery() {
  return room?.phase==='lobby' && room.hostSpectatorRequired && isRoomHost() && spectating() &&
    room.spectators.some(s=>s.id===room.spectatorSeat && s.host && s.enabled && s.occupied);
}
function computerHostInstruction() {
  if(!isRoomHost())return 'Waiting for the host to take a spectator seat and ready up.';
  if(canReadyFromGallery())return 'Choose Ready up to start the eight-second countdown.';
  if(room.spectators.some(s=>s.enabled && !s.occupied))return 'Take a spectator seat below, then choose Ready up.';
  return room.spectators.every(s=>s.enabled) ? 'Both spectator seats are occupied. Ask a viewer to release a seat.' :
    'Open a spectator seat below, then take the seat and ready up.';
}
function lobbyPreparation() {
  const ready=room.players.filter(p=>p.ready && !p.open);
  const player=room.players.find(p=>p.id===room.you);
  const myReady=player?.ready ?? (canReadyFromGallery()?room.hostSpectatorReady:null);
  const control=myReady!=null ? button(myReady?'cancel-ready':'ready-up',myReady?'Cancel ready':'Ready up',myReady?'secondary':'primary',pending):'';
  const startNow=isRoomHost() ? '<button type="button" class="modal-primary" data-act="start"'+(pending || !room.canStart?' disabled':'')+' aria-describedby="lobby-start-status">Start now</button>':'';
  const required=Math.max(2,room.players.length);
  const summary='<strong><span>'+(room.hostSpectatorRequired?'Computers ready':'Players ready')+'</span> · '+ready.length+' / '+required+'</strong>';
  const missing=[
    ['Open human seats',required-room.players.length+room.players.filter(p=>p.open && p.controller!=='agent').length],
    ['Agents to connect',room.players.filter(p=>p.open && p.controller==='agent').length],
    ['Players not ready',room.players.filter(p=>!p.open && !p.ready).length]
  ].filter(([,count])=>count>0);
  const reasons=missing.map(([label,count])=>'<span><span>'+label+'</span> · '+count+'</span>').join('');
  let status;
  if(lobbyStartAt!==null)status='<strong role="timer" data-start-clock translate="no">'+countdownLabel(lobbyStartAt-Date.now())+'</strong>';
  else if(room.hostSpectatorRequired)status='<span>'+computerHostInstruction()+'</span>';
  else status=(reasons?'<div class="lobby-start-blockers">'+reasons+'</div>':'')+'<span>The game starts automatically eight seconds after everyone is ready.</span>';
  const controls=(startNow || control) ? '<div class="lobby-ready-actions">'+startNow+control+'</div>':'';
  return '<section class="lobby-preparation">'+summary+controls+'<div id="lobby-start-status">'+status+'</div></section>';
}
function seatReadiness(seat) {
  const state=seat.open?'open':seat.ready?'ready':'waiting';
  const label=seat.open?'Seat open':seat.ready?'Ready':'Not ready';
  return '<span class="seat-readiness" data-readiness="'+state+'">'+label+'</span>';
}
function agentInvitations(players,code,readyCheck) {
  const agents=players.filter(p=>p.controller==='agent');
  if(!agents.length)return '';
  const origin=configuredApiOrigin() || location.origin;
  const server=origin==='https://angel-basin-civilization.gifteddream3.chatgpt.site'?'':" --server '"+new URL(origin).origin.replaceAll("'","'\\''")+"'";
  const commands=agents.map((_,i)=>{
    const command='node scripts/room-agent.mjs '+code+' --name Agent-'+String.fromCharCode(65+i)+server;
    return '<div><pre translate="no" tabindex="0">'+escapeHTML(command)+'</pre><button type="button" class="modal-secondary" data-act="copy-agent">Copy command</button></div>';
  }).join('');
  const instructions=readyCheck?'From the game repository, run one command on each computer. The agent runner marks its seat ready when it connects.':'From the game repository, run one command on each computer. Start the campaign when all players have joined.';
  return '<section class="agent-invite"><h3>Connect external agents</h3><p class="room-rule">'+instructions+'</p>'+commands+
    '<a href="https://github.com/WanZhengyan/California-Coast/blob/main/AGENTS-PLAY.md" target="_blank" rel="noopener">Agent setup guide</a></section>';
}
function roomSeatPicker() {
  if(!room.unifiedLobby || (room.phase!=='lobby' && room.you!=null))return '';
  const lobby=room.phase==='lobby';
  const seated=room.you!=null || spectating();
  const choices=[];
  function seatChoice(role,id,team) {
    const label=role==='player' ? (seated?'Switch to player seat':'Play in seat') : (seated?'Switch to spectator seat':'Watch from seat');
    const teamName=Number.isInteger(team)?' · '+teamLabel(team):'';
    return button('seat-'+role+'-'+id,label+' '+(id+1)+teamName,'secondary',pending);
  }
  if(lobby){
    for(const p of room.players){
      if(p.open && !p.bot && p.controller!=='agent')choices.push(seatChoice('player',p.id,p.team));
    }
    if(room.you==null && Number.isInteger(room.nextOpenSeat))choices.push(seatChoice('player',room.nextOpenSeat));
  }
  for(const s of room.spectators || []){
    if(s.enabled && !s.occupied)choices.push(seatChoice('spectator',s.id));
  }
  const configureGallery=lobby && room.hostSpectatorRequired && isRoomHost();
  const heading=seated?'Change your seat':'Choose your seat';
  let current;
  if(room.you!=null)current='Playing in seat '+(room.you+1);
  else if(spectating())current='Watching from seat '+(room.spectatorSeat+1);
  else current=isRoomHost()?'Hosting from the lobby':'In the lobby';
  const empty=seated?'No other seats are open.':lobby?'There are no open seats. You can wait in the lobby.':'There are no open spectator seats. You can wait in the lobby.';
  return '<section class="lobby-seat-picker" aria-labelledby="lobby-seat-heading"><div class="lobby-seat-heading"><div><h3 id="lobby-seat-heading">'+heading+'</h3><p>'+current+'</p></div>'+
    (seated?button('seat-visitor','Release seat','secondary',pending):'')+'</div>'+
    (choices.length?'<div class="lobby-seat-choices">'+choices.join('')+'</div>':configureGallery?'':muted(empty))+
    (configureGallery?gallerySettings():'')+'</section>';
}
function gallerySettings() {
  return spectatorSeatFields(room.spectators.map(s=>s.enabled),pending,spectating()?room.spectatorSeat:null)+
    (room.spectators.some(s=>s.occupied && !s.host)?muted(room.unifiedLobby?'Closing an occupied spectator seat returns its viewer to the lobby.':'Closing an occupied spectator seat disconnects its viewer.'):'');
}
function spectatorRoster(host) {
  if(!room.spectators)return '';
  const seats=room.spectators;
  const lines=seats.filter(s=>s.enabled).map(s=>row('<span>Spectator seat '+(s.id+1)+'</span>',
    s.occupied?'<span translate="no">'+escapeHTML(s.name)+'</span>':'<span>Open spectator seat</span>',
    (spectating() && room.spectatorSeat===s.id?'<span>You</span>':'')+(s.host?' <span>Host</span>':'')+
    (room.phase==='lobby' && room.hostSpectatorRequired && s.host?' '+seatReadiness({ready:room.hostSpectatorReady}):'')));
  const settingsHere=host && !(room.unifiedLobby && room.phase==='lobby' && room.hostSpectatorRequired);
  return '<section class="lobby-seats">'+(settingsHere ? gallerySettings() : lines.length?'<h3>Spectator seats</h3>':'')+(lines.length?list(lines):'')+'</section>';
}
function multiplayerContent() {
  if (room && mode === 'online') {
    const lobby = room.phase === 'lobby';
    const host = isRoomHost();
    const roster = room.players.map(p => {
      const name=p.open ? (p.controller==='agent'?'<span>Waiting for agent</span>':'<span>Waiting for player</span>') : p.bot ? '<span>Computer</span> '+(p.id+1) : '<span translate="no">'+escapeHTML(p.name)+'</span>';
      const attributes=[room.configured && 'Seat '+(p.id+1),room.configured && teamLabel(p.team),p.controller==='agent' && 'External agent',p.bot && difficultyLabel(p.difficulty || 'normal'),room.game && FACTION_NAMES[seatFaction(p.id)]].filter(Boolean);
      const canChoose=lobby && room.victoryMode && (p.id===room.you || (host && p.bot));
      if(lobby && room.victoryMode && !p.open && !canChoose) attributes.push(civilizationName(p.civilization));
      const badge=lobby && room.readyCheck ? seatReadiness(p) : '';
      const pick=canChoose ? civilizationPicker('lobby-civilization-'+p.id,p.civilization,room.players.map(other=>other.civilization),pending):'';
      return row((room.game ? factionMark(p.id) : '')+name,attributes.map(word=>'<span>'+escapeHTML(word)+'</span>').join(' · ') || 'Civilization drawn at start',
        [p.id===room.host && 'Host',p.id===room.you && 'You',teamMemberStatus(room.game,p.id),room.configured && !lobby && !room.game?.teamPhase && p.id===room.game?.firstSeat && 'Drew first turn'].filter(Boolean).map(word=>'<span>'+word+'</span>').concat(badge?[badge]:[]).join(' · '),pick);
    });
    const roomCode = `<div class="modal-room"><span class="modal-muted">Room code</span><strong class="modal-code" translate="no">${escapeHTML(room.code)}</strong></div>`;
    const invitations=actions(button('copy', 'Copy invite link'), button('show-link', inviteOpen ? 'Hide link' : 'Show link'),room.spectators?.some(s=>s.enabled)?button('copy-watch','Copy spectator link'):'') +
      (inviteOpen ? `<label class="modal-field"><span>${inviteOpen==='watch'?'Spectator link':'Invite link'}</span><input class="modal-input" data-invite-link readonly value="${escapeHTML(roomURL(room.code,inviteOpen==='watch'))}"></label>` : '');
    const ready=room.canStart ?? room.players.length>=2;
    const status = lobby
      ? host ? (ready ? 'All required seats are ready.' : room.players.some(p=>p.controller==='agent') ? 'Waiting for all players and agents to join.' : room.configured ? 'Invite a friend to each open human seat before starting.' : 'Send the invite link to a friend. Two players can start a campaign.')
             : spectating() ? 'You are watching. The host will start the campaign.' : 'You have a seat. The host will start the campaign.'
      : room.phase === 'finished' ? 'This campaign has ended.' : 'Campaign in progress.';
    const legacyStart=host ? button('start',pending?'Starting…':'Start campaign','primary',pending || !ready) : '';
    const preparation=lobby ? (room.readyCheck?lobbyPreparation():legacyStart+muted(status)) : '';
    const footer=room.game ? button('back','Return to map','primary') : '';
    const about=spectating() ? '<a class="modal-secondary" href="./game.html?setup=about" target="_blank" rel="noopener">'+
      (getLanguage()==='zh-CN'?'关于':'About')+'</a>' : '';
    const target=room.victoryMode ? muted('<span>Victory conditions</span> · <strong>'+modeLabels[room.victoryMode]+'</strong>') : room.configured ? muted('<span>Legacy civic rules</span> · '+'<span>Team civic target</span> · '+getScoreTarget(room.game || {teams:room.players.map(p=>p.team)})) : '';
    const teamHelp=room.game?.teamPhase && room.phase==='playing' ? muted('Allies act together. Mark ready when you finish. You can resume your turn while an ally is still playing. Once all allies are ready, the team collects its yields and play passes to the next team.') : '';
    const playerList=(room.unifiedLobby?'<h3>Playing seats</h3>':'')+list(roster);
    const release=!room.unifiedLobby && spectating() && !host?button('leave-watch','Leave spectator seat','secondary',pending):'';
    return { title: lobby || !room.game ? 'Room lobby' : 'Your room', kicker: 'Multiplayer', body:
      roomCode+preparation+roomSeatPicker()+invitations+playerList+spectatorRoster(host)+release+
      muted(campaignSummary(room.game ? getMap(room.game) : getMap(room.mapId,room.mapSize),room.mapSize,room.waterLayout))+target+
      (lobby && host?agentInvitations(room.players,room.code,room.readyCheck):'')+(lobby && room.victoryMode?compareCivilizations():'')+teamHelp+
      (lobby?'':muted(status))+actions(footer,about,button('title-screen','Return to website','secondary',pending)) };
  }
  const watching=roomTab==='watch', joining=roomTab!=='create';
  const disabled = pending ? ' disabled' : '';
  const codeField = joining ? `<label class="modal-field">Room code<input class="modal-input" type="text" name="code" aria-label="Room code or invite link" placeholder="Room code or invite link" autocomplete="off" spellcheck="false" autocapitalize="characters" maxlength="2048" value="${escapeHTML(joinCode)}" required${disabled}></label>` : '';
  const tabs = `<div class="modal-tabs" role="tablist" aria-label="Room options">${['create','join'].map(t =>
    `<button type="button" class="modal-tab" role="tab" aria-selected="${joining ? t==='join' : t==='create'}" data-act="tab-${t}"${disabled}>${t==='create'?'Create room':'Join room'}</button>`).join('')}</div>`;
  const playerField = `<label class="modal-field"><span>${watching ? 'Spectator name' : 'Your name'}</span><input class="modal-input" type="text" name="name" placeholder="Your name" maxlength="24" autocomplete="nickname" value="${escapeHTML(formName)}" required${disabled}></label>`;
  return { kicker: 'Multiplayer', title: watching?'Watch room':joining ? 'Join room' : 'Create room', body: tabs +
    desc(watching?'Enter the room code to watch the full map from an open spectator seat.':joining ? 'Enter a room code or invitation link, then choose a seat in the lobby.' : 'Set up the playing and spectator seats. After creating the room, you can choose a seat or stay in the lobby as host.') +
    `<form class="modal-form" data-room-form>${joining ? playerField+codeField : playerField+campaignPicker(pending)+roomSetupFields(roomSetup,pending)+modePicker('roomVictoryMode',roomVictoryMode,false,pending)}<button class="modal-primary" type="submit"${disabled || (!joining && !validRoomTeams(roomSetup) ? ' disabled' : '')}>${pending ? 'Connecting…' : watching?'Watch room':joining ? 'Join room' : 'Create room'}</button></form>` };
}

function campaignPicker(disabled=false) {
  return mapPicker(selectedMap,disabled,selectedSize,selectedWaterLayout) + waterLayoutPicker(selectedMap,selectedWaterLayout,disabled) + sizePicker(selectedMap,selectedSize,disabled);
}

function campaignSummary(map,size,layout) {
  const adjusted=map.mapSize!==(size || 'standard') ? ' · <span>Playing on</span> <span>'+sizeName(map.mapSize)+'</span>' : '';
  return `<span>${escapeHTML(map.name)}</span> · <span>${sizeName(size)}</span>${adjusted} · <span>${waterLayoutName(map.id,layout)}</span> · ${map.tiles.length} <span>playable hexes</span>`;
}

function soloSettingsSummary(rivals,victory,difficulty,legacyTarget) {
  return `<span>Computer opponents</span> ${rivals}${rivals ? ' · <span>'+difficultyLabel(difficulty)+'</span>' : ''} · ${victory?'<span>'+modeLabels[victory]+'</span>':'<span>Legacy civic rules</span> · '+legacyTarget+' <span>civic points</span>'}`;
}

function savedCampaignCard(saved,resumable,action='load-region') {
  if (!saved) return '';
  const locality = campaignSummary(getMap(saved),saved.mapSize,saved.waterLayout);
  const settings = soloSettingsSummary(saved.players.length-1,saved.victoryMode,saved.difficulty,getScoreTarget(saved));
  const oldCoastline = saved.mapShape !== 'regional' ? muted('This save uses the original map. Start a new campaign here to play the regional coastline.') : '';
  const title=saved.mapId==='catalina' ? 'Four-island Catalina save' : 'Saved campaign';
  return '<section class="solo-save-card"><div class="solo-save-heading"><h3>'+title+'</h3>'+
    (resumable ? button(action,'Resume campaign') : '')+'</div>'+muted(locality)+
    '<p><span>Round '+escapeHTML(saved.round)+'</span> · '+settings+'</p>'+oldCoastline+'</section>';
}

const guideSections = {
  start: {label:'First turn', entries:[
    ['Choose your first city site', 'You begin with a settler. Found your capital here or explore first. Each computer starts with 1 city on Easy, 3 on Normal or 5 on Hard. All cities use the same growth and production rules.'],
    ['Found a city', 'With movement remaining, a settler can found a city on neutral land at least four hexes from any city. Choose Found capital for your first city or Found city for a later settlement. Nearby open land joins your territory.'],
    ['Train your next settler', 'Use your starting settler to found a city and a scout to explore. A new city has 3 housing spaces. A Granary adds 2 more, enough to grow to 5 residents and train or buy a settler. One resident leaves on deployment. If the city falls below 5, training pauses and its progress is saved.'],
    ['Read city markers', 'City markers use the owner’s color. A crown marks the first capital and stays with that city after capture. The green hex beside your city name estimates turns to the next district at its current population. Select the city to see the target and expansion progress. Zoom in when names overlap.'],
    ['Read territory borders', 'At the edge of neutral land, a solid line has a colored band on the owned side. Where two civilizations meet, a dashed line separates their colored bands. Open Layers to see both symbols.'],
    ['Explore the fog', state=>!state || state.researchPace===2
      ? 'Units normally see two hexes. Celestial Navigation gives ships and fishing crews a third ring of sight. Dark tiles are uncharted. Shaded tiles show remembered terrain and hide enemy units.'
      : 'Each unit sees two hexes in every direction. Dark tiles are uncharted. Shaded tiles keep the terrain you explored, but enemies there are hidden.'],
    ['Survey for deposits', 'Resources are hidden at the start. Choose Survey resources on your settler to spend one movement point and reveal deposits in sight. Founding your first city also unlocks surveying. Round icons mark surveyed deposits, even after construction. Zoom out to see colored dots. Use Layers → Resource icons to hide them.'],
    ['Choose your map', 'Choose among Los Angeles, San Francisco Bay, San Diego and the eight Channel Islands of California. Each region, map size and water layout has its own solo save. Choose a civilization, a victory condition and up to seven opponents. In a multiplayer room, the host chooses the map for everyone.'],
    ['Give your capital a project', 'Open Cities in the Empire roster, select your capital and choose production. Your cities add food and production when you end your turn.'],
    ['Choose research', 'Open Technology and Civics beside the map. Choose a project in each council. Once you found your first city, your faction earns science and culture separately every turn.'],
    ['Fund a government program', 'In Civics, open Government policy. Municipal Charter unlocks Public lectures. Public Works unlocks Public contracts. Compare the gain with the cost in each city, then ratify a program. Select Full tree to see which civics unlock future policies and universities.'],
    ['Plan your turn', 'Each turn you have two border orders. Choose an unclaimed tile in sight, next to your land and within five hexes of one of your city centers. Its panel shows the price in gold and influence.']
  ]},
  influence: {label:'Influence', entries:[]},
  city: {label:'City growth', entries:[
    ['Build beside a natural wonder', 'Find a landmark in the Wonders journal to see its project and the technology or civic it needs. Open a nearby city’s production menu and choose an empty tile belonging to that city, within two hexes of its center and next to the landmark. The project earns its listed yields each turn.'],
    ['Food and production', 'Each citizen eats two food every turn. Cities store surplus harvest for new citizens. A deficit uses the food reserve first. If it runs out, the city loses one citizen. Its founding household stays. Production advances the city queue.'],
    ['Water access', 'To grow from one resident to two, a city needs 6 stored food beside a river or lake, 8 on the coast or beside the sea, or 10 inland. Fresh water takes priority. Each additional resident raises the next target by 2 food.'],
    ['Grow city borders', 'Each resident adds one border point per turn. Land Surveying adds 1 and County Federation adds 2 in each city. The next parcel needs more points as the city expands or your era advances. Select the city to see its next parcel and growth timer. The parcel must be visible, connected through this city’s own land and within five hexes of its center.'],
    ['Improve nearby land', 'A builder has three charges. Work a land tile within two connected steps of its own city center. Match the improvement to the deposit. Grain needs a farm, citrus an orchard, timber a lumber camp, stone a quarry, and iron a mine.'],
    ['Use stored goods', 'Each connected, improved deposit adds one good to your stockpile at the end of your turn. Open the Supply ledger to sell two matching goods for five capital or send them to one of your cities. You can make one shipment per turn.'],
    ['Plan housing', 'A new city has room for three citizens. A granary adds two places. Public Works unlocks residential quarters, which add three. A full city keeps one growth reserve and can grow after more housing opens. Choose a housing investment in the citizen panel.'],
    ['Assign citizens', 'Select your city and open Manage citizens. Food, industry and science priorities change which controlled districts are worked. Each citizen works one district or a specialist job in town. The same district cannot support two cities.'],
    ['Choose a construction tile', 'Choose a building in City production, then select one of the outlined map tiles and confirm. Municipal buildings can share the city center. Campuses need their own empty parcel. A harbor reserves a shore berth.'],
    ['Build a world wonder', 'Open the Wonders journal to see which wonders your region offers. Each entry lists its council unlock, eligible land and harvest bonuses. Multiple cities can commission the same wonder. The first city to finish keeps it, and rivals recover their construction deposits.'],
    ['Change production or buy', 'Switching projects keeps your invested production. Gold finishes the remaining share of a project at its current price. The standard rates are 4, 8, 14 and 22 gold across the eras. Industrial facilities and the Research Laboratory have longer construction schedules. For example, half of a 68-point laboratory costs half of its full gold price. An Integrated Defense Grid costs 16 gold per remaining point. Each additional city raises building and wonder costs by 10%. Wonders and scenic works require city production. Pillaged sites use a separate repair rate.'],
    ['Choose a building', 'Build a Granary for food or a Monument for influence from the start. Research Workshop Engineering for a Workshop, Land Surveying for a Shop or Topographic Mapping for an Academy. Each city can build one of each.'],
    ['Make room for recruits', 'Each tile holds one friendly combat unit and one civilian. Select either miniature or its name in the tile panel. To buy a combat unit, first move the military garrison out of the city center. Buying a combat ship also requires a free combat slot at the harbor. Training takes production and can deploy into an adjacent eligible tile.'],
    ['Establish a nature preserve', 'Open City production and choose Nature preserves after learning the listed technology or civic. Select a highlighted parcel belonging to that city. Each preserve can be completed once worldwide.']
  ]},
  formations: {label:'Unit handbook'},
  battle: {label:'Field tactics', entries:[
    ['Train a scout', 'Train a Scout after founding a city. It has three movement points to a Militia unit’s two. Move again after revealing new ground. Topographic Mapping makes foothills cost only one point for scouts and light cavalry.'],
    ['Choose a frontier formation', 'Trail skirmishers cross woods and hills for one movement point. Pike Guards make poor targets for cavalry and gain a bonus when attacking light cavalry.'],
    ['Fire a city battery', 'Each era unlocks its own city center defenses through research. Build the current defenses directly, or upgrade older walls for the difference in production. Modern fortifications fire once per round within two hexes. The integrated defense grid reaches three. Select Fire city battery and choose a highlighted field force.'],
    ['Support an assault', 'Siege Engineers attack city walls directly, including in garrisoned cities. An adjacent friendly Signal Corps adds 8 damage against rival civilizations.'],
    ['Read the terrain', 'Check the selected unit’s movement allowance. Land units spend one point on coast, lowlands or urban land and two in woodland or foothills. Ships travel on open water. Occupied hexes block movement.'],
    ['Preview an attack', 'Select a military unit and click a highlighted enemy. The combat forecast shows the damage and possible losses. Choose Confirm attack to commit, or return to the map to reconsider. An attack spends the unit’s remaining movement.'],
    ['Occupied cities', 'After occupying a city, choose its fate before giving other orders. Keeping an undisputed city halves its population, rounded down to at least one. Retaking a disputed city preserves its population and land. Every transfer starts at 1 HP and pauses healing for three owner harvests. From the fourth harvest, the city repairs up to 20 HP each harvest.'],
    ['Read a resource tile', 'Select a surveyed resource on the map. Its improvement preview shows the food, production or gold supplied each harvest, plus the stored resource. A connected improvement supplies the city without a citizen. A citizen assigned to that tile also earns its terrain yields.'],
    ['Pillage and repair', 'Move a combat unit onto an enemy installation during war to pillage it for gold. This spends its remaining movement and stops the site’s benefits. The owning city can repair the site with production or pay gold immediately. First clear any hostile unit from the site.'],
    ['Take a city', 'Each time a city loses HP, every unit inside takes 25% of the loss, rounded to the nearest point. At 0 HP, attack survivors directly. Move a combat unit into the cleared city to capture it. A surviving melee attacker can enter on the final blow. Ranged units must move in separately. Scouts can fight and enter at 0 HP. Entry uses all remaining movement.'],
    advancementGuide,
    ['Repel a raid', 'A lookout near an established city may return to its camp. Intercept it before it reports, or attack the camp before the party leaves two rounds later. A military defender within one hex of the city, or city walls, repels the raid. Raiders leave civilian units alone.'],
    ['Clear a camp', 'Watch for tan tents with a red pennant. A lookout marks an active camp nearby. Select a military unit and preview the attack. Ranged units weaken a camp; a surviving close-combat unit can clear it and earn 12 capital.'],
    recoveryGuide
  ]},
  universities: {label:'Wonders', entries:[
    ['Charter a university', 'Municipal Charter unlocks UCLA. Workshop Engineering unlocks Stanford University, Park Conservancies unlocks UC Berkeley, and Steam Power unlocks Caltech. Choose a city and open University wonders in its production menu.'],
    ['Survey the campus', 'Choose an empty land tile in your territory within two hexes of the host city. Deposits, improvements, city centers and reserved sites are protected. A matching terrain grants one additional point in the listed specialty every turn.'],
    ['Compete for a charter', 'Pay the charter fee and assign city production. The first campus of its kind to open wins the charter for this world. A competing city stops work and recovers its fee. Its spent production is lost.'],
    ['Read the opening report', 'A completed campus appears on the map. Select the campus tile to inspect its effect. Capturing its host city transfers the campus with the city.']
  ]},
  coast: {label:'At sea', entries:[
    ['Choose a harbor site', 'Found on the shore or connect a city to your own coast within two hexes. Choose Harbor in city production. The harbor reserves an adjacent water hex and earns capital.'],
    fishingGuide,
    freightGuide,
    voyageGuide,
    inlandGuide,
    ['Choose a warship', 'An ironclad moves three hexes and excels at coastal sieges. An escort destroyer moves four hexes and deals extra damage to armed ships. Both launch from a shipyard.'],
    ['Launch a fleet', 'A harbor trains Revenue cutters. Research Steam Power to unlock the Shipyard, then build one to train Steam frigates. Warships can capture an empty city at 0 HP by sailing into its center if the route is navigable.']
  ]},
  research: {label:'Research & victory', entries:[
    ['Choose a specialization', state=>!state || state.researchPace===2
      ? 'Follow Steam Power with Industrial Metallurgy and Electrical Engineering to unlock Radio Networks. The other branch of Rocketry runs through District Railways and Motorization.'
      : 'Workshop Engineering opens Steam Power and then Radio Networks. Field Tactics leads to Ballistics. Learn both Steam Power and Ballistics to unlock Motorization and train an Armored Column.'],
    ['Build up science', 'Cities, population and discoveries contribute science. Culture funds a separate civic project at the same time. Switch projects without losing saved points. Surplus science and culture carry over.'],
    ['Choose a civic path', state=>!state || state.researchPace===2
      ? 'Land Registry leads to County Federation, which gives each city 2 more border points per turn. Teachers Colleges and Public Libraries follow. A different branch leads to Park Conservancies.'
      : 'Municipal Charter leads to County Federation for faster natural border growth, or Park Conservancies for terrain bonuses. Completing a project from a later era advances your faction.'],
    ['Win by domination', state=>state?.teams ? 'A team wins immediately when its members collectively hold every original capital.' : 'In a campaign with rivals, control every participating civilization’s original capital to win immediately.'],
    ['Win on civic points', state=>{
      if(state?.teams)return '<span>Living teammates combine their civic points. Compare team totals at the end of the round when a team reaches the target, or after round 30. Tied teams share victory.</span> <strong>Team civic target</strong> · '+getScoreTarget(state);
      if(state?.practice)return 'Reach the civic target to complete practice. At round 30, practice ends with your final score.';
      return `If a faction reaches ${getScoreTarget(state)} civic points, finish the current round and compare scores. The same scoring applies after round ${MAX_ROUNDS}. The highest score wins, and a tie shares victory.`;
    }],
    ['Count civic points', 'Score 2 per district and 2 per landmark. A city earns 3 points and its center adds 1. Each resident adds 1, each finished building adds 2 and each land improvement adds 1. Older districts keep the settlement points they have earned.']
  ]}
};
function guideTopics(chapter, language, state) {
  if(chapter==='formations') {
    return Object.values(ERAS).flatMap(era=>handbookRows(era.id).map(unit=>({
      key:'unit-'+unit.id,title:unit.name,body:unit.note
    })));
  }
  const orders=(chapter==='influence' || !state || state.campaignVariety===1) ? fieldGuideOrders(chapter,language) : [];
  let entries=guideSections[chapter].entries || [];
  if(state && state.campaignVariety!==1)entries=entries.filter(entry=>entry!==freightGuide && entry!==voyageGuide);
  if(chapter==='research' && (!state || state.victoryMode)){
    entries=entries.filter(([title])=>!['Win by domination','Win on civic points'].includes(title));
    if(!state || (!state.practice && state.victoryMode!=='science')) entries.push(['Conquest victory',historicalConquestResult(state)
      ? 'Your side wins by controlling every original capital or by being the last side with a surviving civilization.'
      : 'Your team wins when every opposing civilization is eliminated. A rival that loses its capital stays in the game as long as it has another city or a settler.']);
    if(state?.victoryMode==='conquest' && councilTree(state,'research')[FINAL_SCIENCE_TECH]) entries.push(['Future technologies',
      'Rocketry opens all five Future technologies in Conquest mode. After Interstellar Navigation, the campaign continues until your team eliminates every opposing civilization.']);
    if(!state || state.victoryMode!=='conquest') entries.push(['Science victory',
      state?.phase==='finished' && !state.futureCouncil ? 'Research Rocketry, then complete the Orbital Survey in one city.' :
      '<span>Rocketry opens Orbital Systems for 400 science. Each later discovery costs 50% more than the last. Completing Interstellar Navigation wins for your entire side.</span><ol>'+
      Object.values(FUTURE_TECHS).map(project=>'<li><span>'+project.name+'</span> · '+project.cost+' <span>science</span></li>').join('')+'</ol>']);
  }
  if(chapter==='research' && (!state || councilTree(state,'civic').climateCompacts)){
    entries=[...entries,['Plan future civics',
      '<span>Each Future civic costs 50% more culture than the last. Its new benefit per city doubles in size at each step, counting both yields where two are listed. Your cities keep earlier benefits, including after the fifth civic. The campaign continues.</span><ol>'+
      Object.values(FUTURE_CIVICS).map(civic=>'<li><span>'+civic.name+'</span> · '+civic.cost+' <span>culture</span> · <span>'+civic.description+'</span></li>').join('')+'</ol>']];
  }
  const topics=[...orders, ...entries].map(([title,detail],i)=>({
    key:'topic-'+i, title, body:typeof detail==='function'?detail(state):detail
  }));
  if(chapter==='universities') {
    topics.push(...civilWonderTopics(state));
    for(const site of discoveredNaturalWonders(state)) {
      const item=scenicProjectFor(state,site.id);
      if(!item)continue;
      const work=SCENIC_WORKS[item];
      topics.push({key:'scenic-'+item,title:work.name,inJournal:true,
        body:'<span>'+work.description+'</span> · '+scenicGate(item)+' · <span>'+site.name+'</span> · <span>'+scenicSiteHint+'</span>'});
    }
  }
  if(chapter==='city') {
    const source=state || {researchPace:2,victoryMode:'standard',futureCouncil:1};
    const techs=councilTree(source,'research'),civics=councilTree(source,'civics');
    const name=value=>translate(value,language);
    for(const [item,building] of Object.entries(BUILDINGS)) {
      const gate=building.tech?techs[building.tech]:civics[building.civic];
      if(SCENIC_WORKS[item] || CIVIL_WONDERS[item] || !gate || !(building.yields || item==='workshop' || cityCenterProject(item)))continue;
      const tech=name(gate.name);
      const facility=building.building ? name(BUILDINGS[building.building].name) : '';
      const cost=getConstructionCost(state,state?.intel?.seat ?? state?.turn,item)?.required ?? building.required;
      const requirement=language==='zh-CN'
        ? (building.civic?'通过「':'研究「')+tech+'」'+(facility?'，并在本城建成'+facility:'')+'后可建。需要 '+cost+' 生产力。'
        : (building.civic?'Adopt ':'Research ')+tech+(facility?' and build a '+facility+' in this city':'')+' to unlock. Costs '+cost+' production. ';
      const wall=cityCenterProject(item) ? (language==='zh-CN' ? '仅在该时代可新建。升级旧城防只需补足差额。' :
        'New construction is available only in this era. Upgrading existing defenses costs the difference. ') : '';
      topics.push({key:'building-'+item,title:name(building.name),body:requirement+wall+name(building.description)});
    }
  }
  return topics;
}

export function gameGuideIndex(state) {
  return buildGuideIndex(guideSections,(chapter,language)=>guideTopics(chapter,language,state));
}

function civilWonderTopics(state) {
  const source=state || {researchPace:2,victoryMode:'standard',futureCouncil:1};
  return Object.entries(CIVIL_WONDERS).filter(([,work])=>!state || !work.region || work.region===(state.mapId || 'la')).map(([id,work])=>{
    const gate=councilTree(source,work.tech?'research':'civics')[work.tech || work.civic]?.name;
    const quote=getConstructionCost(state,state?.intel?.seat ?? state?.turn,id) ?? work;
    const facts=[gate && '<span>'+escapeHTML(gate)+'</span>',quote.required+' <span>production</span>',
      '<span>Construction deposit</span> · '+quote.grant+' <span>gold</span>'].filter(Boolean).join(' · ');
    return {key:'civil-'+id,item:id,title:work.name,inJournal:true,
      body:facts+'<br><span>'+escapeHTML(work.siteHint)+'</span><br><span>'+escapeHTML(work.description)+'</span>'};
  });
}

function wonderJournal(state) {
  const discoveries=state ? discoveredNaturalWonders(state) : [];
  const region=getMap(state || 'la');
  const entries=discoveries.map(site=>{
    const label=region.byId[site.tile]?.name;
    const coordinate='('+site.tile.split(',').join(', ')+')';
    const item=scenicProjectFor(state,site.id);
    return '<li class="journal-entry"'+(item?' tabindex="-1" data-guide-target="scenic-'+item+'"':'')+'>'+
      '<img src="'+escapeHTML(naturalWonderArt(site.id))+'" width="72" height="72" alt="">'+
      '<div><strong>'+escapeHTML(site.name)+'</strong><small>'+escapeHTML(site.effect)+'</small>'+
      '<span>'+(label?'<span>'+escapeHTML(label)+'</span> · ':'')+coordinate+'</span>'+scenicProjectDetails(state,item)+'</div>'+
      button('locate-wonder-'+site.id,'Show on map')+'</li>';
  });
  const intro=state && !state.naturalWonderVersion ? 'Start a new campaign to discover natural wonders. This save keeps its original terrain.' :
    'Explore to record natural wonders here. Work a district next to a discovered site to gain its local bonus.';
  const works=civilWonderTopics(state);
  const workList=(heading,group,note='')=>group.length?'<h3 class="journal-heading">'+heading+'</h3>'+note+'<ul class="wonder-journal">'+group.map(work=>
    '<li class="journal-entry" tabindex="-1" data-guide-target="'+work.key+'"><img src="./art/'+work.item+'.webp" width="72" height="72" loading="lazy" alt=""><div><strong>'+
    escapeHTML(work.title)+'</strong><small>'+work.body+'</small></div></li>').join('')+'</ul>':'';
  return workList('Nature preserves',works.filter(work=>CIVIL_WONDERS[work.item].naturePreserve),
    desc('Choose an empty parcel belonging to the city. Deposits and improvements occupy their parcels. Each preserve can be completed once worldwide.'))+
    '<h3 class="journal-heading">Natural wonders</h3>'+desc(intro)+
    (discoveries.some(site=>scenicProjectFor(state,site.id))?muted(scenicSiteHint):'')+
    (entries.length?'<ul class="wonder-journal">'+entries.join('')+'</ul>':'')+
    workList('World wonders',works.filter(work=>!CIVIL_WONDERS[work.item].naturePreserve))+
    '<h3 class="journal-heading">University wonders</h3>';
}
function countLabel(n, singular, plural = singular + 's') {
  return n + ' ' + (n === 1 ? singular : plural);
}
function teamStandings(state){
  const finished=state.phase==='finished', winners=new Set((state.winners||[]).map(seat=>state.teams[seat]));
  const teams=[...new Set(state.teams)].sort((a,b)=>Number(winners.has(b))-Number(winners.has(a)) || a-b);
  const groups=teams.map(team=>{
    const members=state.players.map((player,seat)=>({player,seat})).filter(({seat})=>state.teams[seat]===team);
    const score=finished ? members.reduce((sum,{player})=>sum+(player.eliminated ? 0 : player.score || 0),0) : null;
    const standing=finished?' · <span>'+score+' pts</span>':'';
    const relation=team===state.teams[currentSeat()]?' · <span>Your team</span>':'';
    const rows=members.map(({player,seat})=>{
      const name=player.bot?'<span>Computer</span>':'<span translate="no">'+escapeHTML(player.name)+'</span>';
      const you=seat===currentSeat()?' · <span>You</span>':'';
      const score=finished || seat===currentSeat() ? escapeHTML(player.score ?? getStats(state,seat).score)+' pts' : '';
      return row(factionMark(seat)+'<span>'+FACTION_NAMES[seatFaction(seat)]+'</span>',name+you,score);
    });
    return '<section class="room-team-record"><h3><span>'+teamLabel(team)+'</span>'+relation+standing+'</h3>'+list(rows)+'</section>';
  });
  const result=finished ? desc('<span>'+(winners.size>1?'Shared victory':'Winning team')+'</span> · '+
    [...winners].map(team=>'<span>'+teamLabel(team)+'</span>').join(' · '))+
    muted(({domination:'All original capitals controlled',survival:'Last surviving team',civic:'Team civic points'})[state.victoryReason] || 'Team civic points')
    : muted('<span>Team civic target</span> · '+getScoreTarget(state));
  return {kicker:'Campaign records',title:finished?'Campaign complete':'Team standings',
    body:result+groups.join('')+actions(button('back','Return to map','primary'))};
}
function content() {
  const state = getState();
  if (modal === 'multiplayer') return multiplayerContent();
  if (modal === 'about') {
    const zh=getLanguage()==='zh-CN';
    const statement=zh?'本项目是一款以加州为背景的独立、非官方回合制策略游戏，灵感来自《Sid Meier’s Civilization》系列及 Andrej Karpathy 的 USACiv 项目。':
      'This is an independent, unofficial turn-based strategy game set in California, inspired by the Sid Meier’s Civilization series and Andrej Karpathy’s USACiv project.';
    const affiliation=zh?'本项目与 Firaxis Games、2K、Take-Two Interactive 或 Andrej Karpathy 无隶属、赞助或背书关系。':
      'This project is not affiliated with, sponsored by, or endorsed by Firaxis Games, 2K, Take-Two Interactive, or Andrej Karpathy.';
    const trademarks=zh?'Civilization 和 Sid Meier’s Civilization 为 Take-Two Interactive Software, Inc. 的商标。':
      'Civilization and Sid Meier’s Civilization are trademarks of Take-Two Interactive Software, Inc.';
    const credits=zh?'素材来源与许可证':'Asset sources and licenses';
    const link='<a class="modal-secondary" href="./asset-credits.html#'+(zh?'zh':'en')+'" target="_blank" rel="noopener" aria-label="'+
      credits+(zh?'（在新标签页打开）':' (opens in a new tab)')+'">'+credits+'</a>';
    return {kicker:translate('California Coast'),title:zh?'关于':'About',
      body:'<div translate="no">'+desc(statement)+desc(affiliation)+desc(trademarks)+muted(zh?'与 ChatGPT 共同制作。':'Created with ChatGPT.')+
        '</div>'+actions(link,mode==='home'?'':button('menu',zh?'返回游戏菜单':'Back to game menu'))};
  }
  if (modal==='retirement') {
    const lang=getLanguage(),zh=lang==='zh-CN',seat=currentSeat();
    const u=state.units.find(u=>u.seat===seat && u.id===retirement?.id && u.type===retirement.type);
    const allowed=u && roomSeatTurn(state,seat)==='active' && !pending && !playingBots && !(mode==='online' && (offline || unconfirmedOrder));
    const name=u?escapeHTML(translate(UNIT_TYPES[u.type].name,lang)):'';
    return {kicker:(zh?'金库':'Treasury')+(u?' · '+escapeHTML(u.tile):''),
      title:u?(zh?'退役'+name+'？':'Retire '+name+'?'):(zh?'单位退役':'Unit retirement'),
      body:(u?retirementForecast(state.players[seat],getStats(state,seat).capitalIncome,unitUpkeep(u.type),lang):
        muted(zh?'该单位现已不可用。':'This unit is no longer available.'))+
        actions(button('supplies',zh?'返回金库':'Back to treasury'),allowed?button('confirm-retirement',zh?'确认退役':'Retire this unit','primary'):'')};
  }
  if(modal==='economy'){
    const lang=getLanguage(),zh=lang==='zh-CN',seat=currentSeat();
    const stats=spectating()?null:getStats(state,seat);
    const account=stats && playerEconomicAccount(state,seat,stats);
    return {kicker:zh?'经济':'Economy',title:zh?'经济账目':'Economic account',
      body:economicBreakdown(account,lang,escapeHTML,account && {
        capital:state.players[seat].capital,maintenanceArrears:state.players[seat].maintenanceArrears,
        income:stats.capitalIncome,upkeep:stats.unitMaintenance
      })};
  }
  if (modal === 'trade-market') return {kicker:getLanguage()==='zh-CN'?'经济':'Economy',title:getLanguage()==='zh-CN'?'城际货运市场':'Intercity freight exchange',body:freightExchange(state,currentSeat(),pending || playingBots || (mode==='online' && (offline || !!unconfirmedOrder)),escapeHTML)};
  if(modal==='gazetteer')return gazetteerContent(gazetteer,getLanguage(),mode==='home'?null:state);
  if (modal === 'supplies') return {kicker:'Economy',title:'Supply ledger',body:ledgerBody(state,currentSeat(),getResourceLedger(state,currentSeat()),supplyCity,pending || playingBots || (mode==='online' && (offline || !!unconfirmedOrder)),escapeHTML,getStats(state,currentSeat()))};
  if (modal === 'help') {
    const tabs = `<div class="modal-tabs" role="tablist" aria-label="Field guide chapters">${Object.entries(guideSections).map(([key,section]) =>
      `<button type="button" class="modal-tab" role="tab" aria-selected="${guideTab === key}" data-act="guide-${key}">${section.label}</button>`).join('')}</div>`;
    const guideState=mode==='home'?null:state;
    const influenceLink=guideTab==='influence' && state && mode!=='home'
      ? '<button type="button" class="modal-primary" data-influence-open>'+ (getLanguage()==='zh-CN'?'使用影响力':'Spend influence')+'</button>' : '';
    const resourceKey=guideTab==='start' ? '<details class="guide-resource-key"><summary>'+
      (getLanguage()==='zh-CN'?'辨认地图上的六种资源':'Identify the six map resources')+
      '</summary><img loading="lazy" width="1080" height="642" src="./art/resource-field-guide.webp?asset=abdfc8ce4f7a" alt="'+
      (getLanguage()==='zh-CN'?'谷物、柑橘、木材、石料、铁矿和鱼群的实机地块对照。':'Map tiles showing grain, citrus, timber, stone, iron ore and fish shoals.')+'"></details>' : '';
    const guides=guideTab==='formations' ? armyHandbook(escapeHTML) :
      list(guideTopics(guideTab,getLanguage(),guideState).filter(topic=>!topic.inJournal).map(({title,body,key})=>
        row('<span tabindex="-1" data-guide-target="'+key+'">'+title+'</span>',body,'',title==='Survey for deposits'?resourceKey:'')));
    return {kicker:'Field guide', title:'How to play', body:actions(button('gazetteer',getLanguage()==='zh-CN'?'加州地名志':'California gazetteer'))+guideSearchBox(getLanguage())+'<div data-guide-chapter>'+tabs +
      (influenceLink ? actions(influenceLink) : '') +
      (guideTab==='start' && (!guideState || guideState.civilizationTraits===1) ? compareCivilizations() : '')+
      (guideTab==='universities' ? wonderJournal(guideState) : '')+guides+'</div>' +
      actions(button('back',mode==='home'?'Return to website':'Return to map','primary'))};
  }
  if (modal === 'log') return {
    kicker: 'Campaign records', title: 'Event log',
    body: actions(button('battle-reports',getLanguage()==='zh-CN'?'战报':'Battle reports')) + (state.log.length ? list([...state.log].reverse().map(entry => row(escapeHTML(eventText(entry)),
      'Round ' + escapeHTML(entry.round), Number.isInteger(entry.seat) && FACTIONS[entry.seat] ? factionMark(entry.seat) : ''))) : muted('No events yet.'))
  };
  if (modal === 'standings') {
    if(state.victoryMode) return {kicker:'Campaign records',title:state.phase==='finished'?'Campaign complete':'Victory progress',
      body:victoryPanel(state,currentSeat(),escapeHTML)+actions(button('back','Return to map','primary'))};
    if(state.teams) return teamStandings(state);
    if (state.practice) {
      const finished = state.phase === 'finished';
      const score = state.players[0].score ?? getStats(state,0).score;
      const title = finished ? (state.winners?.includes(0) ? 'Practice goal reached' : 'Practice complete') : 'Faction standings';
      return {kicker:'Campaign records',title,body:
        list([row(factionMark(0)+FACTION_NAMES[seatFaction(0)],'Civic points',escapeHTML(score)+' / '+getScoreTarget(state))])+
        (finished ? '' : desc('Reach the civic target to complete practice. At round 30, practice ends with your final score.'))+
        actions(button('back','Return to map','primary'))};
    }
    const winnersFirst = seat => Number(state.winners?.includes(seat));
    const ranked = state.players.map((p, seat) => ({seat, name:p.name, stats:getStats(state,seat)}))
      .sort((a,b)=>winnersFirst(b.seat)-winnersFirst(a.seat) || b.stats.score-a.stats.score);
    const winners = (state.winners || []).map(seat => FACTION_NAMES[seatFaction(seat)]);
    const label = winners.join(' and ') + (state.victoryReason === 'survival' ? ' is the last civilization standing.' : state.victoryReason === 'domination' ? ' captured every original capital.' : winners.length > 1 ? ' tied on civic points and share victory.' : ' won on civic points.');
    return { kicker: 'Campaign records', title: state.phase === 'finished' ? 'Campaign complete' : 'Faction standings',
      body: desc(state.phase === 'finished' ? label : `Holding every original capital wins immediately. Civic points are compared at the end of the round when a faction reaches ${getScoreTarget(state)}, or after round ${MAX_ROUNDS}.`) +
        list(ranked.map(({seat,name,stats}) => row(factionMark(seat) + FACTION_NAMES[seatFaction(seat)],
          [mode === 'online' && '<span translate="no">'+escapeHTML(name)+'</span>', seat===currentSeat()?countLabel(stats.cities,'city','cities'):'In sight', countLabel(stats.units,'unit'), countLabel(stats.territories,'district')].filter(Boolean).join(' · '), (seat===currentSeat()||state.phase==='finished') ? escapeHTML(state.players[seat].score ?? stats.score)+' pts' : '—'))) +
        actions(button('back','Return to map','primary')) };
  }
  if (modal === 'campaign-atlas') {
    const saved=campaignSave(selectedMap,selectedSize);
    const earlierIslands=selectedMap==='channel-islands' ? ['standard',...CAMPAIGN_SIZES].map(size=>
      savedCampaignCard(campaignSave('catalina',size,'coast'),true,'load-catalina-'+size)).join('') : '';
    const archived=campaignSave(selectedMap,'standard');
    const classic=archived?'<section class="solo-classic-save"><h3>Classic campaign</h3>'+
      muted(campaignSummary(getMap(archived),'standard'))+actions(button('load-classic','Resume classic map'))+'</section>':'';
    return {kicker:translate('California Coast'), title:'Solo game setup',
      body:savedCampaignCard(saved,true)+classic+earlierIslands+'<section class="solo-new-setup"><h3>New campaign settings</h3>'+
        rivalPicker(selectedRivals)+(selectedRivals ? difficultyField(selectedDifficulty) : '')+modePicker('soloVictoryMode',selectedMode,selectedRivals===0)+civilizationPicker('soloCivilization',selectedCivilization)+compareCivilizations()+sizePicker(selectedMap,selectedSize)+
        mapPicker(selectedMap,false,selectedSize,selectedWaterLayout)+waterLayoutPicker(selectedMap,selectedWaterLayout)+actions(button('start-configured',saved?'Start new campaign':'Start campaign','primary'))+
        '</section>'};
  }
  if (modal === 'restart-tutorial') return {kicker:'New player tutorial',title:'Restart the tutorial?',
    body:desc('Restarting replaces your tutorial progress. You will start in East Los Angeles with one Easy computer rival.')+
      actions(button('back','Return to map'),button('confirm-tutorial','Restart tutorial','primary'))};
  if (modal === 'restart') return {kicker:'Solo campaign', title:'Replace saved campaign?',
    body:savedCampaignCard(campaignSave(selectedMap,selectedSize),false)+
      '<section class="solo-new-setup"><h3>New campaign settings</h3>'+muted(campaignSummary(getMap(selectedMap,selectedSize),selectedSize,selectedWaterLayout))+
      muted(soloSettingsSummary(selectedRivals,selectedMode,selectedDifficulty)+' · <span>'+civilizationName(selectedCivilization)+'</span>')+'</section>'+
      desc('Starting over replaces the solo save for this region, size and water layout.')+
      actions(button('campaign-atlas','Edit settings'),button('restart','Replace and start','primary'))};
  return {kicker:translate('California Coast'), title:'Game menu', body:actions(
    button('multiplayer', room ? 'Multiplayer room' : 'Play with friends', 'primary'),button('standings',state?.victoryMode?'Victory progress':'Faction standings'),button('log','Event log'),
    state?.phase==='playing' ? button('advisors',getLanguage()==='zh-CN'?'顾问团':'Advisors') : '',
    button('help','Field guide'), button('about',getLanguage()==='zh-CN'?'关于':'About'), button('gazetteer',getLanguage()==='zh-CN'?'加州地名志':'California gazetteer'), button('supplies','Supply ledger'), mode==='solo' && tutorial ? button('restart-tutorial','Restart tutorial') : '', button('title-screen','Return to website'), mode === 'solo' ? button('campaign-atlas','Solo game setup') : button('to-solo','Return to solo'))};
}

function drawDialog() {
  if (!modal || !dialog) return;
  const scrolled = dialog.querySelector('.modal-body')?.scrollTop || 0;
  const openEconomicSections=modal==='economy' ? [...dialog.querySelectorAll('[data-economy-section][open]')].map(el=>el.dataset.economySection) : [];
  const previousPayroll=modal==='supplies' ? dialog.querySelector('.payroll') : null;
  const rosterChoice=previousPayroll?.querySelector('select')?.value;
  const showRoster=previousPayroll?.querySelector('details')?.open;
  const { kicker, title, body } = content();
  const setup = setupPageVisible();
  if (setup) updateSetupRegion();
  const heading = setup ? 'h1' : 'h2';
  const back = setup ? '<a class="setup-home" href="./">Return to website</a>' :
    `<button type="button" class="modal-close" aria-label="Close dialog" data-act="back"${pending && modal==='multiplayer' ? ' disabled' : ''}>×</button>`;
  dialog.innerHTML = `<div class="modal-shell"><div class="modal-head"><div><div class="modal-kicker">${kicker}</div><${heading} class="modal-title" id="game-dialog-title" tabindex="-1">${title}</${heading}></div>${back}</div><div class="modal-body">${body}${modal === 'menu' ? languageControl()+soundtrackControls(soundtrack?.music) : ''}${errorMessage ? `<p class="modal-error" role="alert" tabindex="-1">${escapeHTML(errorMessage)}</p>` : ''}</div></div>`;
  for(const id of openEconomicSections){
    const section=dialog.querySelector('[data-economy-section="'+id+'"]');
    if(section)section.open=true;
  }
  if(previousPayroll){
    const roster=dialog.querySelector('.payroll select');
    if(roster && Array.from(roster.options).some(option=>option.value===rosterChoice)) roster.value=rosterChoice;
    const detail=dialog.querySelector('.payroll details');
    if(detail)detail.open=Boolean(showRoster);
  }
  if(modal==='gazetteer')bindGazetteer(dialog,gazetteer,getLanguage());
  if(modal==='help'){
    const state=mode==='home'?null:getState();
    bindGuideSearch(dialog,getLanguage(),
      ()=>gameGuideIndex(state),
      result=>{
        guideTab=result.chapter;
        drawDialog();
        const target=dialog.querySelector('[data-guide-target="'+result.key+'"]');
        if(!target)return;
        for(let node=target.parentElement; node && node!==dialog; node=node.parentElement){
          if(node.tagName==='DETAILS')node.open=true;
        }
        target.focus({preventScroll:true});
        target.scrollIntoView({block:'nearest'});
      },escapeHTML);
  }
  if (modal==='menu') soundtrack?.refresh();
  dialog.setAttribute('aria-labelledby','game-dialog-title');
  dialog.querySelector('.modal-body').scrollTop = scrolled;
}
function keepForm() {
  const form = dialog.querySelector('form[data-room-form]');
  if (!form) return;
  formName = form.elements.name.value;
  if (form.elements.code) joinCode = form.elements.code.value.trim();
}
async function copyInvite(watching=false) {
  if (!room) return;
  try {
    await navigator.clipboard.writeText(roomURL(room.code,watching));
    toast?.('Invite link copied.');
  } catch {
    inviteOpen = watching?'watch':'player';
    drawDialog();
    const input = dialog.querySelector('[data-invite-link]');
    input?.focus();
    input?.select();
    toast?.('Select and copy the invite link.');
  }
}
async function copyAgentCommand(button) {
  const command=button.previousElementSibling;
  try {await navigator.clipboard.writeText(command.textContent);toast?.('Command copied.');}
  catch {
    command.focus();
    const range=document.createRange();range.selectNodeContents(command);
    const selection=window.getSelection();selection.removeAllRanges();selection.addRange(range);
  }
}
function modalAction(act) {
  if(act==='advisors'){dismissDialog();document.dispatchEvent(new Event('civitas-advisors'));return;}
  if(act==='gazetteer'){
    gazetteer=newGazetteer(mode==='home'?'la':getMap(getState()).id);
    open('gazetteer');
    return;
  }
  if(modal==='gazetteer' && act.startsWith('gaz-')){
    const tile=gazetteerAction(gazetteer,act.slice(4),mode==='home'?null:getState());
    if(tile){dismissDialog();locateDistrict?.(tile);return;}
    drawDialog();
    dialog.querySelector('[data-act="'+act+'"]')?.focus({preventScroll:true});
    return;
  }
  if (act.startsWith('locate-wonder-')) {
    const match=discoveredNaturalWonders(getState()).find(site=>site.id===act.slice('locate-wonder-'.length));
    if (match) {
      dismissDialog();
      locateDistrict?.(match.tile);
    }
    return;
  }
  if(act==='plan-future'){
    dismissDialog();
    document.dispatchEvent(new CustomEvent('civitas-plan-research',{detail:{item:FINAL_SCIENCE_TECH}}));
    return;
  }
  if(act==='battle-reports'){dismissDialog();document.dispatchEvent(new Event('civitas-battle-history'));return;}
  if(act==='title-screen'){goHome();return}
  if(act==='restart-tutorial' && mode==='solo' && tutorial){open('restart-tutorial');return}
  if(act==='confirm-tutorial' && modal==='restart-tutorial' && tutorial){enterTutorial(true);return}
  if(act==='trade-market'){open('trade-market');return}
  if(act==='view-upkeep' && modal==='economy'){
    open('supplies');
    const heading=dialog.querySelector('.payroll h4');
    heading?.focus({preventScroll:true});
    heading?.scrollIntoView({block:'start'});
    return;
  }
  if(act==='review-retirement' && modal==='supplies'){
    const id=dialog.querySelector('[name="payroll-unit"]')?.value;
    const u=getState().units.find(u=>u.id===id && u.seat===currentSeat() && unitUpkeep(u.type)>0);
    if(u){retirement={id:u.id,type:u.type};open('retirement');}
    return;
  }
  if(act==='confirm-retirement' && modal==='retirement' && retirement){
    const {id,type}=retirement;retirement=null;open('supplies');
    doAction({type:'retireUnit',unit:id,expectedType:type});return;
  }
  if(act==='supplies'){
    const reviewed=modal==='retirement' && retirement;
    retirement=null;
    open('supplies');
    const roster=dialog.querySelector('.payroll select');
    if(reviewed && roster && Array.from(roster.options).some(o=>o.value===reviewed.id)){
      roster.value=reviewed.id;
      roster.focus({preventScroll:true});
      roster.scrollIntoView({block:'center'});
    }
    return;
  }
  if(act.startsWith('cargo-')){
    const [,resource,market]=act.split('-');
    const city=dialog.querySelector('[name=supply-city]')?.value;
    if(city)supplyCity=city;
    doAction({type:'shipment',resource,market,city});return;
  }
  if (act === 'language-en' || act === 'language-zh-CN') {
    setLanguage(act.slice(9));
    drawDialog();
    emit();
    dialog.querySelector('[data-act="language-'+getLanguage()+'"]')?.focus();
    return;
  }
  if (act.startsWith('guide-') && Object.hasOwn(guideSections,act.slice(6))) {
    guideTab = act.slice(6);
    drawDialog();
    dialog.querySelector('.modal-body').scrollTop = 0;
    return;
  }
  if (['tab-create','tab-join','tab-watch'].includes(act)) {
    if (pending) return;
    keepForm();
    roomTab = act.slice(4);
    updateSetupAddress(true);
    errorMessage = '';
    drawDialog();
  } else if (act === 'back') dismissDialog();
  else if (act === 'copy' || act==='copy-watch') copyInvite(act==='copy-watch');
  else if (act==='leave-watch' && spectating() && !room.isHost) mutate('leaveWatch');
  else if(act==='seat-visitor' && room?.unifiedLobby)mutate('chooseSeat',{role:'visitor'});
  else if(room?.unifiedLobby && /^seat-(player|spectator)-[0-7]$/.test(act)){
    const [,role,seat]=act.split('-');
    mutate('chooseSeat',{role,seat:Number(seat)});
  }
  else if (act === 'show-link') { inviteOpen = !inviteOpen; drawDialog(); }
  else if (act === 'to-solo' && !pending) { returnToSolo(); }
  else if (['ready-up','cancel-ready'].includes(act) && room?.readyCheck && room.phase==='lobby' && (room.you!=null || canReadyFromGallery()))mutate('ready',{ready:act==='ready-up'});
  else if (act === 'start') mutate('start');
  else if (act === 'campaign-atlas') open('campaign-atlas');
  else if (modal==='campaign-atlas' && act.startsWith('load-catalina-') && validMapSize(act.slice('load-catalina-'.length))) {
    const saved=campaignSave('catalina',act.slice('load-catalina-'.length),'coast');
    if (saved) enterSoloCampaign(saved);
    else drawDialog();
  } else if ((act==='load-region'||act==='load-classic') && modal==='campaign-atlas') {
    const saved=campaignSave(selectedMap,act==='load-classic'?'standard':selectedSize);
    if (saved) enterSoloCampaign(saved);
    else drawDialog();
  } else if ((act === 'start-configured' && modal === 'campaign-atlas') || (act === 'restart' && modal === 'restart')) {
    if (act === 'start-configured' && campaignSave(selectedMap,selectedSize)) open('restart');
    else {
      enterSoloCampaign(newSolo(selectedMap,selectedSize,selectedRivals,TARGET_SCORE,selectedDifficulty,{victoryMode:selectedMode,civilization:selectedCivilization,waterLayout:selectedWaterLayout}));
      toast?.('New campaign started.');
    }
  } else if (['menu','multiplayer','standings','log','help','about','economy'].includes(act)) open(act);
}

async function reconnectRoom(code,watching=false) {
  const savedToken = savedSeats(watching)[code];
  if (!savedToken || pending) return;
  open('multiplayer',watching?'watch':'join',code);
  pending = true;
  drawDialog();
  try {
    const result = await requestRoom({code,auth:savedToken});
    connect(result.room,savedToken);
  } catch (error) {
    if ([401,403,404].includes(error.status)) {
      forgetCredential(code,savedToken);
      if (read(LAST_ROOM_KEY,'') === code) save(LAST_ROOM_KEY,null);

    }
    showError(error.message);
  } finally {
    pending = false;
    if (modal) drawDialog();
    emit();
  }
}

async function init({ render, locate, toast: showToast }) {
  renderView = render;
  locateDistrict = locate;
  toast = showToast;
  if (initialized) { emit(); return; }
  initialized = true;
  installMapStyles();
  installLanguage();
  dialog = document.getElementById('modal');
  gameDialogParent = dialog.parentNode;
  showTitle(true);
  soundtrack=installSoundtrack(dialog);
  dialog.addEventListener('click', e=>{
    const button=e.target.closest('[data-caravan-order]');
    if (!button || button.disabled || !['supplies','trade-market'].includes(modal))return;
    const {caravanOrder:type,origin,destination,item,service,wagon,season}=button.dataset;
    doAction({type,origin,destination,item,service,wagon,...(season?{season:Number(season)}:{})});
  });
  dialog.addEventListener('change', e => {
    const {name,value} = e.target;
    if (modal==='supplies' && name==='supply-city') {
      supplyCity=value;
      drawDialog();
      dialog.querySelector('select[name="supply-city"]')?.focus({preventScroll:true});
      return;
    }
    if (name==='rivals' || name==='soloDifficulty') {
      if(name==='rivals') {
        selectedRivals=Number(value);
        if (!selectedRivals && selectedMode==='conquest') selectedMode='standard';
      }
      else selectedDifficulty=value;
      drawDialog();
      dialog.querySelector(name==='rivals'?'input[name="rivals"]:checked':'select[name="soloDifficulty"]')?.focus({preventScroll:true});
      return;
    }
    const watchSlot=/^spectatorSeat-([01])$/.exec(name || '');
    if(watchSlot && room?.spectators && room.isHost && !pending){
      const flags=room.spectators.map(s=>s.id===Number(watchSlot[1])?e.target.checked:s.enabled);
      mutate('spectators',{spectatorSeats:flags,expectedSpectatorSeats:room.spectators.map(s=>s.enabled)});return;
    }
    if(modal==='multiplayer' && roomTab==='create' && !room && !pending){
      const next=changeRoomSetup(roomSetup,name,watchSlot?e.target.checked:value);
      if(next){
        keepForm();roomSetup=next;errorMessage='';drawDialog();
        dialog.querySelector(e.target.type==='radio'?'[name="'+name+'"]:checked':'[name="'+name+'"]')?.focus({preventScroll:true});
        return;
      }
    }
    if (['soloVictoryMode','roomVictoryMode','soloCivilization'].includes(name)) {
      keepForm();
      if(name==='soloVictoryMode' && Object.hasOwn(modeLabels,value) && (selectedRivals || value!=='conquest')) selectedMode=value;
      if(name==='roomVictoryMode' && Object.hasOwn(modeLabels,value)) roomVictoryMode=value;
      if(name==='soloCivilization' && validCivilization(value)) selectedCivilization=value;
      drawDialog();
      dialog.querySelector('[name="'+name+'"]'+(name.endsWith('Mode')?':checked':''))?.focus({preventScroll:true});
      return;
    }
    const pick=/^lobby-civilization-(\d+)$/.exec(name || '');
    if (pick && validCivilization(value) && room?.phase==='lobby' && room.players.some(player=>player.id===Number(pick[1]))) {
      mutate('civilization',{civilization:value,seat:Number(pick[1])});
      return;
    }
    if (!['mapId','mapSize','waterLayout'].includes(name)) return;
    keepForm();
    if (name === 'mapId') {
      selectedMap=value;
      selectedWaterLayout=waterLayoutFor(selectedMap,selectedWaterLayout);
    } else if (name==='mapSize') selectedSize=value;
    else if (validWaterLayout(selectedMap,value)) selectedWaterLayout=value;
    updateSetupAddress();
    drawDialog();
    dialog.querySelector(`input[name="${name}"]:checked`)?.focus({preventScroll:true});
  });
  const pinned=location.hash==='#campaign' && history.state?.soloSlot;
  const lastCampaign=restoreSolo(read(SOLO_KEY,null));
  solo=lastCampaign;
  if (typeof pinned==='string' && pinned.startsWith(SOLO_KEY+'.') && (!lastCampaign || slotOf(lastCampaign)!==pinned))
    solo=restoreSolo(read(pinned,null)) || lastCampaign;
  formName = String(read(NAME_KEY, '') || '');
  const title = document.getElementById('title-screen');
  const syncLocale = () => {
    updateLobbyClock();
    if (modal==='about') drawDialog();
    if (setupPageVisible() && modal) updateSetupRegion();
    title.querySelectorAll('[data-title-lang]').forEach(button => {
      button.setAttribute('aria-pressed',String(button.dataset.titleLang === getLanguage()));
    });
  };
  syncLocale();
  document.addEventListener('civitas-language',syncLocale);
  document.getElementById('title-nav').addEventListener('click',()=>goHome());
  title.addEventListener('click', event => {
    const locale = event.target.closest('[data-title-lang]')?.dataset.titleLang;
    if (!locale || locale === getLanguage()) return;
    setLanguage(locale);
    // These views render their own bilingual text, including search results.
    if (modal === 'help' || modal === 'gazetteer') {
      const query = dialog.querySelector('#guide-query')?.value;
      const expanded = Array.from(dialog.querySelectorAll('details'), detail => detail.open);
      drawDialog();
      dialog.querySelectorAll('details').forEach((detail, index) => { detail.open = expanded[index]; });
      if (query) {
        const field = dialog.querySelector('#guide-query');
        field.value = query;
        field.dispatchEvent(new Event('input'));
      }
    }
  });
  // Back from a started campaign restores the selected setup. Reloading also
  // restores the seat or tutorial through the same validated deep-link path.
  window.addEventListener('popstate',()=>location.reload());
  dialog.addEventListener('click', e => {
    const btn = e.target.closest('button[data-act]');
    if (btn?.dataset.act==='copy-agent')copyAgentCommand(btn);
    else if (btn) modalAction(btn.dataset.act);
    else if (e.target === dialog) {
      const bounds = dialog.getBoundingClientRect();
      if (e.clientX < bounds.left || e.clientX > bounds.right || e.clientY < bounds.top || e.clientY > bounds.bottom) dismissDialog();
    }
  });
  dialog.addEventListener('submit', e => {
    if (e.target.matches('[data-room-form]')) { e.preventDefault(); seatRequest(e.target); }
  });
  dialog.addEventListener('cancel', e => { e.preventDefault(); dismissDialog(); });
  dialog.addEventListener('close', () => { if (!dialog.open) modal = ''; });
  document.addEventListener('visibilitychange', () => {
    foregroundGalleryCheck=!document.hidden && spectating()?{}:null;
    if (mode === 'online' && !document.hidden && !polling) { clearTimeout(pollTimer); poll(); }
  });
  const entry = launchDestination(location.href, Boolean(solo), savedSeats(false),savedSeats(true));
  if (entry.screen === 'home') { goHome(true); return; }
  if (entry.screen === 'guide') open('help');
  if (entry.screen === 'about') open('about');
  if (entry.screen === 'setup') {
    selectCampaignSettings(solo);
    if (entry.region) selectedMap=setupMapId(entry.region);
    if (entry.mapSize) selectedSize=entry.mapSize;
    selectedWaterLayout=waterLayoutFor(selectedMap,entry.waterLayout ?? (entry.region?'coast':selectedWaterLayout));
    if (entry.mode === 'solo') open('campaign-atlas');
    else open('multiplayer',entry.mode);
  }
  if (entry.screen === 'reconnect') await reconnectRoom(entry.code,entry.watch);
  if (entry.screen === 'solo') returnToSolo();
  if (entry.screen === 'tutorial') enterTutorial();
  if (entry.screen === 'join') {
    open('multiplayer',entry.watch?'watch':'join',entry.code);
    if (!entry.code) showError('This invitation has an invalid room code.');
  }
  if (mode === 'solo') runBots();
  if (!modal && mode !== 'home') checkFinished();
}
function openDistrictNotes(tileId) {
  if(mode==='home' || !districtProfiles(getState(),tileId).length)return;
  gazetteer=newGazetteer(getMap(getState()).id);
  gazetteer.section='district';
  gazetteer.district=tileId;
  open('gazetteer');
}
export const Game = {openDistrictNotes,setWatchSpeed,init, doAction, setTutorialProgress, eventText, endTurn:()=>doAction('end'), open, close};
window.Game = Game;
