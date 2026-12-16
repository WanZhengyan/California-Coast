// Optional touch regression. Install Playwright and Chromium as for playtest:sitebar.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {after,before,test} from 'node:test';
import {CAMPAIGN_MAPS,createGame} from '../docs/rules.js';
import {SOLO_KEY} from '../docs/solo-saves.js';
import {roomFixture} from '../tests/room-fixture.js';

const {chromium}=createRequire(import.meta.url)('playwright');
let browser;
before(async()=>{browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});});
after(async()=>{await browser?.close();});

const opening=(map,solo)=>createGame([{name:'Pacific'},{name:'Sierra',bot:solo}],map,
  {seed:12,mapSize:'large',victoryMode:'standard'});

async function enter(t,map,locale,seat) {
  const page=await browser.newPage({viewport:{width:568,height:320},hasTouch:true,isMobile:true});
  t.after(()=>page.close());
  page.setDefaultTimeout(5000);
  await page.addInitScript(({key,value,locale})=>{
    localStorage.setItem(key,JSON.stringify(value));
    localStorage.setItem('civitas.language',locale);
  },{key:seat?'angel-basin.room-seats.v1':SOLO_KEY,
    value:seat?{[seat.code]:seat.token}:opening(map,true),locale});
  await page.route('**/*',async route=>{
    const req=route.request(),url=new URL(req.url());
    if(seat && url.pathname==='/api/room') {
      const response=await seat.fixture.fetch(url.href,{
        method:req.method(),headers:req.headers(),body:req.postData()??undefined
      });
      return route.fulfill({status:response.status,headers:Object.fromEntries(response.headers),body:await response.text()});
    }
    if(url.hostname!=='coast.test'||url.pathname.startsWith('/api/'))return route.abort();
    return route.fulfill({path:fileURLToPath(new URL('../docs'+url.pathname,import.meta.url))});
  });
  await page.goto('https://coast.test/game.html'+(seat?'?room='+seat.code:'#campaign'));
  await page.locator('#atlas canvas').first().waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'),locale);
  return page;
}

// A visible control may still send part of its taps to a different panel.
async function checkTarget(page,selector) {
  const hits=await page.locator(selector).first().evaluate(button=>{
    const r=button.getBoundingClientRect();
    let n=0;
    for(const x of [r.left+4,r.x+r.width/2,r.right-4])
      for(const y of [r.top+4,r.y+r.height/2,r.bottom-4])
        if(button.contains(document.elementFromPoint(x,y)))n++;
    return n;
  });
  assert.equal(hits,9,selector+' at '+page.viewportSize().width+'px');
}

// Chromium sets the CSS insets but still dispatches taps inside a cutout.
// Verify the physical bounds as well as hit testing after rotation.
async function rotateAndCheck(page,cdp,width,height,inset) {
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:inset,bottom:21}});
  await page.setViewportSize({width:height,height:width});
  await page.locator('#atlas canvas').first().waitFor();
  await page.setViewportSize({width,height});
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{left:inset,right:inset,bottom:21}});
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  assert.deepEqual(await page.locator('#atlas canvas').first().boundingBox(),{x:0,y:0,width,height});
  for(const selector of ['.map-heading','#recenter','.delegate-seal']) {
    const rect=await page.locator(selector).first().boundingBox();
    assert.ok(rect.x>=inset && rect.x+rect.width<=width-inset,
      selector+' outside safe area at '+width+'px with '+inset+'px insets');
    if(selector!=='.map-heading')await checkTarget(page,selector);
  }
  const tools=await page.locator('.map-heading').boundingBox();
  const ribbon=await page.locator('.diplomatic-ribbon').boundingBox();
  assert.ok(tools.y+tools.height<=ribbon.y || tools.x+tools.width<=ribbon.x,'overlap at '+width);
  await page.locator('#recenter').tap();
  await page.locator('.delegate-seal').first().tap();
  await page.locator('[data-dossier-close]').tap();
}

async function move(page) {
  // LA seed 12. Two steps south to West Adams, without adjusting the camera.
  const confirm=page.locator('[data-move-confirm]');
  await page.touchscreen.tap(267,252);
  await confirm.waitFor();
  await checkTarget(page,'[data-move-confirm]');
  await checkTarget(page,'[data-move-cancel]');
  await page.locator('[data-move-cancel]').tap();
  await confirm.waitFor({state:'hidden'});
  await page.touchscreen.tap(267,252);
  await confirm.tap();
  await confirm.waitFor({state:'hidden'});
}

for(const {id} of CAMPAIGN_MAPS)for(const locale of ['en','zh-CN']) {
  test(id+' '+locale+' landscape survey and diplomacy',async t=>{
    const page=await enter(t,id,locale);
    for(const [width,height] of [[480,320],[640,320],[844,390],[568,320]]) {
      await page.setViewportSize({width,height});
      await checkTarget(page,'#survey-sites');
      await checkTarget(page,'.delegate-seal');
      assert.deepEqual(await page.locator('#atlas canvas').first().boundingBox(),{x:0,y:0,width,height});
      assert.ok(await page.evaluate(()=>{
        const box=s=>document.querySelector(s).getBoundingClientRect();
        return box('.map-heading').right<=box('.diplomatic-ribbon').left &&
          box('.diplomatic-ribbon').bottom<=box('.map-intel').top &&
          document.elementFromPoint(innerWidth/2,innerHeight/2).closest('#atlas')!==null;
      }),'map center or hint obstructed at '+width);
    }
    await page.locator('.delegate-seal').first().tap();
    await page.locator('[data-dossier-close]').tap();
    await page.locator('#survey-sites').tap();
    assert.ok(await page.locator('#survey-modal[open] [data-survey-site]').count());
    await page.locator('#close-survey').tap();
    if(id==='la'){
      await move(page);
      await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).units[0].tile==='19,16',SOLO_KEY);
    }
    const cdp=await page.context().newCDPSession(page);
    for(const size of [[480,320,59],[568,320,44],[568,320,59],[844,390,47],[932,430,59]])
      await rotateAndCheck(page,cdp,...size);
  });
}

test('two seats share the move revision without revealing the distant settler',async t=>{
  const fixture=roomFixture(t);
  const host=await fixture.call('POST',{op:'create',name:'Pacific',mapId:'la',mapSize:'large',victoryMode:'standard'},null,201);
  const code=host.room.code;
  const guest=await fixture.call('POST',{op:'join',code,name:'Sierra'});
  const {room}=await fixture.launch(code,host.token);
  fixture.sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?').run(JSON.stringify(opening('la',false)),code);
  const page=await enter(t,'la','en',{fixture,code,token:host.token});
  const other=await enter(t,'la','zh-CN',{fixture,code,token:guest.token});
  await checkTarget(page,'#survey-sites');
  await checkTarget(other,'.delegate-seal');
  await move(page);
  const read=async token=>(await fixture.call('GET',{code},token)).room;
  const a=await read(host.token),b=await read(guest.token);
  assert.equal(a.revision,room.revision+1);
  assert.equal(b.revision,a.revision);
  assert.ok(a.game.units.some(u=>u.tile==='19,16'));
  assert.ok(!b.game.units.some(u=>u.tile==='19,16'));
  await rotateAndCheck(page,await page.context().newCDPSession(page),568,320,44);
  await rotateAndCheck(other,await other.context().newCDPSession(other),932,430,59);
});
