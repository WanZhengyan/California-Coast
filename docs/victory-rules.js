import {parkedProduction} from './works.js';

export const victoryModes=Object.freeze(['standard','conquest','science']);
export const validVictoryMode=mode=>victoryModes.includes(mode);
export const allowsScience=state=>state?.victoryMode==='standard' || state?.victoryMode==='science';
export const allowsConquest=state=>!state.practice && state.victoryMode!=='science';

export const SCIENCE_PROJECT=Object.freeze({
  id:'orbitalSurvey',name:'Orbital Survey',era:'modern',tech:'rocketry',required:60,
  description:'Finish this previously funded survey to gain 60 science.',
});
export const ROCKETRY=Object.freeze({
  name:'Rocketry',era:'modern',requires:['radio','motorization'],cost:30,
  description:'Opens Orbital Systems, the first of five Future Era technologies.',
});

export const FUTURE_TECHS=Object.freeze({
  orbitalSystems:{name:'Orbital Systems',era:'future',tier:1,cost:400,requires:['rocketry'],
    description:'Build the orbital networks needed for Quantum Computing.'},
  quantumComputing:{name:'Quantum Computing',era:'future',tier:2,cost:600,requires:['orbitalSystems'],
    description:'Model plasma confinement to open Fusion Power.'},
  fusionPower:{name:'Fusion Power',era:'future',tier:3,cost:900,requires:['quantumComputing'],
    description:'Develop the energy supply needed for Planetary Engineering.'},
  planetaryEngineering:{name:'Planetary Engineering',era:'future',tier:4,cost:1350,requires:['fusionPower'],
    description:'Prepare planetary habitats for Interstellar Navigation.'},
  interstellarNavigation:{name:'Interstellar Navigation',era:'future',tier:5,cost:2025,requires:['planetaryEngineering'],
    description:'Completes the five Future Era technologies. In Standard and Science modes, this discovery wins the game for your team.'},
});
export const FUTURE_TECH_IDS=Object.freeze(Object.keys(FUTURE_TECHS));
export const FINAL_SCIENCE_TECH=FUTURE_TECH_IDS.at(-1);

// Technology and city queues belong to individual civilizations, including in
// an alliance. Private views report only the receiver’s progress.
export function scienceProgress(state,seat) {
  if(!allowsScience(state) || !state.players?.[seat] || (state.intel && state.intel.seat!==seat))return null;
  const known=state.players[seat].technologies || [];
  let best=null;
  for(const city of state.cities) {
    if(city.seat!==seat)continue;
    const active=city.queue?.item===SCIENCE_PROJECT.id;
    const production=active ? city.queue.progress : parkedProduction(city,SCIENCE_PROJECT.id);
    if(!active && !production)continue;
    if(!best || production>best.production || (production===best.production && active && best.paused)) {
      best={cityName:city.name,production,paused:!active};
    }
  }
  const complete=state.victoryReason==='science' && state.winners?.includes(seat);
  const historicalLaunch=complete && state.scienceVictoryMethod!=='future';
  const future=FUTURE_TECH_IDS.map(id=>({id,cost:FUTURE_TECHS[id].cost,complete:known.includes(id)}));
  const next=future.find(project=>!project.complete);
  return {future,completedFuture:future.filter(project=>project.complete).length,futureRequired:future.length,
    nextFuture:next?.id ?? null,scienceNeeded:next ? Math.max(0,next.cost-(state.players[seat].science || 0)) : 0,
    hasRocketry:known.includes('rocketry'),
    prerequisites:ROCKETRY.requires.map(id=>({id,complete:known.includes(id)})),
    cityName:complete ? null : best?.cityName ?? null,paused:!complete && Boolean(best?.paused),
    production:historicalLaunch ? SCIENCE_PROJECT.required : best?.production ?? 0,
    required:SCIENCE_PROJECT.required,complete:Boolean(complete)};
}
