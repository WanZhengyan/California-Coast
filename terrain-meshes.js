import {W,H,ROW,dX,dY,idFor,pos} from './hex-survey.js';
import {shorelineMask,tidalShelf} from './tidal-shelf.js';
import {cameraUnproject} from './map-camera.js';
import {makeMesh,meshHitHeight,projectMeshPoint} from './scene-mesh.js';
import {material} from './surface-light.js';
import {sculptLandmark} from './terrain-landmarks.js';
import {sculptDepositGroup} from './deposit-meshes.js';

const bark='#735b42', tau=Math.PI*2;
const palette={
  'channel-islands':{plains:'#beb366',urban:'#c6b28e',forest:'#809e57',hills:'#c3924d',mountains:'#aa8770',coast:'#edca82',ocean:'#135e76',river:'#428f95',lake:'#449a9c'},
  catalina:{plains:'#c2b16e',urban:'#c7ac87',forest:'#899e59',hills:'#c49950',mountains:'#ac8b74',coast:'#eac888',ocean:'#145c70',river:'#428f95',lake:'#449a9c'},
  la:{plains:'#b3b565',urban:'#cbb791',forest:'#789b57',hills:'#c9a452',mountains:'#b39278',coast:'#dabc87',ocean:'#145772',river:'#418f9b',lake:'#3b9098'},
  sf:{plains:'#9db674',urban:'#bfba97',forest:'#67976a',hills:'#b2aa62',mountains:'#a99b84',coast:'#d0bd8a',ocean:'#145068',river:'#468e9b',lake:'#429597'},
  sd:{plains:'#cfb66b',urban:'#d0b691',forest:'#8ea75b',hills:'#d5a457',mountains:'#be9376',coast:'#edcb87',ocean:'#115f75',river:'#429598',lake:'#439899'}
};
const terrainAnchor={plains:3,urban:3,forest:3.6,hills:6,mountains:9,coast:1.5,ocean:0,river:0,lake:0,unknown:0};
const soil={la:'#afab77',sf:'#a0a77b',sd:'#bdac75',catalina:'#b7ac73','channel-islands':'#b5ab70'};
const kindOf=t=>t?.waterway==='river'?'river':t?.waterway==='lake'?'lake':Object.hasOwn(terrainAnchor,t?.terrain)?t.terrain:'unknown';
const variantOf=t=>{
  let h=Math.imul(t.q+11477,1103515245)^Math.imul(t.r+817,2654435761);
  return ((h^(h>>>16))>>>0)%4;
};
// Eight reusable profiles keep neighboring towns and ridges distinct.
// The four original deposit orientations stay independent of the surface.
function paintVariant(t){
  let n=Math.imul(t.q+71,73856093)^Math.imul(t.r+13,19349663);
  n=Math.imul(n^(n>>>16),2246822519);
  return ((n^(n>>>13))&5) | (((t.q+t.r)&1)<<1);
}
const regionOf=r=> typeof r==='string' && palette[r]?r:(palette[r?.id]?r.id:'la');
const ridgeOf=tile=>tile.terrain==='mountains'||tile.terrain==='hills'?paintVariant(tile):0;
const six=dX.map((x,i)=>[x,dY[i]]);
const twelve=six.flatMap((p,i)=>{const n=six[(i+1)%6];return [p,[(p[0]+n[0])/2,(p[1]+n[1])/2]];});
const colorCache=new Map();
function shade(hex,factor){
  const key=hex+factor;if(colorCache.has(key))return colorCache.get(key);
  const c='#'+[1,3,5].map(i=>Math.min(255,Math.round(parseInt(hex.slice(i,i+2),16)*factor)).toString(16).padStart(2,'0')).join('');
  colorCache.set(key,c);return c;
}

// The spine follows one side of the pass. Near the crest, broad shoulders
// alternate with narrow spurs. Only the apron reaches the shared tile rim.
const massifs=[
  [11,2,38,.72],[2,11,32,.65],[10,0,40,.83],[0,9,41,.59],
  [1,3,37,.78],[10,7,34,.68],[9,11,39,.9],[2,5,36,.62]
];
function massifSection(x,y,i,k,z){
  const [peak,spur,height,ratio]=massifs[k];
  const distance=j=>Math.min(Math.abs(i-j),12-Math.abs(i-j));
  const a=distance(peak),b=distance(spur);
  const shoulder=Math.max(0,1-a*.32,ratio*(1-b*.34));
  const tooth=Math.max(0,1-a*.42,ratio*(1-b*.47));
  const fold=Math.sin(i*11.7+k*3.4),rift=Math.cos(i*3.04-k*.79);
  const crest=height*(.52*shoulder+.48*tooth);
  const ledge=height*shoulder*(.38+.14*rift);
  const high=crest+(1-shoulder)*(6+fold*2);
  // A harder band survives erosion on one side of each broken summit.
  const ledges=i===(peak+(k%2?11:1))%12 || i===(spur+1)%12;
  const brow=ledges ? Math.max(high, height*(a===1?.84:.79*ratio)) : high;
  const radius=.346+.038*fold+.046*(b===0);
  // A short, tilted crown breaks the triangular profile. Shear the spurs
  // across the fall line, tapering the offset before the shared rim.
  const row=(r,h,t)=>[(x-t*y)*r,(y+t*x)*r,h];
  return [
    row(.13+.018*fold,z+crest*(.28+.135*fold)+rift,.068*fold),
    row(radius-.09,brow*(.94+.054*rift),.06*rift),
    row(radius,ledges ? brow*.93 : high,.055*rift),
    row(.54+.021*rift,high*(.72+.2*fold),-.054*rift),
    row(.68+.045*fold,3.6+ledge+fold,.038*fold),
    row(.86+.045*fold,2+ledge*(.35+.12*rift),.033*rift)
  ];
}

// Borders are fixed at Z=0 and cells meet vertex for vertex. A level platform
// surrounds each piece anchor. Natural ridges break up its shoulders, while
// worked parcels widen the platform to support an entire building footprint.
export function terrainSurface(tile){return terrainAnchor[kindOf(tile)];}
const surfaceCache=new Map();
function capTerrain(type,variant,graded,shelf=0){
  const key=type+'|'+variant+'|'+graded+'|'+shelf;if(surfaceCache.has(key))return surfaceCache.get(key);
  const z=terrainAnchor[type];
  const faces=[];
  if(!z){
    for(let i=0;i<6;i++)faces.push([[0,0,0],[...six[i],0],[...six[(i+1)%6],0]]);
  }else{
    const rocky=!graded && (type==='mountains'||type==='hills');
    const ring=rocky || shelf?twelve:six;
    const shoreline=shelf && tidalShelf(shelf).shore;
    const mountain=type==='mountains';
    const rings=Array.from({length:rocky?(mountain?7:4):3},()=>[]);
    const peaks=[11,9,13,8,10,12,9,11];
    const primary=[11,2,9,0,1,10,8,3][variant];
    const secondary=(primary+[4,8,3,8,9,5,4,7][variant])%12;
    const proximity=(i,j)=>Math.min(Math.abs(i-j),12-Math.abs(i-j));
    ring.forEach(([x,y],i)=>{
      // A pass runs through the middle for units. Spurs rise asymmetrically
      // around it, then break into gentler foothills at the shared edge.
      const land=shoreline ? shoreline[i] : 1;
      x*=land;y*=land;
      if(rocky && mountain){
        massifSection(x,y,i,variant,z).forEach((p,j)=>rings[j].push(p));
      }else if(rocky){
        const a=proximity(i,primary),b=proximity(i,secondary);
        const ridge=Math.max(0,1-a/(2.6+.4*(variant%3)),(.36+.13*(variant%4))*Math.max(0,1-b/2.5));
        const jitter=Math.sin(i*13.1+variant*3.73);
        const crag=Math.cos(i*4.7+variant);
        const inner=.23+.027*jitter,mid=.53+.075*crag;
        const high=peaks[variant]*ridge;
        const saddle=z*(.83+.065*jitter)+high*.55;
        rings[0].push([x*inner,y*inner,saddle]);
        const summit=z*(.63+.16*jitter)+high;
        rings[1].push([x*mid,y*mid,summit]);
        const toe=.79+.043*jitter;
        rings[2].push([x*toe,y*toe,Math.max(1,z*.38+high*(.28+.105*jitter))]);
      }else{
        const inner=graded?.83:.34,mid=graded?.92:.72;
        rings[0].push([x*inner,y*inner,z]);
        rings[1].push([x*mid,y*mid,graded?z*.53:z*(.68+.12*(i%2))]);
      }
      rings.at(-1).push([x,y,0]);
    });
    for(let i=0;i<ring.length;i++){
      const j=(i+1)%ring.length;
      faces.push([[0,0,z],rings[0][i],rings[0][j]]);
      if(shoreline && (shoreline[i]<1 || shoreline[j]<1)){
        const edge=rings.at(-1);
        faces.push([edge[i],[...ring[i],0],[...ring[j],0]],[edge[i],[...ring[j],0],edge[j]]);
      }
      for(let k=0;k<rings.length-1;k++){
        const near=rings[k],far=rings[k+1];
        // Follow the high edge across a crease instead of cutting every
        // panel on the same diagonal. Both triangles also drive ray picking.
        if(rocky && near[i][2]+far[j][2]<near[j][2]+far[i][2])
          faces.push([near[i],far[i],near[j]],[far[i],far[j],near[j]]);
        else faces.push([near[i],far[i],far[j]],[near[i],far[j],near[j]]);
      }
    }
  }
  surfaceCache.set(key,faces);return faces;
}
export function terrainFaces(tile,occupied=false){
  const kind=kindOf(tile);
  const graded=Boolean(occupied || tile?.landmark);
  return capTerrain(kind,kind==='unknown'||graded?0:ridgeOf(tile),graded,shorelineMask(tile));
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
function outcrop(m,tile,x,y,r,h,color,angle){
  // Long fractured slabs dip in the same direction within each outcrop.
  // Sink every foot into the actual slope, including the downhill face.
  const z=terrainHeightAt(tile,x,y),cs=Math.cos(angle),sn=Math.sin(angle);
  const base=[],top=[];
  for(let i=0;i<5;i++){
    const a=i*tau/5,dx=r*Math.cos(a),dy=r*.7*Math.sin(a);
    const u=dx*cs-dy*sn,v=dx*sn+dy*cs,s=.51+.19*(i%2);
    base.push([x+u,y+v,Math.min(z,terrainHeightAt(tile,x+u,y+v))-.7]);
    top.push([x+u*s,y+v*s,z+(.49+.26*Math.cos(a))*h]);
  }
  m.material(material.stone);
  for(let i=0;i<5;i++){
    const j=(i+1)%5;
    quad(m,base[i],base[j],top[j],top[i],color);
    if(i>0 && j)m.triangle(top[0],top[i],top[j],shade(color,1.14));
  }
  m.material(material.scenery);
}
// The innermost shelf follows the navigable inlet. A wet line and pockets
// of dry sand feather that angular edge without narrowing the ship berth.
function foreshore(m,tile,shelf,graded,k,rocks){
  for(let i=0;i<12;i++){
    const j=(i+1)%12;
    if(shelf.shore[i]===1 && shelf.shore[j]===1)continue;
    const point=t=>{
      const lerp=d=>twelve[i][d]*shelf.shore[i]*(1-t)+twelve[j][d]*shelf.shore[j]*t;
      const phase=k*4.17+(i+t)*Math.PI*1.5;
      const x=lerp(0),y=lerp(1),width=.895+.037*Math.sin(phase);
      const surf=Math.min(1.032+.022*Math.cos(phase),1/(shelf.shore[i]*(1-t)+shelf.shore[j]*t));
      return [[x*surf,y*surf,.14],[x*.983,y*.983,terrainHeightAt(tile,x*.983,y*.983,graded)+.16],
        [x*width,y*width,terrainHeightAt(tile,x*width,y*width,graded)+.12]];
    };
    m.material(material.sand);
    let edge=point(0);
    for(let s=1;s<=3;s++){
      const next=point(s/3);
      quad(m,edge[0],next[0],next[1],edge[1],'#cebb8b');
      quad(m,edge[1],next[1],next[2],edge[2],'#ead39e');
      edge=next;
    }
    if(!rocks || (i+k)%3!==1)continue;
    const [x,y]=point(.48)[1],angle=Math.atan2(y,x)+1.15;
    const r=3.15+.42*((i+k)%4);
    outcrop(m,tile,x,y,r,r*1.25,'#756f63',angle);
    outcrop(m,tile,x*.91+r*Math.cos(angle),y*.91+r*Math.sin(angle),r*.72,r*.77,'#928570',angle+.21);
  }
}
function pine(m,x,y,z,h,color,detail){
  m.material(material.foliage,z);
  m.cone(x,y,z-.5,h*.041,h*.78,bark,4);
  // Rotate each whorl independently. Drooping outer boughs break up the
  // outline without adding a second mesh or relying on camera-facing planes.
  const phase=x*.61+y*.79,layers=detail?4:2;
  const tones=detail?[.74,.92,1.04,1.18]:[.9,1.12];
  for(let layer=0;layer<layers;layer++){
    const t=layer/(layers-1),r=h*(.29-(detail?.16:.10)*t);
    const bottom=z+h*(.18+t*(detail?.54:.34)),peak=[x+t*.9,y,z+h*(.66+.35*t)];
    const count=detail?12:6,branches=[];
    for(let i=0;i<count;i++){
      const a=tau*i/count+layer*1.6+phase,reach=r*(i%2?.57:1+.14*Math.sin(a*3));
      const droop=i%2?.39:-.1+.15*Math.cos(phase+a);
      branches.push([x+.9*t+reach*Math.cos(a),y+reach*Math.sin(a),bottom+reach*droop]);
    }
    const needles=shade(color,tones[layer]);
    for(let i=0;i<count;i++)m.triangle(branches[i],branches[(i+1)%count],peak,needles);
  }
  m.material(material.scenery);
}
function oak(m,x,y,z,h,color,detail){
  m.material(material.foliage,z);
  m.cone(x,y,z-.6,h*.066,h*.75,bark,4);
  if(!detail){
    m.ellipsoid(x,y,z+h*.66,h*.55,h*.48,h*.34,color,6,2);
    m.material(material.scenery);
    return;
  }
  // Intersect several low, spreading limbs. Dark leaves under the canopy
  // and smaller offset crowns keep the silhouettes distinct from pines.
  const phase=x*.36-y*.57;
  m.ellipsoid(x,y,z+h*.69,h*.45,h*.42,h*.34,shade(color,1.11),5,3);
  for(let i=0;i<3;i++){
    const a=phase+i*2.15,r=h*(.29+.045*Math.sin(a));
    m.ellipsoid(x+Math.cos(a)*h*.32,y+Math.sin(a)*h*.32,z+h*(.6+.083*Math.cos(a)),
      r,r*.96,r*.87,shade(color,[.81,.96,1.02][i]),5,2);
  }
  m.material(material.scenery);
}
function palm(m,x,y,z,h,detail){
  m.material(material.foliage,z);
  const lean=2.1*Math.sin(x+y),top=[x+lean,y,z+h];
  m.beam([x-.6,y,z-.5],[x,y,z+h*.52],.92,'#78543b',4);
  m.beam([x,y,z+h*.52],top,.69,'#ac8051',4);
  const count=detail?13:8;
  for(let i=0;i<count;i++){
    const a=i*2.4+x,r=h*(.45-.16*i/count),vx=Math.cos(a),vy=Math.sin(a);
    const bend=[top[0]+vx*r*.52,top[1]+vy*r*.52,top[2]+1.3+3*i/count];
    const left=[bend[0]-vy*1.48,bend[1]+vx*1.48,bend[2]-.9],right=[bend[0]+vy*1.48,bend[1]-vx*1.48,bend[2]-.9];
    const tip=[top[0]+vx*r,top[1]+vy*r,top[2]+(i/count-.68)*9];
    const color=['#42794d','#315d44','#89a549'][i%3];
    m.triangle(top,bend,left,color);m.triangle(top,right,bend,color);
    m.triangle(bend,tip,left,color);m.triangle(bend,right,tip,color);
  }
  m.material(material.scenery);
}
function scrub(m,tile,x,y,k){
  const z=terrainHeightAt(tile,x,y),r=2.4+.57*(k%4);
  m.material(material.foliage,z);
  m.ellipsoid(x,y,z+.7,r,r*.81,r*.63,k%2?'#728347':'#637f4a',5,2);
  // Fine clumps of dry grass, with the occasional patch of poppies.
  for(let i=0;i<3;i++){
    const a=k+i*2.4,b=x+Math.cos(a)*(r+i*1.4),c=y+Math.sin(a)*(r+i*1.4);
    const d=terrainHeightAt(tile,b,c),h=d+1.65+(k*3+i*5)%4*.47;
    if(d<.25)continue;
    m.material(material.foliage,d);
    m.triangle([b-.56,c,d-.34],[b+.62,c+.34,d-.34],[b+1,c+.15,h],'#9d9f59');
    m.triangle([b,c-.86,d-.25],[b,c+.6,d-.25],[b-1,c-.25,h-.4],'#c0b36d');
    if(k%3===1)m.triangle([b+.18,c,h-.5],[b+1.56,c-.6,h],[b+1.15,c+.6,h],i?'#efac44':'#ffd46e');
  }
  m.material(material.scenery);
}

// Neighborhoods leave an open plaza for units. Facade details are single
// quads on their own planes, keeping blocks inexpensive to repeat.
const bungalows=[];
function bungalow(style,detail){
  const key=style+(detail?3:0);
  if(bungalows[key])return bungalows[key];
  const m=makeMesh(),w=[10.5,8.6,9.1][style],d=[7.6,9,8.2][style],h=[5.8,5.2,7.5][style];
  const wall=['#eedebe','#e0d4b5','#efc693'][style],roof=['#b95938','#546e73','#98452e'][style];
  if(detail)m.box(0,0,-1.6,w+.8,d+.8,2.15,'#9c886b');
  m.box(0,0,detail?.55:-1.6,w,d,detail?h:h+2.15,wall);
  const e=h+.55;
  const p=[-w*.56,-d*.56,e],q=[w*.56,-d*.56,e],r=[q[0],d*.56,e],s=[p[0],r[1],e];
  const run=[.83,.46,.64][style];
  const ridge=[p[0]*run,-.45,e+d*[.26,.33,.42][style]],ridgeEnd=[q[0]*run,-.45,ridge[2]];
  quad(m,p,q,ridgeEnd,ridge,roof);quad(m,ridge,ridgeEnd,r,s,roof);
  m.triangle(s,p,ridge,roof);m.triangle(q,r,ridgeEnd,roof);
  if(!detail)return bungalows[key]=m.finish();
  m.box(w*.21,-d*.17,e+.7,1.35,1.45,3.45,'#98523c');
  const cap=([x,y,z],side)=>[x,y+.35*side,z+.08];
  quad(m,cap(ridge,-1),cap(ridgeEnd,-1),cap(ridgeEnd,1),cap(ridge,1),shade(roof,1.22));
  // The porch roof shelters the entry on the street side.
  const porch=d*.5;
  quad(m,[-2.3,porch,4.7],[2.3,porch,4.7],[2.3,porch+1.95,4.1],[-2.3,porch+1.95,4.1],roof);
  for(const sign of [-1,1]){
    const y=sign*(d*.5+.07),x=sign*(w*.5+.07);
    quad(m,[-1,y,.5],[1,y,.5],[1,y,4],[-1,y,4],'#744935');
    for(const offset of [-.29,.29]){
      const a=offset*w,b=offset*d;
      quad(m,[a-.85,y,2.3],[a+.85,y,2.3],[a+.85,y,4.5],[a-.85,y,4.5],'#305460');
      quad(m,[x,b-1,2.3],[x,b+1,2.3],[x,b+1,4.5],[x,b-1,4.5],'#456574');
    }
  }
  return bungalows[key]=m.finish();
}
function neighborhood(m,tile,k,detail){
  const yaw=[-.32,.67,1.94,3.24,1.05,2.53,-1.15,.24][k],cs=Math.cos(yaw),sn=Math.sin(yaw);
  const ground=(x,y,z=0)=>{
    const a=x*cs-y*sn,b=x*sn+y*cs;
    return [a,b,terrainHeightAt(tile,a,b)+z];
  };
  const houses=[[-9,-15],[8,-15],[15,9],[-14,9]];
  for(let i=0;i<(detail?3+(k%2):2);i++){
    const [x,y,z]=ground(...houses[i]);
    m.append(bungalow((i+k)%3,detail),x,y,z,i===2?.83:1,yaw+(i>=2?Math.PI:0));
  }
  const step=detail?5.5:11;
  for(let x=-22;x<21;x+=step){
    quad(m,ground(x,-9,.27),ground(x+step,-9,.27),ground(x+step,-5,.27),ground(x,-5,.27),'#958671');
    if(detail)quad(m,ground(x,-10,.32),ground(x+step,-10,.32),ground(x+step,-9,.32),ground(x,-9,.32),'#dec59d');
  }
  if(detail)for(const x of (k%2?[15,-14]:[15])){
    quad(m,ground(x-1.2,-5,.25),ground(x+1.2,-5,.25),ground(x+1.2,6,.25),ground(x-1.2,6,.25),'#ab997a');
  }
  for(const [x,y] of (detail?[[-1,-16],[18,-12],[-6,15]]:[[-1,-16]])){
    const [a,b,z]=ground(x,y);
    if(x===18)pine(m,a,b,z,16,'#3e6545',false);
    else oak(m,a,b,z,10,'#688239',false);
  }
}
// Fractures that run down the cliff catch light on just one lip. All three
// corners lie on the underlying facet, so the ribs grow out of the face.
function graniteRibs(m,tile){
  m.material(material.stone);
  for(const face of terrainFaces(tile)){
    const [a,b,c]=[...face].sort((p,q)=>q[2]-p[2]);
    const drop=a[2]-c[2];
    if(drop<10 || a[2]<19)continue;
    const t=.5+.19*Math.sin(a[0]+b[1]);
    const point=(u,v,h=0)=>a.map((w,i)=>w+(b[i]-w)*u+(c[i]-w)*v+(i===2?h:0));
    const head=point(.09,.06),left=point(.53,.29),toe=point(.08,.86);
    const crown=point(.21,t*.67,Math.min(3.3,drop*.16));
    const cap=a[2]>31?'#d9cfb9':'#b2a591';
    // Height sorting can reverse the winding of the supporting triangle.
    const flipped=(b[0]-a[0])*(c[1]-a[1])<(b[1]-a[1])*(c[0]-a[0]);
    const lip=(p,q,from,to,high)=>flipped ? m.triangle(q,p,crown,[to,from,high]) : m.triangle(p,q,crown,[from,to,high]);
    lip(head,left,cap,'#8c7963',cap);
    lip(left,toe,'#908579','#695b4b','#a69982');
    lip(toe,head,'#70624d','#968b80','#827465');
  }
  m.material(material.scenery);
}
// A secondary bluff breaks out of the upper slope. The partly buried foot
// tracks the ground under each corner, including across narrow tidal banks.
function bluff(m,tile,k,index){
  const j=(index+12)%12,[u,v]=twelve[j],angle=Math.atan2(v,u)+.32;
  const cos=Math.cos(angle),sin=Math.sin(angle),dx=u*.46,dy=v*.46;
  const base=terrainHeightAt(tile,dx,dy);
  if(base<10 || base>massifs[k][2]-8)return;
  const foot=[],rim=[],end=[];
  const rock=[[1,-.35],[.76,.74],[.11,1],[-.72,.68],[-.88,-.37],[.16,-.91]];
  const rise=6.8+1.8*Math.sin(k*4+j);
  for(const [i,[a,b]] of rock.entries()){
    const x=a*7*cos-b*4*sin,y=a*7*sin+b*4*cos;
    const h=Math.min(massifs[k][2]-7,base+rise-3.9*a+1.7*b);
    foot.push([dx+x,dy+y,Math.min(base-7,terrainHeightAt(tile,dx+x,dy+y)-1.2)]);
    rim.push([dx+x*.81,dy+y*.81,h-2.1+.76*Math.sin(4*i+k)]);
    end.push([dx+x*.55-cos,dy+y*.55-sin,h]);
  }
  m.material(material.stone);
  for(let i=0;i<6;i++){
    const j=(i+1)%6;
    m.triangle(foot[i],foot[j],rim[j],['#554c43','#665b4b','#928773']);
    m.triangle(foot[i],rim[j],rim[i],['#625548','#a49a89','#b5a997']);
    quad(m,rim[i],rim[j],end[j],end[i],i%2?'#c7bba4':'#958678');
    if(i && j)m.triangle(end[0],end[i],end[j],'#d6c7ab');
  }
  m.material(material.scenery);
}
// Share the raised rock faces between lighting and ray casting. The ground
// profile identifies both the ridge and its shoreline cut.
const crags=new WeakMap();
function mountainRock(tile){
  const surface=terrainFaces(tile);
  if(!crags.has(surface)){
    const m=makeMesh(),k=paintVariant(tile),[peak,spur]=massifs[k];
    graniteRibs(m,tile);
    bluff(m,tile,k,peak);
    bluff(m,tile,k,peak+(k%2?1:-1));
    bluff(m,tile,k,spur);
    crags.set(surface,m.finish());
  }
  return crags.get(surface);
}

// Trace the foot of each spur. Small groves in the passes give the high
// granite walls a scale cue. Bare talus follows the steeper drainage lines.
function foothills(m,tile,k,detail){
  if(detail)m.append(mountainRock(tile));
  const [peak,spur]=massifs[k];
  for(let i=0;i<12;i++){
    const j=(i+peak)%12,[dx,dy]=twelve[j];
    const distance=Math.min(Math.abs(j-spur),12-Math.abs(j-spur));
    const a=.66+.13*Math.sin(i*3+k),x=dx*a,y=dy*a,z=terrainHeightAt(tile,x,y);
    if(z<1)continue;
    if(i===6 || (detail && i>=4 && i<=8 && distance>1 && z<10)){
      pine(m,x,y,z,7.2+2.8*Math.sin(i*4+k),i%2?'#466444':'#365844',false);
      if(detail)pine(m,x+3,y-2,terrainHeightAt(tile,x+3,y-2),5.3,'#5d7847',false);
    }else if(detail){
      const angle=Math.atan2(y,x);
      const size=3.4+1.9*Math.cos(i*4.8+k);
      outcrop(m,tile,x,y,size,size*1.18,'#917e69',angle);
      outcrop(m,tile,x*1.045+1.6,y*1.045-1.6,2.4,2.7,'#b2a58b',angle+.48);
    }
  }
}
function scenery(m,tile,type,region,k,detail){
  if(type==='urban'){neighborhood(m,tile,k,detail);return;}
  if(type==='mountains'){foothills(m,tile,k,detail);return;}
  const forest=type==='forest',coast=type==='coast';
  const count=forest?(detail?10:5):detail?5:2;
  for(let i=0;i<count;i++){
    // The same five primary trees remain at survey scale. Smaller trees
    // gather around them in pairs, leaving the middle clear for armies.
    const n=k+i,phase=(k+1)*2.4+(i%5)*tau/5+.39*Math.sin(i%5*7+k*4);
    const angle=phase+(i>=5?.38:0),radius=forest?(i>=5?21:17)+3.2*Math.sin(i*2+k*3):18+3*Math.cos(n*4);
    const x=radius*Math.cos(angle),y=radius*Math.sin(angle),z=terrainHeightAt(tile,x,y);
    if(z<.3)continue;
    const h=12+((i*5+k*3)%7);
    if(forest){
      const conifer=region==='sf'?n%6!==1:n%3===0;
      if(conifer)pine(m,x,y,z,i>=5?h*1.1:h+13,n%2?'#32674d':'#46794f',detail && i<5);
      else oak(m,x,y,z,i>=5?h*.73:h+3,n%2?'#49733d':'#68873f',detail && i<5);
    }else if(type==='hills' && i===1){
      const r=4.55+.55*(n%4);
      outcrop(m,tile,x,y,r,r*.94,'#928475',angle);
      if(detail)outcrop(m,tile,x-3,y+2,r*.8,r*.55,'#b3a48b',angle+.3);
    }else if(coast && i<2){
      if(i===0 && region!=='sf')palm(m,x,y,z,h+6,detail);
      else if(n%3===1)pine(m,x,y,z,h+3,'#477957',detail);
      else if(n%3===2)oak(m,x,y,z,h*.93,'#688748',detail);
      else outcrop(m,tile,x,y,5.6,5,'#977d60',angle);
    }else if(i===0){
      oak(m,x,y,z,h*.92,'#758940',detail);
    }else if(detail)scrub(m,tile,x,y,n);
  }
}

// Camera picking reuses the very same raised geometry drawn above each hex.
const depositMeshes=new Map();
export function buildDepositMesh(tile,resource,detail=true){
  const variant=variantOf(tile),landmark=Boolean(tile.landmark);
  const key=[kindOf(tile),variant,ridgeOf(tile),landmark,shorelineMask(tile),resource,detail].join('|');
  if(depositMeshes.has(key))return depositMeshes.get(key);
  const builder=makeMesh();
  sculptDepositGroup(builder,resource,(x,y)=>terrainHeightAt(tile,x,y),variant,detail,landmark);
  const mesh=builder.finish();
  if(depositMeshes.size>=256)depositMeshes.delete(depositMeshes.keys().next().value);
  depositMeshes.set(key,mesh);return mesh;
}

// Shafts of light and overlapping wind ripples. Keep the center of a
// resource shoal quiet and use only two small highlights beside the fish.
function water(m,type,mask,k,detail,shoal){
  m.material(material.sand);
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
  if(!detail)return;
  m.material(material.solid);
  const sea=type==='ocean';
  for(let i=0;i<(shoal?2:7);i++){
    const x=(k*11+i*i*7)%43-21,y=(k*7+i*17+i*i*3)%38-19,s=3+(i*3+k)%6;
    const tint=i<2?'#6faeb7':sea?(i%2?'#20637c':'#27748b'):'#53989e';
    m.triangle([x-s*.79,y,.14],[x+s*.94,y+.15,.14],[x-s*.24,y+.65,.22],tint);
    if(i<2 && !shoal)m.triangle([x+1,y+2.1,.14],[x+s*.96,y+2.6,.14],[x+s*.45,y+2.7,.19],'#377d8e');
  }
}
export function terrainMeshKey(tile,options={}){
  const hidden=options.unknown||options.explored===false||kindOf(tile)==='unknown';
  const outer=(options.outerMask||0)&63;
  if(hidden)return 'mist|'+outer;
  const kind=kindOf(tile),occupied=Boolean(options.occupied),region=regionOf(options.region);
  const wetEdges=(kind==='ocean'||kind==='lake'?0:(options.shoreMask||0)&63);
  const dryEdges=terrainAnchor[kind]===0?(options.landMask||0)&63:0;
  // Only resource poses need the extra orientation seed.
  const orientation=!occupied && options.resource?variantOf(tile):0;
  return [region,kind,orientation,paintVariant(tile),occupied?1:0,wetEdges,dryEdges,shorelineMask(tile),outer,options.detail===false?0:1,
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
  const type=kindOf(tile),region=regionOf(options.region),k=paintVariant(tile),detail=options.detail!==false;
  const occupied=Boolean(options.occupied),graded=occupied||Boolean(tile.landmark);
  const base=palette[region][type]||palette[region].plains,anchor=terrainSurface(tile),isWater=anchor===0;
  const tint=[.982,1,1.012,1.02,.975,1,.99,1.015][k],shaded=shade(base,tint);
  const ground=type==='coast'||type==='urban'?material.sand:material.meadow;
  const sea=type==='ocean'?material.ocean:material.fresh;
  const land=options.landMask||0;
  // Every vertex shared by two water tiles and a charted bank receives
  // the same shore value. The centers stay deep even in narrow channels.
  const bank=i=>land & ((1<<i)|(1<<((i+5)%6))) ? 244 : 0;
  // Shared soil and sand tints at the survey edge let grass and scree taper
  // into the next valley without a neighbor lookup across the fog boundary.
  const rim=ground===material.sand?(region==='sf'?'#c5b688':'#ceb888'):soil[region];
  const groundTint=([x,y,z])=>{
    if(!z){
      const inland=Math.abs(x)<W/2 && Math.abs(y)+Math.abs(x)*H/(2*W)<H/2;
      return inland?'#d8be85':rim;
    }
    if(type==='mountains')return z>31?'#eee1c7':z>21?'#b3ab9c':z>13?'#8e8075':z>7?'#766956':z>4?'#7b8050':'#939957';
    if(type==='hills')return z>13?'#c0a971':z>7?'#ae9c61':'#98a05a';
    return shaded;
  };
  let index=0;
  for(const f of terrainFaces(tile,graded)){
    const h=(f[0][2]+f[1][2]+f[2][2])/3;
    if(isWater){
      m.material(sea).triangle(...f,shaded,[0,bank(index),bank((index+1)%6)]);
      index++;continue;
    }
    // A separate ribbon covers the navigable shelf. Its geometry is also
    // used for ship berths, so the surface doesn't move as the camera turns.
    if(!h){m.material(material.ocean).triangle(...f,palette[region].ocean);continue;}
    const stone=(type==='mountains' && h>5)||(type==='hills' && h>10);
    m.material(stone?material.stone:ground).triangle(...f,f.map(groundTint));
  }
  if(type==='mountains' && !graded)m.shadeRock();
  const wetEdges=(options.shoreMask||0)&63;
  if(isWater)water(m,type,wetEdges,k,detail && !occupied,Boolean(options.resource));
  else if(shorelineMask(tile)){
    const bands=[['#278e95',212],['#4cafa1',230],['#a9d6ba',255]];
    const shelf=tidalShelf(shorelineMask(tile));
    let index=0;
    m.material(material.ocean);
    for(const {points} of shelf.bands){
      const [a,b,c,d]=points.map(([x,y])=>[x,y,.10]);
      const band=index++%3,[color,to]=bands[band],from=band?bands[band-1][1]:207;
      m.triangle(a,b,c,color,[from,from,to]);
      m.triangle(a,c,d,color,[from,to,to]);
    }
    if(detail)foreshore(m,tile,shelf,graded,k,!graded && !options.resource);
  }else if(wetEdges)shoreline(m.material(material.sand),wetEdges,type,tile,graded);
  cutaway(m.material(material.solid),outer,type);
  m.material(material.scenery);
  if(!occupied){
    const deposit=options.resource && buildDepositMesh(tile,options.resource,detail);
    if(tile.landmark)sculptLandmark(m,tile.landmark,anchor);
    else if(!deposit?.triangleCount && !isWater)scenery(m,tile,type,region,k,detail);
    if(deposit?.triangleCount)m.append(deposit);
  }
  return m.finish();
}

// At a fixed screen pixel, depth increases with Z along an orthographic ray.
// Its ground intersection and maximum possible relief bound the few candidate
// hexes without scanning a region. Projected facets handle self-occluding ridges.
export function pickTerrainTile(camera,sx,sy,byId,{isExplored,isOccupied,scenery}={}){
  const pitch=camera.pitch??1,scale=camera.scale;
  if(!(pitch>0 && scale>0) || !byId)return null;
  const yaw=camera.yaw||0,cos=Math.cos(yaw),sin=Math.sin(yaw);
  const [x0,y0]=cameraUnproject(camera,sx,sy);
  const ray=Math.sqrt(Math.max(0,1-pitch*pitch))/pitch,travel=44*ray;
  const x1=x0+travel*sin,y1=y0+travel*cos;
  const minRow=Math.ceil((Math.min(y0,y1)-H)/ROW),maxRow=Math.floor(Math.max(y0,y1)/ROW);
  const left=Math.min(x0,x1),right=Math.max(x0,x1);
  let front=-Infinity,hit=null;
  for(let r=minRow;r<=maxRow;r++){
    const offset=(r&1)*.5;
    const minCol=Math.ceil(left/W-1-offset),maxCol=Math.floor(right/W-offset);
    for(let q=minCol;q<=maxCol;q++){
      const id=idFor(q,r),parcel=byId instanceof Map?byId.get(id):byId[id];
      const tile=parcel || scenery?.get(id);if(!tile)continue;
      const [cx,cy]=pos(q,r);
      // A mountain outside the survey can occlude a playable slope. It takes
      // part in the depth comparison without ever becoming a tile order.
      const hidden=parcel && isExplored && !isExplored(parcel);
      const graded=!hidden && parcel && isOccupied?.(tile);
      const faces=hidden?capTerrain('unknown',0,false):terrainFaces(tile,graded);
      if(!hidden && !graded && scale>.65 && kindOf(tile)==='mountains' && !tile.landmark){
        const z=meshHitHeight({mesh:mountainRock(tile),x:cx,y:cy,z:0},x0,y0,ray*sin,ray*cos);
        if(z>front+1e-7){front=z;hit=parcel?id:null;}
      }
      const projected=new Map();
      function project(p){
        if(!projected.has(p))projected.set(p,projectMeshPoint(camera,cx+p[0],cy+p[1],p[2]));
        return projected.get(p);
      }
      for(const [a,b,c] of faces){
        const w=weights(project(a),project(b),project(c),sx,sy);if(!w)continue;
        const z=w[0]*a[2]+w[1]*b[2]+w[2]*c[2];
        if(z>front+1e-7){front=z;hit=parcel?id:null;}
      }
    }
  }
  return hit;
}
