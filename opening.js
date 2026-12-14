// Independent streams keep a new resource or map roll from changing seat assignments.
export function seededRandom(seed, stream) {
  let state = seed >>> 0;
  for (const char of stream) state = Math.imul(state ^ char.charCodeAt(0), 16777619) >>> 0;
  return () => {
    state = (state + 0x6d2b79f5) >>> 0;
    let value = Math.imul(state ^ state >>> 15, state | 1);
    value ^= value + Math.imul(value ^ value >>> 7, value | 61);
    return ((value ^ value >>> 14) >>> 0) / 4294967296;
  };
}
export function campaignSeed(value) {
  if (value === undefined) return crypto.getRandomValues(new Uint32Array(1))[0];
  if (!Number.isInteger(value) || value < 0 || value > 0xffffffff) throw new Error('Choose an unsigned 32-bit campaign seed.');
  return value;
}
export function shuffled(values, random) {
  const items = [...values];
  for (let i = items.length - 1; i > 0; i--) {
    const j = Math.floor(random() * (i + 1));
    [items[i], items[j]] = [items[j], items[i]];
  }
  return items;
}
const habitable = terrain => terrain !== 'mountains' && terrain !== 'ocean';
const fertile = terrain => ['urban','plains','coast'].includes(terrain);

export const MIN_START_EDGE_DEPTH=5;
export const MIN_CITY_DISTANCE=4;
const depthsByShape=new WeakMap();

// The outermost playable hex has depth zero. Water on the chart is part of
// its geometry; missing neighbors also identify internal holes and headlands.
export function openingEdgeDepths(map) {
  if(depthsByShape.has(map.neighbors))return depthsByShape.get(map.neighbors);
  const depth=new Map();
  for(const tile of map.tiles)if(map.neighbors(tile.id).length<6)depth.set(tile.id,0);
  for(const [id,steps] of depth)for(const next of map.neighbors(id)){
    if(!depth.has(next))depth.set(next,steps+1);
  }
  depthsByShape.set(map.neighbors,depth);
  return depth;
}

// Start on a habitable shore with a working harbor site on the first city
// ring. Spread the first wave across islands before assigning another seat to
// the same shore. The existing seeded shuffle breaks equally good ties.
function islandHomes(map,candidates,count,distance) {
  const islandOf=new Map();
  for(const [landing] of map.starts) {
    if(islandOf.has(landing))continue;
    const land=new Set([landing]);
    for(const id of land){
      islandOf.set(id,landing);
      for(const next of map.neighbors(id))if(habitable(map.byId[next].terrain))land.add(next);
    }
  }
  const coast=candidates.filter(id=>islandOf.has(id) && map.neighbors(id).some(next=>map.byId[next].terrain==='ocean'));
  const minimum=count>4?MIN_CITY_DISTANCE:4*(map.scaleFactor||1)+1;
  if(count<=map.starts.length){
    if(new Set(coast.map(id=>islandOf.get(id))).size<count)return null;
    function choose(coasts,homes) {
      if(homes.length===count)return homes;
      for(let i=0;i<coasts.length;i++){
        const home=coasts[i],island=islandOf.get(home);
        const remaining=coasts.slice(i+1).filter(id=>islandOf.get(id)!==island && distance(home,id)>=minimum);
        if(remaining.length<count-homes.length-1)continue;
        const result=choose(remaining,[...homes,home]);
        if(result)return result;
      }
      return null;
    }
    return choose(coast,[]);
  }
  const homes=[],seats=new Map();
  while(homes.length<count){
    let best=null,least=Infinity,widest=-1;
    for(const id of coast){
      const used=seats.get(islandOf.get(id))||0;
      if(used>least)continue;
      const gap=homes.length?Math.min(...homes.map(home=>distance(home,id))):Infinity;
      if(gap>=minimum && (used<least || gap>widest)){best=id;least=used;widest=gap;}
    }
    if(best===null)return null;
    homes.push(best);seats.set(islandOf.get(best),least+1);
  }
  return homes;
}

export function selectStarts(map, count, seed, neighbors, distance, firstHomeNear) {
  // Use the same crossings as land movement. An island without a bridge
  // cannot host a capital that every faction is expected to be able to take.
  const first = map.starts[0][0], mainland = new Set([first]);
  for (const id of mainland) {
    const links = (map.bridgesByTile?.[id] || []).map(bridge => bridge.to);
    for (const next of [...neighbors(id), ...links]) {
      if (habitable(map.byId[next].terrain)) mainland.add(next);
    }
  }
  const random = seededRandom(seed, map.id + '/starts');
  const candidates = shuffled([...mainland].filter(id => {
    const terrain = neighbors(id).map(n => map.byId[n].terrain);
    return fertile(map.byId[id].terrain) && terrain.filter(habitable).length >= 3
      && terrain.filter(fertile).length >= 2;
  }), random);
  const depth=openingEdgeDepths(map);
  const interior=candidates.filter(id=>depth.get(id)>=MIN_START_EDGE_DEPTH);
  if(interior.length<count)return null;
  if(firstHomeNear)interior.sort((a,b)=>distance(a,firstHomeNear)-distance(b,firstHomeNear));
  // Backtrack on small peninsulas when a first pick would squeeze a fourth player.
  const minimumSeparation=4*(map.scaleFactor||1)+1;
  function pick(chosen, offset) {
    if (chosen.length === count) return chosen;
    for (let i = offset; i < interior.length; i++) {
      const id = interior[i];
      if (chosen.every(other => distance(other,id) >= minimumSeparation)) {
        const found = pick([...chosen,id],i+1);
        if (found) return found;
      }
    }
    return null;
  }
  // For big rosters a full search over every possible site is exponential.
  // Fill the largest remaining gap, using the seeded shuffle to break ties.
  let homes;
  if(map.islandStarts){
    homes=islandHomes(map,interior,count,distance);
    if(homes && count>1 && !firstHomeNear)homes=shuffled(homes,seededRandom(seed,map.id+'/island-seats'));
  }else if(count>4){
    homes=[interior[0]];
    const nearest=new Map(interior.map(id=>[id,Infinity]));
    while(homes.length<count){
      const last=homes[homes.length-1];
      let best=null, separation=-1;
      for(const id of interior){
        const gap=Math.min(nearest.get(id),distance(last,id));
        nearest.set(id,gap);
        if(gap>separation){best=id;separation=gap;}
      }
      if(separation<MIN_CITY_DISTANCE)return null;
      homes.push(best);
    }
    // Edge sites tend to be picked early. Give every seat the same draw from the final set.
    homes=shuffled(homes,seededRandom(seed,map.id+'/start-order'));
  }else{
    homes=pick([],0);
  }
  if (!homes) return null;
  return homes.map(id => [id,...shuffled(neighbors(id).filter(next => habitable(map.byId[next].terrain)),random).slice(0,2)]);
}

// On the 17-column archived chart every hex can be represented by a bit in
// its row. A town only excludes sites in its own row and the next three rows.
function packCompactSites(map,candidates,count,distance) {
  const rows=Array.from({length:map.rowsCount},()=>[]);
  for(const tile of candidates)rows[tile.r].push(tile);
  const options=rows.map((row,r)=>{
    const choices=[{sites:[],mask:0,first:0,second:0,third:0}];
    for(const tile of row){
      const bit=1<<tile.q;
      const blocked=targets=>(targets || []).reduce((mask,next)=>
        distance(tile.id,next.id)<MIN_CITY_DISTANCE ? mask | (1<<next.q) : mask,0);
      const first=blocked(rows[r+1]),second=blocked(rows[r+2]),third=blocked(rows[r+3]);
      for(const choice of [...choices]){
        if(choice.mask & ((bit>>1) | (bit>>2) | (bit>>3)))continue;
        choices.push({sites:[...choice.sites,tile.id],mask:choice.mask|bit,
          first:choice.first|first,second:choice.second|second,third:choice.third|third});
      }
    }
    return choices.sort((a,b)=>b.sites.length-a.sites.length);
  });
  const capacity=Array(rows.length+1).fill(0),failed=new Map();
  for(let r=rows.length-1;r>=0;r--)capacity[r]=capacity[r+1]+options[r][0].sites.length;
  function fill(r,needed,blocked,carry,later){
    if(!needed)return [];
    if(capacity[r]<needed)return null;
    const key=[r,blocked,carry,later].join('/');
    if((failed.get(key) ?? Infinity)<=needed)return null;
    for(const option of options[r]){
      if(option.mask & blocked || option.sites.length>needed)continue;
      const rest=fill(r+1,needed-option.sites.length,carry|option.first,later|option.second,option.third);
      if(rest)return [...option.sites,...rest];
    }
    failed.set(key,needed);
    return null;
  }
  return fill(0,count,0,0,0);
}

// Farms, workshops and ships use normal city rules from the first harvest.
// Reserve every home (including the human's first ring of founding choices)
// before assigning satellite towns to any single governor.
export function planGovernorTowns(map, homes, quotas, seed, distance, protectedHexes) {
  const count=quotas.reduce((total,quota)=>total+Math.max(0,quota-1),0);
  if (!count) return homes.map(()=>[]);

  const walking=homes.map(home=>{
    const steps=new Map([[home,0]]);
    for(const [tile,depth] of steps){
      const links=(map.bridgesByTile?.[tile] || []).map(bridge=>bridge.to);
      for(const next of [...map.neighbors(tile),...links]){
        if(!steps.has(next) && habitable(map.byId[next].terrain))steps.set(next,depth+1);
      }
    }
    return steps;
  });
  const candidates=map.tiles.filter(tile=>habitable(tile.terrain) && walking[0].has(tile.id) &&
    !protectedHexes.has(tile.id) && homes.every((home,seat)=>distance(home,tile.id)>=MIN_CITY_DISTANCE+Number(!quotas[seat])) &&
    map.neighbors(tile.id).some(id=>fertile(map.byId[id].terrain)));
  const scored=quotas.map((quota,seat)=>{
    if(quota<2)return [];
    return candidates.map(tile=>{
      const own=walking[seat].get(tile.id);
      const rival=Math.min(...walking.filter((_,other)=>other!==seat).map(steps=>steps.get(tile.id)));
      const fields=map.neighbors(tile.id).filter(id=>fertile(map.byId[id].terrain)).length;
      return {id:tile.id, rank:own*4 + Math.max(0,own-rival+2)*8 - fields - Number(fertile(tile.terrain))*2};
    });
  });
  // Try local, well-fed towns first. Crowded old charts may need a different
  // packing; each trial still enforces the founding separation and human buffer.
  function assign(choices){
    const assigned=homes.map(()=>[]),used=[];
    let pending=count;
    while(pending){
      // Give each governor a turn at picking sites, starting with the largest shortfall.
      let seat=-1,need=0;
      for(let i=0;i<quotas.length;i++){
        const left=quotas[i]-1-assigned[i].length;
        if(left>need){need=left;seat=i;}
      }
      const tile=choices[seat].find(id=>used.every(other=>distance(other,id)>=MIN_CITY_DISTANCE));
      if(!tile)return null;
      assigned[seat].push(tile);used.push(tile);pending--;
    }
    return assigned;
  }
  for(let trial=0;trial<3;trial++){
    const random=seededRandom(seed,map.id+'/governor-towns/'+trial);
    const choices=scored.map(list=>list.map(site=>({...site,rank:site.rank+random()*(trial ? 20 : 3)}))
      .sort((a,b)=>a.rank-b.rank).map(site=>site.id));
    const result=assign(choices);
    if(result)return result;
  }
  if(map.scaleFactor===1 && homes.length<=4){
    const packed=packCompactSites(map,candidates,count,distance);
    if(packed){
      const reserved=new Set(packed);
      return assign(scored.map(list=>list.filter(site=>reserved.has(site.id))
        .sort((a,b)=>a.rank-b.rank).map(site=>site.id)));
    }
  }
  return null;
}
