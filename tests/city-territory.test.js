import assert from 'node:assert/strict';
import test from 'node:test';
import {applyAction,campaignView,createGame,getActions,getCityExpansion,getMap,getPortSite,getProjectSites,getWonderSites,hexDistance,migrateGame} from '../docs/rules.js';
import {borderParcels,districtOrigin} from '../docs/city-expansion.js';
import {cityTerritory,isCityTile,landCityId,naturalCityParcel} from '../docs/city-territory.js';
import {createClassicGame} from './classic-game.js';

const openLand=t=>!['ocean','mountains'].includes(t.terrain);
function twoCities(){
  let state=createGame(['Surveyor','East'],'la',{seed:50413,mapSize:'large',waterways:false});
  const founder=state.units.find(u=>u.seat===0);
  state=applyAction(state,0,{type:'found',unit:founder.id});
  const map=getMap(state),first=state.cities[0];
  // The second rings touch at four hexes. Both cities can reach a vacant
  // midpoint through their own first ring.
  const second=map.tiles.find(t=>openLand(t)&&!state.board[t.id].naturalWonder && !state.board[t.id].fieldStation &&
    hexDistance(first.tile,t.id)===4 && !state.units.some(u=>u.tile===t.id) &&
    map.neighbors(t.id).some(id=>openLand(map.byId[id]) && hexDistance(first.tile,id)===3));
  assert.ok(second);
  state.barbarians={camps:[],parties:[]};
  state.units.push({...founder,id:'test-founder',tile:second.id,moves:2});
  state=applyAction(state,0,{type:'found',unit:'test-founder'});
  return state;
}

function midpoint(s) {
  const map=getMap(s);
  const parcel=map.tiles.find(t=>openLand(t) && !t.landmark && s.board[t.id].owner===null && !s.board[t.id].naturalWonder &&
    s.cities.every(c=>hexDistance(t.id,c.tile)===2 && map.neighbors(t.id).some(id=>isCityTile(s,c,id))));
  assert.ok(parcel);
  return parcel.id;
}

test('each city records exactly the neutral parcels actually granted at founding',()=>{
  let s=createGame(['First','Second'],'la',{seed:778,mapSize:'large',waterways:false});
  const founder=s.units[0],map=getMap(s);
  const adjacent=map.neighbors(founder.tile).filter(id=>openLand(map.byId[id]));
  const foreign=adjacent[0],enemy=adjacent[1];
  s.board[foreign]={...s.board[foreign],owner:1};
  s.units.push({...s.units[1],id:'guarded',type:'melee',tile:enemy});
  s=applyAction(s,0,{type:'found',unit:founder.id});
  const c=s.cities[0],actual=cityTerritory(s,c);
  assert.deepEqual(new Set(c.foundingTiles),new Set(actual));
  assert.ok(actual.includes(c.tile));
  assert.ok(!actual.includes(foreign) && !actual.includes(enemy));
  assert.ok(actual.every(id=>s.board[id].landOrigin==='founding'));
  const serialized=migrateGame(JSON.parse(JSON.stringify(s)));
  assert.deepEqual(serialized.cities[0].foundingTiles,c.foundingTiles);
});

test('own nearby cities cannot share building plots, universities, or use each other as border bridges',()=>{
  const s=twoCities(),[a,b]=s.cities,map=getMap(s);
  s.players[0].technologies.push('industry','militaryEngineering');
  const parcel=midpoint(s);
  s.board[parcel]={owner:0,cityId:b.id,landOrigin:'claim',level:0};
  const isListed=(items,id)=>items.some(item=>item.id===id);
  for(const view of [s,campaignView(s,0)]){
    for(const item of ['granary','barracks']){
      assert.equal(isListed(getProjectSites(view,a.id,item),parcel),false);
      assert.equal(isListed(getProjectSites(view,b.id,item),parcel),true);
    }
    assert.equal(isListed(getWonderSites(view,a.id,'stanford'),parcel),false);
    assert.equal(isListed(getWonderSites(view,b.id,'stanford'),parcel),true);
  }
  const treasury=s.players[0].capital;
  assert.throws(()=>applyAction(s,0,{type:'produce',city:a.id,item:'granary',site:parcel}),/construction tile/);
  assert.throws(()=>applyAction(s,0,{type:'produce',city:a.id,item:'stanford',site:parcel}),/surveyed/);
  assert.equal(s.players[0].capital,treasury);
  assert.equal(applyAction(s,0,{type:'produce',city:b.id,item:'granary',site:parcel}).cities[1].queue.site,parcel);
  const target=map.neighbors(b.tile).find(id=>openLand(map.byId[id]) && !s.board[id].naturalWonder && !map.byId[id].landmark);
  const keep={...s.board[b.tile]};
  for(const id of Object.keys(s.board))if(id!==a.tile && id!==b.tile)s.board[id]={owner:null,level:0};
  s.board[b.tile]=keep;
  assert.equal(borderParcels(s,a,map).some(p=>p.id===target && hexDistance(a.tile,target)>1),false);
  assert.equal(districtOrigin(s,0,target,map).id,b.id);
});

test('one city sponsors a shared frontier for orders, charters and growth, even after reordering the save',()=>{
  const s=twoCities(),tile=midpoint(s),map=getMap(s);
  // Keep just the overlapping parcel open, so both cities would otherwise
  // nominate the same district and its sponsor would depend on array order.
  for(const [id,cell] of Object.entries(s.board))if(id!==tile && cell.owner===null)cell.improvement='farm';
  s.players[0].capital=200;s.players[0].influence=200;
  const sponsor=districtOrigin(s,0,tile,map),other=s.cities.find(c=>c!==sponsor);
  assert.ok(sponsor && other);
  for(const c of s.cities)c.borderProgress=7;
  for(const cities of [s.cities,[...s.cities].reverse()]){
    const source={...s,cities};
    for(const view of [source,campaignView(source,0)]){
      assert.equal(getActions(view,0,tile)[0].city,sponsor.id);
      assert.equal(getCityExpansion(view,sponsor.id).tile,tile);
      assert.equal(getCityExpansion(view,other.id).tile,null);
      assert.ok(!borderParcels(view,other,map).some(p=>p.id===tile));
    }
    assert.throws(()=>applyAction(source,0,{type:'charterBorder',city:other.id,tile}));
    for(const order of [{type:'end'},{type:'claim',city:sponsor.id,tile},{type:'charterBorder',city:sponsor.id,tile}]){
      const next=applyAction(source,0,order);
      assert.equal(landCityId(next,tile),sponsor.id);
      assert.equal(districtOrigin(next,0,tile,map),null);
      assert.equal(isCityTile(next,other,tile),false);
    }
  }
});

test('legacy migration respects physical ledgers, records free versus paid growth, and is stable across city order',()=>{
  const s=twoCities(),[a,b]=s.cities,map=getMap(s);
  delete s.cityTerritoryVersion;
  for(const c of s.cities)delete c.foundingTiles;
  for(const cell of Object.values(s.board)){delete cell.cityId;delete cell.landOrigin;}
  const ids=map.tiles.filter(t=>openLand(t)&&!s.cities.some(c=>c.tile===t.id)&&hexDistance(t.id,a.tile)<=2).map(t=>t.id);
  const [school,paid,grown,uncertain]=ids;
  for(const id of [school,paid,grown,uncertain])s.board[id]={owner:0,level:0};
  s.board[school].facility='academy';s.board[school].facilityCity=b.id;
  s.log.push({type:'claim',seat:0,city:a.id,tile:paid},{type:'border',seat:0,city:b.id,tile:grown});
  const raw=JSON.stringify(s),next=migrateGame(s);
  assert.equal(JSON.stringify(s),raw,'migration must be pure');
  assert.equal(landCityId(next,school),b.id);
  assert.equal(next.board[paid].landOrigin,'claim');
  assert.equal(next.board[grown].landOrigin,'natural');
  assert.ok(naturalCityParcel(next,next.cities[1],grown));
  assert.equal(naturalCityParcel(next,next.cities[0],paid),false);
  assert.equal(naturalCityParcel(next,next.cities[0],uncertain),false);
  assert.deepEqual(migrateGame({...s,cities:[...s.cities].reverse()}).board,next.board);
  assert.equal(migrateGame(next),next);
  const archived={...s,phase:'finished'};
  assert.equal(migrateGame(archived).cityTerritoryVersion,undefined,'finished history keeps its original board');
});

test('a neutral harbor reservation is exclusive, leaves no free water land after switching, and persists on completion',()=>{
  let s=createClassicGame(['West','Coast']);s.turn=1;
  const city=s.cities[1],tile=getPortSite(s,city.id);
  assert.ok(tile && s.board[tile].owner==null);
  const queued=applyAction(s,1,{type:'produce',city:city.id,item:'harbor',site:tile});
  assert.equal(queued.board[tile].cityId,city.id);
  assert.equal(queued.board[tile].landOrigin,'harbor');
  const restored=JSON.parse(JSON.stringify(queued));
  const switched=applyAction(restored,1,{type:'switchProduction',city:city.id,item:'granary',expected:restored.cities[1].productionRevision});
  assert.equal(switched.board[tile].owner,null);assert.equal(landCityId(switched,tile),null);
  let completed=queued;
  while(!completed.cities[1].portTile)completed=applyAction(completed,completed.turn,{type:'end'});
  assert.ok(isCityTile(completed,completed.cities[1],tile));
  assert.equal(completed.cities[1].portTile,tile);
  assert.deepEqual(getActions(completed,0,tile),[]);
});


test('free growth, paid charters, and direct claims persist their actual sponsor and distinct acquisition history',()=>{
  const s=twoCities(),city=s.cities[0];
  s.players[0].capital=200;s.players[0].influence=200;
  const tile=getCityExpansion(s,city.id).tile;
  assert.ok(tile);
  const sponsor=getActions(s,0,tile)[0].city;
  assert.throws(()=>applyAction(s,0,{type:'claim',tile,city:s.cities.find(c=>c.id!==sponsor).id}),/sponsoring city changed/);
  assert.equal(s.board[tile].owner,null);
  assert.equal(s.players[0].influence,200);
  city.borderProgress=getCityExpansion(s,city.id).required-1;
  for(const [action,origin,cityId] of [
    [{type:'end'},'natural',city.id],
    [{type:'charterBorder',city:city.id,tile},'charter',city.id],
    [{type:'claim',tile},'claim',sponsor]
  ]){
    const next=applyAction(s,0,action),account=next.cities.find(c=>c.id===cityId);
    assert.equal(next.board[tile].landOrigin,origin);
    assert.ok(isCityTile(next,account,tile));
    assert.equal(naturalCityParcel(next,account,tile),origin==='natural');
    assert.equal(account.foundingTiles.includes(tile),false);
  }
});
