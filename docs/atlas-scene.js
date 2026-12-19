// Assemble the physical survey from the same seat-filtered holdings used by the
// command UI. Only tiles intersecting the current camera acquire model instances.
import {cameraGroundBounds} from './map-camera.js';
import {W,H,ROW,dX,dY,adjacent,idFor,pos,chartHit} from './hex-survey.js';
import {buildDepositMesh,buildTerrainMesh,pickTerrainTile,terrainHeightAt,terrainSurface} from './terrain-meshes.js';
import {buildSiteMesh} from './site-meshes.js';
import {buildUnitMesh} from './unit-meshes.js';
import {makeMesh} from './scene-mesh.js';
import {material} from './surface-light.js';
import {crossingMesh} from './coastal-crossings.js';
import {eraFor} from './progression.js';

const hostile='#a65447', neutral='#ab997b';
const water=tile=>tile.terrain==='ocean'||Boolean(tile.waterway);

// A single shared mesh for two gulls. Their flight and wing joints are
// evaluated in world space on the GPU, without any simulation or hit targets.
let gulls;
function seabirds(){
  if(gulls)return gulls;
  const m=makeMesh().material(material.gull);
  for(const flockIndex of [0,1]){
    const id=[flockIndex,flockIndex,flockIndex];
    const panel=(a,b,c,hue)=>m.triangle(a,b,c,hue,id);
    for(const side of [-1,1]){
      const at=(x,y,z)=>[x,y*side,z];
      const shoulder=at(.95,.35,.32),aft=at(-1.7,.12,.14);
      const wrist=at(1.33,2.98,.59),elbow=at(-.7,2.48,.31);
      panel(at(2.38,0,.2),at(.9,0,.77),shoulder,'#ffe5a6');
      panel(at(.9,0,.77),aft,shoulder,'#fffbec');
      panel(aft,at(-2.9,.89,.36),at(-2.6,0,.43),'#d9e4e9');
      panel(shoulder,wrist,elbow,'#f5f5ee');
      panel(shoulder,elbow,aft,'#e1e9ed');
      const primary=at(-.21,5.2,.11);
      panel(wrist,primary,elbow,'#f8f9f7');
      panel(elbow,primary,at(-1.68,6.38,-.35),'#435764');
    }
  }
  // Keep the entire swept volume in the frustum while the camera is still.
  gulls=Object.freeze({...m.finish(),airborne:true,bounds:Object.freeze([-27,-27,-12,27,27,9])});
  return gulls;
}

// Ribbons belong to the shared edge datum. Buildings and figures naturally
// occlude them wherever their silhouettes project across a frontier.
const edgeModels=new Map();
function edging(mask,owner,color) {
  const key=[mask,owner,color].join(':');
  if(edgeModels.has(key))return edgeModels.get(key);
  const m=makeMesh();
  function band(i,inner,outer,z,material) {
    const j=(i+1)%6,corner=(a,f)=>[dX[a]*f,dY[a]*f,z+(1-f)*12];
    const a=corner(i,outer),b=corner(j,outer),c=corner(j,inner),d=corner(i,inner);
    m.triangle(a,b,c,material);m.triangle(a,c,d,material);
  }
  for(let i=0;i<6;i++)if(mask&(1<<i)){
    if(owner){
      band(i,.88,1,.48,'#544e42');band(i,.901,.976,.59,color);
      band(i,.964,.984,.7,'#f1dba3');
    }else band(i,.983,1,.28,color);
  }
  const result=m.finish();edgeModels.set(key,result);return result;
}

// Project a model once per camera angle in ground-plane coordinates. The
// same silhouette anchors its status plate and resolves clicks above the tile.
const silhouettes=new WeakMap();
export function armySilhouette(mesh,yaw,pitch) {
  let cache=silhouettes.get(mesh);
  if(!cache || cache.pitch!==pitch){cache={pitch,byYaw:new Map()};silhouettes.set(mesh,cache);}
  if(cache.byYaw.has(yaw))return cache.byYaw.get(yaw);
  const v=mesh.vertices,points=new Float32Array(v.length/3),k=Math.sqrt(1-pitch*pitch)/pitch;
  const cos=Math.cos(yaw),sin=Math.sin(yaw);
  let left=Infinity,top=Infinity,right=-Infinity,bottom=-Infinity,head=0;
  for(let i=0,j=0;i<v.length;i+=9,j+=3){
    const x=v[i]*cos-v[i+1]*sin,y=v[i]*sin+v[i+1]*cos-v[i+2]*k;
    points[j]=x;points[j+1]=y;points[j+2]=v[i+2];
    left=Math.min(left,x);right=Math.max(right,x);bottom=Math.max(bottom,y);
    if(y<top){top=y;head=x;}
  }
  // Two facing directions can share a mesh in one frame. An orbit should
  // release its old triangle arrays as the player turns the camera.
  if(cache.byYaw.size>=2)cache.byYaw.delete(cache.byYaw.keys().next().value);
  const outline={left,top,right,bottom,head,points};cache.byYaw.set(yaw,outline);return outline;
}

export function armyHit(hit,wx,wy) {
  const {left,top,right,bottom,points}=hit.outline;
  const x=(wx-hit.baseX)/hit.factor,y=(wy-hit.baseY)/hit.factor;
  if(x<left||x>right||y<top||y>bottom)return -Infinity;
  let best=-Infinity;
  for(let i=0;i<points.length;i+=9){
    const ax=points[i],ay=points[i+1],dx=x-ax,dy=y-ay;
    const bx=points[i+3]-ax,by=points[i+4]-ay,cx=points[i+6]-ax,cy=points[i+7]-ay,det=bx*cy-by*cx;
    if(Math.abs(det)<1e-6)continue;
    const u=(dx*cy-dy*cx)/det,w=(bx*dy-by*dx)/det;
    if(u>=0 && w>=0 && u+w<=1)best=Math.max(best,hit.z+hit.factor*(points[i+2]+u*(points[i+5]-points[i+2])+w*(points[i+8]-points[i+2])));
  }
  return best;
}

// Intersect the screen ray with triangles in the site's own XY coordinates.
// (kx,ky) gives the XY distance along the ray per unit of world height.
function pickSite(instance,wx,wy,kx,ky) {
  const {mesh,x,y,z}=instance,px=wx-x+kx*z,py=wy-y+ky*z;
  const [l,t,b,r,f,h]=mesh.bounds;
  if(px<l-Math.max(kx*b,kx*h) || px>r-Math.min(kx*b,kx*h) ||
     py<t-Math.max(ky*b,ky*h) || py>f-Math.min(ky*b,ky*h))return -Infinity;
  const v=mesh.vertices;
  let best=-Infinity;
  for(let i=0;i<v.length;i+=27) {
    const az=v[i+2],bz=v[i+11]-az,cz=v[i+20]-az;
    const ax=v[i]-kx*az,ay=v[i+1]-ky*az;
    const bx=v[i+9]-v[i]-kx*bz,by=v[i+10]-v[i+1]-ky*bz;
    const cx=v[i+18]-v[i]-kx*cz,cy=v[i+19]-v[i+1]-ky*cz,denom=bx*cy-by*cx;
    if(Math.abs(denom)<1e-7)continue;
    const dx=px-ax,dy=py-ay,u=(dx*cy-dy*cx)/denom,w=(bx*dy-by*dx)/denom;
    if(u>=0&&w>=0&&u+w<=1)best=Math.max(best,z+az+u*bz+w*cz);
  }
  return best;
}

export function createAtlasScene(model,colorOf) {
  let references=[],cells=new Map(),campByTile=new Map(),occupied=new Set(),eras=[],crossings=[],mappedLandmarks=new Set();
  let goldenGate=null;
  const armies=new Map();
  function army(kind,color,pose=0){
    const key=kind+color+pose;
    if(!armies.has(key)){
      if(armies.size>=320)armies.delete(armies.keys().next().value);
      armies.set(key,buildUnitMesh(kind,color,pose));
    }
    return armies.get(key);
  }
  const shadows=new Map();
  function contactShadow(x,y,radius){
    const t=model.byId.get(chartHit(x,y,id=>model.byId.has(id)));
    if(!t||!visible(t)||occupied.has(t.id)||t.landmark)return null;
    const [tx,ty]=pos(t.q,t.r),dx=Math.round(x-tx),dy=Math.round(y-ty);
    const key=[t.id,t.terrain,t.waterway,dx,dy,radius].join('|');
    let mesh=shadows.get(key);
    if(!mesh){
      const m=makeMesh(),steps=14,wet=water(t);
      // Sample the slope under every vertex so the contact patch hugs a ridge
      // and rises continuously with the miniature during a march.
      const shade=(xx,yy)=>[xx,yy,accurateHeight(t,tx+xx,ty+yy)+.24];
      const center=shade(dx+2,dy+1),point=(i,k)=>shade(dx+2+radius*k*Math.cos(2*Math.PI*i/steps),dy+1+radius*.54*k*Math.sin(2*Math.PI*i/steps));
      const inner=wet?'#416f73':t.terrain==='forest'?'#737f63':'#8e8d72',outer=wet?'#507f80':t.terrain==='forest'?'#819071':'#a19e80';
      for(let i=0;i<steps;i++){
        const a=point(i,1),b=point(i+1,1),c=point(i+1,.68),d=point(i,.68);
        m.triangle(a,b,c,outer);m.triangle(a,c,d,outer);m.triangle(center,d,c,inner);
      }
      mesh=m.finish();if(shadows.size>=180)shadows.delete(shadows.keys().next().value);
      shadows.set(key,mesh);
    }
    return {mesh,x:tx,y:ty,z:0};
  }
  let ring;
  let siteHits=[];
  const explored=t=>!model.fog||model.fog.explored.has(t.id);
  const visible=t=>!model.fog||model.fog.visible.has(t.id);
  const accurateHeight=(tile,x,y)=>{
    if(!tile||!explored(tile))return 0;
    const [cx,cy]=pos(tile.q,tile.r);
    return terrainHeightAt(tile,x-cx,y-cy,occupied.has(tile.id)||Boolean(tile.landmark&&!mappedLandmarks.has(tile.id)));
  };
  function synchronize(territories) {
    const refs=[model.byId,model.region,model.fog,model.sites,model.board,model.showResources,model.players,model.state?.barbarians,model.scenery,territories];
    if(refs.length===references.length && refs.every((item,i)=>item===references[i]))return;
    references=refs;cells.clear();occupied=new Set();
    for(const [id,site] of model.sites) {
      const tile=model.byId.get(id);
      if(tile&&explored(tile)&&(visible(tile)||site.kind==='nature'||site.kind==='station'))occupied.add(id);
    }
    campByTile=new Map((model.state?.barbarians?.camps||[]).filter(p=>model.byId.has(p.tile)&&visible(model.byId.get(p.tile))).map(c=>[c.tile,c]));
    for(const id of campByTile.keys())occupied.add(id);
    if(territories)for(const [id,holding] of Object.entries(model.board)){
      const t=model.byId.get(id);
      const hasDeposit=model.showResources && holding?.resource;
      if(t && visible(t) && !t.landmark && !hasDeposit && holding?.owner!=null && holding.level>0)occupied.add(id);
    }
    eras=model.players.map(p=>p?.era?.id||p?.era||eraFor(p?.technologies||[],p?.civics||[]).id);
    crossings=[];mappedLandmarks=new Set();goldenGate=null;
    for(const c of model.region?.crossings||[]) {
      const a=model.byId.get(c.a),b=model.byId.get(c.b),via=model.byId.get(c.via);
      if(!a||!b||!explored(a)||!explored(b)||(c.via&&(!via||!explored(via))))continue;
      const [x,y]=pos(a.q,a.r),[xx,yy]=pos(b.q,b.r),dx=xx-x,dy=yy-y;
      // A long printed crossing can span several undiscovered hexes.
      const n=Math.ceil(Math.hypot(dx,dy)/(W/3));
      if(model.fog && Array.from({length:n+1},(_,i)=>chartHit(x+dx*i/n,y+dy*i/n,id=>model.byId.has(id))).some(id=>!model.fog.explored.has(id)))continue;
      // Larger surveys mark the scenic lookout several hexes inland from
      // the landing. Once the crossing is charted it owns the only span.
      if(c.name==='Golden Gate Bridge'){
        goldenGate=[(x+xx)/2,(y+yy)/2,1];
        for(const t of model.byId.values())if(t.landmark==='goldengate' && explored(t))mappedLandmarks.add(t.id);
        for(const t of [a,b])if(t.terrain==='urban' && !t.landmark &&
          !(model.showResources && model.board[t.id]?.resource))mappedLandmarks.add(t.id);
      }
      crossings.push({mesh:crossingMesh(Math.hypot(dx,dy),c),x:(x+xx)/2,y:(y+yy)/2,z:1,yaw:Math.atan2(dy,dx)});
    }
  }
  function cell(tile,detail,territories) {
    const key=tile.id+(detail?'d':'');
    if(cells.has(key))return cells.get(key);
    const isKnown=explored(tile),isLive=visible(tile),isBuilt=occupied.has(tile.id);
    const holding=model.board[tile.id];
    let shoreMask=0,landMask=0,frontier=0;
    for(let i=0;i<6;i++) {
      const id=idFor(...adjacent(tile.q,tile.r,i)),next=model.byId.get(id);
      if(!next){
        const fringe=model.scenery?.get(id);
        if(fringe && water(fringe))shoreMask|=1<<i;
        else if(fringe)landMask|=1<<i;
      }
      else {
        // Shallows on a visible water cell must never reveal a hidden neighbor.
        if(isKnown && explored(next)){
          if(water(next))shoreMask|=1<<i;
          else landMask|=1<<i;
        }
        if(territories && isLive && holding?.owner!=null && visible(next) && model.board[next.id] && model.board[next.id].owner!==holding.owner)frontier|=1<<i;
      }
    }
    const resource=isKnown&&!isBuilt&&model.showResources?holding?.resource:null;
    const params={region:model.region?.id||'la',occupied:isBuilt||mappedLandmarks.has(tile.id),unknown:!isKnown,resource,shoreMask,landMask,detail};
    const [x,y]=pos(tile.q,tile.r),light=isKnown&&!isLive?.65:1;
    const terrainTile=mappedLandmarks.has(tile.id)?{...tile,landmark:null}:tile;
    const terrain={mesh:buildTerrainMesh(terrainTile,params),x,y,z:0,light};
    let site=isBuilt?model.sites.get(tile.id):null;
    if(!site && campByTile.has(tile.id))site={kind:'camp',item:'camp'};
    if(!site && isBuilt)site={kind:'settlement',item:'village',owner:holding?.owner};
    let building=null;
    if(isKnown&&site) {
      const mesh=buildSiteMesh(site,tile,{color:site.kind==='camp'?hostile:site.owner==null?neutral:colorOf(site.owner),era:eras[site.owner]||'frontier'});
      building={mesh,x,y,z:terrainSurface(tile),light,tile:tile.id};
    }
    const gridMesh=edging(63,false,!isKnown?'#354953':water(tile)?'#56858a':'#94957a');
    const grid={mesh:gridMesh,x,y,z:0,light};
    const border=frontier?{mesh:edging(frontier,true,colorOf(holding.owner)),x,y,z:0}:null;
    // A raw deposit is already drawn with the ground. Its raised silhouette
    // needs the same ray test as a roof when it projects over the next hex.
    const target=building || (resource && {mesh:buildDepositMesh(terrainTile,resource,detail),x,y,z:0,tile:tile.id});
    const entry={terrain,building,target,grid,border};cells.set(key,entry);return entry;
  }
  return {
    army,contactShadow,
    // Only expose a label anchor once the entire crossing is charted.
    get goldenGate(){return goldenGate;},
    selectionRing(){
      if(ring)return ring;
      const m=makeMesh(),n=32;
      for(let i=0;i<n;i++){
        const point=(j,r)=>[r*Math.cos(2*Math.PI*j/n),r*Math.sin(2*Math.PI*j/n)*.75,.3];
        const a=point(i,15),b=point(i+1,15),c=point(i+1,13.7),d=point(i,13.7);
        m.triangle(a,b,c,'#f3ce81');m.triangle(a,c,d,'#f3ce81');
      }
      ring=m.finish();return ring;
    },
    collect(camera,territories,showGrid,replayingParty=null,wildlife=false) {
      synchronize(territories);
      const instances=[],detail=camera.scale>.65,maxHeight=112;
      const bounds=cameraGroundBounds(camera,maxHeight);
      const top=bounds.top-H,bottom=bounds.bottom+H,left=bounds.left-W,right=bounds.right+W;
      const cos=Math.cos(camera.yaw||0),sin=Math.sin(camera.yaw||0);
      const margin=Math.max(W,H),halfWidth=camera.width/(2*camera.scale)+margin;
      const halfDepth=camera.height/(2*camera.scale*camera.pitch)+margin;
      const farDepth=halfDepth+maxHeight*Math.sqrt(1-camera.pitch**2)/camera.pitch;
      siteHits=[];
      for(let r=Math.floor((top-H/2)/ROW);r<=Math.ceil((bottom-H/2)/ROW);r++) {
        const shift=(r&1)/2,dy=H/2+r*ROW-camera.cy;
        for(let q=Math.floor((left-W/2)/W-shift);q<=Math.ceil((right-W/2)/W-shift);q++) {
          // A rotated viewport's world AABB also contains offscreen corners.
          // Cull those cells before generating their meshes and site hit tests.
          const dx=W/2+(q+shift)*W-camera.cx,depth=dx*sin+dy*cos;
          if(Math.abs(dx*cos-dy*sin)>halfWidth || depth < -halfDepth || depth>farDepth)continue;
          const id=idFor(q,r),tile=model.byId.get(id);
          if(!tile){
            const shoreline=model.scenery?.get(id);
            if(shoreline){
              const key=id+'s'+Number(detail);
              let ground=cells.get(key);
              if(!ground){
                let shoreMask=0,landMask=0;
                for(let k=0;k<6;k++){
                  const near=idFor(...adjacent(q,r,k)),parcel=model.byId.get(near);
                  const adjacentGround=model.scenery.get(near) || (parcel && explored(parcel) && parcel);
                  if(adjacentGround && water(adjacentGround))shoreMask|=1<<k;
                  else if(adjacentGround)landMask|=1<<k;
                }
                const [x,y]=pos(q,r);
                ground={x,y,z:0,light:shoreline.remembered?.65:.93,mesh:buildTerrainMesh(shoreline,{region:model.region?.id,shoreMask,landMask,detail})};
                cells.set(key,ground);
              }
              instances.push(ground);
            }
            continue;
          }
          if(!explored(tile))continue;
          const {terrain,building,target,grid,border}=cell(tile,detail,territories);instances.push(terrain);
          if(wildlife && camera.scale>1 && !building && (q+5*r)%19===10 &&
             visible(tile) && tile.terrain==='ocean' && !tile.waterway){
            instances.push({mesh:seabirds(),x:terrain.x,y:terrain.y,z:28});
          }
          if(showGrid)instances.push(grid);
          if(border)instances.push(border);
          if(building)instances.push(building);
          if(target)siteHits.push(target);
        }
      }
      instances.push(...crossings);
      for(const party of model.state?.barbarians?.parties||[]) {
        if(replayingParty?.tile===party.tile && replayingParty.type===party.type)continue;
        const t=model.byId.get(party.tile);if(!t || !visible(t))continue;
        const [x,y]=pos(t.q,t.r);
        instances.push({mesh:army(party.type,hostile),x,y,z:terrainSurface(t),scale:1});
      }
      return instances;
    },
    height(x,y) {
      const id=chartHit(x,y,id=>model.byId.has(id));
      return accurateHeight(model.byId.get(id),x,y);
    },
    terrainAt(camera,sx,sy) {
      return pickTerrainTile(camera,sx,sy,model.byId,{scenery:model.scenery,isExplored:explored,isOccupied:tile=>occupied.has(tile.id)||Boolean(tile.landmark&&!mappedLandmarks.has(tile.id))});
    },
    siteAt(camera,wx,wy,groundId) {
      const k=Math.sqrt(1-camera.pitch**2)/camera.pitch,ground=model.byId.get(groundId);
      const kx=k*Math.sin(camera.yaw||0),ky=k*Math.cos(camera.yaw||0);
      let result=null,front=0;
      for(const site of siteHits){
        const z=pickSite(site,wx,wy,kx,ky);
        if(z>front){front=z;result=site.tile;}
      }
      if(result && ground && result!==groundId && front+.3<accurateHeight(ground,wx+kx*front,wy+ky*front))return null;
      return result?{tile:result,depth:front}:null;
    }
  };
}
