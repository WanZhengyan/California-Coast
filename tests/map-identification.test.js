import test from 'node:test';
import assert from 'node:assert/strict';
import {campaignView,createGame,getMap} from '../docs/rules.js';
import {rememberVision} from '../docs/vision.js';
import {mapIdentification,mapFeatureText} from '../docs/map-identification.js';
import {atlasSites} from '../docs/atlas-sites.js';
import {spectatorInspection} from '../docs/spectator-board.js';

test('a city center identifies its co-located buildings, its harbor and its detached parcels independently',()=>{
  const state=createGame(['You','Rival'],'la',{seed:32});
  const [center,harbor,workshop,campus,orchard,works]=getMap(state).tiles.slice(0,6);
  state.cities=[{id:'one',name:'A named city',tile:center.id,seat:0,population:5,hp:100,maxHp:100,
    buildings:['granary','shop','walls','harbor','shipyard','workshop','stanford'],portTile:harbor.id,
    buildingSites:{shop:center.id,walls:center.id,workshop:workshop.id},queue:{item:'academy',site:works.id}}];
  Object.assign(state.board[campus.id],{wonder:'stanford',wonderCity:'one'});
  Object.assign(state.board[orchard.id],{improvement:'orchard',pillaged:true});
  const reading=tile=>mapIdentification(state,tile);
  const names=tile=>reading(tile).features.map(f=>f.item);
  assert.deepEqual(names(center),['shop','walls','granary']);
  assert.deepEqual(names(harbor),['harbor','shipyard']);
  assert.deepEqual(names(workshop),['workshop']);
  assert.deepEqual(names(campus),['stanford']);
  assert.equal(mapFeatureText(reading(orchard).features[0],'zh-CN'),'果园（已遭掠夺）');
  assert.equal(mapFeatureText(reading(works).features[0],'en'),'Academy (under construction)');
  assert.match(mapFeatureText(reading(works).features[0],'zh-CN'),/在建/);
  for(const locale of ['en','zh-CN']){
    const text=spectatorInspection(state,center.id,locale);
    assert.ok(text.includes('A named city'));
    assert.match(text,locale==='en'?/Granary/:/粮仓/);
    assert.doesNotMatch(text,/Shipyard|造船厂/);
    assert.match(spectatorInspection(state,harbor.id,locale),locale==='en'?/Harbor.*Shipyard/:/港口.*船厂/);
  }
});

test('only currently sighted rival structures appear; losing sight keeps permanent landmarks and hides later work',()=>{
  let state=createGame(['Observer','Builder'],'la',{seed:44});
  const region=getMap(state),observer=state.units.find(u=>u.seat===0);
  const center=observer.tile,annex=region.neighbors(center)[1];
  const berth=region.neighbors(center)[0],distant=state.units.find(u=>u.seat===1).tile;
  const c={id:'rival',tile:center,name:'Rival city',seat:1,population:3,hp:90,maxHp:100,
    buildings:['granary','harbor','shipyard','academy','laboratory'],buildingSites:{granary:center,academy:distant,laboratory:annex},portTile:berth,
    queue:{item:'workshop',site:center,required:13,progress:3}};
  state.cities=[c];state.board[berth].naturalWonder='laBrea';
  state=rememberVision(state);
  const own=campaignView(state,0);
  assert.deepEqual(own.board[center].visibleBuildings,['granary']);
  assert.deepEqual(own.board[berth].visibleBuildings,['harbor','shipyard']);
  assert.equal(own.board[berth].visibleBuildingSeat,1);
  assert.deepEqual(own.board[annex].visibleBuildings,['laboratory']);
  assert.deepEqual(mapIdentification(own,region.byId[annex]).features.map(f=>f.item),['laboratory']);
  assert.equal(own.cities[0].queue,undefined);
  assert.deepEqual(own.cities[0].buildings,[]);
  assert.deepEqual(mapIdentification(own,region.byId[center]).features.map(f=>f.item),['granary']);
  assert.equal(own.board[distant].visibleBuildings,undefined);
  const moved=structuredClone(state);
  moved.units.find(u=>u.seat===0).tile=distant;
  moved.cities[0].buildings.push('modernWalls');moved.cities[0].buildingSites.modernWalls=center;
  const fog=campaignView(rememberVision(moved,state),0);
  assert(!fog.intel.visible.includes(berth));assert(fog.intel.explored.includes(berth));
  assert.equal(fog.board[center].visibleBuildings,undefined);
  assert.deepEqual(mapIdentification(fog,region.byId[center]).features,[]);
  assert.deepEqual(mapIdentification(fog,region.byId[berth]).features.map(f=>f.item),['laBrea']);
  const unknown=region.tiles.find(t=>!fog.intel.explored.includes(t.id));
  assert.equal(mapIdentification(fog,unknown),null);
});

test('an older unsited granary uses the same city center in the drawn map and the inspector',()=>{
  const state=createGame(['You','Rival'],'la',{seed:21}),tile=getMap(state).tiles[0];
  state.cities=[{id:'old',seat:0,tile:tile.id,buildings:[],queue:{item:'granary',required:10,progress:3}}];
  const byId=new Map([[tile.id,tile]]);
  assert.equal(atlasSites(state.board,state.cities,byId).get(tile.id).construction,'granary');
  assert.equal(mapIdentification(state,tile).features[0].item,'construction:granary');
  state.cities[0].buildings=['harbor','shipyard'];
  for(const item of ['settler','orbitalSurvey','harbor','ucla']){
    state.cities[0].queue={item};
    assert.equal(atlasSites(state.board,state.cities,byId).get(tile.id).construction,undefined);
    assert.deepEqual(mapIdentification(state,tile).features,[]);
  }
});
