import {seededRandom, shuffled} from './opening.js';

export const RANDOM_CIVILIZATION = 'random';
export const CIVILIZATIONS = [
  {
    id:'republic', name:'California Republic', nameZh:'加州共和国', color:'#efbb62', capital:'11,7', capitalName:'Downtown LA',
    traitName:'Public Works Corps', traitNameZh:'公共工程队', bonus:{production:1},
    description:'Your original capital produces 1 extra Production per turn while you control it.',
    descriptionZh:'控制自己的初始首都时，该城每回合额外获得 1 点生产力。'
  },
  {
    id:'pacific', name:'Pacific Union', nameZh:'太平洋联盟', color:'#69b7c7', capital:'4,7', capitalName:'Santa Monica',
    traitName:'Pacific Exchange', traitNameZh:'太平洋商会', bonus:{capital:2},
    description:'Your original capital earns 2 extra Gold per turn while you control it.',
    descriptionZh:'控制自己的初始首都时，每回合额外获得 2 金币。'
  },
  {
    id:'valley', name:'Valley Coalition', nameZh:'山谷联盟', color:'#8ab98a', capital:'10,2', capitalName:'Burbank',
    traitName:'Valley Growers', traitNameZh:'谷地种植合作社', bonus:{food:2},
    description:'Your original capital produces 2 extra Food per turn while you control it.',
    descriptionZh:'控制自己的初始首都时，该城每回合额外获得 2 点食物。'
  },
  {
    id:'arroyo', name:'Arroyo League', nameZh:'阿罗约同盟', color:'#dc8c9f', capital:'15,3', capitalName:'Pasadena',
    traitName:'Field Institutes', traitNameZh:'地方研究所', bonus:{science:1},
    description:'Your original capital produces 1 extra Science per turn while you control it.',
    descriptionZh:'控制自己的初始首都时，每回合额外获得 1 点科研。'
  },
  {
    id:'redwood', name:'Redwood Assembly', nameZh:'红杉议会', color:'#b19be3',
    traitName:'Forest Amphitheaters', traitNameZh:'林间剧场', bonus:{culture:1},
    description:'Your original capital produces 1 extra Culture per turn while you control it.',
    descriptionZh:'控制自己的初始首都时，该城每回合额外获得 1 点文化。'
  },
  {
    id:'sierra', name:'Sierra League', nameZh:'内华达山同盟', color:'#9ecae8',
    traitName:'Hillside Terraces', traitNameZh:'山坡台地', bonus:{housing:1},
    description:'Your original capital has room for 1 extra resident while you control it.',
    descriptionZh:'控制自己的初始首都时，该城的住房容量增加 1。'
  },
  {
    id:'delta', name:'Delta Cooperative', nameZh:'三角洲合作社', color:'#e58a56',
    traitName:'River Markets', traitNameZh:'沿河集市', bonus:{food:1,capital:1},
    description:'Your original capital earns 1 extra Food and 1 extra Gold per turn while you control it.',
    descriptionZh:'控制自己的初始首都时，该城每回合额外获得 1 点食物和 1 金币。'
  },
  {
    id:'channel', name:'Channel Alliance', nameZh:'海峡联盟', color:'#d5cf77',
    traitName:'Harbor Envoys', traitNameZh:'港口使团', bonus:{influence:1},
    description:'Your original capital produces 1 extra Influence per turn while you control it.',
    descriptionZh:'控制自己的初始首都时，该城每回合额外获得 1 点影响力。'
  }
];

export const MAX_PLAYERS = CIVILIZATIONS.length;

const factionIndex = new Map(CIVILIZATIONS.map((civilization,index)=>[civilization.id,index]));

export function validCivilizationPick(pick) {
  return pick === undefined || pick === RANDOM_CIVILIZATION || factionIndex.has(pick);
}

export function validateCivilizationPicks(picks) {
  if (!Array.isArray(picks) || picks.length<1 || picks.length>CIVILIZATIONS.length || !picks.every(validCivilizationPick)) {
    throw new Error('Choose a valid civilization.');
  }
  const fixed=picks.filter(pick=>factionIndex.has(pick));
  if (new Set(fixed).size!==fixed.length) throw new Error('Each civilization can be chosen only once. Choose an available civilization or Random.');
}

export function allocateCivilizations(picks, seed, classic = false) {
  validateCivilizationPicks(picks);
  const fixed=new Set(picks.map(pick=>factionIndex.get(pick)));
  const pool=[...factionIndex.values()];
  // Explicitly historical campaigns keep their published seed-to-faction draw.
  const classicPool=classic && picks.length<=4 && picks.every(pick=>(factionIndex.get(pick) ?? 0)<4);
  const available=shuffled(classicPool ? pool.slice(0,4) : pool,seededRandom(seed,'civilizations')).filter(faction=>!fixed.has(faction));
  let next=0;
  return Array.from(picks,pick=>factionIndex.get(pick) ?? available[next++]);
}

const noBonus=Object.freeze({});

// Old campaigns retain their original economy. Capturing another founder's
// capital never transfers its trait, even between allied civilizations.
// The original founder remembers the capital even after its last physical
// trace vanishes. Capturing another founder’s capital never earns this status.
export function foundedCapital(state,seat){
  return state.opening!=='settlers' || state.players[seat]?.originalCapitalRazed===true ||
    state.cities.some(city=>city.originalSeat===seat);
}

export function capitalBonus(state, seat, city) {
  if (state.civilizationTraits!==1 || !city || city.seat!==seat || city.originalSeat!==seat) return noBonus;
  return CIVILIZATIONS[state.players[seat].faction].bonus;
}
