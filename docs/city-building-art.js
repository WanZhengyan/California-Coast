// California civic architecture, drawn in local atlas coordinates. U and V follow
// the two street directions; height is vertical even when the board is tilted.
const ink='#424b43', deep='#374b47', cream='#f2dfb5';
const lime=['#e6d3a8','#b19771','#d0bd93'],brick=['#bd7758','#875746','#a36148'];
const timber=['#ba9464','#896849','#d3b485'],iron=['#788a86','#485d5d','#a1ada1'];
const plaster=['#ebe1c3','#b6ac91','#d8d1b4'];
function poly(g,points,fill,edge=ink,width=.56){
  g.beginPath();g.moveTo(...points[0]);for(let i=1;i<points.length;i++)g.lineTo(...points[i]);g.closePath();
  g.fillStyle=fill;g.fill();if(edge){g.strokeStyle=edge;g.lineWidth=width;g.stroke();}
}
function line(g,points,color,width=1){
  g.beginPath();g.moveTo(...points[0]);for(let i=1;i<points.length;i++)g.lineTo(...points[i]);
  g.strokeStyle=color;g.lineWidth=width;g.stroke();
}
function oval(g,x,y,w,h,fill,stroke,width=.65){
  g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);g.fillStyle=fill;g.fill();
  if(stroke){g.lineWidth=width;g.strokeStyle=stroke;g.stroke();}
}
const pt=(x,y,u,v,z=0)=>[x+u-v,y+.42*(u+v)-z];
function deck(g,x,y,w,d,fill,edge){
  poly(g,[pt(x,y,-w/2,-d/2),pt(x,y,w/2,-d/2),pt(x,y,w/2,d/2),pt(x,y,-w/2,d/2)],fill,edge);
}
function block(g,x,y,w,d,h,colors){
  const a=pt(x,y,-w/2,d/2),b=pt(x,y,w/2,d/2),c=pt(x,y,w/2,-d/2);
  const lift=([xx,yy])=>[xx,yy-h];
  poly(g,[a,b,lift(b),lift(a)],colors[0]);poly(g,[b,c,lift(c),lift(b)],colors[1]);
  deck(g,x,y-h,w,d,colors[2],ink);
}
function gable(g,x,y,w,d,h,rise,walls,roof,shadowRoof){
  block(g,x,y,w,d,h,walls);
  const a=w/2+.8,b=d/2+.8;
  const one=pt(x,y,-a,0,h+rise),two=pt(x,y,a,0,h+rise);
  poly(g,[pt(x,y,a,-b,h),pt(x,y,a,b,h),two],walls[0]);
  poly(g,[pt(x,y,-a,-b,h),pt(x,y,a,-b,h),two,one],shadowRoof);
  poly(g,[one,two,pt(x,y,a,b,h),pt(x,y,-a,b,h)],roof);
  line(g,[one,two],'#e0bd87',.65);
}
function facade(g,x,y,w,d,side,t,span,z,h,fill,arch=false){
  const length=side==='front'?w:d, mid=(t-.5)*length;
  const p=(s,height)=>side==='front' ? pt(x,y,mid+s,d/2,height) : pt(x,y,w/2,mid+s,height);
  const ring=[p(-span/2,z),p(span/2,z)];
  if(arch){
    const crown=Math.min(span*.54,h*.53);
    for(let i=0;i<=6;i++){const angle=i*Math.PI/6;ring.push(p(Math.cos(angle)*span/2,z+h-crown+Math.sin(angle)*crown));}
  }else ring.push(p(span/2,z+h),p(-span/2,z+h));
  poly(g,ring,fill,null);
}
function foundation(g,x,y,w,d,stone='#b9a988'){
  deck(g,x+.8,y+1.4,w+2,d+2,'#4a51455c',null);block(g,x,y,w,d,1.5,[stone,'#837e6a','#d0bf9a']);
}
function tree(g,x,y,size=1,green='#5f7956'){
  line(g,[[x,y],[x,y-5*size]],'#765c43',1.2*size);
  poly(g,[[x-2.1*size,y-3*size],[x-1.9*size,y-6.5*size],[x,y-11*size],[x+1.8*size,y-7*size],[x+2.1*size,y-4*size],[x,y-2.5*size]],green,ink,.45);
  line(g,[[x-.6*size,y-4*size],[x-.5*size,y-7.3*size]],'#9aa679',.65*size);
}
function cylinder(g,x,y,r,h,front,side,cap){
  const e=r*.38;
  g.beginPath();g.moveTo(x-r,y-h);g.lineTo(x-r,y);g.bezierCurveTo(x-r,y+e*1.35,x+r,y+e*1.35,x+r,y);
  g.lineTo(x+r,y-h);g.closePath();g.fillStyle=front;g.fill();g.strokeStyle=ink;g.lineWidth=.58;g.stroke();
  g.beginPath();g.moveTo(x+r*.25,y-h);g.lineTo(x+r*.25,y+e*.92);g.quadraticCurveTo(x+r,y+e*.72,x+r,y);g.lineTo(x+r,y-h);g.closePath();g.fillStyle=side;g.fill();
  oval(g,x,y-h,r,e,cap,ink,.52);
}
function pyramid(g,x,y,w,d,z,rise,first,second){
  const top=[x,y-z-rise],left=pt(x,y,-w/2,d/2,z),front=pt(x,y,w/2,d/2,z),right=pt(x,y,w/2,-d/2,z),back=pt(x,y,-w/2,-d/2,z);
  poly(g,[left,back,top],second);poly(g,[back,right,top],first);poly(g,[right,front,top],second);poly(g,[front,left,top],first);
}
function pennant(g,x,y,color,height=12){
  line(g,[[x,y],[x,y-height]],'#4e5446',1.0);
  poly(g,[[x+.2,y-height],[x+6,y-height+.6],[x+4.5,y-height+2.2],[x+5.6,y-height+3.4],[x+.2,y-height+3]],color,'#655643',.4);
}
function carton(g,x,y,w=2.5,fill='#d29852'){
  block(g,x,y,w,w*.85,2.3,[fill,'#9c7149','#e7b56b']);
  line(g,[[x-w*.55,y-.8],[x+w*.1,y-1.9]],'#805f44',.5);
}
function granary(g){
  foundation(g,0,1,17,17);
  // Corrugated metal silos, conical caps and the grain elevator's overhead leg.
  for(const [x,y,r,h] of [[-3,-3,4.4,12],[-10,-.4,4.6,12],[.4,2.5,4.4,13.5]]){
    cylinder(g,x,y,r,h,'#cfbea0','#998f77','#d9c9a7');
    poly(g,[[x-r-.55,y-h],[x-.45,y-h-3.5],[x+r+.55,y-h],[x+1,y-h+1.2]],'#c2c6b2');
    for(const dx of [-.63,-.10,.56])line(g,[[x+dx*r,y-h+1.1],[x+dx*r,y+.15]],dx<0?'#e3d5af':'#9e9a80',.65);
  }
  block(g,4,-3,3.1,3.0,16.5,timber);gable(g,4,-19,3.4,3.2,1,1.8,timber,'#7b7a67','#626e62');
  line(g,[[4,-18],[-9,-14]],ink,1.6);line(g,[[4,-18.2],[-9,-14.2]],'#c8b894',.75);
  gable(g,9,2.2,5.5,6,4.5,3,brick,'#9f634b','#815747');facade(g,9,2.2,5.5,6,'front',.60,2.5,0,3.2,deep);
  carton(g,2,6,2.4,'#dfb76a');
}
function grainMill(g){
  foundation(g,-.7,1,16,17);
  poly(g,[[-3,6],[5,9],[18,3],[12,1]],'#86a9a0','#707f6e',.45);
  gable(g,-3,-.6,13,10,10,5.2,['#c4a986','#967e62','#c8aa82'],'#756554','#5f5e51');
  facade(g,-3,-.6,13,10,'front',.3,3.2,0,5.8,deep);facade(g,-3,-.6,13,10,'front',.73,2.7,5.2,2.9,'#4b5a52');
  line(g,[[-12,-6],[-2,-2]],'#987858',1.0);
  const x=7.1,y=-2.6,rx=5.9,ry=7.6;
  oval(g,x+1.0,y-.6,rx,ry,'#654c3c',ink,1.1);oval(g,x,y,rx,ry,'#ae7848',ink,.7);oval(g,x,y,rx-1.45,ry-1.55,'#4c5146','#dfbb79',.75);
  for(let i=0;i<10;i++){const a=i*Math.PI/5;line(g,[[x,y],[x+(rx-.7)*Math.cos(a),y+(ry-.6)*Math.sin(a)]],'#cda56b',1.0);}
  oval(g,x,y,1.3,1.8,'#dfbb76',ink,.55);
  line(g,[[12,2],[17,0]],'#b4d2b7',.9);
}
function shop(g){
  foundation(g,0,1,18,16);
  block(g,.5,-1,15,10,9,['#d1ad73','#a68762','#b7a67e']);
  const x=.5,y=-1,w=15,d=10;
  facade(g,x,y,w,d,'front',.48,11.9,.8,5.1,'#355b56');
  for(const t of [.22,.69])facade(g,x,y,w,d,'front',t,2.2,1.8,2.8,'#8fb1a3');
  // False front and the enamel proprietor's sign above the striped verandah.
  const top=z=>[pt(x,y,-w/2,d/2,z),pt(x,y,w/2,d/2,z)];
  poly(g,[...top(9),pt(x,y,w/2,d/2,12.4),pt(x,y,2,d/2,12.4),pt(x,y,0,d/2,13.4),pt(x,y,-w/2,d/2,12)],'#ddba77');
  facade(g,x,y,w,d,'front',.52,8.8,9.55,1.8,'#5c7e6b');
  const n=7;
  for(let i=0;i<n;i++){
    const a=-8+i*16/n,b=a+16/n,shade=i%2?'#f3dfab':'#bd6046';
    poly(g,[pt(x,y,a,d/2,7.1),pt(x,y,b,d/2,7.1),pt(x,y,b,d/2+4,5.9),pt(x,y,a,d/2+4,5.9)],shade,null);
    poly(g,[pt(x,y,a,d/2+4,5.9),pt(x,y,b,d/2+4,5.9),pt(x,y,b,d/2+4,4.75),pt(x,y,(a+b)/2,d/2+4,4.25),pt(x,y,a,d/2+4,4.75)],shade,null);
  }
  for(const u of [-7.8,7.8])line(g,[pt(x,y,u,d/2+4,.15),pt(x,y,u,d/2+4,5.7)],'#765c45',1);
  carton(g,-8,3);carton(g,-5.8,4.2,2.2,'#d39348');
}
function exchange(g){
  foundation(g,0,1,20,16);
  block(g,1,-1,17,9,10,brick);
  poly(g,[[-11.6,-12],[-11.6,-15.1],[-6,-13.2],[-4.5,-15],[1.6,-12.3],[2.8,-9.7],[5.8,-8.5],[5.8,-5.4]],'#cb8c68');
  for(const t of [.20,.52,.82])facade(g,1,-1,17,9,'front',t,4.3,.6,7.1,'#41574f',true);
  facade(g,1,-1,17,9,'side',.42,4.4,2,4.2,'#526e62');
  const a=pt(1,-1,-9,4.5,8),b=pt(1,-1,9,4.5,8),c=pt(1,-1,9,9.2,7.7),d=pt(1,-1,-9,9.2,7.7);
  poly(g,[a,b,c,d],'#78927b');line(g,[d,c],'#d5c38e',1);
  for(const u of [-8.3,.2,8.3])line(g,[pt(1,-1,u,9,.3),pt(1,-1,u,9,7.6)],'#655b46',1.0);
  for(const [xx,yy] of [[-7,5],[-4.5,6],[-2,5.2],[4,4.4],[6.7,4.6]])carton(g,xx,yy,2.8,'#cc8248');
  carton(g,-4.7,4,2.3,'#e7a14c');
}
function workshop(g){
  foundation(g,0,1,19,17);
  block(g,-8,-2,3.1,3.2,17.3,brick);block(g,-8,-18,3.9,4,1.4,['#b18060','#795b46','#d5a57c']);
  const x=.3,y=.3,w=16,d=10,h=7.0;
  block(g,x,y,w,d,h,brick);
  // The north-light roof is three consecutive slopes, each ending in a steep
  // glazed face. The zigzag profile is visible before the wall detail resolves.
  for(let i=0;i<3;i++){
    const a=-w/2+i*w/3,b=a+w/3;
    const low=7.35,high=12.2;
    poly(g,[pt(x,y,a,d/2,h),pt(x,y,b,d/2,h),pt(x,y,a,d/2,high)],'#be7958');
    poly(g,[pt(x,y,a,-d/2,low),pt(x,y,a,d/2,low),pt(x,y,a,d/2,high),pt(x,y,a,-d/2,high)],'#789e99');
    poly(g,[pt(x,y,a,-d/2,high),pt(x,y,b,-d/2,low),pt(x,y,b,d/2,low),pt(x,y,a,d/2,high)],'#849482');
    const glass=.32*(b-a),edge=high+(low-high)*.32;
    poly(g,[pt(x,y,a,-d/2,high),pt(x,y,a+glass,-d/2,edge),pt(x,y,a+glass,d/2,edge),pt(x,y,a,d/2,high)],'#acbdab',null);
    line(g,[pt(x,y,a,-d/2,high),pt(x,y,a,d/2,high)],'#e1cc9d',.72);
  }
  facade(g,x,y,w,d,'front',.38,6.7,.2,5.4,deep,true);
  for(const t of [.73,.88])facade(g,x,y,w,d,'front',t,1.45,3.1,2.0,'#dec78a');
  // Exposed belt drive: a scalloped iron flywheel, a straight dark belt and
  // the small driven pulley stand clear of the brick workshop's loading bay.
  const gx=7.5,gy=1.4,teeth=[];
  for(let i=0;i<12;i++)for(const [angle,r] of [[-.48,.86],[-.24,1],[.24,1],[.46,.86]]){
    const a=(i+angle)*Math.PI/6;
    teeth.push([gx+6.1*r*Math.cos(a),gy+6.5*r*Math.sin(a)]);
  }
  poly(g,teeth,'#75968d',ink,.76);oval(g,gx,gy,3.8,4.3,'#475b52','#ccba86',.75);
  for(const a of [.25,2.34,4.43])line(g,[[gx,gy],[gx+3.5*Math.cos(a),gy+3.9*Math.sin(a)]],'#b1baa1',1.25);
  oval(g,gx,gy,1.45,1.6,'#d8b877',ink,.5);
  line(g,[[gx-4.4,gy+3.4],[-3.6,6.9],[-4.3,5.9],[gx-4.2,gy+1.9]],'#454c42',1.1);
  block(g,-7,5.0,2.9,3.3,1.8,timber);
  poly(g,[[-11,1.4],[-7.3,1.1],[-5.3,2],[-3.6,1.7],[-4.1,2.8],[-6.2,3.8],[-6,4.75],[-9,4.25],[-8.1,3.4]],'#829288',ink,.55);
}
function foundry(g){
  foundation(g,0,1,18,16,'#9d9784');
  for(const [x,y,r,h] of [[-5,-2,2.15,18],[1,-3,2.7,19.5]]){
    cylinder(g,x,y,r,h,'#92725d','#695a50','#bd9267');
    for(const z of [.25,.60,.85])line(g,[[x-r,y-h*z],[x,y-h*z+.5],[x+r,y-h*z]],'#575c52',.85);
    oval(g,x,y-h,r*.68,r*.24,'#414943');
  }
  gable(g,0,2,12,9,6.8,2.3,['#97755d','#685f51','#96795c'],'#777966','#59675e');
  facade(g,0,2,12,9,'front',.5,6.7,.2,5.7,'#623f30',true);
  facade(g,0,2,12,9,'front',.5,4.9,.5,4.9,'#e28745',true);
  facade(g,0,2,12,9,'front',.5,2.7,.5,3.2,'#ffce68',true);
  poly(g,[[-6,3.1],[-3.7,4.5],[-5.1,6.1],[.1,8],[-1.3,8.5],[-7.1,6.4],[-5.8,4.7]],'#e49a4e','#a96940',.5);
  cylinder(g,10,2,3,3.8,'#7c7565','#5a5c50','#d99652');
}
function printingHouse(g){
  foundation(g,0,1,18,17);
  const x=3.1,y=-2.9,w=13,d=8.8;
  block(g,x,y,w,d,8.3,['#c1b098','#8b8976','#b6b29a']);
  block(g,x,y-8.3,w+.7,d+.8,1.25,['#6a8682','#566e6b','#92a69a']);
  gable(g,5.25,-12,5.6,3.9,1.2,1.4,['#9caea1','#758e88','#b1baa6'],'#a8bfac','#719493');
  facade(g,x,y,w,d,'front',.5,10.8,.25,6.8,'#465a53');
  for(const t of [.22,.54,.80])facade(g,x,y,w,d,'side',t,1.7,2.1,4.0,'#b4c6a9');
  // Out in the print court, a cast-iron arch and the tilted press lever frame
  // the bright platen and sheet. Its profile clears the roof of the bindery.
  const px=-7.3,py=3.6;
  block(g,px,py,6.5,5.2,2.1,timber);
  poly(g,[[px-3.9,py-.7],[px-3.9,py-11.3],[px-2.6,py-13.3],[px-.6,py-14],[px+1.5,py-13.4],[px+3.1,py-12.4],[px+3.1,py+1.2],[px+1.35,py+.6],[px+1.35,py-10.9],[px-.5,py-11.7],[px-2.1,py-10.8],[px-2.1,py-.3]],'#52635b',ink,.65);
  line(g,[[px-.25,py-11.6],[px-.25,py-5.7]],'#c9ba95',1.45);
  for(const z of [7.45,9.1])line(g,[[px-.9,py-z+.5],[px+.4,py-z]],'#715e46',.55);
  block(g,px-.1,py-4.0,4.8,3.7,1.3,iron);
  poly(g,[[px-4.5,py-3.4],[px-.6,py-5],[px+2.8,py-3.7],[px-1.1,py-2],[px-4.5,py-2.9]],'#f4ead1','#a69575',.48);
  line(g,[[px-1.4,py-8.3],[px+7.0,py-12.7]],'#414d47',1.4);oval(g,px+7.2,py-13,1.05,.9,'#ab8053',ink,.42);
  block(g,4.7,5.6,4.3,3.1,3.2,['#e7dfc0','#b9bd9f','#f1e7c9']);
  line(g,[[1.6,4.1],[5.4,5.7],[7.8,4.7]],'#978f7b',.5);
}
function theatreSquare(g){
  foundation(g,0,1,19,17);
  const x=2,y=-3,w=16,d=6;
  block(g,x,y,w,d,12.2,['#d8ac79','#8f715b','#bba185']);
  facade(g,x,y,w,d,'front',.5,13.2,1,9.1,'#473a36');
  const drape=(u,z)=>pt(x,y,u,d/2+.15,z);
  for(const side of [-1,1]){
    poly(g,[drape(side*6.4,10.2),drape(side*.25,10.2),drape(side*4.3,6.1),drape(side*5.2,5.5),drape(side*4.3,1.1),drape(side*6.4,1.1)],'#a9494f','#733b42',.42);
    line(g,[drape(side*5.9,5.7),drape(side*4.4,5.6)],'#e3bb70',.8);
  }
  block(g,x,y-12.1,w+1.2,d+.6,1.3,['#c7a469','#8c714f','#e5c482']);
  deck(g,-3.1,1.5,15.3,4,'#c69b6d','#877457');
  // The arc of seats in the forecourt faces the curtained stage.
  for(const [a,b,c,d] of [[-13,1.2,-3,7.0],[-10.4,4.8,-3,8.4],[1.0,7.1,10.8,4.2],[1.0,9.25,11.7,5.8]]){
    line(g,[[a,b+.6],[c,d+.6]],'#745744',1.55);line(g,[[a,b-.25],[c,d-.25]],'#c99867',1.3);
  }
  pennant(g,13,-.5,'#995660',8.6);tree(g,-12,-1,.62);
}
function academy(g){
  foundation(g,0,1.5,19,16);
  tree(g,10,-1,.94);tree(g,-10,-2,.82);
  gable(g,-.5,0,14.5,8.7,8,4,lime,'#af6551','#8d5745');
  const x=-.5,y=0,w=14.5,d=8.7;
  // A stepped mission espadana rises above the three shaded entrance arches.
  const profile=[[-7.7,7.1],[-7.7,10],[-6.2,10.4],[-5.45,12.1],[-3.2,12.3],[-2.7,13.1],[-2.5,16.4],[-.65,16.7],[0,17.65],[.7,16.75],[2.6,16.4],[2.8,13.2],[3.4,12],[5.1,11.8],[6.1,10.3],[7.6,10.1],[7.6,7.2]];
  poly(g,profile.map(([u,z])=>pt(x,y,u,d/2+.5,z)), '#e7d2a2','#796c57',.68);
  for(const t of [.17,.50,.83])facade(g,x,y+.12,w,d+1,'front',t,3.85,0,6.9,'#5d5747',true);
  facade(g,x,y+.16,w,d+1,'front',.5,2.0,12.5,2.7,'#574f41',true);
  for(const t of [.21,.64])facade(g,x,y,w,d,'side',t,1.8,2.4,3.4,'#6f7561',true);
  deck(g,-3.7,6.1,7.5,2.5,'#d5bd90','#a89a7b');
  tree(g,10.6,3.4,.64,'#688562');
}
function laboratory(g){
  foundation(g,0,1.1,20,17,'#a5aba0');
  block(g,2,-2,16,9,7.9,['#cbd8c5','#90a6a8','#abc0b3']);
  facade(g,2,-2,16,9,'front',.5,14.2,2.0,3.1,'#588d99');
  facade(g,2,-2,16,9,'side',.5,7.6,2,3.1,'#466b77');
  for(const t of [.16,.35,.55,.74,.9])facade(g,2,-2,16,9,'front',t,.45,2,3.2,'#dce3c7');
  block(g,-4.0,2,6.4,6.1,12.5,plaster);block(g,-4,-10.5,4.5,4.5,2.6,plaster);
  for(const u of [-2.9,-1.5,1.5])line(g,[pt(-4,2,u,3,1.8),pt(-4,2,u,3,11.5)],'#dddfc1',.85);
  facade(g,-4,2,6.4,6.1,'front',.58,2.4,.2,8.1,'#49747b');
  // An ivory parabolic dish, its feed arm and an adjacent glazed equipment roof.
  line(g,[[6,-8.2],[6,-12.3],[9,-14.7]],'#566b6c',1.5);
  g.beginPath();g.moveTo(2,-15.2);g.quadraticCurveTo(9.4,-16.2,13.2,-20.4);g.quadraticCurveTo(12.8,-12,6.1,-11.9);g.quadraticCurveTo(3.3,-12.4,2,-15.2);g.closePath();g.fillStyle='#dce4d2';g.fill();g.lineWidth=.8;g.strokeStyle=ink;g.stroke();
  line(g,[[3.4,-15],[6.0,-19.7],[11.9,-19.1]],'#809790',.7);oval(g,6.1,-20.1,.9,.75,'#d2a16a',ink,.4);
  deck(g,-1.8,-8.9,3.5,3.5,'#81a5a8',ink);
}
function neighborhood(g){
  deck(g,0,1,21,18,'#8b9b74','#74836c');
  poly(g,[[-15,-1.7],[-12,-3],[12,7.2],[9.3,8.6]],'#d7c197',null);
  const cottage=(x,y,w,d,roof,side)=>{
    gable(g,x,y,w,d,4.7,3.8,plaster,roof,side);
    facade(g,x,y,w,d,'front',.27,1.4,1.8,1.7,'#59736a');
    facade(g,x,y,w,d,'front',.68,1.6,0,3.0,'#766452');
    facade(g,x,y,w,d,'side',.5,2.2,1.6,1.9,'#607c73');
  };
  tree(g,-9,-2,.88);cottage(-3,-4.1,8.6,6.2,'#b87656','#9f6149');
  cottage(8,1.4,7,7,'#8b9274','#747d65');cottage(-6.5,3.5,8.3,6.8,'#b96850','#935b4a');
  for(const [x,y] of [[-11.1,3.3],[-10.2,2.25],[-9.4,2.8],[-8.8,3.45],[-9.8,4.2]])oval(g,x,y,1.05,.8,'#ba777e');
  tree(g,3.4,7,.62);
}
function barracks(g,color){
  foundation(g,0,1,20,17);
  gable(g,-3,-3.3,13,5.7,5.2,2.8,['#bdad80','#9e9069','#a6a174'],'#747b60','#5e6851');
  for(const t of [.2,.39,.61,.81])facade(g,-3,-3.3,13,5.7,'front',t,1.25,2.5,1.8,'#4e5b4d');
  gable(g,-4.4,2.6,13.6,5.7,5.2,2.8,['#cbb98d','#a19069','#aba178'],'#8f9168','#6e7659');
  for(const t of [.15,.36,.62,.83])facade(g,-4.4,2.6,13.6,5.7,'front',t,1.4,1.8,2.1,'#586553');
  for(const [x,y] of [[2.8,4.3],[4.8,3.5],[6.8,2.7]])line(g,[[x,y],[x+2.5,y+1]],'#e2cf9e',.75);
  pennant(g,9.5,1.3,color,16.6);
  block(g,6.4,5.7,3.2,2.8,3.2,timber);pyramid(g,6.4,5.7,4.5,3.8,3.2,1.7,'#6b785b','#54654e');
}
function monument(g){
  deck(g,0,1,17.5,15.5,'#899b78','#77896c');
  for(const [i,size] of [[0,12.5],[1,10],[2,7.5]])block(g,0,1.9-i*1.45,size,size*.85,1.5,plaster);
  block(g,0,-2.3,5.3,4.7,4.2,lime);
  const base=-6.4;
  poly(g,[[-3.65,base],[-1.55,-21.2],[.1,-24.8],[.3,-4.9]],'#e7d6ab');
  poly(g,[[.3,-4.9],[.1,-24.8],[1.85,-21.3],[3.5,base]],'#baa683');
  line(g,[[.1,-23.4],[.27,-7]],'#f5e4be',.7);
  facade(g,0,-2.3,5.3,4.7,'front',.54,2.8,1.1,1.8,'#8b7550');
  for(const [x,y] of [[-8,-.3],[7.5,2]])oval(g,x,y,2.4,1.35,'#778c64','#64775d',.4);
}
function harbor(g,color){
  // Three planked fingers leave the berth open at the front of the water hex.
  for(const [x,y,w,d] of [[1,-1,17,7.2],[-6,3,3.9,10],[5.8,5.5,3.9,9.5]]){
    for(const u of [-w*.40,w*.4])for(const v of [-d*.4,d*.4]){const p=pt(x,y,u,v);line(g,[p,[p[0],p[1]+2.8]],'#695b4b',1.35);}
    deck(g,x,y,w,d,'#c2a16b',ink);
    const n=Math.max(2,Math.round(d/2));for(let i=1;i<n;i++){const v=-d/2+i*d/n;line(g,[pt(x,y,-w/2,v),pt(x,y,w/2,v)],'#927b56',.55);}
  }
  gable(g,-4,-2,9.5,7.4,5.4,3.2,['#d4b78b','#a08864','#c7a579'],'#b47352','#8f624b');
  facade(g,-4,-2,9.5,7.4,'front',.52,4.0,.15,4.1,'#53645b');
  const x=6.2,y=-3.3;
  cylinder(g,x,y,2.3,8.8,'#e4dab5','#b3ad92','#d1c5aa');
  cylinder(g,x,y-4.2,2.1,2.0,'#be7358','#93634e','#ba795d');
  cylinder(g,x,y-9.0,2.9,1.0,'#6b7a6b','#5e6b5e','#ced0a8');
  cylinder(g,x,y-10.0,1.8,2.2,'#e9c37d','#a98f62','#d9b876');
  poly(g,[[x-2.8,y-12.3],[x,y-14.45],[x+2.9,y-12.3],[x+.3,y-11.45]],'#a45d48');
  carton(g,-10,3,2.3);pennant(g,10.2,3.0,color,6.7);
  line(g,[[-15.4,5],[-13.3,5.6],[-11.5,5.2]],'#c0d8c2',.7);
}
function shipyard(g){
  deck(g,0,1.5,20,15,'#9f9879','#696e5f');
  // A dry-docked hull, its open ribs and a counterweighted gantry crane.
  for(const x of [-8,-3,2,7])block(g,x,3.6+x*.13,1.5,3.8,1.8,timber);
  poly(g,[[-14,-1.6],[-10,-.5],[-3,1.15],[6,2.0],[11,.7],[9.1,4.3],[4,5.5],[-4.4,4.0],[-10.9,1.5]],'#a16a47');
  poly(g,[[-14,-1.6],[-8.7,-3.1],[-1.8,-2.65],[7.8,-1.0],[11,.7],[5.7,2],[-3.1,1.3],[-10.3,-.4]],'#696d56');
  for(let i=0;i<6;i++){const x=-9.6+i*3.1,y=-.95+i*.35;line(g,[[x-1.2,y-3.1],[x+.15,y-.1],[x+1.30,y-.0],[x+3.0,y-2.6]],'#e3bd7b',1.0);}
  const tower=5.1;
  for(const x of [-.7,6.8])line(g,[[x,1.2],[tower,-14.3]],ink,2.5);
  line(g,[[-.7,1.2],[tower,-14],[6.8,1.2]],'#d6a454',1.5);
  line(g,[[1,-4],[6.2,-7],[3.1,-9.8],[5.6,-11.3]],'#ad854e',.84);
  poly(g,[[-9.5,-15.8],[11,-21.4],[13,-19.4],[-7.6,-12.8]],'#deb46a');
  for(let i=0;i<4;i++){const x=-7+i*3.8,y=-14.1-i*.97;line(g,[[x,y],[x+1.0,y-1.7],[x+3.5,y-.95]],'#775f44',.65);}
  block(g,9.3,-18.1,3.6,2.8,2.0,iron);
  line(g,[[-8.5,-14],[-8.5,-6.0],[-7.4,-5.5],[-6.8,-6.6]],ink,.71);
}
function cityCenter(g,color){
  foundation(g,0,1.0,20,17);tree(g,-12,-1,.8);tree(g,10,-3,.7);
  gable(g,-1,1.7,16,8.7,6.8,2.3,lime,'#ae7f5b','#897157');
  for(const t of [.16,.36,.60,.83])facade(g,-1,1.7,16,8.7,'front',t,2.6,0,5.3,'#74694f',true);
  block(g,2.7,-2.3,6.7,6.4,11.4,plaster);
  for(const side of ['front','side'])facade(g,2.7,-2.3,6.7,6.4,side,.51,2.5,6.6,3.2,'#6f7b6a',true);
  block(g,2.7,-13.9,7.8,7.3,1.3,lime);
  const x=2.7,y=-15.2;
  g.beginPath();g.moveTo(x-5.7,y);g.bezierCurveTo(x-5.5,y-3.8,x-2.2,y-5.9,x,y-6.2);g.bezierCurveTo(x+3.4,y-5.1,x+5.5,y-3.0,x+5.4,y);g.quadraticCurveTo(x,y+2.6,x-5.7,y);g.closePath();g.fillStyle='#749988';g.fill();g.strokeStyle=ink;g.lineWidth=.65;g.stroke();
  line(g,[[x,y-5.3],[x-1.0,y-2.7],[x-1.2,y+.6]],'#b4c3a4',.8);
  line(g,[[x,y-5.7],[x,y-8.3]],'#9c835a',.8);oval(g,x,y-8.35,.7,.75,'#ddb16d');
  pennant(g,10,4.5,color,8.6);
}
function stoneTower(g,x,y){
  block(g,x,y,5.2,5.2,6.3,['#d0b58d','#a58e71','#cfb994']);
  for(const [a,b] of [[-1.85,1.85],[1.85,1.85],[1.85,-1.85],[-1.85,-1.85]]){
    const p=pt(x,y,a,b,6.3);block(g,p[0],p[1],1.65,1.65,1.4,lime);
  }
  facade(g,x,y,5.2,5.2,'front',.54,.65,2.15,2,deep);
}
function walls(g){
  // The back stays open for the city's center and any building inside the ramparts.
  poly(g,[[-14,-.1],[-2.3,5.6],[-2.3,12],[-15.2,5.9]],'#c4aa81');
  poly(g,[[1.5,5.7],[14,-.1],[15,5.5],[1.5,11.6]],'#a69273');
  stoneTower(g,-13,3.3);stoneTower(g,13.1,3);
  const x=.3,y=8.3;
  poly(g,[[x-5,y+2.2],[x-5,y-5.6],[x+4,y-6.2],[x+4.2,y+2.3],[x+1.4,y+3.6],[x+1.35,y+.1],[x+.7,y-1.8],[x-.5,y-2.1],[x-1.6,y-.7],[x-2.0,y+3.4]],'#dac199');
  line(g,[[-10.5,2.1],[-5,4.8]],'#eee0b3',1.1);line(g,[[4.1,4.6],[10.6,1.8]],'#ddd0a4',1);
}
function industrialWalls(g){
  // Low angular earthworks with projecting, red-brick bastions.
  poly(g,[[-16,-2],[-5,3],[0,2.5],[6,2],[15,-2],[17,3],[4,10],[-4,10],[-17,4]],'#864f3b');
  poly(g,[[-16,-2],[-6,2],[0,1.1],[6,.7],[15,-3],[16,-.7],[5,4.8],[-5,5.9],[-16,1]],'#98a072');
  for(const [x,y] of [[-13.5,2.4],[12.8,1.9],[-.4,7.5]]){
    poly(g,[[x-4,y-2],[x+.2,y-4.1],[x+4.6,y-1.8],[x+4.8,y+2.1],[x+.8,y+4.8],[x-4.5,y+2.3]],'#ad6248');
    poly(g,[[x-4.3,y-2],[x,y-4.3],[x+4.7,y-1.9],[x+.7,y+1]],'#c4ad77');
    line(g,[[x+.8,y+1.1],[x+.8,y+4.6]],'#75493b',.6);
    line(g,[[x-3.2,y+.2],[x-1.1,y+1.2]],'#5a473d',.7);
  }
}
function modernWalls(g){
  const concrete=['#a3aaa0','#74877f','#bdc3ae'];
  poly(g,[[-15,-.6],[-5.2,4.4],[-4.1,11],[-16.9,5.0]],concrete[0]);
  poly(g,[[3.2,4.5],[15.7,-.5],[17.2,5.1],[4.0,11]],concrete[1]);
  for(const [x,y] of [[-13.3,3],[12.4,3.0]]){
    block(g,x,y,5.3,5.1,3.6,concrete);cylinder(g,x,y-3.6,2.1,1.7,'#7e8c7e','#5d6e65','#a8b4a0');
    line(g,[[x+.5,y-5],[x+6.4,y-8.0]],'#485952',1.8);line(g,[[x+5.2,y-7.3],[x+6.5,y-8]],'#303e3b',2.0);
  }
  poly(g,[[-6,10.4],[-4.8,4.2],[-2.2,1.2],[2.3,.2],[6.8,3.0],[6.7,9.9],[3.8,11.4],[2.7,7.0],[.2,5.7],[-1.7,6.9],[-2.1,11.6]],'#a1aaa1');
  line(g,[[-3.8,4.7],[-1.8,2.9],[2.6,1.7],[5.2,3.0]],'#c9ccb6',1.05);
}

function futureWalls(g){
  const metal=['#65888a','#344f62','#c0d4c5'];
  for(const [x1,y1,x2,y2] of [[-14,2,0,8],[0,8,14,2]]){
    poly(g,[[x1,y1-2],[x2,y2-2],[x2,y2+3.7],[x1,y1+3.7]],'#477878');
    line(g,[[x1,y1-1.9],[x2,y2-1.9]],'#adf0d8',1.5);
    line(g,[[x1,y1+1.3],[x2,y2+1.3]],'#78c7b5',.7);
  }
  for(const [x,y,h] of [[-13.6,2.2,8.1],[13.4,2,8.1],[0,8.2,4.8]]){
    block(g,x,y,3.7,3.8,2.9,metal);
    poly(g,[[x-2.5,y-2.5],[x-1.2,y-h],[x+.25,y-h-1.8],[x+1.25,y-h],[x+2.5,y-2.5],[x,y-.8]],'#9bb9ac');
    oval(g,x,y-h+1,2.5,.85,'#7be8d8','#346479',.55);
  }
}
const models=Object.freeze({granary,grainMill,shop,exchange,workshop,foundry,printingHouse,theatreSquare,academy,laboratory,neighborhood,barracks,monument,harbor,shipyard,walls,industrialWalls,modernWalls,futureWalls,cityCenter});
export const CITY_BUILDING_IDS=Object.freeze(Object.keys(models).filter(id=>id!=='cityCenter'));
export function drawCityBuilding(g,id,x,y,factionColor,scale=1){
  if(!Object.hasOwn(models,id))return false;
  g.save();g.translate(x,y);g.scale(scale,scale);g.scale(1.34,1.34);g.lineJoin='round';g.lineCap='round';
  models[id](g,factionColor || '#bc8656');g.restore();return true;
}
