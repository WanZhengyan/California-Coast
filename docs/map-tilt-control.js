import {getLanguage} from './i18n.js';
import {defaultMapTilt, maxMapTilt, minMapTilt, normalizeMapTilt} from './map-camera.js';

const preference = 'california-coast.camera-tilt';
const presets = [25, 45, 60];

export function preferredMapTilt() {
  try {
    const angle = Number(globalThis.localStorage?.getItem(preference));
    if (Number.isFinite(angle) && angle >= minMapTilt && angle <= maxMapTilt) return normalizeMapTilt(angle);
  } catch { /* Storage can be disabled by the browser. */ }
  return defaultMapTilt;
}

export function createMapTiltControl(id, onChange) {
  const wrap = document.createElement('div');
  wrap.className = 'tilt-control';
  wrap.setAttribute('translate', 'no');

  const trigger = document.createElement('button');
  trigger.id = id;
  trigger.type = 'button';
  trigger.className = 'map-tilt';
  trigger.setAttribute('aria-expanded', 'false');
  trigger.setAttribute('aria-controls', id + '-panel');

  const panel = document.createElement('div');
  panel.className = 'tilt-panel';
  panel.id = id + '-panel';
  panel.hidden = true;
  const label = document.createElement('label');
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.id = id + '-range';
  slider.min = String(minMapTilt);
  slider.max = String(maxMapTilt);
  slider.step = '1';
  label.htmlFor = slider.id;

  const choices = document.createElement('div');
  choices.className = 'tilt-presets';
  const buttons = presets.map(angle => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = angle + '°';
    button.onclick = () => onChange(angle);
    return button;
  });
  choices.append(...buttons);
  const hint = document.createElement('p');
  hint.id = id + '-hint';
  slider.setAttribute('aria-describedby', hint.id);
  panel.append(label, slider, choices, hint);
  wrap.append(trigger, panel);

  let angle = preferredMapTilt();
  let popupEvents;
  function sync(next, source) {
    angle = normalizeMapTilt(next);
    const chinese = getLanguage() === 'zh-CN';
    const name = chinese ? '3D 地图倾角' : '3D map tilt';
    const value = angle + '°';
    trigger.textContent = '3D · ' + value;
    trigger.title = name;
    trigger.setAttribute('aria-label', name + (chinese ? '，' : ', ') + value);
    slider.value = String(angle);
    slider.setAttribute('aria-valuetext', angle + (chinese ? ' 度' : ' degrees'));
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(angle === presets[i])));
    if (source === 'drag' || source === 'control') {
      try { globalThis.localStorage?.setItem(preference, String(angle)); } catch { /* The current camera still works. */ }
    }
  }
  function localize() {
    label.textContent = getLanguage() === 'zh-CN' ? '地图倾角' : 'Camera tilt';
    const touch = window.matchMedia?.('(pointer: coarse)').matches;
    hint.textContent = getLanguage() === 'zh-CN'
      ? (touch ? '也可以在地图上用双指一起上下拖动。' : '也可以在地图上按住 Shift 或鼠标右键，上下拖动。')
      : (touch ? 'You can also tilt the map by dragging two fingers up or down together.' : 'On the map, hold Shift or the right mouse button and drag up or down.');
    sync(angle);
  }
  function place() {
    const anchor = wrap.getBoundingClientRect();
    const bounds = panel.getBoundingClientRect();
    const margin = 8;
    const viewport = document.documentElement;
    const left = Math.max(margin, Math.min(anchor.left, viewport.clientWidth - bounds.width - margin));
    panel.style.left = (left - anchor.left) + 'px';
    panel.classList.toggle('opens-up', anchor.bottom + bounds.height + margin > viewport.clientHeight && anchor.top > viewport.clientHeight - anchor.bottom);
  }
  function close(focus = false) {
    if (panel.hidden) return;
    popupEvents.abort();
    panel.hidden = true;
    trigger.setAttribute('aria-expanded', 'false');
    if (focus) trigger.focus({preventScroll:true});
  }
  function open() {
    localize();
    panel.hidden = false;
    trigger.setAttribute('aria-expanded', 'true');
    place();
    popupEvents = new AbortController();
    const options = {signal:popupEvents.signal};
    function outside(event) { if (!wrap.contains(event.target)) close(); }
    document.addEventListener('pointerdown', outside, {capture:true, ...options});
    document.addEventListener('focusin', outside, options);
    document.addEventListener('civitas-screen', () => close(), options);
    window.addEventListener('resize', place, options);
    slider.focus({preventScroll:true});
  }
  trigger.onclick = () => panel.hidden ? open() : close();
  slider.oninput = () => onChange(Number(slider.value));
  wrap.addEventListener('keydown', event => {
    if (!panel.hidden && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    }
  });
  // These two controls live with their respective toolbars across campaign changes.
  document.addEventListener('civitas-language', localize);
  localize();
  return {element:wrap, trigger, sync, close};
}
