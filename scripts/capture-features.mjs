// Optional offline capture. Use the same Playwright installation as playtest:sitebar.
// Pass a review directory or let the script create a new temporary directory.
import {mkdir, mkdtemp, writeFile} from 'node:fs/promises';
import {createRequire} from 'node:module';
import {tmpdir} from 'node:os';
import {join, resolve} from 'node:path';
import {fileURLToPath} from 'node:url';
import {applyAction, chooseBotAction, createGame} from '../docs/rules.js';
import {SOLO_KEY} from '../docs/solo-saves.js';
import {WATCH_SPEEDS} from '../docs/spectator-actions.js';
import {galleryGame} from '../lib/room-gallery.js';

const {chromium}=createRequire(import.meta.url)('playwright');
const output=process.argv[2] ? resolve(process.argv[2]) : await mkdtemp(join(tmpdir(),'coast-features-'));
await mkdir(output,{recursive:true});

// Play each opening once so both languages show the same board and action.
function play(seed,players,ready) {
  let game=createGame(players,'sf',{seed});
  for(let n=0;n<1500 && game.phase==='playing';n++){
    if(ready(game))return game;
    game=applyAction(game,game.turn,chooseBotAction(game));
  }
  throw new Error('Review the opening for seed '+seed+'. It no longer reaches the requested scene.');
}

const city=play(53,[{name:'You',civilization:'pacific'},{name:'Sierra',bot:true,difficulty:'easy'}],
  game=>game.round===25 && game.turn===0);
const research=play(42,[{name:'You'},{name:'Pacific',bot:true}],game=>game.round===24 && game.turn===0);
const watch=play(417006,['Sierra','Marin','Pacific'].map(name=>({name,bot:true})),game=>{
  // Stop at the Golden Gate crossing, even if the number of earlier orders changes.
  const event=game.log.at(-1);
  return event?.round===16 && event.type==='attack' && event.tile==='12,7';
});
const room={code:'G7BAY5',role:'spectator',phase:'playing',revision:1,watchSpeed:4,watchSpeeds:WATCH_SPEEDS,
  players:watch.players,game:galleryGame(watch,[0])};

async function showCity(page) {
  for(const selector of ['.battle-dismiss','#campus-opening button']){
    const notice=page.locator(selector);
    if(await notice.isVisible())await notice.click();
  }
  await page.locator('#cities-summary').click();
  await page.locator('[data-roster-id="'+city.cities.find(c=>c.seat===0).id+'"]').click();
  await page.locator('#zoom-in').click();
  await page.locator('#zoom-in').click();
  await page.mouse.move(494,330);
  await page.mouse.down();
  await page.mouse.move(489,338,{steps:7});
  await page.mouse.up();
}

async function capture(browser,scene,locale,save) {
  const page=await browser.newPage({locale,viewport:{width:1200,height:750},reducedMotion:'reduce'});
  page.setDefaultTimeout(7000);
  const errors=[];
  page.on('pageerror',error=>errors.push(error));
  await page.addInitScript(({locale,key,save,scene,code})=>{
    localStorage.setItem('civitas.language',locale);
    if(save)localStorage.setItem(key,JSON.stringify(save));
    if(scene==='city'){
      localStorage.setItem('california-coast.camera-tilt','35');
      localStorage.setItem('california-coast.camera-bearing','9');
    }else if(scene==='watch'){
      localStorage.setItem('civilization-ca.watch-seats.v1',JSON.stringify({[code]:'local-fixture'}));
      sessionStorage.setItem('civilization-ca.watch-camera.'+code,
        JSON.stringify({zoom:1.75,tilt:52,bearing:-45,following:true}));
    }
  },{locale,key:SOLO_KEY,save,scene,code:room.code});
  await page.route('**/*',route=>{
    const url=new URL(route.request().url());
    if(url.pathname==='/api/room' && scene==='watch')return route.fulfill({json:{room}});
    if(url.hostname!=='coast.test' || url.pathname.startsWith('/api/'))return route.abort();
    return route.fulfill({path:fileURLToPath(new URL('../docs'+url.pathname,import.meta.url))});
  });
  const watching=scene==='watch';
  await page.goto('https://coast.test/game.html'+(watching?'?room='+room.code+'&watch=1':'#campaign'));
  await page.locator(watching?'.watch-map canvas':'#atlas canvas').waitFor();
  await page.evaluate(()=>document.fonts.ready);
  if(watching)await page.locator('.watch-kicker').click();
  else if(scene==='city')await showCity(page);
  else {
    await page.locator('#research-card').click();
    await page.locator('.tree-era[data-era="frontier"]').evaluate(el=>el.scrollIntoView({block:'start',behavior:'instant'}));
  }
  await page.mouse.move(3,3);
  await page.evaluate(()=>new Promise(done=>requestAnimationFrame(()=>requestAnimationFrame(done))));
  if(errors.length)throw errors[0];
  const client=await page.context().newCDPSession(page);
  const {data}=await client.send('Page.captureScreenshot',{format:'webp',quality:scene==='city'?90:92});
  const file=join(output,'feature-'+scene+(locale==='en'?'':'-zh')+'.webp');
  await writeFile(file,Buffer.from(data,'base64'));
  console.log(file);
  await page.close();
}

const browser=await chromium.launch({executablePath:process.env.CHROMIUM_PATH});
try {
  for(const locale of ['en','zh-CN']){
    await capture(browser,'city',locale,city);
    await capture(browser,'research',locale,research);
    await capture(browser,'watch',locale);
  }
} finally {
  await browser.close();
}
