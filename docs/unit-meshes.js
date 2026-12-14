// World-space miniatures. Up is +Z. The brighter parts are canvas or exposed
// metal; the faction cloth on a figure also appears on its vehicle or sail.
import {makeMesh} from './scene-mesh.js';

const linen='#eadebd', timber='#936443', leather='#654638', iron='#4c5b61',
  steel='#abb8ad', brass='#d5ae63', skin='#dea778', boot='#493b37',
  olive='#68765c', indigo='#455565', red='#a45740';

function quad(m,a,b,c,d,color) {
  m.triangle(a,b,c,color);
  m.triangle(a,c,d,color);
}

// Convex horizontal sections, ordered counterclockwise as seen from above.
function loft(m,rings,colors,top) {
  const n=rings[0].length;
  for(let level=1;level<rings.length;level++) {
    const low=rings[level-1],high=rings[level];
    for(let i=0;i<n;i++) {
      const j=(i+1)%n;
      quad(m,low[i],low[j],high[j],high[i],colors[level-1]);
    }
  }
  const low=rings[0],high=rings.at(-1);
  for(let i=1;i<n-1;i++) {
    m.triangle(low[0],low[i+1],low[i],colors[0]);
    m.triangle(high[0],high[i],high[i+1],top);
  }
}

function section(x,y,z,w,d) {
  return [[x-w/2,y-d/2,z],[x+w/2,y-d/2,z],[x+w/2,y+d/2,z],[x-w/2,y+d/2,z]];
}

function pennant(m,x,y,z,w,h,color) {
  const a=[x,y,z],b=[x+w*.52,y-.9,z-h*.14],c=[x+w,y+.5,z-h*.35],
    d=[x+w*.52,y-.9,z-h*.77],e=[x,y,z-h];
  quad(m,a,b,d,e,color);m.triangle(b,c,d,color);
}

function pole(m,x,y,bottom,top,color) {
  m.cylinder(x,y,bottom,.65,top-bottom,timber,6);
  pennant(m,x,y,top,6,4,color);
}

function wheel(m,x,y,z,r) {
  // The open rim and spokes remain open when seen on the far side of a wagon.
  const ring=(radius,dy,i)=>[x+radius*Math.cos(i*Math.PI/6),y+dy,z+radius*Math.sin(i*Math.PI/6)];
  for(let i=0;i<12;i++) {
    const j=i+1,outer0=ring(r,-.58,i),outer1=ring(r,-.58,j),outer2=ring(r,.58,j),outer3=ring(r,.58,i);
    const inner0=ring(r-.85,-.58,i),inner1=ring(r-.85,-.58,j),inner2=ring(r-.85,.58,j),inner3=ring(r-.85,.58,i);
    quad(m,outer0,outer3,outer2,outer1,iron);
    quad(m,inner0,inner1,inner2,inner3,timber);
    quad(m,outer0,outer1,inner1,inner0,timber);
    quad(m,outer3,inner3,inner2,outer2,timber);
    if(i%2===0)m.beam([x,y,z],ring(r-.5,0,i),.38,timber,4);
  }
  m.beam([x,y-1.1,z],[x,y+1.1,z],1.0,brass,6);
}

function curvedRod(m,points,r,color) {
  for(let i=1;i<points.length;i++)m.beam(points[i-1],points[i],r,color,5);
}

function roundHeadgear(m,x,y,z,kind,color) {
  if(kind==='hood') {
    m.ellipsoid(x,y-.5,z+1,3.25,2.9,3.4,color,7,3);
    m.ellipsoid(x+.55,y+1.7,z+.55,2.15,1.15,2.05,skin,7,3);
    return;
  }
  m.ellipsoid(x,y,z,2.5,2.3,3.0,skin,7,4);
  m.box(x+.75,y+2.05,z-.2,1.25,1.15,.95,skin);
  if(kind==='hat'||kind==='scoutHat') {
    const felt=kind==='hat'?brass:olive;
    m.cylinder(x,y,z+1.45,4.25,.8,felt,10);
    m.cylinder(x,y,z+2.1,2.5,1.75,felt,8);
    m.cylinder(x,y,z+2.15,2.59,.55,leather,8);
  } else if(kind==='helmet'||kind==='hardhat') {
    const shell=kind==='hardhat'?brass:steel;
    m.cylinder(x,y,z+1.0,3.05,.65,shell,9);
    m.ellipsoid(x,y,z+1.6,2.7,2.6,2.0,shell,8,3);
    if(kind==='hardhat')m.box(x,y,z+2.65,1,4.05,.95,linen);
  } else {
    m.cylinder(x,y,z+1.3,2.7,1.5,color,8);
    m.box(x+.3,y+2.2,z+1.2,3.6,1.8,.55,leather);
  }
}

const armPoses={
  settler:[[-5,1,12],[-5.5,2,10],[4.8,2,12],[6,3,15]],
  scout:[[-5,1,12],[-5,2.8,11],[5,1.8,14],[5.3,2.6,17]],
  builder:[[-4,3,12],[-1.6,3.3,13],[5.7,2.5,15],[4.5,3.5,17.4]],
  melee:[[-5.4,2.6,12.6],[-5.3,3.2,13],[5.3,2.4,14],[5.7,3,15]],
  pikes:[[-4.9,2.8,14],[-1.5,3.6,14],[5,1.2,13],[5.3,2,17]],
  ranged:[[-4.7,2.2,17],[-2.2,3.2,18.1],[4.6,2.8,16],[8.5,3.4,17.5]],
  crossbow:[[-4.6,2.5,13],[-1.4,3.6,15.1],[5.5,2.8,14],[5.8,3.6,16.1]],
  riflemen:[[-4.5,2.5,13.0],[-1.7,3.8,14.6],[5,2.5,13.5],[6.1,3.6,16.2]],
  skirmisher:[[-4.9,1.2,10.2],[-1.8,3.5,12.0],[5.7,2.5,10.8],[7,3.1,12.5]],
  sappers:[[-5,2,12.5],[-4,3,13],[5.5,2.3,15],[4.7,3.1,16]],
  signals:[[-5.8,1,12.4],[-4.5,2,12.2],[5.5,2.8,14.8],[3.6,2.4,19.6]],
  raider:[[-5.5,2.4,13],[-5.3,3.2,13],[5,2,15],[6.3,3,18]],
  lookout:[[-4.8,2.5,14.8],[-.1,3.9,18.2],[5.2,3,16.4],[4.6,3.8,19]],
  rider:[[-5,2.4,14],[-1.4,3.9,13.4],[4.9,2.3,12.8],[6.0,3.4,14]]
};

function figure(m,kind,coat,stride=0) {
  const crouched=kind==='skirmisher',hips=crouched?6.5:8.7, shoulders=hips+7.6;
  for(const side of [-1,1]) {
    const footX=side*(crouched?3.7:2.65), footY=side*(1.05+stride*1.55);
    const knee=[footX+.55,footY+(crouched?2.9:1.05),hips*.54];
    m.box(footX,footY+.6,.12,2.75,4.45,1.65,boot);
    m.beam([footX,footY,1.45],knee,1.22,leather,5);
    m.beam(knee,[side*2.0,0,hips],1.48,indigo,5);
  }
  loft(m,[section(0,0,hips-.65,7.8,5.0),section(0,0,hips+4,6.2,4.4),section(.15,0,shoulders,8.0,4.6)],
    [coat,coat],coat);
  m.box(0,0,hips+2.3,6.95,4.85,.9,leather);
  m.box(.2,2.49,hips+2.3,1.5,.35,.9,brass);
  m.cylinder(.15,.15,shoulders,1.4,1.6,skin,6);

  const headgear={settler:'hat',scout:'scoutHat',builder:'hardhat',melee:'helmet',pikes:'helmet',ranged:'hood',
    crossbow:'helmet',sappers:'hardhat',skirmisher:'hood',raider:'hood',lookout:'cap',riflemen:'cap',signals:'helmet',rider:'cap'}[kind];
  roundHeadgear(m,.3,.2,shoulders+3.0,headgear,kind==='raider'?red:coat);
  const arms=armPoses[kind];
  for(let i=0;i<2;i++) {
    const elbow=arms[i*2],hand=arms[i*2+1];
    m.beam([i?3.5:-3.5,.2,shoulders-1],elbow,1.45,coat,6);
    m.beam(elbow,hand,1.05,skin,6);
    m.ellipsoid(...hand,1.1,1.05,1.05,skin,6,3);
  }
}

function pack(m,color,radio=false) {
  m.box(0,-3.35,11.6,5.5,3.2,6.8,color);
  m.box(0,-4.98,15.7,5.7,.6,2.1,leather);
  if(radio) {
    m.beam([-1.95,-3.8,18],[-2.9,-4.1,31],.37,iron,5);
    m.beam([1.7,-3.8,18],[2.25,-3.8,26],.45,steel,5);
  } else {
    m.beam([-3.5,-3.6,18.6],[3.5,-3.6,18.6],1.55,linen,7);
    for(const x of [-2.5,1.8])m.beam([x,-3.6,18.6],[x+.6,-3.6,18.6],1.63,leather,7);
  }
}

function shield(m,x,y,z,color) {
  const upper=[[x-3.7,y,z+4.1],[x+3.5,y,z+4.2],[x+3,y,z-.6],[x+.1,y,z-4.8],[x-3.3,y,z-.4]];
  const front=upper.map(([a,b,c])=>[a,b+.9,c]);
  for(let i=0;i<upper.length;i++) {
    const j=(i+1)%upper.length;
    quad(m,upper[i],upper[j],front[j],front[i],brass);
    m.triangle(front[i],front[j],[x,y+1.9,z+.3],color);
    m.triangle(upper[j],upper[i],[x,y-.4,z+.3],leather);
  }
  m.ellipsoid(x,y+1.8,z+.45,.85,.42,.85,brass,6,3);
}

function longGun(m,x,y,z,length) {
  m.beam([x,y,z],[x+length*.55,y,z+1.2],.9,timber,6);
  m.beam([x+length*.45,y,z+1],[x+length,y,z+2.15],.6,iron,6);
  m.box(x+.2,y,z-1.7,2.3,1.45,2,timber);
}

function fieldEquipment(m,kind,color) {
  switch(kind) {
  case 'scout':
    pack(m,olive);
    m.beam([5.4,2.9,.3],[5.3,2.7,26],.66,timber,6);
    pennant(m,5.3,2.7,24.5,4.5,3,linen);
    break;
  case 'builder':
    m.beam([-6.3,3.25,8.8],[9.2,3.5,21.4],.85,timber,6);
    m.beam([6.9,3.5,24],[12,3.5,19],1.6,steel,5);
    m.box(-5,-2,1,5.8,4.8,3.7,leather);
    m.beam([-6.7,-2,5],[-3.3,-2,5],.55,brass,5);
    break;
  case 'melee':
    shield(m,-5.1,3,13.0,color);
    m.beam([6.0,3,13.4],[8.4,3,23.2],.85,leather,5);
    m.beam([7.2,3,18.6],[9.2,3,25.4],1.3,steel,4);
    break;
  case 'pikes':
    m.beam([4.3,2,.3],[6.1,2,32.6],.74,timber,6);
    m.cone(6.1,2,31.8,1.25,4.5,steel,4);
    pennant(m,6,2,29.8,5,3,color);
    shield(m,-4.8,2.7,12.8,iron);
    break;
  case 'ranged':
    curvedRod(m,[[7.3,3.4,10],[10,3.6,13.2],[10.7,3.6,17.7],[10,3.6,21.5],[7.4,3.4,25]],.68,timber);
    curvedRod(m,[[7.3,3.4,10],[-2.2,3.2,18.1],[7.4,3.4,25]],.23,linen);
    m.beam([-3,3.2,18.2],[11.7,3.7,17.8],.3,steel,4);
    m.beam([-3,-1.9,10],[-5,-3.5,21],1.2,leather,6);
    break;
  case 'crossbow':
    longGun(m,-3.9,3.6,14.7,14.1);
    curvedRod(m,[[6.6,-2.1,17.7],[9,1,17.6],[10,3.6,17.4],[9,6.3,17.1],[6.6,8.6,16.8]],.8,timber);
    curvedRod(m,[[6.6,-2.1,17.7],[1.7,3.7,15.7],[6.6,8.6,16.8]],.23,linen);
    break;
  case 'riflemen':
    longGun(m,-4,3.7,14.3,18);
    m.box(-1.0,-2.9,11.3,5.7,2.7,6.4,leather);
    break;
  case 'skirmisher':
    longGun(m,-4.8,3.3,11.65,18);
    m.beam([-3,-2.3,9.7],[-4.8,-3,18.4],1.3,olive,6);
    break;
  case 'sappers':
    pack(m,leather);
    m.beam([-7.7,3.4,6.5],[6.9,3.4,19.2],.85,timber,6);
    m.beam([6.4,3.4,19],[9.1,3.4,21.8],2.0,steel,4);
    m.box(-7.8,1.2,.4,6.3,4.8,4.7,timber);
    for(const x of [-9.8,-6.4])m.box(x,1.2,.4,.8,5.05,4.95,iron);
    break;
  case 'signals':
    pack(m,olive,true);
    m.beam([2.5,2.9,18.5],[4.4,2.5,21],.65,iron,6);
    curvedRod(m,[[4.3,2.7,18.9],[4.7,.7,16.0],[3.4,-3.4,16.1]],.3,iron);
    break;
  case 'lookout':
    m.beam([-.1,3.8,18.9],[8.7,4.4,21],1.0,brass,8);
    m.beam([7.5,4.4,20.8],[9.4,4.5,21.2],1.27,iron,8);
    break;
  case 'raider':
    shield(m,-5.2,3,13.1,red);
    m.beam([5.9,3,15.2],[7.6,3.1,23.7],.85,timber,6);
    m.beam([6.1,3.1,23.5],[9.9,3.2,22.6],1.5,iron,5);
    break;
  }
}

function infantry(kind,cloth,stride) {
  const m=makeMesh();
  figure(m,kind,cloth,stride);
  fieldEquipment(m,kind,cloth);
  return m.finish();
}

function coveredWagon(m,cloth) {
  const cx=-4;
  m.box(cx,0,5.0,17.5,8.7,3.1,timber);
  for(const x of [cx-5.8,cx+5.8]) {
    m.beam([x,-5.8,3.7],[x,5.8,3.7],.8,iron,6);
    for(const y of [-5.2,5.2])wheel(m,x,y,3.7,3.6);
  }
  // A barrel-shaped canvas roof; its front opening exposes the wagon bed.
  const hood=(x,a)=>[x,4.6*Math.cos(a),8.2+8.0*Math.sin(a)];
  for(let i=0;i<8;i++) {
    const a=Math.PI*i/8,b=Math.PI*(i+1)/8;
    quad(m,hood(cx-8.1,a),hood(cx-8.1,b),hood(cx+7.6,b),hood(cx+7.6,a),linen);
    for(const x of [cx-7.95,cx+0.5,cx+7.55]) {
      const band=(px,t)=>[px,4.72*Math.cos(t),8.2+8.13*Math.sin(t)];
      quad(m,band(x-.3,a),band(x-.3,b),band(x+.3,b),band(x+.3,a),brass);
    }
  }
  m.box(cx+7.6,0,8.0,2.3,7.8,1.1,cloth);
  const hand=makeMesh();
  figure(hand,'settler',cloth);
  m.append(hand.finish(),10.8,2.6,0,.79,-.25);
  for(const y of [-2.6,2.6])m.beam([cx+6.5,y,5.7],[10.3,y,6.6],.58,timber,5);
}

function horse(m,coat,stride) {
  m.ellipsoid(0,0,10.3,8.1,3.3,4.0,timber,9,4);
  for(const side of [-1,1]) {
    for(const end of [-1,1]) {
      const x=end*4.9,y=side*2.2,toe=x+side*end*(1.8+stride*1.2);
      const knee=[(toe+x)/2+end*.75,y,4.6];
      m.beam([x,y,9.0],knee,1.05,timber,6);
      m.beam(knee,[toe,y,.95],.75,leather,6);
      m.box(toe+.2,y,0,2.1,1.62,1.1,boot);
    }
  }
  m.beam([4.5,0,11.1],[8.0,0,17.9],2.6,timber,7);
  m.beam([5.2,-.3,12.4],[7.2,-.3,18.5],1.4,leather,6);
  m.ellipsoid(9.1,0,17.6,3.7,1.8,2.1,timber,7,3);
  for(const y of [-1,1])m.cone(7.7,y,18.3,.78,2.6,leather,5);
  m.beam([-6.2,0,11.7],[-9.4,.55,6.0],1.35,leather,6);
  m.box(-.6,0,12.4,6.3,7,1.45,coat);
  loft(m,[section(-.4,0,14.0,4.8,4.3),section(0,0,20.2,5.4,5.0)],[coat],coat);
  for(const side of [-1,1]) {
    m.beam([-.5,side*1.5,14.3],[1.1,side*3.4,10.2],1.15,indigo,6);
    m.beam([1.1,side*3.4,10.2],[-.4,side*3.7,7.2],.89,boot,6);
    m.beam([.2,side*2.0,19.9],[1.4,side*2.7,17.2],1.0,coat,5);
    m.beam([1.4,side*2.7,17.2],[4.3,side*2.0,17.3],.8,skin,5);
  }
  curvedRod(m,[[4.3,2.0,17.3],[5.6,2.1,16],[9.8,1.5,17.1]],.32,leather);
  roundHeadgear(m,0,.1,22.25,'cap',coat);
  m.beam([2.2,-1.8,15.3],[4,-1.2,25],.6,steel,4);
}

function cannon(m,coat) {
  for(const y of [-5.1,5.1])wheel(m,.6,y,5.05,5.0);
  m.beam([.6,-6.1,5.05],[.6,6.1,5.05],1.05,iron,6);
  for(const side of [-1,1])m.beam([1.3,side*2.2,7.8],[-11.2,side*4.2,1.2],1.25,olive,5);
  m.box(.8,0,5.5,5.2,6.3,2.8,coat);
  m.beam([-3.5,0,7.4],[13.2,0,14.8],1.75,brass,9);
  m.beam([12.6,0,14.55],[14.1,0,15.2],2.05,iron,9);
  const crew=makeMesh();figure(crew,'riflemen',coat);
  m.append(crew.finish(),-7.9,-4.7,0,.71,.3);
}

function trackedVehicle(m,coat,kind) {
  // The running gear has two separate track runs and eight visible road wheels.
  for(const side of [-1,1]) {
    const y=side*5.2;
    loft(m,[section(-.7,y,.3,19.9,2.7),section(-.6,y,2.7,25.5,3.3),section(-.7,y,6,22.7,3.25)],
      [iron,iron],boot);
    for(const x of [-8.5,-3.2,2.1,7.4]) {
      m.beam([x,y-side*.3,3.1],[x,y+side*1.75,3.1],2.18,olive,8);
      m.beam([x,y+side*1.75,3.1],[x,y+side*1.95,3.1],.75,brass,7);
    }
  }
  loft(m,[section(-1.0,0,3.8,24.0,10.8),section(-.7,0,6.5,25.8,12.6),section(-1.4,0,8.7,21.7,9.7)],
    [olive,coat],olive);
  for(const x of [-9.2,-7.9,-6.6])m.box(x,0,8.65,.58,5.1,.4,iron);
  if(kind==='artillery') {
    loft(m,[section(-3.1,0,8.6,15.6,10.2),section(-3.6,0,14.8,12.1,8.4)],[coat],olive);
    m.cylinder(-5.3,-.6,14.8,1.9,.8,iron,8);
    m.beam([-1,0,13],[15.2,0,23.5],1.27,steel,9);
    m.beam([13.8,0,22.6],[16.7,0,24.5],1.76,iron,9);
    for(const side of [-1,1])m.box(-4,side*4.8,10.1,6.6,.78,1.1,brass);
  } else if(kind==='tankDestroyer') {
    loft(m,[section(.0,0,8.65,15.4,9.0),section(.4,0,12.2,10.8,6.9)],[coat],olive);
    m.beam([4.6,0,10.7],[17.6,0,13.6],1.0,iron,8);
    m.beam([16.4,0,13.4],[18.4,0,13.8],1.4,olive,7);
    m.box(-2.0,-1.3,12.2,3.6,2.45,.8,iron);
  } else {
    m.cylinder(.6,0,8.7,4.7,1.4,iron,10);
    m.ellipsoid(.75,0,11.1,6.2,4.4,3.55,coat,9,4);
    m.cylinder(-.35,-.5,13.6,2.1,1.65,olive,8);
    m.beam([5.1,0,11.5],[15.2,0,13.3],1.28,iron,8);
    m.beam([-2,-1.45,13.3],[-3,-1.7,18],.32,steel,5);
  }
}

function hullSection(x,y,z,length,beam) {
  const a=length/2,b=beam/2;
  return [[-.96,-.57],[-.59,-.97],[.49,-1],[.86,-.53],[1,0],[.86,.53],[.49,1],[-.59,.97],[-.96,.57]]
    .map(([u,v])=>[x+a*u,y+b*v,z]);
}

function hull(m,length,width,height,body,trim) {
  loft(m,[hullSection(0,0,.26,length*.83,width*.61),hullSection(0,0,height*.72,length*.98,width*.98),
    hullSection(0,0,height,length,width)],[body,trim],linen);
}

function sail(m,x,z,span,height,color) {
  // Two billowing panels meet at a raised ridge. The foot and head turn back
  // toward the mast, so a quartering view shows the curvature of the canvas.
  const a=[x,0,z+height],b=[x-span*.08,.15,z],c=[x-span,0,z+1.0],
    ridge=[x-span*.35,2.55,z+height*.37];
  m.triangle(a,b,ridge,color);m.triangle(b,c,ridge,color);m.triangle(c,a,ridge,color);
}

function funnel(m,x,y,z,r,h,color) {
  m.cylinder(x,y,z,r,h,color,8);m.cylinder(x,y,z+h-.82,r*1.05,.9,iron,8);
}

function bridge(m,x,z,w,d,h,color) {
  m.box(x,0,z,w,d,h,linen);
  m.box(x,0,z+h*.51,w+.12,d+.16,h*.22,'#466d7c');
  m.box(x,0,z+h-.1,w+.65,d+.65,.55,color);
}

function deckGun(m,x,z,length) {
  m.cylinder(x,0,z,2.15,1.9,iron,8);
  m.beam([x+.4,0,z+1.45],[x+length,0,z+2.35],.6,steel,6);
}

function vessel(m,kind,coat) {
  switch(kind) {
  case 'troopTransport': case 'civilTransport': {
    const troops=kind==='troopTransport';
    hull(m,31.5,13.4,4.3,'#635746',coat);
    for(const y of [-5.8,5.8])m.box(-1,y,4.2,22,.7,.9,linen);
    for(const x of [-7,0,7])m.box(x,0,4.26,1.6,9.4,.65,timber);
    const seats=troops?[[-6,-2],[0,-2],[6,-2],[-4,2.7],[3,2.7]]:[[-5,-2.2],[2,2.7]];
    for(const [x,y] of seats){
      m.ellipsoid(x,y,6.5,1.65,1.35,2.2,coat,7,3);
      m.ellipsoid(x,y,9.4,1.28,1.18,1.45,skin,7,3);
      m.ellipsoid(x,y,10.25,troops?1.6:1.85,1.55,.83,troops?steel:brass,7,3);
    }
    if(!troops)for(const x of [5.8,10]){
      m.box(x,-1.1,4.3,3.6,4.2,3.5,leather);
      m.box(x,-1.1,4.4,.65,4.4,3.5,linen);
    }
    pole(m,-10,0,4.3,17.4,coat);
    break;
  }
  case 'workboat':
    hull(m,22.5,8,3.5,timber,coat);
    for(const x of [-4,4])m.box(x,0,3.5,1.35,6.25,.7,timber);
    m.box(-4,0,4.14,2.8,2.7,1.95,brass);
    m.beam([1.6,-2,3.6],[4.8,-2.7,10.6],.58,timber,6);
    m.beam([4.8,-2.7,10.6],[9.2,-2.9,8.6],.47,timber,6);
    m.beam([9.2,-2.9,8.6],[9.2,-2.9,5.9],.21,linen,4);
    m.ellipsoid(9.2,-2.9,5.25,1.02,.8,1.2,olive,6,3);
    break;
  case 'cutter':
    hull(m,28,9,4.15,indigo,coat);
    m.cylinder(1,0,4.2,.71,17.7,timber,7);
    sail(m,.9,6.0,10.9,14.6,linen);
    sail(m,10.4,5.6,7.8,8.5,coat);
    m.beam([.95,0,21.8],[11.9,0,4.2],.22,linen,4);
    pennant(m,1,0,21.8,4.6,2.1,coat);
    break;
  case 'frigate':
    hull(m,32,9.6,4.35,timber,coat);
    m.box(-.8,0,4.4,12.9,6.55,2.45,linen);
    funnel(m,-1.6,0,6.8,1.65,8.9,brass);
    // The exposed paddle boxes are characteristic of the steam frigate.
    for(const side of [-1,1]) {
      m.beam([0,side*3.7,4.15],[0,side*5.5,4.15],3.15,coat,10);
      m.beam([0,side*5.5,4.15],[0,side*5.78,4.15],1.12,timber,8);
    }
    m.cylinder(6.25,0,4.4,.48,13.4,timber,6);
    sail(m,6.15,7.6,5.8,8.5,linen);
    pole(m,-12,0,4.3,10.3,coat);
    break;
  case 'ironclad':
    hull(m,30,12.2,3.1,iron,coat);
    loft(m,[section(-2.9,0,3.1,18,9.7),section(-2.6,0,4.95,15.9,7.7)],[steel],iron);
    funnel(m,-6.9,0,4.95,1.58,6.75,iron);
    m.cylinder(3.6,0,3.35,4.3,4.6,steel,12);
    m.cylinder(3.6,0,7.75,4.4,.5,iron,12);
    for(const y of [-.85,.85])m.beam([6.6,y,6.1],[12.8,y,6.85],.7,iron,6);
    pole(m,-12,0,3.05,8.45,coat);
    break;
  case 'corvette':
    hull(m,29,8.2,3.85,steel,coat);
    bridge(m,-1.1,3.85,6.7,5.75,4.0,coat);
    funnel(m,-5.5,0,3.8,1.42,6.5,brass);
    m.beam([-1.6,0,7.8],[-.7,0,17.2],.57,iron,6);
    m.beam([-3,0,14.8],[1.5,0,14.8],.42,iron,5);
    deckGun(m,7.5,3.8,5.2);
    break;
  case 'destroyer':
    hull(m,34,9.1,3.65,iron,coat);
    m.box(-2,0,3.6,20,6.1,1.55,steel);
    bridge(m,3.5,5.1,6.1,5.25,4.4,coat);
    for(const x of [-7.7,-3.5])funnel(m,x,0,5.2,1.42,6.75,steel);
    m.beam([1.1,0,8.6],[0,0,17.1],.53,iron,6);
    m.box(0,0,15.05,5.55,1.2,1.25,steel);
    deckGun(m,10.6,3.7,4.0);
    break;
  }
}

function tent(m,x,y,w,d,h,fabric) {
  const a=[x-w/2,y-d/2,0],b=[x+w/2,y-d/2,0],c=[x+w/2,y+d/2,0],e=[x-w/2,y+d/2,0];
  const ridge1=[x,y-d/2,h],ridge2=[x,y+d/2,h];
  quad(m,a,ridge1,ridge2,e,fabric);
  quad(m,ridge1,b,c,ridge2,fabric);
  m.triangle(b,ridge1,a,leather);
  const left=[x-1.8,y+d/2,.05],right=[x+1.8,y+d/2,.05],peak=[x+.25,y+d/2,h*.56];
  m.triangle(e,ridge2,left,fabric);m.triangle(left,ridge2,peak,fabric);
  m.triangle(peak,ridge2,right,fabric);m.triangle(right,ridge2,c,fabric);
  m.triangle(left,peak,[x,y+d/2-2,.05],boot);m.triangle(peak,right,[x,y+d/2-2,.05],boot);
}

function encampment(m,coat) {
  tent(m,-6,-2,13,12,11,brass);
  tent(m,5,3,15,12,13,linen);
  pole(m,13,-2,0,22,coat);
  for(const x of [-8.9,-6.8,-4.7])m.beam([x,5.5,1],[x-1.6,9.5,1],.94,timber,6);
}

const models={
  settler:coveredWagon,scout:infantry,builder:infantry,melee:infantry,ranged:infantry,cavalry:horse,
  riflemen:infantry,cannon,artillery:trackedVehicle,armor:trackedVehicle,tankDestroyer:trackedVehicle,
  crossbow:infantry,sappers:infantry,signals:infantry,skirmisher:infantry,pikes:infantry,
  troopTransport:vessel,civilTransport:vessel,workboat:vessel,cutter:vessel,frigate:vessel,ironclad:vessel,corvette:vessel,destroyer:vessel,
  lookout:infantry,raider:infantry,camp:encampment
};

const legacyKinds={warrior:'melee',guard:'melee',archer:'ranged',ranger:'ranged',horseman:'cavalry',tankdestroyer:'tankDestroyer'};
export const unitMeshKinds=Object.freeze(Object.keys(models));

export function buildUnitMesh(kind,factionColor=brass,stride=0) {
  const key=Object.hasOwn(models,kind) ? kind : legacyKinds[kind];
  if(!Object.hasOwn(models,key))return null;
  const draw=models[key];
  const pose=stride===1 || stride===-1 ? stride : 0;
  if(draw===infantry)return infantry(key,factionColor,pose);
  const m=makeMesh();
  if(draw===vessel)vessel(m,key,factionColor);
  else if(draw===trackedVehicle)trackedVehicle(m,factionColor,key);
  else draw(m,factionColor,pose);
  return m.finish();
}
