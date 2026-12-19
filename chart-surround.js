import {surfaceFields,fieldSize} from './surface-light.js';
import {W,H,ROW,dX,dY,adjacent,idFor,pos} from './hex-survey.js';

// A radar-equipped port has the longest sight radius: four hexes. The outer
// half-hex keeps the last observed shoreline or trees inside the sheet.
export function surroundExtent(extent) {
  const left=extent.left-W*4.5,right=extent.right+W*4.5;
  const top=extent.top-ROW*4-H/2,bottom=extent.bottom+ROW*4+H/2;
  return {left,top,right,bottom,width:right-left,height:bottom-top};
}

export function perimeterTiles(tiles) {
  const ids=new Set(tiles.map(t=>t.id));
  return tiles.filter(t=>Array.from({length:6},(_,i)=>adjacent(t.q,t.r,i)).some(([q,r])=>!ids.has(idFor(q,r))));
}

export function exteriorPath(rect,frame) {
  const path=new Path2D();
  path.moveTo(rect.left,rect.top);path.lineTo(rect.right,rect.top);
  path.lineTo(rect.right,rect.bottom);path.lineTo(rect.left,rect.bottom);path.closePath();
  path.addPath(frame);
  return path;
}

// Public coordinates outside the campaign footprint. The underlying regional
// survey covers the cut-off corners of the peninsula; beyond its last row or
// column, extend the coast from the nearest cartographic sample. Never copy
// names, landmarks, resources, improvements or other game state to scenery.
export function scenicFringe(region,byId,rect) {
  const atlas=region?.terrainAtlas || [...byId.values()],samples=new Map(atlas.map(t=>[t.id,t]));
  let maxQ=0,maxR=0;for(const t of atlas){maxQ=Math.max(maxQ,t.q);maxR=Math.max(maxR,t.r);}
  const fringe=new Map();
  for(let r=Math.ceil(rect.top/ROW);r<=Math.floor((rect.bottom-H)/ROW);r++){
    const shift=(r&1)*.5;
    for(let q=Math.ceil(rect.left/W-shift);q<=Math.floor(rect.right/W-1-shift);q++){
      const id=idFor(q,r);
      if(byId.has(id))continue;
      const source=samples.get(idFor(Math.min(maxQ,Math.max(0,q)),Math.min(maxR,Math.max(0,r))));
      if(source)fringe.set(id,{id,q,r,source});
    }
  }
  return fringe;
}

export function chartedScenery(fringe,byId,fog) {
  const result=new Map();
  const ids=fog?fog.edgeChart:fringe.keys();
  for(const id of ids || []){
    const entry=fringe.get(id);if(!entry)continue;
    const {q,r,source}=entry;
    // A source beyond the rectangular atlas can coincide with a playable
    // border cell; its real terrain is private until that cell is explored.
    if(fog && byId.has(source.id) && !fog.explored.has(source.id))continue;
    result.set(id,{id,q,r,terrain:source.terrain,...(source.waterway && {waterway:source.waterway}),
      remembered:Boolean(fog && !fog.edgeSight.has(id))});
  }
  return result;
}

let fogPaper;
function mistPaper(){
  if(fogPaper)return fogPaper;
  const size=fieldSize*2,mask=fieldSize-1,noise=surfaceFields();
  const canvas=typeof OffscreenCanvas==='function'?new OffscreenCanvas(size,size):document.createElement('canvas');
  canvas.width=canvas.height=size;
  const g=canvas.getContext('2d'),pixels=g.createImageData(size,size);
  // Fold several scales of the same periodic field into a marine cloud layer.
  // It is drawn once and contains no samples of the game world.
  const field=(x,y)=>noise[4*((Math.floor(x)&mask)+(Math.floor(y)&mask)*fieldSize)]/255;
  for(let j=0;j<size;j++)for(let i=0;i<size;i++){
    const wind=field(i/2+66,j/2+39)-.5;
    const x=i/2+wind*28,y=j/2+wind*20;
    const wide=field(x,y),curl=field(2*x-y,2*y+x),wisp=field(6*x,6*y);
    const density=.57*wide+.29*curl+.14*wisp;
    const light=(density-.5)*67+(wide-field(x-5,y-3))*26;
    const k=(j*size+i)*4;
    pixels.data[k]=48+light;
    pixels.data[k+1]=70+light;
    pixels.data[k+2]=81+light*.9;
    pixels.data[k+3]=255;
  }
  g.putImageData(pixels,0,0);fogPaper=canvas;
  return canvas;
}

// Irregular banks lie just past the charted coast. Only known coordinates
// shape the silhouette; the contents of a hidden hex never reach this path.
export function mistBanks(known,byId,scenery) {
  const path=new Path2D();
  function bank(tile) {
    const [x,y]=pos(tile.q,tile.r);
    for(let i=0;i<6;i++){
      const neighbor=idFor(...adjacent(tile.q,tile.r,i));
      if(known.has(neighbor)||scenery.has(neighbor))continue;
      const j=(i+1)%6,ax=x+dX[i],ay=y+dY[i],bx=x+dX[j],by=y+dY[j];
      const mx=(ax+bx)/2,my=(ay+by)/2,bend=.12+.06*Math.sin(tile.q*3.7+tile.r*1.9+i);
      path.moveTo(ax,ay);path.quadraticCurveTo(mx+(mx-x)*bend,my+(my-y)*bend,bx,by);
    }
  }
  for(const id of known){const tile=byId.get(id);if(tile)bank(tile);}
  for(const tile of scenery.values())bank(tile);
  return path;
}

export function paintMist(g,rect,banks){
  g.save();g.fillStyle=g.createPattern(mistPaper(),'repeat') || '#354951';
  g.fillRect(rect.left,rect.top,rect.width,rect.height);
  if(banks){
    g.lineCap='round';g.lineJoin='round';
    for(const [width,ink] of [[52,'#a1c0c108'],[33,'#93b4ba0c'],[21,'#a7c5c514'],[12,'#bbd2c921'],[5,'#cfdbcd2b']]){
      g.lineWidth=width;g.strokeStyle=ink;g.stroke(banks);
    }
  }
  g.restore();
}

// Ink the same district geography as the physical fringe in the overhead atlas.
const pigments={ocean:'#548f96',river:'#699e9c',lake:'#6ca4a0',coast:'#cebc94',plains:'#b5bc8c',forest:'#96aa83',
  urban:'#bfb59c',hills:'#aaae84',mountains:'#b0a384'};
export function paintScenicDistrict(g,tile,wetSides) {
  const [x,y]=pos(tile.q,tile.r),kind=tile.waterway || tile.terrain,water=['ocean','river','lake'].includes(kind);
  g.save();g.translate(x,y);
  g.beginPath();for(let i=0;i<6;i++)i?g.lineTo(dX[i],dY[i]):g.moveTo(dX[i],dY[i]);g.closePath();
  g.clip();g.fillStyle=pigments[kind] || pigments.plains;g.fillRect(-W/2,-H/2,W,H);
  for(let i=0;i<6;i++)if(wetSides & 1<<i){
    const j=(i+1)%6;
    g.beginPath();g.moveTo(dX[i],dY[i]);g.lineTo(dX[j],dY[j]);
    g.lineWidth=5;g.strokeStyle='#dbceaa';g.stroke();
  }
  let seed=Math.imul(tile.q+109,128391)^Math.imul(tile.r+243,918213);
  const rand=()=>{seed=(Math.imul(seed,1664525)+1013904223)>>>0;return seed/4294967296;};
  for(let i=0;i<10;i++){
    const u=(rand()-.5)*W,v=(rand()-.5)*H;
    g.beginPath();
    if(water){
      g.moveTo(u-5,v);g.quadraticCurveTo(u,v+1.8,u+5,v-.3);g.strokeStyle='#c3dcd28c';g.lineWidth=.9;g.stroke();
    }else if(kind==='forest'){
      const h=6+rand()*4;g.moveTo(u,v-h);g.lineTo(u+3.6,v);g.lineTo(u-3.6,v);
      g.fillStyle='#587654';g.fill();
    }else if(kind==='mountains'||kind==='hills'){
      g.moveTo(u-9,v+3);g.quadraticCurveTo(u,v-8,u+11,v+2);
      g.strokeStyle='#d0c39f';g.lineWidth=1.6;g.stroke();
    }else{
      g.moveTo(u-2,v-1);g.lineTo(u,v+.7);g.lineTo(u+2,v-2);g.strokeStyle='#888e7199';g.lineWidth=.9;g.stroke();
    }
  }
  if(tile.remembered){g.fillStyle='#24333c9c';g.fillRect(-W/2,-H/2,W,H);}
  g.restore();
}
