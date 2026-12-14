import test from 'node:test';
import assert from 'node:assert/strict';
import {createFullscreenControl} from '../docs/fullscreen-control.js';
import {setLanguage} from '../docs/i18n.js';

function fixture() {
  const classes = new Set();
  const doc = Object.assign(new EventTarget(), {
    documentElement:{classList:{
      toggle:(name,on) => on ? classes.add(name) : classes.delete(name),
      contains:name => classes.has(name)
    }},
    body:{classList:{contains:() => false}},
    createElement:() => ({dataset:{},attrs:{},setAttribute(key,value){this.attrs[key]=value;}}),
    querySelector:() => null
  });
  return doc;
}

function escape(doc) {
  doc.dispatchEvent(Object.assign(new Event('keydown'), {key:'Escape'}));
}

test('native and WebKit buttons fullscreen the whole document and reflect browser-initiated exits', () => {
  for (const prefix of ['', 'webkit']) {
    const doc = fixture();
    const element = prefix ? 'webkitFullscreenElement' : 'fullscreenElement';
    const enter = prefix ? 'webkitRequestFullscreen' : 'requestFullscreen';
    const exit = prefix ? 'webkitExitFullscreen' : 'exitFullscreen';
    const change = () => doc.dispatchEvent(new Event(prefix+'fullscreenchange'));
    doc.documentElement[enter] = function(){doc[element]=this;change();};
    doc[exit] = () => {doc[element]=null;change();};
    const {element:player,leave:leavePlayer} = createFullscreenControl('game-fullscreen',doc);
    const {element:watch,leave:leaveWatch} = createFullscreenControl('watch-fullscreen',doc);
    assert.equal(player.title,'Enter fullscreen');
    player.onclick();
    assert.equal(doc[element], doc.documentElement);
    assert.equal(watch.dataset.displayMode,'fullscreen');
    assert.equal(player.attrs['aria-pressed'],'true');
    assert.equal(player.attrs['aria-label'],'Exit fullscreen');
    leaveWatch(); // A hidden gallery must not end a player's fullscreen game.
    assert.equal(doc[element],doc.documentElement);
    leavePlayer();
    assert.equal(player.dataset.displayMode,'normal');
    watch.onclick();
    doc[exit]();
    assert.equal(watch.attrs['aria-pressed'],'false');
    player.onclick();
    player.onclick();
    assert.equal(player.title,'Enter fullscreen');
  }
});

test('unavailable or rejected native entry expands the map and keeps button, Escape and screen exits usable', async t => {
  const doc = fixture();
  const original = globalThis.document;
  globalThis.document = doc;
  t.after(() => {
    setLanguage('en');
    if (original === undefined) delete globalThis.document;
    else globalThis.document = original;
  });
  let layouts = 0;
  doc.addEventListener('coast-map-layout',()=>layouts++);
  const {element,leave} = createFullscreenControl('watch-fullscreen',doc);
  assert.equal(element.title,'Expand map');
  element.onclick();
  assert.ok(doc.documentElement.classList.contains('game-map-expanded'));
  setLanguage('zh-CN');
  assert.equal(element.attrs['aria-label'],'恢复地图布局');
  doc.querySelector=()=>({});
  escape(doc);
  assert.equal(element.dataset.displayMode,'expanded');
  doc.querySelector=()=>null;
  escape(doc);
  assert.equal(element.title,'展开地图');
  assert.equal(layouts,2);
  doc.exitFullscreen=()=>{};
  doc.documentElement.requestFullscreen=()=>Promise.reject(new Error('Denied'));
  element.onclick();
  await Promise.resolve();
  assert.equal(element.dataset.displayMode,'expanded');
  element.onclick();
  assert.equal(element.dataset.displayMode,'normal');
  doc.documentElement.requestFullscreen=()=>{throw new Error('Denied synchronously');};
  element.onclick();
  doc.body.classList.contains=()=>true;
  doc.dispatchEvent(new Event('civitas-screen'));
  assert.equal(element.attrs['aria-pressed'],'false');
  assert.equal(layouts,6);
  doc.documentElement.requestFullscreen=()=>{};
  element.onclick();
  doc.dispatchEvent(new Event('fullscreenerror'));
  assert.equal(element.dataset.displayMode,'expanded');
  leave();
  assert.equal(element.dataset.displayMode,'normal');
});

test('a delayed browser response after leaving a room cannot expand the next screen', async () => {
  const doc=fixture();
  const {promise,reject}=Promise.withResolvers();
  doc.documentElement.requestFullscreen=()=>promise;
  doc.exitFullscreen=()=>{
    doc.fullscreenElement=null;
    doc.dispatchEvent(new Event('fullscreenchange'));
  };
  const {element,leave}=createFullscreenControl('watch-fullscreen',doc);
  element.onclick();
  leave();
  reject(new Error('User left'));
  await Promise.resolve();
  assert.equal(element.dataset.displayMode,'normal');
  doc.documentElement.requestFullscreen=()=>{};
  element.onclick();
  leave();
  doc.fullscreenElement=doc.documentElement;
  doc.dispatchEvent(new Event('fullscreenchange'));
  assert.equal(doc.fullscreenElement,null);
  assert.equal(element.dataset.displayMode,'normal');
});

test('rotation reconciles a missing native exit and permits another tap from either view', () => {
  const doc=fixture(),root=doc.documentElement;
  const orientation=new EventTarget();
  doc.defaultView=Object.assign(new EventTarget(),{screen:{orientation},setTimeout,clearTimeout});
  let entries=0;
  root.requestFullscreen=({navigationUI})=>{
    entries++;
    assert.equal(navigationUI,'hide');
    doc.fullscreenElement=root;
    doc.dispatchEvent(new Event('fullscreenchange'));
  };
  doc.exitFullscreen=()=>{doc.fullscreenElement=null;doc.dispatchEvent(new Event('fullscreenchange'));};
  const {element:game}=createFullscreenControl('game-fullscreen',doc);
  const {element:watch}=createFullscreenControl('watch-fullscreen',doc);
  game.onclick();
  assert.ok(root.classList.contains('game-display-active'));
  orientation.dispatchEvent(new Event('change'));
  assert.equal(game.dataset.displayMode,'fullscreen');
  doc.fullscreenElement=null; // The browser dismissed native fullscreen on rotation.
  doc.defaultView.dispatchEvent(new Event('resize'));
  assert.equal(watch.attrs['aria-pressed'],'false');
  assert.ok(!root.classList.contains('game-display-active'));
  assert.equal(entries,1);
  watch.onclick();
  assert.equal(entries,2);
  assert.equal(game.dataset.displayMode,'fullscreen');
  watch.onclick();
  assert.equal(watch.dataset.displayMode,'normal');
});

test('a stalled WebKit request falls back across rotation and cannot reopen a closed board', () => {
  const doc=fixture(),root=doc.documentElement;
  let timeout,exits=0;
  doc.defaultView=Object.assign(new EventTarget(),{
    setTimeout(fn){timeout=fn;return 1;},
    clearTimeout(){timeout=null;}
  });
  root.webkitRequestFullscreen=()=>{};
  doc.webkitExitFullscreen=()=>{
    exits++;
    doc.webkitFullscreenElement=null;
    doc.dispatchEvent(new Event('webkitfullscreenchange'));
  };
  const {element,leave}=createFullscreenControl('watch-fullscreen',doc);
  element.onclick();
  doc.defaultView.dispatchEvent(new Event('resize'));
  timeout();
  assert.equal(element.dataset.displayMode,'expanded');
  doc.dispatchEvent(new Event('webkitfullscreenchange'));
  doc.defaultView.dispatchEvent(new Event('resize'));
  assert.equal(element.dataset.displayMode,'expanded');
  assert.ok(root.classList.contains('game-display-active'));
  leave();
  doc.webkitFullscreenElement=root;
  doc.dispatchEvent(new Event('webkitfullscreenchange'));
  assert.equal(exits,1);
  assert.equal(element.dataset.displayMode,'normal');
  element.onclick();
  leave();
  assert.equal(timeout,null);
});
