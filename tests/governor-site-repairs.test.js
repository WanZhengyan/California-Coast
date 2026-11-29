import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,campaignView,chooseBotAction,chooseBotActionFromView,getMap,getPillageOffer,getRepairOptions} from '../docs/rules.js';
import {createClassicGame} from './classic-game.js';

function wartimeSite(){
  const game=createClassicGame(['Invader','Owner']);
  const city=game.cities.find(c=>c.seat===1);
  const unit=game.units.find(u=>u.seat===0 && u.type==='melee');
  const map=getMap(game);
  const tile=map.neighbors(city.tile).find(id=>game.board[id].owner===1 && map.byId[id].terrain!=='ocean');
  Object.assign(game.board[tile],{owner:1,cityId:city.id,improvement:'farm',resource:'grain'});
  game.units=[unit];
  unit.tile=tile;
  for(const p of game.players){p.research='agronomy';p.civic='charter';}
  return {game,seat:1,city,tile,unit};
}

test('computer and default external governor select the same legal raid from their own observations',()=>{
  const {game,tile,unit}=wartimeSite();
  assert.ok(getPillageOffer(game,unit.id)?.enabled);
  const expected={type:'pillage',unit:unit.id,tile};
  assert.deepEqual(chooseBotAction(game,'hard'),expected);
  assert.deepEqual(chooseBotActionFromView(campaignView(game,0),'hard'),expected);
  const after=applyAction(game,0,expected);
  assert.ok(after.board[tile].pillaged);
  assert.equal(after.units[0].moves,0);
  assert.notEqual(chooseBotAction(after,'hard').type,'pillage');
});

test('governors leave occupied works alone and recover an unguarded site with the correct budget',()=>{
  const {game,seat,city,tile,unit}=wartimeSite();
  const raid=applyAction(game,0,{type:'pillage',unit:unit.id,tile});
  const occupied=applyAction(raid,0,{type:'end'});
  assert.ok(getRepairOptions(occupied,city.id).every(r=>!r.canBuy && !r.canProduce));
  for(const [gold,type] of [[0,'repairSite'],[500,'buyRepair']]){
    const state=structuredClone(occupied);
    state.units[0].tile=state.cities.find(c=>c.seat===0).tile;
    state.players[seat].capital=gold;
    state.players[seat].research='agronomy';state.players[seat].civic='charter';
    const town=state.cities.find(c=>c.id===city.id);
    town.queue=gold?{item:'scout',required:12,progress:3}:null;
    const order=chooseBotAction(state,'normal');
    assert.equal(order.type,type);
    assert.deepEqual(order,chooseBotActionFromView(campaignView(state,seat),'normal'));
    assert.equal(order.tile,tile);
    const next=applyAction(state,seat,order);
    if(gold){
      assert.equal(next.players[seat].capital,gold-order.gold);
      assert.deepEqual(next.cities.find(c=>c.id===city.id).queue,town.queue);
      assert.ok(!next.board[tile].pillaged);
    }else{
      assert.equal(next.cities.find(c=>c.id===city.id).queue.site,tile);
      assert.ok(next.board[tile].pillaged);
    }
  }
});
