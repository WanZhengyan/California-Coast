import test from 'node:test';
import assert from 'node:assert/strict';
import {TECHS,applyAction,getPortSite,getProductionOptions,getUpgradePlans} from '../docs/rules.js';
import {createClassicGame} from './classic-game.js';

function coastalOpening(technology) {
  const known=new Set();
  function complete(id) {
    if(known.has(id))return;
    TECHS[id].requires.forEach(complete);
    known.add(id);
  }
  complete(technology);
  const state=applyAction(createClassicGame(['Inland','Coast']),0,{type:'end'});
  const city=state.cities.find(c=>c.seat===1);
  city.portTile=getPortSite(state,city.id);
  city.buildings=['harbor','shipyard','workshop'];
  Object.assign(state.players[1],{technologies:[...known],capital:500});
  return {state,city};
}

test('advanced formations require their full training investment and buy out at the advertised era price',()=>{
  for(const [item,technology,required,gold,upkeep] of [
    ['cannon','steam',20,160,4],['artillery','motorization',36,504,6],
    ['destroyer','radar',40,560,6],['armor','motorization',44,616,6]
  ]) {
    const {state,city}=coastalOpening(technology);
    state.players[1].capital=gold;
    const order=(game,type,extra={})=>applyAction(game,1,{type,city:city.id,item,...extra});
    const offer=getProductionOptions(state,city.id).find(o=>o.item===item);
    assert.deepEqual([offer.required,offer.gold,offer.upkeep,offer.buyEnabled],[required,gold,upkeep,true]);
    const bought=order(state,'buyProduction',{expected:0,gold});
    assert.equal(bought.players[1].capital,0);
    assert.equal(bought.units.filter(u=>u.seat===1 && u.type===item).length,1);

    let training=order(state,'produce');
    const active=()=>training.cities.find(c=>c.id===city.id).queue;
    assert.equal(active().required,required);
    for(let n=0;active() && n<required;n++) {
      assert.ok(active().progress<required);
      assert.equal(training.units.some(u=>u.seat===1 && u.type===item),false);
      training=applyAction(applyAction(training,1,{type:'end'}),0,{type:'end'});
    }
    assert.equal(active(),null);
    assert.equal(training.units.filter(u=>u.seat===1 && u.type===item).length,1);
  }
});

test('active pre-balance orders keep their contracted price and parked production credits actual work',()=>{
  const {state,city}=coastalOpening('motorization');
  city.queue={item:'armor',required:21,progress:10};
  const offer=game=>getProductionOptions(game,city.id,{replace:true}).find(o=>o.item==='armor');
  const buy=(game,expected,gold)=>applyAction(game,1,{type:'buyProduction',city:city.id,item:'armor',expected,gold});
  assert.equal(offer(state).gold,154);
  assert.throws(()=>buy(state,0,88),/purchase price changed/);
  assert.equal(buy(state,0,154).players[1].capital,346);

  const switched=applyAction(state,1,{type:'switchProduction',city:city.id,item:'melee',expected:0});
  const saved=JSON.parse(JSON.stringify(switched));
  assert.deepEqual([offer(saved).required,offer(saved).saved,offer(saved).gold],[44,10,476]);
  assert.throws(()=>buy(saved,0,476),/Production changed/);
  assert.throws(()=>buy(saved,1,154),/purchase price changed/);
  assert.equal(saved.players[1].capital,500);
  assert.equal(buy(saved,1,476).players[1].capital,24);
  const resumed=applyAction(saved,1,{type:'switchProduction',city:city.id,item:'armor',expected:1});
  const queue=resumed.cities.find(c=>c.id===city.id).queue;
  assert.deepEqual([queue.required,queue.progress,offer(resumed).gold],[44,10,476]);
});

test('a rifle company gets credit toward armor and must pay the refit quote before it takes the field',()=>{
  const {state,city}=coastalOpening('motorization');
  const unit=state.units.find(u=>u.seat===1 && u.type==='melee');
  Object.assign(unit,{type:'riflemen',tile:city.tile,hp:110,maxHp:110});
  const quote=()=>getUpgradePlans(state,unit.id,1).find(p=>p.to==='armor');
  const refit=()=>applyAction(state,1,{type:'upgrade',unit:unit.id,item:'armor'});
  state.players[1].capital=77;
  assert.equal(quote().cost,78);
  assert.equal(quote().enabled,false);
  assert.throws(refit,/treasury/);
  state.players[1].capital=78;
  const issued=refit();
  assert.equal(issued.players[1].capital,0);
  assert.equal(issued.units.find(u=>u.id===unit.id).type,'armor');
});
