import {H,W,ROW,idFor,pos} from './hex-survey.js';
import {translate} from './i18n.js';
import {cameraFootprint} from './map-camera.js';
import {flatResourceBounds} from './resource-art.js';
import {buildDepositMesh} from './terrain-meshes.js';
import {boxesOverlap} from './city-labels.js';

// A box can cross a fog notch between two visible corners. Check every
// intersected hex, including the sloping shoulders of the odd-row grid.
function coversRows([left,top,right,bottom],covers){
  const firstRow=Math.ceil((top-H)/ROW),lastRow=Math.floor(bottom/ROW);
  for(let r=firstRow;r<=lastRow;r++){
    const y=H/2+r*ROW,dy=Math.max(0,top-y,y-bottom);
    const reach=Math.min(W/2,(H/2-dy)*2*W/H);
    if(reach<0)continue;
    const offset=W*(.5+(r&1)*.5);
    const first=Math.ceil((left-reach-offset)/W),last=Math.floor((right+reach-offset)/W);
    if(first<=last && !covers(r,first,last))return false;
  }
  return true;
}

// Labels stay horizontal in the camera plane. Protect the entire ink and halo
// by checking the enclosing ground rectangle against explored terrain.
export function surveyedBox(rect,includesHex,yaw=0){
  if(yaw){
    const [left,top,right,bottom]=rect,cos=Math.cos(yaw),sin=Math.sin(yaw);
    const u=(left+right)/2,v=(top+bottom)/2;
    const x=cos*u+sin*v,y=cos*v-sin*u;
    const span=cameraFootprint((right-left)/2,(bottom-top)/2,yaw);
    rect=[x-span.width,y-span.height,x+span.width,y+span.height];
  }
  return coversRows(rect,(r,first,last)=>{
    for(let q=first;q<=last;q++)if(!includesHex(idFor(q,r),q,r))return false;
    return true;
  });
}

// Placement tests many nearby rectangles on the same immutable surface. Its
// row runs answer those scans directly, without allocating an ID per hex.
function surfaceRows(tiles){
  const rows=new Map();
  for(const t of tiles){
    let row=rows.get(t.r);if(!row){row=[];rows.set(t.r,row);}
    row.push(t.q);
  }
  for(const [r,cols] of rows){
    cols.sort((a,b)=>a-b);
    const runs=[];
    for(const q of cols){
      if(runs.length && q===runs.at(-1)[1]+1)runs.at(-1)[1]=q;
      else runs.push([q,q]);
    }
    rows.set(r,runs);
  }
  return (r,first,last)=>rows.get(r)?.some(([lo,hi])=>first>=lo && last<=hi);
}

export function geographicSurvey(region,tiles){
  const land=tiles.filter(t=>t.terrain!=='ocean');
  const features=[];
  if(region.islandLabels){
    const islands=new Map();
    for(const tile of land){
      if(!tile.island)continue;
      if(!islands.has(tile.island))islands.set(tile.island,[]);
      islands.get(tile.island).push(tile);
    }
    // The text may reach out over a narrow island's surveyed shore, while
    // its anchor always belongs to a piece of that island the player knows.
    const rows=surfaceRows(tiles);
    for(const [island,landTiles] of islands){
      const id=region.islandLabels[island];
      if(!id)continue;
      const home=region.byId[region.anchorId ? region.anchorId(id) : id];
      if(!home)continue;
      const [homeX,homeY]=pos(home.q,home.r);
      const centers=landTiles.map(tile=>{
        const [x,y]=pos(tile.q,tile.r);
        return {x,y,distance:Math.hypot(x-homeX,y-homeY)};
      }).sort((a,b)=>a.distance-b.distance);
      features.push({kind:'island',name:home.name,rows,centers,homeX,homeY});
    }
  }
  for(const [kind,spec] of [['water',region.oceanLabel],['ridge',region.ridgeLabel],['inlet',region.bayLabel]]){
    if(!spec || (kind==='ridge' && region.islandLabels))continue;
    const [q,r,name]=spec,[homeX,homeY]=pos(q,r);
    const ridge=kind==='ridge',radius=(region.scaleFactor || 1)*W*2.8;
    const candidates=tiles.filter(tile=>{
      if(!ridge)return tile.terrain==='ocean' && !tile.waterway && tile.name===name;
      if(!['mountains','hills','forest'].includes(tile.terrain))return false;
      const [x,y]=pos(tile.q,tile.r);
      return (homeX-x)**2+(homeY-y)**2<radius*radius;
    });
    if(!candidates.length)continue;
    const surface=ridge?land:candidates;
    const centers=candidates.map(t=>{
      const [x,y]=pos(t.q,t.r);return {x,y,distance:Math.hypot(x-homeX,y-homeY)};
    }).sort((a,b)=>a.distance-b.distance);
    features.push({kind,name,rows:surfaceRows(surface),centers,homeX,homeY});
  }
  return {features,layouts:new Map()};
}

const clamp=(n,min,max)=>Math.max(min,Math.min(max,n));
function anchorOptions(feature,half,height){
  const {rows,centers,homeX,homeY}=feature;
  const groups=[];
  const box=(x,y,pad)=>[x-half-pad,y-height-pad,x+half+pad,y+height+pad];
  for(const center of centers){
    // Nearby sites get several offsets each. A fleet or shoal symbol can
    // occupy the center while another position on the same water remains clear.
    if(groups.length>=14 && center.distance>groups.at(-1)[0].score+W)break;
    const offsets=feature.kind==='island'?[[0,0]]:[[0,0],[-W*.45,0],[W*.45,0],[-W/4,0],[W/4,0],[0,-ROW/4],[0,ROW/4],[-W/4,ROW/4],[W/4,-ROW/4]];
    const options=[];
    for(const [dx,dy] of offsets){
      const x=center.x+dx,y=center.y+dy,rect=box(x,y,0);
      if(!coversRows(rect,rows))continue;
      const clearance=coversRows(box(x,y,12),rows)?0:coversRows(box(x,y,6),rows)?12:27;
      options.push({x,y,rect,score:Math.hypot(homeX-x,homeY-y)+clearance});
    }
    if(options.length){
      options.sort((a,b)=>a.score-b.score);groups.push(options);
      groups.sort((a,b)=>a[0].score-b[0].score);
      if(groups.length>14)groups.pop();
    }
  }
  return groups.flat().sort((a,b)=>a.score-b.score);
}

export function cartographicFont(point,language,italic=true){
  return (italic && language!=='zh-CN'?'italic ':'')+'500 '+point+'px Georgia, "Noto Serif CJK SC", serif';
}

// Measured in upright screen lettering. World-space boxes include the
// selected relief pitch, halo, and breathing room from shore or fog.
export function geographicLayout(g,survey,scale,pitch,language,yaw=0){
  const size=s=>Math.round(clamp(s/scale,s*.67,s*1.46)*2)/2;
  const islandSize=Math.round(clamp(12/scale,10,52)*2)/2;
  const key=[size(16),size(13),islandSize,pitch,language,yaw].join('|');
  if(survey.layouts.has(key))return survey.layouts.get(key);
  const names=[];
  g.save();
  for(const feature of survey.features){
    const major=feature.kind==='water',ridge=feature.kind==='ridge';
    const island=feature.kind==='island';
    const text=translate(feature.name,language),point=island?islandSize:size(major?16:13);
    const font=cartographicFont(point,language,!ridge&&!island);
    g.font=font;g.textAlign='center';g.textBaseline='middle';
    const metrics=g.measureText(text);
    const half=Math.max(metrics.width/2,metrics.actualBoundingBoxLeft || 0,metrics.actualBoundingBoxRight || 0)+4;
    const height=(Math.max(point*.58,metrics.actualBoundingBoxAscent || 0,metrics.actualBoundingBoxDescent || 0)+3)/pitch;
    const span=cameraFootprint(half,height,yaw);
    const positions=anchorOptions(feature,span.width,span.height);
    if(yaw){
      const cos=Math.cos(yaw),sin=Math.sin(yaw);
      for(const anchor of positions){
        const u=cos*anchor.x-sin*anchor.y,v=sin*anchor.x+cos*anchor.y;
        anchor.x=u;anchor.y=v;anchor.rect=[u-half,v-height,u+half,v+height];
      }
    }
    if(positions.length)names.push({kind:feature.kind,text,font,positions});
  }
  g.restore();
  if(survey.layouts.size>=8)survey.layouts.delete(survey.layouts.keys().next().value);
  survey.layouts.set(key,names);
  return names;
}


// Project the whole mesh into the same level coordinate plane as the type.
function depositBounds(model,id,resource,x,y,pitch,cos,sin){
  const tile=model.byId?.get(id);
  if(!model.scene || !tile)return flatResourceBounds(x,y,Boolean(tile?.landmark));
  const mesh=buildDepositMesh(tile,resource);
  if(!mesh)return flatResourceBounds(x,y,Boolean(tile.landmark));
  const [x0,y0,z0,x1,y1,z1]=mesh.bounds;
  const cx=(x0+x1)/2,cy=(y0+y1)/2,rx=(x1-x0)/2,ry=(y1-y0)/2;
  const u=x+cos*cx-sin*cy,v=y+sin*cx+cos*cy;
  const du=Math.abs(cos)*rx+Math.abs(sin)*ry,dv=Math.abs(sin)*rx+Math.abs(cos)*ry;
  const rise=Math.sqrt(1-pitch*pitch)/pitch;
  return [u-du,v-dv-z1*rise,u+du,v+dv-z0*rise];
}

// Only nearby, charted symbols can displace lettering. Unseen deposits and
// installations cannot influence a private map's choice of anchor.
export function clearOfMapSymbols(rect,model,pitch,ownSite){
  const [l,t,r,b]=rect,yaw=model.yaw||0,cos=Math.cos(yaw),sin=Math.sin(yaw);
  return surveyedBox([l-44,t-42/pitch,r+44,b+44+40*Math.sqrt(1-pitch*pitch)/pitch],(id,q,row)=>{
    if(model.fog && !model.fog.explored.has(id))return true;
    const site=model.sites.get(id),resource=model.showResources && !site && model.board[id]?.resource;
    if((site && id===ownSite) || (!site && !resource))return true;
    const [wx,wy]=pos(q,row),x=cos*wx-sin*wy,y=sin*wx+cos*wy;
    const bounds=site?[x-29,y-27/pitch,x+29,y+14/pitch]:depositBounds(model,id,resource,x,y,pitch,cos,sin);
    return !boxesOverlap(rect,bounds,3);
  },yaw);
}
