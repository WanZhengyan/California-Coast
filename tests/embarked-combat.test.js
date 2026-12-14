import assert from 'node:assert/strict';
import {test} from 'node:test';
import {applyAction,campaignView,combatPreview,createGame,getCityAttackBlocker,getMap,getMovePath,
  getPillageOffer,getUnitOptions,UNIT_TYPES} from '../docs/rules.js';

function coast() {
  const game=createGame([{bot:true,difficulty:'easy'},{bot:true,difficulty:'easy'}],'channel-islands',{seed:42});
  game.turn=0;
  game.players[0].technologies.push('celestialNavigation');
  const map=getMap(game);
  const land=map.tiles.find(tile=>tile.terrain==='coast' && !game.board[tile.id].naturalWonder &&
    map.neighbors(tile.id).filter(id=>map.byId[id].terrain==='ocean').length>=2);
  const [sea,offshore]=map.neighbors(land.id).filter(id=>map.byId[id].terrain==='ocean');
  game.units=[];
  game.barbarians={camps:[],parties:[]};
  function add(type,seat,tile) {
    const {moves,maxHp}=UNIT_TYPES[type];
    const unit={id:'u'+game.nextId++,type,seat,tile,moves,maxMoves:moves,hp:maxHp,maxHp,charges:2};
    game.units.push(unit);
    return unit;
  }
  return {game,land:land.id,sea,offshore,add};
}

test('transports cannot assault a 1 HP city, raid a fishery, or issue a land task at sea',()=>{
  const {game,sea,land,add}=coast();
  const city=game.cities.find(c=>c.seat===1);
  city.tile=land;city.hp=1;
  game.board[land].owner=city.seat;
  Object.assign(game.board[sea],{owner:city.seat,cityId:city.id,improvement:'fishery'});
  const troop=add('melee',0,sea),settler=add('settler',0,sea);
  troop.combatXP=3;
  for(const view of [game,campaignView(game,0)]){
    assert.equal(getUnitOptions(view,troop.id).promotion,undefined);
    assert.equal(getCityAttackBlocker(view,troop.id,city.id),'Disembark on land before giving this order.');
    assert.deepEqual(getUnitOptions(view,troop.id).attacks,[]);
    assert.equal(combatPreview(view,troop.id,land),null);
    assert.equal(getPillageOffer(view,troop.id),null);
    assert.equal(getUnitOptions(view,settler.id).canFound,false);
    assert.deepEqual(getMovePath(view,troop.id,land),[]);
  }
  for(const [unit,type] of [[troop,'attack'],[troop,'pillage'],[troop,'fortify'],[troop,'train'],[troop,'promote'],
    [troop,'recover'],[settler,'found'],[settler,'survey']]){
    assert.throws(()=>applyAction(game,0,{type,unit:unit.id,tile:land}),/Disembark/);
  }
  const builder=add('builder',0,sea);
  for(const type of ['improve','haulFish','loadFreight','recordTransect','visitStation']){
    assert.throws(()=>applyAction(game,0,{type,unit:builder.id,item:'fishery'}),/Disembark/);
  }
  assert.equal(applyAction(game,0,{type:'sleepUnit',unit:troop.id}).units.find(u=>u.id===troop.id).sleeping,true);
  assert.equal(game.wars?.['0-1'],undefined);
});

test('a transport may land in an empty breached city but cannot take it through a defender',()=>{
  const {game,sea,land,add}=coast();
  const city=game.cities.find(c=>c.seat===1);
  city.tile=land;city.hp=0;game.board[land].owner=city.seat;
  const troop=add('ranged',0,sea),defender=add('melee',1,land);
  const landing={type:'move',unit:troop.id,tile:land};
  assert.throws(()=>applyAction(game,0,landing));
  game.units=game.units.filter(u=>u!==defender);
  for(const view of [game,campaignView(game,0)]){
    assert.equal(combatPreview(view,troop.id,land),null);
    assert.deepEqual(getMovePath(view,troop.id,land),[sea,land]);
  }
  const occupied=applyAction(game,0,landing);
  assert.equal(occupied.units[0].tile,land);assert.equal(occupied.units[0].moves,0);
  assert.equal(occupied.players[0].pendingCapture.city,city.id);
});

test('an enemy ship can strike an escorted transport, then the civilian after the escort sinks',()=>{
  const {game,land,sea,add}=coast();
  const ocean=getMap(game).neighbors(sea).find(id=>getMap(game).byId[id].terrain==='ocean');
  assert.ok(ocean);
  const civilian=add('settler',1,sea),escort=add('melee',1,sea);
  escort.hp=1;
  const ship=add('frigate',0,ocean),coastalTroop=add('melee',0,land);
  for(const state of [game,campaignView(game,0)]){
    const strike=combatPreview(state,ship.id,sea);
    assert.equal(strike.defenderId,escort.id);
    assert.equal(strike.attackMode,'ranged');
    assert.equal(strike.retaliation,0);
  }
  const attacked=applyAction(game,0,{type:'attack',unit:ship.id,tile:sea});
  assert.equal(attacked.wars['0-1'].balance,-1);
  assert.ok(!attacked.units.some(u=>u.id===escort.id));
  assert.equal(attacked.units.find(u=>u.id===civilian.id).hp,civilian.maxHp);
  attacked.units.find(u=>u.id===civilian.id).hp=1;
  const next=combatPreview(attacked,coastalTroop.id,sea);
  assert.equal(next.defenderId,civilian.id);
  assert.equal(next.defeated,true);
  assert.equal(next.advances,false);
  const resolved=applyAction(attacked,0,{type:'attack',unit:coastalTroop.id,tile:sea});
  assert.equal(resolved.units.find(u=>u.id===coastalTroop.id).tile,land);
});

test('transport landings enforce one friendly piece of each class and restore commands on shore',()=>{
  const {game,land,sea,add}=coast();
  const civilian=add('settler',0,sea),guard=add('melee',0,land);
  assert.deepEqual(getMovePath(game,civilian.id,land),[sea,land]);
  const troop=add('melee',0,sea);
  assert.deepEqual(getMovePath(game,troop.id,land),[]);
  guard.seat=1;
  assert.deepEqual(getMovePath(game,civilian.id,land),[]);
  guard.seat=0;
  const landed=applyAction(game,0,{type:'move',unit:civilian.id,tile:land});
  assert.equal(landed.units.find(u=>u.id===civilian.id).moves,0);
  let refreshed=applyAction(landed,0,{type:'end'});
  refreshed=applyAction(refreshed,1,{type:'end'});
  assert.equal(getUnitOptions(refreshed,civilian.id).canFound,true);
  const settled=applyAction(refreshed,0,{type:'found',unit:civilian.id});
  assert.equal(settled.cities.at(-1).tile,land);
});

test('field medicine resumes on friendly land after a transport leaves friendly waters',()=>{
  const {game,sea,land,add}=coast();
  const troop=add('melee',0,sea);
  troop.hp=60;
  game.players[0].technologies.push('fieldMedicine');
  game.board[sea].owner=0;
  game.board[land].owner=0;
  const round=state=>applyAction(applyAction(state,0,{type:'end'}),1,{type:'end'});
  const afloat=round(game);
  assert.equal(afloat.units.find(u=>u.id===troop.id).hp,60);
  const ashore=round(applyAction(afloat,0,{type:'move',unit:troop.id,tile:land}));
  assert.equal(ashore.units.find(u=>u.id===troop.id).hp,66);
});

test('a ship at sea can promote with one movement, preserving its training and healing up to its own HP cap',()=>{
  const {game,sea,add}=coast(),ship=add('frigate',0,sea);
  Object.assign(ship,{combatXP:3,moves:1,hp:ship.maxHp-10,drill:'guard'});
  assert.equal(getUnitOptions(campaignView(game,0),ship.id).promotion.hpAfter,ship.maxHp);
  const next=applyAction(game,0,{type:'promote',unit:ship.id});
  assert.deepEqual(next.units[0],{...ship,serviceLevel:2,hp:ship.maxHp,moves:0});
});
