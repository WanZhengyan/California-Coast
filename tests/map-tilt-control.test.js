import assert from 'node:assert/strict';
import test from 'node:test';
import {setLanguage} from '../docs/i18n.js';
import {createMapTiltControl, preferredMapBearing, preferredMapTilt} from '../docs/map-tilt-control.js';

function storage(t, value = null) {
  const previous = Object.getOwnPropertyDescriptor(globalThis, 'localStorage');
  const store = new Map(value === null ? [] : [['california-coast.camera-tilt', value]]);
  Object.defineProperty(globalThis, 'localStorage', {configurable:true, value:{
    getItem:key=>store.get(key) ?? null, setItem:(key,next)=>store.set(key,next)
  }});
  t.after(()=>{
    if (previous) Object.defineProperty(globalThis, 'localStorage', previous);
    else delete globalThis.localStorage;
  });
  return store;
}

test('the camera accepts a saved custom inclination and existing preset values', t => {
  const items = storage(t);
  const key = 'california-coast.camera-tilt';
  for (const angle of [15, 25, 34, 45, 57, 60]) {
    items.set(key, String(angle));
    assert.equal(preferredMapTilt(), angle);
  }
  for (const value of [null, '', 'null', '34rad', 'Infinity', '0', '61']) {
    items.set(key, value);
    assert.equal(preferredMapTilt(), 45);
  }
});

test('the camera restores a saved clockwise or counterclockwise bearing independently of tilt', t => {
  const items = storage(t, '23');
  const key = 'california-coast.camera-bearing';
  assert.equal(preferredMapBearing(), 0);
  for (const [input, expected] of [['-123',-123], ['90',90], ['180',-180], ['-180',-180], ['',0], ['184',0], ['oops',0]]) {
    items.set(key,input);
    assert.equal(preferredMapBearing(),expected);
    assert.equal(preferredMapTilt(),23);
  }
});

test('dragging, sliding and restoring keep the displayed value, presets and preference in sync', t => {
  const items = storage(t, '32');
  class Element extends EventTarget {
    nodes = [];
    attrs = new Map();
    style = {setProperty(key,value){this[key]=value;}};
    classList = {toggle(){}};
    constructor(tagName){super();this.tagName=tagName;}
    setAttribute(name,value){this.attrs.set(name,value);}
    append(...nodes){this.nodes.push(...nodes);}
    contains(target){return this===target || this.nodes.some(node=>node.contains(target));}
    getBoundingClientRect(){return {left:24,top:62,bottom:96,width:250,height:150};}
    focus(){doc.activeElement=this;}
  }
  const doc = Object.assign(new EventTarget(), {
    createElement:tag=>new Element(tag),documentElement:{clientWidth:390,clientHeight:844}
  });
  const originalWindow = globalThis.window, originalDocument = globalThis.document;
  globalThis.document = doc;
  globalThis.window = new EventTarget();
  t.after(()=>{
    setLanguage('en');
    if (originalWindow===undefined) delete globalThis.window; else globalThis.window=originalWindow;
    if (originalDocument===undefined) delete globalThis.document; else globalThis.document=originalDocument;
  });
  const changes = [];
  const control = createMapTiltControl('map-tilt', angle=>{
    changes.push(angle);
    control.sync(angle,'control');
  }, angle=>control.syncBearing(angle,'control'));
  const [trigger,panel] = control.element.nodes;
  const [,range,presets,rotationRow,rotation,north] = panel.nodes;
  const [motion,motionText]=panel.nodes[6].nodes;
  assert.equal(motionText.textContent,'Animate landscape');
  assert.equal(motion.checked,true);
  motion.checked=false;motion.onchange();
  assert.equal(items.get('california-coast.landscape-motion'),'0');
  assert.equal(trigger.textContent,'3D · 32°');
  trigger.onclick();
  assert.equal(doc.activeElement,range);
  assert.equal(trigger.attrs.get('aria-expanded'),'true');
  range.value='37';range.oninput();
  assert.equal(trigger.textContent,'3D · 37°');
  assert.equal(preferredMapTilt(),37);
  assert.ok(presets.nodes.every(button=>button.attrs.get('aria-pressed')==='false'));
  presets.nodes[0].onclick();
  assert.deepEqual(changes,[37,25]);
  assert.equal(range.value,'25');assert.equal(presets.nodes[0].attrs.get('aria-pressed'),'true');
  control.sync(41,'drag');
  assert.equal(range.attrs.get('aria-valuetext'),'41 degrees');
  control.sync(23,'restore');
  assert.equal(range.value,'23');
  assert.equal(items.get('california-coast.camera-tilt'),'41');

  assert.equal(rotationRow.nodes[0].textContent,'Horizontal rotation');
  rotation.value='90';rotation.oninput();
  assert.equal(preferredMapBearing(),90);
  assert.equal(preferredMapTilt(),41);
  assert.equal(control.compass.style['--north-angle'],'90deg');
  rotation.value='180';rotation.oninput();
  assert.equal(rotation.value,'180');
  assert.equal(rotationRow.nodes[1].textContent,'+180°');
  rotation.value='-180';rotation.oninput();
  assert.equal(rotationRow.nodes[1].textContent,'-180°');
  control.syncBearing(-35,'restore');
  assert.equal(preferredMapBearing(),-180);
  assert.equal(rotation.value,'-35');
  control.syncBearing(61,'drag');
  const yaw=61*Math.PI/180, pitch=Math.cos(23*Math.PI/180);
  assert.equal(parseFloat(control.compass.style['--north-angle']),Math.atan2(Math.sin(yaw),Math.cos(yaw)*pitch)*180/Math.PI);
  setLanguage('zh-CN');
  assert.equal(rotationRow.nodes[0].textContent,'左右旋转');
  assert.equal(rotation.attrs.get('aria-valuetext'),'顺时针 61 度');
  assert.equal(north.textContent,'北向朝上');
  assert.equal(motionText.textContent,'动态景观');
  assert.equal(motion.checked,false);
  motion.checked=true;motion.onchange();
  north.onclick();
  assert.equal(preferredMapBearing(),0);
  assert.equal(rotation.value,'0');
  assert.equal(control.compass.style['--north-angle'],'0deg');
  assert.equal(range.value,'23');

  const escape=new Event('keydown',{cancelable:true});
  Object.defineProperty(escape,'key',{value:'Escape'});
  control.element.dispatchEvent(escape);
  assert.ok(escape.defaultPrevented);assert.equal(panel.hidden,true);
  assert.equal(doc.activeElement,trigger);
  trigger.onclick();
  doc.dispatchEvent(new Event('pointerdown'));
  assert.equal(panel.hidden,true);
});
