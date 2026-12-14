import {W,H,ROW,dX,dY,idFor,pos} from './hex-survey.js';
import {shorelineMask,tidalShelf} from './tidal-shelf.js';
import {cameraUnproject} from './map-camera.js';
import {makeMesh,projectMeshPoint} from './scene-mesh.js';
import {sculptLandmark} from './terrain-landmarks.js';
import {sculptDepositGroup} from './deposit-meshes.js';

const bark='#735b42', tau=Math.PI*2;
const palette={
  'channel-islands':{plains:'#beb366',urban:'#c6b28e',forest:'#809e57',hills:'#c3924d',mountains:'#aa8770',coast:'#edca82',ocean:'#14738c',river:'#428f95',lake:'#449a9c'},
  catalina:{plains:'#c2b16e',urban:'#c7ac87',forest:'#899e59',hills:'#c49950',mountains:'#ac8b74',coast:'#eac888',ocean:'#12778c',river:'#428f95',lake:'#449a9c'},
  la:{plains:'#b3b565',urban:'#cbb791',forest:'#789b57',hills:'#c9a452',mountains:'#b39278',coast:'#ebc483',ocean:'#196f89',river:'#418f9b',lake:'#3b9098'},
  sf:{plains:'#9db674',urban:'#bfba97',forest:'#67976a',hills:'#b2aa62',mountains:'#a99b84',coast:'#e1c990',ocean:'#166787',river:'#468e9b',lake:'#429597'},
  sd:{plains:'#cfb66b',urban:'#d0b691',forest:'#8ea75b',hills:'#d5a457',mountains:'#be9376',coast:'#edcb87',ocean:'#147789',river:'#429598',lake:'#439899'}
};
const terrainAnchor={plains:3,urban:3,forest:3.6,hills:6,mountains:9,coast:1.5,ocean:0,river:0,lake:0,unknown:0};
const kindOf=t=>t?.waterway==='river'?'river':t?.waterway==='lake'?'lake':Object.hasOwn(terrainAnchor,t?.terrain)?t.terrain:'unknown';
const variantOf=t=>{
  let h=Math.imul(t.q+11477,1103515245)^Math.imul(t.r+817,2654435761);
  return ((h^(h>>>16))>>>0)%4;
};
// Hash the paint separately. The old two-bit relief key repeats across
// neighboring city blocks and is also used to compute the pick surface.
function paintVariant(t){
  let n=Math.imul(t.q+71,73856093)^Math.imul(t.r+13,19349663);
  n=Math.imul(n^(n>>>16),2246822519);
  return (n^(n>>>13))&7;
}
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
      // Keep model anchors high and lower the ground to sea level along its navigable bank.
      const land=shoreline ? shoreline[i] : 1;
      x*=land;y*=land;
      rings[0].push([x*inner,y*inner,z]);
      rings[1].push([x*mid,y*mid,graded?z*.53:rocky?relief:z*(.68+.12*(i%2))]);
      rings[2].push([x,y,0]);
    });
    for(let i=0;i<ring.length;i++){
      const j=(i+1)%ring.length;
      faces.push([[0,0,z],rings[0][i],rings[0][j]]);
      if(shoreline && (shoreline[i]<1 || shoreline[j]<1)){
        faces.push([rings[2][i],[...ring[i],0],[...ring[j],0]],[rings[2][i],[...ring[j],0],rings[2][j]]);
      }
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
  return capTerrain(kind,kind==='unknown'?0:variantOf(tile),Boolean(occupied || tile?.landmark),shorelineMask(tile));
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
// Seat the scattered undergrowth on the actual slope. The center of each
// cluster stays off the unit anchor. Far cells keep the largest silhouettes.
function foot(m,tile,x,y,r,color){
  const at=(x,y)=>[x,y,terrainHeightAt(tile,x,y)+.18];
  const center=at(x,y);
  const ring=six.map(([u,v])=>at(x+u*r/36+r*.24,y+v*r/52+r*.18));
  for(let i=0;i<6;i++)m.triangle(center,ring[i],ring[(i+1)%6],color);
}
function pine(m,x,y,z,h,color,detail){
  m.cone(x,y,z-.35,h*.068,h*.74,bark,4);
  // Broken staggered skirt edges make the trees readable even from above.
  for(let layer=0;layer<(detail?3:2);layer++){
    const r=h*(.32-layer*.066),bottom=z+h*(.18+layer*.22);
    const peak=[x+layer*.13,y,bottom+h*(.50-layer*.042)];
    const twig=i=>{
      const a=tau*i/6+layer*.55;
      return [x+r*Math.cos(a),y+r*Math.sin(a),bottom+r*.17*(i%2)];
    };
    for(let i=0;i<6;i++)m.triangle(twig(i),twig(i+1),peak,shade(color,[.74,1,1.28][layer]));
  }
}
function oak(m,x,y,z,h,color,detail=true){
  m.cone(x,y,z-.4,h*.094,h*.74,bark,4);
  m.ellipsoid(x,y,z+h*.57,h*.54,h*.48,h*.4,shade(color,.82),6,2);
  if(detail){
    octa(m,x-h*.2,y,z+h*.56,h*.4,h*.39,h*.55,shade(color,1.16));
    octa(m,x+h*.32,y+.4,z+h*.46,h*.36,h*.34,h*.51,color);
  }
}
function palm(m,x,y,z,h){
  const top=[x+1.7,y,z+h];
  m.beam([x-.8,y,z-.5],[x,y,z+h*.52],1.08,'#8f5731',4);
  m.beam([x,y,z+h*.52],top,.91,'#bf8b52',4);
  for(let i=0;i<9;i++){
    const a=i*tau/9,r=h*(i%2?.48:.39),vx=Math.cos(a),vy=Math.sin(a);
    const bend=[top[0]+vx*r*.52,top[1]+vy*r*.52,top[2]+(i%2?2:3.5)];
    const left=[bend[0]-vy*1.65,bend[1]+vx*1.65,bend[2]-.7],right=[bend[0]+vy*1.65,bend[1]-vx*1.65,bend[2]-.7];
    const tip=[top[0]+vx*r,top[1]+vy*r,top[2]-(i%2?3.2:.1)];
    const color=['#4b8058','#3a6f52','#94ad51'][i%3];
    m.triangle(top,left,bend,color);m.triangle(top,bend,right,color);
    m.triangle(bend,left,tip,color);m.triangle(bend,tip,right,color);
  }
}
function scrub(m,tile,x,y,k){
  const z=terrainHeightAt(tile,x,y);
  octa(m,x,y,z-.4,3.6,3.2,4.6,k%2?'#798942':'#698654');
  octa(m,x+2.2,y+1.6,z-.4,2.8,2.2,3.6,'#94a751');
  for(const [dx,dy] of [[-1,-1],[.8,1],[3,.8]]){
    const a=x+dx,b=y+dy,h=z+(dx<2?3.8:2.9);
    m.triangle([a-.9,b+.6,h],[a,b-.95,h+.2],[a+1.1,b+.34,h],k%2?'#ffba24':'#ffe261');
  }
}

// Neighborhoods leave an open plaza for units. Facade details are single
// quads on their own planes, keeping blocks inexpensive to repeat.
const bungalows=[];
function bungalow(style,detail){
  const key=style+(detail?3:0);
  if(bungalows[key])return bungalows[key];
  const m=makeMesh(),w=[10.5,8.6,9.1][style],d=[7.6,9,8.2][style],h=[5.8,5.2,7.5][style];
  const wall=['#f8e6bd','#f2dca9','#f1c694'][style],roof=['#c65332','#486f78','#9c3929'][style];
  if(detail)m.box(0,0,-.7,w+.8,d+.8,1.3,'#9c886b');
  m.box(0,0,detail?.55:-.7,w,d,detail?h:h+1.25,wall);
  const e=h+.55;
  const p=[-w*.56,-d*.56,e],q=[w*.56,-d*.56,e],r=[q[0],d*.56,e],s=[p[0],r[1],e];
  const ridge=[p[0]*.68,-.45,e+d*.36],ridgeEnd=[q[0]*.68,-.45,ridge[2]];
  quad(m,p,q,ridgeEnd,ridge,roof);quad(m,ridge,ridgeEnd,r,s,roof);
  m.triangle(s,p,ridge,roof);m.triangle(q,r,ridgeEnd,roof);
  if(!detail)return bungalows[key]=m.finish();
  m.box(w*.18,-d*.17,e+.7,1.35,1.45,3.45,'#9b5140');
  for(const sign of [-1,1]){
    const y=sign*(d*.5+.07),x=sign*(w*.5+.07);
    quad(m,[-1,y,.5],[1,y,.5],[1,y,4],[-1,y,4],'#88503c');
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
  const houses=[[-10,-14],[7,-14],[16,9],[-15,10]];
  for(let i=0;i<(detail?3+(k%2):2);i++){
    const [x,y,z]=ground(...houses[i]);
    if(detail)foot(m,tile,x,y,10,'#ae996e');
    m.append(bungalow((i+k)%3,detail),x,y,z,i===2?.83:1,yaw+(i>=2?Math.PI:0));
  }
  for(let x=-22;x<21;x+=11){
    quad(m,ground(x,-9,.24),ground(x+11,-9,.24),ground(x+11,-5,.24),ground(x,-5,.24),'#928775');
    if(detail)quad(m,ground(x,-9,.30),ground(x+11,-9,.30),ground(x+11,-8,.30),ground(x,-8,.30),'#f7dfa4');
  }
  for(const [x,y] of (detail?[[-1,-16],[19,-12],[-8,14]]:[[-1,-15]])){
    const [a,b,z]=ground(x,y);
    oak(m,a,b,z,10,'#688239',detail);
  }
}
function scenery(m,tile,type,region,k,detail){
  if(type==='urban'){neighborhood(m,tile,k,detail);return;}
  const points=[[-20,-9],[-10,-18],[8,-19],[20,-5],[18,11],[5,21],[-13,16],[-21,6]];
  const forest=type==='forest',cliff=type==='mountains',coast=type==='coast';
  const count=forest?(detail?7:4):cliff?3:detail?4:2;
  const shadeGround=forest?'#587445':coast?'#bc9e65':'#979350';
  for(let i=0;i<count;i++){
    const [u,v]=points[(i*3+k)%points.length];
    const n=k+i,nearby=forest ? .63+.10*((k*3+i*7)%5) : .92;
    const x=u*nearby+((i*i+k*3)%5)-2,y=v*nearby+((i*11+k)%5)-2;
    const z=terrainHeightAt(tile,x,y);
    if(z<.3)continue;
    const h=12+((i*5+k*3)%7);
    if(forest){
      if(detail)foot(m,tile,x,y,8,shadeGround);
      if(region==='sf'||n%3===0)pine(m,x,y,z,h+7,n%2?'#327151':'#437e50',detail);
      else oak(m,x,y,z,h,n%2?'#518042':'#689141',detail);
      if(detail && i===0){
        const a=x*.62+5,b=y*.68-6;
        pine(m,a,b,terrainHeightAt(tile,a,b),h*.89,'#527d4c',false);
      }
    }else if(cliff || (type==='hills' && i===1)){
      octa(m,x,y,z-1,4.8,3.9,7,'#9e8268');
      octa(m,x-3,y+2,z-1.4,3.3,3.7,5,'#c7ae86');
    }else if(coast && (i===0 || i===1)){
      if(detail)foot(m,tile,x,y,6,shadeGround);
      if(i===0 && region!=='sf')palm(m,x,y,z,h+5);
      else if(n%3===1)pine(m,x,y,z,h+3,'#477957',detail);
      else if(n%3===2)oak(m,x,y,z,h*.93,'#688748',detail);
      else{
        octa(m,x,y,z-.75,6,4,5,'#977d60');
        octa(m,x+3,y+3,z-.45,4,3,3.3,'#bea57a');
      }
    }else if(i===0){
      if(detail)foot(m,tile,x,y,7,shadeGround);
      oak(m,x,y,z,h*.92,'#6e903f',detail);
    }else if(detail)scrub(m,tile,x,y,n);
  }
}

// Camera picking reuses the very same raised geometry drawn above each hex.
const depositMeshes=new Map();
export function buildDepositMesh(tile,resource,detail=true){
  const variant=variantOf(tile),landmark=Boolean(tile.landmark);
  const key=[kindOf(tile),variant,landmark,shorelineMask(tile),resource,detail].join('|');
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
  const sea=type==='ocean';
  for(let i=0;i<(shoal?2:7);i++){
    const x=(k*11+i*i*7)%43-21,y=(k*7+i*17+i*i*3)%38-19,s=3+(i*3+k)%6;
    const tint=i<2?'#99e3dd':sea?(i%2?'#3288a1':'#459fae'):'#78b8ae';
    m.triangle([x-s,y,.14],[x+s,y+.15,.14],[x-s*.24,y+1.3,.22],tint);
    if(i<2 && !shoal)m.triangle([x+1,y+2.1,.14],[x+s*.96,y+2.6,.14],[x+s*.45,y+3.3,.19],'#6dbac1');
  }
}
export function terrainMeshKey(tile,options={}){
  const hidden=options.unknown||options.explored===false||kindOf(tile)==='unknown';
  const outer=(options.outerMask||0)&63;
  if(hidden)return 'mist|'+outer;
  const kind=kindOf(tile),occupied=Boolean(options.occupied),region=regionOf(options.region);
  const wetEdges=kind==='ocean'||kind==='lake'?0:(options.shoreMask||0)&63;
  // Only ungraded ridges and resource poses depend on the relief seed.
  // Do not cache four identical copies of each new open-water or town mesh.
  const useRelief=!occupied && (options.resource || (!tile.landmark && (kind==='hills'||kind==='mountains')));
  return [region,kind,useRelief?variantOf(tile):0,paintVariant(tile),occupied?1:0,wetEdges,shorelineMask(tile),outer,options.detail===false?0:1,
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
  const tint=[.965,1,1.02,1.047,.955,1,.98,1.03][k],shaded=shade(base,tint);
  let face=0;
  for(const f of terrainFaces(tile,graded)){
    const h=(f[0][2]+f[1][2]+f[2][2])/3;
    const variation=(face++ * 7+k)%11;
    let stone=shaded;
    if(type==='mountains')stone=h>23?'#e0cdb1':h>15?'#c6a788':h>10?'#997f71':h>5?'#a28e6f':'#9a985f';
    else if(type==='hills')stone=h>9?'#dcb76a':h>7?'#bb965f':h<4?'#99a457':shaded;
    else if(!graded && !isWater && h<anchor*.88)stone=shade(shaded,variation<4?.96:variation>7?1.028:1);
    else if(isWater)stone=shade(shaded,variation<3?.968:variation>8?1.047:1);
    // A lighter stone cap follows the existing plane of the cliff. Splitting
    // these facets leaves the physical ridge, ray test and shared edges intact.
    if(type==='mountains' && detail && !graded && !options.resource && h>12){
      const highest=f.reduce((peak,p,i)=>p[2]>f[peak][2]?i:peak,0);
      const a=f[highest],b=f[(highest+1)%3],c=f[(highest+2)%3];
      if(a[2]>21){
        const split=p=>p.map((n,i)=>a[i]+(n-a[i])*(.21+.012*variation));
        const left=split(b),right=split(c);
        m.triangle(a,left,right,'#e1cab2');
        quad(m,left,b,c,right,stone);
        continue;
      }
    }
    m.triangle(...f,stone);
  }
  const wetEdges=(options.shoreMask||0)&63;
  if(isWater)water(m,type,wetEdges,k,detail && !occupied,Boolean(options.resource));
  else if(shorelineMask(tile)){
    // Keep the berth and shoreline identical to those in navigation. Refine
    // each ribbon toward land from teal through jade to a thin surf line.
    const colors=['#258e9e','#54b9af','#c5efcf'];
    let index=0;
    for(const {points} of tidalShelf(shorelineMask(tile)).bands){
      const [a,b,c,d]=points.map(([x,y])=>[x,y,.10]);
      const band=index++%3;
      quad(m,a,b,c,d,colors[band]);
      if(detail && band===1){
        const mid=(u,v,t)=>[u[0]+(v[0]-u[0])*t,u[1]+(v[1]-u[1])*t,.17];
        m.triangle(mid(a,b,.13),mid(a,b,.81),mid(d,c,.53),'#9fdfcd');
      }
    }
  }else if(wetEdges)shoreline(m,wetEdges,type,tile,graded);
  cutaway(m,outer,type);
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
  const travel=44*Math.sqrt(Math.max(0,1-pitch*pitch))/pitch;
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
      const faces=parcel && isExplored && !isExplored(parcel)?capTerrain('unknown',0,false):terrainFaces(tile,parcel && isOccupied?.(tile));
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
