import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,campaignView,createGame,getMap,getWorkingCity} from '../docs/rules.js';
import {offlineInstallationRows,tileEconomy,tileEconomyMarkup,tileEconomyRows} from '../docs/tile-economy-ui.js';
import {cityRepairs,repairChoices,repairOrderFromControl,siteEventText} from '../docs/site-orders-ui.js';
import {mapFeatureText,mapIdentification} from '../docs/map-identification.js';
import {atlasSites} from '../docs/atlas-sites.js';
import {galleryGame} from '../lib/room-gallery.js';

function orchard() {
  let s=createGame(['Grower','Trader'],'la',{seed:51});s=applyAction(s,0,{type:'found',unit:s.units[0].id});
  const city=s.cities[0],map=getMap(s);
  const tile=map.neighbors(city.tile).find(id=>s.board[id].owner===0 && !['mountains','ocean'].includes(map.byId[id].terrain) && !s.board[id].naturalWonder && getWorkingCity(s,id)?.id===city.id);
  assert.ok(tile);
  s.board[tile]={...s.board[tile],resource:'citrus',improvement:null};
  return {s,city,tile};
}
test('a surveyed plot quotes matching improvement and working-city marginal yields before construction, while operating, and when pillaged',()=>{
  const {s,city,tile}=orchard();
  const read=game=>tileEconomy(campaignView(game,0),tile,0);
  const before=read(s);
  assert.deepEqual([before.item,before.resource,before.output.food,before.canSupply],['orchard','citrus',3,false]);
  assert.ok(before.work); assert.equal(before.city.id,city.id);
  s.players[0].technologies.push('agriculturalScience');
  assert.equal(read(s).output.food,4);
  s.board[tile].improvement='orchard';
  assert.equal(read(s).canSupply,true);
  s.board[tile].pillaged=true;
  const view=campaignView(s,0),damaged=tileEconomy(view,tile,0);
  assert.equal(damaged.damaged,true);assert.equal(damaged.canSupply,false);
  const rows=tileEconomyRows(view,tile,0,'zh-CN');
  assert.match(tileEconomyMarkup(rows),/修复后每次收获.*\+4 食物.*库存 \+1/s);
  assert.match(tileEconomyMarkup(rows),/修复前为 0/);
});
test('gallery and rival see physical damage and base resource possibilities, without foreign city production, workers or repair quotes',()=>{
  const {s,city,tile}=orchard();city.buildings=['workshop'];city.buildingSites={workshop:tile};
  s.board[tile].facility='workshop';s.board[tile].pillaged=true;
  const gallery=galleryGame(s,[]),map=getMap(gallery);
  assert.equal(tileEconomy(gallery,tile,null).scope,'base');
  const labels=mapIdentification(gallery,map.byId[tile]).features;
  assert.ok(labels.some(f=>mapFeatureText(f,'en')==='Workshop (pillaged)'));
  const drawn=atlasSites(gallery.board,gallery.cities,new Map(map.tiles.map(t=>[t.id,t])));
  assert.equal(drawn.get(tile).pillaged,true);
  const hidden=campaignView(s,1);hidden.intel.visible=hidden.intel.visible.filter(id=>id!==tile);
  assert.equal(tileEconomy(hidden,tile,1),null);
  assert.deepEqual(cityRepairs(hidden,city),[]);
});
test('each repair choice quotes remaining work and purchase, preserves the site and rejects stale prices and unauthorized players',()=>{
  const {s,city,tile}=orchard();s.board[tile].improvement='orchard';s.board[tile].pillaged=true;s.players[0].capital=100;
  city.queue={item:'melee',required:8,progress:2};
  const view=campaignView(s,0),current=view.cities.find(c=>c.id===city.id),rows=cityRepairs(view,current),row=rows.find(r=>r.tile===tile);
  assert.ok(row.canBuy && row.canProduce && row.replaces);
  assert.match(repairChoices(current,rows,'zh-CN'),/切换至修复/);
  const data={repairOrder:'repairSite',city:current.id,tile,price:String(row.required),revision:String(current.productionRevision||0)};
  const order=repairOrderFromControl(view,0,data);assert.equal(order.replace,true);assert.equal(order.tile,tile);
  assert.equal(repairOrderFromControl(view,0,{...data,price:'999'}),null);
  assert.equal(repairOrderFromControl(view,1,data),null);
  const queued=applyAction(s,0,order);
  assert.equal(queued.cities.find(c=>c.id===city.id).queue.site,tile);
  const v=campaignView(queued,0),c=v.cities.find(c=>c.id===city.id),next=cityRepairs(v,c);
  assert.match(repairChoices(c,next,'en'),/Repair in progress/);
  const buy=repairOrderFromControl(v,0,{repairOrder:'buyRepair',city:c.id,tile,price:String(next[0].gold),revision:String(c.productionRevision)});
  const finished=applyAction(queued,0,buy);
  assert.ok(!finished.board[tile].pillaged);
  assert.match(siteEventText(finished,finished.log.findLast(e=>e.type==='buyRepair'),'zh-CN'),/已用金币修复/);
});

test('a disabled municipal building quotes the private income restored, including actual city and council effects',()=>{
  const {s,city,tile}=orchard();
  city.buildings=['academy'];city.buildingSites={academy:tile};city.damagedBuildings={academy:tile};
  s.board[tile]={...s.board[tile],facility:'academy',facilityCity:city.id,resource:null,pillaged:true};
  const v=campaignView(s,0), rows=offlineInstallationRows(v,tile,0,'en');
  assert.ok(rows.some(r=>r.label==='Per-turn gain from repair' && /science/.test(r.value)));
  assert.deepEqual(offlineInstallationRows(v,tile,1,'en'),[]);
  assert.deepEqual(offlineInstallationRows(galleryGame(s,[]),tile,null,'en'),[]);
});

test('a bare friendly plot can preview an ordinary improvement separately from its citizen job',()=>{
  const {s,tile}=orchard();
  delete s.board[tile].resource;
  const plot=tileEconomy(campaignView(s,0),tile,0);
  assert.ok(plot && ['farm','mine'].includes(plot.item));
  assert.ok(plot.work);
  assert.ok(plot.output.food===2 || plot.output.production===2);
});
