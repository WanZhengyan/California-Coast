import assert from 'node:assert/strict';
import test from 'node:test';
import {canSeeDeposits} from '../docs/resources.js';
import {captureRoomOrder} from '../docs/room-turn.js';
import {roomFixture} from './room-fixture.js';

async function bay(t,allies=false) {
  // Pin the map seed, leaving authentication tickets and order receipts random.
  const random=crypto.getRandomValues.bind(crypto);
  t.mock.method(crypto,'getRandomValues',bytes=>
    bytes instanceof Uint32Array && bytes.length===1 ? bytes.fill(12) : random(bytes));
  const f=roomFixture(t);
  const host=await f.call('POST',{op:'create',name:'North',mapId:'sf',mapSize:'large',
    ...(allies && {seats:[0,0,1].map(team=>({kind:'human',team}))})},null,201);
  const {code}=host.room;
  const tokens=[host.token];
  for(const name of allies ? ['海湾','South'] : ['海湾']){
    tokens.push((await f.call('POST',{op:'join',code,name})).token);
  }
  const {room}=await f.launch(code,host.token);
  const read=async seat=>(await f.call('GET',{code},tokens[seat])).room;
  async function order(seat,type,tile){
    const view=await read(seat);
    const unit=view.game.units.find(u=>u.seat===seat && u.type==='settler');
    const action=type==='end'?{type}:{type,unit:unit.id,...(tile && {tile})};
    return (await f.call('POST',captureRoomOrder(view,action),tokens[seat])).room.game;
  }
  if(room.game.teamPhase?.team===1)await order(2,'end');
  return {order,view:async seat=>(await read(seat)).game};
}

// Inspect the projected board itself. A disabled map layer alone must not be
// able to hide a server disclosure from this check.
const deposits=game=>Object.fromEntries(Object.entries(game.board)
  .filter(([,cell])=>cell.resource).map(([tile,cell])=>[tile,cell.resource]));

test('opponents survey independently, remembering only what they saw after unlocking deposits',async t=>{
  const {view,order}=await bay(t);
  for(const seat of [0,1]){
    const opening=await view(seat);
    assert.equal(canSeeDeposits(opening,seat),false);
    assert.deepEqual(deposits(opening),{});
  }
  // Leave a grain field behind before spending the last movement on a survey.
  await order(0,'move','21,9');
  const chart=await order(0,'survey');
  assert.ok(chart.intel.explored.includes('23,7') && !chart.intel.visible.includes('23,7'));
  assert.equal(canSeeDeposits(chart,0),true);
  assert.deepEqual(deposits(chart),{'19,9':'fish','23,9':'citrus'});
  assert.deepEqual(deposits(await view(1)),{});

  await order(0,'end');
  const rival=await order(1,'found');
  assert.equal(canSeeDeposits(rival,1),true);
  assert.ok(Object.keys(deposits(rival)).length>0);
  assert.ok(Object.keys(deposits(rival)).every(id=>rival.intel.visible.includes(id)));
  await order(1,'end');
  await order(0,'move','22,9');
  const returned=await view(0);
  assert.ok(returned.intel.visible.includes('23,7') && !returned.intel.visible.includes('19,9'));
  assert.deepEqual(deposits(returned),{'19,9':'fish','23,9':'citrus','23,7':'grain'});
});

test('one team survey lights both allied starting areas but no rival resources',async t=>{
  const {view,order}=await bay(t,true);
  const allyBefore=await view(1);
  assert.equal(canSeeDeposits(allyBefore,1),false);
  assert.deepEqual(deposits(allyBefore),{});
  const surveyor=await order(0,'survey');
  const ally=await view(1);
  assert.equal(ally.players[1].surveyEnabled,false);
  assert.equal(canSeeDeposits(ally,1),true);
  assert.deepEqual(deposits(ally),deposits(surveyor));
  assert.equal(ally.board['23,9'].resource,'citrus');
  assert.equal(ally.board['11,6'].resource,'fish');
  assert.ok(Object.keys(deposits(ally)).every(id=>ally.intel.visible.includes(id)));
  const rival=await view(2);
  assert.equal(canSeeDeposits(rival,2),false);
  assert.deepEqual(deposits(rival),{});
});
