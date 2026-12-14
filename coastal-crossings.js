import {makeMesh} from './scene-mesh.js';

const bridges=new Map();

export function crossingMesh(length,crossing) {
  const span=Math.round(length)*.78,ferry=crossing.kind==='ferry';
  const suspension=['Golden Gate Bridge','Bay Bridge'].includes(crossing.name),material=crossing.color||'#927e67';
  const key=[span,material,ferry,suspension,crossing.name].join('|');
  if(bridges.has(key))return bridges.get(key);
  const m=makeMesh();
  if(ferry){
    for(const side of [-1,1]){
      m.box(side*span/2,0,1,9,8,2,'#a08a65');
      m.cylinder(side*span*.28,5,0,1.2,2.8,'#c2784b',6);
    }
    m.box(-1,0,.5,10,5.2,2.2,'#516773');m.box(-1,0,2.7,7,4.3,2.7,'#e1d5b1');
    m.box(-1,0,5.4,8,4.7,.8,'#a85c45');
    const bow=[7.4,0,2.7],a=[4,-2.6,2.7],b=[4,2.6,2.7],keel=[3.5,0,.6];
    m.triangle(a,bow,b,'#ccb994');m.triangle(a,keel,bow,'#516773');m.triangle(bow,keel,b,'#516773');
  }else if(suspension){
    suspensionSpan(m,span,material,crossing.name==='Golden Gate Bridge');
  }else{
    m.box(0,0,2.3,span,8.6,1.4,'#ad9a7b');
    const spacing=Math.max(2,Math.round(span/37));
    for(let i=0;i<=spacing;i++)m.box(span*(i/spacing-.5),0,-3,3.3,9.5,6.2,'#8a8271');
    for(const side of [-1,1]){
      m.box(0,side*3.8,6,span,1.1,1.2,material);
      for(let i=0;i<=spacing*2;i++)m.box(span*(i/(2*spacing)-.5),side*3.8,3.4,.85,.85,2.8,material);
    }
  }
  const mesh=m.finish();bridges.set(key,mesh);return mesh;
}

// The deck spans the same two landings as the navigation edge. The piers,
// handrails and main cables all share one datum, even on a larger chart.
function suspensionSpan(m,span,material,golden){
  const paint=golden?'#dc5032':material, rim=golden?'#f8844e':'#b6c2b8';
  const steel=golden?'#923528':'#516977',concrete='#b3aba0';
  const top=Math.max(35,Math.min(58,span*.31)), deck=6;
  m.box(0,0,deck-2.3,span,11,1.6,steel);
  m.box(0,0,deck-.7,span,10,.7,'#485157');
  m.box(0,0,deck,span,.38,.12,'#ffe1ab');
  for(const side of [-1,1]){
    m.box(0,side*5,deck-1.65,span,1.4,2.15,paint);
    m.box(0,side*5,deck+.5,span,1,.38,rim);
    for(let i=1;i<16;i++)m.box(span*(i/16-.5),side*5.35,deck-2.8,1,.9,1.5,steel);
  }
  for(const x of [-span/4,span/4]){
    m.box(x,0,-2.8,7.8,18,5.1,concrete);
    m.box(x,0,2.25,8.2,18.5,.6,'#e2c9a5');
    for(const side of [-1,1]){
      const y=side*6;
      m.box(x,y,2.9,5.4,4,4,steel);
      m.box(x,y,5,4.1,3.2,top-2,paint);
      m.box(x,y+side*1.65,7,2,.28,top-4,rim);
      m.box(x,y,top,4.6,3.8,1.3,steel);
      m.box(x,y,top+2.9,2.4,2,.7,'#ffe3a5');
    }
    for(let j=0;j<5;j++){
      const z=deck+(top-deck)*(j+1)/5-1.5;
      m.box(x,0,z,3.2,10,1.55,paint);
      m.box(x,0,z+1.5,3.35,10,.24,rim);
      for(const side of [-1,1])m.beam([x,side*4.8,z-1.7],[x,side*3,z],.52,steel,4);
    }
  }
  for(const side of [-1,1]){
    const cable=i=>{
      const t=Math.abs(i/32-.5)*4;
      const rise=t<1 ? t*t : (2-t)**1.65;
      return [span*(i/32-.5),side*5.5,deck+1.4+Math.max(0,1-t)*2.8+(top-deck-1.4)*rise];
    };
    for(let i=0;i<32;i++){
      const a=cable(i);
      m.beam(a,cable(i+1),.64,paint,5);
      if(i%8)m.beam([a[0],a[1],deck],a,.26,steel,3);
    }
  }
}
