import {getLanguage} from './i18n.js';

const angles = [25, 45, 60];
const preference = 'california-coast.camera-tilt';

export function preferredMapTilt() {
  try {
    const angle = Number(globalThis.localStorage?.getItem(preference));
    if (angles.includes(angle)) return angle;
  } catch { /* Storage can be disabled by the browser. */ }
  return 45;
}

export function createMapTiltControl(onChange) {
  const select = document.createElement('select');
  select.className = 'map-tilt';
  select.setAttribute('translate', 'no');
  for (const angle of angles) {
    const option = document.createElement('option');
    option.value = String(angle);
    option.textContent = '3D · ' + angle + '°';
    select.append(option);
  }
  select.value = String(preferredMapTilt());
  function localize() {
    const chinese = getLanguage() === 'zh-CN';
    select.setAttribute('aria-label', chinese ? '3D 地图倾角' : '3D map tilt');
    select.title = chinese ? '从俯视向地平线倾斜镜头。角度越大，越能看到地形和模型的侧面。'
      : 'Tilt the camera away from overhead. A larger angle shows more of the terrain and models in profile.';
  }
  localize();
  document.addEventListener('civitas-language', localize);
  select.onchange = () => {
    const angle = Number(select.value);
    if (!angles.includes(angle)) return;
    onChange(angle);
    try { globalThis.localStorage?.setItem(preference, String(angle)); } catch { /* Session setting still applies. */ }
  };
  return select;
}
