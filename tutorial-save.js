import {trainedAs} from './unit-service.js';
import {createGame} from './rules.js';
import {restoreSolo} from './solo-saves.js';

export const TUTORIAL_KEY = 'civilization-ca.tutorial.v1';

const tutorialSeed = 24680;
function tutorialOpening() {
  // Keep the lesson near Pasadena while leaving five full rings inside the chart.
  return createGame([{name:'You',civilization:'valley'},{bot:true,civilization:'republic'}], 'la', {
    seed:tutorialSeed, mapSize:'large', difficulty:'easy', victoryMode:'science', firstHomeDistrict:'Pasadena'
  });
}

export function newTutorial() {
  const id = globalThis.crypto?.randomUUID?.() || Date.now().toString(36)+'-'+Math.random().toString(36).slice(2);
  return {id, game:tutorialOpening(), progress:{}};
}

export function restoreTutorial(saved) {
  if (!saved || typeof saved.id !== 'string' || !saved.id) return null;
  const game = restoreSolo(saved.game);
  if (!game || game.mapId !== 'la' || game.mapSize !== 'large' || game.seed !== tutorialSeed) return null;
  const progress = {...saved.progress};
  if (game.practice) {
    // Keep an old player's orders, including an unlogged Skip on the first turn.
    const untouched=game.phase==='playing' && game.round===1 && game.log.length===1 && game.log[0]?.type==='start'
      && game.cities.length===0 && game.units.length===1 && game.units[0]?.type==='settler' && game.units[0].skippedRound==null && !game.units[0].sleeping
      && Object.keys(progress).every(key=>key==='collapsed');
    return {id:saved.id, game:untouched ? tutorialOpening() : game, progress};
  }
  if (game.players.length!==2 || game.players[0].bot || !game.players[1].bot ||
      (game.players[1].difficulty || game.difficulty)!=='easy') return null;
  return {id:saved.id, game, progress};
}

const lessonsByAction = {
  found:'founded', research:'choseResearch', civic:'choseCivic', produce:'choseProduction',
  switchProduction:'choseProduction', buyProduction:'choseProduction', charterBorder:'expanded'
};

export function tutorialProgressAfter(progress, before, action) {
  const changes = {};
  const lesson = lessonsByAction[action.type];
  if (lesson) changes[lesson] = true;
  const hasCity = before.cities.some(city=>city.seat === 0);
  if (action.type === 'end' && hasCity) changes.endedTurn = true;
  if (action.type === 'move' || action.type === 'skipUnit' || action.type === 'sleepUnit') {
    if (hasCity) changes.mobileUnitOrder = true;
    if (trainedAs(before.units.find(unit=>unit.id === action.unit),'scout')) {
      changes[action.type === 'move' ? 'movedScout' : 'skippedScout'] = true;
    }
  }
  return {...progress,...changes};
}
