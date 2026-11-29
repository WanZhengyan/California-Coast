import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,campaignView,createGame,getActions,getBorderCharter,getCityExpansion,hexDistance,migrateGame} from '../docs/rules.js';
import {policyOptions} from '../docs/policy.js';

// A land corridor with a scout at the frontier. Surrounding foreign holdings prevent alternate routes.
const row=Array.from({length:9},(_,i)=>`${2+i},3`);
function corridor() {
  let state=createGame(['West','East'],'la',{mapSize:'large',seed:21895});
  state=applyAction(state,0,{type:'found',unit:state.units.find(u=>u.seat===0).id});
  const city=state.cities[0];
  city.tile=row[0];
  for (const holding of Object.values(state.board)) holding.owner=1;
  for (const tile of row.slice(0,5)) state.board[tile].owner=0;
  for (const tile of row.slice(5,8)) state.board[tile].owner=null;
  state.units.push({id:'lookout',type:'scout',seat:0,tile:row[6],hp:65,moves:3,maxHp:65,maxMoves:3});
  state.barbarians={camps:[],parties:[]};
  state.players[0].capital=60;
  state.players[0].influence=30;
  return state;
}

test('charters, natural growth and paid land orders stop at five hexes of a connected city',()=>{
  const state=corridor(),city=state.cities[0];
  assert.equal(hexDistance(city.tile,row[5]),5);
  city.borderProgress=7;
  const report=getCityExpansion(state,city.id);
  assert.equal(report.tile,row[5]);
  for(const action of [{type:'claim',tile:row[5]}, {type:'charterBorder',city:city.id,tile:row[5]}, {type:'end'}]) {
    const expanded=applyAction(state,0,action);
    assert.equal(expanded.board[row[5]].owner,0);
    assert.equal(getCityExpansion(expanded,city.id).tile,null);
    if(action.type==='end')continue;
    for(const owner of [null,1]){
      expanded.board[row[6]].owner=owner;
      const [offer]=getActions(expanded,0,row[6]);
      assert.equal(offer.enabled,false);
      assert.match(offer.reason,/five-hex border/);
      assert.equal(getActions(campaignView(expanded,0),0,row[6])[0].reason,offer.reason);
      assert.throws(()=>applyAction(expanded,0,{type:offer.type,tile:row[6]}),/five-hex border/);
    }
  }
  const historic=structuredClone(state);
  historic.board[row[6]].owner=0;
  const restored=migrateGame(JSON.parse(JSON.stringify(historic)));
  assert.equal(restored.board[row[6]].owner,0);
  assert.equal(getActions(restored,0,row[7])[0].enabled,false);
  // A nearby own city can sponsor a new claim, and the order records the actual origin.
  restored.cities.push({...city,id:'east',seat:0,tile:row[6]});
  const next=applyAction(restored,0,{type:'claim',tile:row[7]});
  assert.equal(next.log.findLast(e=>e.type==='claim').city,'east');
  assert.equal(next.board[row[7]].owner,0);
});

test('an isolated friendly holding cannot sponsor a paid claim even inside a city radius',()=>{
  const state=corridor();
  state.board[row[3]].owner=1;
  assert.equal(state.board[row[4]].owner,0);
  assert.equal(getActions(state,0,row[5])[0].enabled,false);
  assert.throws(()=>applyAction(state,0,{type:'claim',tile:row[5]}),/connected/);
  state.cities=[];
  assert.throws(()=>applyAction(state,0,{type:'claim',tile:row[5]}),/connected/);
});

test('legacy private quotes agree with debits in all eras, including a civic-only era advance',()=>{
  for(const [civics,technologies,neutral,contest,charter,policy,threshold] of [
    [[],[],0,5,6,3,8], [['conservation'],[],2,8,9,5,12], [[],['radio'],4,10,12,6,16]
  ]) {
    const state=corridor(),city=state.cities[0],player=state.players[0];
    delete state.warSupportRules; // A campaign saved before escalating outer-ring fees.
    player.civics=['charter',...civics];player.technologies=technologies;
    state.players[1].technologies=['radio']; // A rival's era never raises our prices.
    state.round=2;
    city.borderProgress=7;
    const view=campaignView(state,0);
    assert.equal(getCityExpansion(state,city.id).progress,7);
    assert.equal(getCityExpansion(state,city.id).required,threshold);
    for (const board of [state,view]) {
      assert.equal(getBorderCharter(board,0,city.id).cost,charter);
      assert.equal(getActions(board,0,row[5])[0].cost.influence,neutral);
      assert.equal(policyOptions(board,0).find(p=>p.id==='lectures').fee,0);
    }
    const chartered=applyAction(state,0,{type:'charterBorder',city:city.id,tile:row[5]});
    assert.equal(chartered.players[0].influence,30-charter);
    assert.equal(chartered.log.findLast(e=>e.type==='charterBorder').influence,charter);
    const claimed=applyAction(state,0,{type:'claim',tile:row[5]});
    assert.equal(claimed.players[0].influence,30-neutral);
    assert.equal(claimed.players[0].capital,56);
    assert.equal(claimed.actionsLeft,state.actionsLeft-1);
    state.board[row[5]].owner=1;
    assert.equal(getActions(campaignView(state,0),0,row[5])[0].cost.influence,contest);
    assert.equal(applyAction(state,0,{type:'contest',tile:row[5]}).players[0].influence,30-contest);
    const diplomacy=campaignView(state,0).intel.diplomacy.find(row=>row.seat===1).delegationOrder;
    assert.equal(diplomacy.cost,charter);
    assert.equal(applyAction(state,0,{type:'delegation',target:1}).players[0].influence,30-charter);
    player.policyRound=1;
    assert.equal(policyOptions(campaignView(state,0),0).find(p=>p.id==='lectures').fee,policy);
    assert.equal(applyAction(state,0,{type:'policy',item:'lectures'}).players[0].influence,30-policy);
    player.influence=contest-1;
    assert.equal(getActions(state,0,row[5])[0].enabled,false);
    assert.throws(()=>applyAction(state,0,{type:'contest',tile:row[5]}),new RegExp(`need ${contest} influence`));
  }
});

test('paid parcels reflect the sponsoring city, distance and era while free growth stays free',()=>{
  for(const [technologies,multiplier] of [[[],1],[['steam'],2],[['radio'],3]]) {
    const state=corridor(),city=state.cities[0],tile=row[5],player=state.players[0];
    player.influence=200;player.technologies=technologies;
    city.borderPurchases=2;
    const original=structuredClone(state),charter=(6+6+4)*multiplier,claim=(2+6+4)*multiplier,contest=(7+6+4)*multiplier;
    for(const board of [state,campaignView(state,0)]){
      assert.equal(getBorderCharter(board,0,city.id).cost,charter);
      assert.equal(getActions(board,0,tile)[0].cost.influence,claim);
    }
    for(const [action,fee] of [[{type:'claim',tile},claim],[{type:'charterBorder',tile,city:city.id},charter]]){
      const paid=applyAction(state,0,action);
      assert.equal(paid.players[0].influence,200-fee);
      assert.equal(paid.cities[0].borderPurchases,3);
      assert.equal(paid.log.findLast(e=>e.type===action.type).influence,fee);
    }
    assert.deepEqual(state,original);
    state.board[tile].owner=1;
    assert.equal(getActions(campaignView(state,0),0,tile)[0].cost.influence,contest);
    assert.equal(applyAction(state,0,{type:'contest',tile}).players[0].influence,200-contest);
    city.borderPurchases=4;
    const capped=getActions(state,0,tile)[0].cost.influence;
    city.borderPurchases=10;
    assert.equal(getActions(state,0,tile)[0].cost.influence,capped);
    state.board[tile].owner=null;
    city.borderProgress=getCityExpansion(state,city.id).required-1;
    player.influence=0;
    const grown=applyAction(state,0,{type:'end'});
    assert.equal(grown.board[tile].owner,0);
    assert.equal(grown.cities[0].borderPurchases,10);
    assert.equal(getCityExpansion(grown,city.id).tile,null);
  }
});
