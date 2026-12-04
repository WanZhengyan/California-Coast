// A city's production revision identifies the exact order shown by its menu.
export function revisionOf(city) { return city.productionRevision || 0; }
export function advanceProduction(city) { city.productionRevision=revisionOf(city)+1; }
export function verifyProduction(city, expected) {
  if (expected!==revisionOf(city)) throw new Error('Production changed. Review the current city order.');
}

export function parkedProduction(city,item) { return city.parkedProduction?.[item] || 0; }
export function parkProject(city,catalogueBase) {
  const q=city.queue;
  if (!q?.progress) return;
  city.parkedProduction={...city.parkedProduction,[q.item]:q.progress};
  const base=q.baseRequired ?? q.required;
  if(catalogueBase!==undefined && base!==catalogueBase)
    city.parkedBaseRequired={...city.parkedBaseRequired,[q.item]:base};
}
export function resumeWork(city,item) {
  const progress=parkedProduction(city,item);
  if (progress) {
    const stored={...city.parkedProduction};
    delete stored[item];
    city.parkedProduction=stored;
    if (city.parkedBaseRequired?.[item]!=null) {
      const bases={...city.parkedBaseRequired};
      delete bases[item];
      if(Object.keys(bases).length)city.parkedBaseRequired=bases;
      else delete city.parkedBaseRequired;
    }
  }
  return progress;
}

export const goldPerProduction = Object.freeze({frontier:4, industrial:8, modern:14, future:22});

export function constructionQuote(definition,cityCount,building,baseRequired=definition.required) {
  const extra=building ? Math.max(0,cityCount-1) : 0;
  // Integer tenths avoid 10% × several cities introducing a spurious extra point.
  const scaled=amount=>Math.ceil(amount*(10+extra)/10);
  const materials=definition.purchaseBase;
  return {baseRequired,required:scaled(baseRequired),empireSurcharge:extra*10,grant:scaled(definition.grant || 0),
    ...(materials!=null && {purchaseBasis:scaled(Math.min(materials,baseRequired))})};
}

export function purchasePrice(city,item,required,era='frontier',work=city.queue?.item===item ? city.queue.progress : parkedProduction(city,item),fullGold=goldPerProduction[era]*required) {
  // Harvests are recorded in thousandths. Round the prorated cash balance up only once.
  const remaining=Math.max(0,Math.round((required-work)*1000));
  return required>0 ? Math.ceil(fullGold*remaining/(required*1000)) : 0;
}
