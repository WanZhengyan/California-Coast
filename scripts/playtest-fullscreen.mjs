// Optional Chromium check. Install Playwright and Chromium as for playtest:sitebar.
import assert from 'node:assert/strict';
import {createRequire} from 'node:module';
import {after,before,test} from 'node:test';
import {fileURLToPath} from 'node:url';
import {SOLO_KEY} from '../docs/solo-saves.js';
import {galleryGame} from '../lib/room-gallery.js';
import {createClassicGame} from '../tests/classic-game.js';

const {chromium}=createRequire(import.meta.url)('playwright');
let browser;
before(async()=>{browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});});
after(async()=>{await browser?.close();});

async function openBoard(page,watching,native) {
  const game=createClassicGame(['Pacific','Sierra']);
  const room={code:'TESTQA',role:'spectator',phase:'playing',revision:1,watchSpeed:32,watchSpeeds:[1,2,4,8,16,32],
    players:game.players,game:galleryGame(game,[0])};
  await page.addInitScript(({key,game,native})=>{
    if(!native)for(const name of ['fullscreenEnabled','webkitFullscreenEnabled'])
      Object.defineProperty(document,name,{value:false});
    localStorage.setItem('civitas.language',native?'en':'zh-CN');
    localStorage.setItem(key,JSON.stringify(game));
    localStorage.setItem('civilization-ca.watch-seats.v1',JSON.stringify({TESTQA:'local-fixture'}));
  },{key:SOLO_KEY,game,native});

  // Exercise both real entry points with local assets and an offline spectator snapshot.
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/api/room')return route.fulfill({json:{room}});
    if(url.hostname!=='coast.test')return route.abort();
    return route.fulfill({path:fileURLToPath(new URL('../docs'+url.pathname,import.meta.url))});
  });
  await page.goto('https://coast.test/game.html'+(watching?'?room=TESTQA&watch=1':'#campaign'));
  await page.locator(watching?'.watch-map canvas':'#atlas canvas').waitFor();
}

async function measure(page,watching,mode) {
  const id=watching?'#watch-fullscreen':'#game-fullscreen';
  const button=page.locator(id+'[data-display-mode="'+mode+'"]');
  await button.waitFor();
  // Wait for ResizeObserver and the atlas render scheduled on the following frame.
  const sample=await button.evaluate(async(element,watching)=>{
    await new Promise(resolve=>requestAnimationFrame(()=>requestAnimationFrame(resolve)));
    const rect=element.getBoundingClientRect(),x=rect.x+rect.width/2,y=rect.y+rect.height/2;
    const canvas=document.querySelector(watching?'.watch-map canvas':'#atlas canvas');
    const bounds=canvas.getBoundingClientRect();
    // The solo canvas already spans the viewport behind the panels. Count exposed
    // points to catch a toggle that changes only the icon after the phone rotates.
    let exposed=0;
    for(let i=8;i<innerWidth;i+=16)for(let j=8;j<innerHeight;j+=16)
      if(document.elementFromPoint(i,j)===canvas)exposed++;
    const controls=watching?[...document.querySelectorAll('.watch-tools button,.watch-speed-select')]:[];
    const blocked=[];
    for(const control of [element,...controls]) {
      const r=control.getBoundingClientRect();
      const hit=(x,y)=>control.contains(document.elementFromPoint(x,y));
      if(r.left<0 || r.top<0 || r.right>innerWidth || r.bottom>innerHeight ||
         ![r.left+4,r.x+r.width/2,r.right-4].every(i=>[r.top+4,r.y+r.height/2,r.bottom-4].every(j=>hit(i,j))))
        blocked.push(control.id || control.getAttribute('aria-label'));
    }
    return {x,y,exposed,blocked,controls:controls.length,
      width:innerWidth,height:innerHeight,canvasWidth:bounds.width,canvasHeight:bounds.height,
      native:document.fullscreenElement===document.documentElement,pressed:element.getAttribute('aria-pressed')};
  },watching);
  const {width,height}=page.viewportSize();
  assert.deepEqual([sample.width,sample.height],[width,height]);
  assert.equal(sample.pressed,String(mode!=='normal'));
  assert.equal(sample.native,mode==='fullscreen');
  if(watching)assert.ok(sample.controls>=4,'Missing Follow, zoom or speed controls');
  assert.deepEqual(sample.blocked,[],'A touch control is clipped or covered');
  assert.ok(sample.exposed>0 && Math.round(sample.canvasWidth)===width && sample.canvasHeight>0);
  if(mode!=='normal')assert.equal(Math.round(sample.canvasHeight),height);
  return sample;
}

function checkExpansion(normal,active) {
  assert.ok(active.exposed>normal.exposed,
    'No additional map area at '+normal.width+'×'+normal.height+' ('+normal.exposed+' → '+active.exposed+')');
}

for(const watching of [false,true])for(const native of [true,false]) {
  const mode=native?'fullscreen':'expanded';
  test((watching?'spectator':'player')+' '+mode+' across phone rotation',async t=>{
    const phones=[{width:390,height:844},{width:320,height:568}];
    const page=await browser.newPage({viewport:phones[0],isMobile:true,hasTouch:true});
    t.after(()=>page.close());
    await openBoard(page,watching,native);
    const tap=({x,y})=>page.touchscreen.tap(x,y);
    for(const {width,height} of phones) {
      await page.setViewportSize({width,height});
      const portrait=await measure(page,watching,'normal');
      await page.setViewportSize({width:height,height:width});
      const normal=await measure(page,watching,'normal');
      await tap(normal);
      checkExpansion(normal,await measure(page,watching,mode));
      await page.setViewportSize({width,height});
      const rotated=await measure(page,watching,mode);
      checkExpansion(portrait,rotated);
      await tap(rotated);
      await measure(page,watching,'normal');
    }
  });
}
