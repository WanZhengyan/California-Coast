// Both island charts use their authored ocean passages in every campaign.
export function isIslandMap(mapId) {
  return mapId === 'channel-islands' || mapId === 'catalina';
}

export function validWaterLayout(mapId, layout) {
  return layout === 'coast' || (!isIslandMap(mapId) && layout === 'lakes');
}

export function waterLayoutFor(mapId, layout) {
  return validWaterLayout(mapId,layout) ? layout : 'coast';
}
