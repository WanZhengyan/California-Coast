import test from 'node:test';
import {readFileSync} from 'node:fs';
import {gunzipSync} from 'node:zlib';
import assert from 'node:assert/strict';
import {newSolo,restoreSolo,soloSlotKey,SOLO_KEY} from '../docs/solo-saves.js';
import {roomFixture} from './room-fixture.js';
import {newTutorial,TUTORIAL_KEY} from '../docs/tutorial-save.js';
import {applyAction,chooseBotAction,createGame,getScoreTarget} from '../docs/rules.js';

test('all solo setups keep their chosen opponents, civilization and victory condition after reload',()=>{
  for (const region of ['la','sf','sd']) for (const size of ['standard','large','grand','epic']) {
    for (const rivals of [0,1,2,3]) for (const victoryMode of (rivals?['standard','science','conquest']:['standard','science'])) {
      const game = newSolo(region,size,rivals,125,'normal',{victoryMode,civilization:'valley'});
      const loaded = restoreSolo(JSON.parse(JSON.stringify(game)));
      assert.equal(loaded.mapId,region);
      assert.equal(loaded.mapSize || 'standard',size);
      assert.equal(loaded.players.length,rivals+1);
      assert.equal(loaded.players.filter(p=>p.bot).length,rivals);
      assert.equal(Boolean(loaded.practice),rivals === 0);
      assert.equal(loaded.victoryMode,victoryMode);
      assert.equal(loaded.players[0].faction,2);
      assert.equal(loaded.seed,game.seed);
    }
  }
  const practice = newSolo('la','standard',0);
  assert.equal(restoreSolo({...practice,practice:false}),null);
  assert.equal(restoreSolo({...practice,players:[{bot:true}]}),null);
  assert.equal(restoreSolo({...practice,players:[{},{}]}),null);
});

// Exercise the normal dialog handlers and storage writes. Only the DOM, URL
// and storage surface are replaced; each campaign and player view is real.
async function openPage(address,storage,entryState=null) {
  const document = new EventTarget();
  const body = {scrollTop:0};
  const guideNodes=new Map(), guideSelectors={
    '[data-start-clock]':'data-start-clock',
    '#guide-query':'id="guide-query"', '#guide-results':'id="guide-results"',
    '[data-guide-chapter]':'data-guide-chapter', '[data-clear-search]':'data-clear-search',
    '.guide-result-count':'class="guide-result-count"'
  };
  const dialog = Object.assign(new EventTarget(),{
    innerHTML:'', querySelector(selector) {
      if(selector==='.modal-body')return body;
      const token=guideSelectors[selector] || (selector.startsWith('[data-guide-target=') && selector.slice(1,-1));
      if(!token || !this.innerHTML.includes(token))return null;
      if(!guideNodes.has(selector))guideNodes.set(selector,Object.assign(new EventTarget(),{
        value:'',replaceChildren(){this.innerHTML='';},focus(){this.focused=true;},scrollIntoView(){this.scrolled=true;}
      }));
      return guideNodes.get(selector);
    },
    setAttribute(){}, show(){this.open=true;this.presentation='page';}, showModal(){this.open=true;this.presentation='overlay';}, close(){this.open=false;}
  });
  const title = Object.assign(new EventTarget(),{querySelectorAll:()=>[]});
  const gameDock = {appendChild(node){node.parentNode=this;}};
  const setupDock = {appendChild(node){node.parentNode=this;}};
  dialog.parentNode=gameDock;
  const elements = {modal:dialog,'title-screen':title,'setup-form':setupDock,'title-nav':new EventTarget()};
  Object.assign(document,{
    getElementById:id=>elements[id], querySelector:selector=>selector === 'link[data-region-styles]' ? {} : null,
    body:{classList:{toggle(){}}}
  });
  const location = new URL(address);
  location.assign = location.replace = url=>{location.href=url;};
  location.reload = ()=>{};
  const localStorage = {
    getItem:key=>storage.get(key) ?? null,
    setItem:(key,value)=>storage.set(key,String(value)), removeItem:key=>storage.delete(key)
  };
  const entries=[location.href];
  const history = {
    state:entryState,
    replaceState(data,_title,url){this.state=data;location.href=String(url);entries[entries.length-1]=location.href;},
    pushState(data,_title,url){this.state=data;location.href=String(url);entries.push(location.href);}
  };
  Object.assign(globalThis,{document,location,history,window:Object.assign(new EventTarget(),{localStorage,scrollTo(){}}),localStorage,requestAnimationFrame:cb=>cb()});
  const {Game} = await import('../docs/game.js?session='+crypto.randomUUID());
  let rendered;
  await Game.init({render:view=>{rendered=view;},locate(){},toast(){}});
  function dispatch(type,target) {
    const event = new Event(type);
    Object.defineProperty(event,'target',{value:target});
    dialog.dispatchEvent(event);
  }
  return {Game,dialog,body,location,history,entries,
    get setupVisible(){return !title.hidden && dialog.parentNode===setupDock;},
    poll(){document.dispatchEvent(new Event('visibilitychange'));},
    submit(fields){dispatch('submit',{matches:selector=>selector==='[data-room-form]',fields});},
    toggle(name,checked){dispatch('change',{name,checked,type:'checkbox'});},
    get view(){return rendered;},
    select(name,value){dispatch('change',{name,value:String(value)});},
    click(act){
      assert.ok(dialog.innerHTML.includes('data-act="'+act+'"'),'Missing dialog action '+act);
      dispatch('click',{closest:()=>({dataset:{act}})});
    }
  };
}

test('an occupied slot resumes its original campaign, confirms only a replacement, and preserves other slots',async()=>{
  const base='https://example.test/California-Coast/game.html';
  const storage=new Map();
  // Unmodified 6.1.0 engine, seed 417005, three seats, six full rounds of end orders.
  const fixture=readFileSync(new URL('./fixtures/solo-6.1-la-round-7.json.gz',import.meta.url));
  const old=JSON.parse(gunzipSync(fixture));
  storage.set(SOLO_KEY,JSON.stringify(old));
  const otherKey=soloSlotKey('sf');
  const legacy=createGame([{name:'You'},{bot:true}],'sf',{seed:17});
  delete legacy.victoryMode;
  delete legacy.scoreTarget;
  storage.set(otherKey,JSON.stringify(legacy));
  const saved=()=>JSON.parse(storage.get(SOLO_KEY));
  const page=await openPage(base+'?setup=solo',storage);
  const markup=page.dialog.innerHTML;
  assert.ok(markup.indexOf('data-act="load-region"') < markup.indexOf('name="rivals"'));
  assert.ok(markup.indexOf('name="rivals"') < markup.indexOf('name="mapId"'));
  assert.match(markup,/Legacy civic rules/);
  assert.match(markup,/name="soloVictoryMode" value="standard" checked/);
  assert.match(markup,/name="soloCivilization"/);
  assert.doesNotMatch(markup,/name="scoreTarget"/);

  page.select('rivals',0);
  page.select('soloVictoryMode','science');
  page.select('soloCivilization','pacific');
  page.click('load-region');
  assert.equal(saved().seed,417005);
  assert.equal(saved().players.length,3);
  assert.equal(getScoreTarget(saved()),100);
  assert.equal(saved().round,7);
  assert.equal(saved().victoryMode,undefined);
  assert.equal(saved().civilizationTraits,undefined);
  assert.equal(page.location.hash,'#campaign');
  page.Game.open('campaign-atlas');
  page.select('rivals',0);
  page.select('soloVictoryMode','science');
  page.select('soloCivilization','pacific');
  page.body.scrollTop=240;
  const before=storage.get(SOLO_KEY);
  page.click('start-configured');
  assert.match(page.dialog.innerHTML,/Replace saved campaign\?/);
  assert.equal(page.body.scrollTop,0);
  assert.equal(storage.get(SOLO_KEY),before);
  page.click('campaign-atlas');
  assert.match(page.dialog.innerHTML,/name="rivals" value="0" checked/);
  assert.match(page.dialog.innerHTML,/name="soloVictoryMode" value="science" checked/);
  assert.equal(storage.get(SOLO_KEY),before);

  page.click('start-configured');
  page.click('restart');
  assert.equal(saved().round,1);
  assert.equal(saved().practice,true);
  assert.equal(saved().victoryMode,'science');
  assert.equal(saved().players[0].faction,1);
  assert.equal(saved().players.length,1);
  assert.equal(storage.get(otherKey),JSON.stringify(legacy));
  const practiceSeed=saved().seed;
  const reopened=await openPage(page.location.href,storage);
  assert.equal(reopened.dialog.open,undefined);
  reopened.Game.open('campaign-atlas');
  assert.match(reopened.dialog.innerHTML,/name="rivals" value="0" checked/);
  assert.match(reopened.dialog.innerHTML,/name="soloVictoryMode" value="standard" checked/);
  reopened.select('mapId','sf');
  reopened.click('load-classic');
  assert.equal(saved().seed,17);
  assert.equal(getScoreTarget(saved()),125);
  assert.equal(JSON.parse(storage.get(soloSlotKey('la','large'))).seed,practiceSeed);

  reopened.Game.open('campaign-atlas');
  reopened.select('mapSize','large');
  assert.doesNotMatch(reopened.dialog.innerHTML,/data-act="load-region"/);
  reopened.select('rivals',7);
  reopened.select('soloVictoryMode','conquest');
  reopened.click('start-configured');
  assert.equal(saved().mapId,'sf');
  assert.equal(saved().mapSize,'large');
  assert.equal(saved().players.length,8);
  assert.equal(saved().victoryMode,'conquest');
  assert.equal(JSON.parse(storage.get(otherKey)).seed,17);
  const fullCampaign=await openPage(reopened.location.href,storage);
  fullCampaign.Game.open('campaign-atlas');
  assert.match(fullCampaign.dialog.innerHTML,/name="rivals" value="7" checked/);
});

test('a player can search the official field guide, open a topic, and return to the official home',async()=>{
  const page=await openPage('https://example.test/California-Coast/game.html?setup=guide',new Map());
  const input=page.dialog.querySelector('#guide-query'),results=page.dialog.querySelector('#guide-results');
  input.value='影响力';
  input.dispatchEvent(new Event('input'));
  assert.match(results.innerHTML,/Save or spend your first 6 influence/);
  results.onclick({target:{closest:()=>({dataset:{match:'0'}})}});
  assert.match(page.dialog.innerHTML,/aria-selected="true" data-act="guide-influence"/);
  assert.equal(page.dialog.querySelector('[data-guide-target="topic-0"]').scrolled,true);
  page.click('back');
  assert.equal(page.location.pathname,'/California-Coast/');
});

test('the guide and standings use the chosen target and a practice finish reports the score earned',async()=>{
  const link='https://example.test/California-Coast/game.html#campaign';
  const active=createGame([{name:'You'},{bot:true},{bot:true}],'la',{legacyVictory:true,scoreTarget:150});
  delete active.victoryMode;
  const page=await openPage(link,new Map([[SOLO_KEY,JSON.stringify(active)]]));
  page.Game.open('standings');
  assert.match(page.dialog.innerHTML,/reaches 150,/);
  page.Game.open('help');
  page.click('guide-research');
  assert.match(page.dialog.innerHTML,/reaches 150 civic points/);

  for (const [earned,winners,heading] of [[24,[],'Practice complete'],[152,[0],'Practice goal reached']]) {
    const practice=createGame([{name:'You'}],'sd',{mapSize:'large',practice:true,legacyVictory:true,scoreTarget:150});
    delete practice.victoryMode;
    Object.assign(practice,{phase:'finished',victoryReason:'practice',round:30,winners});
    practice.players[0].score=earned;
    const ended=await openPage(link,new Map([[SOLO_KEY,JSON.stringify(practice)]]));
    assert.match(ended.dialog.innerHTML,new RegExp(heading));
    assert.match(ended.dialog.innerHTML,new RegExp(earned+' / 150'));
    assert.doesNotMatch(ended.dialog.innerHTML,/won on civic points|last civilization standing|tie shares victory/);
  }
});

test('team standings keep other seats’ scores private during play and explain shared victories using final team totals',async()=>{
  const game=createGame([{name:'West'},{bot:true},{name:'友军'},{bot:true}],'la',{seed:417005,teams:[0,1,0,1]});
  delete game.victoryMode;
  game.players.forEach((p,i)=>{p.score=[75,65,55,65][i];});
  const link='https://example.test/California-Coast/game.html#campaign';
  const saved=()=>new Map([[SOLO_KEY,JSON.stringify(game)]]);
  const active=await openPage(link,saved());
  active.Game.open('standings');
  assert.match(active.dialog.innerHTML,/Team standings/);
  assert.match(active.dialog.innerHTML,/Team civic target/);
  assert.match(active.dialog.innerHTML,/translate="no">友军/);
  assert.doesNotMatch(active.dialog.innerHTML,/(55|65|130) pts/);
  active.Game.open('help');
  active.click('guide-research');
  assert.match(active.dialog.innerHTML,/Team civic target<\/strong> · 250/);
  Object.assign(game,{phase:'finished',round:30,victoryReason:'civic',winners:[0,1,2,3]});
  const done=await openPage(link,saved());
  assert.match(done.dialog.innerHTML,/Shared victory/);
  assert.equal(done.dialog.innerHTML.match(/130 pts/g)?.length,2);
  assert.ok(done.dialog.innerHTML.includes('Team A') && done.dialog.innerHTML.includes('Team B'));
});

test('the tutorial uses one independent slot across a deep link, reload, restart and return to ordinary solo play',async()=>{
  const base='https://example.test/California-Coast/game.html';
  const existing=newSolo('la','large',0);
  const regionalKey=soloSlotKey('la','large');
  const ordinary=JSON.stringify(existing);
  const storage=new Map([[SOLO_KEY,ordinary],[regionalKey,ordinary]]);
  const page=await openPage(base+'?setup=tutorial',storage);
  assert.equal(page.location.search,'');
  assert.equal(page.location.hash,'#tutorial');
  assert.equal(page.view.tutorial,true);
  const opening=JSON.parse(storage.get(TUTORIAL_KEY)).game;
  assert.equal(opening.seed,24680);
  assert.equal(opening.turn,0);
  assert.deepEqual(opening.players.map(player=>player.bot),[false,true]);
  assert.equal(opening.difficulty,'easy');
  assert.equal(opening.cities.filter(city=>city.seat===1).length,1);
  const founder=page.view.state.units[0];
  const id=page.view.tutorialId;
  page.Game.doAction({type:'found',unit:founder.id});
  page.Game.setTutorialProgress({collapsed:true});
  assert.equal(page.view.tutorialProgress.founded,true);
  assert.equal(storage.get(SOLO_KEY),ordinary);
  assert.equal(storage.get(regionalKey),ordinary);

  let resumed=await openPage(page.location.href,storage);
  assert.equal(resumed.view.tutorialId,id);
  assert.equal(resumed.view.state.cities[0].name,'East Los Angeles district · NW');
  assert.equal(resumed.view.tutorialProgress.collapsed,true);
  resumed.Game.open('menu');
  resumed.click('restart-tutorial');
  const checkpoint=storage.get(TUTORIAL_KEY);
  resumed.click('back');
  assert.equal(storage.get(TUTORIAL_KEY),checkpoint);
  resumed.Game.open('menu');
  resumed.click('restart-tutorial');
  resumed.click('confirm-tutorial');
  assert.notEqual(resumed.view.tutorialId,id);
  assert.equal(resumed.view.state.cities.filter(city=>city.seat===0).length,0);
  assert.deepEqual(resumed.view.tutorialProgress,{});
  assert.equal(storage.get(SOLO_KEY),ordinary);
  assert.equal(storage.get(regionalKey),ordinary);
  const restartedId=resumed.view.tutorialId;
  resumed.Game.open('menu');
  resumed.click('title-screen');
  assert.equal(resumed.location.hash,'');
  assert.equal(resumed.location.pathname,'/California-Coast/');
  resumed=await openPage(base+'?setup=tutorial',storage);
  assert.equal(resumed.view.tutorialId,restartedId);
  resumed.Game.open('campaign-atlas');
  resumed.click('load-region');
  assert.equal(resumed.location.hash,'#campaign');
  assert.equal(resumed.view.tutorial,false);
  assert.equal(resumed.view.session,existing.seed);
  assert.equal(JSON.parse(storage.get(TUTORIAL_KEY)).id,restartedId);
});

test('reopening a tutorial saved during the Easy turn finishes that turn once and keeps the learner’s progress',async t=>{
  const slot=newTutorial();
  const founder=slot.game.units.find(unit=>unit.seat===0);
  slot.game=applyAction(slot.game,0,{type:'skipUnit',unit:founder.id});
  slot.game=applyAction(slot.game,0,{type:'end',requireReady:true});
  assert.equal(slot.game.turn,1);
  slot.game=applyAction(slot.game,1,chooseBotAction(slot.game));
  assert.equal(slot.game.turn,1);
  slot.progress={collapsed:true};
  const storage=new Map([[TUTORIAL_KEY,JSON.stringify(slot)]]);
  t.mock.timers.enable({apis:['setTimeout']});
  const page=await openPage('https://example.test/California-Coast/game.html#tutorial',storage);
  assert.equal(page.view.busy,true);
  for(let orders=0;page.view.busy && orders<192;orders++){
    t.mock.timers.tick(80);
    await Promise.resolve();
  }
  const resumed=JSON.parse(storage.get(TUTORIAL_KEY));
  assert.equal(page.view.busy,false);
  assert.equal(resumed.game.turn,0);
  assert.equal(resumed.game.round,2);
  assert.equal(resumed.game.log.filter(entry=>entry.type==='end' && entry.seat===1).length,1);
  assert.equal(resumed.id,slot.id);
  assert.deepEqual(resumed.progress,slot.progress);
  assert.equal(storage.has(SOLO_KEY),false);
});

test('a solo governor assigns five city queues together and resumes on the human turn',async t=>{
  let state=createGame([{name:'Player'},{name:'Governor',bot:true}],'la',{mapSize:'large',difficulty:'hard',seed:0});
  state=applyAction(state,0,{type:'found',unit:state.units.find(unit=>unit.seat===0).id});
  state=applyAction(state,0,{type:'end'});
  const storage=new Map([[SOLO_KEY,JSON.stringify(state)]]);
  t.mock.timers.enable({apis:['setTimeout']});
  const page=await openPage('https://example.test/California-Coast/game.html#campaign',storage);
  let groupedCityCount=0;
  for(let tick=0;page.view.busy && tick<32;tick++){
    t.mock.timers.tick(80);
    await Promise.resolve();
    const after=JSON.parse(storage.get(SOLO_KEY));
    const newEvents=after.log.slice(state.log.length);
    const group=newEvents.filter(event=>event.type==='produce' && event.cityBatch);
    if(group.length){
      assert.equal(new Set(group.map(event=>event.cityBatch)).size,1);
      assert.equal(new Set(group.map(event=>event.city)).size,group.length);
      assert.ok(newEvents.every(event=>!['move','attack','cityBattery'].includes(event.type)));
      groupedCityCount=Math.max(groupedCityCount,group.length);
    }
    state=after;
  }
  assert.equal(groupedCityCount,5);
  assert.equal(state.turn,0);
  assert.equal(page.view.busy,false);
});

test('two tabs running different regions can each reload their own latest solo turn',async()=>{
  const base='https://example.test/California-Coast/game.html',storage=new Map();
  const la=await openPage(base+'?setup=solo&region=la',storage);
  la.select('rivals',0);la.click('start-configured');
  assert.equal(storage.has(soloSlotKey('la','large')),false,'one active map uses one full storage record');
  const sd=await openPage(base+'?setup=solo&region=sd',storage);
  sd.select('rivals',0);sd.select('mapSize','grand');sd.click('start-configured');
  await sd.Game.endTurn();
  const sdTurn=sd.view.state.round;
  assert.equal(sdTurn,2);
  await la.Game.endTurn(); // The global Continue link now belongs to Los Angeles.
  const slot=storage.get(soloSlotKey('sd','grand'));
  assert.ok(slot,'the active San Diego turn must be durable before the tab closes');
  assert.equal(JSON.parse(slot).round,sdTurn);
  const restored=await openPage(sd.location.href,storage,sd.history.state);
  assert.equal(restored.view.state.mapId,'sd');
  assert.equal(restored.view.state.round,sdTurn);
  assert.equal(restored.view.state.mapSize,'grand');
  const other=await openPage(la.location.href,storage,la.history.state);
  assert.equal(other.view.state.mapId,'la');
  assert.equal(other.view.state.round,2);
});

test('a missing map-slot allocation cannot prevent updates to an existing active save',async()=>{
  const base='https://example.test/California-Coast/game.html',storage=new Map();
  const page=await openPage(base+'?setup=solo&region=sd',storage);
  page.select('rivals',0);page.click('start-configured');
  storage.set(SOLO_KEY+'.multiple-maps','1');
  const write=storage.set.bind(storage);
  storage.set=(key,value)=>{
    if (!storage.has(key)) throw new Error('Storage quota exceeded');
    return write(key,value);
  };
  await page.Game.endTurn();
  assert.equal(JSON.parse(storage.get(SOLO_KEY)).round,2);
});

test('official setup remains on its region after refresh and browser Back from a new campaign', async()=>{
  const base='https://example.test/California-Coast/game.html';
  const storage=new Map();
  const page=await openPage(base+'?setup=solo&region=sf',storage);
  assert.equal(page.dialog.presentation,'page');
  assert.match(page.dialog.innerHTML,/<h1[^>]*>Solo game setup<\/h1>/);
  assert.match(page.dialog.innerHTML,/<div class="modal-kicker">California Coast<\/div>/);
  page.select('mapId','sd');
  const refreshed=await openPage(page.location.href,storage);
  assert.equal(refreshed.location.searchParams.get('region'),'sd');
  assert.match(refreshed.dialog.innerHTML,/name="mapId" value="sd" checked/);
  refreshed.select('rivals',0);
  refreshed.click('start-configured');
  assert.equal(refreshed.location.hash,'#campaign');
  assert.equal(refreshed.location.search,'');
  assert.equal(refreshed.entries.length,2);
  const back=await openPage(refreshed.entries[0],storage);
  assert.equal(back.dialog.presentation,'page');
  assert.match(back.dialog.innerHTML,/name="mapId" value="sd" checked/);
  const game=await openPage(refreshed.entries[1],storage);
  game.Game.open('menu');
  assert.equal(game.dialog.presentation,'overlay');
});
test('About opens from a saved campaign or directly and credits leave the campaign in place',async()=>{
  const base='https://example.test/California-Coast/game.html';
  const saved=JSON.stringify(newSolo('sd','standard',1));
  const storage=new Map([[SOLO_KEY,saved]]);
  const page=await openPage(base+'#campaign',storage);
  page.Game.open('menu');
  assert.match(page.dialog.innerHTML,/<div class="modal-kicker">California Coast<\/div>/);
  page.click('about');
  assert.equal(page.dialog.presentation,'overlay');
  assert.match(page.dialog.innerHTML,/<h2[^>]*>About<\/h2>/);
  assert.match(page.dialog.innerHTML,/<div class="modal-kicker">California Coast<\/div>/);
  assert.match(page.dialog.innerHTML,/Andrej Karpathy’s USACiv/);
  assert.match(page.dialog.innerHTML,/Created with ChatGPT/);
  assert.match(page.dialog.innerHTML,/href="\.\/asset-credits\.html#en" target="_blank" rel="noopener"/);
  page.click('menu');
  page.click('back');
  assert.equal(page.location.hash,'#campaign');
  assert.equal(storage.get(SOLO_KEY),saved);
  const publicPage=await openPage(base+'?setup=about',storage);
  assert.equal(publicPage.dialog.presentation,'page');
  assert.match(publicPage.dialog.innerHTML,/<h1[^>]*>About<\/h1>/);
  assert.match(publicPage.dialog.innerHTML,/class="setup-home" href="\.\/"/);
  assert.equal(publicPage.view,undefined);
});

test('the same setup links work on extensionless Sites routes and plain GitHub pages',async()=>{
  for (const path of ['/game','/California-Coast/game.html']) {
    const url='https://example.test'+path;
    const store=new Map();
    const entry=await openPage(url,store);
    assert.equal(entry.location.href,new URL('./',url).href);
    const host=await openPage(url+'?setup=host&region=sf',store);
    assert.equal(host.location.searchParams.get('setup'),'host');
    host.click('tab-join');
    assert.equal(host.location.search,'?setup=join');
    const joined=await openPage(host.location.href,store);
    assert.match(joined.dialog.innerHTML,/name="code"/);
    assert.equal(joined.dialog.presentation,'page');
    assert.match(joined.dialog.innerHTML,/class="setup-home" href="\.\/"/);
    const invite=await openPage(url+'?room=ABC123',store);
    assert.equal(invite.location.search,'?room=ABC123');
    invite.click('tab-create');
    assert.equal(invite.location.searchParams.has('room'),false);
    assert.equal(invite.location.searchParams.get('setup'),'host');
  }
});

async function until(check,description){
  const deadline=performance.now()+3000;
  while(!check() && performance.now()<deadline)await new Promise(resolve=>setImmediate(resolve));
  assert.ok(check(),description);
}

test('an observer watches four remote agents ready up and the board opens after eight seconds',async t=>{
  t.mock.timers.enable({apis:['setTimeout','Date'],now:Date.now()});
  const fixture=roomFixture(t);
  const sent=[];
  t.mock.method(globalThis,'fetch',(url,options)=>{
    if(options.method==='POST')sent.push(JSON.parse(options.body));
    return fixture.fetch(url,options);
  });
  t.mock.method(globalThis,'FormData',function(form){return new Map(Object.entries(form.fields));});
  const url='https://example.test/California-Coast/game.html';
  const tabData=new Map();
  const previousSession=globalThis.sessionStorage;
  globalThis.sessionStorage={getItem:key=>tabData.get(key)??null,setItem:(key,v)=>tabData.set(key,v),removeItem:key=>tabData.delete(key)};
  t.after(()=>{if(previousSession)globalThis.sessionStorage=previousSession;else delete globalThis.sessionStorage;});
  const storage=new Map();
  const page=await openPage(url+'?setup=host',storage);
  page.select('roomSeatCount','4');
  for(let seat=0;seat<4;seat++)page.select('seat-kind-'+seat,'agent');
  page.toggle('spectatorSeat-0',true);
  page.toggle('spectatorSeat-1',true);
  page.submit({name:'Watch host'});
  await until(()=>page.dialog.innerHTML.includes('Connect external agents'),'agent lobby opened');
  const code=page.location.searchParams.get('room');
  assert.deepEqual(sent[0].spectatorSeats,[true,true]);
  assert.equal(sent[0].hostRole,'organizer');
  page.click('show-link');
  assert.ok(page.dialog.innerHTML.includes('data-invite-link readonly value="'+url+'?room='+code+'"'));
  page.click('copy-watch');
  await until(()=>page.dialog.innerHTML.includes('data-invite-link readonly value="'+url+'?room='+code+'&amp;watch=1"'),'spectator link uses the current campaign path');
  page.click('show-link');
  const firstLobby=page.dialog.innerHTML;
  assert.match(firstLobby,/data-act="start" disabled aria-describedby="lobby-start-status"/);
  assert.match(firstLobby,/<span>Agents to connect<\/span> · 4/);
  assert.ok(firstLobby.indexOf('data-act="start"')<firstLobby.indexOf('data-act="copy"'));
  assert.ok(firstLobby.indexOf('data-act="seat-spectator-0"')<firstLobby.indexOf('<h3>Playing seats'));
  assert.ok(firstLobby.includes('>Watch from seat 1</button>'));
  const organizerToken=JSON.parse(storage.get('angel-basin.room-seats.v1'))[code];
  assert.doesNotMatch(page.dialog.innerHTML,/data-act="seat-player-/);
  page.click('seat-spectator-0');
  await until(()=>page.location.searchParams.get('watch')==='1' && !page.dialog.innerHTML.includes('data-act="seat-visitor" disabled'),'host took a spectator seat');
  assert.equal(page.location.searchParams.get('watch'),'1');
  assert.equal(sent[0].seats.length,4);
  assert.equal((page.dialog.innerHTML.match(/node scripts\/room-agent\.mjs/g)||[]).length,4);
  assert.match(page.dialog.innerHTML,new RegExp('node scripts/room-agent.mjs '+code+' --name Agent-D'));
  const hostToken=JSON.parse(storage.get('civilization-ca.watch-seats.v1'))[code];
  assert.equal(hostToken,organizerToken);
  const agents=[];
  for(const name of ['Agent A','Agent B','Agent C','Agent D'])agents.push(await fixture.call('POST',{op:'join',name,code,controller:'agent'}));
  const visitor=await fixture.call('POST',{op:'watch',code,name:'Visitor'});
  page.poll();
  await until(()=>page.dialog.innerHTML.includes('>Agent D<'),'agent roster filled');
  assert.equal((page.dialog.innerHTML.match(/data-readiness="waiting"/g)||[]).length,4);
  assert.match(page.dialog.innerHTML,/data-act="start" disabled/);
  assert.match(page.dialog.innerHTML,/<span>Players not ready<\/span> · 4/);
  assert.doesNotMatch(page.dialog.innerHTML,/data-act="(?:ready-up|cancel-ready)"/);
  for(const agent of agents){
    const read=await fixture.call('GET',{code},agent.token);
    await fixture.call('POST',{op:'ready',code,ready:true,revision:read.room.revision},agent.token);
  }
  page.poll();
  await until(()=>page.dialog.innerHTML.includes('Campaign starts in 8 seconds'),'authoritative clock began');
  assert.match(page.dialog.innerHTML,/data-act="start"[^>]*>Start now</);
  assert.equal((page.dialog.innerHTML.match(/data-readiness="ready"/g)||[]).length,4);
  t.mock.timers.tick(3000);
  await until(()=>page.dialog.querySelector('[data-start-clock]').textContent==='Campaign starts in 5 seconds','clock updated between revisions');
  const countdownReload=await openPage(page.location.href,storage);
  assert.ok(countdownReload.dialog.innerHTML.includes('Campaign starts in 5 seconds'),'refresh kept the server deadline');
  t.mock.timers.tick(5000);
  page.poll();
  await until(()=>page.view?.state?.phase==='playing' && !page.view.busy,'observer board started');
  assert.equal(page.dialog.open,false,'the lobby closed as soon as the campaign began');
  assert.equal(page.view.spectating,true);
  assert.equal(page.view.seat,null);
  const count=sent.length;
  page.Game.endTurn();
  assert.equal(sent.length,count,'gallery has no player order path');
  storage.delete('civilization-ca.watch-seats.v1'); // A full localStorage or a second tab cannot strand the current watcher.
  const reloaded=await openPage(page.location.href,storage);
  assert.equal(reloaded.view.room.isHost,true);
  assert.equal(reloaded.view.seat,null);
  reloaded.Game.open('multiplayer');
  reloaded.toggle('spectatorSeat-1',false);
  await until(()=>!reloaded.view.room.spectators[1].enabled,'second seat closed');
  const released=await fixture.call('GET',{code},visitor.token);
  assert.equal(released.room.role,'visitor');
  assert.equal(released.room.game,null);
  const host=await fixture.call('GET',{code},hostToken);
  assert.equal(host.room.spectators[0].occupied,true);
  reloaded.toggle('spectatorSeat-1',true);
  await until(()=>reloaded.view.room.spectators[1].enabled,'second gallery seat reopened');
  tabData.clear();
  const guestStorage=new Map();
  const guest=await openPage(url+'?room='+code+'&watch=1',guestStorage);
  assert.match(guest.dialog.innerHTML,/Watch room/);
  guest.submit({code,name:'Viewer'});
  await until(()=>guest.view?.spectating && !guest.view.busy,'watcher joined active room');
  guest.Game.open('multiplayer');
  assert.match(guest.dialog.innerHTML,/href="\.\/game\.html\?setup=about" target="_blank" rel="noopener"/);
  assert.doesNotMatch(guest.dialog.innerHTML,/name="spectatorSeat-|data-act="start"/);
  guest.click('seat-visitor');
  await until(()=>!guest.location.searchParams.has('watch') && guest.dialog.innerHTML.includes('data-act="seat-spectator-1"'),'viewer returned to the lobby');
  assert.equal(guest.location.searchParams.get('room'),code);
  assert.equal((await fixture.call('GET',{code},hostToken)).room.spectators[1].occupied,false);
});


test('a computer-only lobby waits for its host to open a spectator seat, take it and explicitly ready up',async t=>{
  t.mock.timers.enable({apis:['setTimeout','Date'],now:Date.now()});
  const fixture=roomFixture(t);
  t.mock.method(globalThis,'fetch',(url,options)=>fixture.fetch(url,options));
  t.mock.method(globalThis,'FormData',function(form){return new Map(Object.entries(form.fields));});
  const page=await openPage('https://example.test/California-Coast/game.html?setup=host',new Map());
  const available=(action)=>page.dialog.innerHTML.includes('data-act="'+action+'"') && !page.dialog.innerHTML.includes('data-act="'+action+'" disabled');
  page.select('seat-kind-0','bot');
  page.select('seat-kind-1','bot');
  assert.match(page.dialog.innerHTML,/In a computer-only game/);
  assert.doesNotMatch(page.dialog.innerHTML,/name="spectatorSeat-[01]" checked/);
  page.submit({name:'Computer host'});
  await until(()=>page.dialog.innerHTML.includes('Open a spectator seat below'),'host sees how to open the closed gallery');
  assert.match(page.dialog.innerHTML,/data-act="start" disabled/);
  assert.doesNotMatch(page.dialog.innerHTML,/data-start-clock|data-act="ready-up"|data-act="seat-spectator/);
  assert.ok(page.dialog.innerHTML.indexOf('name="spectatorSeat-0"')<page.dialog.innerHTML.indexOf('<h3>Playing seats'));
  t.mock.timers.tick(9000);
  page.poll();
  page.toggle('spectatorSeat-0',true);
  await until(()=>available('seat-spectator-0'),'gallery opened with an explicit choice of seat');
  assert.doesNotMatch(page.dialog.innerHTML,/data-start-clock|data-act="ready-up"/);
  page.click('seat-spectator-0');
  await until(()=>available('ready-up'),'host took the first spectator seat');
  assert.match(page.dialog.innerHTML,/Choose Ready up to start the eight-second countdown/);
  assert.match(page.dialog.innerHTML,/data-act="start" disabled/);
  page.click('ready-up');
  await until(()=>available('start') && available('cancel-ready'),'only the explicit confirmation enables both starts');
  assert.match(page.dialog.innerHTML,/Campaign starts in 8 seconds/);
  page.click('cancel-ready');
  await until(()=>available('ready-up') && !available('start'),'host can cancel');
  page.toggle('spectatorSeat-1',true);
  await until(()=>available('seat-spectator-1'),'host opened the other spectator seat');
  page.click('ready-up');
  await until(()=>available('start'),'reconfirmed');
  page.click('seat-spectator-1');
  await until(()=>available('ready-up') && !available('start'),'switching seats requires a fresh confirmation');
  assert.doesNotMatch(page.dialog.innerHTML,/data-start-clock/);
  page.click('seat-visitor');
  await until(()=>available('seat-spectator-1') && !available('ready-up'),'leaving the gallery removed host readiness controls');
  page.click('seat-spectator-1');
  await until(()=>available('ready-up'),'returned to the gallery');
  page.click('ready-up');
  await until(()=>available('start'),'authorized the new countdown');
  t.mock.timers.tick(8000);
  page.poll();
  await until(()=>page.view?.spectating && page.view.state?.phase==='playing' && !page.view.busy,'the host enters the spectator board after eight seconds');
  assert.equal(page.dialog.open,false);
  assert.equal(page.view.room.spectatorSeat,1);
});

test('a visiting spectator can watch a computer-only lobby but cannot start its countdown',async t=>{
  t.mock.timers.enable({apis:['setTimeout','Date'],now:Date.now()});
  const fixture=roomFixture(t);
  t.mock.method(globalThis,'fetch',(url,options)=>fixture.fetch(url,options));
  t.mock.method(globalThis,'FormData',function(form){return new Map(Object.entries(form.fields));});
  const host=await fixture.call('POST',{op:'create',hostRole:'organizer',name:'Host',
    seats:[{kind:'bot',team:0},{kind:'bot',team:1}],spectatorSeats:[true,true]},null,201);
  const code=host.room.code;
  const guest=await openPage('https://example.test/California-Coast/game.html?room='+code,new Map());
  guest.submit({name:'Viewer',code});
  await until(()=>guest.dialog.innerHTML.includes('data-act="seat-spectator-0"') && !guest.dialog.innerHTML.includes('data-act="seat-spectator-0" disabled'),'visitor can take an open spectator seat');
  guest.click('seat-spectator-0');
  await until(()=>guest.dialog.innerHTML.includes('Watching from seat 1'),'visitor seated');
  assert.match(guest.dialog.innerHTML,/Waiting for the host/);
  assert.doesNotMatch(guest.dialog.innerHTML,/data-act="(?:start|ready-up|cancel-ready)"|data-start-clock|name="spectatorSeat-/);
  const current=(await fixture.call('GET',{code},host.token)).room;
  const watching=(await fixture.call('POST',{op:'chooseSeat',code,revision:current.revision,role:'spectator',seat:1},host.token)).room;
  await fixture.call('POST',{op:'ready',code,revision:watching.revision,ready:true},host.token);
  guest.poll();
  await until(()=>guest.dialog.innerHTML.includes('Campaign starts in 8 seconds'),'the guest sees the host countdown');
  assert.doesNotMatch(guest.dialog.innerHTML,/data-act="(?:start|ready-up|cancel-ready)"|name="spectatorSeat-/);
});

test('the playing host controls only their own readiness and can cancel the lobby countdown',async t=>{
  t.mock.timers.enable({apis:['setTimeout','Date'],now:Date.now()});
  const fixture=roomFixture(t);
  const speedChanges=[];
  t.mock.method(globalThis,'fetch',(url,options)=>{
    if(options.method==='POST' && JSON.parse(options.body).op==='watchSpeed')speedChanges.push(url);
    return fixture.fetch(url,options);
  });
  t.mock.method(globalThis,'FormData',function(form){return new Map(Object.entries(form.fields));});
  const page=await openPage('https://example.test/California-Coast/game.html?setup=host',new Map());
  page.select('roomSeatCount','3');
  page.select('seat-kind-2','bot');
  page.toggle('spectatorSeat-0',true);
  page.submit({name:'Playing host'});
  await until(()=>page.dialog.innerHTML.includes('data-act="seat-player-0"') && !page.dialog.innerHTML.includes('data-act="seat-player-0" disabled'),'host entered unseated');
  assert.doesNotMatch(page.dialog.innerHTML,/data-act="ready-up"/);
  page.click('seat-player-0');
  await until(()=>page.dialog.innerHTML.includes('data-act="ready-up"'),'host got a ready control');
  const code=page.location.searchParams.get('room');
  assert.match(page.dialog.innerHTML,/data-act="start" disabled/);
  assert.match(page.dialog.innerHTML,/<span>Open human seats<\/span> · 1/);
  assert.match(page.dialog.innerHTML,/<span>Players not ready<\/span> · 1/);
  assert.equal((page.dialog.innerHTML.match(/data-readiness="open"/g)||[]).length,1);
  assert.equal((page.dialog.innerHTML.match(/data-readiness="ready"/g)||[]).length,1,'built-in bot is ready');
  page.click('ready-up');
  await until(()=>page.dialog.innerHTML.includes('data-act="cancel-ready"') && !page.dialog.innerHTML.includes('data-act="cancel-ready" disabled'),'host ready');
  assert.equal((page.dialog.innerHTML.match(/data-readiness="ready"/g)||[]).length,2);
  assert.doesNotMatch(page.dialog.innerHTML,/data-start-clock/);
  const guest=await fixture.call('POST',{op:'join',name:'Guest',code});
  await fixture.call('POST',{op:'ready',code,ready:true,revision:guest.room.revision},guest.token);
  page.poll();
  await until(()=>page.dialog.innerHTML.includes('Campaign starts in 8 seconds'),'everyone ready');
  assert.match(page.dialog.innerHTML,/data-act="start"[^>]*>Start now</);
  page.click('cancel-ready');
  await until(()=>page.dialog.innerHTML.includes('data-act="ready-up"') && !page.dialog.innerHTML.includes('data-act="ready-up" disabled'),'countdown cancelled');
  assert.doesNotMatch(page.dialog.innerHTML,/data-start-clock/);
  assert.match(page.dialog.innerHTML,/data-act="start" disabled/);
  assert.equal((page.dialog.innerHTML.match(/data-readiness="ready"/g)||[]).length,2);
  t.mock.timers.tick(9000);
  const after=await fixture.call('GET',{code},guest.token);
  assert.equal(after.room.phase,'lobby');
  assert.equal(after.room.startInMs,null);
  page.click('ready-up');
  await until(()=>page.dialog.innerHTML.includes('data-act="start"') && !page.dialog.innerHTML.includes('data-act="start" disabled'),'immediate start available again');
  page.click('start');
  await until(()=>page.view?.room?.phase==='playing' && !page.view.busy,'host entered the board immediately');
  assert.equal(page.dialog.open,false);
  assert.equal(page.view.room.watchSpeed,undefined);
  await page.Game.setWatchSpeed(2);
  const viewer=await openPage('https://example.test/California-Coast/game.html?room='+code+'&watch=1',new Map());
  viewer.submit({name:'Audience',code});
  await until(()=>viewer.view?.spectating && !viewer.view.busy,'spectator can watch the mixed human campaign');
  assert.equal(viewer.view.room.watchSpeed,undefined);
  await viewer.Game.setWatchSpeed(4);
  assert.deepEqual(speedChanges,[],'neither the player nor the viewer can accelerate a human campaign');

});

test('the same room member can switch player and spectator seats before launch and recover from an invitation',async t=>{
  t.mock.timers.enable({apis:['setTimeout','Date'],now:Date.now()});
  const fixture=roomFixture(t);
  t.mock.method(globalThis,'fetch',(url,options)=>fixture.fetch(url,options));
  t.mock.method(globalThis,'FormData',function(form){return new Map(Object.entries(form.fields));});
  const host=await fixture.call('POST',{op:'create',hostRole:'organizer',name:'Host',
    seats:[{kind:'human',team:0},{kind:'agent',team:1},{kind:'human',team:2}],spectatorSeats:[true,false]},null,201);
  const code=host.room.code, storage=new Map(), url='https://example.test/California-Coast/game.html?room='+code;
  const page=await openPage(url,storage);
  assert.doesNotMatch(page.dialog.innerHTML,/data-act="tab-watch"|name="joinCivilization"/);
  page.submit({name:'Guest',code});
  const has=(page,action)=>page.dialog.innerHTML.includes('data-act="'+action+'"') && !page.dialog.innerHTML.includes('data-act="'+action+'" disabled');
  await until(()=>has(page,'seat-player-2'),'chose from the human seats');
  assert.doesNotMatch(page.dialog.innerHTML,/data-act="seat-player-1"|data-act="ready-up"|data-act="start"/);
  assert.match(page.dialog.innerHTML,/>Play in seat 3 · Team C<\/button>/);
  const token=JSON.parse(storage.get('angel-basin.room-seats.v1'))[code];
  page.click('seat-player-2');
  await until(()=>has(page,'ready-up'),'claimed the second human seat');
  assert.match(page.dialog.innerHTML,/<p>Playing in seat 3<\/p>/);
  assert.match(page.dialog.innerHTML,/>Switch to spectator seat 1<\/button>/);
  assert.ok(page.dialog.innerHTML.indexOf('data-act="seat-visitor"')<page.dialog.innerHTML.indexOf('<h3>Playing seats'));
  page.click('ready-up');
  await until(()=>has(page,'cancel-ready'),'marked own seat ready');
  page.click('seat-spectator-0');
  await until(()=>page.location.searchParams.has('watch') && has(page,'seat-player-2'),'player seat was freed');
  const playing=await fixture.call('GET',{code},token);
  assert.equal(playing.room.spectatorSeat,0);
  assert.equal(playing.room.players[2].open,true);
  assert.equal(playing.room.players[2].ready,false);
  // A generic invitation and a dedicated spectator invitation restore this same unified membership.
  const recovered=await openPage(url,storage);
  assert.equal(recovered.location.searchParams.get('watch'),'1');
  assert.ok(has(recovered,'seat-player-0'));
  recovered.click('seat-player-0');
  await until(()=>!recovered.location.searchParams.has('watch') && has(recovered,'ready-up'),'spectator switched to the first human seat');
  const restored=await openPage(url+'&watch=1',storage);
  assert.equal(restored.location.searchParams.has('watch'),false);
  assert.ok(has(restored,'ready-up'));
  restored.click('seat-visitor');
  await until(()=>has(restored,'seat-player-0'),'released player seat');
  const result=await fixture.call('GET',{code},token);
  assert.equal(result.room.role,'visitor');
  assert.equal(result.room.players.filter(p=>p.open).length,3);
  assert.equal(result.room.spectators[0].occupied,false);
});

test('opening an old lobby preserves the host seat and lets a new guest choose an open seat',async t=>{
  t.mock.timers.enable({apis:['setTimeout','Date'],now:Date.now()});
  const fixture=roomFixture(t);
  t.mock.method(globalThis,'fetch',(url,options)=>fixture.fetch(url,options));
  t.mock.method(globalThis,'FormData',function(form){return new Map(Object.entries(form.fields));});
  const host=await fixture.call('POST',{op:'create',name:'Host',seats:[{kind:'human',team:0},{kind:'human',team:1}]},null,201);
  const code=host.room.code, storage=new Map();
  const page=await openPage('https://example.test/California-Coast/game.html?room='+code,storage);
  page.submit({name:'Guest',code});
  await until(()=>page.dialog.innerHTML.includes('data-act="seat-player-1"') && !page.dialog.innerHTML.includes('data-act="seat-player-1" disabled'),'guest can choose the vacant seat in the upgraded room');
  assert.doesNotMatch(page.dialog.innerHTML,/data-act="seat-player-0"|data-act="seat-visitor"|data-act="ready-up"|data-act="start"/);
  const token=JSON.parse(storage.get('angel-basin.room-seats.v1'))[code];
  assert.notEqual(token,host.token);
  assert.equal((await fixture.call('GET',{code},token)).room.role,'visitor');
  page.click('seat-player-1');
  await until(()=>page.dialog.innerHTML.includes('data-act="ready-up"'),'guest took the second seat');
  assert.equal((await fixture.call('GET',{code},token)).room.you,1);
  const hostView=(await fixture.call('GET',{code},host.token)).room;
  assert.equal(hostView.you,0);
  assert.equal(hostView.isHost,true);
  assert.equal(hostView.players[1].name,'Guest');
});

test('a visitor can take the next slot in an upgraded flexible lobby without requiring eight players',async t=>{
  t.mock.timers.enable({apis:['setTimeout','Date'],now:Date.now()});
  const fixture=roomFixture(t);
  t.mock.method(globalThis,'fetch',(url,options)=>fixture.fetch(url,options));
  t.mock.method(globalThis,'FormData',function(form){return new Map(Object.entries(form.fields));});
  const host=await fixture.call('POST',{op:'create',name:'Director'},null,201);
  const code=host.room.code;
  const {room}=await fixture.call('POST',{op:'ready',code,ready:true,revision:host.room.revision},host.token);
  assert.equal(room.you,0);
  const guest=await openPage('https://example.test/California-Coast/game.html?room='+code,new Map());
  guest.submit({name:'Second player',code});
  await until(()=>guest.dialog.innerHTML.includes('data-act="seat-player-1"') && !guest.dialog.innerHTML.includes('data-act="seat-player-1" disabled'),'show optional second seat');
  assert.match(guest.dialog.innerHTML,/<span>Players ready<\/span> · 1 \/ 2/);
  assert.match(guest.dialog.innerHTML,/<span>Open human seats<\/span> · 1/);
  guest.click('seat-player-1');
  await until(()=>guest.dialog.innerHTML.includes('data-act="ready-up"') && !guest.dialog.innerHTML.includes('data-act="ready-up" disabled'),'second player took the next slot');
  assert.doesNotMatch(guest.dialog.innerHTML,/data-act="seat-player-2"/);
  guest.click('ready-up');
  await until(()=>guest.dialog.innerHTML.includes('Campaign starts in 8 seconds'),'two are enough to start');
});

test('a spectator can change and receive the room-wide speed through the normal live session',async t=>{
  t.mock.timers.enable({apis:['setTimeout','Date'],now:Date.now()});
  const fixture=roomFixture(t),writes=[];
  t.mock.method(globalThis,'fetch',(url,options)=>{
    if(options.method==='POST')writes.push(JSON.parse(options.body));
    return fixture.fetch(url,options);
  });
  t.mock.method(globalThis,'FormData',function(form){return new Map(Object.entries(form.fields));});
  const host=await fixture.call('POST',{op:'create',name:'Host',hostRole:'organizer',
    seats:[{kind:'bot',team:0},{kind:'bot',team:1}],spectatorSeats:[true,true]},null,201);
  const code=host.room.code;
  const watch=(await fixture.call('POST',{code,op:'chooseSeat',role:'spectator',seat:0,revision:host.room.revision},host.token)).room;
  const ready=(await fixture.call('POST',{code,op:'ready',ready:true,revision:watch.revision},host.token)).room;
  await fixture.call('POST',{code,op:'start',revision:ready.revision},host.token);
  const guest=await openPage('https://example.test/California-Coast/game.html?room='+code+'&watch=1',new Map());
  guest.submit({code,name:'Second viewer'});
  await until(()=>guest.view?.room?.watchSpeed===1 && !guest.view.busy,'ordinary speed is shown on first joining');
  const before=writes.length;
  await guest.Game.setWatchSpeed(1);
  await guest.Game.setWatchSpeed(3);
  assert.equal(writes.length,before,'unchanged and invalid selections do not send requests');
  await guest.Game.setWatchSpeed(32);
  assert.equal(guest.view.room.watchSpeed,32);
  assert.equal(writes.at(-1).op,'watchSpeed');
  assert.equal(writes.at(-1).speed,32);
  assert.equal(writes.at(-1).code,code);
  let resumed=0;
  document.addEventListener('civitas-watch-current',()=>resumed++);
  guest.poll();
  await until(()=>resumed===1,'returning to an unchanged live gallery confirms the foreground 204');
  const owner=(await fixture.call('GET',{code},host.token)).room;
  assert.equal(owner.watchSpeed,32,'the other spectator reads the shared selection');
  await fixture.call('POST',{code,op:'watchSpeed',speed:2,revision:owner.revision},host.token);
  guest.poll();
  await until(()=>guest.view.room.watchSpeed===2,'a remote speed change reaches the same running board');
});

test('a neutral guest sees only the live lobby until seated and loses the board when the gallery closes',async t=>{
  t.mock.timers.enable({apis:['setTimeout','Date'],now:Date.now()});
  const fixture=roomFixture(t);
  t.mock.method(globalThis,'fetch',(url,options)=>fixture.fetch(url,options));
  t.mock.method(globalThis,'FormData',function(form){return new Map(Object.entries(form.fields));});
  const host=await fixture.call('POST',{op:'create',name:'Director',hostRole:'organizer',
    seats:[{kind:'bot',difficulty:'easy',team:0},{kind:'bot',difficulty:'easy',team:1}],
    spectatorSeats:[true,true]},null,201);
  const code=host.room.code;
  const watching=(await fixture.call('POST',{code,op:'chooseSeat',role:'spectator',seat:1,revision:host.room.revision},host.token)).room;
  const ready=(await fixture.call('POST',{code,op:'ready',ready:true,revision:watching.revision},host.token)).room;
  const started=(await fixture.call('POST',{code,op:'start',revision:ready.revision},host.token)).room;
  assert.equal(started.phase,'playing');
  const unseated=(await fixture.call('POST',{code,op:'chooseSeat',role:'visitor',revision:started.revision},host.token)).room;
  assert.equal(unseated.game,null,'organizing a live game does not grant the public map');
  const storage=new Map();
  const guest=await openPage('https://example.test/California-Coast/game.html?room='+code,storage);
  guest.submit({code,name:'Visiting viewer'});
  await until(()=>guest.dialog.innerHTML.includes('data-act="seat-spectator-0"'),'visitor may choose a gallery in a running room');
  assert.equal(guest.view,undefined);
  assert.equal(guest.setupVisible,true);
  assert.equal(guest.dialog.open,true);
  guest.click('seat-spectator-0');
  await until(()=>guest.view?.spectating && !guest.view.busy,'the gallery board opens');
  assert.equal(guest.setupVisible,false);
  assert.equal(guest.view.room.spectatorSeat,0);
  assert.ok(guest.view.state.cities.length>=2);
  const current=(await fixture.call('GET',{code},host.token)).room;
  await fixture.call('POST',{op:'spectators',code,revision:current.revision,
    spectatorSeats:[false,true],expectedSpectatorSeats:[true,true]},host.token);
  guest.poll();
  await until(()=>guest.setupVisible && guest.dialog.open && guest.dialog.innerHTML.includes('data-act="seat-spectator-1"'),
    'the closed gallery returns its viewer to the map-free lobby');
  const refreshed=await openPage(guest.location.href,storage);
  assert.equal(refreshed.setupVisible,true);
  assert.equal(refreshed.view,undefined,'reload cannot restore the closed gallery board');
  refreshed.click('seat-spectator-1');
  await until(()=>refreshed.view?.spectating && !refreshed.view.busy,'the guest can take the other open gallery with the same ticket');
  assert.equal(refreshed.view.room.spectatorSeat,1);
});

test('lake setup survives reload and uses a separate solo slot on the same chart',async()=>{
  const url='https://example.test/California-Coast/game.html';
  const storage=new Map();
  const coastalPage=await openPage(url+'?setup=solo&region=sf',storage);
  coastalPage.select('rivals',0);
  coastalPage.click('start-configured');
  const original=JSON.parse(storage.get(SOLO_KEY));
  const setup=await openPage(url+'?setup=solo&region=sf',storage);
  assert.match(setup.dialog.innerHTML,/data-act="load-region"/);
  setup.select('waterLayout','lakes');
  assert.doesNotMatch(setup.dialog.innerHTML,/data-act="load-region"/);
  assert.equal(setup.location.searchParams.get('waterLayout'),'lakes');
  const lakePage=await openPage(setup.location.href,storage);
  assert.match(lakePage.dialog.innerHTML,/name="waterLayout" value="lakes" checked/);
  lakePage.select('rivals',0);lakePage.click('start-configured');
  const lake=JSON.parse(storage.get(SOLO_KEY));
  assert.equal(lake.waterLayout,'lakes');
  assert.ok(lake.waterways.lake.length);
  assert.equal(lakePage.view.state.waterLayout,'lakes');
  assert.equal(JSON.parse(storage.get(soloSlotKey('sf','large'))).seed,original.seed);
  assert.equal(JSON.parse(storage.get(soloSlotKey('sf','large','lakes'))).seed,lake.seed);
  const back=await openPage(url+'?setup=solo&region=sf&waterLayout=coast',storage);
  back.click('load-region');
  assert.equal(back.view.session,original.seed);
});

test('a room carries the selected water layout through creation, launch and reconnect for every seat',async t=>{
  const fixture=roomFixture(t);
  await fixture.call('POST',{op:'create',name:'Host',mapId:'sf',waterLayout:'random-ocean'},null,400);
  const host=await fixture.call('POST',{op:'create',name:'Host',mapId:'sf',mapSize:'large',waterLayout:'lakes',spectatorSeats:[true,false]},null,201);
  const code=host.room.code;
  assert.equal(host.room.waterLayout,'lakes');
  const guest=await fixture.call('POST',{op:'join',name:'Guest',code});
  const watcher=await fixture.call('POST',{op:'watch',name:'Observer',code});
  for(const participant of [guest,watcher])assert.equal(participant.room.waterLayout,'lakes');
  await fixture.launch(code,host.token);
  for(const participant of [host,guest,watcher]){
    const {room}=await fixture.call('GET',{code},participant.token);
    assert.equal(room.waterLayout,'lakes');
    assert.equal(room.game.waterLayout,'lakes');
    assert.equal(room.game.mapId,'sf');
  }
  const gallery=(await fixture.call('GET',{code},watcher.token)).room.game;
  assert.ok(gallery.waterways.lake.length);
});

test('mainland and old island setup links reach the eight-island chart with its fixed ocean passages',async()=>{
  const base='https://example.test/California-Coast/game.html';
  const setup=await openPage(base+'?setup=host&region=sf&waterLayout=lakes',new Map());
  assert.match(setup.dialog.innerHTML,/name="waterLayout" value="lakes" checked/);
  assert.doesNotMatch(setup.dialog.innerHTML,/name="mapId" value="catalina"/);
  setup.select('mapId','channel-islands');
  assert.match(setup.dialog.innerHTML,/<strong>Island channels<\/strong>/);
  assert.doesNotMatch(setup.dialog.innerHTML,/name="waterLayout"/);
  assert.equal(setup.location.searchParams.get('waterLayout'),'coast');
  const direct=await openPage(base+'?setup=solo&region=catalina&waterLayout=lakes',new Map());
  assert.match(direct.dialog.innerHTML,/name="mapId" value="channel-islands" checked/);
  assert.equal(direct.location.searchParams.get('region'),'channel-islands');
  assert.match(direct.dialog.innerHTML,/<strong>Island channels<\/strong>/);
});

test('both island charts retain their own campaigns when starting and resuming from the expanded setup',async()=>{
  const base='https://example.test/California-Coast/game.html';
  const previous=createGame([{name:'Local'},{name:'Rival'}],'catalina',{mapSize:'large',seed:372});
  const storage=new Map([[SOLO_KEY,JSON.stringify(previous)]]);
  const page=await openPage(base+'?setup=solo&region=catalina',storage);
  assert.match(page.dialog.innerHTML,/data-act="load-catalina-large"/);
  page.select('rivals',0);page.click('start-configured');
  assert.equal(page.view.state.mapId,'channel-islands');
  const expanded=JSON.parse(storage.get(SOLO_KEY));
  assert.equal(JSON.parse(storage.get(soloSlotKey('catalina','large'))).seed,previous.seed);
  const chooser=await openPage(base+'?setup=solo&region=channel-islands',storage);
  chooser.click('load-catalina-large');
  assert.equal(chooser.view.state.mapId,'catalina');
  assert.equal(chooser.view.session,previous.seed);
  assert.deepEqual(JSON.parse(storage.get(SOLO_KEY)).board,previous.board);
  const active=await openPage(base+'#campaign',storage);
  assert.equal(active.view.state.mapId,'catalina');
  const latest=await openPage(base+'?setup=solo',storage);
  latest.click('load-region');
  assert.equal(latest.view.state.mapId,'channel-islands');
  assert.equal(latest.view.session,expanded.seed);
});

test('island rooms preserve their actual chart on launch and seat or spectator reconnect',async t=>{
  const fixture=roomFixture(t);
  for(const mapId of ['channel-islands','catalina']){
    await fixture.call('POST',{op:'create',name:'Host',mapId,waterLayout:'lakes'},null,400);
    const host=await fixture.call('POST',{op:'create',name:'Host',mapId,spectatorSeats:[true,false]},null,201);
    const code=host.room.code;
    assert.equal(host.room.mapId,mapId);
    const guest=await fixture.call('POST',{op:'join',name:'Guest',code});
    const watcher=await fixture.call('POST',{op:'watch',name:'Viewer',code});
    await fixture.launch(code,host.token);
    for(const person of [host,guest,watcher]){
      const {room}=await fixture.call('GET',{code},person.token);
      assert.equal(room.mapId,mapId);
      assert.equal(room.game.mapId,mapId);
      assert.equal(room.waterLayout,'coast');
      assert.ok(!room.game.waterways);
    }
  }
});
