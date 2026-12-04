import {regionOverviewZoom} from './hex-survey.js';

export const minMapTilt = 15, maxMapTilt = 60, defaultMapTilt = 45;

export function normalizeMapTilt(angle) {
  return Number.isFinite(angle)
    ? Math.max(minMapTilt, Math.min(maxMapTilt, Math.round(angle))) : defaultMapTilt;
}

export function normalizeMapBearing(degrees) {
  if (!Number.isFinite(degrees)) return 0;
  return ((Math.round(degrees) % 360 + 540) % 360) - 180;
}

// Positive yaw rotates the ground clockwise on the screen. World height rises
// vertically in screen space regardless of the bearing. Positions use CSS pixels.
export function cameraProject({cx,cy,scale,pitch=1,yaw=0,width,height},x,y,z=0) {
  const cos=Math.cos(yaw),sin=Math.sin(yaw),dx=x-cx,dy=y-cy;
  const lift=Math.sqrt(Math.max(0,1-pitch*pitch));
  return [width/2+scale*(dx*cos-dy*sin),height/2+scale*((dx*sin+dy*cos)*pitch-z*lift)];
}

function worldOffset({scale,pitch=1,yaw=0},dx,dy) {
  const cos=Math.cos(yaw),sin=Math.sin(yaw),u=dx/scale,v=dy/(scale*pitch);
  return [u*cos+v*sin,-u*sin+v*cos];
}

export function cameraUnproject(camera,x,y) {
  const [dx,dy]=worldOffset(camera,x-camera.width/2,y-camera.height/2);
  return [camera.cx+dx,camera.cy+dy];
}

export function centeredCamera(camera,x,y,view) {
  const [dx,dy]=worldOffset(camera,camera.width/2-view.x,camera.height/2-view.y);
  return {cx:x+dx,cy:y+dy};
}

// Keep the ground beneath the mouse or pinch midpoint fixed while zooming.
export function zoomedCamera(camera,newScale,x=camera.width/2,y=camera.height/2) {
  const [wx,wy]=cameraUnproject(camera,x,y);
  return centeredCamera({...camera,scale:newScale},wx,wy,{x,y});
}

export function pannedCamera(camera,dx,dy) {
  const [wx,wy]=worldOffset(camera,dx,dy);
  return {cx:camera.cx-wx,cy:camera.cy-wy};
}

export function cameraFootprint(width,height,yaw=0) {
  const cos=Math.abs(Math.cos(yaw)),sin=Math.abs(Math.sin(yaw));
  return {width:width*cos+height*sin,height:width*sin+height*cos};
}

// Camera rays intersect the ground and then travel toward raised geometry.
// Include every base whose top can project into the screen, even at the rear edge.
export function cameraGroundBounds({cx,cy,width,height,scale,pitch=1,yaw=0},maxHeight=0) {
  const footprint=cameraFootprint(width/scale,height/(scale*pitch),yaw);
  const reach=maxHeight*Math.sqrt(Math.max(0,1-pitch*pitch))/pitch;
  const dx=reach*Math.sin(yaw),dy=reach*Math.cos(yaw);
  return {left:cx-footprint.width/2+Math.min(0,dx),right:cx+footprint.width/2+Math.max(0,dx),
    top:cy-footprint.height/2+Math.min(0,dy),bottom:cy+footprint.height/2+Math.max(0,dy)};
}

export function mapFitZoom(view,extent,base,pitch=1,yaw=0) {
  // Terrain bounds describe the ground. Preserve space for upright spires,
  // flags and health bars when fitting the entire region into the safe viewport.
  const span=cameraFootprint(extent.width,extent.height,yaw);
  return regionOverviewZoom(view.width,view.height,span.width+24,span.height*pitch+64,base);
}
