// Screen-upright miniatures for the 72-unit map hex. Ground faces remain
// inside the survey rim; the largest vertical feature belongs to the model.
function path(g,points) {
  g.beginPath();g.moveTo(points[0],points[1]);
  for(let i=2;i<points.length;i+=2)g.lineTo(points[i],points[i+1]);
}
function face(g,points,color,edge) {
  path(g,points);g.closePath();g.fillStyle=color;g.fill();
  if(edge){g.strokeStyle=edge;g.lineWidth=.85;g.stroke();}
}
function stroke(g,points,color,width=1.4) {
  path(g,points);g.strokeStyle=color;g.lineWidth=width;g.stroke();
}
function oval(g,x,y,rx,ry,color,angle=0) {
  g.beginPath();g.ellipse(x,y,rx,ry,angle,0,2*Math.PI);g.fillStyle=color;g.fill();
}
function arc(g,x,y,rx,ry,start,end,color,width,angle=0) {
  g.beginPath();g.ellipse(x,y,rx,ry,angle,start,end);g.lineWidth=width;g.strokeStyle=color;g.stroke();
}
function block(g,x,y,w,d,h,top,front,side) {
  face(g,[x-w*.2,y+d,x+w,y,x+w+h*.37,y+h*.18,x+h*.34,y+d+h*.17],'rgba(50,51,40,.18)');
  face(g,[x-w,y-h,x,y+d-h,x,y+d,x-w,y],front);
  face(g,[x,y+d-h,x+w,y-h,x+w,y,x,y+d],side);
  face(g,[x-w,y-h,x,y-d-h,x+w,y-h,x,y+d-h],top);
}
function roof(g,x,y,w,d,h,light,dark) {
  const rearX=x-w*.5,rearY=y-d*.5-h,nearX=x+w*.5,nearY=y+d*.5-h;
  face(g,[x,y-d,x+w,y,nearX,nearY,rearX,rearY],dark);
  face(g,[x-w,y,x,y-d,rearX,rearY],dark);
  face(g,[x-w,y,rearX,rearY,nearX,nearY,x,y+d],light);
  face(g,[x,y+d,nearX,nearY,x+w,y],dark);
  stroke(g,[rearX,rearY,nearX,nearY],'rgba(255,236,191,.44)',.85);
  stroke(g,[x-w,y,x,y+d,x+w,y],'rgba(74,59,48,.42)',.75);
}
function pine(g,x,y,height) {
  const w=height*.27;
  face(g,[x-w*.5,y,x+w*.3,y-1,x+w*1.8,y+2,x+w*1.1,y+3.3],'rgba(44,58,45,.21)');
  face(g,[x-1.8,y,x-1.3,y-height*.69,x+1.2,y-height*.68,x+1.5,y+.7],'#8c563b');
  face(g,[x,y-height,x+w*.61,y-height*.52,x+w*.25,y-height*.54,x+w,y-height*.21,
    x,y-height*.18,x-w,y-height*.29,x-w*.4,y-height*.55,x-w*.69,y-height*.54],'#33584a');
  face(g,[x,y-height,x-w*.69,y-height*.54,x-w*.35,y-height*.57,x-w,y-height*.29,x-.7,y-height*.38],'#668062');
  stroke(g,[x-w*.67,y-height*.38,x-w*.14,y-height*.46],'#78906b',.72);
}
function torreyPine(g,x,y,s=1) {
  g.save();g.translate(x,y);g.scale(s,s);
  face(g,[-2,1,2,1,4,-6,8,-13,6,-14,1,-7,-1,-5],'#79563d');
  stroke(g,[1,-7,-5,-13,-12,-14],'#725139',2.5);
  stroke(g,[4,-8,11,-10,15,-11],'#73563b',1.9);
  for(const [a,b,w] of [[-12,-15,7],[-5,-17,8],[5,-16,7],[12,-12,6]]){
    oval(g,a,b,w,3.1,'#3e6553');oval(g,a-1,b-.9,w*.85,1.8,'#72895f');
    oval(g,a+w*.34,b-1.6,w*.42,1.75,'#82916c');
  }
  g.restore();
}
function reeds(g,x,y,h=5) {
  stroke(g,[x-2,y,x-4,y-h+1],'#687445',1.15);stroke(g,[x,y,x+1,y-h-2],'#73824e',1.25);
  stroke(g,[x+1,y,x+4,y-h],'#9d995b',1.2);
}
function pool(g,x,y,rx,ry) {
  oval(g,x,y,rx,ry,'#6b756e',-.16);oval(g,x+.7,y+.35,rx*.78,ry*.65,'#4c9fa5',-.16);
  arc(g,x+.8,y,rx*.67,ry*.48,.1,2.5,'#a4d7c0',.95,-.16);
}
function boulder(g,x,y,w,h,light='#c6ab87',shade='#8b7968') {
  face(g,[x-w,y,x-w*.65,y-h*.7,x+w*.14,y-h,x+w,y-h*.24,x+w*.44,y+1],light);
  face(g,[x+w*.14,y-h,x+w,y-h*.24,x+w*.45,y+1,x-w*.13,y+.9,x+w*.33,y-h*.41],shade);
}
function deck(g,points,rail=true) {
  stroke(g,points,'#634e39',5.8);stroke(g,points,'#c69b68',4.3);
  for(let i=0;i+3<points.length;i+=2){
    const x=points[i],y=points[i+1],dx=points[i+2]-x,dy=points[i+3]-y,len=Math.hypot(dx,dy);
    const ux=dx/len,uy=dy/len;
    for(let d=2.5;d<len;d+=4){
      const a=x+ux*d,b=y+uy*d;
      stroke(g,[a-uy*1.8,b+ux*1.8,a+uy*1.8,b-ux*1.8],'#91754f',.65);
    }
    if(rail){
      for(const u of [0,.5,1])stroke(g,[x+dx*u,y+dy*u-1.5,x+dx*u,y+dy*u-5.1],'#6d5d45',1.1);
      stroke(g,[x,y-5.1,x+dx,y+dy-5.1],'#d9bd8d',1.15);
    }
  }
}

const improvements={
  farm(g){
    face(g,[-29,0,-5,-13,24,-4,29,4,1,16], '#735538','#65513b');
    face(g,[-27,-.5,-5,-11,7,-7,-16,5.2],'#cfad56');
    face(g,[-14,6.2,9,-5.8,26,1.4,2,14.5],'#a6a75b');
    for(let i=0;i<5;i++){
      stroke(g,[-25+i*2.1,.1+i*.95,-4+i*2.1,-10+i*.95],'#f0cf73',1.45);
      stroke(g,[-12+i*2.75,6.1+i*1.3,10+i*2.75,-4.8+i*1.3],'#d6c776',1.55);
    }
    block(g,10,-3,7,3.7,6,'#a96249','#bd7955','#884f42');
    roof(g,10,-9,8,3.8,4.6,'#bb7054','#79493e');
    face(g,[5,-4,8,-2.9,8,-7.2,5,-8.2],'#523e32');
    stroke(g,[-22,5,-4,13.4],'#e2cf92',1.05);
  },
  orchard(g){
    face(g,[-29,-1,-4,-12,26,0,5,15], '#a99363','#776547');
    const rows=[[-10,-2],[1,-6],[13,-2],[-18,3],[-5,3],[8,4],[.5,9]];
    for(const [x,y] of rows.sort((a,b)=>a[1]-b[1])){
      oval(g,x+2,y+1.7,4.6,1.95,'#81754c');stroke(g,[x,y+2,x,y-4],'#795638',2);
      oval(g,x,y-4.3,5.25,4.8,'#526e47');oval(g,x-1.8,y-6.2,3.7,2.65,'#7f914e');
      oval(g,x+1.8,y-4.1,1.25,1.25,'#eaa14f');oval(g,x-2.65,y-5.5,.82,.88,'#f4c567');
    }
    block(g,15,6,3.9,2,2.2,'#e6ac5c','#a87544','#885a36');
  },
  mine(g){
    boulder(g,-4,8,19,27,'#8e9285','#666e68');boulder(g,9,5,12,19,'#b1a18a','#7b796d');
    face(g,[-14,9,-14,-1,-10,-6,-4,-5,0,-.7,0,7],'#303a37');
    stroke(g,[-14,8.5,-14,-1,-10,-6,-4,-5,0,-.7,0,7],'#bc9362',2.9);
    for(let i=0;i<4;i++)stroke(g,[-12-i*2.6,6+i*2.25,-5-i*2.2,8+i*2.1],'#b38e67',1.65);
    stroke(g,[-12,5,-24,14.9],'#515756',1.3);stroke(g,[-6,6.8,-17,16],'#596161',1.3);
    stroke(g,[9,6,13,-18,20,5],'#8c6143',2.8);stroke(g,[11,-5,17,-12,10,-12,18,0],'#be9368',1.3);
    oval(g,13,-18,3,3,'#4d5351');arc(g,13,-18,2.1,2.1,0,Math.PI*2,'#c9ac80',.9);
    stroke(g,[14,-20,24,-8],'#635c4e',1);boulder(g,22,4,4.5,4.3);
  },
  quarry(g){
    face(g,[-29,0,-13,-12,7,-13,28,-3,23,8,3,15,-18,10],'#8c8373','#71695d');
    face(g,[-28,-1,-13,-12,7,-13,27,-3,17,1,7,-5,-10,-4,-17,1],'#d9cfb5');
    face(g,[-17,1,-10,-4,7,-5,17,1,16,5,5,.1,-9,1,-16,5],'#a89984');
    face(g,[-17,5,-9,1,5,.1,16,5,8,9,-1,5,-10,6,-6,9,-11,11],'#c6b99e');
    face(g,[-9,6,-1,5,8,9,4,11,-6,10],'#898473');
    stroke(g,[-21,5,-9,11,1,12.7,15,7],'#e1d1a9',2.3);
    block(g,20,3.9,4,2.1,4.6,'#e6d9bd','#c3b79a','#978b77');
    block(g,15,8.6,3.6,1.7,3.3,'#e2d4b9','#c6b694','#948a71');
  },
  lumberCamp(g){
    pine(g,11,-1,25);pine(g,19,1,17);
    block(g,-2,-1,10,4.6,5.3,'#ba8d63','#ae7e51','#77583f');
    roof(g,-2,-6,11,4.5,6.2,'#b46b49','#784d3c');
    face(g,[-10,-2,-6,0,-6,-4.3,-10,-5.7],'#4c4437');
    for(const [x,y] of [[-20,6],[-17,8.8],[-13.8,11],[-17.8,5.2],[-14.7,7.5]]){
      stroke(g,[x,y,x+16,y-6.4],'#795238',3.8);stroke(g,[x+1,y-.9,x+15.5,y-6.6],'#a07a4e',1.05);
      oval(g,x,y,2.1,1.6,'#dbb77c',.27);
    }
    block(g,16,7,3.2,1.6,2.1,'#d7ae70','#a17c4b','#85603c');
  },
  fishery(g){
    for(const [x,y,w,d] of [[-10,-1,13,6.6],[10,5.1,13,6.6]]){
      face(g,[x-w,y,x,y-d,x+w,y,x,y+d],'#558f91','#e0c38f');
      for(const u of [.25,.5,.75]){
        stroke(g,[x-w+w*u,y-d*u,x+w*u,y+d*(1-u)],'#94bbab',.9);
        stroke(g,[x-w+w*u,y+d*u,x+w*u,y-d*(1-u)],'#9ac4b6',.9);
      }
      for(const [a,b] of [[-w,0],[0,-d],[w,0],[0,d]]){
        stroke(g,[x+a,y+b+1,x+a,y+b-2.2],'#715d44',1.1);oval(g,x+a,y+b-1.65,1.65,1.2,'#edaa68');
      }
    }
    face(g,[-26,7,-18,6,-12,9,-13,11,-22,10],'#855742','#685544');
    stroke(g,[-24,7.9,-15,9.7],'#ead2a2',1.35);stroke(g,[-22,12,-13,13],'#b9d9cb',1);
  }
};

function saltChannel(g) {
  face(g,[-27,1,-11,-8,9,-8,27,0,16,11,-6,14,-24,8],'#92a36e');
  stroke(g,[-27,3,-12,2,-2,6,5,2,13,1,24,-2],'#538d91',4.7);
  stroke(g,[-12,2,-14,-3,-6,-6],'#5b9897',2.1);
  stroke(g,[4,3,11,7,20,6],'#609a96',2.6);
}
function cliffs(g) {
  face(g,[-26,0,-19,-11,-10,-20,-3,-14,3,-10,-2,-2,-12,3],'#c19b71');
  face(g,[-10,-20,-3,-14,3,-10,-2,-2,-9,2,-7,-8],'#936f59');
  face(g,[8,-4,13,-14,20,-15,26,-7,24,-1,16,4],'#d2b283');
  face(g,[20,-15,26,-7,24,-1,16,4,19,-4],'#987861');
}
function trailSign(g,x,y) {
  stroke(g,[x,y+4,x,y-3],'#77563e',1.8);
  face(g,[x-3,y-5,x+3.4,y-5.7,x+3.4,y-2.7,x-3,y-2],'#e1c48d','#725b40');
}
function geologyWall(g,x,y) {
  face(g,[x-9,y,x-9,y-8,x-2,y-20,x+6,y-15,x+9,y-4,x+3,y+2],'#b38263');
  face(g,[x-2,y-20,x+6,y-15,x+9,y-4,x+3,y+2,x+2,y-8],'#886c56');
  for(const d of [0,4.3,8.4])stroke(g,[x-8,y-6-d,x-1,y-10-d,x+4,y-7.5-d],'#dab389',1.25);
}
function redwoodGrove(g){
  pine(g,-8,-1,25);pine(g,5,-1.8,29);pine(g,15,3,22);
}
function deckHut(g,x,y) {
  block(g,x,y,8,3.8,5,'#aeac8a','#c6b891','#8a8974');
  roof(g,x,y-5,9,3.6,4,'#798b72','#526c63');
}
function telescopeDome(g,x,y,r){
  oval(g,x,y+.5,r+1.4,r*.37,'#8c9b90');
  face(g,[x-r,y-1,x-r,y-r*.78,x+r,y-r*.78,x+r,y-1,x+r*.60,y+1.5,x-r*.4,y+2],'#d6d4bd','#757e73');
  face(g,[x+r*.25,y+1.7,x+r*.25,y-r*.78,x+r,y-r*.78,x+r,y-1],'#a6b3a9');
  for(const dx of [-.68,-.22,.65])stroke(g,[x+dx*r,y-1.8,x+dx*r,y-r*.56],'#84918b',1.0);
  const base=y-r*.77;
  g.beginPath();g.ellipse(x,base,r,r*.96,0,Math.PI,Math.PI*2);g.closePath();g.fillStyle='#c0cdca';g.fill();
  arc(g,x,base,r,r*.96,Math.PI,2*Math.PI,'#566968',1);
  arc(g,x,base,r*.61,r*.96,Math.PI,1.5*Math.PI,'#e5e2c9',1);
  face(g,[x-.2*r,base-r*.92,x+.05*r,base-r*.95,x+.40*r,base-r*.55,x+.50*r,base,x+.20*r,base,x+.12*r,base-r*.48],'#495b5b');
  stroke(g,[x+.12*r,base-r*.9,x+.48*r,base-r*.52,x+.57*r,base],'#e7e5d0',1);
  stroke(g,[x-r,base,x+r,base],'#687c79',1.1);
}
const projects={
  liveOakGrove(g){
    oval(g,0,6,23,8,'#8c985f');
    for(const [x,y,s] of [[-8,1,1.1],[9,6,.8]]){
      stroke(g,[x,y+3,x-1,y-5*s,x-6*s,y-10*s],'#6f543d',3*s);
      stroke(g,[x-1,y-5*s,x+8*s,y-13*s],'#7b5d42',2.5*s);
      oval(g,x-6*s,y-12*s,8*s,5*s,'#587246');
      oval(g,x+4*s,y-15*s,10*s,6*s,'#6b8251');
      oval(g,x+9*s,y-10*s,6*s,4*s,'#506a43');
    }
  },
  poppyReserve(g){
    oval(g,0,4,23,10,'#8e9a62',-.14);
    for(const [x,y] of [[-12,-1],[2,-4],[12,0],[-4,6],[9,7]])oval(g,x,y,8,3,'#dc963c',-.2);
    for(const [x,y,h] of [[-14,0,5],[-5,-2,8],[4,-3,6],[14,0,7],[-12,7,5],[-2,7,7],[7,8,5]]){
      stroke(g,[x-1,y+1,x,y-h],'#687d4c',1.3);
      face(g,[x-3,y-h-2,x-1,y-h-1.5,x+.5,y-h-3,x+3.5,y-h-2,x+1.5,y-h+1,x,y-h+1.9,x-1.7,y-h+.8],'#ffac30');
      oval(g,x,y-h-.3,1.1,.7,'#ffda6c');
    }
  },
  ridgeLookout(g){
    boulder(g,0,8,20,22,'#b4a485','#887963');
    boulder(g,-11,9,10,13,'#ad9979','#95846c');
    deck(g,[-18,10,15,5,-2,-10],false);
    deck(g,[-7,-11,3,-13],true);
    pine(g,15,3,14);
  },
  paintedCaveGauge(g){
    pool(g,-4,7,18,6);deck(g,[-20,1,-7,3,12,6]);deckHut(g,10,1);
    stroke(g,[-6,5,-6,-10],'#e9e2be',2.4);
    for(const y of [-8,-4,0])stroke(g,[-6,y,-3,y],'#ad5941',1.6);
  },
  islandPineNursery(g){
    face(g,[-22,2,-3,-7,23,-1,6,12],'#ab9167');
    for(const [x,y] of [[-11,-1],[-4,-3],[3,-5],[-3,4],[4,2],[11,0]])torreyPine(g,x,y,.34);
    deckHut(g,13,5);stroke(g,[-22,2,6,12,22,4],'#826948',1.7);
  },
  orizabaSurvey(g){
    boulder(g,-13,8,11,10,'#b59d65','#877753');block(g,8,0,12,7,11,'#e1ca93','#b79468','#9d7956');
    roof(g,8,-9,13,8,6,'#7b8989','#53666c');stroke(g,[-14,0,-12,-14,-9,0],'#795d47',1.6);
    oval(g,-12,-14,2.3,2,'#c99d4f');
  },
  signalPeakBlind(g){
    boulder(g,-7,6,17,9,'#c8b477','#9f956b');block(g,0,2,14,9,10,'#9c9a72','#ba9d6d','#8f805c');
    roof(g,0,-5,16,9,5,'#828863','#637251');stroke(g,[-9,-3,5,-1],'#4f5646',2);
    marshBird(g,18,3,.72);
  },
  littleHarborLanding(g){
    pool(g,-9,7,13,5);block(g,3,0,14,7,7,'#c5b48a','#c3a074','#887958');
    deck(g,[-17,3,-4,0,17,9]);block(g,14,8,5,4,4,'#c7a36b','#9a774d','#7b6146');
  },
  pointLomaLighthouse(g){
    face(g,[-24,6,-14,-3,5,-7,25,-2,18,7,-5,13],'#bda779');
    boulder(g,-17,5,5.6,3.4,'#ab9676','#87765f');
    block(g,0,1,14,5.8,8.0,'#dcd2b7','#f0dfba','#b5b69e');
    roof(g,0,-7.2,15.4,6.2,6,'#965a45','#744c40');
    for(const [x,y] of [[-10,-2],[-5,.1],[6,.5],[10,-1.15]])stroke(g,[x,y-1.8,x,y+1.8],'#435859',1.8);
    face(g,[-3.4,-10.1,-3.1,-19.1,2.9,-19.1,3.7,-10.7,.3,-9.1],'#e5dbc0','#9e9985');
    oval(g,0,-19,5.1,1.45,'#435150');
    face(g,[-3.4,-19,-3.4,-23.2,0,-24.3,3.5,-23.2,3.5,-19,.1,-18.1],'#d9c892','#465554');
    for(const x of [-3,0,3])stroke(g,[x,-22.55,x,-19.1],'#4b5855',.86);
    face(g,[-5,-23.2,0,-26.8,5,-23.2,0,-22.4],'#455656');stroke(g,[0,-26.3,0,-28.5],'#4f5750',.85);
    stroke(g,[-22,5,-13,8,-5,6],'#e0cda0',1.7);
  },
  cableCarPowerhouse(g){
    face(g,[-27,4,4,-9,26,-1,-9,13],'#ad9678');
    block(g,0,-1,16,6.4,14,'#ab7656','#b97656','#865442');
    roof(g,0,-15.2,16.9,6.8,4.7,'#646e63','#4b5a53');
    face(g,[-12,-2,-12,-10,-8,-12,-4,-9,-4,1.3],'#66483a');
    for(const [x,y,rx] of [[-8,-5,3.15],[7,-4.7,4.45]]){
      oval(g,x,y,rx+.85,rx+1.9,'#573f34');oval(g,x,y,rx,rx+1,'#c29150');
      oval(g,x,y,rx-.95,rx+.02,'#695448');
      for(let i=0;i<6;i++){const a=i*Math.PI/3;stroke(g,[x,y,x+Math.cos(a)*rx*.85,y+Math.sin(a)*(rx+.6)],'#d3a362',.7);}
      oval(g,x,y,.8,1.05,'#e6c085');
    }
    for(const dy of [0,2.4])stroke(g,[-22,11.5+dy,23,-4.1+dy],'#545d59',1.1);
    block(g,5.5,6.6,8,2.6,3.6,'#dfc58b','#a9503f','#793a32');
    for(const dx of [-5.3,-1,2.7,6.3])stroke(g,[5.5+dx,4.8-Math.abs(dx)*.15,5.5+dx,.7-Math.abs(dx)*.15],'#d6bb80',1.1);
    block(g,5.5,.3,8.8,3.1,1.1,'#e2ca97','#ad8050','#8a674a');
  },
  mountWilsonObservatory(g){
    face(g,[-27,5,-14,-9,6,-10,24,-2,21,6,-1,12],'#929982');
    pine(g,-21,4,12);pine(g,20,1,13);pine(g,15,-5,12);
    telescopeDome(g,7,-1,7.0);
    block(g,-1,1,7,3.6,3,'#b5b69f','#a2a38e','#828d82');
    telescopeDome(g,-8,3,10.9);
    stroke(g,[1,5,9,2,18,4],'#d3c5a4',2);
  },
  spreckelsPavilion(g){
    face(g,[-26,4,-15,-8,13,-8,27,2,4,12,-12,10],'#c8b395');
    // The shallow curved wings are open colonnades with a distinct pipe case between them.
    for(const side of [-1,1]){
      for(const [dx,y] of [[10,-.2],[14,.6],[18,.4],[22,-.75],[25,-2.0]]){
        stroke(g,[side*dx,y,side*dx,y-7.1],'#ac957b',2.45);
        stroke(g,[side*dx-.5,y,side*dx-.5,y-7.1],'#f0dfba',1.45);
      }
      stroke(g,[side*9,-8,side*15,-6.9,side*20,-7.3,side*26,-9.4],'#ad9477',3);
      stroke(g,[side*9,-9,side*15,-7.9,side*20,-8.3,side*26,-10.4],'#eddbb6',2.4);
    }
    face(g,[-10,1,-10,-12,-8.5,-12,-7.5,-18,-4,-20,0,-22,5,-19,8,-17,8.8,-12,10.3,-12,10.3,1.5,.5,4.1],'#e1cc9f','#a58e70');
    face(g,[-6.6,.1,-6.6,-11.7,-4,-15.8,0,-17.8,4,-15.8,6.5,-11.7,6.5,.1],'#715649');
    for(let i=-3;i<=3;i++){const x=i*1.67,h=8.5+Math.abs(i)*1.38;stroke(g,[x,-.6,x,-h],'#e5c37e',1.3);stroke(g,[x-.3,-h+2.8,x+.25,-h+2.1],'#7c735c',.53);}
    face(g,[-11,2,0,3.7,12,1.2,12,3.3,0,5.8,-11,4],'#c8b289');
    for(const y of [6.2,8.7])stroke(g,[-15,y,-6,y+1.9,7,y+1.4,15,y-.4],'#a48768',1.4);
  },
  laBreaFieldLab(g){
    face(g,[-28,1,-10,-8,9,0,-4,13,-23,8],'#907557','#6b614c');
    face(g,[-24,2,-10,-4,3,1,-6,9,-20,6],'#655c48');
    stroke(g,[-20,5,-7,-1],'#d6c299',1.7);
    for(let i=0;i<4;i++)arc(g,-16+i*2.4,2.8-i*.95,2.7,3.8,.2,3.7,'#ebd8ab',1.45,-.5);
    for(const [a,b] of [[2,-1],[13,4],[22,-1]])stroke(g,[a,b+4,a,b-10],'#796044',1.5);
    face(g,[-1,-8,10,-17,24,-12,13,-3],'#e8d0a0','#99825e');
    face(g,[10,-17,21,-16,26,-9,24,-12],'#b8a27d');block(g,17,7,3.8,1.8,3,'#d7b583','#ad8a60','#846c4f');
  },
  topangaTrail(g){
    cliffs(g);
    stroke(g,[-24,6,-15,2,-6,3,0,1,-9,-2,-2,-5,7,-6,12,-9],'#75634d',4);
    stroke(g,[-24,6,-15,2,-6,3,0,1,-9,-2,-2,-5,7,-6,12,-9],'#ead4a4',2.5);
    deck(g,[4,9,14,4.8],false);trailSign(g,-17,6);reeds(g,15,2,3);
  },
  ballonaBoardwalk(g){
    saltChannel(g);for(const [x,y] of [[-16,1],[-10,-3],[15,-3],[19,5]])reeds(g,x,y,5.5);
    deck(g,[-23,5,-9,-1,4,3.5,23,-6]);oval(g,9,7,3.2,.85,'#c2c490');
  },
  tamLookout(g){
    boulder(g,-12,5,12,7,'#a9a88a','#7e816a');boulder(g,14,6,10,6);
    const legs=[[-9,6,-6,-13],[2,9,2,-11],[10,5,8,-14]];
    for(const leg of legs)stroke(g,leg,'#76583f',2.5);
    stroke(g,[-8,4,1,-8,-6,-11,2,6,8,-11,3,-9,9,4],'#ac895e',1.25);
    block(g,1,-10,9,4.5,7,'#d9be8d','#c5a26e','#927755');stroke(g,[-6,-15,1,-12.1,7.8,-15.3],'#536a67',2.5);
    roof(g,1,-17,11,4.7,4.8,'#b46748','#88533c');stroke(g,[4,-20,4,-27],'#78664a',1.05);
    trailSign(g,-19,8);
  },
  marshHide(g){
    saltChannel(g);for(const [x,y] of [[-20,3],[-16,-4],[15,-2],[21,2],[13,9]])reeds(g,x,y,6);
    for(const x of [-9,2,10])stroke(g,[x,5,x,-4],'#725e42',2);
    block(g,0,-1,12,4.8,6.6,'#a7a376','#b4a575','#858a60');roof(g,0,-8,14,4.8,3.9,'#a3aa75','#727f56');
    stroke(g,[-10,-5.8,0,-2.3,10,-5.7],'#374942',2.7);
    deck(g,[-5,7.3,-14,11.4],false);
  },
  muirGroveWalk(g){
    redwoodGrove(g);
    for(const [a,b] of [[-19,6],[-7,2],[8,6],[18,2]])stroke(g,[a,b+6,a,b-3],'#806242',1.7);
    deck(g,[-22,4,-7,-3,7,1,20,-5]);
  },
  torreyOverlook(g){
    torreyPine(g,-12,1,.7);
    face(g,[-17,5,0,-2,19,-4,26,0,20,6,2,13],'#ad8d65','#745f48');
    face(g,[-15,3,0,-4,18,-6,26,-2,19,3,2,10],'#d4b486');
    stroke(g,[-15,.2,0,-7,18,-9,26,-5,19,0,5,6],'#76614b',1.55);
    for(const [a,b] of [[-15,3],[0,-4],[18,-6],[26,-2],[19,3],[5,9]])stroke(g,[a,b,a,b-3.6],'#765c46',1.05);
    stroke(g,[9,0,9,-7,13,-9.4],'#557072',1.85);
  },
  cabrilloStation(g){
    pool(g,-16,3,10,4.7);pool(g,-3,9,7,3.2);boulder(g,-21,-1,5,3.5);
    for(const x of [2,10,17])stroke(g,[x,5,x,-3],'#7e6950',1.95);
    deckHut(g,10,-1);stroke(g,[16,-4,16,-17,21,-17],'#566e71',1.8);
    stroke(g,[20,-17,20,-12.5],'#c3c9b5',.95);oval(g,20,-12,1.3,1.3,'#bb8057');
    deck(g,[-7,4.5,3,-.1],false);
  },
  missionGorgeTrail(g){
    geologyWall(g,10,-1);boulder(g,-14,4,11,8,'#b59b7c','#8d7765');
    stroke(g,[-24,6,-17,9,-7,6,-2,1,4,0,0,-3,-3,-4],'#79624d',4);
    stroke(g,[-24,6,-17,9,-7,6,-2,1,4,0,0,-3,-3,-4],'#e2c69a',2.3);
    trailSign(g,-10,4);boulder(g,20,7,6,5);reeds(g,-17,0,3);
  },
  californiaAqueduct(g){
    face(g,[-29,6,17,-12,29,-7,-17,13],'#a39173','#776f61');
    face(g,[-28,3,18,-15,29,-10,-17,10],'#e3d4b0');
    face(g,[-24,3,18,-13,24,-10,-18,7.2],'#57969c');stroke(g,[-20,3,17,-11],'#aed3c1',1.55);
    for(const [x,y] of [[-4,.8],[7,-3.4],[18,-7.8]]){
      block(g,x-2.7,y-2.4,2.3,1,7,'#dccca6','#c59e75','#9d8468');
      block(g,x+3.6,y+.35,2.3,1,7.8,'#e6cba0','#cda77b','#9b8165');
      stroke(g,[x-4.4,y-10.3,x+4.8,y-7.1],'#b86f4e',2.7);
    }
  },
  hollywoodBowl(g){
    oval(g,2,4,24,9.4,'#9c8467');
    for(const [x,y,w,h,c] of [[0,0,17,19,'#ebe0bc'],[0,.3,14.2,15.6,'#c7bda3'],[0,.5,11.3,12.4,'#e4d8b6'],[0,1,8.5,9.7,'#807f70']]){
      g.beginPath();g.ellipse(x,y,w,h,0,Math.PI,Math.PI*2);g.closePath();g.fillStyle=c;g.fill();
    }
    for(let i=0;i<3;i++)arc(g,1,1+i*1.4,12.5+i*4,5+i*1.5,.08,Math.PI-.15,['#debc84','#ac7754','#e2bd88'][i],2.1);
  }
};

function marshBird(g,x,y,s) {
  oval(g,x,y,2.6*s,1.25*s,'#ede8c9',-.22);
  stroke(g,[x+s,y,x+2*s,y-2.7*s,x+1.6*s,y-4*s,x+3*s,y-4.7*s],'#f2eaca',1.1*s);
  stroke(g,[x+3*s,y-4.7*s,x+5.1*s,y-4.6*s],'#b99057',.8*s);
  stroke(g,[x,y+s,x-.8*s,y+3.3*s],'#69705b',.75*s);
}
const naturalSites={
  paintedCave(g){
    pool(g,0,8,21,7);
    face(g,[-22,5,-17,-10,-9,-18,8,-20,19,-9,23,5,12,7,8,-3,3,-9,-3,-8,-9,-2,-12,7],'#9c8274','#635e57');
    face(g,[-12,7,-9,-2,-3,-8,3,-9,8,-3,12,7,6,8,4,-1,-2,-3,-6,1,-7,8],'#5c5356');
    stroke(g,[-17,0,-13,-8,-9,-10],'#d2a461',2);arc(g,0,8,10,3,.1,2.8,'#a1d4c7',1.6);
  },
  torreyPinesGrove(g){
    boulder(g,-2,7,23,6,'#b7ae79','#918966');
    torreyPine(g,-12,-1,.8);torreyPine(g,2,1,1.15);torreyPine(g,15,5,.78);
  },
  mountOrizaba(g){
    boulder(g,-10,5,16,15,'#a6a16d','#8f8459');boulder(g,5,4,17,23,'#b4a676','#8c895e');
    for(const [x,y] of [[-18,4],[-11,2],[10,7],[15,3]])oval(g,x,y,3.6,2,'#76845d');
  },
  islandSignalPeak(g){
    boulder(g,-3,6,21,13,'#cdb875','#9d8e69');boulder(g,12,8,12,6,'#ad9b72','#877e68');
    for(const [x,y] of [[-14,1],[-7,-2],[0,-3],[7,1]])oval(g,x,y,2.2,1.5,'#f0c451');
    marshBird(g,12,-10,.85);
  },
  littleHarbor(g){
    pool(g,-10,5,14,6);pool(g,12,6,11,5);boulder(g,0,2,8,13,'#b6a375','#8e855d');
    boulder(g,-17,0,8,7,'#bdaf84','#8e8a67');arc(g,9,8,9,3,.3,2.5,'#e0e6ce',1.6);
  },
  laBrea(g){
    face(g,[-26,4,-18,-4,-6,-7,9,-4,20,-5,26,1,16,7,3,6,-8,12,-22,10],'#968c62');
    oval(g,-8,4,14.6,5.6,'#343c39',-.12);oval(g,12,.4,9.2,4.4,'#444741',-.2);
    arc(g,-7,3.9,10.6,3.4,.2,2.4,'#8a8874',1.1);arc(g,13,-.5,5.2,2,.5,2.45,'#a69b7b',1.1);
    stroke(g,[-11,3,-13,-1,-12,-3.4],'#bca47a',2.2);
    arc(g,-7.8,-2.2,4.7,5.6,.25,2.9,'#d7c09a',2.55,-.45);
    for(const [x,y] of [[-18,-3],[5,-3],[20,4]])reeds(g,x,y,3.7);
    oval(g,1,5,.9,.6,'#b5ab8c');oval(g,6,0,1.1,.8,'#b7a98c');
  },
  topanga(g){
    cliffs(g);
    stroke(g,[-24,9,-13,5,-3,6,3,3,7,-2,10,-3],'#738f88',3.75);
    stroke(g,[-19,8,-12,5.8,-3,6.5,3,3.7,6,-.1],'#a5ba9f',1.3);
    boulder(g,-15,5,5,5,'#bd9b73','#92765d');reeds(g,12,5,3.7);
  },
  mountTam(g){
    face(g,[-29,6,-21,-1,-15,-11,-8,-10,-1,-21,4,-24,10,-16,15,-12,22,-7,28,3,16,7,0,12,-19,10],'#76856d');
    face(g,[-27,6,-15,-11,-8,-10,-1,-21,4,-24,1,-14,-4,-8,-6,0,-14,3,-19,7],'#a2ac85');
    face(g,[4,-24,10,-16,15,-12,22,-7,28,3,16,7,11,-1,4,-5,3,-12],'#586f63');
    face(g,[-18,8,-10,1,-5,0,1,-5,6,-5,14,1,22,5,0,12],'#819575');
    stroke(g,[-10,7,-3,2,0,-2,4,-3],'#b7b696',1.2);
  },
  southBayMarsh(g){
    saltChannel(g);
    for(const [x,y,h] of [[-20,0,5],[-17,-2,7],[-10,6,4],[-5,-4,3.5],[13,-3,5],[16,8,3.6],[4,10,4]])reeds(g,x,y,h);
    stroke(g,[-21,7,-15,7.5,-9,9.7,-5,12],'#c7bd8e',1.1);
  },
  ballonaWetlands(g){
    oval(g,0,4,25,8,'#82abaa',-.08);oval(g,-9,7,13,3.2,'#adb68a',.1);
    for(const [x,y,h] of [[-18,2,7],[-14,2,10],[-11,.7,7],[16,3.6,8],[20,3,5.5]])reeds(g,x,y,h);
    marshBird(g,1,3,1.55);marshBird(g,9,.4,.9);
    stroke(g,[-3,8,4,7.8,8,6.5],'#c2d8bf',1.2);
  },
  torreyPines(g){
    face(g,[-25,5,-15,-3,4,-6,22,0,26,3,19,7,-5,13,-23,10],'#bea47b');
    face(g,[-23,7,-5,10,19,3,26,2,18,8,-5,14,-22,11],'#a68464');
    torreyPine(g,-4,1,1.19);torreyPine(g,15,4,.55);
    stroke(g,[-16,8,-7,9.5,4,7.7],'#e4c99e',1.35);
  },
  cabrilloTidePools(g){
    face(g,[-28,3,-19,-7,-3,-8,4,-5,13,-8,27,-1,20,9,5,12,-10,9,-21,10],'#9b9484');
    pool(g,-13,2.6,10.7,5.3);pool(g,6,-1,8,4.2);pool(g,10,6,5.4,3.1);
    boulder(g,-18,-3,5.3,3.8,'#c3b69c','#958c7c');boulder(g,17,-3,6.6,3.7,'#b6a994','#867d70');
    stroke(g,[-25,6,-20,9,-15,9],'#d9d9bd',1.45);
    for(const [x,y] of [[-3,6.4],[1,3.8]]){
      stroke(g,[x-1.7,y-1,x+1.4,y+1,x,y-1.8,x-.5,y+1.6,x+1.7,y-.6],'#c77955',1);
    }
  },
  muirWoods(g){
    face(g,[-28,4,-14,-7,1,-9,25,0,24,8,3,13,-17,10],'#73886a');
    pine(g,-17,1,19);redwoodGrove(g);pine(g,-6,6,21);pine(g,20,6,16);
    stroke(g,[-17,9,-8,7,1,7,6,4],'#a5b49a',1.5);
  },
  missionGorge(g){
    geologyWall(g,-12,2);geologyWall(g,13,-1);
    stroke(g,[-15,10,-6,7.5,-4,4,2,2,3,-1,7,-3],'#6b9c9b',4);
    stroke(g,[-13,10,-5,7.8,-3,4.5,3,2],'#a7c6af',1.15);
    boulder(g,16,7,6,4.8);reeds(g,-16,8,3);
  }
};

const stations={
  post(g){
    // The canvas market canopy and open-sided counter face the trail.
    block(g,-3,0,10.2,4.5,6.2,'#be936d','#b38b65','#856e54');
    roof(g,-3,-6.5,11,4.4,5,'#a65f48','#795242');
    face(g,[-20,0,-8,-4,4,1,-7,7],'#c18b60','#755b49');
    for(let i=0;i<4;i++){
      const x=-18+i*2.8,y=.15-i*.9;
      face(g,[x,y,x+2.2,y-.7,x+12.1,y+4.5,x+9.9,y+5.3],i%2?'#b76d4d':'#e3c99c');
    }
    stroke(g,[-18,0,-18,6,-8,10.1,-8,5.7],'#816348',1.65);
    block(g,11,4,4.6,2.1,4,'#cead79','#ac885b','#866b50');block(g,17,5,3.6,1.7,3,'#d3b786','#b6946c','#8c7857');
    stroke(g,[14,-1,14,-17],'#7f684d',1.35);face(g,[14,-16.8,22,-15.5,14,-13.2],'#be855b');
  },
  archive(g){
    block(g,-2,3,12,5.6,10,'#c1b599','#d1c19b','#9b9076');
    roof(g,-2,-7,13.3,5.1,3.6,'#7e9692','#607675');
    for(let i=0;i<3;i++)stroke(g,[-11+i*3,-4.25+i*1.32,-11+i*3,-1.2+i*1.32],'#63777a',1.65);
    block(g,11,5,6,2.6,3.8,'#d5c9a1','#b4a37e','#918268');
    // A survey table with a pale map, and a transit on a field tripod.
    face(g,[5,1,10,-1.1,15,1,10,3.4],'#ebdbad');
    stroke(g,[17,6,20,-4,24,5.4],'#80664c',1.45);stroke(g,[20,-4,21,7.3],'#987956',1);
    stroke(g,[17,-5.1,22,-6.9],'#516a6a',2.1);oval(g,22.5,-7,1.4,1.2,'#c5b892');
  },
  lodge(g){
    pine(g,-13,.4,21);
    block(g,3,4,11.5,5.1,7.3,'#ba8f65','#ae8157','#8b6a4d');
    for(const d of [0,2,4])stroke(g,[-6.5,-1.4+d,3,2.6+d,12,-1.4+d],'#876547',.8);
    roof(g,3,-3.7,13.5,5.3,8.7,'#926f54','#6f5d4c');
    block(g,9,-6.4,2.2,1.1,7.2,'#afa590','#998e79','#776f60');
    face(g,[-3,5,.2,6.2,.2,1.6,-3,.2],'#524c3b');
    deck(g,[1.5,8,11,4.4],false);trailSign(g,18,6);
  }
};

function drawModel(g,models,item,x,y) {
  if(!Object.hasOwn(models,item))return false;
  g.save();g.translate(x,y);g.lineCap='round';g.lineJoin='round';
  models[item](g);g.restore();return true;
}
export function drawTileImprovement(g,item,x,y){return drawModel(g,improvements,item,x,y);}
export function drawNaturalSite(g,item,x,y){return drawModel(g,naturalSites,item,x,y);}
export function drawLandmarkProject(g,item,x,y){return drawModel(g,projects,item,x,y);}
export function drawSurveyStation(g,item,x,y){return drawModel(g,stations,item,x,y);}
