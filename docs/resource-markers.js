// Small upright field signs. Paths use a 24-unit disc and remain independent
// of the camera and of the 3D ground models replaced by improvements.
import {pos} from './hex-survey.js';
import {boxesOverlap} from './city-labels.js';

const signs={
  grain:[
    ['#edac31','M-6 8L3 -5 4 -4 -4 9Z'],
    ['#ffdb62','M-2 4Q-9 3 -6 -4Q-1 -1 -2 4M-1 -1Q-6 -4 -2 -8Q2 -5 -1 -1M1 -3Q0 -9 6 -9Q7 -4 1 -3M1 1Q4 -5 9 -2Q7 2 1 1M-2 5Q2 0 7 4Q3 8 -2 5']
  ],
  citrus:[
    ['#ff8b19','M7 2A7 7 0 1 1 -7 2A7 7 0 1 1 7 2'],
    ['#ffd260','M-5.7 2Q-6 -3 -1 -3Q-4 -1 -4 2Z'],
    ['#9ce25e','M0 -4Q1 -10 8 -8Q6 -3 0 -4M0 -4Q-1 -9 -6 -8Q-6 -5 0 -4']
  ],
  timber:[
    ['#4eab76','M-8 1L-2 -9 4 1Z'],
    ['#c57a44','M-6 2L3 -4Q8 -7 9 0L-2 8Z'],
    ['#ffe3a1','M-1 5A4 4 0 1 1 -9 5A4 4 0 1 1 -1 5M-1 1L7 -3 0 3Z'],
    ['#ab6330','M-3 5A2 2 0 1 1 -7 5A2 2 0 1 1 -3 5']
  ],
  stone:[
    ['#fff4df','M-9 -3L-1 -8 8 -5 1 0Z'],
    ['#cccbc6','M-9 -2L0 1 0 9 -8 5Z'],
    ['#8facc2','M1 1L8 -4 8 4 1 9Z']
  ],
  iron:[
    ['#de5942','M-9 2L-6 -5 1 -7 7 -4 9 4 2 8 -6 6Z'],
    ['#ffb28c','M-9 2L-6 -5 1 -7 -2 -2Z M1 -7L7 -4 5 -1 -1 -2Z'],
    ['#783846','M-1 -2L4 1 2 8 -4 5Z M7 -4L9 4 5 5Z'],
    ['#ff8970','M-8 2L-2 -1 -4 5Z M5 1L8 4 3 8Z']
  ],
  fish:[
    ['#55dbe9','M-9 0Q-3 -9 5 -2L9 -6 8 0 9 6 5 2Q-3 9 -9 0M-4 -4L-1 -8 3 -4Z'],
    ['#e3fffe','M-9 0Q-2 3 6 0Q-1 9 -9 0'],
    ['#162c37','M-4 -1A1.15 1.15 0 1 1 -6.3 -1A1.15 1.15 0 0 1 -4 -1']
  ]
};
const paths=new Map();

function paintSign(g,resource,r){
  const art=signs[resource];
  const disc=(radius,fill)=>{
    g.beginPath();g.ellipse(0,0,radius,radius,0,0,Math.PI*2);
    g.fillStyle=fill;g.fill();
  };
  disc(12,'#142731');
  if(r<6.8){
    disc(8,art[0][0]);
    return;
  }
  disc(11,'#ffe7af');
  disc(9.8,'#142c35');
  for(const [fill,d] of art){
    if(!paths.has(d))paths.set(d,new Path2D(d));
    g.fillStyle=fill;g.fill(paths.get(d));
  }
}

// Centers stay inside a hex's inscribed circle in ground coordinates at
// every bearing. Shrink before competing with another piece or a map label.
const offsets=[[.84,.54],[-.84,.54],[1,0],[-1,0],[0,1],[0,-1],[0,0]];
export function resourceMarkers(model,tiles,scale,project,occupied,view){
  if(!model.showResources)return [];
  const markers=[],pitch=model.pitch;
  const size=Math.min(14.5,Math.max(9.5,11*Math.sqrt(scale)),20*scale*pitch);
  if(size<2.4)return markers;
  // Reserve the approach to each plotted hex, including the destination
  // diamond. A pointer preview must not erase the very resource being read.
  const path=model.reviewPath||model.previewPath||[];
  const course=new Map();
  if(path.length>1)for(const id of path){
    if(!model.byId.has(id))continue;
    const tile=model.byId.get(id),[x,y]=project(...pos(tile.q,tile.r));
    course.set(id,[x,(y+4)*pitch]);
  }
  for(const tile of tiles){
    const id=tile.id,resource=model.board[id]?.resource;
    if(!Object.hasOwn(signs,resource) || (model.fog && !model.fog.explored.has(id)))continue;
    const [x,y]=project(...pos(tile.q,tile.r));
    if(x<view[0]-35 || x>view[2]+35 || y<view[1]-35 || y>view[3]+35)continue;
    const moving=model.moveTiles.includes(id),attack=model.attackTiles.includes(id);
    const flag=model.settlementSites?.now?.includes(id) || model.settlementSites?.nextTurn?.includes(id);
    const memory=model.fog && !model.fog.visible.has(id);
    if(model.workSelection===id)continue;
    const step=course.has(id)?path.indexOf(id):-1;
    const here=course.get(id);
    for(const radius of [size,size*.72]){
      const a=radius/scale,b=a/pitch;
      const span=Math.max(0,Math.min(21,32-b));
      const anchor=offsets.find(([dx,dy])=>{
        const u=x+dx*span,v=y+dy*span,rect=[u-a,v-b,u+a,v+b];
        if((flag && dx<0) || (attack && dx<0 && dy<=0))return false;
        if(moving && Math.hypot(u-x,(v-y-4)*pitch)<a+3)return false;
        if(here){
          if(step===path.length-1 && Math.hypot(u-here[0],v*pitch-here[1])<a+6)return false;
          for(const index of [step-1,step+1]){
            const next=course.get(path[index]);
            if(!next)continue;
            const vx=next[0]-here[0],vy=next[1]-here[1];
            const t=Math.max(0,Math.min(1,((u-here[0])*vx+(v*pitch-here[1])*vy)/(vx*vx+vy*vy||1)));
            if(Math.hypot(u-here[0]-t*vx,v*pitch-here[1]-t*vy)<a+2.5/scale)return false;
          }
        }
        return rect[0]>=view[0] && rect[1]>=view[1] && rect[2]<=view[2] && rect[3]<=view[3]
          && !occupied.some(box=>boxesOverlap(rect,box,1/scale));
      });
      if(!anchor)continue;
      markers.push({id,resource,radius,memory,x:x+anchor[0]*span,y:y+anchor[1]*span});
      break;
    }
  }
  return markers;
}

// Marker centers use the rotated chart plane. Radii stay circular in CSS pixels.
export function resourceMarkerAt(markers,u,v,scale,pitch){
  return markers.findLast(({x,y,radius})=>
    ((x-u)*scale)**2+((y-v)*scale*pitch)**2<=radius**2);
}

export function paintResourceMarkers(g,markers,scale,pitch){
  for(const {resource,x,y,radius,memory} of markers){
    g.save();
    g.translate(x,y);
    g.scale(radius/(12*scale),radius/(12*scale*pitch));
    if(memory)g.globalAlpha*=.63;
    paintSign(g,resource,radius);
    g.restore();
  }
}
