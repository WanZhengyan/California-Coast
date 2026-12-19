import {getLanguage} from './i18n.js';
import {landscapeMotion,setLandscapeMotion} from './map-resolution.js';
import {defaultMapTilt, maxMapTilt, minMapTilt, normalizeMapBearing, normalizeMapTilt} from './map-camera.js';

const tiltKey = 'california-coast.camera-tilt';
const bearingKey = 'california-coast.camera-bearing';
const presets = [25, 45, 60];

function storedAngle(key, min, max, fallback) {
  try {
    const stored = globalThis.localStorage?.getItem(key);
    if (stored == null || stored.trim() === '') return fallback;
    const angle = Number(stored);
    if (Number.isFinite(angle) && angle >= min && angle <= max) return Math.round(angle);
  } catch { /* Storage can be disabled by the browser. */ }
  return fallback;
}

export function preferredMapTilt() {
  return storedAngle(tiltKey, minMapTilt, maxMapTilt, defaultMapTilt);
}

export function preferredMapBearing() {
  return normalizeMapBearing(storedAngle(bearingKey, -180, 180, 0));
}

function remember(key, angle, source) {
  if (source !== 'control' && source !== 'drag') return;
  try { globalThis.localStorage?.setItem(key, String(angle)); } catch { /* Keep the current view. */ }
}

function angleControl(id, min, max, hintId) {
  const row = document.createElement('div');
  row.className = 'tilt-label';
  const label = document.createElement('label');
  const readout = document.createElement('span');
  readout.setAttribute('aria-hidden', 'true');
  row.append(label, readout);
  const slider = document.createElement('input');
  slider.type = 'range';
  slider.id = id;
  slider.min = String(min);
  slider.max = String(max);
  slider.step = '1';
  slider.setAttribute('aria-describedby', hintId);
  label.htmlFor = slider.id;
  return {row, label, readout, slider};
}

function mapCompass() {
  const compass = document.createElement('div');
  compass.className = 'atlas-north';
  compass.setAttribute('aria-hidden','true');
  compass.innerHTML = `<svg viewBox="0 0 80 80" fill="none"><g class="atlas-north-dial">
    <circle cx="40" cy="40" r="18" stroke="#bec6ae" stroke-width=".7" opacity=".75"/>
    <g transform="translate(40 40)" stroke="#b3bcaa" stroke-width=".7">
      <path d="M0 -25 4 -4 0 0 -4 -4Z" fill="#edcf8c"/><path d="M0 -25 0 0 -4 -4Z" fill="#9a8359"/>
      <path d="M24 0 4 3 0 0 4 -3Z M0 23 -3 4 0 0 3 4Z M-24 0 -4 -3 0 0 -4 3Z" fill="#889a98"/>
      <circle r="2.4" fill="#f3dfac"/>
      <g transform="translate(0 -31)"><text class="atlas-north-letter" y="3" text-anchor="middle" stroke="none" fill="#f3e5bd" font-size="10" font-family="Georgia,serif">N</text></g>
    </g></g></svg>`;
  return compass;
}

export function createMapTiltControl(id, onTiltChange, onBearingChange) {
  const wrap = document.createElement('div');
  wrap.className = 'tilt-control';
  wrap.setAttribute('translate', 'no');
  const compass = mapCompass();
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
  const hint = document.createElement('p');
  hint.id = id + '-hint';
  const tilt = angleControl(id + '-range', minMapTilt, maxMapTilt, hint.id);
  const rotation = angleControl(id + '-bearing', -180, 180, hint.id);

  const choices = document.createElement('div');
  choices.className = 'tilt-presets';
  const buttons = presets.map(angle => {
    const button = document.createElement('button');
    button.type = 'button';
    button.textContent = angle + '°';
    button.onclick = () => onTiltChange(angle);
    return button;
  });
  choices.append(...buttons);
  const north = document.createElement('button');
  north.type = 'button';
  north.id = id + '-north';
  north.className = 'tilt-north';
  north.onclick = () => onBearingChange(0);
  const motionRow = document.createElement('label');
  motionRow.className = 'tilt-motion';
  const motion = document.createElement('input');
  motion.type = 'checkbox';
  motion.id = id + '-motion';
  const motionText = document.createElement('span');
  motionRow.append(motion,motionText);
  const reduce = window.matchMedia?.('(prefers-reduced-motion: reduce)');
  motion.onchange = () => setLandscapeMotion(motion.checked);
  panel.append(tilt.row, tilt.slider, choices, rotation.row, rotation.slider, north, motionRow, hint);
  wrap.append(trigger, panel);

  let angle = preferredMapTilt();
  let bearing = preferredMapBearing();
  let popupEvents;
  function updateReadouts() {
    const chinese = getLanguage() === 'zh-CN';
    const name = chinese ? '3D 地图视角' : '3D map camera';
    trigger.textContent = '3D · ' + angle + '°';
    trigger.title = name;
    const turn = Math.abs(bearing) + (chinese ? ' 度' : ' degrees');
    const rotationText = bearing === 0 ? north.textContent : Math.abs(bearing) === 180 ? turn : chinese
      ? (bearing > 0 ? '顺时针 ' : '逆时针 ') + turn
      : turn + (bearing > 0 ? ' clockwise' : ' counterclockwise');
    trigger.setAttribute('aria-label', chinese ? name + '，倾角 ' + angle + ' 度，' + rotationText : name + ', tilt ' + angle + ' degrees, ' + rotationText);
    tilt.slider.value = String(angle);
    tilt.readout.textContent = angle + '°';
    tilt.slider.setAttribute('aria-valuetext', angle + (chinese ? ' 度' : ' degrees'));
    // Both ends point south. Keep the thumb on the end the player dragged to.
    const sliderBearing = bearing === -180 && Number(rotation.slider.value) > 0 ? 180 : bearing;
    rotation.slider.value = String(sliderBearing);
    rotation.readout.textContent = (sliderBearing > 0 ? '+' : '') + sliderBearing + '°';
    rotation.slider.setAttribute('aria-valuetext', rotationText);
    buttons.forEach((button, i) => button.setAttribute('aria-pressed', String(angle === presets[i])));
    const yaw = bearing * Math.PI / 180;
    const pitch = Math.cos(angle * Math.PI / 180);
    const northAngle = Math.atan2(Math.sin(yaw), Math.cos(yaw) * pitch) * 180 / Math.PI;
    compass.style.setProperty('--north-angle', northAngle + 'deg');
  }
  function sync(next, source) {
    angle = normalizeMapTilt(next);
    updateReadouts();
    remember(tiltKey, angle, source);
  }
  function syncBearing(next, source) {
    bearing = normalizeMapBearing(next);
    updateReadouts();
    remember(bearingKey, bearing, source);
  }
  function localize() {
    const chinese = getLanguage() === 'zh-CN';
    tilt.label.textContent = chinese ? '上下倾角' : 'Camera tilt';
    rotation.label.textContent = chinese ? '左右旋转' : 'Horizontal rotation';
    north.textContent = chinese ? '北向朝上' : 'North up';
    motion.disabled = Boolean(reduce?.matches);
    motion.checked = !motion.disabled && landscapeMotion();
    motionText.textContent = motion.disabled
      ? (chinese ? '系统已减少动态效果' : 'Reduced motion is on')
      : (chinese ? '动态景观' : 'Animate landscape');
    const touch = window.matchMedia?.('(pointer: coarse)').matches;
    hint.textContent = chinese
      ? (touch ? '双指一起拖动，左右旋转、上下调倾角。' : '按住 Shift 或鼠标右键拖动，左右旋转、上下调倾角。')
      : (touch ? 'Slide two fingers together. Drag sideways to rotate or up and down to tilt.' : 'Hold Shift or the right mouse button and drag. Move sideways to rotate or up and down to tilt.');
    updateReadouts();
  }
  function place() {
    const anchor = wrap.getBoundingClientRect();
    panel.style.maxHeight = '';
    const bounds = panel.getBoundingClientRect();
    const margin = 8;
    const viewport = document.documentElement;
    const left = Math.max(margin, Math.min(anchor.left, viewport.clientWidth - bounds.width - margin));
    panel.style.left = (left - anchor.left) + 'px';
    const below = viewport.clientHeight - anchor.bottom;
    const above = anchor.top;
    const opensUp = below < bounds.height + 2 * margin && above > below;
    panel.classList.toggle('opens-up', opensUp);
    panel.style.maxHeight = Math.max(0, (opensUp ? above : below) - 2 * margin) + 'px';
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
    tilt.slider.focus({preventScroll:true});
  }
  trigger.onclick = () => panel.hidden ? open() : close();
  tilt.slider.oninput = () => onTiltChange(Number(tilt.slider.value));
  rotation.slider.oninput = () => {
    const next = Number(rotation.slider.value);
    if (normalizeMapBearing(next) === bearing) updateReadouts();
    else onBearingChange(next);
  };
  wrap.addEventListener('keydown', event => {
    if (!panel.hidden && event.key === 'Escape') {
      event.preventDefault();
      event.stopPropagation();
      close(true);
    }
  });
  document.addEventListener('civitas-language', localize);
  document.addEventListener('coast-landscape-motion', localize);
  reduce?.addEventListener?.('change', localize);
  localize();
  return {element:wrap, compass, trigger, sync, syncBearing, close};
}
