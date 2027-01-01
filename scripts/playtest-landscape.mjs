// Optional touch regression. Install Playwright and Chromium as for playtest:sitebar.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {after,before,test} from 'node:test';
import {CAMPAIGN_MAPS,UNIT_TYPES,applyAction,campaignView,createGame,getProductionOptions,getMap,getPopulationReport,getSettlementAssessment,getUnitOptions} from '../docs/rules.js';
import {previewMove,sameMove} from '../docs/move-review.js';
import {FUTURE_TECH_IDS} from '../docs/victory-rules.js';
import {SOLO_KEY} from '../docs/solo-saves.js';
import {roomFixture} from '../tests/room-fixture.js';

const {chromium}=createRequire(import.meta.url)('playwright');
let browser;
before(async()=>{browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});});
after(async()=>{await browser?.close();});

const opening=(map,solo,seed=12)=>createGame([{name:'Pacific'},{name:'Sierra',bot:solo}],map,
  {seed,mapSize:'large',victoryMode:'standard'});

async function enter(t,map,locale,seat,initial,viewport={width:568,height:320},prepare) {
  const page=await browser.newPage({viewport,hasTouch:true,isMobile:true});
  t.after(()=>page.close());
  page.setDefaultTimeout(5000);
  // Loading the full local asset set can take longer than an individual tap.
  page.setDefaultNavigationTimeout(30000);
  await page.addInitScript(({key,value,locale})=>{
    localStorage.setItem(key,JSON.stringify(value));
    localStorage.setItem('civitas.language',locale);
  },{key:seat?'angel-basin.room-seats.v1':SOLO_KEY,
    value:seat?{[seat.code]:seat.token}:(initial ?? opening(map,true)),locale});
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
  if(prepare)await prepare(page);
  await page.goto('https://coast.test/game.html'+(seat?'?room='+seat.code:'#campaign'));
  await page.locator('#atlas canvas').first().waitFor();
  assert.equal(await page.locator('html').getAttribute('lang'),locale);
  return page;
}

// A visible control may still send part of its taps to a different panel.
async function checkTarget(page,selector,element=page.locator(selector).first()) {
  const hits=await element.evaluate(button=>{
    const r=button.getBoundingClientRect();
    let n=0;
    for(const x of [r.left+4,r.x+r.width/2,r.right-4])
      for(const y of [r.top+4,r.y+r.height/2,r.bottom-4])
        if(button.contains(document.elementFromPoint(x,y)))n++;
    return n;
  });
  assert.equal(hits,9,selector+' at '+page.viewportSize().width+'px');
}

// Seed 12 starts with five totals. Previously only a 10px strip was left
// beside the map tools at 480px, and cutouts could push Menu off screen.
async function checkFullscreenHeader(page,inset=0,canOrder=true) {
  const {width,height}=page.viewportSize();
  const result=await page.evaluate(({inset,canOrder})=>{
    const canvas=document.querySelector('#atlas canvas');
    const {x,y,width,height}=canvas.getBoundingClientRect();
    const totals=['gold','economy-value','science-balance','culture-balance','influence']
      .map(id=>document.getElementById(id).closest('.resource'));
    const controls=['#inspect-map','.map-tilt','#layers','#zoom-out','#zoom-in','#recenter',
      '.delegate-seal','.multiplayer','#game-fullscreen','.masthead .menu'];
    if(canOrder)controls.push('#survey-sites');
    const blocked=[];
    for(const button of [...totals,...controls.map(s=>document.querySelector(s))]){
      const r=button.getBoundingClientRect();
      const hit=x=>[r.top+4,r.y+r.height/2,r.bottom-4].every(y=>button.contains(document.elementFromPoint(x,y)));
      if(r.left<inset || r.right>innerWidth-inset || ![r.left+4,r.x+r.width/2,r.right-4].every(hit))
        blocked.push(button.id || button.className);
    }
    return {x,y,width,height,blocked,center:canvas===document.elementFromPoint(innerWidth/2,innerHeight/2),
      values:totals.filter(b=>/\d/.test(b.querySelector('strong').innerText)).length};
  },{inset,canOrder});
  assert.deepEqual(result,{x:0,y:0,width,height,blocked:[],center:true,values:5});
}

for(const locale of ['en','zh-CN'])test('SF '+locale+' fullscreen totals and map tools share the safe area',async t=>{
  const page=await enter(t,'sf',locale);
  const cdp=await page.context().newCDPSession(page);
  await page.locator('#game-fullscreen').tap();
  for(const [width,inset] of [[480,0],[568,0],[640,0],[844,0],[844,47],[568,44],[480,59]]){
    await page.setViewportSize({width,height:320});
    await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{left:inset,right:inset,bottom:inset?21:0}});
    await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    await checkFullscreenHeader(page,inset);
  }
  await page.locator('.masthead [data-open="supplies"]').tap();
  await page.locator('.cargo-row').first().waitFor();
  await page.keyboard.press('Escape');
  await page.locator('.dock-button[aria-controls="map-panel-plan"]').tap();
  await checkTarget(page,'.drawer-plan>.drawer-close');
  await page.locator('.drawer-plan>.drawer-close').tap();
  await page.locator('#game-fullscreen').tap();
});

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

// A tap near the lower edge used to toggle the visitor explanation.
async function checkDock(page) {
  const dock=page.locator('.map-dock');
  const counts=page.locator('#visitor-counts');
  const box=await dock.boundingBox();
  assert.ok(box.y+box.height<=(await counts.boundingBox()).y,'visitor bar overlaps dock');
  const buttons=await dock.locator('.dock-button:visible').all();
  assert.equal(buttons.length,4);
  for(const button of buttons){
    await checkTarget(page,await button.textContent(),button);
    const {x,y,width,height}=await button.boundingBox();
    await page.touchscreen.tap(x+width/2,y+height-4);
    assert.equal(await counts.locator('details').evaluate(d=>d.open),false);
    if(await button.getAttribute('id')==='battle-reports-button'){
      await page.locator('#battle-history[open] .modal-close').tap();
    }else{
      const panel=page.locator('#'+(await button.getAttribute('aria-controls')));
      await panel.waitFor();
      await button.tap();
      await panel.waitFor({state:'hidden'});
    }
  }
  await counts.locator('summary').tap();
  await counts.locator('#visitor-method').waitFor();
  await counts.locator('summary').tap();
}

async function checkInspect(page) {
  const toggle=page.locator('#inspect-map');
  await toggle.tap();
  assert.equal(await toggle.getAttribute('aria-pressed'),'true');
  for(const selector of ['#survey-sites','#skip-turn','#end-turn']){
    await checkTarget(page,selector);
    const size=await page.locator(selector).evaluate(button=>({
      height:button.getBoundingClientRect().height,overflow:button.scrollWidth>button.clientWidth
    }));
    assert.ok(size.height>=44 && !size.overflow,selector+' too small or clipped');
  }
  await page.locator('#survey-sites').tap();
  await page.locator('#survey-modal[open]').waitFor();
  await page.locator('#close-survey').tap();
  await toggle.tap();
  await page.locator('#turn-number').waitFor();
  await page.locator('.survey-key-item').first().waitFor();
}

// LA seed 12, no pan or zoom. The turn panel used to intercept this district.
async function narrowLandscape(page) {
  const cdp=await page.context().newCDPSession(page);
  await page.setViewportSize({width:480,height:320});
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{left:59,right:59,bottom:21}});
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  return cdp;
}

// A locator tap may silently scroll a clipped account into view. Use the
// current screen coordinates and check the strip again after each dismissal.
async function openBalances(page){
  const strip=page.locator('.masthead .resources');
  const accounts=[['gold','modal'],['economy-value','modal'],['science-balance','research-modal'],
    ['culture-balance','research-modal'],['influence','influence-panel']];
  for(const [id,dialog] of accounts){
    const button=page.locator('.masthead .resource:has(#'+id+')');
    const box=await button.boundingBox();
    assert.ok(box.height>=44 && box.width>=24,id+' touch size');
    await page.touchscreen.tap(box.x+box.width/2,box.y+box.height/2);
    await page.locator('#'+dialog+'[open]').waitFor();
    await page.keyboard.press('Escape');
    await page.locator('#'+dialog).waitFor({state:'hidden'});
    assert.ok(await strip.evaluate(e=>e.scrollLeft===0 && e.scrollWidth===e.clientWidth),id+' overflow');
  }
}

// A met rival has four Future technologies. Keep the actual seed's terrain,
// legal moves and sight so this also exercises a real settlement quote.
for(const {id} of CAMPAIGN_MAPS)for(const locale of ['en','zh-CN']){
  test(id+' '+locale+' closing the science warning preserves the selected move',async t=>{
    const game=opening(id,true);
    game.round=70;
    game.contacts[0][1]={firstMetRound:8};
    game.players[1].technologies=['rocketry',...FUTURE_TECH_IDS.slice(0,4)];
    Object.assign(game.players[0],{capital:1248,science:1137,culture:873,influence:317});
    const page=await enter(t,id,locale,null,game);
    await narrowLandscape(page);
    await page.locator('#game-fullscreen').tap();
    await page.locator('#game-fullscreen[aria-pressed="true"]').waitFor();
    const save=()=>page.evaluate(key=>localStorage.getItem(key),SOLO_KEY);
    const before=await save();
    await checkFullscreenHeader(page,59);
    await checkTarget(page,'#rival-science');
    const alert=page.locator('#rival-science'),modal=page.locator('#modal');
    const preview=page.locator('.survey-move:not([hidden])');
    await page.locator('#survey-sites').tap();
    const row=page.locator('[data-survey-site]:not([data-survey-site="'+game.units[0].tile+'"])').first();
    const tile=await row.getAttribute('data-survey-site');
    await row.tap();
    const quote=await preview.innerText();
    if(id==='sf'){
      await openBalances(page);
      assert.equal(await preview.innerText(),quote);
    }
    for(const dismiss of ['button','Escape']){
      await alert.tap();
      assert.match(await modal.locator('.victory-result').innerText(),/4\/5/);
      if(dismiss==='button')await modal.locator('.modal-close').tap();
      else await page.keyboard.press('Escape');
      await modal.waitFor({state:'hidden'});
      assert.equal(await preview.isVisible(),true,dismiss+' discarded the pending order');
      assert.equal(await preview.innerText(),quote);
      await checkTarget(page,'[data-move-confirm]');
      await checkTarget(page,'[data-move-cancel]');
      assert.equal(await save(),before);
    }
    await page.keyboard.press('Escape');
    await row.waitFor();
    assert.ok(await row.evaluate(b=>b===document.activeElement));
    assert.equal(await save(),before);
    await row.tap();
    await page.locator('[data-move-confirm]').tap();
    await page.waitForFunction(([key,tile])=>JSON.parse(localStorage.getItem(key)).units[0].tile===tile,[SOLO_KEY,tile]);
  });
}

// Review both flag colors without issuing orders. Check the quoted tile
// against the rules, independently of how the list sorts its rows.
async function reviewSites(page,game,locale) {
  const state=campaignView(game,0),unit=state.units[0];
  const sites=getUnitOptions(state,unit.id).moves.map(id=>({id,...getSettlementAssessment(state,unit.id,id)}))
    .filter(site=>site.status!=='invalid');
  const dialog=page.locator('#survey-modal');
  await page.locator('#survey-sites').tap();
  const texts=locale==='en'?['Found this turn','Found next turn']:['本回合可建城','下回合可建城'];
  assert.deepEqual(await dialog.locator('.survey-key-item').allTextContents(),texts);
  const targets=[sites.find(s=>s.status==='now'),sites.findLast(s=>s.status==='next-turn')];
  assert.ok(targets.every(Boolean),'fixture needs a site for each timing');
  for(const site of targets){
    const row=dialog.locator('[data-survey-site="'+site.id+'"]');
    const listed=await row.evaluate(button=>button.closest('.survey-option').innerText);
    await row.tap();
    await page.locator('.survey-move:not([hidden])').waitFor();
    assert.equal(await page.locator('#move-coord').textContent(),site.id.replace(',',' / '));
    assert.equal(await page.locator('#move-cost').textContent(),String(site.moveCost));
    assert.equal(await page.locator('#move-site').textContent(),texts[site.status==='now'?0:1]);
    const growth=page.locator('#move-growth');
    await growth.waitFor();
    if(site.water){
      const offer=await growth.innerText();
      assert.match(offer,/food to grow|新增人口需/);
      assert.ok(listed.includes(offer),'water and growth must match the chosen row');
    }else{
      assert.equal(await growth.innerText(),locale==='en'?'Water access unknown':'水源尚未探明');
    }
    const gap=await page.evaluate(()=>document.querySelector('.survey-move').getBoundingClientRect().top-
      document.querySelector('.map-heading').getBoundingClientRect().bottom);
    assert.ok(gap>=44,'leave room for the destination above its quote');
    await checkTarget(page,'[data-move-confirm]');
    await checkTarget(page,'[data-move-cancel]');
    await page.locator('[data-move-cancel]').tap();
    await dialog.waitFor();
    assert.ok(await row.evaluate(b=>document.activeElement===b));
    await checkTarget(page,site.id,row);
  }
  return targets.at(-1).id;
}

for(const {id} of CAMPAIGN_MAPS)for(const locale of ['en','zh-CN']){
  test(id+' '+locale+' settlement review returns to the chosen row',async t=>{
    const page=await enter(t,id,locale);
    await narrowLandscape(page);
    const save=()=>page.evaluate(key=>localStorage.getItem(key),SOLO_KEY);
    const before=await save();
    const tile=await reviewSites(page,opening(id,true),locale);
    assert.equal(await save(),before);
    await page.locator('[data-survey-site="'+tile+'"]').tap();
    await page.locator('[data-move-confirm]').tap();
    await page.waitForFunction(([key,tile])=>JSON.parse(localStorage.getItem(key)).units[0].tile===tile,[SOLO_KEY,tile]);
  });
}

for(const [map,tile,water,food,width,height] of [
  ['la','18,14','fresh',6,320,568],['sf','21,9','coast',8,480,320],['la','18,13','inland',10,1280,800]
])for(const locale of ['en','zh-CN'])test(water+' '+locale+' first growth agrees with preview',async t=>{
  const page=await enter(t,map,locale);
  await page.setViewportSize({width,height});
  if(width===480)await page.locator('#game-fullscreen').tap();
  await page.locator('#survey-sites').tap();
  await page.locator('[data-survey-site="'+tile+'"]').tap();
  await page.locator('#move-growth').waitFor();
  assert.deepEqual(await page.locator('#atlas canvas').first().boundingBox(),{x:0,y:0,width,height});
  const estimate=await page.locator('#move-growth').innerText();
  assert.ok(estimate.includes(locale==='en'?food+' food to grow':'新增人口需 '+food+' 份存粮'));
  await checkTarget(page,'[data-move-confirm]');
  await checkTarget(page,'[data-move-cancel]');
  await page.locator('[data-move-confirm]').tap();
  await page.waitForFunction(([key,tile])=>JSON.parse(localStorage.getItem(key)).units[0].tile===tile,[SOLO_KEY,tile]);
  await page.locator('#survey-sites').tap();
  await page.locator('[data-survey-site="'+tile+'"]').tap();
  await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).cities.length>0,SOLO_KEY);
  const state=await page.evaluate(key=>JSON.parse(localStorage.getItem(key)),SOLO_KEY);
  const city=state.cities.find(c=>c.tile===tile);
  const report=getPopulationReport(state,city.id);
  assert.equal(report.water,water);
  assert.equal(report.threshold,food);
});

async function inspectWestAdams(page) {
  const cdp=await narrowLandscape(page);
  await page.locator('#inspect-map').tap();
  await page.touchscreen.tap(298,216);
  const drawer=page.locator('.drawer-command');
  await drawer.waitFor();
  assert.match(await drawer.innerText(),/20 \/ 16/);
  assert.match(await drawer.innerText(),/West Adams|西亚当斯/);
  await checkTarget(page,'.drawer-command .drawer-close');
  await drawer.locator('.drawer-close').tap();
  await drawer.waitFor({state:'hidden'});
  // Restore the movement fixture before the unit button centers the camera.
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{}});
  await page.setViewportSize({width:568,height:320});
  // The same click used to open the next unit's drawer and immediately dismiss it.
  await page.locator('#end-turn').tap();
  await drawer.waitFor();
  assert.match(await drawer.innerText(),/19 \/ 14/);
  await page.locator('#turn-number').waitFor();
  await checkTarget(page,'.drawer-command .drawer-close');
  await drawer.locator('.drawer-close').tap();
}

async function previewWestAdams(page) {
  await narrowLandscape(page);
  assert.equal(await page.locator('#inspect-map').getAttribute('aria-pressed'),'false');
  await page.locator('#turn-number').waitFor();
  for(const selector of ['#skip-turn','#end-turn']){
    await checkTarget(page,selector);
    const bounds=await page.locator(selector).boundingBox();
    assert.ok(bounds.height>=44 && bounds.width>=44);
  }
  for(const expanded of [false,true]){
    if(expanded)await page.locator('.minimap-toggle').tap();
    await checkTarget(page,'#survey-sites');
    assert.ok(await page.evaluate(()=>document.elementFromPoint(innerWidth/2,innerHeight/2).closest('#atlas')!==null));
    if(expanded)await page.locator('.minimap-toggle').tap();
  }
  await page.touchscreen.tap(298,216);
  await page.locator('[data-move-confirm]').waitFor();
  assert.equal(await page.locator('#move-coord').textContent(),'20 / 16');
  assert.equal(await page.locator('#move-cost').textContent(),'2');
  assert.ok(await page.locator('#move-growth').isHidden(),'a normal move must not inherit a site estimate');
  await checkTarget(page,'[data-move-confirm]');
  await checkTarget(page,'[data-move-cancel]');
  await page.locator('[data-move-cancel]').tap();
  await page.locator('[data-move-confirm]').waitFor({state:'hidden'});
}

for(const locale of ['en','zh-CN'])test(locale+' move to West Adams without panning or entering Inspect',async t=>{
  const page=await enter(t,'la',locale);
  const save=()=>page.evaluate(key=>localStorage.getItem(key),SOLO_KEY);
  const before=await save();
  await previewWestAdams(page);
  assert.equal(await save(),before);
  await page.touchscreen.tap(298,216);
  await page.locator('[data-move-confirm]').tap();
  await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).units[0].tile==='20,16',SOLO_KEY);
});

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
      await checkInspect(page);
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
      await inspectWestAdams(page);
      await move(page);
      await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).units[0].tile==='19,16',SOLO_KEY);
    }
    const cdp=await page.context().newCDPSession(page);
    await rotateAndCheck(page,cdp,568,320,44);
    await checkDock(page);
    for(const size of [[480,320,59],[568,320,59],[844,390,47],[932,430,59]])
      await rotateAndCheck(page,cdp,...size);
  });
}

async function settlementRoom(t,game=opening('la',false)){
  const fixture=roomFixture(t);
  const host=await fixture.call('POST',{op:'create',name:'Pacific',mapId:'la',mapSize:'large',victoryMode:'standard'},null,201);
  const code=host.room.code;
  const guest=await fixture.call('POST',{op:'join',code,name:'Sierra'});
  const {room}=await fixture.launch(code,host.token);
  fixture.sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?').run(JSON.stringify(game),code);
  return {fixture,code,host,guest,room,game};
}

test('a live settlement quote waits for the local chart before revealing water access',async t=>{
  const {fixture,code,host,guest,room,game}=await settlementRoom(t);
  const page=await enter(t,'la','en',{fixture,code,token:host.token});
  const tile='17,14',unit=game.units[0];
  assert.equal(getSettlementAssessment(game,unit.id,tile).water,'inland');
  assert.equal(getSettlementAssessment(campaignView(game,0),unit.id,tile).water,null);
  await page.locator('#survey-sites').tap();
  await page.locator('[data-survey-site="'+tile+'"]').tap();
  const estimate=page.locator('#move-growth');
  await estimate.waitFor();
  assert.equal(await estimate.innerText(),'Water access unknown');

  // Simulate the host charting the missing neighbors, leaving the route intact.
  const missing=getMap(game).neighbors(tile).filter(id=>!Object.hasOwn(game.exploration[0],id));
  const guestBefore=(await fixture.call('GET',{code},guest.token)).room.game.intel.explored;
  for(const id of missing)game.exploration[0][id]=null;
  fixture.sqlite.prepare('UPDATE game_rooms SET game=?, revision=revision+1 WHERE code=?').run(JSON.stringify(game),code);
  await estimate.filter({hasText:'Inland · 10 food to grow'}).waitFor({timeout:16000});
  await page.locator('[data-move-cancel]').tap();
  const fresh=(await fixture.call('GET',{code},host.token)).room;
  assert.equal(fresh.revision,room.revision+1);
  assert.equal(fresh.game.units[0].tile,'19,14');
  assert.deepEqual((await fixture.call('GET',{code},guest.token)).room.game.intel.explored,guestBefore);
});

test('an ownership change withdraws the settlement preview even if movement is still legal',async t=>{
  const {fixture,code,host,room,game}=await settlementRoom(t);
  const page=await enter(t,'la','en',{fixture,code,token:host.token});
  const tile='20,16',before=campaignView(game,0);
  await page.locator('#survey-sites').tap();
  await page.locator('[data-survey-site="'+tile+'"]').tap();
  await page.locator('.survey-move:not([hidden])').waitFor();

  await page.locator('.masthead [data-open="supplies"]').tap();
  await page.locator('.cargo-row').first().waitFor();
  assert.ok(await page.locator('.survey-move:not([hidden])').count());

  // Inject a new territory snapshot without changing the settler's route.
  game.board[tile].owner=1;
  const after=campaignView(game,0);
  assert.equal(getSettlementAssessment(after,after.units[0].id,tile).status,'invalid');
  assert.ok(sameMove(previewMove(before,before.units[0],tile),previewMove(after,after.units[0],tile)));
  fixture.sqlite.prepare('UPDATE game_rooms SET game=?, revision=revision+1 WHERE code=?').run(JSON.stringify(game),code);
  await page.locator('[data-move-confirm]').waitFor({state:'hidden',timeout:16000});
  await page.keyboard.press('Escape');
  await page.locator('#modal').waitFor({state:'hidden'});
  assert.equal(await page.locator('[data-move-confirm]').isVisible(),false);
  const fresh=(await fixture.call('GET',{code},host.token)).room;
  assert.equal(fresh.revision,room.revision+1);
  assert.equal(fresh.game.units[0].tile,'19,14');
});

for(const [target,fromList] of [['19,16',false],['20,16',false],['20,16',true]])
test('two seats share the move revision to '+target+(fromList?' from View sites':' from the map')+' without revealing the distant settler',async t=>{
  const {fixture,code,host,guest,room,game}=await settlementRoom(t);
  const page=await enter(t,'la','en',{fixture,code,token:host.token});
  const other=await enter(t,'la','zh-CN',{fixture,code,token:guest.token});
  await checkTarget(page,'#survey-sites');
  await checkTarget(other,'.delegate-seal');
  if(target==='20,16'){
    await narrowLandscape(page);
    assert.equal(await reviewSites(page,game,'en'),target);
    if(!fromList){
      await page.locator('#close-survey').tap();
      await previewWestAdams(page);
    }
  }else await inspectWestAdams(page);
  assert.equal((await fixture.call('GET',{code},host.token)).room.revision,room.revision);
  if(target==='20,16'){
    if(fromList) {
      await page.locator('#close-survey').tap();
      for(const seat of [page,other]){
        await seat.locator('#game-fullscreen').tap();
        await seat.locator('#game-fullscreen[aria-pressed="true"]').waitFor();
        await checkFullscreenHeader(seat,seat===page?59:0,seat===page);
      }
      await page.locator('#survey-sites').tap();
      await page.locator('[data-survey-site="'+target+'"]').tap();
      await page.locator('.masthead [data-open="supplies"]').tap();
      await page.locator('.cargo-row').first().waitFor();
      await page.keyboard.press('Escape');
      await page.locator('#modal').waitFor({state:'hidden'});
      assert.equal((await fixture.call('GET',{code},host.token)).room.revision,room.revision);
      assert.ok(await page.locator("[data-move-confirm]").isVisible(),"supplies dismissed the movement preview");
      await checkTarget(page,'[data-move-confirm]');
      await checkTarget(page,'[data-move-cancel]');
    }
    else await page.touchscreen.tap(298,216);
    await page.locator('[data-move-confirm]').tap();
    await page.locator('[data-move-confirm]').waitFor({state:'hidden'});
  }else{
    for(const seat of [page,other]){
      const cdp=await seat.context().newCDPSession(seat);
      await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{left:44,right:44,bottom:21}});
      await checkDock(seat);
    }
    await move(page);
  }
  const read=async token=>(await fixture.call('GET',{code},token)).room;
  const a=await read(host.token),b=await read(guest.token);
  assert.equal(a.revision,room.revision+1);
  assert.equal(b.revision,a.revision);
  assert.ok(a.game.units.some(u=>u.tile===target));
  assert.ok(!b.game.units.some(u=>u.tile===target));
  if(fromList)for(const seat of [page,other])await seat.locator('#game-fullscreen').tap();
  await rotateAndCheck(page,await page.context().newCDPSession(page),568,320,44);
  await rotateAndCheck(other,await other.context().newCDPSession(other),932,430,59);
});

for(const locale of ['en','zh-CN'])test(locale+' portrait controls with long visitor counts',async t=>{
  const page=await enter(t,'la',locale);
  const cdp=await page.context().newCDPSession(page);
  await page.setViewportSize({width:390,height:844});
  await cdp.send('Emulation.setSafeAreaInsetsOverride',{insets:{top:47,bottom:34}});
  await page.locator('[data-visit-count]').evaluateAll(nodes=>{
    for(const node of nodes)node.textContent='123,456,789,012,345';
  });
  await checkDock(page);
  const summary=page.locator('#visitor-counts summary');
  assert.ok(await summary.evaluate(el=>el.scrollWidth>el.clientWidth),'fixture should require scrolling');
  await summary.evaluate(el=>{el.scrollLeft=el.scrollWidth});
  const last=await summary.locator('[data-visit-count="day"]').boundingBox();
  assert.ok(last.x>=0 && last.x+last.width<=390 && last.y+last.height<=844-34);
});

for(const locale of ['en','zh-CN'])test('LA '+locale+' separates gross output from spendable gold on the first screen',async t=>{
  const game=opening('la',true);
  game.players[0].capital=1248;
  const page=await enter(t,'la',locale,null,game);
  await narrowLandscape(page);
  await page.locator('#game-fullscreen').tap();
  await page.locator('#game-fullscreen[aria-pressed="true"]').waitFor();
  await page.locator('#inspect-map').tap();
  await page.locator('#survey-sites').tap();
  await page.locator('[data-survey-site="'+game.units[0].tile+'"]').tap();
  await page.locator('#gold-rate').filter({hasText:'+7'}).waitFor();
  assert.equal(await page.locator('#economy-output').innerText(),'20.3');
  await page.locator('#economy-total').tap();
  const overview=page.locator('#modal[open] .economy-overview');
  await overview.waitFor();
  const points=locale==='en'?' pts':' 点';
  assert.deepEqual(await overview.locator('dd').allInnerTexts(),['14'+points,'20.3'+points,'1,248','+7']);
  assert.equal(await overview.locator('strong').innerText(),'1,255');
  assert.ok(await overview.evaluate(el=>[...el.querySelectorAll('dt,dd,strong')].every(node=>{
    const r=node.getBoundingClientRect();
    return [r.top+2,r.bottom-2].every(y=>node.contains(document.elementFromPoint(r.x+r.width/2,y)));
  })));

  // A scout costs gold and adds upkeep, but gross output stays the same.
  await page.keyboard.press('Escape');
  await page.locator('.dock-button[aria-controls="map-panel-plan"]').tap();
  await page.locator('[data-watch]').first().tap();
  await page.locator('[data-buy="scout"]').tap();
  await page.locator('[data-work-confirm]').tap();
  await page.locator('#gold').filter({hasText:'1220'}).waitFor();
  await page.locator('#economy-total').tap();
  await overview.waitFor();
  assert.deepEqual(await overview.locator('dd').allInnerTexts(),['21'+points,'20.3'+points,'1,220','+6']);
  assert.equal(await overview.locator('strong').innerText(),'1,226');
});

for(const locale of ['en','zh-CN'])test('LA '+locale+' opens maintenance from arrears without changing the campaign',async t=>{
  const start=opening('la',true);
  let game=applyAction(start,0,{type:'found',unit:start.units.find(u=>u.seat===0).id});
  const city=game.cities.find(c=>c.seat===0);
  game.players[0].capital=2000;
  const quote=getProductionOptions(game,city.id).find(o=>o.item==='scout');
  game=applyAction(game,0,{type:'buyProduction',item:'scout',city:city.id,gold:quote.gold,expected:city.productionRevision||0});
  const capital=game.cities.find(c=>c.id===city.id);
  capital.population=8;
  capital.buildings.push('academy','shop','printingHouse','barracks');
  Object.assign(game.players[0],{capital:0,maintenanceArrears:42.125});
  const page=await enter(t,'la',locale,null,game);
  await narrowLandscape(page);
  await page.locator('#game-fullscreen').tap();
  await page.locator('#game-fullscreen[aria-pressed="true"]').waitFor();
  const save=()=>page.evaluate(key=>localStorage.getItem(key),SOLO_KEY);
  const before=await save();
  await page.locator('#economy-total').tap();
  const shortcut='[data-act="view-upkeep"]';
  await page.locator(shortcut).waitFor();
  await checkTarget(page,shortcut);
  assert.match(await page.locator('.economy-overview').innerText(),/26\.125/);
  await page.locator(shortcut).tap();
  const ledger=page.locator('#modal .payroll');
  await ledger.waitFor();
  assert.ok(await ledger.locator('h4').evaluate(h=>document.activeElement===h));
  const notice=ledger.locator('p:has(strong)').first();
  assert.match(await notice.innerText(),/New paid recruits|暂停招募/);
  assert.ok(await notice.evaluate(p=>{
    const body=p.closest('.modal-body').getBoundingClientRect(),r=p.getBoundingClientRect();
    return r.top>=body.top && r.bottom<=body.bottom;
  }));
  await ledger.locator('summary').tap();
  assert.match(await ledger.locator('li').first().innerText(),/Scout|侦察兵/);
  await page.locator('[data-act="economy"]').tap();
  assert.equal(await page.locator('#modal .modal-body').evaluate(e=>e.scrollTop),0);
  await checkTarget(page,shortcut);
  await page.locator(shortcut).tap();
  await ledger.locator('[data-act="review-retirement"]').tap();
  const forecast=page.locator('.retirement-forecast');
  await forecast.waitFor();
  assert.deepEqual(await forecast.locator('dd').allInnerTexts(),locale==='en'?
    ['26.125 gold owed','25.125 gold owed']:['26.125 金币未还','25.125 金币未还']);
  assert.match(await forecast.innerText(),/No refund|不退还金币/);
  await checkTarget(page,'[data-act="confirm-retirement"]');
  await checkTarget(page,'#modal [data-act="supplies"]');
  await page.keyboard.press('Escape');
  assert.equal(await save(),before);
});

test('returning from a retirement estimate keeps the reviewed unit selected',async t=>{
  const start=opening('la',true);
  let game=applyAction(start,0,{type:'found',unit:start.units.find(u=>u.seat===0).id});
  game.players[0].capital=1000;
  for(const item of ['scout','builder']){
    const city=game.cities.find(c=>c.seat===0);
    const {gold}=getProductionOptions(game,city.id).find(o=>o.item===item);
    game=applyAction(game,0,{type:'buyProduction',item,city:city.id,gold,expected:city.productionRevision||0});
  }
  const page=await enter(t,'la','en',null,game);
  await page.setViewportSize({width:320,height:568});
  await page.locator('.masthead [data-open="supplies"]').tap();
  const roster=page.locator('.payroll select');
  await roster.selectOption({index:1});
  const chosen=await roster.inputValue();
  await page.locator('[data-act="review-retirement"]').tap();
  await page.locator('#modal [data-act="supplies"]').tap();
  assert.equal(await roster.inputValue(),chosen);
  assert.ok(await roster.evaluate(el=>el===document.activeElement));
  await checkTarget(page,'.payroll select');
});

// At low pitch the upper rim of the stone sign projects over the farm at
// 13,7. The translated labels leave different space for the sign.
for(const locale of ['en','zh-CN'])for(const online of [false,true])for(const zooming of [false,true]){
  const timing=zooming?' during zoom':' at rest';
  test('LA '+locale+(online?' room':' solo')+' tapping the rotated stone sign'+timing+' inspects its quarry',async t=>{
    const start=opening('la',!online,254);
    const game=applyAction(start,0,{type:'found',unit:start.units[0].id});
    const lobby=online && await settlementRoom(t,game);
    const seat=online && {fixture:lobby.fixture,code:lobby.code,token:lobby.host.token};
    const page=await enter(t,'la',locale,seat,game,{width:844,height:390});
    const painted=()=>page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
    await page.locator('#inspect-map').tap();
    await painted();
    for(let i=0;i<3;i++){
      await page.mouse.move(422,190);
      await page.mouse.down({button:'right'});
      await page.mouse.move(580,100);
      await page.mouse.up({button:'right'});
      await painted();
    }
    const english=locale==='en';
    if(zooming){
      // Pause after the first zoom frame so the tap cannot race the next paint.
      const startTime=Date.now();
      await page.clock.install({time:new Date(startTime)});
      await page.clock.pauseAt(new Date(startTime+2000));
      await page.clock.runFor(128);
      const button=await page.locator('#zoom-out').boundingBox();
      await page.touchscreen.tap(button.x+button.width/2,button.y+button.height/2);
      await page.clock.runFor(16);
    }
    await page.touchscreen.tap(...(english?[489,209]:[zooming?505:507,226]));
    if(zooming)await page.clock.runFor(350);
    const report=await page.locator('.drawer-command:visible').innerText();
    assert.match(report,/14 \/ 06/);
    assert.match(report,english?/Stone/:/石料/);
    assert.match(report,english?/Quarry/:/采石场/);
    if(online){
      const {fixture,code,guest,room}=lobby;
      const other=(await fixture.call('GET',{code},guest.token)).room;
      assert.equal(other.revision,room.revision);
      assert.equal(other.game.board['14,6'].resource,undefined);
      assert.ok(!other.game.intel.explored.includes('14,6'));
    }
  });
}

// The dispatch used to cover both sides of the attack and hide the zoom bar.
for(const locale of ['en','zh-CN'])for(const online of [false,true]){
  test('LA '+locale+(online?' room':' solo')+' zoom and browse a battle on a short landscape map',async t=>{
    const start=opening('la',!online,254);
    let game=applyAction(start,0,{type:'found',unit:start.units[0].id});
    const {moves,maxHp}=UNIT_TYPES.melee;
    const militia=(id,seat,tile)=>({id,seat,tile,type:'melee',moves,maxMoves:moves,hp:maxHp,maxHp});
    game.units.push(militia('guard',0,'13,7'),militia('north',1,'14,6'),militia('south',1,'13,8'));
    game.turn=1;
    for(const unit of ['north','south'])game=applyAction(game,1,{type:'attack',unit,tile:'13,7'});
    game.turn=0;
    const reports=campaignView(game,0).intel.battles;
    const lobby=online && await settlementRoom(t,game);
    const seat=online && {fixture:lobby.fixture,code:lobby.code,token:lobby.host.token};
    const width=online?480:568,height=320;
    const page=await enter(t,'la',locale,seat,game,{width,height});
    await page.locator('#battle-reports-button').tap();
    await page.locator('[data-report="'+reports[0].id+'"]').tap();
    const card=page.locator('.battle-dispatch.reviewing');
    await card.waitFor();
    assert.match(await card.innerText(),locale==='en'?/Under attack/i:/我方遇袭/);
    const text=await card.locator('.battle-detail').innerText();
    assert.ok(text.includes(String(reports[0].damage)) && text.includes(String(reports[0].retaliation)));
    assert.deepEqual(await page.locator('#atlas canvas').first().boundingBox(),{x:0,y:0,width,height});
    for(const selector of ['#zoom-out','#zoom-in','.battle-later','.battle-dismiss'])await checkTarget(page,selector);
    assert.ok(await card.evaluate(node=>{
      const r=node.getBoundingClientRect(),copy=node.querySelector('.battle-dispatch-copy');
      return copy.getBoundingClientRect().bottom<=node.querySelector('.battle-dispatch-actions').getBoundingClientRect().top &&
        r.bottom<document.querySelector('.map-dock').getBoundingClientRect().top &&
        document.elementFromPoint(r.left/2,r.top+r.height*.6).closest('#atlas');
    }));
    await page.locator('#zoom-out').tap();
    await page.waitForFunction(()=>document.querySelector('#map-zoom').textContent==='132%');
    await card.locator('.battle-dispatch-copy').evaluate(el=>{el.scrollTop=el.scrollHeight;});
    await card.locator('.battle-later').tap();
    assert.match(await card.innerText(),/2 \/ 2/);
    assert.equal(await card.locator('.battle-dispatch-copy').evaluate(el=>el.scrollTop),0);
    await card.locator('.battle-earlier').tap();
    await page.locator('#zoom-in').tap();
    await page.waitForFunction(()=>document.querySelector('#map-zoom').textContent==='165%');
    await card.locator('.battle-dismiss').tap();
    await page.locator('#inspect-map').tap();
    assert.equal(await page.locator('#inspect-map').getAttribute('aria-pressed'),'true');
    if(online){
      const {fixture,code,guest,room}=lobby;
      const other=(await fixture.call('GET',{code},guest.token)).room;
      assert.equal(other.revision,room.revision);
      assert.deepEqual(other.game.intel.explored,campaignView(game,1).intel.explored);
    }
  });
}

for(const locale of ['en','zh-CN'])for(const online of [false,true]){
  test('LA '+locale+(online?' room':' solo')+' incoming alert leaves zoom and the pending move accessible',async t=>{
    let game=opening('la',!online,12);
    const {moves,maxHp}=UNIT_TYPES.melee;
    const militia=(id,seat,tile)=>({id,seat,tile,type:'melee',moves,maxMoves:moves,hp:maxHp,maxHp});
    game.units.push(militia('guard',0,'21,14'),militia('enemy',1,'21,13'));
    game.turn=1;
    game=applyAction(game,1,{type:'attack',unit:'enemy',tile:'21,14'});
    game.turn=0;
    const lobby=online && await settlementRoom(t,game);
    const seat=online && {fixture:lobby.fixture,code:lobby.code,token:lobby.host.token};
    const page=await enter(t,'la',locale,seat,game);
    const card=page.locator('.battle-dispatch:not(.reviewing)');
    await card.waitFor();
    await narrowLandscape(page);
    if(online)await page.locator('#game-fullscreen').tap();
    const alert=card.locator('.battle-quick');
    assert.match(await alert.innerText(),locale==='en'?/Under attack/i:/我方遇袭/);
    assert.match(await alert.innerText(),/−40/);
    assert.ok(await alert.locator('.battle-meta').evaluate(el=>el.scrollWidth<=el.clientWidth));
    assert.deepEqual(await page.locator('#atlas canvas').first().boundingBox(),{x:0,y:0,width:480,height:320});
    for(const selector of ['#zoom-out','#zoom-in','#survey-sites','.battle-dismiss','.battle-dispatch .battle-link'])await checkTarget(page,selector);
    await page.locator('#survey-sites').tap();
    await page.locator('[data-survey-site="20,16"]').tap();
    const confirm=page.locator('[data-move-confirm]');
    await confirm.waitFor();
    const quote=await page.locator('.survey-move').innerText();
    for(const [button,value] of [['#zoom-out','132%'],['#zoom-in','165%']]){
      await page.locator(button).tap();
      await page.waitForFunction(v=>document.querySelector('#map-zoom').textContent===v,value);
      assert.equal(await page.locator('.survey-move').innerText(),quote);
    }
    await card.locator('.battle-dismiss').tap();
    assert.ok(await card.isHidden());
    assert.equal(await page.locator('.survey-move').innerText(),quote);
    assert.equal(await page.locator('#move-coord').textContent(),'20 / 16');
    assert.equal(await page.locator('#move-cost').textContent(),'2');
    await checkTarget(page,'[data-move-confirm]');
    if(online){
      const other=(await lobby.fixture.call('GET',{code:lobby.code},lobby.guest.token)).room;
      assert.equal(other.revision,lobby.room.revision);
      assert.deepEqual(other.game.intel.explored,campaignView(game,1).intel.explored);
    }
    const response=online && page.waitForResponse(r=>r.url().includes('/api/room') && r.request().method()==='POST');
    await confirm.tap();
    if(online){
      const {room}=await (await response).json();
      assert.equal(room.revision,lobby.room.revision+1);
      assert.equal(room.game.units[0].tile,'20,16');
    }else{
      await page.waitForFunction(key=>JSON.parse(localStorage.getItem(key)).units[0].tile==='20,16',SOLO_KEY);
      // At this height the turn controls stack. Their second row used to
      // intercept Return to map even though the button was visible.
      await page.setViewportSize({width:932,height:430});
      await page.locator('#battle-reports-button').tap();
      await page.locator('[data-report]').first().tap();
      await page.locator('.battle-dispatch.reviewing').waitFor();
      await checkTarget(page,'.battle-dismiss');
      await page.locator('.battle-dismiss').tap();
      await page.locator('.battle-dispatch').waitFor({state:'hidden'});
    }
  });
}

// A short automatic notice can change before the page finishes loading.
// Record the rendered text as each attack arrives, without slowing playback.
async function observeAlerts(page){
  await page.addInitScript(()=>{
    window.strikes=[];
    const observer=new MutationObserver(()=>{
      const compact=document.querySelector('.battle-quick');
      if(!compact?.getClientRects().length)return;
      const detail=document.querySelector('.battle-detail').textContent;
      if(!detail || window.strikes.at(-1)?.detail===detail)return;
      const summary=compact.querySelector('.battle-meta');
      window.strikes.push({detail,text:compact.innerText,fits:summary.scrollWidth<=summary.clientWidth});
      if(window.strikes.length===2)observer.disconnect();
    });
    observer.observe(document,{subtree:true,childList:true});
  });
}

for(const locale of ['en','zh-CN'])for(const online of [false,true]){
  test('LA '+locale+(online?' room':' solo')+' same damage at different sites stays distinct before replay',async t=>{
    let game=opening('la',!online,12);
    const unit=(id,seat,tile,type='melee')=>{
      const {moves,maxHp}=UNIT_TYPES[type];
      return {id,seat,tile,type,moves,maxMoves:moves,hp:maxHp,maxHp};
    };
    for(const x of [21,17]){
      const tile=x+',14';
      game.units.push(unit('guard'+x,0,tile));
      if(online){
        // The enemy can see our defenders, but both guns are in fog.
        const direction=x===21?1:-1;
        game.units.push(unit('spotter'+x,1,(x+direction)+',14'),
          unit('enemy'+x,1,(x+3*direction)+',14','artillery'));
      }else game.units.push(unit('enemy'+x,1,x+',13'));
      game.turn=1;
      game=applyAction(game,1,{type:'attack',unit:'enemy'+x,tile});
    }
    game.turn=0;
    const lobby=online && await settlementRoom(t,game);
    const seat=online && {fixture:lobby.fixture,code:lobby.code,token:lobby.host.token};
    const viewport={width:online?480:568,height:320};
    const page=await enter(t,'la',locale,seat,game,viewport,async p=>{
      if(online)await narrowLandscape(p);
      await observeAlerts(p);
    });
    await page.waitForFunction(()=>window.strikes.length===2,null,{timeout:16000});
    const strikes=await page.evaluate(()=>window.strikes);
    for(const [index,coord] of ['21, 14','17, 14'].entries()){
      const {text,fits}=strikes[index];
      assert.ok(fits && text.includes(coord) && text.includes(online?'−79':'−40'));
      if(online){
        assert.match(text,locale==='en'?/Unidentified attacker/:/未辨明的攻击者/);
        assert.doesNotMatch(text,/24, 14|14, 14/);
      }else assert.match(text,locale==='en'?/Pico-/:/皮科/);
    }
    await checkTarget(page,'#zoom-out');
    await checkTarget(page,'.battle-dismiss');
    await page.locator('.battle-dispatch .battle-link').first().tap();
    const detail=page.locator('.battle-dispatch.reviewing .battle-detail');
    assert.equal(await detail.textContent(),strikes[1].detail);
    await page.locator('.battle-earlier').tap();
    assert.equal(await detail.textContent(),strikes[0].detail);
    await page.locator('.battle-dismiss').tap();
    if(online){
      const other=(await lobby.fixture.call('GET',{code:lobby.code},lobby.guest.token)).room;
      assert.equal(other.revision,lobby.room.revision);
      assert.deepEqual(other.game.intel.explored,campaignView(game,1).intel.explored);
    }
  });
}
