import {createMinimap} from './minimap.js';
import {unitMapModel} from './embarkation-ui.js';
import {unitRank,militaryTraining,promotionOffer} from './combat-training.js';
import {attackMode,witnessedMode} from './attack-mode.js';
import {landscapeMotion,onMapResolutionChange,standardMapResolution} from './map-resolution.js';
import {paintCitySiteBoundary,updateCitySiteBoundary} from './city-site-boundary.js';
import {CIVILIZATIONS} from './civilizations.js';
import {paintCampaignLens} from './campaign-lenses.js';
import {inkTidalShelves,shorelineMask,tidalShelf,inkWaterways,inkRiverBridge,waterCaptions} from './water-chart.js';
import {battleMarkers,paintBattleReport} from './battle-overlay.js';
import {boxesOverlap,cityFont,cityLabelAt,paintCityLabels,planCityLabels} from './city-labels.js';
import {NATURAL_WONDERS} from './natural-wonders.js';
import {SCENIC_WORKS} from './scenic-works.js';
import {drawTileImprovement,drawNaturalSite,drawSurveyStation} from './district-art.js';
import {drawCityBuilding} from './city-building-art.js';
import {drawSiteFoundation,clipUnoccupiedScenery} from './site-foundations.js';
import {atlasSites,atlasFoundationKind} from './atlas-sites.js';
import {W,H,ROW,dX,dY,pos,idFor,adjacent,chartHit,chartExtent,chartFrame,paintChartMargin,inkChartFrame,chartMesh,inkHexGrid,regionOverviewZoom,chartViewport,atlasRasterLayout} from './hex-survey.js';
import {politicalPaths, inkPolitics} from './political-borders.js';
import {drawResource} from './resource-art.js';
import {resourceMarkers,paintResourceMarkers,resourceMarkerAt} from './resource-markers.js';
import {drawCampus} from './campus-art.js';
import {WONDERS,CIVIL_WONDERS} from './wonders.js';
import {getLanguage,translate} from './i18n.js';
import {geographicSurvey,geographicLayout,surveyedBox,clearOfMapSymbols,cartographicFont} from './cartographic-names.js';
import {createAtlasScene,armySilhouette,armyHit} from './atlas-scene.js';
import {createMeshRenderer,projectMeshPoint} from './scene-mesh.js';
import {surroundExtent,perimeterTiles,scenicFringe,chartedScenery,mistBanks,paintMist,paintScenicDistrict,exteriorPath} from './chart-surround.js';
import {cameraProject,cameraUnproject,centeredCamera,zoomedCamera,pannedCamera,mapFitZoom,cameraGroundBounds,minMapTilt,maxMapTilt,normalizeMapTilt,normalizeMapBearing} from './map-camera.js';
/* Illustrated, pointy-top, odd-row-offset California campaign maps. */
const places = {
  griffith: 'Griffith Observatory', hollywood: 'Hollywood', pier: 'Santa Monica',
  downtown: 'Downtown LA', westwood: 'Westwood', rosebowl: 'Rose Bowl', airport: 'LAX'
};
export function getAtlasPlace(tile, holding, site) {
  if(site && !['nature','campus','facility'].includes(site.kind))return null;
  const nature=NATURAL_WONDERS[site ? (site.kind==='nature' && site.item) : holding?.naturalWonder];
  if(nature)return {name:nature.name,landmark:null};
  const campus=WONDERS[site ? (site.kind==='campus' && site.item) : holding?.wonder];
  if(campus) return {name:campus.name, landmark:null};
  const facility=site ? (site.kind==='facility' && site.item) : holding?.facility;
  const scenic=SCENIC_WORKS[facility] || CIVIL_WONDERS[facility];
  if(scenic) return {name:scenic.name,landmark:null};
  if(!tile.landmark || site || holding?.improvement || holding?.facility || holding?.fieldStation) return null;
  const name=tile.landmark==='studios' ? 'Burbank' : places[tile.landmark] || tile.name;
  return {name,landmark:tile.landmark};
}
function noise(q, r, salt=0) {
  let a = Math.imul((q | 0) + 973, 0x1f123bb5) ^ Math.imul((r | 0) + 191, 0x5f356495) ^ Math.imul(salt | 0, 0x2af1d57d);
  a = Math.imul(a ^ (a >>> 16), 0x45d9f3b);
  return ((a ^ (a >>> 16)) >>> 0) / 4294967296;
}
function generator(q,r,salt=0) {
  let n = Math.floor(noise(q,r,salt) * 4294967295);
  return () => { n = (Math.imul(n, 1664525) + 1013904223) >>> 0; return n / 4294967296; };
}
function hexPath(q,r) {
  const [x,y] = pos(q,r), p = new Path2D();
  for (let k=0;k<6;k++) k ? p.lineTo(x+dX[k], y+dY[k]) : p.moveTo(x+dX[k], y+dY[k]);
  p.closePath(); return p;
}
function line(g, pts, color, width=1) {
  g.beginPath(); g.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2) g.lineTo(pts[i],pts[i+1]);
  g.strokeStyle=color; g.lineWidth=width; g.stroke();
}
function poly(g, pts, fill, edge='', width=.65) {
  g.beginPath(); g.moveTo(pts[0],pts[1]);
  for(let i=2;i<pts.length;i+=2) g.lineTo(pts[i],pts[i+1]);
  g.closePath(); g.fillStyle=fill; g.fill();
  if(edge){g.strokeStyle=edge;g.lineWidth=width;g.stroke();}
}
function ellipse(g,x,y,rx,ry,fill) {
  g.beginPath();g.ellipse(x,y,rx,ry,0,0,Math.PI*2);g.fillStyle=fill;g.fill();
}
// Geometry lies on the tilted ground; pieces and their flags stand upright.
function upright(g,x,y,pitch,paint) {
  g.save();g.translate(x,y);g.scale(1,1/(pitch||1));g.translate(-x,-y);
  paint();g.restore();
}
function conifer(g,x,y,s,variant=0) {
  g.save();g.translate(x,y);g.scale(s,s);
  ellipse(g,1.5,.6,3.8,1.2,'#172f335d');
  line(g,[0,0,0,-5],'#574c3c',1.1);
  const f=variant?'#3c6651':'#285447',l=variant?'#87a17c':'#789874';
  poly(g,[-3.8,-2.5,-1.7,-5.4,-3,-5.1,-.9,-8.1,-1.8,-8,0,-12.4,2,-8,1,-8,3,-5.3,1.8,-5.4,3.9,-2.5,0,-1.1],f,'#30483e',.42);
  poly(g,[-3.8,-2.5,-1.7,-5.4,-3,-5.1,-.9,-8.1,-1.8,-8,0,-12.4,.1,-3.1],l);
  g.restore();
}
function palm(g,x,y,s) {
  g.save();g.translate(x,y);g.scale(s,s);
  line(g,[.4,0,-.3,-4,-.4,-8], '#544b39',1);
  const top=-8;const a=['#45644b','#435e46','#57734f','#6b8560','#3d5845'];
  for(let i=0;i<5;i++){
    const dx=[-5,-3,.3,3.2,4.8][i],dy=[.3,-1.1,-3,-1,.7][i];
    g.beginPath();g.moveTo(-.4,top);g.quadraticCurveTo(dx*.67,top+dy-2.5,dx,top+dy+1.5);g.quadraticCurveTo(dx*.52,top+dy-.6,-.4,top+.2);g.fillStyle=a[i];g.fill();
  }g.restore();
}
function shrub(g,x,y,s,olive=false) {
  ellipse(g,x+.4*s,y+.6*s,3.2*s,1.4*s,'#293f3a52');
  ellipse(g,x,y-1*s,2.8*s,1.9*s,olive?'#606b4b':'#526d50');
  ellipse(g,x-.75*s,y-1.7*s,1.7*s,1*s,olive?'#89905e':'#84916a');
}
function town(g,x,y,w,d,h,tone,windows=false) {
  const l=w*.45, r=d*.45;
  const roof=['#cdad90','#c6b99e','#aaaab1','#c8a584','#a5acb1','#c3a4a0'][tone];
  const left=['#8f795f','#908b72','#777c7e','#968674','#707a7e','#8f8178'][tone];
  const right=['#615c51','#676a61','#5c636b','#716454','#555e65','#746558'][tone];
  poly(g,[x-w,y-l,x,y,x+d,y-r,x+d,y-r-h,x-w,y-l-h],right,'#414d4780',.55);
  poly(g,[x-w,y-l,x,y,x,y-h,x-w,y-l-h],left,'#50534980',.45);
  poly(g,[x-w,y-l-h,x-w+d,y-l-r-h,x+d,y-r-h,x,y-h],roof,'#5c60524a',.45);
  line(g,[x-w,y-l-h,x,y-h,x+d,y-r-h], '#e2c8a488',.45);
  if(windows && h>4){for(let j=2;j<h-1;j+=2.7) {line(g,[x-w*.82,y-l*.82-j,x-w*.22,y-l*.22-j], '#cfc5a588',.52);line(g,[x+d*.22,y-r*.22-j,x+d*.8,y-r*.8-j],'#becbd179',.5);}}
}
function seaBoat(g,x,y,s) {
  g.save();g.translate(x,y);g.scale(s,s);
  line(g,[-13,5,-5,5.2,4,3.7,12,1.7], '#82b4b77c',.75);
  poly(g,[-7,1,7,-1,4,2,-3,3.1], '#b5b2a1','#3a5861',.6);
  line(g,[.2,.2,-.4,-12], '#bdb7a3',.8);
  poly(g,[-.7,-11,-.7,-1.1,-6.4,.2], '#c8c3a9');
  poly(g,[.4,-9.2,4.8,-1.8,.6,-.7], '#939e98');
  g.restore();
}
const terrainPigment={
  ocean:[80,146,153],coast:[217,192,137],plains:[166,177,121],
  urban:[189,152,118],forest:[104,145,102],hills:[159,161,110],mountains:[151,143,111]
};

function nearTile(geo,x,y) {
  const r=Math.round((y-H*.5)/ROW),q=Math.round((x-W*.5)/W-(r&1)*.5);
  let closest=geo.get(idFor(q,r)),best=Infinity;
  for(let j=r-1;j<=r+1;j++){
    const a=Math.round((x-W*.5)/W-(j&1)*.5),t=geo.get(idFor(a,j));if(!t)continue;
    const [px,py]=pos(a,j),d=(x-px)**2+((y-py)*1.08)**2;
    if(d<best){closest=t;best=d;}
  }return closest;
}
function valueNoise(x,y,step,seed) {
  const px=x/step,py=y/step,ix=Math.floor(px),iy=Math.floor(py);
  let ax=px-ix,ay=py-iy;ax=ax*ax*(3-2*ax);ay=ay*ay*(3-2*ay);
  const a=noise(ix,iy,seed),b=noise(ix+1,iy,seed),c=noise(ix,iy+1,seed),d=noise(ix+1,iy+1,seed);
  return (a+(b-a)*ax)*(1-ay)+(c+(d-c)*ax)*ay;
}
function naturalShore(y){
  const r=(y-H/2)/ROW;
  const ys=[-4,2.75,3.6,4.1,4.7,5.1,5.55,6,6.25,6.52,6.9,7.15,7.5,8.15,8.65,9.1,9.5,10.2,11,12.4,16];
  const xs=[-235,-122,-85,-2,12,67,93,159,185,224,283,287,320,328,358,368,385,411,458,483,628];
  let i=0;while(i<ys.length-2&&ys[i+1]<r)i++;
  const z=Math.min(1,Math.max(0,(r-ys[i])/(ys[i+1]-ys[i]))),d=xs[i+1]-xs[i];
  const slope0=(xs[i+1]-xs[Math.max(0,i-1)])/(ys[i+1]-ys[Math.max(0,i-1)]||1),
    slope1=(xs[Math.min(xs.length-1,i+2)]-xs[i])/(ys[Math.min(ys.length-1,i+2)]-ys[i]||1);
  const curve=xs[i]+(z*z*(3-2*z))*d+z*(1-z)*(1-z)*slope0*(ys[i+1]-ys[i])-z*z*(1-z)*slope1*(ys[i+1]-ys[i]);
  return curve+2.5*Math.sin(y*.077)+1.9*Math.sin(y*.135);
}
function blendRGB(a,b,k){return a.map((v,i)=>v+(b[i]-v)*k);}
function rangeValue(v,a,b){let z=Math.max(0,Math.min(1,(v-a)/(b-a)));return z*z*(3-2*z);}
// Interpolate the land mask between neighboring hex centers. Waterways and islands
// keep the same playable centers as the rules, with soft shores between them.
function regionalShore(geo) {
  const mask=[];
  for(const {q,r,terrain} of geo.values())(mask[r+4]||=[])[q+4]=terrain==='ocean'?-1:1;
  function rowMask(x,r) {
    const q=(x-W/2)/W-(r&1)*.5, left=Math.floor(q);
    const values=mask[r+4],a=values?.[left+4]??1,b=values?.[left+5]??a;
    return a+(b-a)*(q-left);
  }
  return (x,y)=>{
    const r=(y-H/2)/ROW,top=Math.floor(r);
    const a=rowMask(x,top),b=rowMask(x,top+1);
    return (a+(b-a)*(r-top))*53 + 2.3*Math.sin(x*.058+y*.031)+1.2*Math.sin(y*.081);
  };
}
function terrainGround(geo,shore,{width:worldW,height:worldH,margin,terrainStep:step}){
  const w=Math.ceil((worldW+margin*2)/step),h=Math.ceil((worldH+margin*2)/step);
  const c=document.createElement('canvas');c.width=w;c.height=h;const g=c.getContext('2d'),pixels=g.createImageData(w,h),data=pixels.data;
  const sin=Math.sin, samples=[];
  for(const tile of geo.values())(samples[tile.r+4]||=[])[tile.q+4]=tile;
  for(let row=0;row<h;row++){
    const y=row*step-margin;
    for(let col=0;col<w;col++){
      const x=col*step-margin,dx=shore(x,y),r0=Math.round((y-H/2)/ROW),current=[0,0,0];
      let total=0,high=0,woods=0,urban=0;
      for(let r=r0-1;r<=r0+1;r++){
        const yy=H/2+r*ROW,q0=Math.round((x-W/2)/W-(r&1)*.5);
        for(let q=q0-1;q<=q0+1;q++){
          const t=samples[r+4]?.[q+4];if(!t||t.terrain==='ocean')continue;
          const xx=W/2+(q+(r&1)*.5)*W,dd=(x-xx)**2+((y-yy)*1.09)**2;
          const w0=Math.max(0,1-dd/6350)**2.3;if(!w0)continue;
          const p=terrainPigment[t.terrain]||terrainPigment.plains;
          for(let i=0;i<3;i++)current[i]+=p[i]*w0;
          if(t.terrain==='mountains'||t.terrain==='hills')high+=w0*(t.terrain==='hills'?.62:1);
          if(t.terrain==='forest')woods+=w0;
          if(t.terrain==='urban')urban+=w0;
          total+=w0;
        }
      }
      let p=total?current.map(v=>v/total):[187,182,141];
      const n=valueNoise(x,y,55,1)-.5, n2=valueNoise(x+20,y-6,15,2)-.5,
        n3=valueNoise(x-7,y,122,3)-.5, detail=noise(col,row,46)-.5;
      const h0=total?high/total:0, w0=total?woods/total:0, u0=total?urban/total:0;
      const spine=sin(x*.023+y*.043+n*3+n3*5)+.66*sin(x*.043-y*.039+n3*4);
      const relief=spine*h0*11;
      let light=n*16+n2*7+n3*11+detail*3.7+relief;
      p[0]+=light+u0*5-w0*3;p[1]+=light+n*7;p[2]+=light*.84;
      if(dx<27){
        const deep=[22,85,111],middle=[53,136,149],shallows=[128,186,166],sand=[227,210,158];
        const water=blendRGB(blendRGB(deep,middle,rangeValue(dx,-340,-36)),shallows,rangeValue(dx,-86,1));
        for(let i=0;i<3;i++)water[i]+=(n*9+n2*3.5+n3*10+detail*2);
        p=dx<0?water:blendRGB(sand,p,rangeValue(dx,3,27));
      }
      const k=(row*w+col)*4;
      data[k]=p[0];data[k+1]=p[1];data[k+2]=p[2];data[k+3]=255;
    }
  }
  g.putImageData(pixels,0,0);return c;
}
function parkTree(g,x,y,s,v=0){
  g.save();g.translate(x,y);g.scale(s,s);
  ellipse(g,2,.6,4.7,1.55,'#495b4565');line(g,[0,.2,-.1,-4.8],'#706749',1.05);
  ellipse(g,.2,-5.1,4.0,4.3,v?'#5c795d':'#537b61');ellipse(g,-1.15,-6.4,3.15,3.05,v?'#87a171':'#8ba675');
  ellipse(g,-1.9,-7.3,1.85,1.4,'#b0bf8c');g.restore();
}
function house(g,x,y,w,d,h,tone,roof=true){
  const roofPalette=['#c27759','#c79d76','#c88967','#d5b68a','#9d9c91','#a99486'];
  const topPalette=['#e6d0a7','#dbc8ac','#ccb99a','#c4b7a1','#d8bfa0','#ccbcac'];
  const leftPalette=['#dcc09e','#d7b59b','#d0c6a7','#d5c5a7','#c4b5a3','#c5b4a5'];
  const rightPalette=['#a68974','#a79080','#a5a48d','#a9987f','#939787','#9b8a7b'];
  const xx=x,yy=y;const a=w*.36,b=d*.36;
  poly(g,[xx-w,yy-a,xx,yy,xx+d,yy-b,xx+d,yy-b-h,xx-w,yy-a-h],rightPalette[tone]);
  poly(g,[xx-w,yy-a,xx,yy,xx,yy-h,xx-w,yy-a-h],leftPalette[tone]);
  if(roof){
    const roofH=Math.max(1.7,Math.min(3.7,w*.4)),y0=yy-h;
    poly(g,[xx-w-.5,y0-a,xx-w+d*.5,y0-a-b*.5-roofH,xx+d*.5,y0-b*.5-roofH,xx,y0+.6],roofPalette[tone]);
    poly(g,[xx,y0+.6,xx+d*.5,y0-b*.5-roofH,xx+d+.4,y0-b],topPalette[tone]);
    line(g,[xx-w-.4,y0-a,xx,y0+.55], '#746e586b',.65);
  }else{
    poly(g,[xx-w,yy-a-h,xx-w+d,yy-a-b-h,xx+d,yy-b-h,xx,yy-h],topPalette[tone]);
    line(g,[xx-w,yy-a-h,xx,yy-h,xx+d,yy-b-h], '#f6e2bd',.64);
  }
  if(w>4.6&&h>3.8){
    line(g,[xx-w*.72,yy-a*.72-h*.56,xx-w*.37,yy-a*.37-h*.56],'#8e8c76',.85);
    line(g,[xx+d*.27,yy-b*.27-h*.53,xx+d*.64,yy-b*.64-h*.53], '#77877e',.8);
  }
}
function coastPath(shift,worldH) {
  const p=new Path2D();
  for(let y=-190;y<=worldH+190;y+=3){const x=naturalShore(y)+shift+(shift?Math.sin(y*.057+shift*.15)*1.3:0);if(y===-190)p.moveTo(x,y);else p.lineTo(x,y);}
  return p;
}
function bezierRoute(g,coords,colors) {
  const posFloat=(q,r)=>{
    const lo=Math.floor(r),f=r-lo;
    const offset=((lo&1)*(1-f)+((lo+1)&1)*f)*.5;
    return [W*.5+(q+offset)*W,H*.5+r*ROW];
  };
  const pts=coords.map(([q,r])=>posFloat(q,r)),p=new Path2D();p.moveTo(...pts[0]);
  for(let i=1;i<pts.length-1;i++){const [a,b]=pts[i],[c,d]=pts[i+1];p.quadraticCurveTo(a,b,(a+c)/2,(b+d)/2);}
  p.lineTo(...pts.at(-1));for(const [color,width] of colors){g.strokeStyle=color;g.lineWidth=width;g.stroke(p);}
  return p;
}
function roadNetwork(g, historic){
  g.save();g.lineJoin='round';g.lineCap='round';
  const highways=[
    [[3.72,7.13],[4.62,7.6],[5.81,7.85],[7.1,7.82],[8.61,7.35],[9.43,7.55],[10.69,7.94],[11.73,7.76],[12.67,7.23],[14.9,7.6],[17.5,6.8]],
    [[-1,2.38],[2.4,2.65],[4,2.77],[6.4,2.94],[7.48,3.25],[7.77,3.61],[8.73,3.85],[9.46,4.71],[10.27,5.35],[10.96,6.11],[11.51,6.87],[12.15,7.46],[13.18,8.29],[14.19,9.66],[15.75,11.05],[17.68,12.5]],
    [[4.66,13.2],[6.38,11.73],[6.55,10.73],[6.7,9.82],[6.43,8.58],[6.31,7.5],[6.18,6.53],[6.22,5.59],[6.60,4.55],[6.38,3.46],[6.85,2.69],[6.70,1.57],[6.02,-1.8]],
    [[9.7,13.5],[10.62,11.5],[10.55,10.1],[10.82,9.1],[10.86,8.2],[11.17,7.6],[11.71,6.94],[12.3,5.99],[13.06,5.05],[13.92,4.5],[14.75,3.85],[15.44,3.35],[17.1,1.67]]
  ];
  for(const highway of highways)bezierRoute(g,highway,[['#7d7b6390',5.2],['#efe0b9',3.8],['#c7b48d',.82]]);
  // The LA River and its greenbelt curve through the central basin.
  const river=[[6.3,2.55],[7.45,2.72],[8.42,2.86],[9.4,3.00],[10.02,3.15],[10.71,3.45],[11.37,3.43],[11.92,3.83],[12.06,4.49],[11.89,5.12],[11.67,5.87],[11.86,6.56],[11.9,7.17],[12.22,7.83],[12.36,8.5],[12.47,9.47],[13.0,10.22],[13.25,11.13],[13.9,12.3],[14.45,14.0]];
  if(historic)bezierRoute(g,river,[['#77977096',13],['#a5b486',8],['#c6bd99',6.1],['#4d9293',4.5],['#a2d0bd',1.35]]);
  g.restore();
}
function figuresOnTerrain(g,geo,extended,landmarks,shore,{width:worldW,height:worldH,resolution},clearedTiles){
  const spacing=Math.max(1,1/resolution),density=1/spacing;
  const scene=[], nearLandmark=(x,y,rx,ry)=>landmarks.some(([lx,ly])=>Math.abs(x-lx)<rx&&Math.abs(y-ly)<ry);

  // The two oblique streets of a city block share world coordinates across all districts.
  const block=(a,b)=>[(a*17-b*15.4)*spacing,(a*5.15+b*6.8)*spacing];

  // Invert the street grid at all four corners of the illustrated area.
  const corners=[[-120,-118],[-120,worldH+135],[worldW+125,-118],[worldW+125,worldH+135]];
  const determinant=17*6.8+15.4*5.15;
  const is=corners.map(([x,y])=>(6.8*x+15.4*y)/(determinant*spacing));
  const js=corners.map(([x,y])=>(17*y-5.15*x)/(determinant*spacing));
  const firstI=Math.floor(Math.min(...is)),lastI=Math.ceil(Math.max(...is));
  const firstJ=Math.floor(Math.min(...js)),lastJ=Math.ceil(Math.max(...js));
  for(let i=firstI;i<=lastI;i++)for(let j=firstJ;j<=lastJ;j++){
    const [x,y]=block(i,j);
    if(x< -120||x>worldW+125||y< -118||y>worldH+135||shore(x,y)<15)continue;
    const tile=nearTile(geo,x,y);if(!tile)continue;
    const rnd=generator(i,j,71),major=tile.terrain==='urban';
    const districtArea=valueNoise(x,y,97,82);
    const built=major||((tile.terrain==='plains'||tile.terrain==='coast')&&districtArea>.42&&rnd()>.19);
    if(!built||nearLandmark(x,y,32,15))continue;
    const p=block(i+1,j),q=block(i+1,j+1),r=block(i,j+1);
    g.save();g.lineCap='round';
    const warm=rnd();
    if(warm>.80&&districtArea>.64){
      poly(g,[x,y,p[0],p[1],q[0],q[1],r[0],r[1]],'#88a779b0');
      for(let a=0;a<2;a++){const [tx,ty]=block(i+.2+rnd()*.64,j+.2+rnd()*.6);scene.push({x:tx,y:ty,run:()=>parkTree(g,tx,ty,.55+warm*.3,a%2)});}
    }else{
      const tone=['#c2b19365','#d4ae8f70','#b8b2955c','#b3a78964','#d2bb9e8a'][Math.floor(warm*5)];
      poly(g,[x,y,p[0],p[1],q[0],q[1],r[0],r[1]],tone);
      const dense=major&&districtArea>.44;
      const count=dense?(rnd()>.61?2:1):rnd()>.35?1:0;
      for(let h=0;h<count;h++){
        const ii=count===2?(h===0?.25:.66):.5,jj=.3+rnd()*.48,[bx,by]=block(i+ii,j+jj);
        const roofTone=Math.floor(rnd()*6),width=4.2+rnd()*3.6,depth=3.65+rnd()*3.1;
        const height=2.9+rnd()*(dense?4.2:2.7),lowRise=rnd()>.22;
        scene.push({x:bx,y:by,run:()=>house(g,bx,by,width*spacing,depth*spacing,height*spacing,roofTone,lowRise)});
      }
      if(rnd()>.69){
        const [tx,ty]=block(i+.14,j+.8);const ts=.44+rnd()*.31;
        scene.push({x:tx,y:ty,run:()=>parkTree(g,tx,ty,ts,warm>.5)});
      }
    }
    const street=i%4===0||j%4===0;
    line(g,[x,y,p[0],p[1]],street?'#e6d7b0a8':'#e9d5b084',street?1.65:1);
    line(g,[x,y,r[0],r[1]],'#ddcdaa9e',j%4===0?1.5:.9);
    g.restore();
  }
  for(const t of extended){
    if(clearedTiles?.has(t.id))continue;
    const [x,y]=pos(t.q,t.r),rnd=generator(t.q,t.r,109),type=t.terrain;
    if(type==='ocean'||type==='urban')continue;
    if(type==='forest'){
      for(let j=0;j<29*density;j++){
        const xx=x+(rnd()-.5)*72,yy=y+(rnd()-.5)*54;
        if(shore(xx,yy)<7||nearLandmark(xx,yy,25,14))continue;
        const s=.60+rnd()*1.12,evergreen=rnd()>.81,a=rnd();
        scene.push({x:xx,y:yy,run:()=>evergreen?conifer(g,xx,yy,s*1.15,a>.4):parkTree(g,xx,yy,s,a>.52)});
      }
    }else if(type==='mountains'||type==='hills'){
      const count=type==='mountains'?3:1;
      for(let j=0;j<count;j++){
        const xx=x+(rnd()-.5)*65,yy=y+(rnd()-.5)*30;
        if(shore(xx,yy)<4||nearLandmark(xx,yy,30,13))continue;
        const s=(type==='mountains'?.85:.45)+rnd()*.48;
        const ridgeRng=generator(t.q+j*72,t.r,80);
        scene.push({x:xx,y:yy,run:()=>ridgeSilhouette(g,xx,yy,s,ridgeRng)});
      }
      for(let j=0;j<8*density;j++){
        const xx=x+(rnd()-.5)*W,yy=y+(rnd()-.5)*54;
        if(nearLandmark(xx,yy,27,17)||shore(xx,yy)<4)continue;
        const s=.43+rnd()*.48,v=rnd();
        scene.push({x:xx,y:yy,run:()=>v>.4?parkTree(g,xx,yy,s,v>.75):shrub(g,xx,yy,s,true)});
      }
    }else{
      for(let j=0;j<(type==='coast'?9:5)*density;j++){
        const xx=x+(rnd()-.5)*65,yy=y+(rnd()-.5)*49;
        if(nearLandmark(xx,yy,24,13)||shore(xx,yy)<4)continue;
        const s=.57+rnd()*.6,v=rnd();
        scene.push({x:xx,y:yy,run:()=>type==='coast'&&v>.28?palm(g,xx,yy,s*1.45):parkTree(g,xx,yy,s*.8,v>.6)});
      }
    }
  }
  if(!clearedTiles?.size)return scene;
  // Street blocks straddle hexes. Test the actual ground anchor of each roof or tree.
  const occupied=id=>clearedTiles.has(id);
  return scene.filter(item=>!chartHit(item.x,item.y,occupied));
}
function ridgeSilhouette(g,x,y,s,rng) {
  g.save();g.translate(x,y);g.scale(s,s);
  const width=26+rng()*22,h=9+rng()*16,peak=-6+rng()*12;
  const base=2+rng()*2;
  g.beginPath();g.moveTo(-width,base);g.quadraticCurveTo(-width*.67,-3,peak-8,-h+3);
  g.quadraticCurveTo(peak-3,-h-1.4,peak,-h);
  g.lineTo(peak+5,-h+3.2);g.lineTo(peak+11,-h+6.9);g.quadraticCurveTo(width*.8,-3,width+2,base+.4);
  g.bezierCurveTo(width*.52,base+4,-width*.28,base+6,-width,base);
  const fill=g.createLinearGradient(0,-h,3,base+5);fill.addColorStop(0,'#a59c78');fill.addColorStop(1,'#929c73');g.fillStyle=fill;g.fill();
  poly(g,[peak,-h,peak+5,-h+3.2,peak+11,-h+6.9,width+2,base+.4,width*.55,base+2,peak+4,base-3,peak+6,-h*.29,peak+2,-h*.49], '#7d8a6b');
  g.beginPath();g.moveTo(-width*.91,base-.6);g.quadraticCurveTo(-width*.57,-6,peak-8,-h+3.1);g.quadraticCurveTo(peak-3,-h-1,peak,-h);g.strokeStyle='#d3c492';g.lineWidth=1.6;g.stroke();
  for(let i=0;i<6;i++){
    const d=i/7,xx=(1-d)*peak+d*(-width*.75),yy=(1-d)*(-h*.90)+d*base;
    g.beginPath();g.moveTo(xx,yy);g.quadraticCurveTo(xx-2.2,yy+3.3,xx-6-rng()*3,yy+5.5);
    g.strokeStyle=i%2?'#c9bb88':'#a2aa7a';g.lineWidth=.68;g.stroke();
  }
  line(g,[peak+2,-h+1,peak+5,-h*.58,peak+4,-h*.31,peak+9,-1],'#b3ab80',.8);
  g.restore();
}
const printScales={downtown:1.97,griffith:1.76,hollywood:1.52,pier:1.73,westwood:1.66,studios:1.69,airport:1.65,rosebowl:1.73};
function printedLandmark(g,tile) {
  const [x,y]=pos(tile.q,tile.r);
  g.save();g.shadowColor='#434c4060';g.shadowBlur=2.8;
  drawLandmark(g,tile.landmark,x,y+2,printScales[tile.landmark]||1.55);g.restore();
}
function renderAtlas(tiles,map,landmarkTiles,drawHistoricRiver=true,clearedTiles) {
  const survey=map.terrainAtlas || tiles;
  const layout=atlasRasterLayout(survey);
  const {width:worldW,height:worldH,rows,columns,margin,resolution}=layout;
  const illustratedCoast=map.id==='la' && (map.scaleFactor||1)===1;
  const width=Math.ceil((worldW+2*margin)*resolution),height=Math.ceil((worldH+2*margin)*resolution);
  const buffer=typeof OffscreenCanvas==='function'?new OffscreenCanvas(width,height):document.createElement('canvas');
  buffer.width=width;buffer.height=height;
  const g=buffer.getContext('2d');g.scale(resolution,resolution);g.translate(margin,margin);
  // Terrain interpolation needs samples just past the edge of the playable chart.
  const extended=[...survey],geo=new Map(survey.map(t=>[t.id,t])),landmarks=tiles.filter(t=>t.landmark).map(t=>pos(t.q,t.r));
  for(let r=-4;r<rows+4;r++)for(let q=-4;q<columns+4;q++){
    if(q>=0&&q<columns&&r>=0&&r<rows)continue;
    const clamp=(v,n)=>Math.max(0,Math.min(n,v)),nearest=geo.get(idFor(clamp(q,columns-1),clamp(r,rows-1)));
    const [x,y]=pos(q,r),terrain=illustratedCoast?(x<naturalShore(y)?'ocean':nearest?.terrain==='ocean'?'plains':nearest?.terrain||'plains'):nearest?.terrain||'ocean';
    const t={id:idFor(q,r),q,r,terrain};extended.push(t);geo.set(t.id,t);
  }
  const shore=illustratedCoast?(x,y)=>x-naturalShore(y):regionalShore(geo);
  const base=terrainGround(geo,shore,layout);
  g.drawImage(base,-margin,-margin,worldW+2*margin,worldH+2*margin);
  g.save();clipUnoccupiedScenery(g,geo,clearedTiles,-margin,-margin,worldW+2*margin,worldH+2*margin);
  g.save();g.lineCap='round';g.lineJoin='round';
  // Soft breaker lines and the sandy tide mark follow a continuous coastline.
  for(const [offset,w,col] of [[-45,.9,'#a6d2c353'],[-29,.95,'#acd8cd78'],[-19,.85,'#c2e1d19b'],[-9,1.4,'#d4e9cda8'],[-3.5,2.5,'#e8efccd9'],[0,1.8,'#e9d9ac'],[2.8,.9,'#c6b385a6']]){
    if(illustratedCoast){g.lineWidth=w;g.strokeStyle=col;g.stroke(coastPath(offset,worldH));}
  }
  const rnd=generator(900,900,117);
  for(let i=0;i<5800;i++){
    const x=rnd()*(worldW+margin*2)-margin,y=rnd()*(worldH+margin*2)-margin,distance=-shore(x,y);
    if(distance>5){
      const l=.9+rnd()*(distance>55?5.4:3.4);
      g.beginPath();g.moveTo(x-l*.5,y);g.quadraticCurveTo(x,y+.6,x+l*.5,y-.31);
      g.strokeStyle=rnd()>.56?'#b4dacf67':'#2c728530';g.lineWidth=.54+rnd()*.4;g.stroke();
    }else if(distance < -5){
      g.fillStyle=rnd()>.5?'#f9e7af39':'#6a73512b';g.fillRect(x,y,.7+rnd()*.9,.55+rnd()*.45);
    }
  }
  g.restore();
  const scene=figuresOnTerrain(g,geo,extended,landmarks,shore,layout,clearedTiles);
  if(map.routes)for(const route of map.routes)bezierRoute(g,route,[['#847964',4.7],['#e7d4ae',3.2],['#b69e78',.7]]);
  else {
    g.save();
    const factor=map.scaleFactor||1;
    g.translate((1-factor)*W/2,(1-factor)*H/2);g.scale(factor,factor);
    roadNetwork(g,drawHistoricRiver);
    g.restore();
  }
  for(const bridge of map.crossings||[]) {
    const a=map.byId[bridge.a],b=map.byId[bridge.b], pa=pos(a.q,a.r),pb=pos(b.q,b.r);
    const span=[...pa,...pb];
    if(bridge.kind==='ferry'){
      g.save();g.setLineDash([5,4]);line(g,span,'#e9e4c2',2);g.restore();
      for(const [x,y] of [pa,pb]){
        ellipse(g,x,y,3.5,3.5,'#396573');ellipse(g,x,y,1.8,1.8,'#ecdcb2');
      }
      continue;
    }
    line(g,span,'#394c4e',6);
    line(g,span,bridge.color,4.6);
    line(g,span,'#dcc7a0',1.05);
    for(const f of [.23,.77]){
      const x=pa[0]+(pb[0]-pa[0])*f,y=pa[1]+(pb[1]-pa[1])*f;
      line(g,[x-2,y+2,x-2,y-8,x+1,y-9,x+1,y],bridge.color,1.6);
    }
  }
  // Save the shoreline, roads and ground colors before the relief scenery is
  // inked. Reuse the small pigment canvas so raw resources can replace scenery.
  base.getContext('2d').drawImage(buffer,0,0,base.width,base.height);
  for(const t of landmarkTiles){
    if(clearedTiles?.has(t.id))continue;
    scene.push({y:pos(t.q,t.r)[1]+4,run:()=>printedLandmark(g,t)});
  }
  scene.sort((a,b)=>a.y-b.y);for(const item of scene)item.run();
  const boats=illustratedCoast?[[.8,7,1.1],[3,11,1.15],[1,10,.73],[4,9,.9]]:tiles.filter(t=>t.terrain==='ocean'&&!t.waterway&&(t.q*73+t.r*37)%31===0).map(t=>[t.q,t.r,.82]);
  for(const [q,r,s] of boats){
    const [x,y]=pos(q,r);
    if(!clearedTiles?.size || !chartHit(x+4,y+5,id=>clearedTiles.has(id)))seaBoat(g,x+4,y+5,s);
  }
  g.restore();
  // Keep the small pigment layer for surveyed deposits. It lets the chart
  // remove decorative roofs and trees from newly discovered parcels in place.
  const ground={image:base,width:worldW+2*margin,height:worldH+2*margin};
  if(typeof buffer.transferToImageBitmap==='function')return {buffer:buffer.transferToImageBitmap(),margin,resolution,ground};
  // Snapshot the vector painting on engines without transferable canvas bitmaps.
  // Raster rows cap the temporary pixel allocation when finalizing the large chart.
  const still=document.createElement('canvas');still.width=width;still.height=height;
  const ink=still.getContext('2d');
  for(let row=0;row<height;row+=192){
    ink.putImageData(g.getImageData(0,row,width,Math.min(192,height-row)),0,row);
  }
  return {buffer:still,margin,resolution,ground};
}

function flag(g,x,y,color){
  line(g,[x+1,y,x+1,y-19], '#24363d',2.6);line(g,[x,y,x,y-20], '#e9d7b3',1.1);
  poly(g,[x+.3,y-19,x+10,y-18,x+7.6,y-14.6,x+10,y-12.7,x+.3,y-13.8],color,'#413e36',.65);
}
function label(g,text,x,y,accent,scale) {
  g.save();g.translate(x,y);g.scale(scale,scale);
  g.font='600 12.2px Georgia, serif';g.textBaseline='middle';g.textAlign='center';
  const width=g.measureText(text).width+14;
  const h=18;
  g.shadowBlur=3.5;g.shadowColor='#15242bc9';g.shadowOffsetY=1.5;
  g.beginPath();g.roundRect(-width/2,-h/2,width,h,2.2);g.fillStyle='#27353a';g.fill();g.shadowBlur=0;g.shadowColor='transparent';
  g.lineWidth=.85;g.strokeStyle=accent||'#aa9e7a';g.stroke();
  g.fillStyle='#f3e9cf';g.fillText(text,0,.5);g.restore();
}
function factionColor(model,seat) {
  const player=model.players[seat];
  return player?.color || CIVILIZATIONS[player?.faction ?? seat]?.color || CIVILIZATIONS[0].color;
}
function unitAnchor(model,tile,unit,berthOffset=0) {
  const t=model.byId.get(tile);if(!t)return null;
  const [x,y]=pos(t.q,t.r);
  if(UNIT_TYPES[unit?.type]?.domain==='sea' && shorelineMask(t)){
    const quay=tidalShelf(shorelineMask(t)).quay;
    return [x+quay.x+berthOffset*Math.cos(quay.angle),y+quay.y+berthOffset*Math.sin(quay.angle)];
  }
  return model.cityTiles.has(tile) || model.clearedTiles?.has(tile) || t.landmark ? [x+17,y+17] : [x,y+16];
}
// Split the two miniatures and their shields around the same ground hex.
function unitFigure(model,unit) {
  const stacked=model.stackedTiles?.has(unit.tile),selected=unit.id===model.selectedUnitId;
  const side=stacked && unitLayer(unit.type,UNIT_TYPES)==='combat'?-1:1;
  const cell=model.byId.get(unit.tile);
  const quay=UNIT_TYPES[unit.type]?.domain==='sea' && shorelineMask(cell) ? tidalShelf(shorelineMask(cell)).quay : null;
  const anchor=unitAnchor(model,unit.tile,unit,stacked?side*7:0);
  if(!anchor)return null;
  if(stacked && !quay){
    anchor[0]=pos(cell.q,cell.r)[0]+side*16;
    anchor[1]+=side*2+4;
  }
  return {anchor,side,quay,factor:stacked?(selected?1.13:.99):(selected?1.48:1.30)};
}
function paintConstruction(g,x,y) {
  // Timber frames and a suspended beam keep the site legible before completion.
  g.save();g.translate(x,y);
  poly(g,[-24,3,-3,-6,24,1,1,13],'#a3936e','#675b44',1);
  poly(g,[-22,1,-4,-5,10,0,-7,7],'#d2bf92','#706147',1);
  for(const [dx,dy] of [[-16,3],[-2,-3],[10,2],[-4,7]]){
    line(g,[dx,dy,dx,dy-15],'#554c3b',2.4);
    line(g,[dx+.6,dy-15,dx+.6,dy-1],'#d9bd83',1);
  }
  line(g,[-16,-12,-2,-18,10,-13,-4,-8,-16,-12],'#cca36b',2);
  line(g,[-16,2,-3,-14,9,1,-4,-8,-15,2],'#846144',1.45);
  line(g,[14,4,14,-23,-1,-18,14,-19],'#765739',2.1);
  line(g,[0,-18,0,-12],'#554a3c',.95);
  line(g,[-4,-12,4,-10],'#d2ac65',2);
  for(let i=0;i<3;i++)line(g,[3+i,9-i*1.65,14+i,5-i*1.65],'#d6b47a',1.7);
  g.restore();
}

// Keep model height upright under relief projection. Grounds, borders, camera
// selection and units are separate passes and continue to share the same hex.
export function paintAtlasSite(g,tile,site,{pitch=1,color='#aa956e',scale=1}={}) {
  const [x,y]=pos(tile.q,tile.r);
  upright(g,x,y,pitch,()=>{
    if(site.kind==='city'){
      const annex=site.annex && scale>=.38;
      drawCityBuilding(g,'cityCenter',x+(annex?7:0),y+(site.wall?2:5),color,annex ? .83 : 1.02);
      if(annex)drawCivicBuilding(g,site.annex,x-13,y+10,color,.60);
      if(site.wall)drawCityBuilding(g,site.wall,x+1,y+14,color,.85);
    }else if(site.kind==='harbor'){
      drawCityBuilding(g,site.item,x,y+6,color,1.05);
    }else if(site.kind==='facility'){
      drawCivicBuilding(g,site.item,x,y+2,color,1.05);
    }else if(site.kind==='campus'){
      drawCampus(g,site.item,x,y+2,color);
    }else if(site.kind==='improvement'){
      drawTileImprovement(g,site.item,x,y+2);

    }else if(site.kind==='nature')drawNaturalSite(g,site.item,x,y+2);
    else if(site.kind==='station')drawSurveyStation(g,site.item,x,y+2);
    if(site.pillaged){
        line(g,[x-15,y+10,x-8,y+5,x-10,y+2,x-3,y-2],'#553a30',2.4);
        line(g,[x+5,y+13,x+10,y+8,x+15,y+7],'#724634',2);
      }
    if(site.kind==='works')paintConstruction(g,x,y+4);
    else if(site.construction)drawWorkInProgress(g,x+7,y+6);
  });
}

function tacticalLayer(g,model,scale) {
  const {moveTiles=[],attackTiles=[]}=model;
  function overlay(ids,attack) {
    const region=new Set(ids);
    for(const id of region) {
      const t=model.byId.get(id);if(!t)continue;
      const [x,y]=pos(t.q,t.r),p=hexPath(t.q,t.r);
      g.fillStyle=model.pitch<1?(attack?'rgba(211,74,62,.23)':'rgba(55,160,159,.11)'):(attack?'rgba(211,74,62,.34)':'rgba(55,160,159,.25)');g.fill(p);
      for(let k=0;k<6;k++){
        if(region.has(idFor(...adjacent(t.q,t.r,k))))continue;
        const j=(k+1)%6,e=[x+dX[k],y+dY[k],x+dX[j],y+dY[j]];
        g.setLineDash([]);line(g,e,'#1d494ecc',3.3/Math.max(.82,scale));
        g.setLineDash(attack?[]:[4/scale,3/scale]);line(g,e,attack?'#ffa884':'#bbf5e5',1.8/Math.max(.82,scale));g.setLineDash([]);
      }
      const [mx,my]=tilePoint(model,t);
      g.save();g.rotate(-model.yaw);
      if(attack){
        g.save();g.translate(mx-22,my-10);g.scale(1,1/(model.pitch||1));g.lineCap='round';ellipse(g,0,0,6.8,6.8,'#763e38');
        line(g,[-2.6,-2.6,2.6,2.6],'#ffe1bc',1.55);line(g,[-2.6,2.6,2.6,-2.6],'#ffe1bc',1.55);g.restore();
      }else{
        g.save();g.beginPath();g.moveTo(mx,my+1);g.lineTo(mx+3,my+4);g.lineTo(mx,my+7);g.lineTo(mx-3,my+4);g.closePath();
        g.fillStyle='#e3f6c9ce';g.fill();g.strokeStyle='#34766c';g.lineWidth=.85;g.stroke();g.restore();
      }
      g.restore();
    }
  }
  g.save();overlay(moveTiles,false);overlay(attackTiles,true);g.restore();
}
function settlementMarkers(g,model,scale){
  const sites=model.settlementSites;
  if(!sites)return;
  const size=Math.min(1.38,Math.max(.92,.96/scale));
  function draw(ids,immediate){
    for(const id of ids||[]){
      const t=model.byId.get(id);if(!t)continue;
      const [x,y]=tilePoint(model,t);
      g.save();g.translate(x-21,y+10);g.scale(size,size/(model.pitch||1));
      const cloth=[-.15,-6.8,7.15,-5.5,5.35,-3.4,7.3,-1.85,-.15,-2.75];
      const ink='#23373a',color=immediate?'#ffdc89':'#a3dfed';
      g.lineCap='round';g.lineJoin='round';
      line(g,[-.25,4.8,-.25,-7.4],ink,2.95);
      if(immediate){poly(g,cloth,color,ink,2.15);}
      else{
        g.beginPath();g.moveTo(cloth[0],cloth[1]);
        for(let i=2;i<cloth.length;i+=2)g.lineTo(cloth[i],cloth[i+1]);
        g.closePath();g.lineWidth=2.65;g.strokeStyle=ink;g.stroke();
        g.lineWidth=1.2;g.strokeStyle=color;g.stroke();
      }
      line(g,[-.25,4.75,-.25,-7.35],color,1.1);g.restore();
    }
  }
  draw(sites.nextTurn,false);draw(sites.now,true);
}
function projectedRoute(g,model,scale) {
  const path=model.reviewPath || model.previewPath;
  if(!path?.length||path.length<2)return;
  const positions=path.map(id=>model.byId.get(id)).filter(Boolean).map(t=>tilePoint(model,t));
  if(positions.length<2)return;
  g.save();g.lineJoin='round';g.lineCap='round';
  const route=new Path2D();positions.forEach(([x,y],i)=>i?route.lineTo(x,y+4):route.moveTo(x,y+4));
  g.strokeStyle='#25494c';g.lineWidth=4.6/Math.max(.75,scale);g.stroke(route);
  g.strokeStyle='#e3f7d6';g.lineWidth=2.3/Math.max(.75,scale);g.setLineDash([5,4]);g.stroke(route);g.setLineDash([]);
  const [x,y]=positions.at(-1);
  g.strokeStyle='#e5f7d4';g.fillStyle='#387a77';g.lineWidth=1.7;
  g.beginPath();g.arc(x,y+4,5.4,0,Math.PI*2);g.fill();g.stroke();
  g.restore();
}
function addUnitMotion(model,event,unit,start,speed=1) {
  if(!unit)return 0;
  const path=event.type==='move' && event.path?.length>=2 ? event.path : [event.from,event.tile];
  if(path.some(id=>!model.byId.has(id)))return 0;
  const span=(event.type==='move'?Math.max(470,Math.min(1500,(path.length-1)*410+110)):950)/speed;
  const defender=event.type==='attack' && event.defenderType!=='city'
    ? model.units.find(v=>event.defenderId!=null?v.id===event.defenderId:v.tile===event.tile && v.id!==unit.id) : null;
  model.motions.push({kind:event.type,unit,defender,garrison:(event.cityGarrison || []).map(g=>g.id),
    from:event.from,tile:event.tile,path,damage:event.damage||0,retaliation:event.retaliation||0,start,end:start+span});
  return span;
}
function updateBattleMotion(model,state,now) {
  const log=Array.isArray(state.log)?state.log:[];
  const mark=e=>JSON.stringify([e.round,e.type,e.seat,e.unit,e.from,e.tile,e.path,e.text,e.damage,e.retaliation]);
  // Remember the previous tail, since long campaigns remove old entries at the log cap.
  let recent=[];
  if(model.lastLog!=null){
    const index=log.findLastIndex(e=>mark(e)===model.lastLog);
    if(index>=0)recent=log.slice(index+1);
  }
  model.lastLog=log.length?mark(log[log.length-1]):null;
  const before=new Map(model.units.map(u=>[u.id,u]));
  const after=new Map((state.units||[]).map(u=>[u.id,u]));
  let offset=0;
  for(const e of recent.filter(e=>e.type==='move'||e.type==='attack').slice(-12)){
    const span=addUnitMotion(model,e,before.get(e.unit)||after.get(e.unit),now+offset);
    offset+=Math.min(span*.37,185);
  }
  // A restored game snapshot may arrive between log writes; still move existing units visibly.
  if(model.haveState){
    for(const [id,newUnit] of after){
      const old=before.get(id);
      if(old&&newUnit.tile!==old.tile&&!recent.some(e=>e.unit===id && (e.type==='move'||e.type==='attack')))
        model.motions.push({kind:'move',unit:newUnit,path:[old.tile,newUnit.tile],from:old.tile,tile:newUnit.tile,start:now,end:now+535});
    }
  }
  model.haveState=true;model.motions=model.motions.filter(e=>e.end>now).slice(-24);
}
function shieldBounds(x,y,scale,pitch,rankSide) {
  return [x-(rankSide<0?22:9)*scale,y-8*scale/pitch,x+(rankSide>0?22:9)*scale,y+12*scale/pitch];
}
function shield(g,x,y,color,letter,selected,hp,maxHp,unitScale,rank,side,ready) {
  g.save();g.translate(x,y);g.scale(unitScale,unitScale);
  const width=8.4;
  g.shadowColor='#1b2830ce';g.shadowBlur=2.2;
  poly(g,[-width,-6.8,width,-6.8,width-1,2.6,0,7.7,-width+1,2.6], '#26343a',selected?'#fce5a1':color,1.55);
  g.shadowBlur=0;
  g.fillStyle=color;g.fillRect(-6.3,-5.35,12.6,1.45);
  g.textAlign='center';g.textBaseline='middle';g.font='bold 8.7px sans-serif';g.fillStyle='#f8ebca';g.fillText(letter,0,0);
  if(rank){
    // A gold rank tab extends outwards on stacked tiles, clear of the green HP bar.
    const tab=side*14.2;
    g.fillStyle=ready?'#ffda76':'#253139';g.fillRect(tab-7.3,-5.5,14.6,14.2);
    if(ready)poly(g,[tab-5,-5.5,tab,-8,tab+5,-5.5], '#ffda76','#253139',.6);
    g.strokeStyle='#dcbf83';g.lineWidth=.9;g.strokeRect(tab-7.3,-5.5,14.6,14.2);
    g.font='bold 9.5px sans-serif';g.fillStyle=ready?'#192e35':'#ffdc90';g.fillText('L'+rank.level,tab,1.9);
  }
  if(Number.isFinite(hp)&&maxHp>0){
    g.fillStyle='#202d32';g.fillRect(-8,8.5,16,3.2);
    g.fillStyle=hp/maxHp<.35?'#f48c73':hp/maxHp<.7?'#e8b569':'#b3d5a1';
    g.fillRect(-7.3,9.1,14.6*Math.max(0,Math.min(1,hp/maxHp)),1.8);
  }
  g.restore();
}
function battleFX(g,e,model,f) {
  const from=unitAnchor(model,e.from,e.unit),to=unitAnchor(model,e.tile,e.defender);if(!from||!to)return;
  const [ax,ay]=elevatedPoint(model,...from),[bx,by]=elevatedPoint(model,...to),dx=bx-ax,dy=by-ay;
  if((['ranged','skirmisher','crossbow'].includes(e.unit.type)) && f>=.20 && f<.57) {
    const k=(f-.20)/.37,xx=ax+k*dx,yy=ay-19+k*dy-Math.sin(k*Math.PI)*15;
    g.save();g.translate(xx,yy);g.rotate(Math.atan2(dy-15*Math.PI*Math.cos(k*Math.PI),dx));
    line(g,[-12,0,1,0],'#352f2b',2.6);line(g,[-12,0,0,0],'#fff1bc',1.15);
    poly(g,[2,0,-3,-2,-2,0,-3,2],'#f6e3b5');g.restore();
  }
  if((['cannon','artillery','cutter','frigate','ironclad','corvette','destroyer','armor','tankDestroyer','riflemen'].includes(e.unit.type))&&f>=.22&&f<.52){
    const k=(f-.22)/.30,arc=['artillery','cannon'].includes(e.unit.type)?17:4;
    const x=ax+dx*k,y=ay-18+dy*k-Math.sin(k*Math.PI)*arc;
    g.save();g.globalAlpha=1-k*.35;
    line(g,[x-dx*.042,y-dy*.042,x,y],'#ffe0a2',1.7);
    ellipse(g,x,y,2.55,1.75,'#e7b76e');
    if(k<.28){
      const side=Math.sign(dx)||1;
      poly(g,[ax+side*9,ay-17,ax+side*17,ay-21,ax+side*15,ay-17,ax+side*22,ay-16,ax+side*11,ay-14],'#ffe1a2');
    }
    g.restore();
  }
  if(f>.42 && f<.79){
    const a=(f-.42)/.37,ix=bx,iy=by-12;
    g.save();g.globalAlpha=Math.max(0,1-a);
    for(let i=0;i<8;i++){
      const angle=i*Math.PI/4+.17,rad=3+11*a;
      line(g,[ix+Math.cos(angle)*(rad+1),iy+Math.sin(angle)*(rad+1),ix+Math.cos(angle)*(rad+7),iy+Math.sin(angle)*(rad+7)],i%2?'#ffe0a4':'#e98761',2.1);
    }g.restore();
  }
  if(f>.46 && e.damage>0) {
    const a=(f-.46)/.54;
    g.save();g.globalAlpha=Math.min(1,(1-a)*3);g.font='bold 14px sans-serif';g.textAlign='center';g.textBaseline='middle';
    g.lineJoin='round';g.lineWidth=3.6;g.strokeStyle='#403138';g.fillStyle='#ffd3a4';
    g.strokeText('−'+e.damage,bx,by-34-a*15);g.fillText('−'+e.damage,bx,by-34-a*15);
    if(e.retaliation>0){g.strokeText('−'+e.retaliation,ax,ay-31-a*11);g.fillText('−'+e.retaliation,ax,ay-31-a*11);}
    g.restore();
  }
}
const UNIT_INSIGNIA = {
  corvette:'V',crossbow:'X',tankDestroyer:'T',ironclad:'I', destroyer:'D', sappers:'E', signals:'S', pikes:'P', skirmisher:'K', melee:'M', ranged:'R', settler:'S', builder:'B', scout:'◈', cavalry:'C', riflemen:'R',
  cannon:'G', artillery:'A', armor:'T', cutter:'C', frigate:'F', workboat:'W'
};
function unitPoses(model,now) {
  let motion=model.motions.filter(e=>e.end>now);model.motions=motion;model.hitUnits=[];
  const data=new Map(model.units.map(u=>[u.id,u]));
  // Keep a defeated attacker present long enough to complete the clash.
  const faded=new Map();
  for(const e of motion)if(e.kind==='attack'){
    if(!data.has(e.unit.id)){data.set(e.unit.id,e.unit);faded.set(e.unit.id,e);}
    if(e.defender&&!data.has(e.defender.id)){data.set(e.defender.id,e.defender);faded.set(e.defender.id,e);}
  }
  const paint=[],effects=[],paths=[];
  for(const u of data.values()) {
    if(model.fog && !model.fog.visible.has(u.tile))continue;
    const figure=unitFigure(model,u);if(!figure)continue;
    let xy=figure.anchor,poseTile=u.tile;
    let stride=0,strike=0,facing=(u.seat%2===0?1:-1);
    const active=motion.find(e=>e.unit.id===u.id);
    if(active){
      const f=Math.max(0,Math.min(1,(now-active.start)/(active.end-active.start)));
      const start=unitAnchor(model,active.from,u),end=u.tile===active.tile?figure.anchor:unitAnchor(model,active.tile,active.kind==='move'?u:active.defender);
      if(!start||!end)continue;
      facing=end[0]>=start[0]?1:-1;
      if(active.kind==='move'){
        const path=active.path.map((id,i)=>i===active.path.length-1?end:unitAnchor(model,id,u)).filter(Boolean);
        if(path.length>=2){
          const step=f*(path.length-1),j=Math.min(path.length-2,Math.floor(step)),local=step-j;
          poseTile=active.path[local<.5?j:j+1];
          const p=path[j],next=path[j+1];xy=[p[0]+(next[0]-p[0])*local,p[1]+(next[1]-p[1])*local];
          facing=next[0]>=p[0]?1:-1;stride=f*Math.PI*2.0*(path.length-1)*1.46;
          xy[1]-=Math.abs(Math.sin(stride))*.9;
          if(now>=active.start){
            paths.push([xy,...path.slice(j+1)]);
          }
        }
      }else{
        const ranged=attackMode(UNIT_TYPES[u.type])==='ranged',phase=Math.max(0,Math.min(1,(f-.10)/.70));
        const a=!ranged&&u.tile===active.tile
          ? (f<.48?.56*Math.sin(Math.min(1,Math.max(0,(f-.1)/.38))*Math.PI/2):.56+.44*Math.min(1,(f-.48)/.52))
          : Math.sin(Math.PI*phase)*(ranged?.085:.54);
        xy=[start[0]+(end[0]-start[0])*a,start[1]+(end[1]-start[1])*a];
        strike=Math.sin(Math.min(1,f/.56)*Math.PI*.78)*Math.max(0,1-Math.max(0,f-.56)*2.4);
        if(now>=active.start)effects.push([active,f]);
      }
    } else {
      const hit=motion.find(e=>e.kind==='attack' && (e.defender?.id===u.id || e.garrison?.includes(u.id)));
      if(hit){const f=(now-hit.start)/(hit.end-hit.start);if(f>.43&&f<.67)xy[0]+=Math.sin((f-.43)*62)*3.8*(1-(f-.43)/.24);}
    }
    paint.push({u,modelKind:unitMapModel(u,model.byId.get(poseTile)),xy,stride,strike,facing,quay:active?null:figure.quay,factor:figure.factor,side:figure.side});
  }
  paint.sort((a,b)=>(a.xy[0]-b.xy[0])*model.sinYaw+(a.xy[1]-b.xy[1])*model.cosYaw);
  return {paint,effects,paths,faded,active:motion.length>0};
}
// Nameplates, health bars and ellipses use camera-aligned ground axes so
// their anchors turn with the map while the symbols themselves remain upright.
function overlayPoint(model,x,y) {
  return [x*model.cosYaw-y*model.sinYaw,x*model.sinYaw+y*model.cosYaw];
}
function overlayToWorld(model,u,v) {
  return [u*model.cosYaw+v*model.sinYaw,v*model.cosYaw-u*model.sinYaw];
}
function elevatedPoint(model,x,y,z) {
  if(!model.scene)return [x,y];
  const [u,v]=overlayPoint(model,x,y);
  return [u,v-(z??model.scene.height(x,y))*Math.sqrt(1-model.pitch**2)/model.pitch];
}
function tilePoint(model,tile) {return elevatedPoint(model,...pos(tile.q,tile.r));}

function arrangeReplay(model,poses,replay,now) {
  if(!replay || replay.still || !replay.from)return;
  const {attacker,target}=replay.report,f=(now-replay.start)/replay.duration;
  if(f<0 || f>=.55 || !['unit','wild'].includes(attacker.kind))return;
  if(model.fog && !model.fog.explored.has(attacker.tile))return;
  const from=unitAnchor(model,attacker.tile,attacker),to=unitAnchor(model,target.tile,target);
  if(!from||!to)return;
  const dx=to[0]-from[0],dy=to[1]-from[1],length=Math.hypot(dx,dy);
  if(!length)return;
  const lunge=Math.sin(Math.PI*f/.55),ranged=witnessedMode(replay.report,UNIT_TYPES)==='ranged';
  const distance=ranged?0:Math.min(17,length*.23)*lunge;
  const actor=poses.paint.find(({u})=>u.type===attacker.type && u.seat===attacker.seat &&
    (u.tile===attacker.tile || (replay.report.outcome==='captured' && u.tile===target.tile)));
  const pose=actor||{u:attacker,side:1,factor:1.2,replayOnly:true};
  pose.xy=[from[0]+dx/length*distance,from[1]+dy/length*distance];
  pose.stride=distance*.2;pose.strike=lunge;pose.facing=dx<0?-1:1;
  if(!actor)poses.paint.push(pose);
  return attacker.kind==='wild'?attacker:null;
}

function spatialUnits(model,poses,now,cam) {
  const scene=model.scene;
  const instances=[];
  for(const pose of poses.paint) {
    const {u,factor,xy:[x,y],facing,stride}=pose;
    const step=Math.sin(stride),mesh=scene.army(pose.modelKind || u.type,pose.color,Math.abs(step)>.33?Math.sign(step):0);
    if(!mesh)continue;
    const defeated=poses.faded.get(u.id);
    const progress=defeated ? Math.max(0,(now-defeated.start)/(defeated.end-defeated.start)) : 0;
    const z=scene.height(x,y),sinking=progress>.65?(progress-.65)*mesh.bounds[5]*2.6:0;
    // A unit on a hill follows its actual contact point throughout its march.
    const yaw=(facing<0?Math.PI:0)+(pose.quay?.angle ?? -.25);
    const [baseX,baseY]=elevatedPoint(model,x,y,z-sinking);
    const outline=armySilhouette(mesh,yaw+cam.yaw,cam.pitch),badgeScale=Math.min(1.4,1.04/cam.scale);
    pose.layout={baseX,baseY,z:z-sinking,factor,outline,badgeScale,
      bx:baseX+outline.head*factor,by:baseY+outline.top*factor-(11.9*badgeScale+1/cam.scale)/cam.pitch};
    pose.z=z;
    const shadow=scene.contactShadow(x,y,Math.round(Math.min(17,Math.max(5,(mesh.bounds[3]-mesh.bounds[0])*.36))*factor));
    if(shadow)instances.push(shadow);
    instances.push({mesh,x,y,z:z-sinking,scale:factor,yaw});
    if(u.id===model.selectedUnitId)instances.push({mesh:scene.selectionRing(),x,y,z:z+.25,scale:factor});
  }
  return instances;
}
function hostileHealth(g,model,scale) {
  const {camps=[],parties=[]}=model.state?.barbarians||{};
  for(const piece of [...camps,...parties]){
    if(!(piece.maxHp>0 && piece.hp<piece.maxHp) || (model.fog && !model.fog.visible.has(piece.tile)))continue;
    const tile=model.byId.get(piece.tile);if(!tile)continue;
    const [x,y]=tilePoint(model,tile),width=Math.min(23,24/scale);
    g.fillStyle='#312725';g.fillRect(x-width/2,y+9,width,3/(scale*model.pitch));
    g.fillStyle='#ec9b63';g.fillRect(x-width/2,y+9,width*Math.max(0,piece.hp)/piece.maxHp,3/(scale*model.pitch));
  }
}
function paintUnits(g,model,scale,now,poses) {
  const {paint,effects,paths,faded}=poses,pitch=model.pitch||1;
  for(const path of paths) {
    g.save();g.beginPath();
    path.forEach(([x,y],i)=>{const p=elevatedPoint(model,x,y);if(i)g.lineTo(...p);else g.moveTo(...p);});
    g.strokeStyle='#dce7b9aa';g.lineWidth=1.5;g.setLineDash([3,4]);g.stroke();g.restore();
  }
  for(const {u,modelKind,xy,stride,strike,facing,factor,side,z,replayOnly,layout} of paint){
    if(replayOnly)continue;
    const [x,y]=elevatedPoint(model,...xy,z),selected=u.id===model.selectedUnitId,colour=factionColor(model,u.seat);
    g.save();
    const defeated=faded.get(u.id);
    if(defeated){const f=(now-defeated.start)/(defeated.end-defeated.start);g.globalAlpha=Math.min(1,Math.max(0,(1-f)*2.75));}
    if(!model.scene){
      ellipse(g,x+1,y+1.5,15*factor,4.8*factor,'#1d2c35a8');
      if(selected){
        g.save();g.beginPath();g.ellipse(x,y+1,17.3,6.1,0,0,Math.PI*2);g.lineWidth=2.4;g.strokeStyle='#ffdc87';g.stroke();g.restore();
      }
      upright(g,x,y,pitch,()=>drawUnitArt(g,modelKind || u.type,x,y,{color:colour,facing,stride,strike,scale:factor}));
    }
    const badgeScale=layout?.badgeScale??Math.max(1,Math.min(1.4,1.04/scale));
    const bx=layout?.bx??(x+side*13.2*factor),by=layout?.by??(y-29*factor/pitch);
    const training=militaryTraining(model.state,u,UNIT_TYPES[u.type]);
    const ready=training && u.seat===model.state.intel?.seat && u.moves>=1 && !replayOnly &&
      modelKind!=='troopTransport' && promotionOffer(training,u);
    upright(g,bx,by,pitch,()=>shield(g,bx,by,colour,UNIT_INSIGNIA[u.type]||'U',selected,u.hp,u.maxHp,badgeScale,training?.rank,side,ready));
    if(!defeated)model.hitUnits.push({id:u.id,tile:u.tile,x,y,layout,width:(modelKind==='troopTransport'||modelKind==='civilTransport'?19:16)*factor,height:40*factor/pitch,shieldBounds:shieldBounds(bx,by,badgeScale,pitch,training?side:0)});
    g.restore();
  }
  for(const [e,f] of effects)battleFX(g,e,model,f);
  return poses.active;
}

import {paintWorkSurvey, drawCivicBuilding, drawWorkInProgress} from './construction-art.js';
import {drawBarbarians} from "./barbarian-art.js";

function paintHexFocus(g,model,scale) {
  const {selectedId,hoverId,byId:lookup}=model;
  if(model.frontierHexes?.length){
    g.save();g.strokeStyle='#9bcac3';g.lineWidth=1.4/scale;g.setLineDash([2/scale,3/scale]);
    for(const id of model.frontierHexes){
      const tile=lookup.get(id);if(tile)g.stroke(hexPath(tile.q,tile.r));
    }
    g.restore();
  }
  for(const [id,hover] of [[model.targetId||hoverId,true],[selectedId,false]]){
    const t=lookup.get(id);if(!t || (hover && id===selectedId))continue;
    const p=hexPath(t.q,t.r);g.save();
    const [cx,cy]=pos(t.q,t.r);g.translate(cx,cy);g.scale(.89,.89);g.translate(-cx,-cy);
    if(!hover){g.strokeStyle='#665634';g.lineWidth=4.1/Math.max(scale,.7);g.stroke(p);}
    g.strokeStyle=hover?'#e9ecd7e0':'#ffe197';g.lineWidth=(hover?1.6:2.4)/Math.max(scale,.7);
    if(!hover){g.shadowColor='#ffe9a6';g.shadowBlur=3;}
    g.stroke(p);g.shadowBlur=0;g.fillStyle=hover?'#ffefc51b':'#ffcd6728';g.fill(p);
    if(!hover){
      const [x,y]=pos(t.q,t.r);
      for(let k=0;k<6;k++){const xx=x+dX[k],yy=y+dY[k];ellipse(g,xx,yy,1.7/scale,1.7/scale,'#ffedb8');}
    }
    g.restore();
  }
}

// All rows contain these inner bounds, including the inset on alternating rows.
// Keep the complete nameplate inside the campaign's stepped cutline.
const captionStrips=new WeakMap();
function chartCaptionStrips(region) {
  if(captionStrips.has(region))return captionStrips.get(region);
  const strips=[];
  // Each contiguous row of same-width hexes contains an uninterrupted
  // rectangular strip between the upper and lower shoulders of the hexes.
  for(const tile of region.tiles){
    const [x,y]=pos(tile.q,tile.r),previous=strips.at(-1);
    if(previous && previous.y===y && previous.right===x-W/2)previous.right=x+W/2;
    else strips.push({left:x-W/2,right:x+W/2,y});
  }
  captionStrips.set(region,strips);
  return strips;
}

export function fitAtlasCaption(x,y,halfWidth,halfHeight,region=getMap('la')) {
  const hasTile=id=>Object.hasOwn(region.byId,id);
  const samples=Math.max(1,Math.ceil(2*halfWidth/(W/4)));
  let inside=true;
  for(let i=0;i<=samples && inside;i++){
    const xx=x-halfWidth+2*halfWidth*i/samples;
    inside=Boolean(chartHit(xx,y-halfHeight,hasTile) && chartHit(xx,y+halfHeight,hasTile));
  }
  if(inside)return [x,y];
  let best=[x,y],distance=Infinity;
  for(const strip of chartCaptionStrips(region)){
    const left=strip.left+halfWidth+2,right=strip.right-halfWidth-2;
    if(right<left)continue;
    const dy=Math.max(0,H/4-halfHeight-2);
    const xx=Math.max(left,Math.min(right,x)),yy=Math.max(strip.y-dy,Math.min(strip.y+dy,y));
    const squared=(xx-x)**2+(yy-y)**2;
    if(squared<distance){best=[xx,yy];distance=squared;}
  }
  return best;
}

function overlayUnitBoxes(model,scale,poses) {
  if(model.scene)return poses.paint.flatMap(({u,layout,side,replayOnly})=>{
    if(!layout || replayOnly)return [];
    const {baseX:x,baseY:y,outline:o,bx,by,badgeScale,factor:f}=layout;
    return [[x+o.left*f,y+o.top*f,x+o.right*f,y+o.bottom*f],
      shieldBounds(bx,by,badgeScale,model.pitch,unitRank(model.state,u,UNIT_TYPES[u.type])?side:0)];
  });
  const boxes=[],pitch=model.pitch||1;
  for(const u of model.units){
    const figure=unitFigure(model,u);if(!figure)continue;
    const {side,factor:f}=figure,a=elevatedPoint(model,...figure.anchor), badge=Math.max(1,Math.min(1.4,1.04/scale));
    boxes.push([a[0]-16*f,a[1]-40*f/pitch,a[0]+16*f,a[1]+5]);
    const rankSide=unitRank(model.state,u,UNIT_TYPES[u.type])?side:0;
    boxes.push(shieldBounds(a[0]+side*13.2*f,a[1]-29*f/pitch,badge,pitch,rankSide));
  }
  if(model.motions.length)for(const u of model.hitUnits){
    boxes.push([u.x-u.width,u.y-u.height,u.x+u.width,u.y+5]);
    boxes.push(u.shieldBounds);
  }
  return boxes;
}

function inkBoardTerritory(g,tiles,model,scale,territories) {
  const pitch=model.pitch||1,getFaction=owner=>factionColor(model,owner);
  if(territories){
    for(const t of tiles){
      if(model.fog && !model.fog.visible.has(t.id))continue;
      const owner=model.board[t.id]?.owner;if(owner==null)continue;
      g.save();g.globalAlpha=pitch<1?.18:.20;g.fillStyle=getFaction(owner);g.fill(hexPath(t.q,t.r));g.restore();
    }
    inkPolitics(g,model.politics,scale,getFaction,pitch);
  }
  paintCitySiteBoundary(g,model.citySiteBoundary,scale,pitch);
}

function paintDepositGround(g,atlas,model,surveyed){
  if(!model.showResources)return;
  let layer=atlas.depositLayer;
  if(!layer || layer.board!==model.board || layer.surveyed!==surveyed || layer.sites!==model.clearedTiles){
    const mask=new Path2D();
    let count=0;
    for(const tile of surveyed){
      if(tile.landmark || model.clearedTiles.has(tile.id) || !model.board[tile.id]?.resource)continue;
      mask.addPath(hexPath(tile.q,tile.r));count++;
    }
    layer=atlas.depositLayer={mask,count,board:model.board,surveyed,sites:model.clearedTiles};
  }
  if(!layer.count)return;
  g.save();g.clip(layer.mask);
  g.drawImage(atlas.ground.image,-atlas.margin,-atlas.margin,atlas.ground.width,atlas.ground.height);
  g.restore();
}

function paintBoardPieces(g,tiles,model,scale,territories,sitesInView,bounds){
  const pitch=model.pitch||1,piece=(tile,paint)=>upright(g,...pos(tile.q,tile.r),pitch,paint);
  for(const tile of tiles){
    if(model.clearedTiles.has(tile.id))continue;
    const holding=model.board[tile.id];
    if(!holding)continue;
    const [x,y]=pos(tile.q,tile.r);
    if(x<bounds.left-W || x>bounds.right+W || y<bounds.top-H || y>bounds.bottom+H)continue;
    if(model.showResources && holding.resource){
      piece(tile,()=>drawResource(g,x,y,holding.resource,Boolean(tile.landmark)));
    }else if(territories && holding.owner!=null && holding.level>0 && !tile.landmark && (!model.fog || model.fog.visible.has(tile.id))){
      piece(tile,()=>{
        town(g,x+1,y+5,5.5,5.3,5+holding.level*2,2,true);
        if(holding.level>1)town(g,x-5,y+8,4,4,5,3,true);
      });
    }
  }
  for(const {tile,site} of sitesInView)
    paintAtlasSite(g,tile,site,{pitch,scale,color:site.owner==null?'#a49778':factionColor(model,site.owner)});
  drawBarbarians(g,model,pos);
  for(const city of model.cities)if(city.originalSeat!=null){
    const tile=model.byId.get(city.tile);if(!tile || (model.fog && !model.fog.visible.has(city.tile)))continue;
    const [x,y]=pos(tile.q,tile.r);piece(tile,()=>flag(g,x+22,y+8,factionColor(model,city.seat)));
  }
}

function paintChartLabels(g,tiles,model,scale,territories,unitBoxes,cityBoxes,viewport){
  const {board}=model,pitch=model.pitch||1,getFaction=owner=>factionColor(model,owner);
  const region=model.region||getMap('la'),labelScale=model.scene?Math.min(1.30,1.12/scale):Math.max(.78,Math.min(1.30,.96/scale));
  const labelBounds=[],printedWater=new Set(),language=getLanguage();
  const surveyed=id=>model.byId.has(id) && (!model.fog || model.fog.explored.has(id));
  const inView=([left,top,right,bottom])=>left>=viewport[0] && top>=viewport[1] && right<=viewport[2] && bottom<=viewport[3];
  const clearChart=rect=>inView(rect) && surveyedBox(rect,surveyed,model.yaw);
  function placeLabel(x,y,name,id){
    g.save();g.font='600 12.2px Georgia,serif';
    const half=(g.measureText(name).width+16)*labelScale/2,height=9.5*labelScale/pitch;g.restore();
    let best,minimum=Infinity;
    for(const [dx,dy] of [[0,0],[12,-7],[-12,-7],[23,-4],[-23,-4],[9,11],[-9,11],[25,8],[-25,8],[0,-11],[0,18],[0,28]]){
      const [xx,yy]=model.yaw ? [x+dx,y+dy] : fitAtlasCaption(x+dx,y+dy,half,height,region);
      const rect=[xx-half,yy-height,xx+half,yy+height];
      if(!clearChart(rect) || cityBoxes.some(box=>boxesOverlap(rect,box,2/scale)))continue;
      let score=Math.abs(xx-x)*.7+Math.abs(yy-y);
      if(!clearOfMapSymbols(rect,model,pitch,id))score+=1000;
      for(const box of unitBoxes.concat(labelBounds)){
        score+=Math.max(0,Math.min(rect[2],box[2])-Math.max(rect[0],box[0]))*
               Math.max(0,Math.min(rect[3],box[3])-Math.max(rect[1],box[1]))*2.4;
      }
      if(score<minimum){minimum=score;best={xx,yy,rect};}
      if(score===0)break;
    }
    if(!best)return null;
    labelBounds.push(best.rect);return [best.xx,best.yy];
  }
  for(const t of tiles){
    const place=getAtlasPlace(t,board[t.id],model.sites.get(t.id));
    if(!place || model.cityTiles.has(t.id))continue;
    const span=place.landmark==='goldengate' && model.scene?.goldenGate;
    const [x,y]=span?elevatedPoint(model,...span):tilePoint(model,t),owner=board[t.id]?.owner;
    const name=translate(place.name);
    const lx=x+(place.landmark==='hollywood'?-22:place.landmark==='griffith'?15:0);
    const ly=y+(place.landmark==='hollywood'?18:place.landmark==='griffith'?28:24);
    const point=placeLabel(lx,ly,name,t.id);
    if(point)upright(g,...point,pitch,()=>label(g,name,...point,owner!=null && territories?getFaction(owner):'#a5997a',labelScale));
  }
  if(scale>.45 && region.waterways){
    for(const {name,tile,alternates} of model.waterCaptions||[]){
      if(printedWater.has(translate(name)))continue;
      const caption=translate(name),size=Math.max(12,Math.min(20,12/scale));
      g.save();g.font=cartographicFont(size,language);g.textAlign='center';g.textBaseline='middle';
      const half=g.measureText(caption).width/2+2,occupied=[...cityBoxes,...unitBoxes,...labelBounds];
      for(const candidate of [tile,...alternates]){
        const [x,y]=overlayPoint(model,...pos(candidate.q,candidate.r)),box=[x-half,y+5+size/2-size/(2*pitch),x+half,y+5+size/2+size/(2*pitch)];
        if(occupied.some(other=>boxesOverlap(box,other,2/scale)))continue;
        if(!clearChart(box) || !clearOfMapSymbols(box,model,pitch))continue;
        upright(g,x,y+5+size/2,pitch,()=>{
          g.strokeStyle='#305d69cf';g.lineJoin='round';g.lineWidth=1.85;g.strokeText(caption,x,y+5+size/2);
          g.fillStyle='#e3efe0';g.fillText(caption,x,y+5+size/2);
        });labelBounds.push(box);printedWater.add(caption);break;
      }
      g.restore();
    }
  }
  const fixedBoxes=cityBoxes.concat(unitBoxes);
  function paintGroundName(tile,text,district){
    const [x,y]=overlayPoint(model,...pos(tile.q,tile.r));
    // Skip offscreen tiles before measuring or testing nearby resource icons.
    if(x<viewport[0]-W || x>viewport[2]+W || y<viewport[1]-H || y>viewport[3]+H)return;
    const name=translate(text),height=(district?9:8)/pitch;
    g.save();g.font=cartographicFont(district?13:11,language);g.textAlign='center';g.textBaseline='middle';
    const half=g.measureText(name).width/2+2;
    const hasDeposit=model.showResources && board[tile.id]?.resource;
    const offsets=hasDeposit?[district?14:15,-14,0,-32/pitch,-48/pitch,32/pitch]:[district?14:15,-14,0];
    for(const dy of offsets){
      const yy=y+dy,box=[x-half,yy-height,x+half,yy+height];
      if(!clearChart(box) || fixedBoxes.some(b=>boxesOverlap(box,b,2/scale)) ||
        labelBounds.some(b=>boxesOverlap(box,b,2/scale)) || !clearOfMapSymbols(box,model,pitch))continue;
      upright(g,x,yy,pitch,()=>{
        g.lineJoin='round';g.lineWidth=district?1.65:1.55;
        g.strokeStyle=district?'#495641d1':'#4c5944c4';g.strokeText(name,x,yy);
        g.fillStyle=district?'#eee1bd':'#f6e6bf';g.fillText(name,x,yy);
      });
      labelBounds.push(box);
      break;
    }
    g.restore();
  }
  if(scale>.88){
    for(const tile of tiles){
      if(tile.localityLabel && !tile.waterway && !model.clearedTiles.has(tile.id))paintGroundName(tile,tile.locality,false);
    }
  }
  if(scale>1.02){
    const names=region.districts;
    for(const tile of tiles){
      if(tile.namedCenter!==false && names.includes(tile.name) && !model.clearedTiles.has(tile.id) &&
        !getAtlasPlace(tile,board[tile.id],model.sites.get(tile.id)))paintGroundName(tile,tile.name,true);
    }
  }
  if(model.nameTiles!==tiles || model.nameRegion!==region){
    model.nameTiles=tiles;model.nameRegion=region;model.nameSurvey=geographicSurvey(region,tiles);
  }
  const occupied=[...cityBoxes,...unitBoxes,...labelBounds];
  for(const name of geographicLayout(g,model.nameSurvey,scale,pitch,language,model.yaw)){
    if(printedWater.has(name.text))continue;
    // At archipelago scale a single island name spans many tiny resource
    // models. Units, city plates and other labels still get their own space.
    const overviewIsland=name.kind==='island' && scale<=.65;
    const anchor=name.positions.find(({rect})=>inView(rect) && !occupied.some(b=>boxesOverlap(rect,b,3/scale)) && (overviewIsland || clearOfMapSymbols(rect,model,pitch)));
    if(!anchor)continue;
    const {x,y,rect}=anchor,water=name.kind==='water' || name.kind==='inlet';
    upright(g,x,y,pitch,()=>{
      g.save();g.font=name.font;g.textAlign='center';g.textBaseline='middle';g.lineJoin='round';
      g.strokeStyle=overviewIsland?'#fff2cd':water?'#285d69c9':'#485846b8';
      g.lineWidth=overviewIsland?2.4/scale:water?1.75:1.65;
      g.strokeText(name.text,x,y);
      g.fillStyle=overviewIsland?'#253c35':water?'#e0eee0':'#f2e8c8';g.fillText(name.text,x,y);g.restore();
    });
    occupied.push(rect);
  }
  return occupied;
}
import { getMap, getMovePath, UNIT_TYPES } from './rules.js';
import {unitLayer} from './unit-occupancy.js';
import { drawUnitArt } from './unit-art.js';
export function createAtlas(host, options = {}) {
  const canvas=document.createElement('canvas');
  canvas.translate=false;
  canvas.setAttribute('role','group');canvas.tabIndex=0;
  Object.assign(canvas.style,{display:'block',height:'100%',width:'100%',touchAction:'none',cursor:'grab',position:'absolute',inset:'0'});
  host.appendChild(canvas);
  const screen=canvas.getContext('2d'), input=new AbortController(), pointers=new Map();
  let tiles=options.tiles||getMap('la').tiles, model={selectedId:options.selectedId||null,hoverId:null,board:{},players:[],units:[],cities:[],cityTiles:new Set(),sites:new Map(),clearedTiles:new Set(),siteRows:[],hitUnits:[],motions:[],selectedUnitId:null,haveState:false,moveTiles:[],attackTiles:[],byId:new Map(tiles.map(t=>[t.id,t]))};
  let replay=null,returnCamera=null,lastCameraInput=-Infinity,spectatorSpeed=1;
  let followPan=null,painted=false;
  function manualCamera(){returnCamera=null;lastCameraInput=performance.now();}
  let background=null,boxW=1,boxH=1,base=1,zoom=1,cx=0,cy=0,request=0,resizeFrame=0;
  let zoomAnimation=null;
  let reliefView=options.reliefView!==false,tilt=normalizeMapTilt(options.tilt),bearing=normalizeMapBearing(options.bearing);
  const pitch=()=>reliefView?Math.cos(tilt*Math.PI/180):1;
  function syncProjection(){
    model.pitch=pitch();
    model.yaw=reliefView?bearing*Math.PI/180:0;
    model.cosYaw=Math.cos(model.yaw);model.sinYaw=Math.sin(model.yaw);
  }
  const scene=createAtlasScene(model,seat=>factionColor(model,seat));
  let renderer=null;
  model.scene=reliefView?scene:null;
  const camera=()=>({cx,cy,scale:base*zoom,pitch:model.pitch,yaw:model.yaw,width:boxW,height:boxH});
  syncProjection();
  let labels=true,showMarkers=true,territories=true,grid=true,fresh=true,pendingFocus=null,gesture=null,didDrag=false,disposed=false;
  const gameMap=host.matches?.('#atlas, .watch-map');
  let idleTimer=0,idleFrame=0,inView=false,overlay=null,elapsed=0,lastTick=null;
  const reduced=gameMap && window.matchMedia?.('(prefers-reduced-motion: reduce)');
  const minimap=gameMap ? createMinimap(host,{
    signal:input.signal,schedule,color:seat=>factionColor(model,seat),
    navigate(x,y){
      if(gesture)return;
      followPan=null;options.onNavigate?.();manualCamera();zoomAnimation=null;
      centerAt(x,y);schedule();
    }
  }) : null;
  let frame=chartFrame(tiles), mesh=chartMesh(tiles), extent=chartExtent(tiles);
  let scenicBounds=surroundExtent(extent),rim=perimeterTiles(tiles),outside=exteriorPath(scenicBounds,frame);
  let fringe=scenicFringe(model.region,model.byId,scenicBounds),banks=null;
  let bankTiles=null,previousEdge=null,previousFringe=null;
  function updateScenery(){
    const fog=model.fog,edge=fog?.edgeChart;
    const sameChart=fringe===previousFringe && bankTiles===fog?.knownTiles && edge?.size===previousEdge?.size &&
      (!edge || [...edge].every(id=>previousEdge.has(id)));
    model.scenery=chartedScenery(fringe,model.byId,fog);
    if(!sameChart)banks=fog?mistBanks(fog.explored,model.byId,model.scenery):null;
    bankTiles=fog?.knownTiles;previousEdge=edge;previousFringe=fringe;
  }
  updateScenery();
  let landmarkTiles=tiles.filter(tile=>tile.landmark);
  let cityMarks=[],cityCamera=null;
  function forgetBackground(){background?.buffer.close?.();background=null;}
  function ensureBackground() {
    if(background)return;
    const region=model.region||getMap('la'),paper=region.waterways?getMap(region.id,region.mapSize):region;
    background=renderAtlas(paper.tiles,paper,landmarkTiles,!region.waterways,model.clearedTiles);
  }
  // Only a visible, live board advances the landscape clock. A detached map,
  // hidden tab, static preview or software renderer keeps its regular event-driven draws.
  function moving(){
    return !disposed && inView && landscapeMotion() && !document.hidden && !reduced?.matches &&
      reliefView && model.state && renderer?.supportsMotion && boxW>1 && boxH>1;
  }
  function clock(now){
    if(!moving()){lastTick=null;return elapsed;}
    if(lastTick!=null)elapsed+=Math.max(0,now-lastTick)/1000;
    lastTick=now;
    return elapsed;
  }
  function cancelIdle(){
    if(idleTimer)clearTimeout(idleTimer);
    if(idleFrame)cancelAnimationFrame(idleFrame);
    idleTimer=idleFrame=0;
  }
  function pause(){
    cancelIdle();lastTick=null;
    if(overlay){overlay.width=overlay.height=1;overlay=null;}
  }
  function visibility(){
    if(moving())schedule();
    else pause();
  }
  if(gameMap && typeof IntersectionObserver==='function'){
    const watcher=new IntersectionObserver(entries=>{
      const last=entries.at(-1);
      inView=last.isIntersecting && last.intersectionRatio>0;
      visibility();
    },{threshold:[0,.01]});
    watcher.observe(host);
    input.signal.addEventListener('abort',()=>watcher.disconnect(),{once:true});
    document.addEventListener('visibilitychange',visibility,{signal:input.signal});
    document.addEventListener('coast-landscape-motion',visibility,{signal:input.signal});
    reduced?.addEventListener?.('change',visibility,{signal:input.signal});
  }
  function paper(ctx,cam,dpi){
    ctx.setTransform(dpi,0,0,dpi,0,0);
    paintChartMargin(ctx,boxW,boxH,reliefView);
    ctx.save();ctx.translate(boxW/2,boxH/2);ctx.scale(cam.scale,cam.scale*cam.pitch);ctx.rotate(cam.yaw);ctx.translate(-cam.cx,-cam.cy);
    ctx.clip(frame);
    paintMist(ctx,scenicBounds,banks);ctx.restore();
  }
  function stampOverlay(){
    screen.setTransform(1,0,0,1,0,0);
    screen.drawImage(overlay,0,0);
  }
  // While the camera and pieces are still, reuse the exact surveyed scene
  // and transparent label layer. Any normal redraw preempts this idle work.
  function animate(cam,instances,dpi,cost){
    if(request || !moving())return;
    const interval=standardMapResolution() || boxW<820 || boxH<510 || cam.scale<.45 || canvas.width*canvas.height>4e6 ? 90 : 50;
    idleTimer=setTimeout(()=>{
      idleTimer=0;
      if(!moving())return;
      idleFrame=requestAnimationFrame(()=>{
        idleFrame=0;
        if(!moving() || !overlay)return;
        const now=performance.now();
        paper(screen,cam,dpi);
        renderer.draw(screen,cam,instances,{pixelRatio:dpi,time:clock(now),ambientOnly:true});
        stampOverlay();
        animate(cam,instances,dpi,performance.now()-now);
      });
    },Math.max(interval-cost,2*cost));
  }
  function draw(frameTime){
    request=0;if(disposed||boxW<2||boxH<2)return;
    const now=performance.now();
    // Advance the camera only in the frame that paints it. A separate
    // animation callback left the picker one zoom step ahead of the canvas.
    if(zoomAnimation){
      const {from,to,start,x,y}=zoomAnimation;
      const f=Math.max(0,Math.min(1,(frameTime-start)/145));
      if(f===1)zoomAnimation=null;
      else schedule();
      applyZoom(from+(to-from)*(1-(1-f)**3),x,y);
    }
    if(followPan)advanceFollow(now);
    painted=true;
    const poses=unitPoses(model,now),cam=camera();
    const dpi=canvas.width/boxW,s=base*zoom,sy=s*pitch();
    paper(screen,cam,dpi);
    let instances,ctx=screen;
    if(reliefView){
      renderer ||= createMeshRenderer({onInvalidate:schedule});
      const replayingParty=arrangeReplay(model,poses,replay,now);
      instances=scene.collect(cam,territories,grid,replayingParty,renderer.supportsMotion);
      for(const pose of poses.paint)pose.color=pose.u.kind==='wild'?'#a65447':factionColor(model,pose.u.seat);
      instances.push(...spatialUnits(model,poses,now,cam));
      renderer.draw(screen,cam,instances,{pixelRatio:dpi,time:clock(now)});
      if(!request && !poses.active && !(gesture && didDrag) && moving() && instances.length){
        overlay ||= document.createElement('canvas');
        if(overlay.width!==canvas.width)overlay.width=canvas.width;
        if(overlay.height!==canvas.height)overlay.height=canvas.height;
        ctx=overlay.getContext('2d') || screen;
        if(ctx!==screen){
          ctx.setTransform(1,0,0,1,0,0);ctx.clearRect(0,0,canvas.width,canvas.height);
          ctx.setTransform(dpi,0,0,dpi,0,0);
        }
      }
    }else ensureBackground();
    const groundProject=(x,y)=>cameraProject(cam,x,y);
    const project=reliefView?(x,y)=>projectMeshPoint(cam,x,y,scene.height(x,y)):groundProject;
    const unitBoxes=overlayUnitBoxes(model,s,poses),[u0,v0]=overlayPoint(model,cx,cy);
    // Reserve the route marker in the same plane as the unit badges, so
    // nearby city names cannot hide the proposed stop on a compact map.
    const stop=model.reviewPath?.length>1 && model.byId.get(model.reviewPath.at(-1));
    if(stop){
      const [u,v]=tilePoint(model,stop),dx=Math.max(7,12/s),dy=Math.max(7,12/sy);
      unitBoxes.push([u-dx,v+4-dy,u+dx,v+4+dy]);
    }
    const overlayScreen=(u,v)=>[boxW/2+(u-u0)*s,boxH/2+(v-v0)*sy];
    const screenOverlay=(x,y)=>[u0+(x-boxW/2)/s,v0+(y-boxH/2)/sy];
    const view=clearView();
    minimap?.(model,extent,cam,view,territories);
    ctx.font=cityFont(s);
    cityMarks=planCityLabels({forecasts:model.borderForecasts,cities:model.cities,units:model.units,byId:model.byId,visible:model.fog?.visible,seat:model.state?.intel?.seat,
      selectedTile:model.selectedId,project,view,scale:s,
      unitBoxes:unitBoxes.map(([a,b,c,d])=>[...overlayScreen(a,b),...overlayScreen(c,d)]),measure:name=>ctx.measureText(name).width});
    cityCamera={s,cx,cy,boxW,boxH,pitch:cam.pitch,yaw:cam.yaw};
    const cityBoxes=cityMarks.flatMap(({x,y,radius,box,hpBox})=>[[x-radius,y-radius,x+radius,y+radius],...(box || hpBox?[box || hpBox]:[])])
      .map(([a,b,c,d])=>[...screenOverlay(a,b),...screenOverlay(c,d)]);
    ctx.save();ctx.translate(boxW/2,boxH/2);ctx.scale(s,sy);ctx.rotate(cam.yaw);ctx.translate(-cx,-cy);
    const surveyed=model.fog?.knownTiles || tiles,halfW=boxW/(2*s),halfH=boxH/(2*sy);
    const bounds=cameraGroundBounds(cam);
    if(reliefView){
      paintCampaignLens(ctx,model.campaignLens,model,hexPath,bounds,s);
      paintCitySiteBoundary(ctx,model.citySiteBoundary,s,pitch());
    }else{
      ctx.save();ctx.clip(frame);
      const {buffer,margin,resolution}=background;
      const originX=background.left??-margin,originY=background.top??-margin;
      if(model.fog){ctx.save();ctx.clip(model.fog.window);}
      const visible=model.fog?.extent||extent;
      const bx=Math.max(originX,cx-boxW/(2*s)-2,visible.left-2),by=Math.max(originY,cy-boxH/(2*sy)-2,visible.top-2);
      const bw=Math.min(buffer.width/resolution+originX,cx+boxW/(2*s)+2,visible.right+2)-bx;
      const bh=Math.min(buffer.height/resolution+originY,cy+boxH/(2*sy)+2,visible.bottom+2)-by;
      if(bw>0&&bh>0)ctx.drawImage(buffer,(bx-originX)*resolution,(by-originY)*resolution,
        bw*resolution,bh*resolution,bx,by,bw,bh);
      paintDepositGround(ctx,background,model,surveyed);
      const sitesInView=model.siteRows.filter(row=>Math.abs(row.x-cx)<boxW/(2*s)+W && Math.abs(row.y-cy)<boxH/(2*sy)+H*2);
      for(const {tile,site} of sitesInView)drawSiteFoundation(ctx,tile,atlasFoundationKind(site));
      inkTidalShelves(ctx,surveyed);
      if(model.region?.waterways){
        inkWaterways(ctx,model.region,{relief:false,pitch:1});
        for(const bridge of model.region.waterways.crossings || []){
          inkRiverBridge(ctx,model.region.byId[bridge.a],model.region.byId[bridge.b],{relief:false,pitch:1});
        }
      }
      if(grid)inkHexGrid(ctx,mesh,s);
      paintCampaignLens(ctx,model.campaignLens,model,hexPath,{
        left:cx-boxW/(2*s),right:cx+boxW/(2*s),top:cy-boxH/(2*sy),bottom:cy+boxH/(2*sy)
      },s);
      inkBoardTerritory(ctx,surveyed,model,s,territories);
      if(model.fog)ctx.restore();
      ctx.restore(); // Playable ground ends at its surveyed boundary.

      ctx.save();ctx.clip(outside,'evenodd');
      for(const tile of model.scenery.values()){
        const [x,y]=pos(tile.q,tile.r);
        if(x<bounds.left-W || x>bounds.right+W || y<bounds.top-H || y>bounds.bottom+H)continue;
        let shores=0;
        if(tile.terrain!=='ocean' && !tile.waterway)for(let k=0;k<6;k++){
          const id=idFor(...adjacent(tile.q,tile.r,k));
          const neighbor=model.scenery.get(id) || ((!model.fog || model.fog.explored.has(id)) && model.byId.get(id));
          if(neighbor && (neighbor.terrain==='ocean'||neighbor.waterway))shores |= 1<<k;
        }
        paintScenicDistrict(ctx,tile,shores);
      }
      for(const tile of rim){
        if((!model.fog || model.fog.explored.has(tile.id)) && tile.landmark && !model.clearedTiles.has(tile.id))printedLandmark(ctx,tile);
      }
      ctx.restore();
      if(model.fog){ctx.save();ctx.clip(model.fog.pieces,'evenodd');}
      paintBoardPieces(ctx,surveyed,model,s,territories,sitesInView,bounds);
      if(model.fog)ctx.restore();
    }
    ctx.save();ctx.clip(frame);
    if(model.fog)ctx.clip(model.fog.window);
    tacticalLayer(ctx,model,s);
    ctx.rotate(-cam.yaw);
    projectedRoute(ctx,model,s);settlementMarkers(ctx,model,s);
    const viewport=[u0-halfW,v0-halfH,u0+halfW,v0+halfH];
    const occupied=labels?paintChartLabels(ctx,surveyed,model,s,territories,unitBoxes,cityBoxes,viewport):cityBoxes.concat(unitBoxes);
    if(showMarkers && model.showResources){
      const markers=resourceMarkers(model,surveyed,s,(x,y)=>elevatedPoint(model,x,y),occupied,viewport);
      paintResourceMarkers(ctx,markers,s,model.pitch);
      cityCamera.markers=markers;
    }
    if(model.fog && !reliefView){ctx.fillStyle='#24333c9c';ctx.fill(model.fog.memory);}
    ctx.restore();
    inkChartFrame(ctx,frame,cam,dpi);
    ctx.save();ctx.rotate(-cam.yaw);
    if(reliefView)hostileHealth(ctx,model,s);
    if(paintUnits(ctx,model,s,now,poses))schedule();
    ctx.restore();
    paintHexFocus(ctx,model,s);
    paintWorkSurvey(ctx,model,s,hexPath,(q,r)=>overlayToWorld(model,...elevatedPoint(model,...pos(q,r))));
    // The pin must be in sight; its linked nameplate may extend beyond the
    // explored terrain or the coast without disclosing neighbouring tiles.
    ctx.save();ctx.setTransform(dpi,0,0,dpi,0,0);
    paintCityLabels(ctx,cityMarks,s,seat=>factionColor(model,seat));ctx.restore();
    ctx.save();if(model.fog)ctx.clip(model.fog.pieces,'evenodd');
    if(replay){
      ctx.rotate(-cam.yaw);
      const markers=reliefView?{...replay,to:elevatedPoint(model,...replay.to),from:replay.from&&elevatedPoint(model,...replay.from)}:replay;
      if(paintBattleReport(ctx,markers,s,now,pitch(),reliefView))schedule();
    }
    ctx.restore();
    ctx.restore();
    // A very light vignette holds together all the terrain colours at the edge of the atlas.
    const shadow=ctx.createRadialGradient(boxW*.49,boxH*.45,Math.min(boxW,boxH)*.34,boxW*.5,boxH*.49,Math.hypot(boxW,boxH)*.57);
    shadow.addColorStop(0,'#13212700');shadow.addColorStop(1,reliefView?'#15283222':'#15283236');ctx.fillStyle=shadow;ctx.fillRect(0,0,boxW,boxH);
    if(ctx!==screen){
      stampOverlay();
      animate(cam,instances,dpi,performance.now()-now);
    }
  }
  function schedule(){cancelIdle();if(!request&&!disposed)request=requestAnimationFrame(draw);}
  function updateMapHelp(){
    // The spectator board manages its own translations and skips the DOM observer.
    const region=model.region?.name || 'Los Angeles';
    canvas.setAttribute('aria-label',translate(region+' strategy map. Use arrow keys to preview a district. Press Enter or Space to select it. Use plus and minus to zoom, and Home to reset the view.'));
    canvas.setAttribute('aria-description',!reliefView?'':getLanguage()==='zh-CN'
      ? '按住鼠标右键或按住 Shift 键拖动：左右旋转地图，上下调整倾角。触屏上用双指同向滑动可调整视角，捏合或张开可缩放。'
      : 'Right-drag or hold Shift and drag. Move left or right to rotate the map and up or down to tilt it. On touchscreens, slide two fingers together to turn and tilt, or pinch to zoom.');
  }
  updateMapHelp();
  document.addEventListener('civitas-language',()=>{updateMapHelp();schedule();},{signal:input.signal});
  function clearView(){
    return chartViewport(boxW,boxH,options.viewInsets?.());
  }
  function bound(){
    // An edge tile must be pannable into the middle of the open map.
    // Retain a small strip of the survey at the furthest manual pan.
    const view=clearView(),s=base*zoom;
    const [shiftX,shiftY]=overlayToWorld(model,(boxW/2-view.x)/s,(boxH/2-view.y)/(s*pitch()));
    const padX=Math.min(W*.55,.12*view.width/s),padY=Math.min(H*.65,.12*view.height/(s*pitch()));
    cx=Math.max(extent.left+shiftX-padX,Math.min(extent.right+shiftX+padX,cx));
    cy=Math.max(extent.top+shiftY-padY,Math.min(extent.bottom+shiftY+padY,cy));
  }
  function centerAt(x,y){
    const next=centeredCamera(camera(),x,y,clearView());
    cx=next.cx;cy=next.cy;
    bound();
  }
  // Track the ground under the open viewport, independently of zoom and orbit.
  // Each new scene replaces the destination from the last painted position.
  function followPoint([x,y]){
    if(followPan?.x===x && followPan.y===y)return;
    const view=clearView(),[px,py]=cameraProject(camera(),x,y);
    const distance=Math.hypot(px-view.x,py-view.y);
    if(distance<1 || window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){
      followPan=null;centerAt(x,y);schedule();return;
    }
    const [fromX,fromY]=toWorld(view.x,view.y);
    const span=Math.min(660,320+420*distance/Math.hypot(view.width,view.height));
    followPan={x,y,fromX,fromY,span,progress:0,last:performance.now()};
    schedule();
  }
  function followDuration(){
    return Math.max(90,followPan.span/Math.sqrt(spectatorSpeed));
  }
  function advanceFollow(now){
    const pan=followPan;
    // Keep the ground still between pressing a tile and choosing to drag it.
    if(gesture?.kind==='pan')return;
    // Even a slow 3D frame or a burst at 32× should show intermediate positions.
    const step=Math.min(.2,Math.max(0,now-pan.last)/followDuration());
    pan.last=now;
    const t=pan.progress=Math.min(1,pan.progress+step);
    if(t===1){centerAt(pan.x,pan.y);followPan=null;return;}
    const ease=t*t*(3-2*t);
    centerAt(pan.fromX+(pan.x-pan.fromX)*ease,pan.fromY+(pan.y-pan.fromY)*ease);
    schedule();
  }
  function obscured(x,y,pad){
    const view=clearView(),s=base*zoom;
    const [px,py]=cameraProject(camera(),x,y);
    return px<view.left+pad || px>view.left+view.width-pad || py<view.top+pad || py>view.top+view.height-pad;
  }
  function resetCenter(){centerAt((extent.left+extent.right)/2,(extent.top+extent.bottom)/2);}
  function referenceScale(){
    return Math.max(boxW/(extent.width+197),boxH/((extent.height+175)*pitch()),Math.min(boxW/(W*15.65),boxH/(ROW*12.55*pitch())));
  }
  function measure(){
    const rect=host.getBoundingClientRect();boxW=Math.round(rect.width);boxH=Math.round(rect.height);
    if(boxW<2||boxH<2){pause();return;}
    base=referenceScale();
    const dpr=Math.min(standardMapResolution()?1:2,window.devicePixelRatio||1);canvas.width=Math.round(dpr*boxW);canvas.height=Math.round(dpr*boxH);
    if(pendingFocus){
      centerAt(...pendingFocus);pendingFocus=null;
    }else if(fresh)resetCenter();
    else bound();
    fresh=false;schedule();
  }
  function hoverTile(id){
    if(model.hoverId===id)return;
    model.hoverId=id;
    model.previewPath=model.state&&model.selectedUnitId&&model.moveTiles.includes(id)?getMovePath(model.state,model.selectedUnitId,id):[];
    options.onHover?.(id);schedule();
  }
  function local(e){const r=canvas.getBoundingClientRect();return [e.clientX-r.left,e.clientY-r.top];}
  function toWorld(x,y){return cameraUnproject(camera(),x,y);}
  function hitUnitAt(x,y){
    const [wx,wy]=toWorld(x,y);
    if(model.fog && !reliefView){
      const id=chartHit(wx,wy,id=>model.byId.has(id));
      if(id && !model.fog.explored.has(id))return null;
    }
    const [ux,uy]=overlayPoint(model,wx,wy);
    const shield=model.hitUnits.findLast(u=>{
      const [left,top,right,bottom]=u.shieldBounds;
      return ux>=left && ux<=right && uy>=top && uy<=bottom;
    });
    if(shield)return {unit:shield,shield:true};
    let unit,nearest=-Infinity;
    if(reliefView){
      for(const hit of model.hitUnits){
        if(!hit.layout)continue;
        const depth=armyHit(hit.layout,ux,uy);
        if(depth>nearest){nearest=depth;unit=hit;}
      }
    }else unit=model.hitUnits.findLast(u=>Math.abs(wx-u.x)<=u.width && wy>u.y-u.height && wy<u.y+5);
    return unit ? {unit,shield:false,depth:nearest} : null;
  }
  function hit(x,y){
    return reliefView?scene.terrainAt(camera(),x,y):chartHit(...toWorld(x,y),id=>model.byId.has(id));
  }
  function pointerTarget(x,y) {
    const piece=hitUnitAt(x,y),unit=piece?.unit,tile=hit(x,y);
    const siegeHex=model.cityLabelPicking!==false && model.cityTiles.has(tile) && model.attackTiles.includes(tile);
    const current=cityCamera && cityCamera.s===base*zoom && cityCamera.cx===cx && cityCamera.cy===cy &&
      cityCamera.boxW===boxW && cityCamera.boxH===boxH && cityCamera.pitch===pitch() && cityCamera.yaw===model.yaw;
    // Nameplates and HP plates paint above the armies. An available order
    // underneath a different city's plate still passes through cityLabelAt.
    const city=current && cityLabelAt(cityMarks,x,y,siegeHex ? tile : unit?.tile || tile,model);
    if(city)return {id:city,city:true};
    // Upright figures can project into a neighboring hex, especially in
    // relief. Keep its highlighted city target and the figure's explicit shield.
    if(siegeHex && !(piece?.shield && unit.tile!==tile))return {id:tile,city:true};
    if(piece?.shield)return {id:unit.tile,unit};
    const available=model.moveTiles.includes(tile)||model.attackTiles.includes(tile)||model.workSites?.includes?.(tile);
    const site=reliefView && !available ? scene.siteAt(camera(),...toWorld(x,y),tile) : null;
    if(unit && (!site || piece.depth>=site.depth))return {id:unit.tile,unit};
    // Signs sit over the relief. Keep the underlying hex for every order,
    // including taps just outside a highlighted move or construction site.
    if(current && cityCamera.markers?.length && showMarkers && model.showResources &&
      model.cityLabelPicking!==false && !model.moveTiles.length && !model.attackTiles.length && !model.workSites?.length){
      const [wx,wy]=toWorld(x,y);
      const marker=resourceMarkerAt(cityCamera.markers,...overlayPoint(model,wx,wy),cityCamera.s,cityCamera.pitch);
      // The signs share the chart's flat coastline and exploration clips.
      if(marker && chartHit(wx,wy,id=>model.byId.has(id) && (!model.fog || model.fog.explored.has(id))))
        return {id:marker.id};
    }
    return {id:site?.tile||tile,city:Boolean(site && model.cityTiles.has(site.tile))};
  }
  function overviewZoom(){return mapFitZoom(clearView(),extent,base,pitch(),model.yaw);}
  function clampZoom(target){return Math.max(Math.min(.75,overviewZoom()),Math.min(3,target));}
  function applyZoom(target,x=boxW/2,y=boxH/2) {
    if(options.centerZoom?.()){const view=clearView();x=view.x;y=view.y;}
    const level=clampZoom(target),next=zoomedCamera(camera(),base*level,x,y);
    zoom=level;cx=next.cx;cy=next.cy;
    bound();options.onZoom?.(Math.round(zoom*100));
  }
  function setZoom(target,x,y) {
    zoomAnimation=null;
    applyZoom(target,x,y);
    schedule();
  }
  function animateZoom(target,x,y) {
    if(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches){setZoom(target,x,y);return;}
    zoomAnimation={from:zoom,to:clampZoom(target),start:performance.now(),x,y};
    schedule();
  }
  function on(name,fn,extra={}){canvas.addEventListener(name,fn,{...extra,signal:input.signal});}
  function setCameraAngles(tiltDegrees,bearingDegrees,source){
    const nextTilt=Number.isFinite(tiltDegrees)?normalizeMapTilt(tiltDegrees):tilt;
    const nextBearing=Number.isFinite(bearingDegrees)?normalizeMapBearing(bearingDegrees):bearing;
    const tiltChanged=nextTilt!==tilt,bearingChanged=nextBearing!==bearing;
    if(!tiltChanged && !bearingChanged)return;
    const view=clearView(),point=toWorld(view.x,view.y),previousZoom=zoom;
    tilt=nextTilt;bearing=nextBearing;syncProjection();
    cityCamera=null;model.hitUnits=[];
    if(tiltChanged){base=referenceScale();zoom=clampZoom(zoom);}
    centerAt(...point);schedule();
    if(zoom!==previousZoom)options.onZoom?.(Math.round(zoom*100));
    if(tiltChanged)options.onTilt?.(tilt,source);
    if(bearingChanged)options.onBearing?.(bearing,source);
  }
  function beginPair(){
    const [a,b]=pointers.values(),mid=[(a[0]+b[0])/2,(a[1]+b[1])/2];
    gesture={kind:'pair',touch:true,mode:reliefView?'pending':'pinch',a,b,mid,startX:mid[0],startY:mid[1],
      dist:Math.max(2,Math.hypot(a[0]-b[0],a[1]-b[1])),initialZoom:zoom,initialTilt:tilt,initialBearing:bearing};
  }
  function orbit(x,y){
    const targetTilt=gesture.initialTilt+(gesture.startY-y)/4;
    const targetBearing=gesture.initialBearing+(x-gesture.startX)/3;
    setCameraAngles(targetTilt,targetBearing,'drag');
    // Once tilt reaches its limit, reversing the drag takes effect immediately.
    if(targetTilt<minMapTilt || targetTilt>maxMapTilt){gesture.startY=y;gesture.initialTilt=tilt;}
  }
  function updatePair(finishing=false){
    const [a,b]=pointers.values(),g=gesture;
    const dxA=a[0]-g.a[0],dyA=a[1]-g.a[1],dxB=b[0]-g.b[0],dyB=b[1]-g.b[1];
    const mx=(a[0]+b[0])/2,my=(a[1]+b[1])/2;
    const distance=Math.hypot(a[0]-b[0],a[1]-b[1]);
    if(g.mode==='pending'){
      const travel=Math.hypot(mx-g.mid[0],my-g.mid[1]),spread=Math.abs(distance-g.dist);
      const bothMoving=Math.min(Math.hypot(dxA,dyA),Math.hypot(dxB,dyB))>=3;
      const together=dxA*dxB+dyA*dyB>0 && Math.hypot(dxA-dxB,dyA-dyB)<=Math.max(6,travel*.65);
      if(bothMoving && together && travel>=6 && spread<=Math.max(5,travel*.35)){
        g.mode='orbit';
      }else{
        // Touch hardware sends one finger's update at a time. Wait for its
        // partner before interpreting a partly reported slide as a pinch.
        const now=performance.now();g.firstMove??=now;
        if(!bothMoving && !finishing && now-g.firstMove<100)return;
        if(spread<6 && travel<6 && !finishing)return;
        g.mode='pinch';
        manualCamera();
      }
    }
    if(g.mode==='orbit'){orbit(mx,my);return;}
    setZoom(g.initialZoom*distance/g.dist,...g.mid);
    if(!options.centerZoom?.()){
      const next=pannedCamera(camera(),mx-g.mid[0],my-g.mid[1]);
      cx=next.cx;cy=next.cy;
    }
    g.mid=[mx,my];bound();schedule();
  }
  on('pointerdown',e=>{
    const mouse=e.pointerType==='mouse';
    const orbitDrag=mouse && reliefView && (e.button===2 || (e.button===0 && e.shiftKey));
    if(mouse && e.button!==0 && !orbitDrag)return;
    // Don't combine mouse/stylus button gestures with a touch already in progress.
    if(pointers.size && (e.pointerType!=='touch' || !gesture?.touch))return;
    const xy=local(e);pointers.set(e.pointerId,xy);zoomAnimation=null;
    canvas.setPointerCapture(e.pointerId);hoverTile(null);
    if(pointers.size===1){
      didDrag=orbitDrag;
      gesture=orbitDrag?{kind:'orbit',startX:xy[0],startY:xy[1],initialTilt:tilt,initialBearing:bearing}
        :{kind:'pan',start:xy,center:[cx,cy],touch:e.pointerType==='touch'};
      canvas.style.cursor=orbitDrag?'move':'grabbing';
    }else{
      didDrag=true;
      if(pointers.size===2)beginPair();
      else gesture={kind:'paused',touch:true};
    }
  });
  on('pointermove',e=>{
    const xy=local(e);
    if(!pointers.has(e.pointerId)){
      if(pointers.size)return;
      const {id}=pointerTarget(...xy);if(model.hoverId!==id){hoverTile(id);canvas.style.cursor=id?'pointer':'grab';}return;
    }
    pointers.set(e.pointerId,xy);
    if(gesture?.kind==='orbit')orbit(...xy);
    else if(gesture?.kind==='pair')updatePair();
    else if(gesture?.kind==='pan'){
      const dx=xy[0]-gesture.start[0],dy=xy[1]-gesture.start[1];
      if(Math.hypot(dx,dy)>4 && !gesture.panning){
        gesture.panning=true;didDrag=true;followPan=null;manualCamera();options.onNavigate?.();
      }
      if(gesture.panning){
        const next=pannedCamera({...camera(),cx:gesture.center[0],cy:gesture.center[1]},dx,dy);
        cx=next.cx;cy=next.cy;bound();schedule();
      }
    }
  });
  function finishPointer(e,allowSelect){
    if(!pointers.has(e.pointerId))return;
    if(gesture?.kind==='pair' && gesture.mode==='pending' && allowSelect)updatePair(true);
    if(!didDrag && allowSelect && pointers.size===1){
      manualCamera();
      const {id,unit,city}=pointerTarget(...local(e));
      if(id){model.selectedId=id;schedule();options.onSelect?.(id,unit?.id,city,e.pointerType);if(unit)options.onUnitSelect?.(unit.id,id);}
    }
    const wasOrbiting=gesture?.mode==='orbit';
    pointers.delete(e.pointerId);
    if(pointers.size===2)beginPair();
    else if(pointers.size===1){
      gesture=wasOrbiting?{kind:'paused',touch:true}
        :{kind:'pan',start:[...pointers.values()][0],center:[cx,cy],touch:true};
    }else if(!pointers.size){
      gesture=null;canvas.style.cursor='grab';
      if(followPan){followPan.last=performance.now();schedule();}
      else if(didDrag && moving())schedule();
    }
    if(canvas.hasPointerCapture(e.pointerId))canvas.releasePointerCapture(e.pointerId);
  }
  on('pointerup',e=>finishPointer(e,true));on('pointercancel',e=>finishPointer(e,false));
  on('lostpointercapture',e=>finishPointer(e,false));
  on('contextmenu',e=>{if(reliefView && e.button===2 && (!e.pointerType || e.pointerType==='mouse'))e.preventDefault();});
  on('pointerleave',()=>hoverTile(null));
  on('wheel',e=>{e.preventDefault();manualCamera();const xy=local(e);setZoom(zoom*Math.exp(-Math.max(-100,Math.min(100,e.deltaY))*.0019),...xy);},{passive:false});
  on('keydown',e=>{
    manualCamera();
    const home=model.units.find(unit=>unit.seat===model.state?.intel?.seat);
    const t=model.byId.get(model.hoverId)||model.byId.get(model.selectedId)||model.byId.get(home?.tile)||model.byId.get('11,7')||tiles[0];
    let target=null;
    const dirs={ArrowRight:1,ArrowLeft:4,ArrowUp:5,ArrowDown:2};
    if(e.key in dirs&&t){
      let side=dirs[e.key];
      if(reliefView && bearing){
        const cam=camera(),[sx,sy]=cameraProject(cam,...pos(t.q,t.r));
        const axisX=e.key==='ArrowRight'?1:e.key==='ArrowLeft'?-1:0;
        const axisY=e.key==='ArrowDown'?1:e.key==='ArrowUp'?-1:0;
        // Compare all six projected edges. Start from north-up's usual
        // neighbor so exact diagonal ties retain the familiar navigation.
        let alignment=-Infinity;
        for(let i=0;i<6;i++){
          const candidate=(dirs[e.key]+i)%6;
          const [x,y]=cameraProject(cam,...pos(...adjacent(t.q,t.r,candidate)));
          const score=(axisX*(x-sx)+axisY*(y-sy))/Math.hypot(x-sx,y-sy);
          if(score>alignment+1e-10){alignment=score;side=candidate;}
        }
      }
      target=model.byId.get(idFor(...adjacent(t.q,t.r,side)));e.preventDefault();
    }
    if(target){followPan=null;options.onNavigate?.();hoverTile(target.id);const [px,py]=pos(target.q,target.r);if(obscured(px,py,24))centerAt(px,py);schedule();}
    if(['+','=','-','Home'].includes(e.key)){e.preventDefault();if(e.key==='Home')api.reset();else api.zoomBy(e.key==='-'?1/1.2:1.2);}
    if((e.key==='Enter'||e.key===' ')&&t){
      e.preventDefault();
      const units=model.units.filter(u=>u.tile===t.id);
      const previous=model.selectedId===t.id?units.findIndex(u=>u.id===model.selectedUnitId):-1;
      const city=model.cityTiles.has(t.id) && previous===units.length-1;
      const unit=city?null:units[previous+1] || units[0];
      model.selectedId=t.id;
      options.onSelect?.(t.id,unit?.id,city);
      if(unit)options.onUnitSelect?.(unit.id,t.id);
      schedule();
    }
  });
  const observer=new ResizeObserver(()=>{cancelAnimationFrame(resizeFrame);resizeFrame=requestAnimationFrame(measure);});observer.observe(host);
  const stopResolutionListener=onMapResolutionChange(measure);
  const api={
    update(o={}){
      if(cityCamera)cityCamera.markers=null;
      const region=o.state?getMap(o.state):model.region;
      const nextTiles=o.tiles||region?.tiles;
      const sameSurvey=Boolean(region?.waterways && model.region?.waterways && o.campaignKey &&
        o.campaignKey===model.campaignKey && region.id===model.region.id && region.mapSize===model.region.mapSize);
      model.campaignKey=o.campaignKey;
      if(region && region!==model.region){
        model.region=region;
        updateMapHelp();
      }
      const tilesChanged=nextTiles && nextTiles!==tiles;
      if(tilesChanged){
        tiles=nextTiles;model.byId=new Map(tiles.map(t=>[t.id,t]));
        if(!sameSurvey){
          extent=chartExtent(tiles);frame=chartFrame(tiles);mesh=chartMesh(tiles);forgetBackground();
          scenicBounds=surroundExtent(extent);outside=exteriorPath(scenicBounds,frame);
          model.motions=[];model.haveState=false;model.units=[];model.hitUnits=[];model.previewPath=[];model.hoverId=null;
          pendingFocus=null;followPan=null;painted=false;returnCamera=null;replay=null;cityCamera=null;
          zoomAnimation=null;base=referenceScale();zoom=1;resetCenter();options.onZoom?.(100);
        }
      }
      const state=o.state||o;if(o.state)model.state=o.state;
      if(o.borderForecasts)model.borderForecasts=o.borderForecasts;
      const priorFog=model.fog;
      if(state.intel && (model.intel!==state.intel || tilesChanged)) {
        const explored=new Set(state.intel.explored), visible=new Set(state.intel.visible);
        // A fresh room snapshot can change unit sight while keeping the same
        // explored coast. Keep that survey and its cartographic layout.
        const sameExploration=!tilesChanged && priorFog && explored.size===priorFog.explored.size &&
          priorFog.knownTiles.length===explored.size && priorFog.knownTiles.every(t=>explored.has(t.id));
        const knownTiles=sameExploration?priorFog.knownTiles:tiles.filter(t=>explored.has(t.id));
        const window=new Path2D(),memory=new Path2D();
        for(const t of knownTiles){window.addPath(hexPath(t.q,t.r));if(!visible.has(t.id)) memory.addPath(hexPath(t.q,t.r));}
        model.intel=state.intel;const pieces=exteriorPath(scenicBounds,frame);pieces.addPath(window);
        model.fog={explored,visible,window,memory,knownTiles,extent:chartExtent(knownTiles),pieces,
          edgeChart:new Set(state.intel.edgeChart || state.intel.edgeSight),edgeSight:new Set(state.intel.edgeSight)};
      } else if(!state.intel && (o.state || state.board || Object.hasOwn(state,'intel'))){model.fog=null;model.intel=null;}
      if(tilesChanged){rim=perimeterTiles(tiles);fringe=scenicFringe(model.region,model.byId,scenicBounds);}
      if(tilesChanged || priorFog!==model.fog)updateScenery();
      if(tilesChanged || !model.waterCaptions || priorFog?.knownTiles!==model.fog?.knownTiles)
        model.waterCaptions=waterCaptions(model.fog?.knownTiles || tiles);
      const boardChanged=state.board && state.board!==model.board;
      if(tilesChanged || boardChanged || priorFog!==model.fog){
        model.politics=politicalPaths(tiles,state.board||model.board,model.fog?.visible,hexPath);
      }
      const citiesChanged=Array.isArray(state.cities) && state.cities!==model.cities;
      if(boardChanged)model.board=state.board;
      if(citiesChanged)model.cities=state.cities;
      if(citiesChanged || priorFog!==model.fog)
        model.cityTiles=new Set(model.cities.filter(c=>!model.fog || model.fog.visible.has(c.tile)).map(c=>c.tile));
      if(tilesChanged || boardChanged || citiesChanged || priorFog!==model.fog){
        const sites=atlasSites(model.board,model.cities,model.byId,model.fog);
        const footprintChanged=model.clearedTiles.size!==sites.size || [...sites.keys()].some(id=>!model.clearedTiles.has(id));
        if(footprintChanged)model.clearedTiles=new Set(sites.keys());
        if(footprintChanged || tilesChanged){
          const printed=tiles.filter(t=>t.landmark && !model.clearedTiles.has(t.id));
          if(footprintChanged || printed.length!==landmarkTiles.length ||
            printed.some((t,i)=>t.id!==landmarkTiles[i].id || t.landmark!==landmarkTiles[i].landmark))forgetBackground();
          landmarkTiles=printed;
        }
        model.sites=sites;
        model.siteRows=Array.from(sites,([id,site])=>{
          const tile=model.byId.get(id),[x,y]=pos(tile.q,tile.r);
          return {tile,site,x,y};
        }).sort((a,b)=>a.y-b.y || a.x-b.x);
      }
      if(state.players)model.players=state.players;
      if(Array.isArray(state.units)){
        if(!options.spectatorPlayback)updateBattleMotion(model,state,performance.now());
        model.units=model.fog?state.units.filter(u=>model.fog.visible.has(u.tile)):state.units;
        model.stackedTiles=new Set();
        const occupied=new Set();
        for(const unit of model.units){
          if(occupied.has(unit.tile))model.stackedTiles.add(unit.tile);
          occupied.add(unit.tile);
        }
      }
      if(Object.hasOwn(o,'selectedUnitId')&&o.selectedUnitId!==model.selectedUnitId){model.selectedUnitId=o.selectedUnitId;model.previewPath=[];}
      if(Object.hasOwn(o,'showResources'))model.showResources=o.showResources;
      if(Object.hasOwn(o,'settlementSites'))model.settlementSites=o.settlementSites;
      else if(Object.hasOwn(o,'settlementSurvey')){
        const sites=o.settlementSurvey||[];
        model.settlementSites={now:sites.filter(s=>s.timing==='now').map(s=>s.tile),nextTurn:sites.filter(s=>s.timing==='next'||s.timing==='next-turn').map(s=>s.tile)};
      }
      if(Object.hasOwn(o,'campaignLens'))model.campaignLens=o.campaignLens;
      if(Object.hasOwn(o,'frontierHexes'))model.frontierHexes=o.frontierHexes;
      if(Object.hasOwn(o,'reviewPath'))model.reviewPath=o.reviewPath;
      if(Object.hasOwn(o,'previewPath'))model.previewPath=o.previewPath||[];
      updateCitySiteBoundary(model,o);
      if(Object.hasOwn(o,'workSites')){model.workSites=o.workSites;model.workSelection=o.workSelection;model.workLandmark=o.workLandmark;}
      if(Object.hasOwn(o,'targetId'))model.targetId=o.targetId;
      if(o.moveTiles||o.moveIds)model.moveTiles=[...(o.moveTiles||o.moveIds)];
      if(o.attackTiles||o.attackIds)model.attackTiles=[...(o.attackTiles||o.attackIds)];
      if(Object.hasOwn(o,'selectedId'))model.selectedId=o.selectedId;
      if(Object.hasOwn(o,'cityLabelPicking'))model.cityLabelPicking=o.cityLabelPicking;
      if(model.previewPath?.length && !model.moveTiles.includes(model.previewPath.at(-1)))model.previewPath=[];
      schedule();return api;
    },
    setSpectatorSpeed(speed) {
      if(!options.spectatorPlayback || spectatorSpeed===speed)return;
      const now=performance.now(),scale=spectatorSpeed/speed;
      for(const motion of model.motions){
        motion.start=now+(motion.start-now)*scale;
        motion.end=now+(motion.end-now)*scale;
      }
      if(replay){
        replay.start=now+(replay.start-now)*scale;
        replay.duration*=scale;
      }
      spectatorSpeed=speed;
      schedule();
    },
    playSpectatorAction(event,report,unit) {
      if(!options.spectatorPlayback)return;
      model.motions=[];replay=null;
      // Let the destination enter the view before a distant move or hit plays.
      // This only offsets the local effect within its existing playback slot.
      const lead=followPan && obscured(followPan.x,followPan.y,0)
        ? Math.min(1000/spectatorSpeed,followDuration()*.75) : 0;
      if(report){
        api.playBattle(report,false,1100/spectatorSpeed,false);
        if(replay)replay.start+=lead;
      }
      else if(event.type==='move' || event.type==='attack'){
        if(!window.matchMedia?.('(prefers-reduced-motion: reduce)').matches)
          addUnitMotion(model,event,unit,performance.now()+lead,spectatorSpeed);
      }
      schedule();
    },
    playBattle(report,manual,duration,recenter=true){
      const points=battleMarkers(report,model.byId);if(!points)return;
      const still=Boolean(window.matchMedia?.('(prefers-reduced-motion: reduce)').matches);
      const player=model.players[report.attacker.seat];
      if(manual && !replay?.pinned && !returnCamera)returnCamera=[cx,cy];
      replay={report,...points,still,pinned:manual,color:player ? factionColor(model,report.attacker.seat) : '#d58a6c',start:performance.now(),duration};
      const [x,y]=points.to;
      const outside=obscured(x,y,48);
      if(manual){
        zoomAnimation=null;
        centerAt(x,y);
        // Only a witnessed firing position may affect framing. Preserve the
        // chosen zoom and prioritize the defender if the shot cannot fit.
        if(points.from && obscured(...points.from,24)){
          const [sx,sy]=points.from;
          centerAt((x+sx)/2,(y+sy)/2);
          if(obscured(x,y,24) || obscured(sx,sy,24))centerAt(x,y);
        }
      }else if(recenter && outside && !still && !gesture && performance.now()-lastCameraInput>2600){
        if(!returnCamera)returnCamera=[cx,cy];
        centerAt(x,y);
      }
      schedule();
    },
    stopBattle(){replay=null;if(returnCamera){[cx,cy]=returnCamera;returnCamera=null;bound();}schedule();},
    zoomBy(factor){manualCamera();if(Number.isFinite(factor)&&factor>0){const view=clearView();animateZoom(zoom*factor,view.x,view.y);}},
    stopTracking(){followPan=null;},
    reset(){followPan=null;options.onNavigate?.();manualCamera();zoomAnimation=null;zoom=overviewZoom();resetCenter();options.onZoom?.(Math.round(zoom*100));schedule();},
    focus(id,optionsOrOpening=false){
      const tile=model.byId.get(id);
      if(!tile)return;
      const opening=optionsOrOpening===true;
      if(!optionsOrOpening?.track) {
        if(!opening)manualCamera();
        zoomAnimation=null;
      }
      const minimumZoom=optionsOrOpening?.minimumZoom;
      if(opening || (Number.isFinite(minimumZoom) && zoom<minimumZoom)){
        zoom=opening?1.65:clampZoom(minimumZoom);
        options.onZoom?.(Math.round(zoom*100));
      }
      const point=pos(tile.q,tile.r);
      if(options.spectatorPlayback && optionsOrOpening?.track && painted){
        followPoint(point);
        return;
      }
      followPan=null;
      if(fresh || boxW!==Math.round(host.getBoundingClientRect().width))pendingFocus=point;
      centerAt(...point);schedule();
    },
    cameraView(){
      const view=clearView(),[x,y]=toWorld(view.x,view.y);
      return {zoom,x,y,tilt,bearing};
    },
    restoreCamera(view){
      if(!Number.isFinite(view?.zoom) || view.zoom<=0)return;
      followPan=null;
      zoomAnimation=null;
      setCameraAngles(view.tilt,view.bearing,'restore');
      const area=clearView();
      setZoom(view.zoom,area.x,area.y);
      if(Number.isFinite(view.x) && Number.isFinite(view.y))centerAt(view.x,view.y);
      schedule();
    },
    setReliefView(show){
      const next=Boolean(show);if(next===reliefView)return;
      manualCamera();zoomAnimation=null;
      const view=clearView(),point=toWorld(view.x,view.y);
      reliefView=next;syncProjection();model.scene=next?scene:null;updateMapHelp();
      if(!next)pause();
      forgetBackground();cityCamera=null;model.hitUnits=[];
      base=referenceScale();zoom=clampZoom(zoom);centerAt(...point);
      options.onZoom?.(Math.round(zoom*100));schedule();
    },
    get3DTilt(){return tilt;},
    set3DTilt(degrees){setCameraAngles(degrees,bearing,'control');},
    get3DBearing(){return bearing;},
    set3DBearing(degrees){setCameraAngles(tilt,degrees,'control');},
    setGrid(show){grid=Boolean(show);schedule();},
    setResourceMarkers(show){showMarkers=Boolean(show);schedule();},
    setLabels(show){labels=Boolean(show);schedule();},
    setTerritories(show){territories=Boolean(show);schedule();},
    destroy(){disposed=true;pause();stopResolutionListener();observer.disconnect();input.abort();cancelAnimationFrame(request);zoomAnimation=null;cancelAnimationFrame(resizeFrame);canvas.remove();renderer?.destroy();forgetBackground();}
  };
  measure();options.onZoom?.(100);return api;
}
if(typeof window!=='undefined')window.Atlas={createAtlas};
// Small architectural studies, all drawn in world coordinates from a ground anchor.
function drawLandmark(g, kind, x, y, scale = 1) {
  g.save();
  g.translate(x, y);
  g.scale(scale, scale);
  g.lineJoin = 'round';
  g.lineCap = 'round';

  const ink = '#313035';
  const darkWindow = '#3f474f';
  const rim = '#ead4a1';
  const cream = ['#f5deb0', '#c3a77d', '#927b65'];
  const put = (pts, color, stroke, width = 0.6) => {
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.closePath();
    if (color) { g.fillStyle = color; g.fill(); }
    if (stroke) { g.lineWidth = width; g.strokeStyle = stroke; g.stroke(); }
  };
  const line = (pts, color, w = 0.8) => {
    g.beginPath();
    g.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length; i++) g.lineTo(pts[i][0], pts[i][1]);
    g.strokeStyle = color; g.lineWidth = w; g.stroke();
  };
  const oval = (cx,cy,rx,ry,fill,stroke,w=0.6,angle=0) => {
    g.beginPath(); g.ellipse(cx,cy,rx,ry,angle,0,Math.PI*2);
    if (fill) { g.fillStyle=fill; g.fill(); }
    if (stroke) { g.strokeStyle=stroke; g.lineWidth=w; g.stroke(); }
  };
  const curve = (cx,cy,a,b,c,d,ex,ey,color,w=0.8) => {
    g.beginPath(); g.moveTo(cx,cy); g.bezierCurveTo(a,b,c,d,ex,ey);
    g.strokeStyle=color; g.lineWidth=w; g.stroke();
  };
  const solid = (a,b,w,d,h,p,edge=ink) => {
    const k=.38;
    const l=[a-w,b-w*k], r=[a+d,b-d*k];
    const lt=[l[0],l[1]-h], rt=[r[0],r[1]-h];
    const f=[a,b], t=[a,b-h], far=[a-w+d,b-(w+d)*k-h];
    put([l,f,t,lt],p[1],edge,.62);
    put([f,r,rt,t],p[2],edge,.62);
    put([lt,t,rt,far],p[0],edge,.62);
    line([lt,t,rt],p[0],.67);
  };
  const windows = (a,b,w,d,h,nLeft,nRight,nRows,lit,shade) => {
    for (const [direction,span,count] of [[-1,w,nLeft],[1,d,nRight]]) {
      if (!count) continue;
      for(let c=0;c<count;c++) {
        const mid=span*(c+.5)/count, half=Math.min(.7,span/count*.22);
        const xx=a+direction*mid, yy=b-mid*.38;
        for(let r=0;r<nRows;r++) {
          const top=yy-h+(r+.6)*h/(nRows+.15);
          line([[xx-direction*half,top+half*.38],[xx+direction*half,top-half*.38]],direction===-1 ? lit : shade,Math.min(.95,h/nRows*.3));
        }
      }
    }
  };
  const dome = (a,b,r,h) => {
    oval(a,b,r+1,2,'#807a67',ink,.6);
    g.beginPath(); g.moveTo(a-r,b); g.bezierCurveTo(a-r,b-h*.77,a-r*.55,b-h,a,b-h);
    g.bezierCurveTo(a+r*.62,b-h,a+r,b-h*.65,a+r,b);
    g.quadraticCurveTo(a,b+2.3,a-r,b); g.closePath();
    g.fillStyle='#758e83'; g.fill(); g.strokeStyle=ink; g.lineWidth=.75; g.stroke();
    g.beginPath(); g.moveTo(a-r,b); g.bezierCurveTo(a-r,b-h*.77,a-r*.55,b-h,a,b-h);
    g.bezierCurveTo(a-r*.5,b-h*.55,a-r*.4,b-1,a-r*.39,b+.65);
    g.closePath(); g.fillStyle='#b9bc96'; g.fill();
    for(const v of [-.69,-.32,.36,.7]) curve(a,b-h,a+r*v*.65,b-h*.85,a+r*v,b-h*.2,a+r*v,b+.5,'#525f5a',.4);
    curve(a-r,b,a-r*.36,b+2,a+r*.32,b+2,a+r,b,'#dbc799',.7);
    line([[a,b-h],[a,b-h-1.7]],rim,.8);
  };
  const arch = (a,b,r,h,fill) => {
    g.fillStyle=fill; g.beginPath(); g.moveTo(a-r,b); g.lineTo(a-r,b-h+r);
    g.arc(a,b-h+r,r,Math.PI,Math.PI*2); g.lineTo(a+r,b);g.closePath();g.fill();
  };
  const shade = (rx,ry) => oval(2,1,rx,ry,'rgba(22,25,28,.4)',null,0,-.06);

  if (kind === 'goldengate') {
    shade(25,7);
    for(const a of [-13,13]){
      solid(a,1,1.1,1.35,23,['#eb7652','#b94c38','#833b2e']);
      line([[a-2,-18],[a+2,-18],[a+2,-15],[a-2,-15]],'#b94c38',1);
    }
    line([[-27,2],[26,-2]],'#854a3b',2.3);
    curve(-27,1,-21,-7,-17,-13,-13,-22,'#d35c40',1);
    curve(-13,-22,-9,-7,9,-4,13,-22,'#d35c40',1);
    curve(13,-22,17,-15,22,-5,26,-3,'#d35c40',1);
    for(let a=-9;a<=10;a+=4)line([[a,-9-Math.abs(a)*.39],[a,.6-a*.08]],'#ab513a',.65);
  } else if (kind === 'cranes') {
    shade(21,7);
    for(const a of [-10,3,12]){
      line([[a-3,1],[a-3,-11],[a+8,-21],[a+13,-20]],'#9b523f',1.6);
      line([[a+3,3],[a+3,-14],[a-3,-14],[a+8,-21]],'#bd7452',1.8);
      line([[a+11,-20],[a+11,-12]],'#514d43',.75);
      solid(a-2,5,4,2.3,2.6,['#9aa9a6','#688789','#526b74']);
    }
  } else if (kind === 'campanile' || kind === 'ferry' || kind === 'mission') {
    shade(17,6);
    if(kind!=='campanile')solid(0,3,13,6,5,cream);
    solid(0,1,2.8,3.3,kind==='campanile'?24:16,cream);
    const top=kind==='campanile'?-23:-15;
    solid(0,top,3.4,4,3,cream);oval(0,top-1,1.3,1.3,'#eee0ad',ink);
    line([[0,top-3],[0,top-8]],'#697777',1.55);
  } else if (kind === 'lighthouse') {
    shade(14,5); solid(6,3,6,4,4,cream);
    put([[-3,2],[-2,-14],[2,-14],[3,2]],'#e8e1ca',ink,.65);
    solid(0,-14,2.7,2.7,3,['#e9cb94','#98775c','#765e4e']);
    line([[-3,-18],[0,-20],[3,-18]],'#7f4e3a',1.6);
  } else if (kind === 'hotel') {
    shade(22,6); solid(0,4,13,6,7,cream);
    for(const a of [-10,1,11]){
      solid(a,2,3.7,4.5,8,cream);
      put([[a-5,-5],[a,-14],[a+5,-6]],'#b65b44','#813f32',.6);
    }
  } else if (kind === 'balboa') {
    shade(17,6); solid(0,3,12,6,6,cream);
    solid(7,-2,3.2,3.5,17,['#ecd9ac','#b79670','#927658']); dome(7,-20,3.1,4.3);
    dome(-4,-6,6,6.8);line([[7,-23],[7,-27]],rim,.65);
  } else if (kind === 'depot') {
    shade(19,5); solid(0,3,13,7,6,cream);
    for(const a of [-8,8]){solid(a,1,3.5,3.7,9,cream);dome(a,-9,3.8,3.8);}
  } else if (kind === 'marina' || kind === 'scripps') {
    shade(21,5);
    line([[-16,5],[16,-5]],'#8d7457',3.3);
    for(const a of [-13,-4,5,13])line([[a,-a*.3],[a,-a*.3+3.8]],'#584f41',1);
    if(kind==='scripps')solid(8,-3,6,3.5,4,cream);
    else for(const a of [-9,1,9]){
      line([[a,1],[a,-9]],'#e8d0a1',.8);
      put([[a-.4,-8],[a-4,.5],[a-.4,0]],'#e8ddba',ink,.45);
      line([[a-5,1],[a+3,.6]],'#985748',1.6);
    }
  } else if (kind === 'griffith') {
    shade(29,8);
    solid(-1,7,22,24,2.5,['#dbc9a4','#998f79','#71786e']);
    solid(-2,4,16,18,7,cream);
    solid(-1,3,10,11,10,cream);
    windows(-2,4,16,18,7,4,4,1,darkWindow,'#514c47');
    solid(-1,-5.5,10.7,11.3,1.4,['#f4dcb0','#baa486','#998974']);
    oval(0,-14,9.3,2.7,'#d6bd90',ink);
    dome(0,-15,8.7,8.6);
    for (const [a,b] of [[-20,-4],[18,-5]]) {
      solid(a,b,5.8,7,7.8,cream);
      windows(a,b,5.8,7,7.8,2,2,1,darkWindow,'#514c47');
      dome(a+.5,b-10.4,5.4,4.9);
    }
    solid(-1,6,8,5,4.5,['#efd7ac','#d8bc94','#ab9277']);
    for(const px of [-6.3,-3.7,-1.2]) line([[px,2.8+(px+1)*.38],[px,5.7+(px+1)*.38]],'#6f7063',.8);
    line([[-21,-1.6],[-18,-.6]],rim,.6);
  } else if (kind === 'hollywood') {
    shade(28,5);
    put([[-31,1],[-25,-6],[-15,-8],[-7,-12],[8,-13],[18,-10],[27,-7],[31,-2],[17,3],[-7,5]],'#667453','#39483e',.65);
    put([[-29,.7],[-18,-5],[-6,-7],[6,-9],[-3,-4],[-14,0]],'#a0a27a');
    put([[-4,3],[6,-4],[14,-5],[25,-4],[12,1]],'#86926d');
    for(let i=0;i<26;i++) {
      const xx=-24+(i*13%51), yy=-3+(i*7%5);
      line([[xx,yy],[xx+1.2,yy-.7]],i%2?'#a9ab83':'#414f40',.55);
    }
    g.save(); g.rotate(-.095); g.font='900 10.3px "Arial Narrow",Arial,sans-serif';
    g.textAlign='center'; g.textBaseline='alphabetic';
    const word='HOLLYWOOD';
    const spacing=5.45;
    for(let i=0;i<word.length;i++) {
      const xx=(i-4)*spacing, yy=-5-Math.sin(i*.63)*.8;
      line([[xx-1.1,yy-4],[xx-1.1,yy+3]],'#4a453b',.8);
      line([[xx+1.35,yy-4],[xx+2.5,yy+3]],'#544c3d',.7);
      g.save();g.translate(xx,yy);g.scale(.83,1);
      g.strokeStyle='#4f5449';g.lineWidth=1.4;g.strokeText(word[i],0,0);
      g.fillStyle='#fcf1d4';g.fillText(word[i],0,0);g.restore();
    }
    g.restore();
  } else if (kind === 'pier') {
    shade(28,5.6);
    const posts=[[-28,0],[-20,2],[-11,3],[-2,4],[7,4.4],[16,3],[25,1]];
    for(const [a,b] of posts) {
      line([[a,b-1],[a,b+4]],'#593a2d',1.35);
      line([[a+.35,b-.7],[a+.35,b+3]],'#bc9a72',.48);
    }
    put([[-31,-4],[-13,-7],[28,-2],[12,3],[-3,4],[-31,0]],'#ddb57d','#6f513e',.8);
    for(let i=0;i<27;i++){
      const xx=-27+i*1.94, yy=-1+Math.max(0,(i-8)*.06);
      line([[xx,yy-2.2],[xx-2.7,yy+.25]],'#a77a58',.46);
    }
    line([[-31,0],[-3,4],[12,3],[28,-2]],'#f4cf91',1.05);
    solid(12,.6,7,5,4.1,['#e6a46b','#cf7358','#9b554f']);
    put([[5,-6.2],[8,-9.5],[18,-6.1],[17,-4.9],[12,-3.4]],'#e9a57c',ink,.6);
    const fx=-7, fy=-14, rx=10.2, ry=12.5;
    for(const dx of [-2,0]) {
      oval(fx+dx,fy,rx,ry,null,dx?'#655150':'#e9bc79',dx?1.75:1.25,-.11);
    }
    for(let i=0;i<12;i++) {
      const theta=i*Math.PI/6, xx=fx+rx*Math.cos(theta), yy=fy+ry*Math.sin(theta);
      line([[fx,fy],[xx,yy]],i%2?'#e6bd86':'#b97661',.64);
      if(i%2===0){
        line([[xx,yy],[xx,yy+1.9]],'#5c5250',.68);
        put([[xx-1.5,yy+1.6],[xx+1.5,yy+1.6],[xx+1.15,yy+3],[xx-1.05,yy+3]],'#c96e55',ink,.45);
      }
    }
    line([[fx-4.8,0],[fx,fy],[fx+5.3,1]],'#694e43',2.1);
    line([[fx-4.9,-.7],[fx,fy+.5],[fx+5,0]],'#e1be8b',.83);
    oval(fx,fy,1.6,1.6,'#f3d29a',ink,.65);
    line([[20,-2.1],[20,-11.5]],'#6b534b',.82);
    put([[20,-11.5],[25,-10],[20,-8.8]],'#eeb573');
  } else if (kind === 'downtown') {
    shade(29,8.3);
    const blue=['#bdc2c4','#858ba0','#525a73'];
    const warm=['#d9cdbf','#a69ba7','#6e697f'];
    const mauve=['#bfb1b5','#8e8199','#5c5874'];
    const building=(a,b,w,d,h,p,rows) => {
      solid(a,b,w,d,h,p,'#343341');
      windows(a,b,w,d,h,Math.max(2,Math.floor(w/2.3)),Math.max(2,Math.floor(d/2.3)),rows,'#c8c7bd','#8c8c9f');
      line([[a,b-h],[a,b-1]],'#d0bec0',.46);
    };
    solid(-1,7,24,22,2,['#9e93a0','#676071','#494751']);
    building(-11,-2,8,6,21,warm,7);
    building(13,-4,7,6,27,blue,9);
    building(2,-5,7.4,8.2,35,mauve,13);
    const cx=1.7, by=-10;
    oval(cx,by,6.9,2.4,'#888698',ink,.6);
    g.fillStyle='#9796a6';g.fillRect(cx-6.9,by-28,13.8,28);
    g.fillStyle='#646478';g.fillRect(cx+1,by-28,5.9,28);
    oval(cx,by-28,6.9,2.4,'#d7c8be',ink,.6);
    for(let i=0;i<10;i++) {
      const yy=by-26+i*2.7;
      curve(cx-6.8,yy,cx-4,yy+2.7,cx+4.2,yy+2.7,cx+6.8,yy,'#5f6378',.68);
    }
    for(const dx of [-5,-2,1.1,4.8]) line([[cx+dx,by-27],[cx+dx,by]],'#c6bdbe',.57);
    for(const [off,rad,h] of [[28.8,5.8,4.6],[33.1,4.5,3.5],[36.3,3.1,2.4]]) {
      g.fillStyle='#9297a3';g.fillRect(cx-rad,by-off-h,rad*2,h);
      oval(cx,by-off-h,rad,rad*.28,'#e0d2bd','#56566c',.55);
      curve(cx-rad,by-off,cx-rad*.5,by-off+1.5,cx+rad*.55,by-off+1.5,cx+rad,by-off,'#596379',.55);
    }
    line([[cx,by-38.9],[cx,by-41.3]],'#d7c7aa',.7);
    building(-16,1,6.5,7.3,13,mauve,4);
    building(20,1.9,6.4,6,15,warm,5);
    building(8,6,6.8,6,17,blue,6);
    building(-6.2,5.3,4.9,6.2,10.8,warm,3);
  } else if (kind === 'westwood' || kind === 'cityhall') {
    solid(0,1,13,5,6,cream);
    solid(4,-2,3.5,4,12,cream);
    solid(4,-14,2,2,2,cream);
  } else if (kind === 'rosebowl') {
    shade(28,7);
    oval(0,-3,27,11,'#aa9588','#464648',.9,-.08);
    oval(0,-5.5,27,10.7,'#c6a493','#544b46',.78,-.08);
    oval(0,-5.8,23.2,8.3,'#ae6f65','#e6bba2',.75,-.08);
    oval(0,-6,20,6.4,'#996860','#dba78e',.7,-.08);
    oval(0,-5.9,16.7,4.9,'#68816b','#6f6657',.6,-.08);
    put([[-14,-5.8],[4.5,-8.4],[13.2,-6.2],[-5,-3.5]],'#87986c','#cfbf9d',.5);
    for(let i=0;i<5;i++) {
      const xx=-10+i*4.3;
      line([[xx,-6.1-(xx+10)*.14],[xx+4.6,-4.8-(xx+10)*.14]],'#cbbea0',.4);
    }
    for(let i=0;i<17;i++) {
      const a=i*Math.PI*2/17, cx=Math.cos(a), sy=Math.sin(a);
      line([[cx*20.8,sy*7-5.9-cx*1.5],[cx*25.2,sy*9.6-5.9-cx*1.5]],'#e0b99b',.5);
    }
    for(const [cx,cy] of [[-22,-7.5],[18,-11],[23,-3]]) {
      line([[cx,cy],[cx,cy-6]],'#5f6460',.9);
      line([[cx-1.7,cy-6],[cx+1.7,cy-6]],'#e6cfaa',1.1);
    }
    solid(1.5,4.4,5,5,2.6,cream);
  } else if (kind === 'studios') {
    shade(27,7);
    const stage = (a,b,w,d,h) => {
      solid(a,b,w,d,h,['#c6b5a1','#a28978','#745f60']);
      const top=b-h;
      put([[a-w,top-w*.38],[a-w+d*.5,top-(w+d*.5)*.38-2.4],[a+d*.5,top-d*.19-2.4],[a,top]],'#cca88a',ink,.6);
      put([[a,top],[a+d*.5,top-d*.19-2.4],[a+d,top-d*.38]],'#ab7f68',ink,.6);
      for(let i=1;i<5;i++) {
        const v=w*i/5;
        line([[a-v,top-v*.38],[a-v+d*.5,top-(v+d*.5)*.38-2.4]],'#a27f6d',.4);
      }
      put([[a-w*.82,b-w*.82*.38],[a-w*.36,b-w*.36*.38],[a-w*.36,b-w*.36*.38-h*.72],[a-w*.82,b-w*.82*.38-h*.72]],'#61585a','#d1b194',.45);
      line([[a-w*.58,b-w*.58*.38],[a-w*.58,b-w*.58*.38-h*.68]],'#9a796c',.45);
    };
    stage(12,-3,15,9,6.2);
    stage(5,5,14,8,6.7);
    const a=-12, b=.8, top=-15;
    for(const [u,v] of [[-6,0],[4,-2],[-3,-3],[7,-.5]]) {
      line([[a+u,b+v],[a+u*.62,top]],'#534a44',1.55);
      line([[a+u-.28,b+v],[a+u*.62-.28,top]],'#c5a275',.65);
    }
    line([[a-5,b-2],[a+3.4,top+.8]],'#9e805d',.84);
    line([[a+5,b-2],[a-3.6,top+.8]],'#a78a68',.84);
    line([[a-4.7,b-5.6],[a+5.1,b-6.3]],'#c4a17a',.76);
    put([[a-7,top-9.5],[a+7,top-9.5],[a+6.5,top],[a+2,top+2.2],[a-1,top+2.2],[a-6.5,top]],'#d8b277','#514740',.85);
    put([[a+2,top-10],[a+7,top-9.8],[a+6.5,top],[a+2,top+2.2]],'#af8864');
    oval(a,top-9.9,7.7,2.4,'#d9b585','#65564a',.62);
    put([[a-7.6,top-10],[a-.8,top-14],[a+7.6,top-10],[a+.5,top-11]],'#e8c28f','#755e4c',.55);
    curve(a-6.8,top-1.4,a-4,top+.4,a+4,top+.4,a+6.8,top-1.5,'#b29370',.65);
    g.fillStyle='#76503f';g.font='bold 4.2px Georgia,serif';g.textAlign='center';g.textBaseline='middle';
    g.fillText('LA',a-.7,top-5);
    line([[a-.7,top-14],[a-.7,top-15.7]],'#ead0a0',.55);
  } else if (kind === 'airport') {
    shade(27,7);
    oval(0,.6,24,6,'#959589','#565f5c',.65);
    for(const offset of [-1.3,1.2]) {
      curve(-23,1.4,-9,-20,7,-29,23,offset-1,'#646a6b',2.8);
      curve(-23,1.1,-9,-21.8,7,-30,23,offset-1.4,'#e2dcc3',1.35);
    }
    solid(1,1.5,4.8,4.7,9,['#d2cdb2','#929b93','#657477']);
    oval(0,-11.6,11.6,4,'#727f85',ink,.7);
    oval(0,-13,12.3,4.1,'#e6dcc1','#88918a',.7);
    oval(0,-14.4,9.5,2.7,'#b8c8b8','#7c8582',.6);
    for(const xx of [-7,-4.4,-1.5,1.7,4.6,7.6]) line([[xx,-13.1],[xx,-10.3-Math.abs(xx)*.12]],'#485f68',.63);
    curve(-16,4.7,-7,-3.3,2,-34,15,-25,'#606e70',3.4);
    curve(-16,4,-7,-4.1,2,-34.5,15,-25.4,'#eee4c8',1.8);
    curve(15,-25.4,17,-23,17.7,-9,20.7,-2.1,'#686f6f',2.5);
    curve(15,-25.7,17,-23.5,17.4,-10,20.2,-2.4,'#e4dec5',1.25);
    line([[-16.8,4.6],[-15,4.7]],'#e1d6b6',1);
  }
  g.restore();
}
