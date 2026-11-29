import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,campaignView,councilTree,createGame,getCityYield,getCivicOptions,getMap,getPopulationReport,getResearchOptions,getStats,migrateGame} from '../docs/rules.js';
import {getSightRadius,getVisibleTiles} from '../docs/vision.js';
import {hexDistance} from '../docs/hex-distance.js';
import {translate} from '../docs/i18n.js';

function expedition() {
  let s=createGame(['North','South'],'sf',{seed:42716,mapSize:'large'});
  return applyAction(s,0,{type:'found',unit:s.units.find(u=>u.seat===0 && u.type==='settler').id});
}
const supplements={
  research:['militaryEngineering','celestialNavigation','shipbuilding','powerDistribution','aerialSurvey','weatherForecasting'],
  civic:['marketCharters','publicSanitation','researchEndowments']
};

test('each era has a deeper funded path, bilingual effects and compatible historical councils',()=>{
  const s=expedition();
  for(const [track,ids] of Object.entries(supplements)){
    const graph=councilTree(s,track);
    assert.deepEqual(['frontier','industrial','modern'].map(era=>Math.max(...Object.values(graph).filter(p=>p.era===era).map(p=>p.tier))),[3,4,4]);
    for(const id of ids){
      const project=graph[id];
      assert.notEqual(translate(project.name,'zh-CN'),project.name);
      assert.notEqual(translate(project.description,'zh-CN'),project.description);
      for(const pace of [0,1])assert.equal(councilTree({...s,researchPace:pace},track)[id],undefined);
    }
  }
  assert.deepEqual(councilTree(s,'research').shipbuilding.requires,['steam','celestialNavigation']);
  s.players[0].technologies=['industry','mechanics','steam','metallurgy','electricity'];
  s.players[0].research='radio';s.players[0].science=39;
  const previous=migrateGame(JSON.parse(JSON.stringify(s)));
  const radio=getResearchOptions(previous,0).find(p=>p.item==='radio');
  assert.equal(radio.active,true);assert.equal(radio.cost,157);assert.equal(radio.remaining,118);
  assert.equal(getCivicOptions(s,0).find(p=>p.item==='researchEndowments').locked,true);
});

test('celestial navigation extends existing and allied ships’ actual map vision through earned research',()=>{
  let s=expedition();
  const ship={...s.units[0],seat:0,type:'cutter',tile:'8,6'};
  // Isolate mobile observers from city centers, territory and any generated watch posts.
  s.cities=[];s.units=[ship];
  for(const tile of Object.values(s.board))tile.owner=null;
  const thirdRing=[...Object.keys(s.board)].filter(id=>hexDistance(id,ship.tile)===3);
  assert(thirdRing.length>0);
  assert(thirdRing.every(id=>!getVisibleTiles(s,0).has(id)));
  s.players[0].technologies=['civics','navigation'];s.players[0].science=45;
  s=applyAction(s,0,{type:'research',item:'celestialNavigation'});
  assert(s.players[0].technologies.includes('celestialNavigation'));
  assert.equal(s.players[0].science,0);
  assert(thirdRing.every(id=>getVisibleTiles(s,0).has(id)));
  assert(thirdRing.every(id=>campaignView(s,0).intel.visible.includes(id)));
  assert(thirdRing.every(id=>!getVisibleTiles(s,1).has(id)));
  for(const type of ['cutter','workboat','corvette'])assert.equal(getSightRadius(type,s.players[0]),3);
  assert.equal(getSightRadius('scout',s.players[0]),2);
  assert(thirdRing.every(id=>getVisibleTiles({...s,teams:[0,0]},1).has(id)));
  s.units=[];s.cities=[{id:'lookout',seat:0,tile:ship.tile,buildings:[]}];
  assert(thirdRing.every(id=>!getVisibleTiles(s,0).has(id)));
  s.players[0].technologies.push('aerialSurvey');
  assert(thirdRing.every(id=>getVisibleTiles(s,0).has(id)));
});

test('new economic and civic benefits require their real buildings or worked land and reach the treasury',()=>{
  const s=expedition(),player=s.players[0],city=s.cities.find(c=>c.seat===0);
  const previous=getStats(s,0),natural=getCityYield(s,city.id),housing=getPopulationReport(s,city.id).housing;
  player.civics.push('marketCharters','publicSanitation','researchEndowments');
  player.technologies.push('powerDistribution','weatherForecasting');
  assert.equal(getStats(s,0).capitalIncome,previous.capitalIncome);
  assert.equal(getStats(s,0).scienceIncome,previous.scienceIncome);
  assert.equal(getCityYield(s,city.id).production,natural.production);
  assert.equal(getPopulationReport(s,city.id).housing,housing+1);
  city.buildings.push('shop','foundry','ucla','californiaAqueduct');
  const fields=getMap(s).tiles.filter(tile=>tile.id!==city.tile && hexDistance(tile.id,city.tile)<=2).slice(0,5);
  for(const [i,tile] of fields.entries())Object.assign(s.board[tile.id],{owner:0,pillaged:false,improvement:['farm','orchard','fishery'][i%3]});
  function rates(){
    const yieldNow=getCityYield(s,city.id),stats=getStats(s,0);
    return [yieldNow.food,yieldNow.production,yieldNow.capital,stats.capitalIncome,stats.scienceIncome];
  }
  const withProjects=rates();
  player.civics=[];player.technologies=[];
  assert.deepEqual(withProjects.map((value,i)=>value-rates()[i]),[4,2,2,2,3]);
  for(const tile of fields.slice(1))s.board[tile.id].pillaged=true;
  const withoutWeather=rates()[0];
  player.technologies.push('weatherForecasting');
  assert.equal(rates()[0]-withoutWeather,1);
});
