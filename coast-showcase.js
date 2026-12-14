// A tabletop composition of real campaign pieces. No campaign or room data
// enters the cover, and no frame is scheduled when the camera is at rest.
import {makeMesh,createMeshRenderer} from './scene-mesh.js';
import {buildTerrainMesh,terrainSurface} from './terrain-meshes.js';
import {buildSiteMesh} from './site-meshes.js';
import {buildUnitMesh} from './unit-meshes.js';
import {evergreen,house} from './architecture-mesh.js';
import {crossingMesh} from './coastal-crossings.js';
import {adjacent,idFor,dX,dY,W,ROW} from './hex-survey.js';

const coast=[
  ['mountains','forest','city'],
  ['forest','coast','town','city'],
  ['hill','landing','bay','landing','town'],
  ['redwoods','bay','bay','port'],
  ['forest','bay','bay']
];
const brass='#ebaf53';
function rim(m,x,y,mask,water){
  const bands=water?['#57bcae','#33888f','#175366']:['#ba9b63','#916445','#624c40'];
  for(let i=0;i<6;i++)if(mask & (1<<i)){
    const j=(i+1)%6;
    let top=0;
    for(const [z,c] of [[-2,bands[0]],[-9,bands[1]],[-17,bands[2]],[-19,'#d99c48'],[-21,'#614123'],[-26,'#1c3941'],[-27,'#cc9955']]){
      const p=(n,h)=>[x+dX[n],y+dY[n],h];
      m.triangle(p(i,top),p(i,z),p(j,z),c);
      m.triangle(p(i,top),p(j,z),p(j,top),c);
      top=z;
    }
  }
}
function skyline(m){
  const glass=['#507680','#488787','#e9c682','#79adb1'];
  for(const [x,y,h,w,k] of [[56,-116,28,13,2],[71,-130,68,14,1],[91,-115,51,16,0],
      [53,-97,21,12,3],[83,-91,32,12,2],[104,-71,40,14,1],[90,-68,22,16,0]]){
    m.box(x,y,1,w+3,w+3,3,'#847a6e');
    m.box(x,y,4,w,w,h-2,glass[k]);
    for(const sign of [-1,1]){
      m.box(x+sign*(w/2-.4),y,4,1.1,w+1,h-2,'#a9c4bc');
    }
    for(let i=5;i<h+1;i+=4)m.box(x,y,i,w+.7,w+.7,.75,k===2?'#91644b':'#b8d4ca');
    m.box(x,y,h+2,w+1,w+1,1.7,'#f6dfa8');
    m.box(x,y,h+3.7,w*.5,w*.5,2.5,'#718988');
  }
  // Terraced homes and a pocket park between the towers and the quay.
  m.box(110,-49,1,46,19,2.5,'#a09376');
  for(let i=0;i<3;i++){
    house(m,96+13*i,-49,11,13,10+3*i,['#98c6bd','#f6dda1','#e6a678'][i],i===1?'#a8472e':'#3b5356',3.5);
  }
  for(const [x,y,h] of [[122,-64,20],[131,-58,17],[130,-46,13],[112,-35,15],[100,-37,10]])evergreen(m,x,y,h);
  const crown=[68,-102,86];
  for(let i=0;i<4;i++){
    const foot=j=>[68+(j%4<2?11:-11),-102+((j+1)%4<2?-11:11),3];
    m.triangle(foot(i),foot(i+1),crown,'#f7e7bd');
    m.beam(foot(i),crown,.85,'#bc9962',4);
  }
  m.cylinder(68,-102,84,.6,10,'#d79a57',5);
}
export function bayPieces(){
  const pieces=[],rimMesh=makeMesh(),map=new Map();
  const seaCell=type=>type==='bay'||type==='port';
  coast.forEach((row,i)=>row.forEach((kind,j)=>{
    const r=i-2,q=j-Math.floor(row.length/2);
    map.set(idFor(q,r),{q,r,kind});
  }));
  const add=(mesh,x,y,z,scale=1,yaw=0)=>pieces.push({mesh,x,y,z,scale,yaw});
  for(const {q,r,kind} of map.values()){
    const x=(q+.5*(r&1))*W,y=r*ROW,water=seaCell(kind);
    let outer=0,wet=0;
    for(let i=0;i<6;i++){
      const neighbor=map.get(idFor(...adjacent(q,r,i)));
      if(!neighbor)outer|=1<<i;
      else if(seaCell(neighbor.kind))wet|=1<<i;
    }
    rim(rimMesh,x,y,outer,water);
    const terrain=water?'ocean':({landing:'coast',redwoods:'forest',hill:'hills',city:'urban',town:'plains'}[kind]||kind);
    const tile={terrain,q:q+8,r:r+4};
    const occupied=['city','town','port','landing'].includes(kind);
    add(buildTerrainMesh(tile,{region:'sf',occupied,shoreMask:wet}),x,y,0);
    const base=terrainSurface(tile);
    if(kind==='town'||kind==='landing'||kind==='redwoods'){
      const block=makeMesh();
      if(kind==='town'){
        for(let j=0;j<3;j++)house(block,(j-1)*14,-4,11,15,10+2*j,['#e49a59','#fee2b1','#759a96'][j],j===1?'#387479':'#ad452c',4);
        for(const px of [-21,20])evergreen(block,px,9,19);
      }else{
        for(const [i,j,h] of [[-17,-6,26],[-6,-13,36],[6,-11,26],[17,-5,18],[-13,10,19],[9,12,21]]){
          if(kind==='landing' && i*x<0)continue;
          evergreen(block,i,j,h,h<22?'#63854c':'#245c49');
        }
      }
      add(block.finish(),x,y,base,1,kind==='town'?-.28:0);
    }
    if(kind==='port')add(buildSiteMesh({kind:'harbor',item:'harbor'},tile,{color:brass}),x,y,0,1.34,-.28);
    if(kind==='coast')add(buildSiteMesh({kind:'city',city:{population:8}},tile,{color:brass}),x,y,base,1.36,-.36);
  }
  skyline(rimMesh);
  for(const [x,y] of [[-15,19],[18,37],[30,29],[-24,34],[-9,43],[20,60],[55,91]]){
    rimMesh.triangle([x-7,y,.46],[x+6,y-1,.46],[x+2,y+.3,.46],'#68b0b1');
  }
  add(rimMesh.finish(),0,0,0);
  add(crossingMesh(205,{name:'Golden Gate Bridge'}),0,0,0,1.03);
  function boat(x,y,scale,yaw,color){
    const wake=makeMesh();
    wake.ellipsoid(-1,0,.2,14,5,.45,'#185765',12,2);
    for(const s of [-1,1]){
      wake.triangle([11,0,.4],[-20,8*s,.4],[-7,3*s,.5],'#d2f0da');
      wake.triangle([-8,s*3,.4],[-26,s*4,.45],[-12,s,.6],'#72c3b3');
    }
    wake.append(buildUnitMesh('cutter',color));
    add(wake.finish(),x,y,0,scale,yaw);
  }
  boat(-17,72,1.75,-.48,'#e6a546');
  boat(40,113,1.11,-.82,'#bc523b');
  return pieces;
}
// The plinth sweeps a 181-unit radius. At this pitch the spire and the
// lower rim project between -147 and +123, including at the far bearing.
export function bayCamera(width,height,yaw){
  return {width,height,yaw,pitch:.55,scale:Math.min(width/372,height/278),
    cx:-Math.sin(yaw)*22,cy:-Math.cos(yaw)*22};
}

export function mountBay(canvas){
  const context=canvas.getContext('2d');
  if(!context)return;
  const pieces=bayPieces();
  const renderer=createMeshRenderer({onInvalidate:queue});
  let queued=false,drag=null,yaw=.33;
  function draw(){
    queued=false;
    const {width,height}=canvas.getBoundingClientRect();
    if(!width||!height)return;
    const ratio=Math.min(2.5,Math.max(1.5,window.devicePixelRatio||1),1700/width);
    const w=Math.round(width*ratio),h=Math.round(height*ratio);
    if(canvas.width!==w||canvas.height!==h){canvas.width=w;canvas.height=h;}
    else context.clearRect(0,0,w,h);
    renderer.draw(context,bayCamera(width,height,yaw),pieces,{pixelRatio:ratio});
    canvas.closest('.model-stage').classList.add('ready');
  }
  function queue(){
    if(!queued){queued=true;requestAnimationFrame(draw);}
  }
  function rotate(delta){yaw+=delta;queue();}
  canvas.addEventListener('pointerdown',event=>{
    if(!event.isPrimary || event.button!==0)return;
    canvas.setPointerCapture(event.pointerId);
    drag={x:event.clientX,id:event.pointerId};
  });
  canvas.addEventListener('pointermove',event=>{
    if(event.pointerId!==drag?.id)return;
    rotate((event.clientX-drag.x)*Math.PI*2/canvas.clientWidth);
    drag.x=event.clientX;
  });
  canvas.addEventListener('lostpointercapture',()=>{drag=null;});
  canvas.addEventListener('keydown',event=>{
    if(!['ArrowLeft','ArrowRight','Home'].includes(event.key))return;
    event.preventDefault();
    rotate(event.key==='Home' ? .33-yaw : event.key==='ArrowLeft'?-.3:.3);
  });
  canvas.closest('.model-stage').querySelector('[data-orbit]').onclick=()=>rotate(Math.PI/6);
  new ResizeObserver(queue).observe(canvas);
  draw();
}
