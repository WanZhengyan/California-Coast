// Catalina's sea lanes are part of its authored island geography.
export function validWaterLayout(mapId, layout) {
  return layout === 'coast' || (mapId !== 'catalina' && layout === 'lakes');
}

export function waterLayoutFor(mapId, layout) {
  return validWaterLayout(mapId,layout) ? layout : 'coast';
}
