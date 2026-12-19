// Optional offline Chromium check. Install Playwright and Chromium as for playtest:sitebar.
import assert from 'node:assert/strict';
import {after,before,test} from 'node:test';
import {createRequire} from 'node:module';
import {fileURLToPath} from 'node:url';
import {SOLO_KEY} from '../docs/solo-saves.js';
import {galleryGame} from '../lib/room-gallery.js';
import {createClassicGame} from '../tests/classic-game.js';

const {chromium}=createRequire(import.meta.url)('playwright');
let browser;
before(async()=>{browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});});
after(async()=>{await browser?.close();});

async function openBoard(t,{mobile=false,watching=false}={}){
  const viewport=mobile?{width:320,height:568}:{width:1280,height:800};
  const page=await browser.newPage({viewport,isMobile:mobile,hasTouch:mobile,reducedMotion:'reduce'});
  t.after(()=>page.close());
  const game=createClassicGame(['Pacific','Sierra']);
  const room={code:'TESTQA',role:'spectator',phase:'playing',revision:1,watchSpeed:1,watchSpeeds:[1,2,4,8],
    players:game.players,game:galleryGame(game,[0])};
  await page.addInitScript(({key,game,mobile})=>{
    localStorage.setItem(key,JSON.stringify(game));
    localStorage.setItem('civitas.language',mobile?'zh-CN':'en');
    localStorage.setItem('california-coast.camera-bearing','32');
    localStorage.setItem('civilization-ca.watch-seats.v1',JSON.stringify({TESTQA:'local-fixture'}));
  },{key:SOLO_KEY,game,mobile});
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/api/room')return route.fulfill({json:{room}});
    if(url.hostname!=='coast.test')return route.abort();
    return route.fulfill({path:fileURLToPath(new URL('../docs'+url.pathname,import.meta.url))});
  });
  await page.goto('https://coast.test/game.html'+(watching?'?room=TESTQA&watch=1':'#campaign'));
  const root=page.locator('.atlas-minimap:visible');
  const toggle=root.locator('.minimap-toggle'),map=root.locator('svg.minimap-map');
  await toggle.waitFor();
  return {page,map,toggle};
}

// Measure the drawn footprint in screen pixels, including SVG letterboxing.
async function checkCenter(map,x,y){
  const center=await map.locator('polygon.minimap-viewport').evaluate(async polygon=>{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const {x,y,width,height}=polygon.getBBox();
    const point=new DOMPoint(x+width/2,y+height/2).matrixTransform(polygon.getScreenCTM());
    return [point.x,point.y];
  });
  assert.ok(Math.hypot(center[0]-x,center[1]-y)<2,'Expected camera at '+[x,y]+', got '+center);
}

for(const watching of [false,true])test((watching?'spectator':'player')+' can click and drag the minimap',async t=>{
  const {page,map,toggle}=await openBoard(t,{watching});
  const follow=page.locator('.watch-follow');
  if(watching)assert.equal(await follow.getAttribute('aria-pressed'),'true');
  assert.equal(await toggle.getAttribute('aria-expanded'),'true');
  await map.locator('.minimap-viewport[points]').waitFor();
  const {x,y,width,height}=await map.boundingBox();
  const start=[x+.32*width,y+.4*height],end=[x+.68*width,y+.6*height];
  await page.mouse.click(...start);
  await checkCenter(map,...start);
  if(watching)assert.equal(await follow.getAttribute('aria-pressed'),'false');
  await page.mouse.down();
  await page.mouse.move(...end,{steps:3});
  await checkCenter(map,...end);
  await page.mouse.up();
  await page.mouse.move(...start);
  await checkCenter(map,...end);
  await toggle.click();
  assert.equal(await map.isVisible(),false);
  await toggle.click();
  await checkCenter(map,...end);
});

test('touch navigation and collapse work at the smallest phone size in both orientations',async t=>{
  const {page,map,toggle}=await openBoard(t,{mobile:true});
  for(const [width,height] of [[320,568],[568,320]]){
    await page.setViewportSize({width,height});
    assert.equal(await toggle.getAttribute('aria-expanded'),'false');
    await toggle.tap();
    await map.locator('.minimap-viewport[points]').waitFor();
    const rect=await map.boundingBox();
    assert.ok(rect.x>=0 && rect.y>=0 && rect.x+rect.width<=width && rect.y+rect.height<=height);
    const target=[rect.x+rect.width*.65,rect.y+rect.height*.4];
    await page.touchscreen.tap(...target);
    await checkCenter(map,...target);
    await toggle.tap();
    assert.equal(await map.isVisible(),false);
  }
});
