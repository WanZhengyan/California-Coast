import {CIVILIZATIONS} from './civilizations.js';

// Resolve a change only after the occupier has made a decision. Entries and
// city records must already have passed through the viewer's fog filter.
export function cityTransferText(view,entry,seat,lang='en',name=entry.cityName || entry.tile,memory) {
  if((entry.type!=='capture' && entry.type!=='raze') || !Number.isInteger(entry.from))return null;
  const zh=lang==='zh-CN',razed=entry.type==='raze';
  const faction=id=>{
    const civ=CIVILIZATIONS[view.players[id]?.faction];
    return (zh?civ?.nameZh:civ?.name) || (zh?'另一文明':'another civilization');
  };
  const ownCapital=Number.isInteger(seat) && entry.city!=null &&
    (memory?.capitalId===entry.city || view.cities.some(c=>c.id===entry.city && c.originalSeat===seat));
  const city=ownCapital ? (zh?'首都「'+name+'」':name+' (your capital)') : name;
  if(entry.from===seat){
    if(zh)return '你失去了'+city+'，'+faction(entry.seat)+(razed?'将其夷平。':'已接管该城。');
    return 'You lost '+city+' to '+faction(entry.seat)+(razed?', which razed it.':'.');
  }
  if(entry.seat===seat){
    if(razed)return zh?'你夷平了'+city+'。':'You razed '+city+'.';
    // A prior loss in this seat's log proves this is a recapture. The log
    // can roll over, so never guess from the age or condition of the city.
    const index=view.log.indexOf(entry);
    const retaken=ownCapital || memory?.lostBefore(entry) || (entry.city!=null && view.log.some((e,i)=>
      i<index && e.type==='capture' && e.city===entry.city && e.from===seat));
    if(zh)return (retaken?'你夺回了':'你攻占了')+city+'。';
    return (retaken?'You recaptured ':'You captured ')+city+'.';
  }
  if(zh)return faction(entry.seat)+(razed?'夷平了':'攻占了')+faction(entry.from)+'的'+name+'。';
  if(razed)return faction(entry.seat)+' razed '+name+' (formerly held by '+faction(entry.from)+').';
  return faction(entry.seat)+' captured '+name+' from '+faction(entry.from)+'.';
}

// Keep this memory local to one player's session. A room poll can contain a
// transfer followed by unrelated orders, or a fresh copy of an older log.
export function cityLossTracker() {
  let key,known=new Set(),capitalId;
  // An older confirmed loss may roll out of the 160-event log before a
  // counterattack. Retain only city identifiers and their first loss round.
  const firstLoss=new Map();
  return {
    get capitalId(){return capitalId;},
    lostBefore(entry){return firstLoss.get(entry.city)<entry.round;},
    update(view,seat,session){
      const identity=JSON.stringify([session,seat]);
      const continuing=identity===key;
      if(!continuing){capitalId=undefined;firstLoss.clear();}
      capitalId??=view.cities.find(c=>c.originalSeat===seat)?.id;
      const current=new Set(),losses=[];
      for(const e of view.log){
        if(e.from!==seat || (e.type!=='capture' && e.type!=='raze'))continue;
        const id=[e.round,e.city ?? e.tile,e.type,e.seat].join('/');
        if(e.city!=null && e.type==='capture' && !firstLoss.has(e.city))firstLoss.set(e.city,e.round);
        current.add(id);
        if(continuing && !known.has(id))losses.push(e);
      }
      key=identity;
      known=current;
      return losses;
    }
  };
}
