import assert from 'node:assert/strict';
import test from 'node:test';
import {IMPROVEMENTS} from '../docs/rules.js';
import {FIELD_STATIONS} from '../docs/field-stations.js';
import {NATURAL_WONDERS} from '../docs/natural-wonders.js';
import {SCENIC_WORKS} from '../docs/scenic-works.js';
import {WONDERS,CIVIL_WONDERS} from '../docs/wonders.js';
import {drawCampus} from '../docs/campus-art.js';
import {drawLandmarkProject,drawNaturalSite,drawSurveyStation,drawTileImprovement} from '../docs/district-art.js';

// Sample the filled silhouette with two world units per pixel. A new name,
// owner tint or extra tiny stroke alone cannot distinguish two miniatures.
function silhouette(draw,item){
  let tx=0,ty=0,sx=1,sy=1,points=[];
  const stack=[],pixels=new Set(),width=36,height=31;
  const vertex=(x,y)=>[tx+x*sx,ty+y*sy];
  function fill(){
    for(let j=0;j<height;j++)for(let i=0;i<width;i++){
      const x=i*2-35,y=j*2-39;
      let inside=false;
      for(let a=0,b=points.length-1;a<points.length;b=a++){
        const [xa,ya]=points[a],[xb,yb]=points[b];
        if((ya>y)!==(yb>y) && x<(xb-xa)*(y-ya)/(yb-ya)+xa)inside=!inside;
      }
      if(inside)pixels.add(j*width+i);
    }
  }
  const g={
    save(){stack.push([tx,ty,sx,sy]);},restore(){[tx,ty,sx,sy]=stack.pop();},
    translate(x,y){tx+=x*sx;ty+=y*sy;},scale(x,y){sx*=x;sy*=y;},
    beginPath(){points=[];},moveTo(x,y){points=[vertex(x,y)];},lineTo(x,y){points.push(vertex(x,y));},
    closePath(){},fill,stroke(){},
    fillRect(x,y,w,h){points=[vertex(x,y),vertex(x+w,y),vertex(x+w,y+h),vertex(x,y+h)];fill();},
    ellipse(x,y,rx,ry,angle,from,to){
      for(let i=0;i<=24;i++){
        const a=from+(to-from)*i/24,px=rx*Math.cos(a),py=ry*Math.sin(a);
        points.push(vertex(x+px*Math.cos(angle)-py*Math.sin(angle),y+px*Math.sin(angle)+py*Math.cos(angle)));
      }
    }
  };
  assert.equal(draw(g,item,0,0,'#cb9b66'),true,item);
  assert.deepEqual(stack,[],item+' restores the canvas');
  return pixels;
}

test('every constructible improvement and wonder, natural landmark and field station has readable geometry',()=>{
  const groups=[
    [IMPROVEMENTS,drawTileImprovement],[{...SCENIC_WORKS,...CIVIL_WONDERS},drawLandmarkProject],
    [NATURAL_WONDERS,drawNaturalSite],[WONDERS,drawCampus],[FIELD_STATIONS,drawSurveyStation]
  ];
  for(const [catalog,draw] of groups){
    const masks=[];
    for(const id of Object.keys(catalog)){
      const pixels=silhouette(draw,id);
      const xs=[...pixels].map(i=>i%36),ys=[...pixels].map(i=>Math.floor(i/36));
      assert.ok(Math.max(...xs)-Math.min(...xs)>=16,id+' has a district-sized footprint');
      assert.ok(Math.max(...ys)-Math.min(...ys)>=5,id+' has a discernible profile at half scale');
      assert.ok(Math.min(...xs)>=2 && Math.max(...xs)<=33,id+' leaves the hex side borders visible');
      for(const [other,prior] of masks){
        const common=[...pixels].filter(i=>prior.has(i)).length;
        const union=pixels.size+prior.size-common;
        assert.ok(common/union<.98,id+' and '+other+' differ in silhouette, without color or detail strokes');
      }
      masks.push([id,pixels]);
    }
    assert.equal(draw({},'constructor',0,0),false);
  }
});
