// Unworked deposits. Each prop is modeled in ground coordinates and can be
// viewed from either side. The terrain renderer seats the cluster on its slope.
import {makeMesh} from './scene-mesh.js';
import {material} from './surface-light.js';

function face(m,a,b,c,d,color) {
  m.triangle(a,b,c,color);
  m.triangle(a,c,d,color);
}

function orange(m,x,y,z,r,color) {
  const sides=[[x+r,y,z],[x,y+r,z],[x-r,y,z],[x,y-r,z]];
  for(let i=0;i<4;i++){
    const a=sides[i],b=sides[(i+1)%4];
    m.triangle(a,b,[x,y,z+r*.94],i===2?'#ffd371':color);
    m.triangle(b,a,[x,y,z-r*.87],color);
  }
}

function citrus(m,detail) {
  m.cylinder(0,0,-.6,1.65,10,'#845a36',5);
  m.ellipsoid(0,0,12.1,9.8,8.8,8.4,'#457f43',detail?8:6,3);
  if(detail)m.ellipsoid(3,-2,15.6,5.8,5.6,5.0,'#679748',6,2);
  // Fruit sits on the shell, with fruit on the crown visible from overhead.
  for(const [x,y,z,r,color] of [
    [-6.0,-5.4,15.0,2.7,'#ff9224'],[5.5,-5.8,15.8,2.7,'#ffad30'],
    [7.3,3.4,15.4,2.9,'#ff9326'],[-4.9,6.8,14.5,3.0,'#ffac35'],
    [-2.4,1.2,19.7,2.6,'#ff9d28']
  ]){
    orange(m,x,y,z,r*1.08,color);
    if(detail)m.triangle([x,y,z+r],[x+2.5,y-.6,z+r+.7],[x+1,y+1,z+r+.5],'#95bb48');
  }
}

function wheatEar(m,x,y,height,lean) {
  const tipX=x+lean,neck=height*.46;
  m.cone(x,y,-.35,.8,neck+2,'#b58c36',4);
  const left=[x-2.9,y,neck+3],right=[x+2.9,y,neck+3];
  const front=[x,y+2.25,neck+3],back=[x,y-2.25,neck+3];
  const bottom=[x,y,neck-.3],top=[tipX,y+.3,height];
  for(const [a,b,color] of [[right,front,'#edac3c'],[front,left,'#ffe680'],[left,back,'#dca33c'],[back,right,'#f3c34b']]){
    m.triangle(a,b,top,color);m.triangle(b,a,bottom,color);
  }
  for(const side of [-1,1]){
    const awn=[x+side*3.7+lean,y+.1,height-1.4];
    m.triangle([x+side*1.0,y-.5,neck+3.3],[x+side*2.1,y+1.2,neck+4.5],awn,'#f8d169');
  }
  m.triangle([x,y,2],[x-2.6,y+1,3.6],[x-4.7,y-.2,neck+.8],'#73964c');
}
function grain(m,detail) {
  wheatEar(m,-4.0,.2,13,-1.3);
  wheatEar(m,2.8,-1.7,16.4,1.8);
  if(detail){
    wheatEar(m,.7,3.1,11.4,.9);
    wheatEar(m,-1.3,-4.8,12.2,-.65);
  }
}

function timber(m,detail) {
  m.cylinder(0,0,-.6,2.35,14,'#9d623e',detail?7:5);
  m.cone(0,0,5.5,8.6,12.5,'#275e48',detail?8:6);
  m.cone(-.4,.25,11.4,7.3,12.2,'#427956',detail?7:5);
  m.cone(.2,0,17.8,4.6,9.8,'#7eac5b',5);
  if(detail)for(let i=0;i<7;i++){
    const phi=2*Math.PI*i/7,dx=Math.cos(phi),dy=Math.sin(phi);
    const tip=[7.85*dx,7.85*dy,10.8+(i%2)];
    m.triangle([5*dx+2*dy,5*dy-2*dx,12],tip,[0,0,20],'#51895b');
    m.triangle(tip,[5*dx-2*dy,5*dy+2*dx,12],[0,0,20],'#3c7051');
  }
}

function deadwood(m) {
  m.beam([-9,-1,2.1],[9,1,2.1],2.45,'#8d573a',7);
  m.beam([8.9,1,2.1],[9.3,1.04,2.1],2.14,'#e0b779',7);
  m.beam([-9,-1,2.1],[-9.35,-1.04,2.1],2.14,'#d7a568',7);
  m.beam([-2,0,2.3],[-1,-2,4.8],.95,'#80543a',4);
}

// Broken limestone beds and hematite ribs. Broad faces share a dip within a
// seam, but have separate fracture planes, bevels and individual buried feet.
// [x, y, half-length, half-width, rise, strike] in ground units, before tile rotation.
const beds=[
  [-11,-9,14,8,12,-.40],[6,-13,8,6,9,-.16],[-16,4,8,5,6,-.65],
  [11,6,12,8,9,.19],[6,14,10,4,5,.08],[-10,16,6,4,4,-.33],
  [19,-7,5,3,4,-.84],[-21,11,3,2,2,.35]
];
const lodes=[
  [-8,-10,14,9,15,-.32],[7,-12,8,6,8,.5],[-16,3,9,6,7,-1.25],
  [11,5,11,9,11,-.91],[1,10,7,5,8,-.52],[-12,15,7,5,4,.19],
  [20,-7,5,3,5,-.87],[10,16,4,3,3,.37]
];
const fracture=[[-1,-.18],[-.72,-.84],[.22,-1],[.98,-.47],[.83,.52],[.04,.93],[-.8,.64]];
const limestone={foot:'#736958',wall:'#b5a997',edge:'#d4c4a9',seam:'#786b5b',lip:'#f3dfbb',top:'#e3d9c4',split:'#bcad95'};
const hematite={foot:'#512f2b',wall:'#873f2e',edge:'#d06133',seam:'#d98043',lip:'#ffb770',top:'#737e8a',split:'#272d38'};

function minerals(m,iron,ground,turn,scale,ox,oy,detail,variant){
  const colors=iron?hematite:limestone,cs=Math.cos(turn),sn=Math.sin(turn);
  m.material(material.stone);
  for(const [i,[px,py,rx,ry,h,yaw]] of (iron?lodes:beds).entries()){
    if(!detail && i>=6)break;
    const shift=variant*2.1+i*5;
    const u=px+1.9*Math.cos(shift),v=py+2.2*Math.sin(shift);
    const x=ox+scale*(u*cs-v*sn),y=oy+scale*(v*cs+u*sn);
    const z=ground(x,y),angle=turn+yaw+.31*Math.sin(shift),dx=Math.cos(angle),dy=Math.sin(angle);
    const point=(u,v,w)=>[x+scale*(dx*rx*u-dy*ry*v),y+scale*(dy*rx*u+dx*ry*v),z+scale*h*w];
    const section=[],large=i<5;
    for(const [j,[a,b]] of fracture.entries()){
      const r=Math.sin(17*i+5*j+variant),s=Math.cos(9*j-i*2+variant);
      const u=a*(1+.14*r),v=b*(1+.18*s);
      const foot=point(u,v,0);
      foot[2]=Math.min(z,ground(foot[0],foot[1]))-scale;
      const lift=(iron?.34:.14)*u+.09*v+.09*r;
      const split=.43+.15*v+.09*s+.07*u;
      const taper=iron?.74+.11*r:.89;
      section.push({foot,
        joint:point(u*.95,v*.95,split),
        shelf:point(u*(.92+.07*s),v*(.92+.07*s),split+.09+.06*r),
        brow:point(u*taper+.07,v*taper,.82+lift*.64),
        crest:point(u*(taper-.19)+.13,v*(taper-.23),.92+lift)});
    }
    const spine=point(.27,-.12,iron?1.19:1.03);
    // Split each large top along a broken seam. The ledge and inset edge
    // meet the same rim at low detail, but catch light at different angles.
    const crowns=detail && (i===0 || i===1 || i===3);
    if(crowns)for(const [j,corner] of section.entries()){
      // The joint pinches out along the strike. Vary its width on
      // opposite sides, so that it never reads as a ring from above.
      const dip=Math.sin(j*1.65+i*3+variant);
      const t=.46+.32*dip;
      const mid=corner.crest.map((v,axis)=>v+(spine[axis]-v)*t);
      const gap=scale*h*(iron?.26:.155)*Math.max(0,dip+.24);
      corner.cleft=[mid[0],mid[1],mid[2]-gap];
      corner.blade=mid.map((v,axis)=>v+(spine[axis]-v)*.23);
      corner.blade[2]=Math.min(Math.max(corner.crest[2],spine[2]),mid[2]+gap*.28);
    }
    for(const [j,a] of section.entries()){
      const b=section[(j+1)%section.length],band=(i+j*3+variant)%5;
      const top=large?'crest':'brow';
      if(crowns){
        const chip=band===1 || band===4;
        m.triangle(a.foot,b.foot,b.joint,[colors.foot,colors.foot,colors.wall]);
        m.triangle(a.foot,b.joint,a.joint,[colors.foot,colors.wall,colors.edge]);
        face(m,a.joint,b.joint,b.shelf,a.shelf,chip?colors.wall:colors.seam);
        m.triangle(a.shelf,b.shelf,b.brow,chip?colors.edge:iron?colors.split:colors.wall);
        m.triangle(a.shelf,b.brow,a.brow,band===0?colors.lip:iron && band===2?colors.top:colors.edge);
        face(m,a.brow,b.brow,b.crest,a.crest,iron?(chip?colors.split:colors.wall):(chip?colors.top:colors.edge));
      }else{
        m.triangle(a.foot,b.foot,b[top],colors.wall);
        m.triangle(a.foot,b[top],a[top],[colors.foot,colors.edge,colors.edge]);
      }
      if(crowns){
        const ore=band===0 || band===3;
        const cap=iron?(ore?'#8b9da7':'#424754'):(ore?'#e8d6b6':'#f4ecdd');
        const wall=iron?(ore?'#c86836':'#853e29'):'#a08a70';
        // Two shells divided by a real step, with a cut shadow underneath.
        m.triangle(a.crest,b.crest,b.cleft,[colors.top,cap,ore?colors.split:cap]);
        m.triangle(a.crest,b.cleft,a.cleft,[colors.top,ore?colors.split:cap,ore?wall:colors.top]);
        m.triangle(a.cleft,b.cleft,b.blade,[colors.split,wall,colors.lip]);
        m.triangle(a.cleft,b.blade,a.blade,[wall,colors.lip,cap]);
        m.triangle(a.blade,b.blade,spine,[cap,colors.top,ore?colors.lip:cap]);
      }else m.triangle(a[top],b[top],spine,[band===1?colors.lip:colors.top,band===3?colors.split:colors.top,iron && band===0?colors.edge:colors.top]);
    }
    // Fragments at the downhill edge break up the silhouette without adding
    // another tall object to the unit's footprint. Drop them at survey zoom.
    if(detail && i<6)for(const side of [-1,1]){
      const a=angle+side*1.38,rr=scale*(ry+1.7);
      const cx=x+rr*Math.cos(a),cy=y+rr*Math.sin(a),cz=ground(cx,cy);
      const w=scale*(1.8+.74*Math.sin(i*4+side));
      const tip=[cx,cy,cz+w];
      const rim=[[1,.3],[-.16,.86],[-1.3,-.27],[.3,-1]].map(([p,q])=>{
        const bx=cx+p*w,by=cy+q*w;
        return [bx,by,Math.min(cz,ground(bx,by))-.3];
      });
      for(let j=0;j<4;j++)m.triangle(rim[j],rim[(j+1)%4],tip,j===2?colors.edge:colors.top);
    }
  }
  m.shadeRock();
}

function fish(m,detail) {
  // A silver flank, blunt head and splayed forked tail keep the school readable
  // both in profile and straight down. Each fish breaks the surface.
  const nose=[9,0,1.9],tail=[-6.4,0,1.6];
  const ring=(x,w,h)=>[[x,0,2+h],[x,-w,2],[x,0,Math.max(.15,2-h)],[x,w,2]];
  const head=ring(4.5,2.55,2.25),belly=ring(-.8,3.35,3.5);
  const colors=['#c4f4ea','#e7ece1','#f2efcf','#afe2dc'];
  for(let i=0;i<4;i++){
    const j=(i+1)%4;
    m.triangle(head[i],head[j],nose,colors[i]);
    face(m,head[j],head[i],belly[i],belly[j],colors[i]);
    m.triangle(belly[j],belly[i],tail,colors[i]);
  }
  const notch=[-9.1,0,2.0],top=[-11.9,-3.8,3.2],lower=[-11.7,3.9,1.0];
  m.triangle(tail,notch,top,'#d8e9df');m.triangle(tail,lower,notch,'#e3ead4');
  m.triangle([1.8,0,4.6],[-2.6,.2,6.4],[-3.8,0,4.2],'#5a8990');
  if(detail)for(const side of [-1,1]){
    m.ellipsoid(5.1,side*2.1,2.9,.88,.61,.88,'#183747',4,2);
    const fin=[-3,side*5.4,1.6];
    m.triangle([2,side*2.3,3],[-2,side*3,2.7],fin,'#e4b258');
    const a=[-8,side*6,.18],b=[4,side*3.3,.18],c=[-2,side*5.5,.26];
    m.triangle(side>0?a:b,side>0?b:a,c,'#56b5bf');
  }
}

// Cache an individual tree, clump or fish. Different terrain presentations
// arrange these same props rather than generating and storing duplicate models.
const artists={grain,citrus,timber,deadwood,fish};
const sculptures=new Map();
function prop(key,detail) {
  const id=key+(detail?':near':':far');
  if(sculptures.has(id))return sculptures.get(id);
  const mesh=makeMesh();
  if(key==='fish')mesh.material(material.fish);
  if(key==='citrus' || key==='timber' || key==='grain')mesh.material(material.foliage);
  artists[key](mesh,detail);
  const result=mesh.finish();
  sculptures.set(id,result);return result;
}

// Each pose is [x, y, size, heading in radians]. Asymmetrical groups leave
// space between trees and outcrops for an occupying army.
const groups={
  grain:[[-15,-8,.98,-.36],[2,-17,1.06,.15],[17,-2,.90,-.3],[-5,6,1.1,.44],[11,15,.88,-.22],[-19,13,.79,.5]],
  citrus:[[-15,-8,1,.06],[14,-8,.94,2.25],[-2,15,.88,-1.1]],
  timber:[[-16,-6,1.0,.24],[1,-16,.89,1.2],[16,1,1.04,-.6],[-9,16,1.04,.65]],
  fish:[[-14,-9,.93,.30],[9,-13,.84,.52],[-3,5,1.04,.62],[19,10,.73,.40],[-15,16,.66,.66]]
};

export function sculptDepositGroup(m,resource,ground,variant,detail,landmark) {
  const mineral=resource==='iron' || resource==='stone';
  if(!mineral && !Object.hasOwn(groups,resource))return;
  const poses=groups[resource];
  // On landmark hexes the architecture occupies the center. Reserve a compact
  // patch beside it instead of planting the full cluster through the landmark.
  const groupScale=landmark ? .46 : 1,offsetX=landmark?20:0,offsetY=landmark?8:0;
  const turn=[-.20,.12,-.08,.26][variant],cos=Math.cos(turn),sin=Math.sin(turn);
  if(mineral)return minerals(m,resource==='iron',ground,turn,groupScale,offsetX,offsetY,detail,variant);
  for(const [i,[px,py,size,yaw]] of poses.entries()){
    const x=offsetX+groupScale*(px*cos-py*sin),y=offsetY+groupScale*(px*sin+py*cos);
    const key=resource==='timber' && i===3?'deadwood':resource;
    m.append(prop(key,detail),x,y,ground(x,y),groupScale*size,turn+yaw);
  }
}
