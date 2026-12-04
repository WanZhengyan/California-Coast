// Printed field sketches for the flat chart. Coordinates span the center
// of a 72 × 76 hex. Landmarks keep their own illustration with a smaller
// sketch at its southeast shoulder.
const compactScale = .47;
const landmarkX = 20, landmarkY = 10;

export function flatResourceBounds(x,y,compact=false){
  const s=compact?compactScale:1;
  if(compact){x+=landmarkX;y+=landmarkY;}
  return [x-27*s,y-20*s,x+27*s,y+20*s];
}

const paths = new Map();
function ink(g,shape,fill,stroke,width=1.3){
  let path=paths.get(shape);
  if(!path){path=new Path2D(shape);paths.set(shape,path);}
  if(fill){g.fillStyle=fill;g.fill(path);}
  if(stroke){g.strokeStyle=stroke;g.lineWidth=width;g.stroke(path);}
}

function circle(g,x,y,r,fill,stroke){
  g.beginPath();g.arc(x,y,r,0,Math.PI*2);g.fillStyle=fill;g.fill();
  if(stroke){g.strokeStyle=stroke;g.lineWidth=1;g.stroke();}
}

function shadow(g,x,y,w,h){
  g.beginPath();g.ellipse(x,y,w,h,0,0,Math.PI*2);
  g.fillStyle='#30493f55';g.fill();
}

function citrusTree(g,x,y,scale){
  g.save();g.translate(x,y);g.scale(scale,scale);
  shadow(g,1,11,12,3);
  ink(g,'M-2 11L-2 3 -7 -3 -5 -5 0 0 5 -7 7 -5 2 3 2 11Z','#765337','#473d30');
  ink(g,'M-12 -4Q-14 -10 -8 -13Q-7 -18 0 -17Q6 -19 10 -13Q16 -10 13 -4Q15 2 8 4Q3 9 -2 5Q-10 8 -11 2Q-16 1 -12 -4Z','#426d4a','#334e37',1.7);
  ink(g,'M-11 -7Q-11 -12 -6 -12Q-5 -16 0 -15Q5 -16 7 -12Q1 -14 -2 -9Q-7 -10 -11 -7Z','#81a366');
  for(const [fx,fy] of [[-7,-6],[1,-11],[7,-3],[-2,1]]){
    circle(g,fx,fy,3.35,'#ff9a28','#86501f');
    circle(g,fx-.9,fy-1,1.1,'#ffe4a1');
  }
  g.restore();
}
function citrus(g){
  citrusTree(g,10,-4,.79);
  citrusTree(g,-8,6,1.03);
}

function grain(g){
  shadow(g,0,12,21,4);
  for(const [x,y,angle,s] of [[-12,7,-.35,.87],[10,9,.29,.90],[0,12,-.04,1.06]]){
    g.save();g.translate(x,y);g.rotate(angle);g.scale(s,s);
    ink(g,'M0 3V-20 M0 -1Q-6 -5 -10 -8 M0 1Q6 -6 10 -6',null,'#795f29',2.8);
    ink(g,'M0 -3Q-7 -3 -7 -11Q0 -10 0 -3Z M0 -9Q-7 -9 -7 -17Q0 -15 0 -9Z M0 -4Q7 -6 7 -13Q0 -11 0 -4Z M0 -11Q7 -12 7 -20Q1 -18 0 -11Z M0 -15Q-4 -21 0 -27Q4 -23 0 -15Z','#edbb43','#805e29',1.25);
    ink(g,'M-5 -12L-2 -9 M3 -15L5 -18 M0 -22V-24',null,'#ffed90',1);
    g.restore();
  }
}

function spruce(g,x,y,s){
  g.save();g.translate(x,y);g.scale(s,s);
  ink(g,'M-2 6H2V15H-2Z','#865f42','#503f34',1);
  ink(g,'M0 -19L7 -7 4 -7 11 2 7 1 14 10Q6 14 0 11Q-6 14 -14 10L-7 1 -10 2 -4 -7 -7 -7Z','#355d52','#294a40',1.6);
  ink(g,'M0 -16L-4 -7 0 -9 -6 1 0 -2 -8 9 -2 8 2 11Q0 4 2 2L0 3 2 -4 0 -3Z','#779765');
  g.restore();
}
function timber(g){
  shadow(g,0,13,23,4);
  spruce(g,-13,-1,.75);spruce(g,13,0,.80);spruce(g,-1,2,1.13);
}

function stone(g){
  shadow(g,0,12,24,4);
  ink(g,'M-23 3L-18 -7 -8 -10 0 -6 3 2 -3 9 -16 11Z','#bfbfb1','#535b54',1.8);
  ink(g,'M-23 3L-14 1 -8 -8 -17 -6Z','#ede7cf');
  ink(g,'M-14 1L0 -5 3 2 -3 9 -16 11Z','#9eab9e');
  ink(g,'M-6 3L-2 -12 9 -16 19 -12 23 -1 17 7 4 11Z','#ccd0bd','#545d54',1.8);
  ink(g,'M-5 2L1 -11 9 -14 17 -11 10 -7 3 2Z','#f4ecd4');
  ink(g,'M10 -7L18 -10 22 -1 16 6 4 10 6 2Z','#9ca99e');
  ink(g,'M-11 13L-7 5 2 3 11 7 12 14 3 17 -6 17Z','#d8d7c1','#596058',1.5);
  ink(g,'M-6 6L2 4 9 7 1 10 -8 12Z','#f2ecd8');
}
function iron(g){
  shadow(g,0,13,24,4);
  ink(g,'M-25 10L-19 -2 -14 -4 -9 -14 -4 -10 -1 -19 6 -14 10 -4 17 -11 22 -6 25 8 17 14 -1 17 -17 14Z','#754d3f','#493d38',1.8);
  ink(g,'M-24 9L-18 -1 -13 -3 -9 -12 -7 -4 -13 5 -14 12Z M-2 -15L5 -12 6 -3 1 -5 -6 7Z M11 -1L17 -9 21 -5 17 0 12 10Z','#a6664b');
  ink(g,'M-17 10L-10 -1 -4 -5 -6 5 -11 12Z M-3 14L4 -4 8 -5 6 2 11 0 5 10Z M13 10L20 2 22 4 18 10Z','#4e5e60');
  ink(g,'M-16 8L-11 1 -6 -3 M1 7L5 -1 M16 8L21 3',null,'#d6c5a6',1.45);
}

function fish(g,x,y,s){
  g.save();g.translate(x,y);g.scale(s,s);
  ink(g,'M-8 -.5L-15 -5 -13 0 -16 6 -8 2Q-1 8 8 3L13 0Q8 -6 0 -5Q-7 -4 -8 -.5Z','#cfdfcf','#315859',1.55);
  ink(g,'M-7 0Q0 -7 9 -2Q3 -1 -3 1Z','#68aaa2');
  circle(g,8,-1,1.1,'#263f45');
  g.restore();
}
function shoal(g){
  ink(g,'M-22 13Q-12 18 -4 13 M8 9Q18 11 24 5 M-18 -12Q-10 -15 -3 -13',null,'#bde2d0',1.6);
  fish(g,8,-9,.80);fish(g,-8,1,1.12);fish(g,12,10,.83);
}
const drawings={grain,citrus,timber,stone,iron,fish:shoal};
export function drawResource(g,x,y,key,compact=false){
  const draw=Object.hasOwn(drawings,key) && drawings[key];if(!draw)return;
  g.save();g.translate(x+(compact?landmarkX:0),y+(compact?landmarkY:0));
  if(compact)g.scale(compactScale,compactScale);
  g.lineJoin='round';g.lineCap='round';draw(g);g.restore();
}
