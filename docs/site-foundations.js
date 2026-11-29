import {W,H,dX,dY,pos} from './hex-survey.js';
import {NATURAL_WONDERS} from './natural-wonders.js';

const footprint=dX.map((x,i)=>[x,dY[i]]);
const materials={
  plains:'#b7ad76',forest:'#897e5b',hills:'#ac9e70',mountains:'#9a9785',
  urban:'#aca596',coast:'#cfbb92',ocean:'#397e8b',river:'#a4ac83',lake:'#4d8990'
};

function trace(g,points) {
  g.beginPath();g.moveTo(...points[0]);
  for(let i=1;i<points.length;i++)g.lineTo(...points[i]);
}
function face(g,points,color) {
  trace(g,points);g.closePath();g.fillStyle=color;g.fill();
}
function seam(g,points,color,width=1) {
  trace(g,points);g.strokeStyle=color;g.lineWidth=width;g.stroke();
}

function field(g,shift) {
  // Two plots meet at an oblique access lane; the planted strips follow the land.
  face(g,[[-40,-21],[5,-38],[33,-22],[-38,13]],'#b9aa69');
  face(g,[[-40,17],[38,-18],[39,2],[-22,35]],'#a99b65');
  for(let row=-4;row<5;row++){
    const y=row*7+shift;
    seam(g,[[-41,y+17],[0,y-2],[41,y-21]],'#8b8052',1.25);
    seam(g,[[-41,y+18.4],[0,y-.6],[41,y-19.6]],'#d7c990',1);
  }
  face(g,[[-40,13],[34,-21],[38,-20],[-38,17]],'#dbca98');
  seam(g,[[-35,21],[-6,35],[25,22]],'#a39b67',2);
}

function grassland(g,shift) {
  // A gravel approach opens through a grass verge; crop rows belong to farms.
  face(g,[[-37,-12],[-24,-23],[4,-31],[21,-24],[34,-7],[32,10],[15,22],[-4,25],[-25,16],[-36,9]],'#c3b286');
  face(g,[[9,11],[21,9],[38,16],[38,23],[19,17]],'#cfbc90');
  seam(g,[[-35,9],[-25,16],[-4,25],[7,23]],'#918858',1.45);
  for(const [x,y] of [[-30,-14],[-27,17],[-15,27],[0,31],[30,-13]]){
    seam(g,[[x-2,y-2],[x,y],[x+1,y-3-shift*.22]],'#858454',1.25);
    seam(g,[[x+1.5,y-1],[x+3.2,y-2.5]],'#d2c185',.9);
  }
}

function forest(g,shift) {
  // The clearing exposes earth; a bolted timber crib retains the downhill edge.
  face(g,[[-35,3],[-32,-22],[0,-36],[31,-19],[32,5],[7,25],[-10,26]],'#aaa17a');
  face(g,[[-36,11],[-28,18],[4,27],[35,8],[38,17],[4,38],[-35,22]],'#635c46');
  for(const y of [0,3.4,6.8]){
    seam(g,[[-37,12+y],[-11,23+y],[4,28+y],[38,9+y]],'#a58b61',2.6);
    seam(g,[[-37,11.3+y],[-11,22.3+y],[4,27.3+y],[38,8.3+y]],'#c1a778',.65);
  }
  for(const [x,y] of [[-29,15],[-14,21],[2,27],[16,20],[31,12]]){
    seam(g,[[x,y],[x-1,y+7]],'#504a3a',2.5);
    seam(g,[[x-.5,y],[x-1.5,y+6]],'#b19e77',.82);
  }
  for(const [x,y] of [[-27,-10],[25,7]]){
    face(g,[[x-3,y-1],[x+3,y-1],[x+2.5,y+1.6],[x-2,y+2]],'#6b6047');
    face(g,[[x-3,y-1],[x-1,y-2.2],[x+2.6,y-1.8],[x+3,y-.5],[x,y+.3]],'#beac80');
  }
  for(let i=0;i<6;i++){
    const x=-29+i*11,y=(i%3-1)*5+shift;
    seam(g,[[x,y],[x+5,y-2]],'#736a51',.8);
  }
}

function hillside(g) {
  // Broad, planted terraces follow a curved contour instead of flat paving.
  face(g,[[-40,-26],[6,-40],[39,-20],[38,0],[9,14],[-17,14],[-39,5]],'#b4b283');
  face(g,[[-39,4],[-17,13],[9,13],[38,-1],[38,6],[11,20],[-16,20],[-38,11]],'#827c5b');
  seam(g,[[-36,5],[-17,13],[9,13],[36,0]],'#d9cd99',1.7);
  face(g,[[-37,11],[-16,20],[11,20],[37,6],[39,11],[8,30],[-9,30],[-38,18]],'#b6a979');
  face(g,[[-38,17],[-9,28],[7,28],[38,10],[37,18],[8,37],[-8,37],[-37,23]],'#8a7c5b');
  seam(g,[[-35,17],[-9,28],[7,28],[35,12]],'#d8c696',1.55);
  // Two grassy benches wrap behind the building pad. The upper slope stays
  // visible in silhouette above even the widest quarry or industrial works.
  const rearContour=offset=>{
    g.moveTo(-39,-2+offset);
    g.bezierCurveTo(-30,-5+offset,-28,-18+offset,-15,-22+offset);
    g.bezierCurveTo(-2,-26+offset,8,-18+offset,19,-22+offset);
    g.bezierCurveTo(26,-25+offset,32,-25+offset,39,-23+offset);
  };
  const upperBank=(offset,fill)=>{
    g.beginPath();rearContour(offset);
    g.lineTo(40,-42);g.lineTo(-40,-42);g.closePath();
    g.fillStyle=fill;g.fill();
  };
  upperBank(5.5,'#75805c');
  upperBank(0,'#99a16f');
  g.beginPath();rearContour(0);g.strokeStyle='#c9c88b';g.lineWidth=1.35;g.stroke();
  for(const [x,y] of [[-28,-15],[-13,-27],[4,-28],[17,-26]]){
    seam(g,[[x-1.5,y-1],[x,y+.2],[x+.8,y-2.1]],'#838d60',.95);
  }
  // The lower bench emerges at the side of the level pad.
  g.beginPath();g.moveTo(-38,10);g.bezierCurveTo(-28,8,-26,-3,-15,-7);
  g.bezierCurveTo(-10,-9,-5,-9,0,-9);
  g.bezierCurveTo(-9,-7,-16,-3,-21,2);
  g.bezierCurveTo(-27,9,-32,15,-38,15);g.closePath();g.fillStyle='#87895f';g.fill();
  g.beginPath();g.moveTo(-38,10);g.bezierCurveTo(-28,8,-26,-3,-15,-7);
  g.strokeStyle='#cec38a';g.lineWidth=1.2;g.stroke();
  for(const [x,y] of [[-24,11],[-7,14],[15,11],[28,5],[-20,25],[2,30],[20,22]])
    seam(g,[[x,y],[x+1,y+4]],'#655f50',.8);
}

function rockCut(g,shift) {
  // A level rock-cut pad above two exposed, jointed courses of bedrock.
  face(g,[[-37,-15],[-2,-35],[30,-20],[35,0],[20,14],[-1,23],[-24,16],[-35,7]],'#b6b4a4');
  face(g,[[-36,7],[-22,15],[-1,22],[19,13],[36,-1],[36,11],[18,23],[-1,31],[-23,23],[-36,15]],'#74796c');
  face(g,[[-36,14],[-23,23],[-1,31],[19,22],[37,9],[37,17],[3,38],[-9,36],[-36,22]],'#8f8a78');
  seam(g,[[-35,6],[-22,14],[-1,22],[19,13],[35,0]],'#ded7bf',1.8);
  seam(g,[[-35,15],[-22,23],[-1,30],[19,21],[35,10]],'#beb8a2',1.12);
  for(const [x,y] of [[-29,11],[-16,18],[-5,21],[8,18],[24,10],[31,5]]){
    seam(g,[[x,y],[x-1,y+2],[x+2,y+6]],'#555d56',.96);
    seam(g,[[x-3,y+9],[x-5,y+12]],'#686c60',.86);
  }
  for(const [x,y] of [[-26,-8],[12,-17],[25,-3],[-11,9]]){
    seam(g,[[x-3,y],[x+shift,y+1],[x+5,y-2]],'#939585',.85);
  }
}

function cityPaving(g,shift) {
  // Staggered pavers and the curb show a hard, level surface at street scale.
  for(let row=-5;row<=5;row++){
    const y=row*8+shift;
    seam(g,[[-39,y+12],[39,y-12]],'#918d82',.85);
    for(let x=-29+(row&1)*8;x<36;x+=18){
      const sy=y-x*24/78;
      seam(g,[[x,sy],[x+5,sy+6.45]],'#948f84',.8);
    }
  }
  face(g,[[-38,12],[-1,30],[38,10],[38,16],[-1,36],[-38,18]],'#827f72');
  seam(g,[[-35,13],[-1,30],[35,12]],'#d6cbb3',1.7);
  for(const [x,y] of [[-27,17],[-15,23],[-4,28],[9,25],[21,19],[31,14]])
    seam(g,[[x,y],[x,y+3.4]],'#606860',.85);
}

function shore(g,shift) {
  // Rubble armoring sits between a sandy apron and the narrow tideline.
  face(g,[[-38,13],[-17,18],[3,21],[24,10],[38,7],[40,26],[-4,40],[-39,28]],'#a69f7e');
  face(g,[[-38,22],[-17,24],[4,27],[24,17],[38,12],[39,28],[1,40],[-38,28]],'#6b9993');
  seam(g,[[-34,22],[-18,24],[3,27],[25,16],[36,14]],'#e2d9b2',1.65);
  for(const [x,y,w] of [[-28,17,6],[-19,19,5],[-10,20,7],[-1,22,5],[8,19,6],[16,15,5],[25,12,6],[32,10,4]]){
    face(g,[[x-w/2,y],[x-1,y-2.4],[x+w/2,y-1.5],[x+w/2+1,y+1],[x,y+2]],'#868b78');
    seam(g,[[x-w/2,y],[x-1,y-2.4],[x+w/2,y-1.5]],'#c6c1a1',.85);
  }
  for(const [x,y] of [[-22,-8],[11,-22],[23,-5],[-5,6]]){
    seam(g,[[x,y],[x+3,y+.6],[x+7+shift,y-.4]],'#b5a57e',.8);
  }
}
function water(g,shift,river) {
  for(let band=-2;band<=2;band++){
    const y=band*11+shift;
    seam(g,[[-34,y+3],[-23,y+1],[-12,y+2]],'#85b8ad',1);
    seam(g,[[5,y+7],[15,y+5],[30,y+6]],'#72a89f',1.15);
  }
  if(river)return; // Keep the navigable channel open around river works.
  // Tied groups of timber piles leave water visible between waterfront structures.
  for(const [x,y] of [[-24,10],[16,20],[25,-10]]){
    seam(g,[[x-3,y+3],[x+1,y+3],[x+3,y+2]],'#a0c6b8',.8);
    face(g,[[x-1.6,y+1.5],[x+1.8,y],[x+1.8,y-3.5],[x-1.6,y-2.5]],'#675f48');
    face(g,[[x-1.6,y-2.5],[x,y-3.8],[x+2,y-3.3],[x+.5,y-2]],'#c9b890');
  }
}

function floodplain(g,shift) {
  // The survey's curved river and bridges are overprinted at their exact positions.
  // Its exposed banks show fine alluvium with low grasses rather than buildings.
  face(g,[[-38,-18],[-9,-28],[9,-26],[34,-17],[23,-8],[-7,-16],[-38,-5]],'#b1b48b');
  for(const [x,y] of [[-28,11],[-17,-21],[-5,27],[18,-17],[26,13]]){
    seam(g,[[x-5,y+1],[x,y],[x+5,y+.5]],'#899a77',1);
    seam(g,[[x-1,y],[x-2,y-3],[x,y-.3],[x+1.8,y-2.8-shift*.2]],'#788a60',.78);
  }
}
function wildGround(g,terrain,shift) {
  // A discovered natural feature retains an unworked surface around its model.
  if(terrain==='ocean'||terrain==='lake'){water(g,shift,true);return;}
  if(terrain==='river'){floodplain(g,shift);return;}
  if(terrain==='coast'){shore(g,shift);return;}
  const rock=terrain==='mountains'||terrain==='hills';
  const earth=rock?'#938d77':terrain==='forest'?'#7d8664':'#a29f75';
  const sun=rock?'#c2ba9d':'#b6b18a';
  face(g,[[-39,5],[-20,12],[-3,9],[18,-1],[39,-5],[37,8],[17,10],[-5,22],[-22,22],[-38,17]],earth);
  seam(g,[[-35,14],[-23,18],[-5,17],[4,14]],sun,1.15);
  for(const [x,y] of [[-23,-15],[18,-20],[25,10],[-11,26]]){
    seam(g,[[x-4,y+1],[x,y-1],[x+3+shift,y-.5]],sun,.9);
    if(!rock)seam(g,[[x+1,y],[x-.6,y-3],[x+1,y-.5],[x+2.8,y-3.7]],'#747b5b',.95);
  }
}

// Foundations belong to the ground plane. Mask every pixel of the occupied
// hex first; all material marks are clipped before upright models are drawn.
export function drawSiteFoundation(g,tile,siteKind) {
  const terrain=tile.waterway || tile.terrain;
  const [x,y]=pos(tile.q,tile.r);
  const shift=((tile.q*11+tile.r*7)%5)-2;
  g.save();g.translate(x,y);
  trace(g,footprint);g.closePath();g.clip();
  g.fillStyle=materials[terrain] || materials.plains;g.fillRect(-W/2,-H/2,W,H);
  g.lineCap='round';g.lineJoin='round';
  if(Object.hasOwn(NATURAL_WONDERS,siteKind))wildGround(g,terrain,shift);
  else switch(terrain){
    case 'forest': forest(g,shift);break;
    case 'hills': hillside(g);break;
    case 'mountains': rockCut(g,shift);break;
    case 'urban': cityPaving(g,shift);break;
    case 'coast': shore(g,shift);break;
    case 'river': floodplain(g,shift);break;
    case 'ocean':case 'lake': water(g,shift,false);break;
    default:
      if(siteKind==='farm' || siteKind==='orchard')field(g,shift);
      else grassland(g,shift);
  }
  g.restore();
}

// A neighboring roof, canopy or painted road can extend across a tile edge.
// Keep the underlying terrain color, but stencil such scenery out of every site.
export function clipUnoccupiedScenery(g,known,clearedTiles,left,top,width,height) {
  if(!clearedTiles?.size)return;
  let hasCutouts=false;
  for(const id of clearedTiles){
    const tile=known.get(id);
    if(!tile)continue;
    if(!hasCutouts){
      g.beginPath();g.rect(left,top,width,height);hasCutouts=true;
    }
    const [x,y]=pos(tile.q,tile.r);
    g.moveTo(x+footprint[0][0],y+footprint[0][1]);
    for(let i=1;i<footprint.length;i++)g.lineTo(x+footprint[i][0],y+footprint[i][1]);
    g.closePath();
  }
  if(hasCutouts)g.clip('evenodd');
}
