import {eraFor} from './progression.js';

// The base depends on the highest completed project on either council. The
// two optional projects in each era contribute one permanent place apiece.
export const CITY_CAPACITY_ERAS=Object.freeze({
  frontier:{base:5,research:'civics',civic:'charter'},
  industrial:{base:7,research:'cartography',civic:'federation'},
  modern:{base:9,research:'railways',civic:'housingTrust'},
  future:{base:11,research:'distributedInfrastructure',civic:'participatoryBudgeting'}
});

// Kept for external strategies that imported the original capacity notice.
export const CITY_CAPACITY_REASON='Exceeding city capacity reduces production, gold, influence, science and culture across your empire.';

export function cityOutputPercent(used,limit){
  return Math.max(0,100-10*Math.max(0,used-limit));
}

export function cityLimitBonus(track,item){
  if(track!=='research' && track!=='civic')return 0;
  return Object.values(CITY_CAPACITY_ERAS).some(rule=>rule[track]===item) ? 1 : 0;
}

export function getCityCapacity(state,seat){
  const player=state?.players?.[seat];
  if(!Number.isInteger(seat) || !player || (state.intel && state.intel.seat!==seat))return null;
  // Gallery players and masked rivals have neither private council ledger.
  if(!Array.isArray(player.technologies) || !Array.isArray(player.civics))return null;
  const era=eraFor(player.technologies,player.civics).id;
  const base=CITY_CAPACITY_ERAS[era].base;
  let technologyBonus=0,civicBonus=0;
  for(const rule of Object.values(CITY_CAPACITY_ERAS)){
    if(player.technologies.includes(rule.research))technologyBonus++;
    if(player.civics.includes(rule.civic))civicBonus++;
  }
  const used=state.cities.filter(city=>city.seat===seat).length;
  const limit=base+technologyBonus+civicBonus;
  const overBy=Math.max(0,used-limit),outputPercent=cityOutputPercent(used,limit);
  return {era,base,technologyBonus,civicBonus,limit,used,remaining:Math.max(0,limit-used),overBy,outputPercent,penaltyPercent:100-outputPercent};
}
