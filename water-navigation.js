import {isIslandMap} from './water-layout.js';

// Legacy dry-map saves used unrestricted fishing range checks and carried no
// fleet logistics. The archipelago was introduced with modern naval rules.
export function usesNavalRules(state) {
  return Boolean(state.waterways) || isIslandMap(state.mapId);
}

export function waterKind(tile) {
  if (tile?.terrain!=='ocean') return null;
  return tile.waterway==='river' || tile.waterway==='lake' ? tile.waterway : 'sea';
}

export function navigableTile(tile) {
  return Boolean(tile && (tile.terrain==='ocean' || tile.sharedWaterway));
}

// Bit zero is the east edge; the other five proceed clockwise. A headland
// with water on opposite sides gets one continuous landing, never a shortcut
// through the dry ridge. Ties use the first start edge in compass order.
const bit=edge=>1<<((edge+6)%6);
const shoreMask=Array.from({length:64},(_,water)=>{
  if(water===63)return water;
  let best=0,length=0;
  for(let edge=0;edge<6;edge++){
    if(!(water & bit(edge)) || (water & bit(edge-1)))continue;
    let count=0,run=0;
    while(water & bit(edge+count)){run|=bit(edge+count);count++;}
    if(count>length){best=run;length=count;}
  }
  return best;
});

function edgeTo(from,to) {
  const shift=from.r & 1;
  if(to.r===from.r)return to.q>from.q ? 0 : 3;
  if(to.r>from.r)return to.q===from.q+shift ? 1 : 2;
  return to.q===from.q+shift ? 5 : 4;
}

export function markSharedWaterways(map, surveyedBanks={}) {
  const tiles=map.tiles.map(tile=>{
    let edges=0;
    if(tile.terrain!=='ocean' && tile.terrain!=='mountains'){
      if(Object.hasOwn(surveyedBanks,tile.id))edges=surveyedBanks[tile.id];
      else {
        for(const id of map.neighbors(tile.id)){
          const neighbor=map.byId[id];
          if(neighbor.terrain==='ocean')edges|=bit(edgeTo(tile,neighbor));
        }
        edges=shoreMask[edges];
      }
    }
    const shared=Boolean(edges || tile.waterway==='river');
    if(shared===Boolean(tile.sharedWaterway) && edges===(tile.shoreEdges || 0))return tile;
    const copy={...tile};
    if(shared)copy.sharedWaterway=true;
    else delete copy.sharedWaterway;
    if(edges)copy.shoreEdges=edges;
    else delete copy.shoreEdges;
    return copy;
  });
  const byId=Object.fromEntries(tiles.map(tile=>[tile.id,tile]));
  return {...map,tiles,byId,terrainAtlas:map.terrainAtlas.map(tile=>byId[tile.id] || tile)};
}

// Callers supply adjacent hexes. Two banks join only at a shared wet corner,
// so a ship following one shore cannot cross a dry strip into another basin.
export function navigableStep(from,to) {
  if(!navigableTile(from) || !navigableTile(to))return false;
  if(from.terrain==='ocean' && to.terrain==='ocean')return true;
  const edge=edgeTo(from,to);
  if(from.terrain==='ocean')return Boolean(to.shoreEdges & bit(edge+3));
  if(to.terrain==='ocean')return Boolean(from.shoreEdges & bit(edge));
  return Boolean(((from.shoreEdges & bit(edge-1)) && (to.shoreEdges & bit(edge+4))) ||
    ((from.shoreEdges & bit(edge+1)) && (to.shoreEdges & bit(edge+2))));
}

// Follow adjacent navigable hexes, never an overland bridge link. A private chart can
// restrict the traversal before reading an unknown tile's terrain.
export function waterDistances(start,byId,neighbors,limit=Infinity,charted) {
  const steps=new Map();
  if ((charted && !charted.has(start)) || !navigableTile(byId[start])) return steps;
  const queue=[start];steps.set(start,0);
  for(let i=0;i<queue.length;i++) {
    const id=queue[i],distance=steps.get(id);
    if (distance===limit) continue;
    for(const next of neighbors(id)){
      if(steps.has(next) || (charted && !charted.has(next)) || !navigableStep(byId[id],byId[next]))continue;
      steps.set(next,distance+1);queue.push(next);
    }
  }
  return steps;
}
