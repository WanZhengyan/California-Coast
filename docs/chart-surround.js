import {W,H,adjacent,chartHit,idFor,pos} from './hex-survey.js';

// A little more than one hex past the survey gives tall pieces room while
// keeping the playable chart large in a regional overview.
export function surroundExtent(extent) {
  const left=extent.left-W*1.15, right=extent.right+W*1.15;
  const top=extent.top-H*1.35, bottom=extent.bottom+H;
  return {left,top,right,bottom,width:right-left,height:bottom-top};
}

export function perimeterTiles(tiles) {
  const ids=new Set(tiles.map(t=>t.id));
  return tiles.filter(t=>Array.from({length:6},(_,i)=>adjacent(t.q,t.r,i)).some(([q,r])=>!ids.has(idFor(q,r))));
}

export function surroundSurvey(rim,explored) {
  return rim.map(tile=>{
    const observed=!explored || explored.has(tile.id);
    // Interior/private terrain, buildings and resource deposits never enter the
    // scenic plate. A blind perimeter projects a neutral, unmarked paper wash.
    const terrain=observed ? (tile.waterway?'ocean':tile.terrain) : null;
    return {id:tile.id,point:pos(tile.q,tile.r),terrain};
  });
}

export function exteriorPath(rect,frame) {
  const path=new Path2D();
  path.moveTo(rect.left,rect.top);path.lineTo(rect.right,rect.top);
  path.lineTo(rect.right,rect.bottom);path.lineTo(rect.left,rect.bottom);path.closePath();
  path.addPath(frame);
  return path;
}

const surface={
  ocean:[0,0,0],coast:[.77,.09,.04],plains:[1,.17,.25],forest:[1,.40,1],
  urban:[1,.13,.19],hills:[1,.82,.44],mountains:[1,1,.20]
};
const clamp=x=>Math.max(0,Math.min(1,x));
const mix=(a,b,t)=>a+(b-a)*t;

function edgeFields(rim,x,y) {
  // The nearest four observed or blank samples blend around headlands and
  // inlets. Unknown samples take up the same space as known ones.
  const nearest=[],distances=[];
  for(const patch of rim){
    const dx=patch.point[0]-x,dy=patch.point[1]-y,d=dx*dx+dy*dy;
    if(nearest.length===4 && d>=distances[3])continue;
    let i=0;while(i<distances.length && d>=distances[i])i++;
    distances.splice(i,0,d);nearest.splice(i,0,patch);
    if(nearest.length>4){nearest.pop();distances.pop();}
  }
  const fields=[0,0,0,0];let total=0;
  for(let i=0;i<nearest.length;i++){
    const weight=1/(70+distances[i]),w=weight*weight;
    const sample=surface[nearest[i].terrain];
    total+=w;
    if(!sample)continue;
    for(let j=0;j<3;j++)fields[j]+=sample[j]*w;
    fields[3]+=w;
  }
  const observed=fields[3];
  for(let j=0;j<3;j++)fields[j]=observed?fields[j]/observed:0;
  fields[3]=total?observed/total:0;
  return fields;
}

function paintedCanvas(width,height){
  const canvas=typeof OffscreenCanvas==='function'?new OffscreenCanvas(width,height):document.createElement('canvas');
  canvas.width=width;canvas.height=height;return canvas;
}

function printDetails(g,rect,known,fields) {
  // A jittered survey of the scenery only. These are brush marks, without
  // individual cells, labels, game objects, or pointer targets.
  const spacing=Math.max(18,Math.sqrt(rect.width*rect.height/24000));
  const random=(i,j,s)=>{
    const n=Math.sin(i*81.37+j*157.93+s*19.7)*43758.5453;return n-Math.floor(n);
  };
  function fir(x,y,h){
    g.fillStyle='#58694f4d';g.beginPath();g.ellipse(x+2,y+1,h*.42,h*.11,0,0,Math.PI*2);g.fill();
    g.fillStyle='#627c60';g.beginPath();g.moveTo(x,y-h);g.lineTo(x-h*.28,y-1);g.lineTo(x+h*.27,y);g.closePath();g.fill();
    g.fillStyle='#879878';g.beginPath();g.moveTo(x,y-h);g.lineTo(x-h*.28,y-1);g.lineTo(x-.4,y-2);g.closePath();g.fill();
  }
  const firstI=Math.floor(rect.left/spacing),firstJ=Math.floor(rect.top/spacing);
  for(let j=firstJ;j<=rect.bottom/spacing;j++)for(let i=firstI;i<=rect.right/spacing;i++){
    const x=(i+random(i,j,1))*spacing,y=(j+random(i,j,2))*spacing;
    if(x<rect.left || y<rect.top || x>=rect.right || y>=rect.bottom || (known && chartHit(x,y,known)))continue;
    const [land,slope,wood,observed]=fields(x,y);
    const chance=random(i,j,3);
    if(chance>observed*.91)continue;
    if(land<.44){
      const length=4+chance*10;
      g.beginPath();g.moveTo(x-length,y);g.quadraticCurveTo(x-2,y+2.0,x+length*.5,y-.5);
      g.strokeStyle=chance>.56?'#c9ded26b':'#357d8766';g.lineWidth=chance>.65?1.0:.7;g.stroke();
    }else if(land>.62 && wood>.64 && chance<.56){
      const h=5+random(i,j,4)*7;
      fir(x-3,y-1,h*.78);fir(x+3,y+1,h);
      if(chance<.2)fir(x-6,y+3,h*.71);
    }else if(land>.65 && slope>.50 && chance<.46){
      // Rounded illuminated slopes terminate in a softly broken scree shadow.
      const w=9+random(i,j,5)*11,h=3+slope*8;
      g.beginPath();g.moveTo(x-w,y+1);g.quadraticCurveTo(x-w*.24,y-h,x+1,y-h*.82);
      g.quadraticCurveTo(x+w*.6,y-2,x+w,y+1);g.quadraticCurveTo(x+3,y+1.6,x-w,y+1);
      g.fillStyle='#8a947158';g.fill();
      g.beginPath();g.moveTo(x-w*.91,y);g.quadraticCurveTo(x-w*.28,y-h,x+1,y-h*.82);
      g.strokeStyle='#d5cdab99';g.lineWidth=1.1;g.stroke();
    }else if(land>.58 && chance<.37){
      g.beginPath();g.moveTo(x-2,y-1);g.lineTo(x,y+.2);g.lineTo(x+1.5,y-2.7);
      g.moveTo(x+2,y+.5);g.lineTo(x+4,y-.8);g.strokeStyle='#79896091';g.lineWidth=1;g.stroke();
    }
  }
}

export function createSurroundPlate(rim,rect,hasPlayable) {
  // Survey only a coarse lattice. Smooth interpolation and directional ink
  // texture supply the detail. Even the Epic plate fits in under 190k pixels.
  const step=Math.max(2.4,Math.sqrt(rect.width*rect.height/175000));
  const width=Math.ceil(rect.width/step),height=Math.ceil(rect.height/step);
  const canvas=paintedCanvas(width,height),g=canvas.getContext('2d'),pixels=g.createImageData(width,height);
  const stride=Math.max(7,Math.round(29/step)),cols=Math.ceil(width/stride)+1,rows=Math.ceil(height/stride)+1;
  const lattice=[];
  for(let j=0;j<rows;j++)for(let i=0;i<cols;i++){
    const x=rect.left+i*stride*step,y=rect.top+j*stride*step;
    lattice.push(edgeFields(rim,x+12*Math.sin(y*.017+x*.007),y+9*Math.sin(x*.021-y*.009)));
  }
  for(let j=0;j<height;j++)for(let i=0;i<width;i++){
    const x=rect.left+i*step,y=rect.top+j*step,k=Math.floor(j/stride)*cols+Math.floor(i/stride);
    const fx=i%stride/stride,fy=j%stride/stride;
    const field=n=>mix(mix(lattice[k][n],lattice[k+1][n],fx),mix(lattice[k+cols][n],lattice[k+cols+1][n],fx),fy);
    const land=field(0),relief=field(1),woods=field(2),seen=field(3);
    const folds=Math.sin(x*.017+y*.011+1.8*Math.sin(y*.029))+.5*Math.sin(x*.038-y*.031);
    const fleck=Math.sin(x*.15-y*.08)*Math.sin(y*.12+x*.04);
    const ridge=relief*(folds*12+fleck*2.5);
    const contour=Math.max(0,1-Math.abs(Math.sin(folds*5.6))*6)*relief;
    const shelf=clamp((land-.17)*2.4);
    const swell=Math.sin(y*.19+.85*Math.sin(x*.058)+x*.025);
    const whitecap=swell>.91 && Math.sin(x*.095+y*.043)>.22 ? 12:0;
    const landInk=clamp((land+folds*.023-.46)/.10);
    const beach=clamp(1-Math.abs(land-.54)*7.0);
    const foam=clamp(1-Math.abs(land+folds*.023-.468)*48);
    const texture=1.4*fleck+3.4*Math.sin(x*.005-y*.014);
    const landColor=[177-42*woods+ridge,181-15*woods+ridge,127-21*woods+ridge*.70];
    const water=[48+47*shelf+whitecap,119+38*shelf+whitecap,136+19*shelf+whitecap*.72];
    const index=(j*width+i)*4;
    for(let n=0;n<3;n++){
      const color=mix(water[n],mix(landColor[n],[209,194,150][n],beach),landInk)+texture+(foam*34-contour*12);
      pixels.data[index+n]=mix([166,179,166][n]+texture*.58,color,seen*.88);
    }
    pixels.data[index+3]=255;
  }
  g.putImageData(pixels,0,0);
  const resolution=Math.min(1.3,Math.sqrt(1_300_000/(rect.width*rect.height)));
  const painted=paintedCanvas(Math.ceil(rect.width*resolution),Math.ceil(rect.height*resolution));
  const ink=painted.getContext('2d');
  ink.drawImage(canvas,0,0,painted.width,painted.height);
  ink.scale(painted.width/rect.width,painted.height/rect.height);ink.translate(-rect.left,-rect.top);
  const localFields=(x,y)=>{
    const u=(x-rect.left)/(step*stride),v=(y-rect.top)/(step*stride);
    const k=Math.floor(v)*cols+Math.floor(u),fx=u%1,fy=v%1;
    return lattice[k].map((_,n)=>mix(mix(lattice[k][n],lattice[k+1][n],fx),mix(lattice[k+cols][n],lattice[k+cols+1][n],fx),fy));
  };
  printDetails(ink,rect,hasPlayable,localFields);
  return typeof painted.transferToImageBitmap==='function'?painted.transferToImageBitmap():painted;
}
