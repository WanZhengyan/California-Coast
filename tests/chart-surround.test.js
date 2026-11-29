import test from 'node:test';
import assert from 'node:assert/strict';
import {createSurroundPlate,perimeterTiles,surroundExtent,surroundSurvey} from '../docs/chart-surround.js';
import {chartExtent,chartHit,pos,W,H} from '../docs/hex-survey.js';
import {getMap} from '../docs/rules.js';

test('a rectangular surround extends a bounded distance past each irregular region and cannot create a playable hex',()=>{
  for(const region of ['la','sf','sd'])for(const size of ['standard','grand','epic']){
    const map=getMap(region,size),inside=chartExtent(map.tiles),apron=surroundExtent(inside);
    assert.ok(inside.left-apron.left>W && inside.left-apron.left<W*1.5);
    assert.ok(inside.top-apron.top>H && inside.top-apron.top<H*1.5);
    assert.ok(apron.bottom-inside.bottom<=H*1.5 && apron.right-inside.right<=W*1.5);
    assert.equal(chartHit(apron.left+5,apron.top+5,id=>Boolean(map.byId[id])),null);
    const edge=perimeterTiles(map.tiles);
    assert.ok(edge.length>10 && edge.length<map.tiles.length/2);
    assert.ok(edge.every(tile=>map.neighbors(tile.id).length<6));
  }
});

test('a plate inherits only observed perimeter terrain and ignores unseen terrain and all holdings',t=>{
  const old=Object.getOwnPropertyDescriptor(globalThis,'OffscreenCanvas'),layers=[];
  class Canvas {
    constructor(width,height){this.width=width;this.height=height;layers.push(this);}
    getContext(){
      const canvas=this;
      return new Proxy({
        createImageData:(w,h)=>({data:new Uint8ClampedArray(w*h*4)}),
        putImageData(img){canvas.pixels=img.data;}
      },{get:(obj,key)=>obj[key]??(()=>{})});
    }
  }
  Object.defineProperty(globalThis,'OffscreenCanvas',{value:Canvas,configurable:true});
  t.after(()=>{if(old)Object.defineProperty(globalThis,'OffscreenCanvas',old);else delete globalThis.OffscreenCanvas;});
  const water={id:'0,0',q:0,r:0,terrain:'ocean'};
  const forest={id:'2,0',q:2,r:0,terrain:'forest',owner:8};
  const unknown={id:'1,0',q:1,r:0,get terrain(){throw Error('read hidden terrain');},get waterway(){throw Error('read hidden waterway');}};
  const tiles=[water,unknown,forest],tileIds=new Set(tiles.map(t=>t.id)),visible=new Set([water.id,forest.id]);
  const rect=surroundExtent(chartExtent(tiles));
  function render(survey){
    const before=layers.length;
    const plate=createSurroundPlate(surroundSurvey(perimeterTiles(survey),visible),rect,id=>tileIds.has(id));
    assert.ok(plate.width*plate.height<1_320_000);
    return layers[before];
  }
  const first=render(tiles),alternative=render([water,{id:'1,0',q:1,r:0,terrain:'urban',waterway:'river'}, {...forest,owner:44,resource:'gold',cityId:'unknown'}]);
  assert.deepEqual(first.pixels,alternative.pixels,'concealed terrain and political holdings must paint identical scenery');
  const sample=(x,y)=>{
    const i=Math.floor((x-rect.left)*first.width/rect.width),j=Math.floor((y-rect.top)*first.height/rect.height);
    return Array.from(first.pixels.slice((j*first.width+i)*4,(j*first.width+i)*4+4));
  };
  const [seaX]=pos(water.q,water.r),[landX]=pos(forest.q,forest.r);
  const sea=sample(seaX,-20),land=sample(landX,-20);
  assert.ok(sea[2]>sea[0]+25 && land[1]>land[2]+16);
  assert.equal(sea[3],255);assert.equal(land[3],255);
});
