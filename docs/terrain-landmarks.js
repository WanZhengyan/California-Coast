// Schematic miniatures of sites printed on the California survey. All dimensions
// are in map units and every upright, roof, cable and blade has physical depth.
const cream='#e9d7ac', brick='#b87352', timber='#a88159', waterMetal='#78999d', green='#729888';
const angle=Math.PI*2;

function gable(m,x,y,z,w,d,h,stone=cream,roof=brick){
  m.box(x,y,z,w,d,h,stone);
  const e=z+h,r=e+d*.30;
  const a=[x-w/2-.5,y-d/2-.5,e],b=[x+w/2+.5,y-d/2-.5,e];
  const c=[b[0],y+d/2+.5,e],f=[a[0],c[1],e],p=[a[0],y,r],q=[b[0],y,r];
  m.triangle(a,b,q,roof);m.triangle(a,q,p,roof);m.triangle(p,q,c,roof);m.triangle(p,c,f,roof);
  m.triangle(f,a,p,stone);m.triangle(b,c,q,stone);
}
function clockTower(m,x,y,z,h,side=4){
  m.box(x,y,z,side,side,h,cream);
  m.box(x,y,z+h-4,side+1.7,side+1.7,3,'#c3b18d');
  m.box(x,y,z+h-.9,side+2.4,side+2.4,1.4,cream);
  m.cone(x,y,z+h+.5,side*.86,5,green,4);
}
function colonnade(m,x,y,z,w){
  for(let i=0;i<5;i++)m.cylinder(x-w/2+i*w/4,y,z,1,5.8,'#ebddbd',6);
  m.box(x,y,z+5.8,w+3,4,1.5,cream);
}
function wheel(m,x,y,z,r){
  const hub=[x,y,z];
  for(let i=0;i<12;i++){
    const a=angle*i/12,b=angle*(i+1)/12;
    const p=[x+r*Math.cos(a),y,z+r*Math.sin(a)],q=[x+r*Math.cos(b),y,z+r*Math.sin(b)];
    m.beam(p,q,.65,'#ead1a4');if(i%2===0){m.beam(hub,p,.35,'#c79360');m.box(p[0],y+.6,p[2]-2,2.4,2,1.7,brick);}
  }
  for(const dx of [-4,4])m.beam([x+dx,y+1,z-r],hub,.65,'#bd855b');
}
function jetty(m,x,y,z,w,d){
  m.box(x,y,z+2,w,d,1.4,'#c3a079');
  for(const side of [-1,1])for(const t of [-.4,0,.4])m.box(x+side*w*.4,y+d*t,z,1,1,3,'#735f47');
}
function bridge(m,z){
  m.box(0,1,z+4,51,5,1.5,'#b58c66');
  const red='#bc6145';
  for(const x of [-13,13]){
    for(const y of [-2.8,4.8])m.box(x,y,z,1.7,1.7,23,red);
    for(const k of [12,17,21])m.box(x,1,z+k,2.1,8.6,1.2,red);
  }
  const spans=[[-25,7],[-13,22],[-8,15],[-4,12],[0,11],[4,12],[8,15],[13,22],[25,7]];
  for(const y of [-2.8,4.8])for(let i=1;i<spans.length;i++){
    const [a,h]=spans[i-1],[b,k]=spans[i];m.beam([a,y,z+h],[b,y,z+k],.55,red);
    if(i>1 && i<spans.length-1)m.beam([b,y,z+5],[b,y,z+k],.35,'#e8ba86');
  }
}
const letters={
 H:[[0,0,0,1],[1,0,1,1],[0,.5,1,.5]],O:[[0,0,0,1],[1,0,1,1],[0,0,1,0],[0,1,1,1]],L:[[0,0,0,1],[0,0,1,0]],
 Y:[[0,1,.5,.5],[1,1,.5,.5],[.5,0,.5,.5]],W:[[0,1,.25,0],[.25,0,.5,.45],[.5,.45,.75,0],[.75,0,1,1]],D:[[0,0,0,1],[0,1,.7,1],[.7,1,1,.7],[1,.7,1,.3],[1,.3,.7,0],[.7,0,0,0]]
};
function hillsideSign(m,z){
  [...'HOLLYWOOD'].forEach((letter,i)=>{
    const x=(i-4)*4.6,base=z+2-Math.abs(i-4)*.18;
    m.beam([x+1,0,base-.9],[x+1,-1,base+4],.35,'#847651');
    for(const [x1,z1,x2,z2] of letters[letter])m.beam([x+x1*3,1,base+z1*5],[x+x2*3,1,base+z2*5],.6,'#f2eade');
  });
}

export function sculptLandmark(m,kind,z){
  switch(kind){
    case 'goldengate': bridge(m,z);break;
    case 'griffith':
      m.box(0,0,z,33,13,4.5,cream);m.box(0,-1,z+4,11,11,3.3,cream);
      for(const [x,r] of [[-12,3.7],[0,6],[12,3.7]]){
        m.cylinder(x,-.5,z+(x?4:7),r+.5,1.5,cream,10);
        m.ellipsoid(x,-.5,z+(x?5:8.5),r,r,r*.77,green);
      }
      colonnade(m,0,7,z,10);break;
    case 'hollywood': hillsideSign(m,z);break;
    case 'pier':
      jetty(m,0,0,z,10,34);wheel(m,1,-7,z+13,8);
      gable(m,0,9,z+3.4,6,7,3,cream,'#a86449');break;
    case 'cranes':
      m.box(0,0,z,34,15,1.5,'#a29d83');
      for(const x of [-9,8]){
        for(const dx of [-3,3])m.beam([x+dx,3,z+1],[x+dx,-1,z+15],.9,waterMetal);
        m.beam([x-4,-1,z+15],[x+11,-1,z+20],1,waterMetal);
        m.beam([x+5,-1,z+17.5],[x+5,-1,z+9],.35,cream);m.box(x+5,-1,z+7,5,3,2,brick);
      }break;
    case 'ferry':
      gable(m,0,1,z,30,9,5,cream,'#8d8973');clockTower(m,0,-1,z+5,13);break;
    case 'campanile':m.box(0,0,z,7,7,2,'#c3b191');clockTower(m,0,0,z+2,24,5);break;
    case 'mission':
      gable(m,3,0,z,20,9,5);clockTower(m,-8,1,z,10,3);
      m.box(3,4.65,z,3,.5,3.8,'#82684c');break;
    case 'lighthouse':
      gable(m,6,2,z,10,7,3.8);m.cylinder(-3,-1,z,3.7,13,'#f1e7cb',9);
      m.cylinder(-3,-1,z+13,4.4,1.2,'#637a77',9);m.cylinder(-3,-1,z+14.2,2.8,3.2,'#e4bf68',8);
      m.cone(-3,-1,z+17.4,3.7,3,brick,8);break;
    case 'hotel':
      gable(m,0,2,z,30,9,6,'#efe0be','#ad5e48');
      for(const x of [-11,9]){m.cylinder(x,1,z,4.3,x<0?10:8,cream,8);m.cone(x,1,z+(x<0?10:8),5.2,x<0?8:5.8,brick,8);}break;
    case 'balboa':
      gable(m,5,1,z,17,9,6);clockTower(m,-8,0,z,18,4.8);
      m.ellipsoid(4,0,z+6.5,5.5,5.5,4,'#74908c');colonnade(m,2,7,z,15);break;
    case 'depot':
      gable(m,0,0,z,24,11,6);
      for(const x of [-9,9]){m.box(x,2,z+4.5,4.4,4.4,5.5,cream);m.ellipsoid(x,2,z+10,2.6,2.6,2.5,'#7e9b8c');}break;
    case 'scripps':
      jetty(m,1,1,z,5,30);gable(m,-5,-8,z,11,7,5,cream,green);break;
    case 'marina':
      jetty(m,-3,-1,z,4,23);jetty(m,3,5,z,12,3);
      for(const x of [-11,10]){m.ellipsoid(x,2,z+.8,2,5,1.5,cream);m.beam([x,2,z+1],[x,2,z+10],.4,brick);
        m.triangle([x,2,z+10],[x,2,z+2],[x+3.4,2,z+2.2],'#ece2c0');}break;
    case 'downtown':
      for(const [x,y,w,d,h,color] of [[-8,1,7,8,16,'#72948e'],[0,2,8,7,24,'#829895'],[9,-3,6,8,12,'#b4b6a0'],[-4,-6,5,5,10,'#c5b293']]){
        m.box(x,y,z,w,d,h,color);m.box(x,y,z+h,w*.6,d*.6,2,'#c6c5af');
        for(let k=4;k<h-1;k+=5)m.box(x,y+d/2,z+k,w*.75,.3,.7,'#d5d4b9');
      }break;
    case 'cityhall':
      m.box(0,1,z,23,14,4.5,cream);m.box(0,0,z+4.5,12,9,5,cream);clockTower(m,0,0,z+9.5,9,6);break;
    case 'westwood':
      gable(m,0,1,z,20,9,6,'#bc8467','#a96a4b');clockTower(m,-7,0,z+3,11,5);colonnade(m,4,6,z,9);break;
    case 'rosebowl':{
      m.cylinder(0,0,z,13,3,'#c8aa86',12);
      const pts=Array.from({length:16},(_,i)=>[Math.cos(i*angle/16)*15,Math.sin(i*angle/16)*9]);
      for(let i=0;i<pts.length;i++){
        const a=pts[i],b=pts[(i+1)%pts.length],top=p=>[p[0],p[1],z+5.8],field=p=>[p[0]*.66,p[1]*.65,z+3.2];
        m.triangle(top(a),top(b),field(b),'#d1b897');m.triangle(top(a),field(b),field(a),'#ccb18f');
      }
      m.box(0,0,z+3.15,14,6,0.25,'#80a76c');break;
    }
    case 'studios':
      for(const x of [-9,1])gable(m,x,-2,z,8,14,6,'#c3bfaa','#968f7e');
      m.cylinder(9,4,z,.8,9,timber,5);m.ellipsoid(9,4,z+10,3,3,2.7,waterMetal);break;
    case 'airport':
      m.box(0,0,z,28,11,3,'#bbbdac');m.cylinder(7,-2,z+3,1.6,10,cream,7);
      m.cylinder(7,-2,z+13,3.8,2.3,waterMetal,7);m.box(-6,3,z+3,14,5,2,cream);break;
  }
}
