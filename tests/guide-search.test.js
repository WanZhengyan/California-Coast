import assert from 'node:assert/strict';
import test from 'node:test';
import {bindGuideSearch,searchGuide} from '../docs/guide-search.js';
import {armyHandbook} from '../docs/army-handbook.js';

globalThis.window={};
const {gameGuideIndex}=await import('../docs/game.js');
const index=gameGuideIndex(null);

test('a query in either language finds a matching guide topic in the chosen display language',()=>{
  for(const [query,lang,chapter,title] of [
    ['影响力','en','influence','Save or spend your first 6 influence'],['production','zh-CN','city','粮食与生产'],
    ['移动','en','start','Move a unit'],['scout','zh-CN','formations','侦察兵']
  ]){
    const [match]=searchGuide(index,query,lang);
    assert.equal(match.chapter,chapter);
    assert.equal(match.title,title);
    assert.ok(match.snippet.length);
    if(chapter==='formations')assert.ok(armyHandbook(String).includes('data-guide-target="'+match.key+'"'));
  }
  assert.deepEqual(searchGuide(index,'   ','en'),[]);
  assert.deepEqual(searchGuide(index,'unobtainium','en'),[]);
});

test('search uses current campaign rules and filters out irrelevant victory modes',()=>{
  const conquest=gameGuideIndex({campaignVariety:1,victoryMode:'conquest',researchPace:2});
  const goal=conquest.find(topic=>topic.en.title==='Conquest victory');
  assert.match(goal.en.body,/every opposing civilization is eliminated/);
  assert.match(goal['zh-CN'].body,/还有其他城市或开拓者/);
  assert.ok(!conquest.some(topic=>topic.en.title==='Science victory'));
  const oldResult=gameGuideIndex({victoryMode:'standard',phase:'finished',victoryReason:'domination'});
  assert.match(oldResult.find(topic=>topic.en.title==='Conquest victory').en.body,/controlling every original capital/);
  const legacy=gameGuideIndex({});
  assert.match(legacy.find(topic=>topic.en.title==='Win by domination').en.body,/original capital/);
  assert.ok(!legacy.some(topic=>topic.en.title==='Carry freight between harbors'));
});

test('the sailing guide explains the research, landing and combat rules in both languages',()=>{
  const current=gameGuideIndex({campaignVariety:1,researchPace:2});
  const [english]=searchGuide(current,'登船','en');
  const [chinese]=searchGuide(current,'embark','zh-CN');
  assert.equal(english.chapter,'coast');
  assert.equal(english.key,chinese.key);
  const topic=current.find(entry=>entry.chapter===english.chapter && entry.key===english.key);
  assert.match(topic.en.body,/Coastal Navigation.*Celestial Navigation.*open sea.*Boarding and landing each end movement.*two hexes.*cannot attack.*ferries.*ships and land units.*river channels.*sea or lake shore.*connected water/);
  assert.match(topic['zh-CN'].body,/近海航行.*天文航海术.*相邻海洋格.*登上相邻陆地.*剩余移动力.*两格.*无法进攻.*渡线.*舰船和陆地单位.*河道.*海岸或湖岸.*相连的水面/);
  assert.ok(!searchGuide(gameGuideIndex({}),'embark','en').length);
});

test('typing preserves the field, Escape clears it, and Enter opens the first match after IME composition',()=>{
  const node=()=>Object.assign(new EventTarget(),{value:'',hidden:false,innerHTML:'',replaceChildren(){this.innerHTML='';},focus(){this.focused=true;}});
  const field=node(),results=node(),chapter=node(),clear=node(),count=node();
  clear.click=()=>clear.onclick();
  const root={querySelector:key=>({'#guide-query':field,'#guide-results':results,'[data-guide-chapter]':chapter,'[data-clear-search]':clear,'.guide-result-count':count})[key]};
  const opened=[];
  bindGuideSearch(root,'zh-CN',()=>index,item=>opened.push(item),String);
  function keydown(key,isComposing=false){field.dispatchEvent(Object.assign(new Event('keydown',{cancelable:true}),{key,isComposing}));}
  field.value='influence';field.dispatchEvent(new Event('input'));
  assert.equal(chapter.hidden,true);
  assert.match(results.innerHTML,/开局的 6 点影响力/);
  keydown('Enter',true);assert.equal(opened.length,0);
  keydown('Enter');assert.equal(opened[0].chapter,'influence');
  keydown('Escape');assert.equal(field.value,'');assert.equal(chapter.hidden,false);assert.equal(results.hidden,true);
  field.value='xxxxxxxx';field.dispatchEvent(new Event('input'));
  assert.match(count.textContent,/没有找到/);
});

test('building searches give the real city cost, prerequisites and benefit in the selected language',()=>{
  for (const [key,query,title,details] of [
    ['academy','学院','Academy',/Topographic Mapping.*32 production.*2 science/],
    ['shop','商店','Shop',/Land Surveying.*12 production.*3 gold/],
    ['foundry','铸造厂','Foundry',/Industrial Metallurgy.*Workshop.*42 production.*4 production/],
  ]) {
    const [result]=searchGuide(index,query,'en');
    assert.equal(result.key,'building-'+key);
    assert.equal(result.title,title);
    const topic=index.find(t=>t.key===result.key);
    assert.match(topic.en.body,details);
    assert.ok(topic['zh-CN'].body.includes('生产力'));
  }
  assert.ok(!gameGuideIndex({}).some(t=>t.key==='building-printingHouse'));
});

test('the bilingual guide finds projects from the player’s discoveries and links to their journal entry',()=>{
  const state={naturalWonderVersion:2,researchPace:2,board:{'5,5':{naturalWonder:'ballonaWetlands'}},intel:{explored:[]}};
  assert.ok(!gameGuideIndex(state).some(topic=>topic.key==='scenic-ballonaBoardwalk'));
  assert.deepEqual(searchGuide(gameGuideIndex(state),'Ballona Wetlands Boardwalk','en'),[]);
  state.intel.explored.push('5,5');
  const index=gameGuideIndex(state);
  for(const [lang,query] of [['en','Ballona Wetlands Boardwalk'],['zh-CN','巴洛纳湿地栈道']]) {
    const [work]=searchGuide(index,query,lang);
    assert.equal(work.key,'scenic-ballonaBoardwalk');assert.equal(work.chapter,'universities');
    assert.equal(work.title,query);
  }
});
