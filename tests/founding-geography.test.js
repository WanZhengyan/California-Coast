import assert from 'node:assert/strict';
import test from 'node:test';
import {campaignView,createGame,getMap,hexDistance,migrateGame} from '../docs/rules.js';
import {MIN_START_EDGE_DEPTH,openingEdgeDepths} from '../docs/opening.js';
import {galleryGame} from '../lib/room-gallery.js';
import {newTutorial} from '../docs/tutorial-save.js';
import {soloSlotKey} from '../docs/solo-saves.js';
import {neighborCoordinates} from '../docs/region-shapes.js';
import {historicalOpening} from './historical-geography.js';

// Independently check all 91 physical hexes within five steps in axial coordinates.
function fiveFullRings(map,id) {
  const start=map.byId[id],x=start.q-Math.floor(start.r/2);
  for(let dx=-5;dx<=5;dx++)for(let dr=Math.max(-5,-dx-5);dr<=Math.min(5,-dx+5);dr++){
    const r=start.r+dr;
    assert.ok(map.byId[(x+dx+Math.floor(r/2))+','+r],map.id+' '+map.mapSize+' from '+id+' offset '+dx+','+dr);
  }
}

test('opening edge distance follows the shaped hex grid including internal holes, and counts in-map water',()=>{
  const tiles=[];
  for(let r=0;r<21;r++)for(let q=0;q<21;q++)if(q!==8 || r!==10)
    tiles.push({id:q+','+r,q,r,terrain:q<12?'ocean':'urban'});
  const byId=Object.fromEntries(tiles.map(t=>[t.id,t]));
  const map={tiles,byId,neighbors(id){const t=byId[id];return neighborCoordinates(t.q,t.r).map(p=>p.join(',')).filter(n=>byId[n]);}};
  const d=openingEdgeDepths(map);
  assert.equal(d.get('9,10'),0);
  assert.equal(d.get('13,10'),4);
  assert.equal(d.get('14,10'),MIN_START_EDGE_DEPTH);
  fiveFullRings(map,'14,10');
  assert.equal(d.get('8,0'),0);
});

test('mixed rosters of two to eight start with five intact rings on every advertised chart',()=>{
  for(const region of ['la','sf','sd'])for(const size of ['large','grand','epic'])for(let count=2;count<=8;count++){
    const levels=['easy','normal','hard'],players=Array.from({length:count},(_,seat)=>
      seat%4 ? {bot:true,difficulty:levels[(seat-1)%4]} : {name:'Remote seat'});
    const raw=createGame(players,region,{mapSize:size,seed:count*71});
    const map=getMap(raw),home=[];
    assert.equal(map.mapSize,size);
    for(const [seat,p] of players.entries()){
      const cities=raw.cities.filter(c=>c.seat===seat);
      const tile=p.bot?cities.find(c=>c.originalSeat===seat).tile:raw.units.find(u=>u.seat===seat).tile;
      assert.equal(cities.length,({hard:5,normal:3,easy:1})[p.difficulty] || 0);
      assert.ok(['coast','urban','plains'].includes(map.byId[tile].terrain));
      fiveFullRings(map,tile);
      assert.ok(home.every(other=>hexDistance(tile,other)>=4));
      home.push(tile);
    }
  }
});

test('archived slots can open a safe larger footprint and all viewers restore its actual geometry',()=>{
  const s=createGame(Array.from({length:8},()=>({bot:true})), 'sf',{mapSize:'standard',difficulty:'hard',seed:12});
  const map=getMap(s);
  assert.equal(s.openingFootprint,'grand');
  assert.equal(soloSlotKey('sf',s.mapSize),soloSlotKey('sf','standard'));
  for(const view of [s,migrateGame(JSON.parse(JSON.stringify(s))),campaignView(s,0),galleryGame(s,[0])]){
    assert.equal(getMap(view).mapSize,'grand');
    assert.deepEqual(getMap(view).tiles.map(t=>t.id),map.tiles.map(t=>t.id));
  }
  assert.equal(s.cities.length,40);
  for(const town of s.cities)assert.ok(s.cities.every(c=>c===town || hexDistance(c.tile,town.tile)>=4));
  for(const city of s.cities.filter(c=>c.originalSeat!=null))fiveFullRings(map,city.tile);
  const old=historicalOpening('topanga-neighbors');
  const saved=old.units.map(u=>u.tile);
  assert.equal(getMap(migrateGame(old)).mapSize,'standard');
  assert.deepEqual(old.units.map(u=>u.tile),saved);
});

test('the fixed lesson begins at the nearest eligible protected hex to Pasadena with one Easy opponent',()=>{
  const game=newTutorial().game,map=getMap(game),unit=game.units[0],pasadena=map.tiles.find(t=>t.name==='Pasadena');
  assert.equal(openingEdgeDepths(map).get(pasadena.id),0);
  assert.equal(unit.tile,'27,11');
  assert.equal(map.byId[unit.tile].district,'East Los Angeles district');
  assert.equal(hexDistance(unit.tile,pasadena.id),6);
  fiveFullRings(map,unit.tile);
  assert.equal(game.cities.length,1);
  fiveFullRings(map,game.cities[0].tile);
});
