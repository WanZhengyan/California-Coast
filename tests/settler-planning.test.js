import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,campaignView,chooseBotActionFromView,createGame,getMap} from '../docs/rules.js';

test('an external governor settles surveyed land and puts the new city to work',()=>{
  let state=createGame([{civilization:'republic'},{civilization:'valley'}],'la',{mapSize:'large',seed:17});
  let town=null,trained=false,planned=false,produced=false;
  while(state.round<=20 && !produced){
    const seat=state.turn;
    const view=campaignView(state,seat);
    const order=seat===0 ? chooseBotActionFromView(view) : {type:'end'};
    if(seat===0 && order.type==='produce' && order.item==='settler'){
      const city=state.cities.find(c=>c.id===order.city);
      assert.ok(city.population>=5);
      assert.equal(state.units.some(u=>u.seat===seat && u.type==='settler'),false);
      assert.equal(state.cities.some(c=>c.seat===seat && c.queue?.item==='settler'),false);
      if(!trained) {
        const unsafe=structuredClone(view);
        const home=unsafe.cities.find(c=>c.id===order.city);
        home.hp=Math.floor(home.maxHp/2);
        assert.notEqual(chooseBotActionFromView(unsafe).item,'settler','repair a threatened city before expansion');
        home.hp=home.maxHp;
        const adjacent=getMap(unsafe).neighbors(home.tile).find(id=>!unsafe.units.some(u=>u.tile===id));
        unsafe.units.push({id:'visible-enemy',seat:1,tile:adjacent,type:'melee',hp:100,maxHp:100,moves:0});
        assert.notEqual(chooseBotActionFromView(unsafe).item,'settler','respond to a visible attack first');
        const unsurveyed=structuredClone(view);
        unsurveyed.intel.explored=[city.tile];
        unsurveyed.intel.visible=[city.tile];
        assert.notEqual(chooseBotActionFromView(unsurveyed).item,'settler','need a surveyed colony and route');
      }
      trained=true;
    }
    const next=applyAction(state,seat,order);
    if(seat===0 && order.type==='found' && state.cities.some(c=>c.seat===seat) && !town){
      town=next.cities.find(n=>!state.cities.some(c=>c.id===n.id)).id;
      assert.ok(trained);
    }
    if(town && order.type==='produce' && order.city===town)planned=true;
    if(planned && state.cities.find(c=>c.id===town)?.queue && !next.cities.find(c=>c.id===town).queue)produced=true;
    state=next;
  }
  assert.ok(produced,'the trained settler should found a town that completes a project');
});
