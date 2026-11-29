// The completed-building ledger survives damage, conquest and repairs. The
// city's small site index mirrors the board so city-only yield rules can tell
// whether an installed building is working without knowing any rival city.
export function buildingDamaged(city,item){
  return Boolean(city?.damagedBuildings?.[item]);
}

export function buildingWorks(city,item){
  return Boolean(city?.buildings?.includes(item)) && !buildingDamaged(city,item) &&
    (item!=='shipyard' || !buildingDamaged(city,'harbor'));
}

export function operatingCity(city){
  if(!city?.damagedBuildings)return city;
  return {...city,buildings:city.buildings.filter(item=>buildingWorks(city,item))};
}

export function indexSiteDamage(city,items,tile,damaged){
  if(!city)return;
  const index={...city.damagedBuildings};
  for(const item of items){
    if(!city.buildings?.includes(item))continue;
    if(damaged)index[item]=tile;
    else if(index[item]===tile)delete index[item];
  }
  if(Object.keys(index).length)city.damagedBuildings=index;
  else delete city.damagedBuildings;
}
