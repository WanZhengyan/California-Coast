import {waterLayoutFor} from './water-layout.js';
import {DEFAULT_MAP_SIZE,validMapSize} from './maps.js';
import {MAX_PLAYERS} from './civilizations.js';
import {createGame, migrateGame, TARGET_SCORE} from './rules.js';

export const SOLO_KEY = 'angel-basin.solo.v1';

export function soloSlotKey(region, size = 'standard', waterLayout='coast') {
  // Standard uses the original region slot, including saves from before map sizes.
  if(!validMapSize(size))throw new RangeError('Choose a valid map size.');
  return SOLO_KEY+'.'+region+(size==='standard'?'':'.'+size)+(waterLayoutFor(region,waterLayout)==='lakes'?'.lakes':'');
}

export function restoreSolo(state) {
  if (!Array.isArray(state?.players) || !state.board || !Array.isArray(state.log) || !['finished','playing'].includes(state.phase)) return null;
  const validRoster = state.practice === true
    ? state.players.length === 1 && state.players[0] && !state.players[0].bot
    : state.players.length >= 2 && state.players.length <= MAX_PLAYERS;
  if (!validRoster) return null;
  try { return migrateGame(state); } catch { return null; }
}

export function newSolo(region, mapSize=DEFAULT_MAP_SIZE, rivals = 3, scoreTarget = TARGET_SCORE, difficulty = 'normal', {victoryMode='standard',civilization='random',waterLayout='coast'}={}) {
  if (!Number.isInteger(rivals) || rivals < 0 || rivals >= MAX_PLAYERS) throw new RangeError('Choose zero to seven computer opponents.');
  const players = [{name:'You',civilization}, ...Array.from({length:rivals}, ()=>({bot:true}))];
  return createGame(players, region, {mapSize, waterLayout, scoreTarget, victoryMode, difficulty:rivals ? difficulty : 'normal', practice:rivals === 0});
}
