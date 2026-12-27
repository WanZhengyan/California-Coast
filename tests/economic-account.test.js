import test from 'node:test';
import assert from 'node:assert/strict';
import {BUILDINGS,UNIT_TYPES,applyAction,campaignView,createGame,getCityYield,getMap,getProductionOptions,getStats} from '../docs/rules.js';
import {getEconomicAccount,playerEconomicAccount} from '../docs/economic-account.js';
import {economicBreakdown,economicSummary,retirementForecast} from '../docs/economic-account-ui.js';
import {galleryGame} from '../lib/room-gallery.js';
import {createClassicGame} from './classic-game.js';

function buy(game,seat,city,item){
  const quote=getProductionOptions(game,city.id).find(option=>option.item===item);
  return applyAction(game,seat,{type:'buyProduction',item,city:city.id,gold:quote.gold,expected:city.productionRevision || 0});
}
const account=(game,seat=0)=>getEconomicAccount(game,seat);
const close=(number,expected)=>assert.ok(Math.abs(number-expected)<0.00001,`${number} versus ${expected}`);

test('settling converts a founder into the center and a resident; buying, training and retiring use current installed cost',()=>{
  let game=createGame(['A','B'],'la',{seed:42});
  const seat=game.turn,founder=game.units.find(u=>u.seat===seat && u.type==='settler');
  const initial=account(game,seat);assert.equal(initial.value,14);assert.equal(initial.output,0);
  game=applyAction(game,seat,{type:'found',unit:founder.id});
  let city=game.cities[0];
  assert.equal(account(game,seat).value,14);assert.equal(account(game,seat).assets.centers,12);
  game.players[seat].capital=500;
  game=buy(game,seat,city,'granary');
  const built=account(game,seat);
  assert.equal(built.value,14+BUILDINGS.granary.required);assert.ok(built.output>0);
  city=game.cities[0];game=buy(game,seat,city,'scout');
  assert.equal(account(game,seat).value-built.value,UNIT_TYPES.scout.required);
  const scout=game.units.find(u=>u.type==='scout' && u.seat===seat);
  game=applyAction(game,seat,{type:'retireUnit',unit:scout.id,expectedType:'scout'});
  assert.equal(account(game,seat).value,built.value);
  city=game.cities[0];game=applyAction(game,seat,{type:'produce',city:city.id,item:'scout'});
  const partial=game.cities[0];partial.queue.progress=partial.queue.required-1;partial.parkedProduction={monument:8};partial.food=100;
  assert.equal(account(game,seat).value,built.value);
  game=applyAction(game,seat,{type:'end'});
  assert.equal(account(game,seat).assets.units,UNIT_TYPES.scout.required);
  assert.equal(account(game,seat).assets.residents,4);assert.equal(account(game,seat).assets.buildings,BUILDINGS.granary.required);
});

test('historic facilities, wonders, and finite builder labor each count once, and commodity sales remove their fixed stock value',()=>{
  let game=createClassicGame(['A','B']),city=game.cities[0];
  const parcels=Object.keys(game.board).filter(id=>game.board[id].owner===0 && id!==city.tile);
  city.buildings=['workshop','ucla','walls'];city.buildingSites={workshop:parcels[0],walls:city.tile};
  Object.assign(game.board[parcels[0]],{facility:'workshop',facilityCity:city.id});
  Object.assign(game.board[parcels[1]],{wonder:'ucla',wonderCity:city.id});
  city.charter='machinists';city.atlasCopies=1;city.wagonDepot=true;
  game.players[0].stockpile={grain:2,iron:4};
  const second={...city,id:'second',tile:'7,6',name:'West',buildings:[],buildingSites:{},charter:null,atlasCopies:0,wagonDepot:false};game.cities.push(second);
  game.players[0].wagonRoads=[JSON.stringify([city.id,'second']),JSON.stringify([city.id,game.cities[1].id])];
  const worker={...game.units.find(u=>u.seat===0),type:'builder',id:'worker',charges:2};game.units=[worker];
  const old=account(game);assert.equal(old.assets.units,6);assert.equal(old.assets.depots,6);assert.equal(old.assets.roads,4);assert.equal(old.assets.records,6);assert.equal(old.assets.goods,5);
  assert.equal(old.assets.buildings,BUILDINGS.workshop.required+BUILDINGS.ucla.required+BUILDINGS.walls.required);
  Object.assign(game.board[parcels[0]],{improvement:'farm'});worker.charges--;game.board[city.tile].level=3;
  const converted=account(game);assert.equal(converted.assets.units,3);assert.equal(converted.assets.improvements,3);assert.equal(converted.value-old.value,4);
  game.board[parcels[0]].pillaged=true;assert.equal(account(game).assets.improvements,0);
  const before=account(game),treasury=game.players[0].capital;
  game=applyAction(game,0,{type:'shipment',market:'sell',resource:'iron'});
  close(before.value-account(game).value,5/3);assert.equal(game.players[0].capital,treasury+5);
});

test('a capture transfers completed city assets and destroys the garrison stock on the defeated seat',()=>{
  let game=createClassicGame(['A','B']);const target=game.cities[1],map=getMap(game);
  target.hp=0;target.buildings=['academy'];target.population=3;
  const near=map.neighbors(target.tile).find(id=>!['ocean','mountains'].includes(map.byId[id].terrain));
  const attacker=game.units.find(u=>u.seat===0 && u.type==='melee');attacker.tile=near;
  const guard=game.units.find(u=>u.seat===1 && u.type==='melee');guard.tile=target.tile;guard.hp=10;game.units=[attacker,guard];
  const own=account(game),their=account(game,1);
  game=applyAction(game,0,{type:'attack',unit:attacker.id,tile:target.tile});
  game=applyAction(game,0,{type:'resolveCapture',city:target.id,item:'keep'});
  const won=account(game),lost=account(game,1);
  assert.equal(won.assets.centers-own.assets.centers,12);assert.equal(won.assets.residents-own.assets.residents,2);
  assert.equal(won.assets.buildings-own.assets.buildings,BUILDINGS.academy.required);
  assert.equal(their.assets.units-lost.assets.units,UNIT_TYPES.melee.required);
  assert.equal(lost.assets.centers,0);
});

test('gross output adds per-city food and production, civilization harvests and gold before upkeep once, while accounts stay private',()=>{
  const game=createClassicGame(['A','B']);const city=game.cities[0];city.buildings.push('academy','shop','printingHouse','barracks');
  game.players[0].stockpile={iron:5};game.players[0].policy='grants';city.queue={item:'melee',progress:0,required:10};
  const stats=getStats(game,0),yieldNow=getCityYield(game,city.id),own=account(game),view=campaignView(game,0),rival=campaignView(game,1);
  assert.ok(stats.unitMaintenance>0);
  assert.deepEqual(own.flow,{food:yieldNow.food,production:yieldNow.production,science:stats.scienceIncome,culture:stats.cultureIncome,gold:stats.grossCapitalIncome});
  close(own.output,yieldNow.food+yieldNow.production+stats.scienceIncome+stats.cultureIncome+(stats.capitalIncome+stats.unitMaintenance)/3);
  assert.deepEqual(account(view),own);assert.strictEqual(playerEconomicAccount(view,0),playerEconomicAccount(view,0));
  assert.equal(account(rival),null);assert.equal(account(galleryGame(game,[0])),null);assert.equal(view.intel.grossGoldIncome,stats.grossCapitalIncome);
  delete view.intel.grossGoldIncome;delete view.intel.councilIncome;
  assert.deepEqual(account(view).flow,own.flow);
  for(const lang of ['en','zh-CN']){
    const content=economicBreakdown(own,lang,s=>String(s));
    assert.ok(content.includes(lang==='en'?'Civilization assets':'文明资产'));
    assert.ok(content.includes(lang==='en'?'Gross output per turn':'每回合经济总产出'));
    assert.ok(content.includes(lang==='en'?'Food harvest':'粮食收成'));assert.ok(content.includes('5⁄6'));
    assert.ok(economicSummary(own,lang).includes('data-act="economy"'));
  }
});

test('account separates output points from net gold and previews unpaid bills without settling them',()=>{
  for(const deficit of [false,true]){
    const game=createClassicGame(['A','B']);
    const player=game.players[0];
    player.capital=deficit?0:1248;
    player.maintenanceArrears=2.125;
    if(deficit){
      const unit=game.units.find(u=>u.type==='melee' && u.seat===0);
      for(const tile of Object.keys(game.board).slice(0,5))game.units.push({...unit,id:'extra'+tile,tile,type:'armor'});
    }
    const stats=getStats(game,0),own=account(game);
    assert.equal(stats.capitalIncome<0,deficit);
    const treasury=Object.freeze({capital:player.capital,maintenanceArrears:player.maintenanceArrears,
      income:stats.capitalIncome,upkeep:stats.unitMaintenance});
    const actual=applyAction(game,0,{type:'end'}).players[0];
    const fmt=n=>n.toLocaleString('en-US');
    for(const lang of ['en','zh-CN']){
      const zh=lang==='zh-CN';
      const html=economicBreakdown(own,lang,String,treasury).split('</section>')[0];
      assert.ok(html.includes(zh?'每回合总产出':'Gross output / turn'));
      assert.ok(html.includes((zh?'每回合金币净收入':'Net gold / turn')+'</dt><dd>'+(deficit?'':'+')+fmt(stats.capitalIncome)+'</dd>'));
      assert.ok(html.includes('<strong>'+fmt(actual.capital)+'</strong>'));
      assert.ok(html.includes('2.125'+(zh?' 欠费':' owed')));
      assert.equal(html.includes(zh?'仍欠 ':'Still owed '),deficit);
      if(deficit)assert.ok(html.includes((zh?'仍欠 ':'Still owed ')+fmt(actual.maintenanceArrears)));
      assert.ok(!economicBreakdown(null,lang,String,treasury).includes('economy-overview'));
    }
  }
});

test('maintenance shortcut covers current and projected arrears without exposing another seat',()=>{
  const state=createClassicGame(['A','B']),view=campaignView(state,0);
  const own=playerEconomicAccount(view,0);
  for(const lang of ['en','zh-CN']){
    for(const [capital,maintenanceArrears,income,show] of [
      [2,0,-2,false], [1,0,-2,true], [10,1,3,true], [0,2,1,true], [0,0,1,false]
    ]){
      const quote={capital,maintenanceArrears,income,upkeep:own.flow.gold-income};
      const html=economicBreakdown(own,lang,String,quote);
      assert.equal(html.includes('data-act="view-upkeep"'),show);
      if(show)assert.ok(html.includes(lang==='en'?'Upkeep':'维护费'));
      assert.ok(!economicBreakdown(playerEconomicAccount(view,1),lang,String,quote).includes('view-upkeep'));
    }
  }
});

test('retirement review matches both harvests without changing the saved treasury',()=>{
  for(const type of ['melee','armor']){
    const game=createClassicGame(['A','B']);
    const unit=game.units.find(u=>u.seat===0 && u.type==='melee');
    unit.type=type;
    const income=getStats(game,0).capitalIncome;
    const order={type:'retireUnit',unit:unit.id,expectedType:type};
    const saving=getStats(applyAction(game,0,order),0).capitalIncome-income;
    assert.equal(saving,type==='armor'?6:1);
    for(const debt of [0,income+saving,income+saving+0.125]){
      const player=game.players[0];
      Object.assign(player,{capital:debt?0:1248,maintenanceArrears:debt});
      const treasury=Object.freeze({...player});
      const results=[game,applyAction(game,0,order)].map(s=>applyAction(s,0,{type:'end'}).players[0]);
      for(const lang of ['en','zh-CN']){
        const html=retirementForecast(treasury,income,saving,lang);
        const values=[...html.matchAll(/<dd[^>]*>([^<]+)<\/dd>/g)].map(m=>m[1]);
        const zh=lang==='zh-CN';
        assert.deepEqual(values,results.map(p=>p.maintenanceArrears?
          p.maintenanceArrears.toLocaleString('en-US')+(zh?' 金币未还':' gold owed'):
          (debt?(zh?'已还清 · ':'Paid up · '):'')+p.capital.toLocaleString('en-US')+(zh?' 金币':' gold')));
        assert.equal(html.includes(zh?'无法招募':'block recruitment'),Boolean(results[0].maintenanceArrears));
      }
    }
  }
});
