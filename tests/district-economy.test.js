import assert from 'node:assert/strict';
import test from 'node:test';
import {applyAction,campaignView,chooseBotAction,createGame,getActions,getBorderCharter,getCityExpansions,getMap,getStats,migrateGame} from '../docs/rules.js';
import {borderFee} from '../docs/city-expansion.js';
import {captureRoomOrder} from '../docs/room-turn.js';
import {createClassicGame} from './classic-game.js';
import {roomFixture} from './room-fixture.js';
import {influencePanelModel,influencePanelHtml} from '../docs/influence-panel.js';

function founded(region='la') {
  const state=createGame(['West','East'],region,{seed:417005});
  return applyAction(state,0,{type:'found',unit:state.units[0].id});
}

test('owned parcels never offer paid upgrades, including older settled holdings',()=>{
  for(const region of ['la','sf','sd']) {
    const state=founded(region), home=state.cities[0].tile;
    for(const level of [0,1,2,3]) {
      state.board[home].level=level;
      const snapshot=structuredClone(state),view=campaignView(state,0);
      assert.deepEqual(getActions(state,0,home),[]);
      assert.deepEqual(getActions(view,0,home),[]);
      assert.ok(!view.intel.districtChoices.includes(home));
      assert.throws(()=>applyAction(state,0,{type:'develop',tile:home}),/unavailable/);
      assert.deepEqual(state,snapshot);
    }
  }
});

test('a selected neutral border tile still costs four gold and one order',()=>{
  for(const region of ['la','sf','sd']) {
    const state=founded(region),view=campaignView(state,0);
    const tile=view.intel.districtChoices.find(id=>view.board[id].owner===null);
    const [claim]=getActions(view,0,tile);
    assert.deepEqual(claim.cost,{capital:4,influence:6});
    const claimed=applyAction(state,0,{type:'claim',tile});
    assert.equal(claimed.board[tile].owner,0);
    assert.equal(claimed.players[0].capital,state.players[0].capital-4);
    assert.equal(claimed.players[0].influence,state.players[0].influence-6);
    assert.equal(claimed.actionsLeft,state.actionsLeft-1);
    assert.deepEqual(getActions(claimed,0,tile),[]);
  }
});

test('foreign holdings are absent from border quotes, map actions and both language panels',()=>{
  for(const legacy of [false,true]){
    const state=founded(),frontier=campaignView(state,0).intel.districtChoices[0];
    if(legacy)delete state.warSupportRules;
    const city=state.cities[0];
    state.board[frontier].owner=1;
    state.players[0].influence=200;
    for(const level of [0,3]){
      state.board[frontier].level=level;
      const snapshot=structuredClone(state),view=campaignView(state,0);
      assert.equal(borderFee(state,0,city,frontier,'claim'),null);
      assert.deepEqual(getActions(state,0,frontier),[]);
      assert.deepEqual(getActions(view,0,frontier),[]);
      assert(!view.intel.districtChoices.includes(frontier));
      for(const lang of ['en','zh-CN']){
        const panel=influencePanelModel({state:view,seat:0},lang);
        assert(!panel.cards.some(card=>card.id==='contest'));
        assert(panel.cards.flatMap(card=>card.options).every(option=>option.tile!==frontier));
        assert.doesNotMatch(influencePanelHtml(panel,lang),/Contest a border district|争夺边境地块/);
      }
      for(const type of ['claim','contest','charterBorder']){
        assert.throws(()=>applyAction(state,0,{type,city:city.id,tile:frontier}));
        assert.deepEqual(state,snapshot);
      }
      const resumed=migrateGame(JSON.parse(JSON.stringify(state)));
      assert.equal(resumed.board[frontier].owner,1);
      assert.deepEqual(getActions(resumed,0,frontier),[]);
    }
  }
});

test('old district investments survive reload, keep their terrain income and pay it at harvest',()=>{
  const state=founded(),map=getMap(state);
  for(const [terrain,resource] of [['plains','capital'],['hills','influence']]) {
    const tile=map.tiles.find(t=>t.terrain===terrain && !state.cities.some(c=>c.tile===t.id)).id;
    const initial=structuredClone(state);
    Object.assign(initial.board[tile],{owner:0,level:0});
    const saved=structuredClone(initial);
    saved.board[tile].level=2;
    const resumed=migrateGame(JSON.parse(JSON.stringify(saved)));
    assert.equal(resumed.board[tile].level,2);
    const base=getStats(initial,0),later=getStats(resumed,0);
    assert.equal(later.score-base.score,2);
    assert.equal(later[resource+'Income']-base[resource+'Income'],2);
    const baseline=applyAction(initial,0,{type:'end'}),harvest=applyAction(resumed,0,{type:'end'});
    assert.equal(harvest.players[0][resource]-baseline.players[0][resource],2);
  }
});

test('all three governor difficulties claim neutral land and stop at a rival border',()=>{
  const state=createClassicGame(['West','East']);
  state.units=[];
  Object.assign(state.players[0],{research:'industry',civic:'charter',policyRound:state.round,capital:30,influence:30});
  Object.assign(state.cities[0],{queue:{item:'granary',progress:0,required:10},focusRound:state.round});
  for(const level of ['easy','normal','hard']) {
    const decision=chooseBotAction(state,level);
    assert.equal(decision.type,'claim');
    assert.equal(state.board[decision.tile].owner,null);
    assert.doesNotThrow(()=>applyAction(state,0,decision));
  }
  for(const id of campaignView(state,0).intel.visible) if(state.board[id].owner===null) state.board[id].owner=1;
  for(const level of ['easy','normal','hard'])assert.deepEqual(chooseBotAction(state,level),{type:'end'});
});

test('the room rejects a stale neutral parcel and legacy contest for human and agent without billing either seat',async t=>{
  const api=roomFixture(t);
  const host=await api.call('POST',{op:'create',name:'Organizer',hostRole:'organizer',
    seats:[{kind:'human',team:0},{kind:'agent',team:1}]},null,201);
  const code=host.room.code,tokens=[];
  for(const [name,controller] of [['Human','human'],['Agent','agent']]){
    const actor=await api.call('POST',{op:'join',code,name,controller});
    tokens.push(actor.token);
  }
  await api.launch(code,host.token);
  const read=async seat=>(await api.call('GET',{code},tokens[seat])).room;
  const save=api.sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?');
  for(const seat of [0,1]){
    let s=createGame(['Human','Agent'],'la',{seed:417005,warSupportRules:seat===0});
    s.turn=seat;
    s=applyAction(s,seat,{type:'found',unit:s.units.find(u=>u.seat===seat).id});
    s.players[seat].capital=100;s.players[seat].influence=100;
    const city=s.cities.find(c=>c.seat===seat),plans=getCityExpansions(s,seat);
    const {tile}=getBorderCharter(s,seat,city.id,plans);
    assert.ok(tile);
    save.run(JSON.stringify(s),code);
    const initial=await read(seat),order=type=>captureRoomOrder(initial,{type,tile,city:city.id});
    assert(initial.game.intel.districtChoices.includes(tile));
    // A delayed client still has the old neutral quote when the room loads the new owner.
    s.board[tile]={...s.board[tile],owner:1-seat};
    save.run(JSON.stringify(s),code);
    assert.equal(getBorderCharter(s,seat,city.id,plans).tile,null);
    for(const type of ['claim','contest','charterBorder'])
      await api.call('POST',order(type),tokens[seat],422);
    const current=await read(seat);
    assert.equal(current.revision,initial.revision);
    assert.equal(current.game.board[tile].owner,1-seat);
    assert.deepEqual(current.orderReceipts,initial.orderReceipts);
    assert.equal(current.game.players[seat].capital,100);
    assert.equal(current.game.players[seat].influence,100);
    assert.equal(current.game.actionsLeft,initial.game.actionsLeft);
    assert(!current.game.intel.districtChoices.includes(tile));
    const alternative=getBorderCharter(current.game,seat,city.id);
    if(alternative.tile)assert.equal(current.game.board[alternative.tile].owner,null);
  }
});
