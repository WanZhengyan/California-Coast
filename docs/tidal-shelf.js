import {dX,dY} from './hex-survey.js';

// Navigation numbers the east edge first. Map geometry starts at the northeast edge.
export function shorelineMask(tile) {
  if(!tile?.sharedWaterway || tile.terrain==='ocean')return 0;
  const edges=tile.shoreEdges || 0;
  return ((edges<<1) | (edges>>5)) & 63;
}

const shelfBands=[['#488b95',.62],['#73b2ac',.87],['#d9cda4',1]];
const shelves=new Map();
export function tidalShelf(mask) {
  if(shelves.has(mask))return shelves.get(mask);
  const edge=dX.flatMap((x,i)=>{
    const j=(i+1)%6;
    return [[x,dY[i]],[(x+dX[j])/2,(dY[i]+dY[j])/2]];
  });
  const shore=edge.map((_,i)=>{
    const side=i>>1;
    if(i%2)return mask & (1<<side) ? .64+.018*(side%3) : 1;
    return (mask & (1<<side)) && (mask & (1<<((side+5)%6))) ? .76 : 1;
  });
  const bands=[];
  const point=(i,t)=>edge[i].map(v=>v*(1-t*(1-shore[i])));
  for(let i=0;i<12;i++){
    if(!(mask & (1<<(i>>1))))continue;
    const j=(i+1)%12;
    let outer=0;
    for(const [color,inner] of shelfBands){
      bands.push({color,points:[point(i,outer),point(j,outer),point(j,inner),point(i,inner)]});
      outer=inner;
    }
  }
  // Berth vessels at the middle of the longest connected bank. A one-sided
  // landing places the hull on the inlet even when a building occupies its land.
  let quay=null;
  for(let i=0;i<6 && mask;i++){
    if(!(mask & (1<<i)) || (mask!==63 && (mask & (1<<((i+5)%6)))))continue;
    let count=1;
    while(count<6 && (mask & (1<<((i+count)%6))))count++;
    const side=(i+Math.floor((count-1)/2))%6;
    const [x,y]=edge[side*2+1];
    const a=edge[side*2],b=edge[(side*2+2)%12];
    quay={x:.88*x,y:.88*y,angle:Math.atan2(b[1]-a[1],b[0]-a[0])};
    break;
  }
  const geometry={shore,bands,quay};shelves.set(mask,geometry);return geometry;
}
