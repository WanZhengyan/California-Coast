import {drawCityBuilding} from './city-building-art.js';
import {drawLandmarkProject} from './district-art.js';

// Fixed screen-weight outlines separate construction sites from movement paths.
export function paintWorkSurvey(g,model,scale,hexPath,pos) {
  if (!model.workSites?.length) return;
  g.save();
  const landmark=model.byId.get(model.workLandmark);
  if (landmark && (!model.fog || model.fog.explored.has(landmark.id))) {
    g.strokeStyle='#efc875';g.lineWidth=2.4/scale;g.setLineDash([4/scale,3/scale]);
    g.stroke(hexPath(landmark.q,landmark.r));g.setLineDash([]);
  }
  for(const id of model.workSites) {
    const tile=model.byId.get(id);
    if (!tile || (model.fog && !model.fog.visible.has(id))) continue;
    const chosen=id===model.workSelection;
    const shape=hexPath(tile.q,tile.r),[x,y]=pos(tile.q,tile.r);
    g.fillStyle=chosen?'rgba(255,220,120,.48)':'rgba(91,210,190,.32)';g.fill(shape);
    g.strokeStyle=chosen?'#fff0ac':'#a6f6dc';g.lineWidth=(chosen?3.8:2.2)/Math.max(.45,scale);g.stroke(shape);
    g.fillStyle=chosen?'#f8d48b':'#b1efd7';
    g.strokeStyle='#213338';g.lineWidth=1.25/scale;
    g.beginPath();g.moveTo(x,y-6);g.lineTo(x+5,y);g.lineTo(x,y+6);g.lineTo(x-5,y);g.closePath();g.fill();g.stroke();
  }
  g.restore();
}

// Both exterior parcels and center ensembles use the same building architecture.
export function drawCivicBuilding(g,item,x,y,color,siteScale=1) {
  if(drawCityBuilding(g,item,x,y,color,siteScale))return true;
  if(siteScale===1)return drawLandmarkProject(g,item,x,y,color);
  g.save();g.translate(x,y);g.scale(siteScale,siteScale);
  const drawn=drawLandmarkProject(g,item,0,0,color);
  g.restore();return drawn;
}
export function drawWorkInProgress(g,x,y) {
  g.save();g.translate(x+9,y+7);g.strokeStyle='#3b3028';g.fillStyle='#d1b380';g.lineWidth=1.3;
  g.fillRect(-5,-2,10,3);g.strokeRect(-5,-2,10,3);
  for(const dx of [-4,4]){g.beginPath();g.moveTo(dx,0);g.lineTo(dx,-10);g.stroke();}
  g.beginPath();g.moveTo(-5,-8);g.lineTo(5,-8);g.lineTo(-4,-1);g.stroke();g.restore();
}
