import test from 'node:test';
import assert from 'node:assert/strict';
import {markBotPlayback,remainingBotDelay} from '../lib/room-pacing.js';
import {galleryGame} from '../lib/room-gallery.js';
import {roomFixture} from './room-fixture.js';
import {createGame,getProductionOptions} from '../docs/rules.js';
import {applyCityOrderBatch,groupCityWork} from '../docs/apply-city-order-batch.js';
import {isCityManagementOrder,MAX_CITY_BATCH} from '../docs/city-order-batch.js';

const receipt=n=>n.toString(16).padStart(32,'0');
const made=(city,item='granary')=>({type:'produce',city:city.id,item});
const envelope=orders=>({type:'cityOrders',orders});
function map() {
  const g=createGame([{bot:true},{bot:true},{bot:true}],'la',{seed:624101,difficulty:'normal',mapSize:'large',teams:[0,0,1],simultaneousTeams:true});
  for(const p of g.players){p.bot=false;p.capital=90;}
  return g;
}

async function table(t,{mixed=false}={}) {
  t.mock.timers.enable({apis:['Date'],now:Date.UTC(2026,0,1)});
  const f=roomFixture(t),configs=[{kind:'agent',team:0},{kind:mixed?'human':'agent',team:0},{kind:'agent',team:1}];
  const host=await f.call('POST',{op:'create',hostRole:'spectator',name:'Gallery',spectatorSeats:[true,false],seats:configs},null,201);
  const code=host.room.code,players=[];
  for(const [i,c] of configs.entries())players.push(await f.call('POST',{op:'join',code,name:'Player '+i,...(c.kind==='agent'&&{controller:'agent'})}));
  await f.launch(code,host.token);
  const game=map();
  f.sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?').run(JSON.stringify(game),code);
  t.mock.timers.tick(5000);
  const get=async token=>(await f.call('GET',{code},token)).room;
  const send=async (room,seat,action,id,status=200)=>f.call('POST',{op:'action',code,revision:room.revision,orderKey:room.game?.teamPhase?.orderKey,
    ...(id!==undefined && {actionId:receipt(id)}),action},players[seat].token,status);
  return {f,code,players,game,get,send,host};
}

test('all-or-nothing economic drafts validate funds, original city revision, ownership, sites and protected orders',()=>{
  const game=map(),cities=game.cities.filter(c=>c.seat===0),[a,b]=cities;
  const buy=c=>({type:'buyProduction',city:c.id,item:'granary',gold:getProductionOptions(game,c.id).find(o=>o.item==='granary').gold,expected:c.productionRevision || 0});
  const [x,y]=cities.map(buy);game.players[0].capital=x.gold;
  assert.throws(()=>applyCityOrderBatch(game,0,[x,y]),/gold/i);
  assert.ok(!a.buildings.includes('granary'));
  assert.equal(game.players[0].capital,x.gold);
  for(const illegal of [made(a),made(game.cities.find(c=>c.seat===1)),{...made(b),site:'99,99'},
      {...made(b),type:'switchProduction',expected:123},made(b,'orbitalSurvey'),made(b,'californiaAqueduct'),made(b,'ballonaBoardwalk'),made(b,'harbor'),
      {type:'move',unit:'u1',tile:b.tile},{type:'cityBattery',city:b.id,tile:b.tile},{type:'attack',unit:'u1',tile:b.tile},{type:'end'},
      {...buy(b),item:'melee'},{type:'cityOrders',orders:[]} ]){
    assert.throws(()=>applyCityOrderBatch(game,0,[x,illegal]));
    assert.equal(game.players[0].capital,x.gold);
    assert.ok(!a.buildings.includes('granary'));
  }
  assert.throws(()=>applyCityOrderBatch(game,0,[made(a)]));
  assert.throws(()=>applyCityOrderBatch(game,0,Array(MAX_CITY_BATCH+1).fill(made(a))));
  assert.equal(isCityManagementOrder(game,0,made(b,'walls')),true);
  assert.equal(isCityManagementOrder(game,0,made(b,'barracks')),true);
  assert.equal(isCityManagementOrder(game,0,made(b,'melee')),true);
  assert.equal(isCityManagementOrder(game,0,made(b,'cutter')),true);
  assert.equal(isCityManagementOrder(game,0,{...buy(b),item:'walls'}),false);
  b.queue={item:'hollywoodBowl',grant:10};
  assert.equal(isCityManagementOrder(game,0,{...made(b),type:'switchProduction'}),false);
  b.queue=null;game.players[0].capital=x.gold+y.gold;
  const next=applyCityOrderBatch(game,0,[x,y]);
  assert.equal(next.players[0].capital,0);
  assert.equal(next.cities.filter(c=>c.buildings.includes('granary')).length,2);
  const announcements=next.log.filter(e=>e.cityBatch);
  assert.deepEqual(announcements.map(e=>[e.type,e.city]),[['complete',a.id],['complete',b.id]]);
  assert.equal(new Set(announcements.map(e=>e.cityBatch)).size,1);
});

test('watched agent commits one revision/receipt and one 4-second hold; retries, team races and forged military batches cannot skip it',async t=>{
  const {f,players,game,get,send,host,code}=await table(t);
  const [a,b,c]=game.cities.filter(x=>x.seat===0);
  const initial=await get(players[0].token),ally=await get(players[1].token);
  assert.equal(initial.cityOrderLimit,8);
  assert.equal((await get(host.token)).cityOrderLimit,undefined);
  const group=envelope([made(a),made(b,'melee')]);
  await send(initial,0,group,undefined,400);
  const first=(await send(initial,0,group,1)).room;
  assert.equal(first.revision,initial.revision+1);
  assert.equal(first.turnDelayMs,4000);
  assert.ok(first.orderReceipts.includes(receipt(1)));
  await send(initial,0,group,1,409);
  const gallery=await get(host.token);
  assert.equal(gallery.botDelayMs,4000);
  assert.equal(gallery.orderReceipts,undefined);
  assert.equal(gallery.game.cityOrderSequence,undefined);
  const rival=await get(players[2].token);
  assert.ok(!rival.game.log.some(event=>event.cityBatch));
  assert.equal(rival.game.cityOrderSequence,undefined);
  const publicRows=gallery.game.log.filter(e=>e.cityBatch);
  assert.deepEqual(publicRows.map(e=>e.city),[a.id,b.id]);
  assert.ok(publicRows.every(e=>e.type==='produce' && !e.cityBatch.includes(receipt(1))));
  const allyCities=game.cities.filter(x=>x.seat===1);
  await send(ally,1,envelope(allyCities.slice(0,2).map(c=>made(c))),2,409);
  const blocked=await send(first,0,made(c),3,429);
  assert.equal(blocked.retryAfterMs,4000);
  t.mock.timers.tick(4000);
  const latest=await get(players[0].token);
  const military={type:'cityBattery',city:c.id,tile:b.tile};
  await send(latest,0,envelope([made(c),military]),4,422);
  assert.equal((await get(players[0].token)).revision,latest.revision);
  const fresh=await get(players[0].token);
  const proceed=(await send(fresh,0,made(c),5)).room;
  assert.equal(proceed.turnDelayMs,4000);
  assert.equal(proceed.game.log.findLast(e=>e.type==='produce').cityBatch,undefined);
  const snapshot=f.sqlite.prepare('SELECT game FROM game_rooms WHERE code=?').get(code);
  const almostDone=JSON.parse(snapshot.game);
  const projects=almostDone.cities.filter(x=>x.seat===0 && x.queue);
  assert.equal(projects.length,3);
  for(const city of projects)city.queue.progress=city.queue.required-1;
  f.sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?').run(JSON.stringify(almostDone),code);
  t.mock.timers.tick(4000);
  const ready=(await send(proceed,0,{type:'end'},6)).room;
  assert.equal(ready.turnDelayMs,0);
  assert.ok(!ready.game.log.some(event=>event.type==='complete'));
  const lastAlly=await get(players[1].token);
  const harvested=(await send(lastAlly,1,{type:'end'},7)).room;
  assert.equal(harvested.turnDelayMs,4000);
  const record=(await get(host.token)).game.log.filter(e=>e.type==='complete');
  assert.deepEqual(record.map(e=>e.city),projects.map(c=>c.id));
  assert.equal(new Set(record.map(e=>e.cityBatch)).size,1);
  assert.ok(record[0].cityBatch && record[0].cityBatch!==publicRows[0].cityBatch);
});

test('without a living audience the group has zero dwell; a human seat cannot use the agent envelope',async t=>{
  const {players,game,get,send}=await table(t,{mixed:true});
  t.mock.timers.tick(31000);
  const ally=await get(players[1].token);
  const allyOrders=game.cities.filter(c=>c.seat===1).slice(0,2).map(c=>made(c));
  assert.equal(ally.cityOrderLimit,undefined);
  await send(ally,1,envelope(allyOrders),6,403);
  const initial=await get(players[0].token);
  const orders=game.cities.filter(c=>c.seat===0).slice(0,2).map(c=>made(c));
  const next=(await send(initial,0,envelope(orders),7)).room;
  assert.equal(next.turnDelayMs,0);
  assert.equal(next.revision,initial.revision+1);
});

test('separate combat, movement, special commissions and wild battles break harvest groups at every speed',()=>{
  const game=map(),[a,b]=game.cities;
  const complete=(city,item='melee')=>({round:1,seat:0,city:city.id,tile:city.tile,type:'complete',item});
  for(const cut of [{type:'attack',tile:a.tile},{type:'move',tile:a.tile},complete(a,'hollywoodBowl'),{type:'barbarian',tile:a.tile}]){
    const log=[complete(a),complete(b,'workboat'),cut,complete(a,'granary'),complete(b)];
    const previous={...game,log:[]},next=groupCityWork(previous,{...game,log},0);
    assert.ok(next.log[0].cityBatch && next.log[3].cityBatch);
    assert.equal(next.log[0].cityBatch,next.log[1].cityBatch);
    assert.equal(next.log[3].cityBatch,next.log[4].cityBatch);
    assert.notEqual(next.log[3].cityBatch,next.log[0].cityBatch);
    assert.equal(next.log[2].cityBatch,undefined);
    assert.equal(log[0].cityBatch,undefined);
    for(const speed of [1,2,4,8,16,32]){
      const room={game:next,members:[{bot:true,watchSpeed:speed,audienceUntil:30000,spectators:[{enabled:true,hash:'viewer'}]},{bot:true}]};
      markBotPlayback(room,previous,100);
      const middle=cut.type==='barbarian'?0:cut.type==='move'?3000:4000;
      assert.equal(remainingBotDelay(room,100),Math.ceil((8000+middle)/speed));
    }
  }
  const first=complete(a),onlyPrivate={round:1,type:'focus',city:b.id,seat:0};
  const state=groupCityWork({...game,log:[]},{...game,log:[first,onlyPrivate]},0);
  assert.equal(state.log[0].cityBatch,undefined);
  assert.equal(state.cityOrderSequence,undefined);
  assert.deepEqual(galleryGame(state,[0]).log.map(e=>e.type),['complete']);
});
