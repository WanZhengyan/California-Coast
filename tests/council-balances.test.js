import test from 'node:test';
import assert from 'node:assert/strict';
import {readFileSync} from 'node:fs';
import {applyAction,campaignView,createGame,getStats} from '../docs/rules.js';
import {councilBalance} from '../docs/council.js';
import {galleryGame} from '../lib/room-gallery.js';

test('the toolbar shows balances and the actual seat-specific harvest, including city and policy bonuses',()=>{
  let game=createGame(['Researcher','Curator'],'la',{seed:45,researchPace:2});
  const seat=game.turn,other=1-seat;
  const account=(state,who,resource,lang='en')=>councilBalance({state,seat:who},getStats(state,who),resource,lang);
  for(const resource of ['science','culture']){
    const start=account(campaignView(game,seat),seat,resource);
    assert.deepEqual([start.balance,start.signed],[0,'+0']);
  }
  game=applyAction(game,seat,{type:'found',unit:game.units.find(u=>u.seat===seat && u.type==='settler').id});
  const city=game.cities.find(c=>c.seat===seat);
  city.buildings.push('academy','laboratory','printingHouse');
  Object.assign(game.players[seat],{science:8,culture:6,policy:'grants'});
  Object.assign(game.players[other],{science:91,culture:54});
  const owner=campaignView(game,seat),rival=campaignView(game,other),gallery=galleryGame(game,[seat]);
  const next=applyAction(game,seat,{type:'end'}),deposit=next.players[seat];
  assert.equal(account(owner,seat,'science').balance,8);
  assert.equal(account(owner,seat,'culture').balance,6);
  assert.equal(account(rival,other,'science').balance,91);
  assert.equal(account(rival,other,'culture').balance,54);
  for(const resource of ['science','culture']){
    const rate=deposit[resource]-game.players[seat][resource];
    const balance=account(owner,seat,resource);
    assert.ok(rate>0);
    assert.equal(balance.signed,'+'+rate);
    assert.match(balance.summary,new RegExp('\\+'+rate+' per turn'));
    assert.ok(account(owner,seat,resource,'zh-CN').summary.includes('每回合 +'+rate));
    assert.equal(rival.players[seat][resource],undefined);
    assert.equal(gallery.players[seat][resource],undefined);
    assert.equal(councilBalance({state:owner,seat:other},{},resource,'en'),null);
    assert.equal(councilBalance({state:gallery,spectating:true,seat:0},{},resource,'en'),null);
  }
  const legacy=structuredClone(owner);
  delete legacy.intel.councilIncome;
  assert.equal(account(legacy,seat,'science').rate,getStats(legacy,seat).scienceIncome);
});

test('the two resource shortcuts live next to gold and point to the correct council',()=>{
  const html=readFileSync(new URL('../docs/game.html',import.meta.url),'utf8');
  const resources=html.slice(html.indexOf('class="resources"'),html.indexOf('id="influence-open"'));
  const ids=['gold','research-total','science-balance','science-rate','civics-total','culture-balance','culture-rate'];
  for(let i=0;i<ids.length;i++){
    const pos=resources.indexOf('id="'+ids[i]+'"');
    assert.ok(pos>=0 && (!i || pos>resources.indexOf('id="'+ids[i-1]+'"')),ids[i]);
  }
  assert.equal((resources.match(/aria-controls="research-modal"/g)||[]).length,2);
});
