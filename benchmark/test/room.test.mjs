import {test} from 'node:test';
import assert from 'node:assert/strict';
import {setImmediate} from 'node:timers/promises';
import {playRoomAgent} from '../../docs/agent-client.js';
import {roomFixture} from '../../tests/room-fixture.js';
import {chooseAction} from '../strategy.mjs';

// Exercise the exported strategy through the same client and in-memory
// room service used by the game. No public room or model transport is used.
test('both benchmark agents can found a city and complete a room turn', {timeout:20000}, async t=>{
  const {call,fetch,sqlite}=roomFixture(t);
  const {room:{code}}=await call('POST',{
    op:'create',name:'Observer',hostRole:'spectator',spectatorSeats:[true,false],
    seats:[{kind:'agent',team:0},{kind:'agent',team:1}]
  },undefined,201);
  const stop=new AbortController();
  t.after(()=>stop.abort());
  t.mock.timers.enable({apis:['Date'],now:Date.now()});
  const done=new Set();
  let polls=0;
  const wait=async ms=>{
    if(++polls>500)throw Error('Unexpected polling loop');
    t.mock.timers.tick(ms);
    await setImmediate();
  };
  const clients=['North','South'].map((name,i)=>playRoomAgent({
    server:'https://game.test',code,name,ticket:String(i+1).repeat(48),
    fetchImpl:fetch,wait,chooseAction,signal:stop.signal,
    onEvent(e){
      if(e.type==='order' && e.action==='end')done.add(e.seat);
      if(done.size===2)stop.abort();
    }
  }));
  const results=await Promise.allSettled(clients);
  for(const r of results)assert.equal(r.reason?.name,'AbortError',r.reason?.message);
  const state=JSON.parse(sqlite.prepare('SELECT game FROM game_rooms WHERE code = ?').get(code).game);
  assert.equal(state.round,2);
  assert.deepEqual(state.cities.map(c=>c.originalSeat).sort(),[0,1]);
});
