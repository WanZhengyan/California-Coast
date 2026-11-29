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
  state.players[0].influence=250;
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
    const [offer]=getActions(expanded,0,row[6]);
    assert.equal(offer.enabled,false);
    assert.match(offer.reason,/five-hex border/);
    assert.equal(getActions(campaignView(expanded,0),0,row[6])[0].reason,offer.reason);
    assert.throws(()=>applyAction(expanded,0,{type:'claim',tile:row[6]}),/five-hex border/);
    expanded.board[row[6]]={...expanded.board[row[6]],owner:1};
    assert.deepEqual(getActions(expanded,0,row[6]),[]);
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

test('live legacy campaigns pay the new quoted fees in every era, including civic-only advances',()=>{
  for(const [civics,technologies,neutral,charter,delegation,policy,threshold] of [
    [[],[],15,21,16,3,8], [['conservation'],[],27,39,30,5,12], [[],['radio'],44,64,48,6,16], [['climateCompacts'],[],66,96,72,6,16]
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
    assert.equal(chartered.players[0].influence,250-charter);
    assert.equal(chartered.log.findLast(e=>e.type==='charterBorder').influence,charter);
    const claimed=applyAction(state,0,{type:'claim',tile:row[5]});
    assert.equal(claimed.players[0].influence,250-neutral);
    assert.equal(claimed.players[0].capital,56);
    assert.equal(claimed.actionsLeft,state.actionsLeft-1);
    state.board[row[5]].owner=1;
    assert.deepEqual(getActions(campaignView(state,0),0,row[5]),[]);
    assert.throws(()=>applyAction(state,0,{type:'contest',tile:row[5]}),/unavailable/);
    const diplomacy=campaignView(state,0).intel.diplomacy.find(row=>row.seat===1).delegationOrder;
    assert.equal(diplomacy.cost,delegation);
    assert.equal(applyAction(state,0,{type:'delegation',target:1}).players[0].influence,250-delegation);
    player.policyRound=1;
    assert.equal(policyOptions(campaignView(state,0),0).find(p=>p.id==='lectures').fee,policy);
    assert.equal(applyAction(state,0,{type:'policy',item:'lectures'}).players[0].influence,250-policy);
  }
});

test('paid parcels reflect the sponsoring city, distance and era while free growth stays free',()=>{
  for(const [technologies,civics,baseClaim,baseCharter,extra] of [[[],[],6,12,3],[['steam'],[],12,24,5],[['radio'],[],20,40,8],[[],['climateCompacts'],30,60,12]]) {
    const state=corridor(),city=state.cities[0],tile=row[5],player=state.players[0];
    player.influence=200;player.technologies=technologies;player.civics=civics;
    city.borderPurchases=2;
    const original=structuredClone(state),charter=baseCharter+5*extra,claim=baseClaim+5*extra;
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
    assert.deepEqual(getActions(campaignView(state,0),0,tile),[]);
    assert.throws(()=>applyAction(state,0,{type:'claim',tile}),/unavailable/);
    state.board[tile].owner=null;
    city.borderPurchases=6;
    const capped=getActions(state,0,tile)[0].cost.influence;
    city.borderPurchases=10;
    assert.equal(getActions(state,0,tile)[0].cost.influence,capped);
    city.borderProgress=getCityExpansion(state,city.id).required-1;
    player.influence=0;
    const grown=applyAction(state,0,{type:'end'});
    assert.equal(grown.board[tile].owner,0);
    assert.equal(grown.cities[0].borderPurchases,10);
    assert.equal(getCityExpansion(grown,city.id).tile,null);
  }
});

test('a resumed city uses its known paid acquisitions and rejects a stale price without a debit',()=>{
  const active=corridor(),city=active.cities[0],paid=row[5];
  delete active.warSupportRules;
  delete city.borderPurchases;
  active.log.push(
    {type:'claim',city:city.id,seat:0,influence:0,round:1,text:'An early land claim.'},
    {type:'border',city:city.id,seat:0,round:1,text:'Natural growth.'}
  );
  const original=JSON.parse(JSON.stringify(active));
  const quote=getBorderCharter(active,0,city.id);
  assert.equal(quote.cost,24); // 12 plus three outer rings and one documented purchase.
  assert.equal(getBorderCharter(campaignView(active,0),0,city.id).cost,quote.cost);
  const action={type:'charterBorder',city:city.id,tile:paid};
  const claim={type:'claim',tile:paid};
  for(const order of [action,claim,{type:'delegation',target:1}]){
    assert.throws(()=>applyAction(active,0,{...order,expectedInfluence:2}),/price changed/);
    assert.deepEqual(active,original);
  }
  const next=applyAction(active,0,{...action,expectedInfluence:quote.cost});
  assert.equal(next.cities[0].borderPurchases,2);
  assert.equal(next.players[0].influence,original.players[0].influence-24);
  assert.equal(next.log.findLast(e=>e.type==='charterBorder').influence,24);
  original.phase='finished';original.winners=[1];
  const archived=migrateGame(JSON.parse(JSON.stringify(original)));
  assert.deepEqual(archived.log,original.log);
  assert.deepEqual(archived.board,original.board);
  assert.deepEqual(archived.players,original.players);
  assert.deepEqual(archived.winners,[1]);
});
