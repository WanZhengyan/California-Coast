import assert from 'node:assert/strict';
import test from 'node:test';
import {chartExtent,chartViewport,W} from '../docs/hex-survey.js';
import {cameraProject} from '../docs/map-camera.js';
import {createMinimap,minimapSurvey,minimapViewport} from '../docs/minimap.js';
import {setLanguage} from '../docs/i18n.js';

test('the north-up footprint projects back to the open map, including rotated and tilted views',()=>{
  for(const [width,height,insets] of [
    [1366,768,{left:235,right:301,top:105,bottom:76}],
    [320,568,{top:112,bottom:99}]
  ]){
    const view=chartViewport(width,height,insets);
    const {left,top}=view,right=left+view.width,bottom=top+view.height;
    const corners=[[left,top],[right,top],[right,bottom],[left,bottom]];
    for(const [pitch,yaw,scale] of [[1,0,.75],[.5,1.13,2.7],[.82,-Math.PI/2,1.6]]){
      const camera={width,height,cx:821,cy:354,scale,pitch,yaw};
      const footprint=minimapViewport(camera,view);
      assert.equal(footprint.length,4);
      footprint.forEach((world,i)=>{
        const [x,y]=cameraProject(camera,...world);
        assert.ok(Math.hypot(x-corners[i][0],y-corners[i][1])<1e-6);
      });
    }
  }
});

function surveyFixture(){
  const tiles=['forest','hills','ocean'].map((terrain,q)=>({id:q+',0',q,r:0,terrain}));
  const pieces=tiles.map(({id},i)=>({tile:id,seat:i===0?0:1}));
  return {
    byId:new Map(tiles.map(tile=>[tile.id,tile])),
    board:Object.fromEntries(pieces.map(({tile,seat})=>[tile,{owner:seat}])),
    cities:pieces,units:pieces,
    fog:{explored:new Set(['0,0','1,0']),visible:new Set(['0,0'])}
  };
}

test('charted land retains its terrain but reveals no live information outside sight',()=>{
  const model=surveyFixture(),survey=minimapSurvey(model);
  assert.deepEqual(survey.tiles.map(t=>[t.id,t.terrain,t.visible,t.owner]),[
    ['0,0','forest',true,0],['1,0','hills',false,null]
  ]);
  for(const pieces of [survey.cities,survey.units])
    assert.deepEqual(pieces.map(p=>[p.tile,p.seat]),[['0,0',0]]);

  // Changes to a rival beyond sight must leave the player's map identical.
  model.byId.get('2,0').terrain='plains';
  model.board['1,0'].owner=null;
  model.cities=model.cities.slice(0,1);
  model.units=model.units.slice(0,1);
  assert.deepEqual(minimapSurvey(model),survey);
});

test('unrestricted spectators see all seats and can hide territory shading independently',()=>{
  const model=surveyFixture();
  model.fog=null;
  const survey=minimapSurvey(model),plain=minimapSurvey(model,false);
  assert.deepEqual(survey.tiles.map(t=>t.owner),[0,1,1]);
  assert.equal(survey.cities.length,3);
  assert.equal(survey.units.length,3);
  assert.ok(plain.tiles.every(t=>t.owner===null));
  assert.deepEqual(plain.units,survey.units);
  assert.deepEqual(plain.cities,survey.cities);
});

test('a phone minimap handles a captured drag, cancellation, keyboard panning and collapse',t=>{
  const compact=Object.assign(new EventTarget(),{matches:true});
  const elements={},navigation=[],control=new AbortController();
  class Element extends EventTarget {
    attrs={};
    classList={toggle(){}};
    setAttribute(key,value){this.attrs[key]=String(value);}
    append(){}
    appendChild(){}
    replaceChildren(){}
    remove(){this.removed=true;}
    focus(){this.focused=true;}
    setPointerCapture(id){this.captured=id;}
    getScreenCTM(){return {inverse:()=>({a:2,d:2,e:-20,f:-30})};}
  }
  class Point {
    constructor(x,y){this.x=x;this.y=y;}
    matrixTransform({a,d,e,f}){return {x:this.x*a+e,y:this.y*d+f};}
  }
  const create=tag=>elements[tag]=new Element();
  const doc=Object.assign(new EventTarget(),{documentElement:{},createElement:create,
    createElementNS:(_,tag)=>create(tag),createDocumentFragment:()=>new Element()});
  const globals={window:{matchMedia:()=>compact},document:doc,DOMPoint:Point};
  for(const [name,value] of Object.entries(globals)){
    const original=Object.getOwnPropertyDescriptor(globalThis,name);
    Object.defineProperty(globalThis,name,{value,configurable:true});
    t.after(()=>{if(original)Object.defineProperty(globalThis,name,original);else delete globalThis[name];});
  }
  const paint=createMinimap(new Element(),{signal:control.signal,schedule(){},color:()=>'gold',
    navigate:(x,y)=>navigation.push([x,y])});
  const {button,svg}=elements;
  assert.equal(button.attrs['aria-expanded'],'false');
  setLanguage('zh-CN');
  assert.match(button.attrs['aria-label'],/小地图/);
  setLanguage('en');
  button.dispatchEvent(new Event('click'));
  assert.equal(button.attrs['aria-expanded'],'true');
  const model={...surveyFixture(),state:{}};
  paint(model,chartExtent([...model.byId.values()]),{width:320,height:568,cx:90,cy:34,scale:1},chartViewport(320,568),true);
  const emit=(type,props={})=>svg.dispatchEvent(Object.assign(new Event(type),
    {pointerId:1,button:0,clientX:30,clientY:26,...props}));
  emit('pointerdown');
  assert.equal(svg.captured,1);
  emit('pointermove',{pointerId:2,clientX:99});
  emit('pointermove',{clientX:60,clientY:32});
  emit('pointercancel');
  emit('pointermove');
  emit('keydown',{key:'ArrowRight'});
  assert.deepEqual(navigation,[[40,22],[100,34],[90+W,34]]);
  emit('keydown',{key:'Escape'});
  assert.equal(button.attrs['aria-expanded'],'false');
  assert.ok(button.focused);
  control.abort();
  assert.ok(elements.div.removed);
});
