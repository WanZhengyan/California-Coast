import test from 'node:test';
import assert from 'node:assert/strict';
import {createGame,applyAction,campaignView,getMap} from '../docs/rules.js';
import {cityProfilePage} from '../docs/city-profile.js';
import {translate} from '../docs/i18n.js';
import {influencePanelModel,influencePanelHtml} from '../docs/influence-panel.js';

function opening(){
  return createGame([{name:'West'},{name:'East'}],'la',{seed:21895,mapSize:'standard'});
}
function panel(state,lang='en',extra={}){
  return influencePanelModel({state:campaignView(state,0),seat:0,...extra},lang);
}

test('the opening explains how to spend starting influence and why income is zero',()=>{
  const model=panel(opening(),'zh-CN'),html=influencePanelHtml(model,'zh-CN');
  assert.equal(model.balance,6);
  assert.equal(model.rate,0);
  assert.match(html,/先建立首都/);
  assert.match(html,/建立首都后开始获得影响力/);
  assert.match(html,/第一次颁布政策免费/);
  assert.match(html,/查看影响力收入来源/);
  assert.equal(model.cards.find(c=>c.id==='mission').options.length,0);
});

test('a priced expansion targets the same district as the rules and reports its effects',()=>{
  const start=opening();
  const state=applyAction(start,0,{type:'found',unit:start.units.find(u=>u.seat===0).id});
  assert.match(panel(state).cards[0].reason,/12 influence/);
  state.players[0].influence=12;
  const model=panel(state),card=model.cards.find(c=>c.id==='border'),q=card.selected;
  assert.equal(card.reason,'');
  assert.equal(q.cost,12);
  assert.equal(q.tile,q.action.tile);
  assert.match(q.detail,/\d+ \/ \d+/);
  assert.match(q.detail,/0\/8 to 0/);
  assert.match(influencePanelHtml(model,'en'),/0 influence left after spending/);
  const after=applyAction(state,0,q.action),next=panel(after);
  assert.equal(next.balance,0);
  assert.equal(after.board[q.tile].owner,0);
  assert.match(next.cards[0].reason,/already expanded/);
  assert.equal(panel(state,'zh-CN',{busy:true}).cards[0].reason,'正在同步指令…');
});

test('the panel excludes foreign and hidden targets, escapes city names and honors older rooms',()=>{
  const start=opening();
  const state=applyAction(start,0,{type:'found',unit:start.units.find(u=>u.seat===0).id});
  state.cities[0].name='<New town>';
  const projected=campaignView(state,0);
  delete projected.intel.borderCharters;
  const hidden=getMap(state).tiles.find(tile=>!projected.intel.visible.includes(tile.id));
  projected.board[hidden.id]={owner:1,level:0};
  const model=influencePanelModel({state:projected,seat:0},'en');
  assert.match(model.cards[0].reason,/does not support/);
  assert.ok(model.cards.flatMap(c=>c.options).every(o=>o.tile!==hidden.id));
  const html=influencePanelHtml(model,'en');
  assert.match(html,/&lt;New town&gt;/);
  assert.doesNotMatch(html,/<New town>/);
});

test('the bilingual influence panel quotes a real land purchase and charter at the acting civilization’s era',()=>{
  const start=opening();
  const state=applyAction(start,0,{type:'found',unit:start.units.find(u=>u.seat===0).id});
  const player=state.players[0],city=state.cities[0];
  city.name='Preview City';
  for(const [era,tech,civ,claimFee,charterFee,switchFee] of [
    ['Frontier',[],[],6,12,3],['Industrial',['steam'],[],12,24,5],['Modern',[],['publicRadio'],20,40,6],['Future',[],['climateCompacts'],30,60,6]
  ]){
    Object.assign(player,{technologies:tech,civics:['publicWorks',...civ],capital:20,influence:100,policyRound:0});
    for(const lang of ['en','zh-CN']){
      const model=panel(state,lang),html=influencePanelHtml(model,lang);
      const claim=model.cards.find(c=>c.id==='claim').selected,charter=model.cards.find(c=>c.id==='border').selected;
      assert.equal(model.era,translate(era,lang));
      assert.equal(claim.cost,claimFee);
      assert.equal(claim.gold,4);
      assert.ok(claim.detail.includes(lang==='en'?'Joins Preview City':'购入后归属Preview City'));
      assert.equal(charter.cost,charterFee);
      assert.equal(model.cards.find(c=>c.id==='policy').selected.cost,switchFee);
      assert.ok(html.includes(lang==='en'?'Expand now · '+charterFee+' influence':'立即扩张 · '+charterFee+' 影响力'));
      const price=(claimFee?claimFee+(lang==='en'?' influence':' 影响力')+' + ':'')+(lang==='en'?'4 gold':'4 金币');
      assert.ok(html.includes((lang==='en'?'Claim district · ':'拓展领土 · ')+price));
      const claimed=applyAction(state,0,claim.action),expanded=applyAction(state,0,charter.action);
      assert.equal(claimed.board[claim.tile].cityId,city.id);
      assert.equal(claimed.players[0].influence,100-claimFee);
      assert.equal(claimed.players[0].capital,16);
      assert.equal(expanded.players[0].influence,100-charterFee);
      assert.ok(cityProfilePage(expanded,0,city.id,'history').includes(charterFee+' influence'));
      assert.ok(translate(expanded.log.at(-1).text,'zh-CN').includes(charterFee+' 点影响力'));
    }
  }
  player.influence=0;
  const locked=panel(state,'zh-CN');
  assert.match(locked.cards.find(c=>c.id==='claim').reason,/需要 30 .*影响力/);
  assert.match(locked.cards.find(c=>c.id==='border').reason,/需要 60 .*影响力/);
  assert.match(influencePanelHtml(locked,'zh-CN'),/data-issue="claim" disabled/);
});

test('the bilingual city quote explains repeat spending and the actual price fits the city balance',()=>{
  const start=opening(),s=applyAction(start,0,{type:'found',unit:start.units[0].id});
  const city=s.cities[0];
  s.players[0].influence=90;
  city.borderPurchases=2;
  const en=panel(s).cards.find(card=>card.id==='border').selected;
  const zh=panel(s,'zh-CN').cards.find(card=>card.id==='border').selected;
  assert.equal(en.cost,18);
  assert.equal(zh.cost,en.cost);
  assert.match(en.detail,/12 base \+ 6 for prior purchases/);
  assert.match(zh.detail,/基础 12 \+ 此前购地 6/);
  assert.equal(applyAction(s,0,en.action).players[0].influence,72);
});
