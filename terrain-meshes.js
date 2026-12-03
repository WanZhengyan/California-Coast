import {W,H,ROW,dX,dY,idFor,pos} from './hex-survey.js';
import {makeMesh,projectMeshPoint} from './scene-mesh.js';
import {sculptLandmark} from './terrain-landmarks.js';

const amber='#d8b66d', cream='#e4d5b1', bark='#735b42', tau=Math.PI*2;
const palette={
  la:{plains:'#b5b57f',urban:'#beafa0',forest:'#829a72',hills:'#b0a77d',mountains:'#c2b197',coast:'#d5c08d',ocean:'#447f89',river:'#5e999b',lake:'#5a9696'},
  sf:{plains:'#a8b789',urban:'#b6b3a5',forest:'#789578',hills:'#a8ae88',mountains:'#b6b4a0',coast:'#d0c69d',ocean:'#497e88',river:'#629a9a',lake:'#629b9d'},
  sd:{plains:'#c6b881',urban:'#c8b39d',forest:'#99a675',hills:'#c0ac7e',mountains:'#c8b198',coast:'#e2c994',ocean:'#42858d',river:'#649da0',lake:'#60a0a1'}
};
const terrainAnchor={plains:3,urban:3,forest:3.6,hills:6,mountains:9,coast:1.5,ocean:0,river:0,lake:0,unknown:0};
const kindOf=t=>t?.waterway==='river'?'river':t?.waterway==='lake'?'lake':Object.hasOwn(terrainAnchor,t?.terrain)?t.terrain:'unknown';
const variantOf=t=>{
  let h=Math.imul(t.q+11477,1103515245)^Math.imul(t.r+817,2654435761);
  return ((h^(h>>>16))>>>0)%4;
};
const regionOf=r=> typeof r==='string' && palette[r]?r:(palette[r?.id]?r.id:'la');
const six=dX.map((x,i)=>[x,dY[i]]);
const twelve=six.flatMap((p,i)=>{const n=six[(i+1)%6];return [p,[(p[0]+n[0])/2,(p[1]+n[1])/2]];});
const colorCache=new Map();
function shade(hex,factor){
  const key=hex+factor;if(colorCache.has(key))return colorCache.get(key);
  const c='#'+[1,3,5].map(i=>Math.min(255,Math.round(parseInt(hex.slice(i,i+2),16)*factor)).toString(16).padStart(2,'0')).join('');
  colorCache.set(key,c);return c;
}

// Borders are fixed at Z=0 and cells meet vertex for vertex. A level platform
// surrounds each piece anchor. Natural ridges break up its shoulders, while
// worked parcels widen the platform to support an entire building footprint.
export function terrainSurface(tile){return terrainAnchor[kindOf(tile)];}
const surfaceCache=new Map();
function capTerrain(type,variant,graded){
  const key=type+'|'+variant+'|'+graded;if(surfaceCache.has(key))return surfaceCache.get(key);
  const z=terrainAnchor[type];
  const faces=[];
  if(!z){
    for(let i=0;i<6;i++)faces.push([[0,0,0],[...six[i],0],[...six[(i+1)%6],0]]);
  }else{
    const rocky=!graded && (type==='mountains'||type==='hills');
    const ring=rocky?twelve:six;
    const rings=[[],[],[]];
    const peaks=type==='mountains'?[34,22,26,18]:[13,10,12,9];
    const primary=[11,1,8,0][variant],secondary=(primary+4+variant%2)%12;
    const proximity=(i,j)=>Math.min(Math.abs(i-j),12-Math.abs(i-j));
    ring.forEach(([x,y],i)=>{
      let relief=z;
      if(rocky){
        const a=proximity(i,primary),b=proximity(i,secondary);
        relief+=Math.max(peaks[variant]*Math.max(0,1-a/2.7),peaks[(variant+2)%4]*.72*Math.max(0,1-b/2.4));
      }
      const inner=graded?.83:.34,mid=graded?.92:rocky?.69:.72;
      rings[0].push([x*inner,y*inner,z]);
      rings[1].push([x*mid,y*mid,graded?z*.53:rocky?relief:z*(.68+.12*(i%2))]);
      rings[2].push([x,y,0]);
    });
    for(let i=0;i<ring.length;i++){
      const j=(i+1)%ring.length;
      faces.push([[0,0,z],rings[0][i],rings[0][j]]);
      for(let k=0;k<2;k++){
        const near=rings[k],far=rings[k+1];
        faces.push([near[i],far[i],far[j]],[near[i],far[j],near[j]]);
      }
    }
  }
  surfaceCache.set(key,faces);return faces;
}
export function terrainFaces(tile,occupied=false){
  const kind=kindOf(tile);
  return capTerrain(kind,kind==='unknown'?0:variantOf(tile),Boolean(occupied || tile?.landmark));
}

// Returns barycentric weights inside a triangle projected onto XY. Using the
// actual triangles keeps tree trunks, selection and the lit ground coincident.
function weights(a,b,c,x,y){
  const abx=b[0]-a[0],aby=b[1]-a[1],acx=c[0]-a[0],acy=c[1]-a[1];
  const det=abx*acy-aby*acx;if(Math.abs(det)<1e-8)return null;
  const dx=x-a[0],dy=y-a[1];
  const v=(dx*acy-dy*acx)/det,w=(abx*dy-aby*dx)/det,u=1-v-w;
  return Math.min(u,v,w)>=-1e-7?[u,v,w]:null;
}
export function terrainHeightAt(tile,x,y,occupied=false){
  if(x===0 && y===0)return terrainSurface(tile);
  for(const [a,b,c] of terrainFaces(tile,occupied)){
    const w=weights(a,b,c,x,y);if(w)return w[0]*a[2]+w[1]*b[2]+w[2]*c[2];
  }
  return 0;
}
function quad(m,a,b,c,d,color){m.triangle(a,b,c,color);m.triangle(a,c,d,color);}
function shoreline(m,mask,type,tile,graded){
  const salt=type==='coast'?'#e4d5a2':'#c5b68b';
  for(let i=0;i<6;i++)if(mask & (1<<i)){
    const a=six[i],b=six[(i+1)%6];
    const inset=(p,f)=>[p[0]*f,p[1]*f,terrainHeightAt(tile,p[0]*f,p[1]*f,graded)+.12];
    const p=inset(a,.995),q=inset(b,.995),u=inset(b,.89),v=inset(a,.89);
    quad(m,p,q,u,v,salt);
    quad(m,p,q,inset(b,.973),inset(a,.973),'#d5e2c7');
  }
}
function cutaway(m,mask,kind){
  const water=['river','lake','ocean'].includes(kind);
  for(let i=0;i<6;i++)if(mask&(1<<i)){
    const a=six[i],b=six[(i+1)%6],v=(p,z)=>[p[0],p[1],z];
    const top=kind==='unknown'?'#455963':water?'#467d81':'#aa9876';
    const middle=kind==='unknown'?'#40505a':water?'#497680':'#c1ae8b';
    const deep=kind==='unknown'?'#374951':water?'#436774':'#8d8070';
    quad(m,v(a,0),v(a,-2.2),v(b,-2.2),v(b,0),top);
    quad(m,v(a,-2.2),v(a,-3.5),v(b,-3.5),v(b,-2.2),middle);
    quad(m,v(a,-3.5),v(a,-9.5),v(b,-9.5),v(b,-3.5),deep);
  }
}
function octa(m,x,y,z,w,d,h,color){
  const corners=[[x-w,y,z+h*.41],[x,y-d,z+h*.46],[x+w,y,z+h*.39],[x,y+d,z+h*.35]];
  for(let i=0;i<4;i++){
    const a=corners[i],b=corners[(i+1)%4];
    m.triangle(a,b,[x-w*.15,y-d*.09,z+h],color);
    m.triangle(b,a,[x,y,z],color);
  }
}
function pine(m,x,y,z,h,color){
  m.box(x,y,z,h*.10,h*.11,h*.48,bark);
  m.cone(x,y,z+h*.23,h*.28,h*.56,color,6);
  m.cone(x-.2,y,z+h*.52,h*.20,h*.48,shade(color,1.08),5);
}
function oak(m,x,y,z,h,color){
  m.box(x,y,z,1.7,1.7,h*.63,bark);
  octa(m,x-.9,y,z+h*.35,h*.40,h*.34,h*.60,color);
  octa(m,x+h*.18,y-.7,z+h*.48,h*.28,h*.23,h*.50,shade(color,1.05));
}
function palm(m,x,y,z,h){
  const top=[x+1.3,y,z+h];m.beam([x-.7,y,z],[x,y,z+h*.52],.88,'#947953');
  m.beam([x,y,z+h*.52],top,.78,'#ad9164');
  for(let i=0;i<7;i++){
    const a=i*tau/7,r=h*.42,vx=Math.cos(a),vy=Math.sin(a);
    const bend=[top[0]+vx*r*.52,top[1]+vy*r*.52,top[2]+2.3];
    const left=[bend[0]-vy*1.3,bend[1]+vx*1.3,bend[2]-.7],right=[bend[0]+vy*1.3,bend[1]-vx*1.3,bend[2]-.7];
    const tip=[top[0]+vx*r,top[1]+vy*r,top[2]-2.1];
    const color=i%2?'#769165':'#688660';
    m.triangle(top,left,bend,color);m.triangle(top,bend,right,color);
    m.triangle(bend,left,tip,color);m.triangle(bend,tip,right,color);
  }
}
// Bungalows and a sidewalk occupy a single corner of the unworked urban hex.
// The rest stays available for units or future construction.
const bungalows=[];
function bungalow(style){
  if(bungalows[style])return bungalows[style];
  const m=makeMesh(),w=[8.2,6.7,7.3][style],d=[6.3,7.5,6.6][style],h=[4.5,4.1,5.3][style];
  const wall=['#ecdbb8','#d6c7ac','#e0c5a0'][style],roof=['#9c6046','#667d79','#a97b56'][style];
  m.box(0,0,-.35,w+.7,d+.7,.9,'#9c8d77');
  m.box(0,0,.55,w,d,h,wall);
  const e=h+.55;
  const p=[-w*.56,-d*.56,e],q=[w*.56,-d*.56,e],r=[q[0],d*.56,e],s=[p[0],r[1],e];
  const ridge=[p[0]*.68,-.45,e+d*.37],ridgeEnd=[q[0]*.68,-.45,ridge[2]];
  quad(m,p,q,ridgeEnd,ridge,roof);quad(m,ridge,ridgeEnd,r,s,roof);
  m.triangle(s,p,ridge,roof);m.triangle(q,r,ridgeEnd,roof);
  m.box(w*.22,-d*.17,e+.7,1.25,1.3,2.5,'#955f47');
  m.box(w*.18,d*.50,1.0,1.3,.28,2.8,'#5a625a');
  m.box(-w*.22,d*.51,2.2,1.8,.28,1.4,'#748b8a');
  m.box(-w*.50,0,2.15,.28,2,1.65,'#809394');
  m.box(w*.18,d*.55,.1,2.6,1.2,.65,'#cbbb9f');
  return bungalows[style]=m.finish();
}
function neighborhood(m,tile,k,detail){
  const yaw=[.39,-.49,2.62,3.65][k],cs=Math.cos(yaw),sn=Math.sin(yaw);
  const point=(x,y)=>[x*cs-y*sn,x*sn+y*cs];
  const ground=(x,y,z=0)=>{const [a,b]=point(x,y);return [a,b,terrainHeightAt(tile,a,b)+z];};
  const street=[[-21,-8],[-8,-7],[7,-6],[22,-5]];
  for(let i=1;i<street.length;i++){
    const [x,y]=street[i-1],[xx,yy]=street[i];
    quad(m,ground(x,y-1.15,.14),ground(xx,yy-1.15,.14),ground(xx,yy+1.15,.14),ground(x,y+1.15,.14),'#9c9b88');
    quad(m,ground(x,y-1.6,.16),ground(xx,yy-1.6,.16),ground(xx,yy-1.15,.16),ground(x,y-1.15,.16),'#d5c8ab');
  }
  const houses=[[-13,-12.5],[9,-12.4],[18,10.5]];
  for(let i=0;i<(detail?3:2);i++){
    const [x,y,z]=ground(...houses[i]);
    m.append(bungalow((i+k)%3),x,y,z,i===2?.78:1,yaw+(i===2?2.4:0));
  }
  const [x,y,z]=ground(-1,-12);
  oak(m,x,y,z,7.3,'#758960');
}

function scenery(m,tile,type,region,k,detail){
  const points=[[-20,-9],[-9,-18],[11,-17],[22,-3],[18,12],[-17,12],[4,21]];
  if(type==='urban'){neighborhood(m,tile,k,detail);return;}
  const count=type==='forest'?(detail?6:3):type==='mountains'?1:type==='hills'?2:type==='coast'?1:2;
  const leaves=region==='sf'?'#587d67':region==='sd'?'#929a65':'#7a9166';
  for(let i=0;i<count;i++){
    const [x,y]=points[(i*3+k)%points.length],z=terrainHeightAt(tile,x,y),h=8+((i*5+k*3)%9);
    if(type==='forest'){
      if(region==='sf'||(k+i)%3===0)pine(m,x,y,z,h+4,leaves);else oak(m,x,y,z,h,leaves);
    }else if(type==='mountains' || (type==='hills' && i===1)){
      octa(m,x,y,z-.3,3.5,2.5,4.3,'#a99b80');
    }else if(type==='coast' && (region!=='sf' && k!==2)){
      palm(m,x,y,z,h+2);
    }else if((type==='coast' || type==='plains') && (i+k)%2===0){
      octa(m,x,y,z,3.6,2.9,2.9,'#a2a076');
    }else oak(m,x,y,z,h*.72,leaves);
  }
}

function deposits(m,type,z){
  const x=15,y=8;
  switch(type){
    case 'grain':
      for(let i=0;i<4;i++){
        const a=x+(i%2)*3,b=y+Math.floor(i/2)*2.7;m.beam([a,b,z],[a+.5,b,z+5],.37,amber);
        for(let j=0;j<3;j++)octa(m,a+(j%2?1:-.5),b,z+2+j,.85,.55,1.8,'#ddbb66');
      }break;
    case 'citrus':
      oak(m,x,y,z,10,'#81935e');for(const [dx,dy,h] of [[-1,2,6],[2,1,7],[0,-2,8]])octa(m,x+dx,y+dy,z+h,1.15,1.15,1.65,'#e8a044');break;
    case 'timber':pine(m,x,y,z,11,'#53745b');pine(m,x+4,y-3,z,9,'#648369');break;
    case 'stone':case 'iron':
      for(const [dx,dy,h] of [[0,0,5],[-3,3,3.2],[4,-1,3.6]])octa(m,x+dx,y+dy,z,3.3,2.8,h,type==='iron'?'#ae8472':'#bcb59e');break;
    case 'fish':
      for(let i=0;i<3;i++){
        const xx=x+i*3-4,yy=y+(i%2)*3;octa(m,xx,yy,z+.1,2.3,.8,1.2,'#acc5bc');
        m.triangle([xx-1.5,yy,z+.7],[xx-3.4,yy-1.1,z+.6],[xx-3.4,yy+1.1,z+.6],cream);
      }break;
  }
}

function water(m,type,mask,k,detail){
  if(type==='river'){
    // Only shores against dry land get banks. Each open side keeps a broad,
    // continuous water surface. Adjacent cells agree on the exact points
    // at which a bank crosses their shared edge.
    const mix=(a,b,t,z)=>[a[0]+(b[0]-a[0])*t,a[1]+(b[1]-a[1])*t,z];
    const inset=(a,t,z)=>[a[0]*t,a[1]*t,z];
    for(let i=0;i<6;i++){
      if(mask&(1<<i))continue;
      const prev=(i+5)%6,next=(i+1)%6,a=six[i],b=six[next];
      const middle=mix(a,b,.5,.12),outer=[[...a,.12],middle,[...b,.12]];
      const bankStart=mask&(1<<prev)?mix(a,six[prev],.19,.13):inset(a,.81,.13);
      const bankEnd=mask&(1<<next)?mix(b,six[(i+2)%6],.19,.13):inset(b,.81,.13);
      const inner=[bankStart,inset(middle,.78+.025*((i+k)%3),.12),bankEnd];
      const crown=outer.map((p,j)=>mix(p,inner[j],.54,1.1));
      const toes=outer.map((p,j)=>mix(p,inner[j],.87,.29));
      for(let j=0;j<2;j++){
        quad(m,outer[j],outer[j+1],crown[j+1],crown[j],'#9daa8c');
        quad(m,crown[j],crown[j+1],toes[j+1],toes[j],'#b9b491');
        quad(m,toes[j],toes[j+1],inner[j+1],inner[j],'#c6c6a5');
      }
    }
  }
  if(detail)for(let i=0;i<2;i++){
    const x=(k*11+i*13)%26-13,y=(k*9+i*15)%27-14,s=i?4.8:6.5;
    m.triangle([x-s,y,.15],[x+s,y+.15,.15],[x+s*.1,y+1,.28],type==='ocean'?'#70a2a5':'#8cbbaf');
  }
}
export function terrainMeshKey(tile,options={}){
  const hidden=options.unknown||options.explored===false||kindOf(tile)==='unknown';
  const outer=(options.outerMask||0)&63;
  if(hidden)return 'mist|'+outer;
  const kind=kindOf(tile),occupied=Boolean(options.occupied),region=regionOf(options.region);
  const wetEdges=kind==='ocean'||kind==='lake'?0:(options.shoreMask||0)&63;
  return [region,kind,variantOf(tile),occupied?1:0,wetEdges,outer,options.detail===false?0:1,
    occupied?'':tile.landmark||'',occupied?'':options.resource||''].join('|');
}
// The same coastal shelf or stand of trees is uploaded once and instanced by
// the renderer. Bound the cache across regional changes and long campaigns.
const terrainMeshes=new Map();
export function buildTerrainMesh(tile,options={}){
  const key=terrainMeshKey(tile,options);
  if(terrainMeshes.has(key))return terrainMeshes.get(key);
  const mesh=sculptTerrain(tile,options);
  if(terrainMeshes.size>=400)terrainMeshes.delete(terrainMeshes.keys().next().value);
  terrainMeshes.set(key,mesh);
  return mesh;
}
function sculptTerrain(tile,options){
  const m=makeMesh(),hidden=options.unknown||options.explored===false||kindOf(tile)==='unknown',outer=(options.outerMask||0)&63;
  if(hidden){
    for(const f of capTerrain('unknown',0,false))m.triangle(...f,'#324952');
    cutaway(m,outer,'unknown');return m.finish();
  }
  const type=kindOf(tile),region=regionOf(options.region),k=variantOf(tile),detail=options.detail!==false;
  const occupied=Boolean(options.occupied),graded=occupied||Boolean(tile.landmark);
  const base=palette[region][type]||palette[region].plains,anchor=terrainSurface(tile),isWater=anchor===0;
  const tint=[.98,1,1.017,1.032][k],shaded=shade(base,tint);
  for(const f of terrainFaces(tile,graded)){
    const h=(f[0][2]+f[1][2]+f[2][2])/3;
    let stone=shaded;
    if(type==='mountains' && h>17)stone=h>23?'#c0b39a':'#aca88a';
    else if(type==='hills' && h>9)stone=shade(base,1.039);
    m.triangle(...f,stone);
  }
  const wetEdges=(options.shoreMask||0)&63;
  if(isWater)water(m,type,wetEdges,k,detail && !occupied);
  else if(wetEdges)shoreline(m,wetEdges,type,tile,graded);
  cutaway(m,outer,type);
  if(!occupied){
    if(tile.landmark)sculptLandmark(m,tile.landmark,anchor);
    else if(!isWater)scenery(m,tile,type,region,k,detail);
    if(options.resource)deposits(m,options.resource,terrainHeightAt(tile,15,8,graded));
  }
  return m.finish();
}

// A finite, solid survey base runs below the playable coastline. Only the
// already-sanitized perimeter survey supplies its material gradient.
const apronSwatches={
  ocean:[77,119,129],river:[91,135,141],lake:[91,135,141],coast:[170,166,132],
  forest:[116,140,118],plains:[152,159,128],urban:[149,153,137],
  hills:[151,147,125],mountains:[160,152,138]
};
const mistSwatch=[76,95,103];
function apronColor(samples,x,y,gain){
  const closest=[];
  for(const sample of samples){
    const dx=x-sample.point[0],dy=y-sample.point[1],d=dx*dx+dy*dy;
    if(closest.length===3 && d>=closest[2].d)continue;
    let index=closest.findIndex(p=>d<p.d);if(index<0)index=closest.length;
    closest.splice(index,0,{d,color:apronSwatches[sample.terrain]||mistSwatch});
    if(closest.length>3)closest.pop();
  }
  if(!closest.length)return '#4c5f67';
  const rgb=[0,0,0];let total=0;
  for(const p of closest){
    const w=1/(p.d+500);total+=w*w;
    for(let i=0;i<3;i++)rgb[i]+=w*w*p.color[i];
  }
  return '#'+rgb.map(c=>Math.min(255,Math.round(c*gain/total)).toString(16).padStart(2,'0')).join('');
}
export function buildTerrainApron(rect,samples=[]){
  const mesh=makeMesh(),width=rect.right-rect.left,height=rect.bottom-rect.top;
  if(!(width>0 && height>0))return mesh.finish();
  const cols=Math.max(2,Math.min(40,Math.ceil(width/125))),rows=Math.max(2,Math.min(40,Math.ceil(height/125)));
  const column=width/cols,row=height/rows;
  function vertex(i,j){
    const edge=i===0||j===0||i===cols||j===rows;
    return [rect.left+i*column,rect.top+j*row,edge?-12.4:-10.2-.8*(1+Math.sin(i*2.3+j*3.7))];
  }
  function side(a,b){
    const at=(p,z)=>[p[0],p[1],z];
    quad(mesh,a,at(a,-15),at(b,-15),b,'#a19b86');
    quad(mesh,at(a,-15),at(a,-20),at(b,-20),at(b,-15),'#756f63');
  }
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const a=vertex(i,j),b=vertex(i+1,j),c=vertex(i+1,j+1),d=vertex(i,j+1);
    const ink=apronColor(samples,(a[0]+c[0])/2,(a[1]+c[1])/2,1+.022*Math.sin(.83*i+1.7*j));
    mesh.triangle(a,b,d,ink);mesh.triangle(b,c,d,ink);
    if(j===0)side(a,b);if(i===cols-1)side(b,c);
    if(j===rows-1)side(c,d);if(i===0)side(d,a);
  }
  return mesh.finish();
}

// At a fixed screen pixel, depth increases with Z along an orthographic ray.
// Its ground intersection and maximum possible relief bound the few candidate
// hexes without scanning a region. Projected facets handle self-occluding ridges.
export function pickTerrainTile(camera,sx,sy,byId,{isExplored,isOccupied}={}){
  const pitch=camera.pitch??1,scale=camera.scale;
  if(!(pitch>0 && scale>0) || !byId)return null;
  const yaw=camera.yaw||0,cos=Math.cos(yaw),sin=Math.sin(yaw);
  const u=(sx-camera.width/2)/scale,v=(sy-camera.height/2)/(scale*pitch);
  const x0=camera.cx+u*cos+v*sin,y0=camera.cy-u*sin+v*cos;
  const travel=44*Math.sqrt(Math.max(0,1-pitch*pitch))/pitch;
  const x1=x0+travel*sin,y1=y0+travel*cos;
  const minRow=Math.ceil((Math.min(y0,y1)-H)/ROW),maxRow=Math.floor(Math.max(y0,y1)/ROW);
  const left=Math.min(x0,x1),right=Math.max(x0,x1);
  let front=-Infinity,hit=null;
  for(let r=minRow;r<=maxRow;r++){
    const offset=(r&1)*.5;
    const minCol=Math.ceil(left/W-1-offset),maxCol=Math.floor(right/W-offset);
    for(let q=minCol;q<=maxCol;q++){
      const id=idFor(q,r),tile=byId instanceof Map?byId.get(id):byId[id];if(!tile)continue;
      const [cx,cy]=pos(q,r);
      const faces=isExplored && !isExplored(tile)?capTerrain('unknown',0,false):terrainFaces(tile,isOccupied?.(tile));
      const projected=new Map();
      function project(p){
        if(!projected.has(p))projected.set(p,projectMeshPoint(camera,cx+p[0],cy+p[1],p[2]));
        return projected.get(p);
      }
      for(const [a,b,c] of faces){
        const w=weights(project(a),project(b),project(c),sx,sy);if(!w)continue;
        const z=w[0]*a[2]+w[1]*b[2]+w[2]*c[2];
        if(z>front+1e-7){front=z;hit=id;}
      }
    }
  }
  return hit;
}
