const languageKey = 'civitas.language';
const shellKey = new URL(document.querySelector('.hero-actions .primary').href).searchParams.get('ui');
const records = [];
for (const [dataAttribute, attribute] of [['zh', null], ['zhAlt', 'alt'], ['zhLabel', 'aria-label'], ['zhSrc', 'src'], ['zhHref', 'href']]) {
  const selector = '[data-' + dataAttribute.replace(/[A-Z]/g, letter => '-' + letter.toLowerCase()) + ']';
  for (const node of document.querySelectorAll(selector)) {
    records.push({ node, attribute, en: attribute ? node.getAttribute(attribute) : node.textContent, zh: node.dataset[dataAttribute] });
  }
}

// Keep the locale and the current game shell on every entrance, including
// the two return links that can appear after a visit to another tab.
function gameLink(href) {
  const url = new URL(href, location.href);
  if (shellKey) url.searchParams.set('ui', shellKey);
  url.searchParams.set('lang', document.documentElement.lang);
  return './game.html' + url.search + url.hash;
}

function showLanguage(language, explicit = false) {
  const isChinese = language === 'zh-CN';
  document.documentElement.lang = language;
  for (const entry of records) {
    const value = isChinese ? entry.zh : entry.en;
    if (!entry.attribute) entry.node.textContent = value;
    else if (entry.node.getAttribute(entry.attribute) !== value) entry.node.setAttribute(entry.attribute, value);
  }
  for (const button of document.querySelectorAll('[data-language]')) {
    button.setAttribute('aria-pressed', String(button.dataset.language === language));
  }
  for (const link of document.querySelectorAll('a[href^="./game.html"]')) {
    link.setAttribute('href', gameLink(link.href));
  }
  const address = new URL(location.href);
  if ((explicit || address.searchParams.has('lang')) && address.searchParams.get('lang') !== language) {
    address.searchParams.set('lang', language);
    history.replaceState(history.state, '', address);
  }
  document.dispatchEvent(new Event('civitas-language'));
}

function chooseLanguage(language) {
  showLanguage(language, true);
  try { localStorage.setItem(languageKey, language); } catch { /* Keep the choice in game links. */ }
}

function restoreLanguage() {
  let stored = document.documentElement.lang;
  try { stored = localStorage.getItem(languageKey); } catch { /* Use the current page language. */ }
  showLanguage(stored === 'zh-CN' ? 'zh-CN' : 'en');
}
const requested = new URL(location.href).searchParams.get('lang');
if (requested === 'en' || requested === 'zh-CN') chooseLanguage(requested);
else restoreLanguage();

function refreshReturnLinks() {
  function read(key) {
    try { return JSON.parse(localStorage.getItem(key)); }
    catch { return null; }
  }
  const solo = read('angel-basin.solo.v1');
  const hasCampaign = Array.isArray(solo?.players) && solo.board && Array.isArray(solo.log) &&
    ['playing', 'finished'].includes(solo.phase);
  const code = read('angel-basin.active-room.v1');
  const watching=read('civilization-ca.last-room-role.v1')==='spectator';
  const seats = read(watching?'civilization-ca.watch-seats.v1':'angel-basin.room-seats.v1');
  const hasRoom = typeof code === 'string' && /^[A-Z0-9]{6}$/.test(code) && Boolean(seats?.[code]);
  document.querySelector('#continue-campaign').hidden = !hasCampaign;
  const rejoin = document.querySelector('#rejoin-room');
  if (hasRoom) rejoin.href = gameLink('./game.html?room=' + code + (watching?'&watch=1':''));
  else rejoin.removeAttribute('href');
  rejoin.hidden = !hasRoom;
  document.querySelector('.return-actions').hidden = !hasCampaign && !hasRoom;
}
refreshReturnLinks();
window.addEventListener('pageshow', event => {
  if (event.persisted) {
    restoreLanguage();
    refreshReturnLinks();
  }
});
window.addEventListener('storage', event => {
  if (!event.key || event.key === languageKey) restoreLanguage();
  if (!event.key || ['angel-basin.solo.v1', 'angel-basin.active-room.v1', 'angel-basin.room-seats.v1','civilization-ca.watch-seats.v1','civilization-ca.last-room-role.v1'].includes(event.key)) refreshReturnLinks();
});

for (const button of document.querySelectorAll('[data-language]')) {
  button.addEventListener('click', () => chooseLanguage(button.dataset.language));
}

// Loading the optional model must never hold up play, saved games or language controls.
const model=document.querySelector('#bay-model');
if(model && typeof ResizeObserver==='function'){
  import('./coast-showcase.js').then(({mountBay})=>mountBay(model)).catch(()=>{
    model.closest('.model-stage').hidden=true;
  });
}
