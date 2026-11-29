import {eraFor} from './progression.js';

// Frontier fees are unchanged. Use the acting civilization's highest unlocked era.
export function influenceCost(player,frontierCost) {
  const era=eraFor(player?.technologies ?? [],player?.civics ?? []);
  return Math.ceil(frontierCost*(1+Math.min(2,era.rank)/2));
}
