import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import test from 'node:test';
import {launchDestination} from '../docs/launch.js';

const home = readFileSync(new URL('../docs/index.html', import.meta.url), 'utf8');
const root = 'https://example.test/California-Coast/';
const key = 'civitas.language';

function browser(t, address, saved) {
  const location = new URL(address, root);
  const history = {state:{soloSlot:'slot'}, replaceState(state, _, url){this.state = state; location.href = url;}};
  const localStorage = {getItem:k=>saved.get(k)??null, setItem:(k,v)=>saved.set(k,v)};
  const window = Object.assign(new EventTarget(), {location, localStorage, history});
  const document = Object.assign(new EventTarget(), {documentElement:{lang:'en'}});
  const globals = {window, document, location, localStorage, history};
  Object.assign(globalThis, globals);
  t.after(()=>{for (const name of Object.keys(globals)) delete globalThis[name];});
  return globals;
}

test('homepage switches the images and every play link together, preserving the shell, map and saved seats', async t=>{
  const saved = new Map([[key,'en'], ['angel-basin.active-room.v1','"ABC123"'],
    ['civilization-ca.last-room-role.v1','"spectator"'], ['civilization-ca.watch-seats.v1','{"ABC123":"seat"}']]);
  const {window, document, location} = browser(t, '?lang=zh-CN#regions', saved);
  const node = (attrs={}) => Object.setPrototypeOf({
    dataset:{}, getAttribute:k=>attrs[k], setAttribute(k,v){attrs[k]=v;}, removeAttribute(k){delete attrs[k];},
    get href(){return new URL(attrs.href,root).href;}, set href(url){attrs.href=url;}
  }, new EventTarget());
  const links = Array.from(home.matchAll(/href="(\.\/game\.html[^"]+)"/g),
    ([,href])=>node({href:href.replaceAll('&amp;','&')}));
  const rejoin = node();
  const findLink = query=>links.find(link=>link.href.includes(query));
  const primary = findLink('setup=solo');
  const shell = new URL(primary.href).searchParams.get('ui');
  const controls = {'.hero-actions .primary':primary, '#continue-campaign':findLink('#campaign'),
    '#rejoin-room':rejoin, '.return-actions':node()};
  const buttons = ['en','zh-CN'].map(language=>Object.assign(node(),{dataset:{language}}));
  const images = Array.from(home.matchAll(/<img src="([^"]+)" data-zh-src="([^"]+)"[^>]* alt="([^"]+)" data-zh-alt="([^"]+)"/g),
    ([,src,zhSrc,alt,zhAlt])=>Object.assign(node({src,alt}),{dataset:{zhSrc,zhAlt}}));
  document.querySelector = selector=>controls[selector];
  document.querySelectorAll = selector=>({
    '[data-language]':buttons, '[data-zh-src]':images, '[data-zh-alt]':images,
    'a[href^="./game.html"]':rejoin.getAttribute('href') ? [...links,rejoin] : links
  }[selector]||[]);
  await import('../docs/official.js');
  const verify = language=>{
    assert.equal(document.documentElement.lang, language);
    assert.equal(location.searchParams.get('lang'),language);
    assert.equal(location.hash,'#regions');
    assert.equal(images.length,3);
    for (const image of images) {
      assert.equal(image.getAttribute('src').includes('-zh.webp'),language==='zh-CN');
      assert.equal(/\p{Script=Han}/u.test(image.getAttribute('alt')),language==='zh-CN');
    }
    for (const link of [...links,rejoin]) {
      const url = new URL(link.href);
      assert.deepEqual(url.searchParams.getAll('lang'),[language]);
      assert.deepEqual(url.searchParams.getAll('ui'),[shell]);
    }
    assert.equal(launchDestination(findLink('#campaign').href,true,{}).screen,'solo');
    assert.equal(launchDestination(findLink('setup=tutorial').href,false,{}).screen,'tutorial');
    assert.equal(launchDestination(findLink('region=sf').href,false,{}).region,'sf');
    assert.deepEqual(launchDestination(rejoin.href,false,{},{ABC123:'seat'}),{screen:'reconnect',code:'ABC123',watch:true});
  };
  verify('zh-CN');
  assert.equal(saved.get(key),'zh-CN');
  buttons[0].dispatchEvent(new Event('click'));
  verify('en');
  saved.set(key,'zh-CN');
  window.dispatchEvent(Object.assign(new Event('pageshow'),{persisted:true}));
  verify('zh-CN');
});

test('explicit game links override a saved locale and a later switch survives reload without losing the campaign', async t=>{
  const saved = new Map([[key,'en']]);
  const {location, history, window} = browser(t, 'game.html?lang=zh-CN&ui=abc#campaign',saved);
  const game = await import('../docs/i18n.js?visit');
  assert.equal(game.getLanguage(),'zh-CN');
  assert.equal(saved.get(key),'zh-CN');
  game.setLanguage('en');
  assert.equal(location.searchParams.get('lang'),'en');
  assert.equal(location.searchParams.get('ui'),'abc');
  assert.equal(location.hash,'#campaign');
  assert.equal(history.state.soloSlot,'slot');
  assert.equal((await import('../docs/i18n.js?reload')).getLanguage(),'en');
  saved.set(key,'zh-CN');
  location.search = '?lang=invalid';
  assert.equal((await import('../docs/i18n.js?invalid')).getLanguage(),'zh-CN');
  Object.defineProperty(window, 'localStorage', {get(){throw new Error('no storage');}});
  location.search = '?setup=tutorial&lang=zh-CN';
  assert.equal((await import('../docs/i18n.js?private')).getLanguage(),'zh-CN');
});
