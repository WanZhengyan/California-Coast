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

function stone(m,detail) {
  // Flat limestone bedding with an exposed dark horizontal joint. Rounded-off
  // corners and an uneven, light top distinguish it from the iron ridges.
  const outline=[[-9,-3],[-5.5,-6.4],[4,-5.4],[9,-1.8],[7.2,4.7],[-3,6.2],[-9.1,2.6]];
  const ring=(scale,z)=>outline.map(([x,y])=>[x*scale,y*scale,z+x*.10+y*.05]);
  const foot=ring(.97,-2),ledge=ring(1,4.6),joint=ring(.96,5.45),cap=ring(.81,9.0);
  for(let i=0;i<outline.length;i++){
    const j=(i+1)%outline.length;
    if(detail){
      face(m,foot[i],foot[j],ledge[j],ledge[i],i%2?'#bab4a2':'#c7bdac');
      face(m,ledge[i],ledge[j],joint[j],joint[i],'#848579');
    }else face(m,foot[i],foot[j],joint[j],joint[i],'#b9b4a6');
    face(m,joint[i],joint[j],cap[j],cap[i],i%2?'#dad3c0':'#e4ddcb');
    m.triangle(cap[i],cap[j],[-.8,.4,9.5],i<2?'#ffefce':'#ede6cf');
  }
}

function iron(m,detail) {
  // The vein wraps around the full outcrop. Walk each ring counterclockwise
  // so the facets catch sunlight from above at every camera angle.
  const rim=[[-8,-3],[4,-6],[9,1],[6,5],[-4,4]];
  const layer=(k,z)=>rim.map(([x,y])=>[x*k,y*k,z+.18*x-.14*y]);
  const foot=layer(1,-2),stripe=layer(.78,5.3),ledge=layer(.72,7.4);
  for(let i=0;i<rim.length;i++){
    const n=(i+1)%rim.length;
    face(m,foot[i],foot[n],stripe[n],stripe[i],i%2?'#63392d':'#494253');
    face(m,stripe[i],stripe[n],ledge[n],ledge[i],i%2?'#f4ad4c':'#d7753b');
    m.triangle(ledge[i],ledge[n],[-1,.7,14.5],['#a04e39','#d0794e','#825249','#99523b','#ac674a'][i]);
  }
  if(detail){
    const tooth=[2,-.9,10.1],a=[5,2,3.3],b=[5,5,1],c=[1,5,1];
    m.triangle(a,b,tooth,'#b26348');m.triangle(b,c,tooth,'#69413a');m.triangle(c,a,tooth,'#dda25f');
  }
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
const artists={grain,citrus,timber,deadwood,stone,iron,fish};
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
  stone:[[-11,-11,1.14,.27],[11,-5,1.03,-.62],[-15,8,.89,-.35],[6,14,1.09,.71],[21,8,.53,1.22]],
  iron:[[-12,-10,1.09,.45],[10,-7,1.04,-1.1],[-14,10,.84,1.7],[7,13,1.02,-.56],[20,7,.59,.65]],
  fish:[[-14,-9,.93,.30],[9,-13,.84,.52],[-3,5,1.04,.62],[19,10,.73,.40],[-15,16,.66,.66]]
};

export function sculptDepositGroup(m,resource,ground,variant,detail,landmark) {
  if(!Object.hasOwn(groups,resource))return;
  const poses=groups[resource];
  // On landmark hexes the architecture occupies the center. Reserve a compact
  // patch beside it instead of planting the full cluster through the landmark.
  const groupScale=landmark ? .46 : 1,offsetX=landmark?20:0,offsetY=landmark?8:0;
  const turn=[-.20,.12,-.08,.26][variant],cos=Math.cos(turn),sin=Math.sin(turn);
  for(const [i,[px,py,size,yaw]] of poses.entries()){
    const x=offsetX+groupScale*(px*cos-py*sin),y=offsetY+groupScale*(px*sin+py*cos);
    const key=resource==='timber' && i===3?'deadwood':resource;
    m.append(prop(key,detail),x,y,ground(x,y),groupScale*size,turn+yaw);
  }
}
