// The green quads and pale paths bind each university's towers and halls into
// one campus. Architectural silhouettes stay legible over the parcel ground.
const wall='#d6c397',shade='#907f64',gold='#e7ce8c',bronze='#8c664e',red='#974f3b';
function polygon(g,points,color){
  g.beginPath();g.moveTo(...points[0]);for(const p of points.slice(1))g.lineTo(...p);
  g.closePath();g.fillStyle=color;g.fill();
}
function block(g,x,y,w,d,h,front=wall,roof='#a89070'){
  polygon(g,[[x-w,y],[x,y+d],[x,y+d-h],[x-w,y-h]],front);
  polygon(g,[[x,y+d],[x+w,y],[x+w,y-h],[x,y+d-h]],shade);
  polygon(g,[[x-w,y-h],[x,y-d-h],[x+w,y-h],[x,y+d-h]],roof);
}
function tower(g,x,y,w,h,roof,front=wall){
  block(g,x,y,w,w*.48,h,front);
  polygon(g,[[x-w-1,y-h],[x,y-h-4],[x+w+1,y-h],[x,y-h+w*.48]],roof);
  g.fillStyle='#465455';g.fillRect(x-1,y-h+2,1.1,2.5);
}
function lawn(g,x,y,w,d){
  polygon(g,[[x-w,y],[x,y-d],[x+w,y],[x,y+d]],'#87966f');
}
function tree(g,x,y){
  g.fillStyle='#77674a';g.fillRect(x-.65,y-2.8,1.2,3.8);
  g.beginPath();g.ellipse(x,y-2.9,1.65,2.9,-.13,0,Math.PI*2);g.fillStyle='#526c56';g.fill();
}
function arches(g,x,y,n,step=2.05){
  for(let i=0;i<n;i++){
    const a=x+i*step,b=y+i*step*.42;
    g.fillStyle='#6c594a';g.fillRect(a,b,.98,1.7);
    g.beginPath();g.ellipse(a+.49,b,.49,.75,0,Math.PI,2*Math.PI);g.fill();
  }
}
export function drawCampus(g,id,x,y,color){
  if(!['ucla','stanford','berkeley','caltech'].includes(id))return false;
  g.save();g.translate(x,y+1);g.scale(1.45,1.45);
  polygon(g,[[-20,-.3],[-3,-8.7],[19,-1],[18,2],[.2,10],[-16,4.6]],'#7e8e6c');
  polygon(g,[[-17,.5],[-2,-6.7],[16.8,-.5],[0,8.1]],'#d5c699');
  if(id==='ucla'){
    // Twin Romanesque corner towers frame the entrance. A shorter rear wing
    // and its courtyard extend sideways without competing with the roofline.
    block(g,4,-2,11,3.8,4,'#bd8a69','#b67354');block(g,-8,1,6.3,3,4.4,'#d29b78','#ad6b50');
    block(g,0,2,9.8,4,7,'#cd9676','#bd7357');arches(g,-6,-3.6,5);
    tower(g,-9.4,-.8,3.15,13.6,red,'#ca9171');tower(g,8.2,1.8,3.2,14.1,red,'#d69b79');
    polygon(g,[[-1.3,5.4],[1.3,6.3],[1.3,2.8],[.25,1.8],[-1.3,2.5]],'#695244');
    tree(g,13,3.5);tree(g,-12,4.2);
  }else if(id==='stanford'){
    // Hoover Tower's rounded crown rises above the long arcades of the quad.
    lawn(g,0,1.7,12.2,4.8);
    block(g,-8.4,-1.5,7.2,2.4,3.6,wall,'#af6346');
    block(g,6.8,-1.7,8.2,2.6,3.8,wall,'#b46946');
    block(g,-1.4,-2,4.1,2,10.8,'#d3bb8a','#d5b685');
    block(g,-1.4,-12.7,4.45,2.1,2.1,'#dbc495','#c6ab7e');
    arches(g,-5,-14.4,3,1.35);
    g.beginPath();g.ellipse(-1.4,-15.1,4.1,3.2,0,Math.PI,2*Math.PI);g.fillStyle='#b87251';g.fill();
    polygon(g,[[-17.2,1.1],[-13.6,-.2],[-1.5,4.1],[12.7,-1.5],[16,0],[-1.4,7.9]],'#a8664a');
    polygon(g,[[-17.2,1.1],[-1.4,7.9],[-1.4,10],[-17.2,3.3]],'#dbc498');
    polygon(g,[[-1.4,7.9],[16,0],[16,2.4],[-1.4,10]],'#b39974');
    arches(g,-15.8,1.9,7);tree(g,13,4.7);
  }else if(id==='berkeley'){
    // The detached square clock tower stands across an open path from the
    // tiny entry terrace. Its steep pyramid and two clock faces are exposed.
    polygon(g,[[-16,3],[4,-4],[8,-2.5],[-13,5.3]],'#e6d7b2');
    block(g,6.3,3.2,5,2.4,1.5,'#dfd3b5','#c5b99a');
    block(g,6.3,1.8,3.45,1.8,19.6,'#d8d2be','#ece3c9');
    block(g,6.3,-16.2,3.8,1.85,2.1,'#c8c8b8','#e6ddc4');
    polygon(g,[[2.35,-18.2],[6.3,-26],[10.3,-18.2],[6.3,-16.65]],'#bbc5bd');
    polygon(g,[[6.3,-26],[10.3,-18.2],[6.3,-16.65]],'#8b9e99');
    for(const [cx,cy] of [[4.4,-13.1],[8,-13.1]]){
      g.beginPath();g.ellipse(cx,cy,1.05,1.37,0,0,Math.PI*2);g.fillStyle='#776b51';g.fill();
      g.beginPath();g.ellipse(cx,cy,.73,1.02,0,0,Math.PI*2);g.fillStyle='#e6d9ae';g.fill();
    }
    block(g,-11,2.9,3.7,2.2,1.65,'#d6c6a0','#b4a17a');
    tree(g,-13,-.3);tree(g,-6.8,1.5);tree(g,11.8,6);
  }else{
    // Paired observatory domes use broad silver curves, contrasting with
    // the other universities' vertical towers and terracotta roof planes.
    block(g,9,-1,5.6,2.6,4,'#c7baa0','#ae9b7f');
    g.beginPath();g.ellipse(9,-5,4.4,3.9,0,Math.PI,2*Math.PI);g.fillStyle='#abb7a8';g.fill();
    block(g,-3,2,9.2,3.8,4.6,'#ded2b4');
    g.beginPath();g.ellipse(-3,-2.65,8.4,9.5,0,Math.PI,2*Math.PI);g.fillStyle='#afbaad';g.fill();
    g.beginPath();g.ellipse(-3,-2.65,4,9.4,0,Math.PI,2*Math.PI);g.lineWidth=.9;g.strokeStyle='#6f817b';g.stroke();
    polygon(g,[[-3.6,-11.9],[-2.2,-12.1],[-.3,-9.3],[1,-3.3],[-.4,-3.3],[-1.7,-8.4]],'#748782');
    g.fillStyle='#867e68';g.fillRect(-8,-1.7,1.35,2.7);
    tower(g,10.4,3,2,4.4,'#93998b');tree(g,-12,4);
  }
  g.fillStyle='#896f4c';g.fillRect(-14,1,.85,4.3);
  polygon(g,[[-13.5,1],[-9.8,2.2],[-13.5,3.15]],color||gold);
  g.restore();return true;
}
