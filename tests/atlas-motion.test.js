import test from 'node:test';
import assert from 'node:assert/strict';
import {createAtlas} from '../docs/atlas.js';
import {createClassicGame} from './classic-game.js';
import {campaignView} from '../docs/rules.js';
import {setLanguage} from '../docs/i18n.js';

// Drive the real renderer, idle timer and RAF queues with a controlled clock.
// Count the GL image composites and label clears independently.
function board(t,{mobile=false,spectator=false,webgl=true,instanced=true,live=true}={}){
  const timers=new Map(),frames=new Map(),reduced=Object.assign(new EventTarget(),{matches:false});
  const stats={images:0,clears:0,drawCost:0,times:[],uploads:0,shadows:0};
  let now=830000,id=0,visibility,atlas;
  const inert=()=>{};
  const stub=properties=>new Proxy(properties,{get:(o,k)=>o[k]??inert});
  const gl=stub({
    TRIANGLES:4,createShader:()=>({}),createProgram:()=>({}),createBuffer:()=>({}),
    getShaderParameter:()=>true,getProgramParameter:()=>true,getParameter:()=>4096,
    isContextLost:()=>false,getExtension:key=>instanced && key==='ANGLE_instanced_arrays'?stub({}):null,
    FRAMEBUFFER_COMPLETE:7,checkFramebufferStatus:()=>7,createFramebuffer:()=>({}),
    bindFramebuffer:(_,buffer)=>{if(buffer)stats.shadows++;},bufferData:()=>stats.uploads++,
    getUniformLocation:(_,name)=>name,uniform1f:(key,value)=>{if(key==='uTime')stats.times.push(value);}
  });
  const gradient=()=>({addColorStop:inert});
  const image=(width,height)=>({data:new Uint8ClampedArray(width*height*4)});
  class Element extends EventTarget {
    style={};classList={toggle:inert};attributes={};
    setAttribute(name,value){this.attributes[name]=value;}
    append(){}appendChild(child){this.firstChild??=child;}replaceChildren(){}remove(){}
    setPointerCapture(){}hasPointerCapture(){return false;}
    matches(selector){return live && selector.includes(spectator?'.watch-map':'#atlas');}
    getBoundingClientRect(){return {left:0,top:0,width:mobile?380:1100,height:550};}
    getContext(type){
      if(type==='webgl'){this.isGL=webgl;return webgl?gl:null;}
      return this.brush ||= stub({
        createImageData:image,createLinearGradient:gradient,createRadialGradient:gradient,
        measureText:text=>({width:text.length*7}),clearRect:()=>stats.clears++,
        drawImage(surface){if(surface.isGL){stats.images++;now+=stats.drawCost;}}
      });
    }
  }
  const doc=Object.assign(new EventTarget(),{documentElement:{},createElement:()=>new Element(),
    createElementNS:()=>new Element(),createDocumentFragment:()=>new Element()});
  const globals={
    document:doc,window:{devicePixelRatio:1,matchMedia:q=>q.includes('reduced-motion')?reduced:Object.assign(new EventTarget(),{matches:mobile})},
    performance:{now:()=>now},
    ResizeObserver:class {observe(){}disconnect(){}},
    IntersectionObserver:class {constructor(cb){visibility=cb;}observe(){}disconnect(){visibility=null;}},
    Path2D:class {constructor(){return stub({});}},
    requestAnimationFrame(fn){frames.set(++id,fn);return id;},cancelAnimationFrame:i=>frames.delete(i),
    setTimeout(fn,delay){timers.set(++id,{fn,delay});return id;},clearTimeout:i=>timers.delete(i)
  };
  for(const [key,value] of Object.entries(globals)){
    const original=Object.getOwnPropertyDescriptor(globalThis,key);
    Object.defineProperty(globalThis,key,{configurable:true,value});
    t.after(()=>{if(original)Object.defineProperty(globalThis,key,original);else delete globalThis[key];});
  }
  const game=createClassicGame(['Coast','Bay'],'la');
  const host=new Element();
  atlas=createAtlas(host,{spectatorPlayback:spectator});
  const state=spectator?game:campaignView(game,0);
  atlas.update({state});
  const render=()=>{const work=[...frames.values()];frames.clear();for(const fn of work)fn(now);};
  const tick=()=>{
    assert.equal(timers.size,1);
    const [{fn,delay}]=timers.values();timers.clear();now+=delay;fn();return delay;
  };
  const visible=on=>visibility?.([{isIntersecting:on,intersectionRatio:on?1:0}]);
  const hide=on=>{doc.hidden=on;doc.dispatchEvent(new Event('visibilitychange'));};
  const reduce=on=>{reduced.matches=on;reduced.dispatchEvent(new Event('change'));};
  return {atlas,canvas:host.firstChild,stats,render,tick,visible,hide,reduce,frames,timers,skip:ms=>now+=ms};
}

test('idle 3D frames reuse labels, yield to input and stop when hidden or reduced',t=>{
  const {atlas,stats,render,tick,visible,hide,reduce,frames,timers,skip}=board(t);
  render();assert.equal(timers.size,0);
  visible(true);render();
  const first=stats.images,labels=stats.clears,cam=atlas.cameraView();
  const {uploads,shadows}=stats;
  assert.ok(labels>0 && first>0 && uploads>0 && shadows>0);
  assert.ok(tick()>=45);render();
  assert.equal(stats.images,first+1);
  assert.deepEqual([stats.uploads,stats.shadows],[uploads,shadows]);
  assert.equal(stats.clears,labels);
  assert.deepEqual(atlas.cameraView(),cam);
  tick();atlas.setGrid(false);
  assert.equal(frames.size,1,'input cancels any queued ambient frame');
  render();assert.equal(stats.clears,labels+1);
  hide(true);assert.equal(timers.size,0);
  skip(10000);hide(false);render();tick();render();
  assert.ok(stats.times.at(-1)>0 && stats.times.at(-1)<1,'clock excludes inactive time');
  reduce(true);assert.equal(timers.size,0);
  atlas.setLabels(false);render();assert.equal(timers.size,0);
  reduce(false);render();tick();visible(false);assert.equal(frames.size,0);
  visible(true);render();tick();atlas.destroy();
  assert.equal(frames.size+timers.size,0);
});

test('mobile spectator updates slow down when GL frames become expensive',t=>{
  const {atlas,canvas,stats,render,tick,visible,timers}=board(t,{mobile:true,spectator:true});
  visible(true);render();
  const drag=(type,x)=>canvas.dispatchEvent(Object.assign(new Event(type),
    {pointerId:1,pointerType:'touch',button:0,clientX:x,clientY:200}));
  const initial=stats.clears;
  drag('pointerdown',150);drag('pointermove',180);render();
  assert.equal(timers.size,0);assert.equal(stats.clears,initial);
  drag('pointerup',180);render();
  assert.ok(tick()>=80);
  stats.drawCost=65;render();assert.ok(tick()>=130);
  render();atlas.setReliefView(false);assert.equal(timers.size,0);
  atlas.destroy();
});

test('spectator map keyboard instructions follow language changes',t=>{
  const {atlas,canvas}=board(t,{spectator:true});
  setLanguage('zh-CN');
  assert.match(canvas.attributes['aria-label'],/洛杉矶盆地战役地图。用方向键/);
  atlas.update({state:createClassicGame(['Coast','Bay'],'sf')});
  assert.match(canvas.attributes['aria-label'],/^旧金山湾/);
  setLanguage('en');
  assert.match(canvas.attributes['aria-label'],/^San Francisco Bay strategy map/);
  atlas.destroy();
});

for(const [name,options] of [['software renderer',{webgl:false}],['non-instanced WebGL',{instanced:false}],['non-game map',{live:false}]]){
  test(name+' does not start a landscape animation loop',t=>{
    const {atlas,visible,render,frames,timers}=board(t,options);
    visible(true);render();assert.equal(frames.size+timers.size,0);
    atlas.destroy();
  });
}
