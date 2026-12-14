import {getLanguage} from './i18n.js';

const displays = new WeakMap();
const icons = {
  enter:'M8 3H3v5m13-5h5v5M3 16v5h5m13-5v5h-5',
  exit:'M3 8h5V3m13 5h-5V3M3 16h5v5m13-5h-5v5'
};
const labels = {
  en:{enter:'Enter fullscreen',exit:'Exit fullscreen',expand:'Expand map',restore:'Restore map layout'},
  'zh-CN':{enter:'进入全屏',exit:'退出全屏',expand:'展开地图',restore:'恢复地图布局'}
};

function gameDisplay(doc) {
  const root = doc.documentElement;
  const view = doc.defaultView;
  const controls = new Set();
  let owner, request, expanded = false, cancelled = false, native = false;
  const activeElement = () => doc.fullscreenElement || doc.webkitFullscreenElement;
  function nativeAPI() {
    if (doc.fullscreenEnabled !== false && root.requestFullscreen && doc.exitFullscreen)
      return {enter:() => root.requestFullscreen({navigationUI:'hide'}), exit:() => doc.exitFullscreen()};
    if (doc.webkitFullscreenEnabled !== false && root.webkitRequestFullscreen && doc.webkitExitFullscreen)
      return {enter:() => root.webkitRequestFullscreen(), exit:() => doc.webkitExitFullscreen()};
  }
  function paint() {
    const mode = activeElement() === root ? 'fullscreen' : expanded ? 'expanded' : 'normal';
    root.classList.toggle('game-display-active',mode !== 'normal');
    const label = labels[getLanguage()][mode === 'fullscreen' ? 'exit' : expanded ? 'restore' : nativeAPI() ? 'enter' : 'expand'];
    for (const button of controls) {
      button.dataset.displayMode = mode;
      button.title = label;
      button.setAttribute('aria-label', label);
      button.setAttribute('aria-pressed', String(mode !== 'normal'));
    }
  }
  function setExpanded(value) {
    if (expanded !== value) {
      expanded = value;
      root.classList.toggle('game-map-expanded', value);
      doc.dispatchEvent(new Event('coast-map-layout'));
    }
    paint();
  }
  function exitNative() {
    try { Promise.resolve(nativeAPI()?.exit()).catch(paint); }
    catch { paint(); }
  }
  function clearRequest() {
    if (request) view?.clearTimeout(request.timer);
    request = null;
  }
  function leave(button) {
    if (!owner || (button && owner !== button)) return;
    cancelled = Boolean(request);
    clearRequest();
    owner = null;
    setExpanded(false);
    if (activeElement() === root) exitNative();
  }
  function rejected(attempt) {
    if (attempt && attempt === request) {
      clearRequest();
      setExpanded(true);
    }
  }
  function changed() {
    const wasNative = native;
    native = activeElement() === root;
    if (native) {
      clearRequest();
      setExpanded(false);
      if (cancelled) { cancelled = false; exitNative(); }
    } else if (wasNative) {
      owner = null;
      setExpanded(false);
    } else paint();
  }
  function toggle(button) {
    if (native !== (activeElement() === root)) changed();
    if (activeElement() === root) { exitNative(); return; }
    if (expanded) { leave(); return; }
    if (request) return;
    owner = button;
    cancelled = false;
    const api = nativeAPI();
    if (!api) { setExpanded(true); return; }
    // Some WebKit versions return void and signal the outcome only through events.
    const attempt = request = {};
    // Rotation can interrupt that response. Don't lock out the next tap.
    attempt.timer = view?.setTimeout(() => {
      if (activeElement() === root) changed();
      // Keep the pending token so leaving can cancel even a very late success.
      else if (attempt === request) setExpanded(true);
    },1200);
    try { Promise.resolve(api.enter()).catch(() => rejected(attempt)); }
    catch { rejected(attempt); }
  }
  for (const name of ['fullscreenchange','webkitfullscreenchange']) doc.addEventListener(name,changed);
  for (const name of ['fullscreenerror','webkitfullscreenerror']) doc.addEventListener(name,() => rejected(request));
  doc.addEventListener('civitas-language',paint);
  doc.addEventListener('civitas-screen',() => { if (doc.body.classList.contains('on-title')) leave(); });
  doc.addEventListener('keydown',event => {
    if (expanded && event.key === 'Escape' && !event.defaultPrevented && !doc.querySelector('dialog[open]')) leave();
  });
  // Reconcile browser exits even if the fullscreen event was lost during rotation.
  // Only a tap can start a new native request.
  view?.addEventListener('resize',changed);
  view?.screen?.orientation?.addEventListener('change',changed);
  view?.addEventListener('pagehide',() => leave());
  return {add(button) { controls.add(button); button.onclick = () => toggle(button); paint(); },leave};
}

export function createFullscreenControl(id, doc = document) {
  if (!displays.has(doc)) displays.set(doc,gameDisplay(doc));
  const display = displays.get(doc);
  const element = doc.createElement('button');
  element.type = 'button';
  element.id = id;
  element.className = 'game-display-toggle';
  element.setAttribute('translate','no');
  element.innerHTML = '<svg viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round" aria-hidden="true" focusable="false"><path class="enter-display" d="'+icons.enter+'"/><path class="exit-display" d="'+icons.exit+'"/></svg>';
  display.add(element);
  return {element,leave:() => display.leave(element)};
}
