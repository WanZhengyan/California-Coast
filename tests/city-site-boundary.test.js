import assert from 'node:assert/strict';
import test from 'node:test';
import {adjacent,dX,dY,idFor,pos} from '../docs/hex-survey.js';
import {paintCitySiteBoundary,updateCitySiteBoundary} from '../docs/city-site-boundary.js';

function chart(){
  const byId=new Map(),board={};
  for(let r=0;r<6;r++)for(let q=0;q<6;q++){
    const id=idFor(q,r);byId.set(id,{id,q,r});board[id]={owner:0};
  }
  return {byId,board,intel:{seat:0},fog:{visible:new Set(byId.keys())}};
}
const edgeCount=boundary=>boundary.reduce((sum,r)=>sum+r.hidden.filter(h=>!h).length,0);
function edgesFor(rings){
  return rings.flatMap(({points,hidden})=>points.flatMap((a,i)=>hidden[i]?[]:[[a,points[(i+1)%points.length]]]));
}

test('city outlines retain holes and islands while removing internal edges between two owned plots',()=>{
  const model=chart(),hub='2,2';
  const ring=Array.from({length:6},(_,side)=>idFor(...adjacent(2,2,side)));
  updateCitySiteBoundary(model,{cityTerritoryHexes:ring});
  assert.deepEqual(model.citySiteBoundary.map(r=>r.points.length).sort((a,b)=>a-b),[6,18]);
  updateCitySiteBoundary(model,{cityTerritoryHexes:[hub,...ring,hub]});
  assert.deepEqual(model.citySiteBoundary.map(r=>r.points.length),[18]);
  updateCitySiteBoundary(model,{cityTerritoryHexes:[hub,ring[1],'5,5']});
  assert.deepEqual(model.citySiteBoundary.map(r=>r.points.length).sort((a,b)=>a-b),[6,10]);
  const [x,y]=pos(2,2);
  const shared=[[x+dX[1],y+dY[1]],[x+dX[2],y+dY[2]]];
  assert(!edgesFor(model.citySiteBoundary).some(e=>JSON.stringify(e)===JSON.stringify(shared)));
  updateCitySiteBoundary(model,{cityTerritoryHexes:[hub]});
  assert(edgesFor(model.citySiteBoundary).some(e=>JSON.stringify(e)===JSON.stringify(shared)),
    'the same-color neighbor belongs to another city');
});

test('fog and unowned land never extend a city overlay and changing selection or audience clears it',()=>{
  const model=chart(),id='2,2',unsighted=idFor(...adjacent(2,2,1));
  model.fog.visible.delete(unsighted);
  model.board['5,5'].owner=1;model.board['0,0'].owner=null;
  updateCitySiteBoundary(model,{cityTerritoryHexes:[id,unsighted,'5,5','0,0','missing']});
  assert.equal(edgeCount(model.citySiteBoundary),5,'no claimed boundary is inferred along a fog edge');
  const prior=model.citySiteBoundary;
  updateCitySiteBoundary(model,{hoverId:'3,3'});assert.equal(model.citySiteBoundary,prior);
  updateCitySiteBoundary(model,{cityTerritoryHexes:[]});assert.deepEqual(model.citySiteBoundary,[]);
  updateCitySiteBoundary(model,{cityTerritoryHexes:[id]});assert.equal(edgeCount(model.citySiteBoundary),5);
  updateCitySiteBoundary(model,{state:{}});assert.deepEqual(model.citySiteBoundary,[]);
  model.intel=null;
  updateCitySiteBoundary(model,{cityTerritoryHexes:[id]});assert.deepEqual(model.citySiteBoundary,[]);
});

test('plan and relief use an inset dashed stroke, preserving the original rim and restoring the canvas',()=>{
  const model=chart(),center=pos(2,2);
  updateCitySiteBoundary(model,{cityTerritoryHexes:['2,2']});
  for(const pitch of [1,.70])for(const scale of [.35,1,2]){
    const vertices=[],strokes=[],state=[];
    const ctx={save(){state.push([this.lineWidth,this.strokeStyle]);},
      restore(){[this.lineWidth,this.strokeStyle]=state.pop();},beginPath(){},closePath(){},
      setLineDash(pattern){assert(pattern[0]>pattern[1]);},
      moveTo(x,y){vertices.push([x,y]);},lineTo(x,y){vertices.push([x,y]);},
      stroke(){strokes.push(this.lineWidth);}};
    paintCitySiteBoundary(ctx,model.citySiteBoundary,scale,pitch);
    assert.equal(strokes.length,2);assert(strokes[0]>strokes[1]);
    assert.equal(vertices.length,7);
    const left=Math.min(...vertices.map(v=>v[0])),right=Math.max(...vertices.map(v=>v[0]));
    assert(left>center[0]-36+strokes[0]/2 && right<center[0]+36-strokes[0]/2);
    assert.deepEqual(vertices[0],vertices.at(-1));assert.deepEqual(state,[]);
  }
});
