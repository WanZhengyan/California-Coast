import test from 'node:test';
import assert from 'node:assert/strict';
import {cityTransferText,cityLossTracker} from '../docs/city-events.js';
import {applyAction,campaignView,createGame,getMap,FACTIONS} from '../docs/rules.js';

const players=[{faction:0},{faction:1},{faction:2}];
const first={type:'capture',round:40,city:'c35',cityName:'Echo Park',from:1,seat:0};
const second={...first,round:44,from:0,seat:1};
const third={...first,round:48};
const view={players,cities:[],log:[first,second,third]};

test('same city changing hands gives a different message to each participant and to observers',()=>{
  assert.equal(cityTransferText(view,first,0),'You captured Echo Park.');
  assert.equal(cityTransferText(view,second,0),'You lost Echo Park to Pacific Union.');
  assert.equal(cityTransferText(view,third,0),'You recaptured Echo Park.');
  assert.equal(cityTransferText(view,first,1,'zh-CN','回声公园'),'你失去了回声公园，加州共和国已接管该城。');
  assert.equal(cityTransferText(view,second,1,'zh-CN','回声公园'),'你夺回了回声公园。');
  assert.equal(cityTransferText(view,first,0,'zh-CN','海岛 A'),'你攻占了海岛 A。');
  assert.equal(cityTransferText(view,first,null),'California Republic captured Echo Park from Pacific Union.');
  assert.equal(cityTransferText(view,first,2,'zh-CN','回声公园'),'加州共和国攻占了太平洋联盟的回声公园。');
  assert.equal(cityTransferText({...view,log:[third]},third,0),'You captured Echo Park.');
  assert.equal(cityTransferText(view,{...first,type:'attack'},0),null);
  assert.equal(cityTransferText(view,{...first,from:undefined},0),null);
});

test('a loss between polls is announced just once with the remembered capital, even after sight ends',()=>{
  const tracker=cityLossTracker(),city={id:'c35',originalSeat:0};
  assert.deepEqual(tracker.update({...view,cities:[city],log:[first]},0,'solo'),[]);
  const later={...view,log:[first,second,{type:'end',seat:1,round:44}]};
  assert.deepEqual(tracker.update(later,0,'solo'),[second]);
  assert.equal(cityTransferText(later,second,0,'en',undefined,tracker),'You lost Echo Park (your capital) to Pacific Union.');
  assert.deepEqual(tracker.update(structuredClone(later),0,'solo'),[]);
  assert.deepEqual(tracker.update(later,1,'solo'),[]);
  assert.equal(tracker.capitalId,undefined);
  assert.deepEqual(tracker.update(later,0,'new game'),[]);
  assert.equal(tracker.capitalId,undefined);
});

test('the next counterattack is still a recapture when the earlier loss has scrolled out of the log',()=>{
  const tracker=cityLossTracker();
  tracker.update({...view,log:[first,second]},0,'G06');
  const later={...view,log:[third]};
  tracker.update(later,0,'G06');
  assert.equal(cityTransferText(later,third,0,'en',undefined,tracker),'You recaptured Echo Park.');
  assert.equal(cityTransferText(view,first,0,'en',undefined,tracker),'You captured Echo Park.');
  tracker.update(later,0,'G12');
  assert.equal(cityTransferText(later,third,0,'en',undefined,tracker),'You captured Echo Park.');
});

for(const choice of ['keep','raze'])test('seat logs reflect '+choice+' only on resolution without altering the authoritative log or revealing a hidden city',()=>{
  let game=createGame(['A','B','C'],'la',{seed:39,mapSize:'large',victoryMode:'science'});
  for(let seat=0;seat<3;seat++){
    const u=game.units.find(u=>u.seat===seat);
    if(seat===1)u.tile='5,12';
    game=applyAction(game,seat,{type:'found',unit:u.id});
    game=applyAction(game,seat,{type:'end'});
  }
  const city=game.cities.find(c=>c.seat===1),map=getMap(game);
  city.hp=1;city.name='Valley Gate';
  const tile=map.neighbors(city.tile).find(t=>!['mountains','ocean'].includes(map.byId[t].terrain));
  game.units.push({id:'legion',type:'melee',seat:0,tile,hp:100,maxHp:100,moves:2,maxMoves:2});
  game=applyAction(game,0,{type:'attack',unit:'legion',tile:city.tile});
  assert.equal(campaignView(game,1).log.some(e=>e.type==='capture'||e.type==='raze'),false);
  game=applyAction(game,0,{type:'resolveCapture',city:city.id,item:choice});
  const eventType=choice==='keep'?'capture':'raze';
  const journal=JSON.stringify(game.log);
  const read=seat=>campaignView(game,seat).log.find(e=>e.type===eventType);
  const attacker=read(0),defender=read(1);
  assert.equal(attacker.text,choice==='keep'?'You captured Valley Gate.':'You razed Valley Gate.');
  assert.ok(defender.text.startsWith('You lost Valley Gate'));
  assert.ok(defender.text.includes(FACTIONS[game.players[0].faction].name));
  assert.equal(defender.text.includes('razed'),choice==='raze');
  assert.equal(read(2),undefined);
  assert.equal(JSON.stringify(game.log),journal);
  assert.equal(Object.hasOwn(defender,'audience'),false);
});
