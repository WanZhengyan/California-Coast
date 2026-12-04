import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,campaignView,createGame,getCityYield,getMap,getProductionOptions,getProjectSites,getStats,migrateGame} from '../docs/rules.js';

function founding(map,seed){
  let game=createGame(['West','East'],map,{seed,victoryMode:'conquest'});
  for(const seat of [0,1]){
    const unit=game.units.find(u=>u.seat===seat && u.type==='settler');
    game=applyAction(game,seat,{type:'found',unit:unit.id});
    game=applyAction(game,seat,{type:'end'});
  }
  return game;
}
function round(game){
  return applyAction(applyAction(game,0,{type:'end'}),1,{type:'end'});
}
const offer=(game,city,item)=>getProductionOptions(game,city).find(row=>row.item===item);

for(const [item,track,path,production,fee,yields] of [
  ['liveOakGrove','civic',['publicWorks'],16,3,{food:1,culture:1}],
  ['poppyReserve','civic',['publicWorks','irrigationDistricts'],18,3,{food:2,culture:1}],
  ['ridgeLookout','research',['civics','cartography'],20,4,{science:2,production:1}]
]){
  test(item+' follows its research path and can be built without a discovered landmark',()=>{
    let game=founding('channel-islands',2);
    const city=game.cities[0].id;
    assert.equal(offer(game,city,item),undefined);
    assert.deepEqual(getProjectSites(game,city,item),[]);
    for(const gate of path){
      const learned=track==='civic'?'civics':'technologies';
      assert.equal(offer(game,city,item),undefined);
      game=applyAction(game,0,{type:track,item:gate});
      for(let n=0;n<100 && !game.players[0][learned].includes(gate);n++)game=round(game);
      assert.ok(game.players[0][learned].includes(gate));
    }
    const row=offer(game,city,item);
    assert.ok(row?.enabled);
    assert.equal(row.required,production);
    assert.equal(row.grant,fee);
    assert.equal(row.buyEnabled,false);
    const sites=getProjectSites(game,city,item);
    assert.ok(sites.length);
    assert.deepEqual(getProjectSites(campaignView(game,0),city,item),sites);
    const site=sites[0].id;
    const order={type:'produce',city,item,site};
    const purse=game.players[0].capital;
    game=applyAction(game,0,order);
    assert.equal(game.players[0].capital,purse-fee);
    game=migrateGame(JSON.parse(JSON.stringify(game)));
    assert.equal(game.cities[0].queue.site,site);
    for(let n=0;n<8 && game.cities[0].queue;n++)game=round(game);
    assert.equal(game.wonderRegistry[item],'complete');
    assert.equal(game.board[site].facility,item);
    assert.deepEqual(getProjectSites(game,city,item),[]);
    const damaged=structuredClone(game);
    damaged.cities[0].damagedBuildings={[item]:site};
    for(const [key,amount] of Object.entries(yields)){
      if(key==='food' || key==='production'){
        assert.equal(getCityYield(game,city)[key]-getCityYield(damaged,city)[key],amount);
      }else{
        assert.equal(getStats(game,0)[key+'Income']-getStats(damaged,0)[key+'Income'],amount);
      }
    }
  });
}

test('preserves distinguish open land, open plains, foothills and known mountain edges',()=>{
  const game=founding('channel-islands',2),city=game.cities[0],map=getMap(game);
  game.players[0].technologies.push('civics','cartography');
  game.players[0].civics.push('publicWorks','irrigationDistricts');
  const sites=(state,item)=>getProjectSites(state,city.id,item).map(s=>s.id);
  const [plain]=sites(game,'poppyReserve');
  const hill=sites(game,'ridgeLookout').find(id=>map.byId[id].terrain==='hills');
  assert.ok(plain && hill);
  assert.deepEqual(new Set(sites(game,'liveOakGrove')),new Set([plain,hill]));
  assert.ok(!sites(game,'poppyReserve').includes(hill));
  assert.throws(()=>applyAction(game,0,{type:'produce',city:city.id,item:'poppyReserve',site:hill}),/open plains/);
  assert.ok(sites(game,'ridgeLookout').includes(plain));
  const mountains=map.neighbors(plain).filter(id=>map.byId[id].terrain==='mountains');
  assert.ok(mountains.length);
  const view=campaignView(game,0);
  for(const key of ['visible','explored'])view.intel[key]=view.intel[key].filter(id=>!mountains.includes(id));
  assert.deepEqual(sites(view,'ridgeLookout'),[hill]);
  for(const field of ['resource','improvement','facility','naturalWonder','fieldStation']){
    const reserved=structuredClone(game);
    reserved.board[plain][field]='existing-site';
    assert.ok(!sites(reserved,'liveOakGrove').includes(plain),field);
  }
});

test('legacy preserves can finish or resume their city’s invested work under the old unlocks',()=>{
  for(const [item,oldTech,required,grant] of [['poppyReserve','agronomy',18,3],['ridgeLookout','civics',20,4]]){
    let game=founding('channel-islands',2);
    const city=game.cities[0],id=city.id;
    game.players[0].technologies.push(oldTech);
    assert.equal(offer(game,id,item),undefined);
    const site=Object.keys(game.board).find(key=>game.board[key].owner===0 &&
      !game.board[key].resource && key!==city.tile && getMap(game).byId[key].terrain==='plains');
    assert.ok(site);
    assert.throws(()=>applyAction(game,0,{type:'produce',city:id,item,site}),/available production project/);
    // This is the serialized order a previous campaign wrote after one harvest.
    city.queue={item,site,required,baseRequired:required,grant,progress:4};
    game.wonderRegistry={[item]:'commissioned'};
    game=migrateGame(JSON.parse(JSON.stringify(game)));
    assert.ok(offer(game,id,item));
    const replace=(state,next,parcel)=>applyAction(state,0,{type:'switchProduction',city:id,item:next,site:parcel,
      expected:state.cities[0].productionRevision || 0});
    game=replace(game,'scout');
    assert.equal(game.cities[0].parkedProduction[item],4);
    assert.ok(getProjectSites(campaignView(game,0),id,item).some(s=>s.id===site));
    game=replace(game,item,site);
    assert.equal(game.cities[0].queue.progress,4);
    while(game.cities[0].queue && game.round<20)game=round(game);
    assert.equal(game.board[site].facility,item);
    const loaded=migrateGame(JSON.parse(JSON.stringify(game)));
    assert.ok(loaded.cities[0].buildings.includes(item));
    assert.equal(loaded.wonderRegistry[item],'complete');
  }
});
