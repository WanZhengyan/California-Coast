// Optional browser check: npm install --no-save playwright && npx playwright install chromium
// Then npm run playtest:sitebar, optionally setting CHROMIUM_PATH to a local browser.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {after, before, test} from 'node:test';
import {createClassicGame} from '../tests/classic-game.js';
import {applyAction} from '../docs/rules.js';
import {SOLO_KEY} from '../docs/solo-saves.js';

const {chromium}=createRequire(import.meta.url)('playwright');
let browser;
before(async()=>{browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});});
after(async()=>{await browser?.close();});

async function openPlacement(page,map,locale,mobile) {
  const state=createClassicGame(['Pacific','Sierra'],map);
  Object.assign(state.players[0],{civics:['charter','publicWorks'],capital:20});
  const city=state.cities[0].id;
  const save=applyAction(state,0,{type:'produce',city,item:'granary'});
  save.cities[0].queue.progress=4;
  await page.addInitScript(({key,save,locale})=>{
    localStorage.setItem(key,JSON.stringify(save));
    localStorage.setItem('civitas.language',locale);
  },{key:SOLO_KEY,save,locale});

  // Serve the shipped HTML, CSS and modules without contacting live services.
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.hostname!=='coast.test')return route.abort();
    return route.fulfill({path:fileURLToPath(new URL('../docs'+url.pathname,import.meta.url))});
  });
  await page.goto('https://coast.test/game.html#campaign');
  const activate=selector=>mobile?page.locator(selector).tap():page.locator(selector).click();
  if(mobile)await activate('.dock-button[aria-controls="map-panel-plan"]');
  await activate('[data-watch="'+city+'"]');
  await activate('[data-produce="ucla"]');
  assert.ok(await page.locator('[data-site-confirm]').isDisabled());

  // Measured centers of the highlighted parcel directly west of the capital.
  // No panning, zooming, selector changes or automatic scrolling after this tap.
  if(mobile)await page.touchscreen.tap(58,216);
  else await page.mouse.click(534,419);
}

// Playwright's "visible" alone accepts elements clipped by an overflow panel.
// Sample the center and edges of every control and value in one layout pass.
function readReview(bar) {
  const box=bar.getBoundingClientRect(),blocked=new Set();
  const read=selector=>{
    const element=bar.querySelector(selector);
    if(!element)throw Error('Missing '+selector);
    const r=element.getBoundingClientRect();
    if(!element.checkVisibility({opacityProperty:true,visibilityProperty:true}) ||
       !r.width || !r.height || r.left<box.left || r.right>box.right ||
       r.top<box.top || r.bottom>box.bottom || element.scrollWidth>element.clientWidth+1)
      blocked.add(selector+' clipped');
    for(const x of [r.left+3,r.x+r.width/2,r.right-3])
      for(const y of [r.top+3,r.y+r.height/2,r.bottom-3])
        if(!element.contains(document.elementFromPoint(x,y)))blocked.add(selector+' covered');
    return element;
  };
  const confirm=read('[data-site-confirm]'),list=read('[data-site-list]');
  const terrain=read('.site-terrain').innerText,fee=read('.site-fee').innerText,saved=read('.site-saved').innerText;
  const rect=confirm.getBoundingClientRect();
  if(bar.scrollHeight>bar.clientHeight || bar.scrollWidth>bar.clientWidth)blocked.add('panel overflow');
  return {
    blocked:[...blocked],scroll:[window.scrollY,bar.scrollTop,bar.scrollLeft],
    viewport:{width:innerWidth,height:innerHeight},
    site:list.value,parcel:list.selectedOptions[0].textContent,terrain,fee,saved,
    enabled:!confirm.disabled,label:confirm.innerText,
    x:rect.x+rect.width/2,y:rect.y+rect.height/2
  };
}

for(const [map,locale,site,parcel] of [['la','en','10,7','Pico-Union'],['sf','zh-CN','5,5','西增区']]) {
  for(const mobile of [true,false]) {
    const viewport=mobile?{width:320,height:568}:{width:1280,height:800};
    test(locale+' '+map+' UCLA '+viewport.width+'×'+viewport.height,async t=>{
      const page=await browser.newPage({locale,viewport,isMobile:mobile,hasTouch:mobile});
      t.after(()=>page.close());
      await openPlacement(page,map,locale,mobile);
      const bar=page.locator('.work-sitebar'),zh=locale==='zh-CN';
      const review=await bar.evaluate(readReview);
      assert.deepEqual(review.viewport,viewport);
      assert.deepEqual(review.blocked,[]);
      assert.deepEqual(review.scroll,[0,0,0]);
      assert.equal(review.site,site);
      assert.ok(review.parcel.includes(parcel) && review.parcel.includes(site),review.parcel);
      assert.match(review.terrain,zh?/城区/:/Urban/);
      assert.match(review.fee,zh?/筹建费\s*5\s*金币/:/Charter fee\s*5\s*gold/);
      assert.match(review.saved,zh?/更换后保留的生产力.*4\s*\/\s*10/s:/Work saved if you switch.*4\s*\/\s*10/s);
      assert.equal(review.label,zh?'确认选址':'Confirm site');
      assert.ok(review.enabled);

      const details=bar.locator('[data-site-details]');
      const quote=bar.locator('.work-quote');
      assert.equal(await details.isVisible(),mobile);
      if(mobile) {
        assert.equal(await details.innerText(),zh?'详情':'Details');
        assert.equal(await details.getAttribute('aria-expanded'),'false');
        assert.doesNotMatch(await quote.innerText(),/Estimated completion|预计完成/);
        await details.tap();
        assert.equal(await details.getAttribute('aria-expanded'),'true');
      }
      assert.match(await quote.innerText(),zh?/预计完成\s*4 回合\s*剩余所需生产力\s*18/:/Estimated completion\s*4 turns\s*Production remaining\s*18/);
      if(mobile) {
        await details.tap();
        assert.deepEqual(await bar.evaluate(readReview),review);
      }

      // Check the treasury before paying the charter fee. Closing it must
      // leave the same site and the same confirmation button under the pointer.
      const treasury=page.locator('.masthead [data-open="supplies"]');
      if(mobile)await treasury.tap();
      else await treasury.click();
      await page.locator('.cargo-row').first().waitFor();
      await page.keyboard.press('Escape');
      await page.locator('#modal').waitFor({state:'hidden'});
      assert.ok(await bar.isVisible());
      assert.deepEqual(await bar.evaluate(readReview),review);

      // Raw coordinates prevent Playwright from scrolling the button into view.
      if(mobile)await page.touchscreen.tap(review.x,review.y);
      else await page.mouse.click(review.x,review.y);
      await bar.waitFor({state:'hidden'});
      const result=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),SOLO_KEY);
      const city=result.cities[0];
      assert.equal(result.players[0].capital,15);
      assert.equal(city.queue.item,'ucla');
      assert.equal(city.queue.site,site);
      assert.equal(city.parkedProduction.granary,4);
    });
  }
}
