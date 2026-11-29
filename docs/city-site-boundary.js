import {adjacent,chartPerimeter,dX,dY,idFor,pos} from './hex-survey.js';

const edgeKey=(a,b)=>a.join(',')+'>'+b.join(',');

// A local city can have a hole, islands, or a sibling on the same political
// border. Trace its actual visible parcels, omitting edges that face fog.
export function updateCitySiteBoundary(model,change){
  if(!Object.hasOwn(change,'cityTerritoryHexes') && !change.state && !change.board && !change.tiles && !Object.hasOwn(change,'intel'))return;
  model.citySiteBoundary=[];
  const ids=change.cityTerritoryHexes,visible=model.fog?.visible,seat=model.intel?.seat;
  if(!ids?.length || !Number.isInteger(seat) || !visible)return;
  const tiles=[];
  for(const id of new Set(ids)){
    const tile=model.byId.get(id);
    if(tile && visible.has(id) && model.board[id]?.owner===seat)tiles.push(tile);
  }
  const fogEdges=new Set();
  for(const {q,r} of tiles){
    const [x,y]=pos(q,r);
    for(let side=0;side<6;side++){
      const neighbor=idFor(...adjacent(q,r,side));
      if(!model.byId.has(neighbor) || visible.has(neighbor))continue;
      const next=(side+1)%6;
      fogEdges.add(edgeKey([x+dX[side],y+dY[side]],[x+dX[next],y+dY[next]]));
    }
  }
  model.citySiteBoundary=chartPerimeter(tiles).map(points=>({
    points,hidden:points.map((a,i)=>fogEdges.has(edgeKey(a,points[(i+1)%points.length])))
  }));
}

// Move the ink to the municipal side of the line. Rings around holes wind in
// the opposite direction, so their ink also stays on the selected city's land.
function insetCorners(points,distance,pitch){
  const normals=points.map(([x,y],i)=>{
    const [nx,ny]=points[(i+1)%points.length];
    const dx=nx-x,dy=(ny-y)*pitch,length=Math.hypot(dx,dy);
    return [-dy/length,dx/length];
  });
  return points.map(([x,y],i)=>{
    const a=normals[(i+normals.length-1)%normals.length],b=normals[i];
    const offset=distance/(1+a[0]*b[0]+a[1]*b[1]);
    return [x+(a[0]+b[0])*offset,y+(a[1]+b[1])*offset/pitch];
  });
}

export function paintCitySiteBoundary(g,rings,scale,pitch=1){
  if(!rings?.length)return;
  const pen=Math.min(1/(scale*Math.sqrt(pitch)),1.9);
  const inset=Math.min(9,7.7/scale);
  g.save();
  g.beginPath();
  for(const {points,hidden} of rings){
    const corners=insetCorners(points,inset,pitch);
    for(let i=0;i<corners.length;i++){
      if(hidden[i])continue;
      if(i===0 || hidden[i-1])g.moveTo(...corners[i]);
      g.lineTo(...corners[(i+1)%corners.length]);
    }
    if(!hidden.some(Boolean))g.closePath();
  }
  g.lineJoin='round';g.lineCap='round';
  g.setLineDash([5.5*pen,3.5*pen]);
  g.strokeStyle='rgba(53,40,24,.84)';g.lineWidth=3.15*pen;g.stroke();
  g.strokeStyle='#ffda86';g.lineWidth=1.65*pen;g.stroke();
  g.restore();
}
