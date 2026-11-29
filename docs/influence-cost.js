import {eraFor} from './progression.js';

// Frontier fees are unchanged. Use the acting civilization's highest unlocked era.
export function influenceCost(player,frontierCost) {
  const era=eraFor(player?.technologies ?? [],player?.civics ?? []);
  return Math.ceil(frontierCost*(1+Math.min(2,era.rank)/2));
}

// Paid land and intelligence use their own four-era schedule. Policy changes,
// ordinary expeditions and war support continue to use their existing fees.
const feesByEra=[
  {claim:6,charter:12,surcharge:3,delegation:16},
  {claim:12,charter:24,surcharge:5,delegation:30},
  {claim:20,charter:40,surcharge:8,delegation:48},
  {claim:30,charter:60,surcharge:12,delegation:72}
];

export function influenceOrderFees(player) {
  return feesByEra[eraFor(player?.technologies,player?.civics).rank];
}

export function canFundInfluenceOrder(balance,cost) {
  return Number.isFinite(cost) && balance>=cost+Math.max(9,Math.ceil(cost/2));
}

export function checkInfluenceQuote(expected,cost) {
  if(expected!==undefined && expected!==cost)throw new Error('The influence price changed. Review this order.');
}
