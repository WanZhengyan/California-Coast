import assert from 'node:assert/strict';
import test from 'node:test';
import {createSpectatorPlayback,newSpectatorEvents,spectatorFrames} from '../docs/spectator-actions.js';
import {spectatorBeats} from '../docs/spectator-board.js';

function clock() {
  let time=0,id=0;
  const timers=new Map(),history=[];
  const playback=createSpectatorPlayback({
    now:()=>time,
    later(fn,ms){timers.set(++id,{fn,due:time+ms});return id;},
    cancel(key){timers.delete(key);},
    show:frame=>history.push([time,frame.event.type,frame.event.tile]),
    settle:()=>history.push([time,'settled'])
  });
  function tick(ms) {
    const end=time+ms;
    while(timers.size){
      assert.equal(timers.size,1,'one timer owns the visible action');
      const [key,next]=timers.entries().next().value;
      if(next.due>end)break;
      time=next.due;timers.delete(key);next.fn();
    }
    time=end;
  }
  return {playback,timers,history,tick};
}

const move={round:5,seat:0,type:'move',unit:'u1',from:'1,0',tile:'2,0',path:['1,0','2,0']};
const attack={round:5,seat:0,type:'attack',unit:'u1',from:'2,0',tile:'3,0',battleId:4};
const work={round:5,seat:0,type:'complete',city:'c1',tile:'0,0',item:'workshop'};
const academy={...work,city:'c2',tile:'6,0',item:'academy'};
const state={units:[{id:'u1',tile:'2,0'}],cities:[],board:{}};

for(const speed of [1,2,4,8,16,32]){
  test(`at ${speed}× moves, attacks and simultaneous city completions each finish in order`,()=>{
    const {playback,history,timers,tick}=clock();
    playback.setSpeed(speed);
    playback.append(spectatorFrames(null,state,[move,attack,work,academy]));
    assert.equal(playback.length,4);
    tick(15000/speed);
    assert.deepEqual(history,[
      [0,'move','2,0'],[3000/speed,'attack','3,0'],[7000/speed,'complete','0,0'],
      [11000/speed,'complete','6,0'],[15000/speed,'settled']
    ]);
    assert.equal(timers.size,0);
  });
}

test('polls can append while a clip plays; repeated snapshots and two speed changes neither restart nor skip it',()=>{
  const {playback,history,timers,tick}=clock();
  let log=[attack];
  playback.append(spectatorFrames(null,state,log));
  tick(1000);playback.setSpeed(2);
  const more=[attack,work,academy];
  playback.append(spectatorFrames(state,state,newSpectatorEvents(log,more)));
  log=more;
  tick(500);playback.setSpeed(4);
  playback.append(spectatorFrames(state,state,newSpectatorEvents(log,structuredClone(log))));
  tick(499);assert.equal(history.length,1);
  tick(1);assert.deepEqual(history.at(-1),[2000,'complete','0,0']);
  tick(250);playback.setSpeed(1);
  tick(2999);assert.equal(history.length,2);
  tick(1);assert.deepEqual(history.at(-1),[5250,'complete','6,0']);
  playback.clear();tick(30000);
  assert.equal(timers.size,0);assert.equal(playback.length,0);assert.equal(history.length,3);
});

test('earlier frames retain a later moving unit at its known origin and reveal each completed facility in turn',()=>{
  const events=[work,move,{...move,from:'2,0',tile:'4,0',path:['2,0','3,0','4,0']},academy];
  const cities=[
    {id:'c1',buildings:['workshop'],buildingSites:{workshop:'0,1'}},
    {id:'c2',buildings:['academy'],buildingSites:{academy:'6,1'}}
  ];
  const before={units:[{id:'u1',tile:'1,0'}],cities:cities.map(c=>({...c,buildings:[],buildingSites:{}})),
    board:{'0,1':{},'6,1':{}}};
  const next={units:[{id:'u1',tile:'4,0'}],cities,board:{'0,1':{facility:'workshop'},'6,1':{facility:'academy'}}};
  const frames=spectatorFrames(before,next,events);
  assert.deepEqual(frames.map(f=>f.state.units[0].tile),['1,0','2,0','4,0','4,0']);
  assert.deepEqual(frames.map(f=>f.state.cities[1].buildings.length),[0,0,0,1]);
  assert.deepEqual(frames.map(f=>f.state.board['6,1'].facility),[undefined,undefined,undefined,'academy']);
  assert.equal(frames[0].state.cities[0].buildings[0],'workshop');
  assert.equal(before.units[0].tile,'1,0');
  assert.equal(next.units[0].tile,'4,0');
  assert.deepEqual(spectatorBeats([work,academy],1500,4).map(b=>b.ms),[2000,4000]);
});

test('city groups share one timed scene while moves and battles retain their own map frames',()=>{
  const batch='5.0.12', before={units:[{id:'u1',tile:'1,0'}],
    cities:[{id:'c1',buildings:[],buildingSites:{}},{id:'c2',buildings:[],buildingSites:{}}],board:{}};
  const next={units:[{id:'u1',tile:'2,0'}],cities:[{id:'c1',buildings:['workshop'],buildingSites:{}},
    {id:'c2',buildings:['academy'],buildingSites:{}}],board:{}};
  const order=[move,{...work,cityBatch:batch},{...academy,cityBatch:batch},attack];
  const frames=spectatorFrames(before,next,order);
  assert.deepEqual(frames.map(frame=>[frame.event.type,frame.ms]),[['move',3000],['complete',4000],['attack',4000]]);
  assert.deepEqual(frames[0].state.cities.map(c=>c.buildings.length),[0,0]);
  assert.deepEqual(frames[1].state.cities.map(c=>c.buildings.length),[1,1]);
  assert.deepEqual(frames[1].event.cityEvents.map(event=>event.city),['c1','c2']);
  const joined=spectatorBeats(order,1250,4);
  assert.deepEqual(joined.map(beat=>[beat.event.type,beat.ms]),[['complete',1000],['attack',4000]]);
  assert.deepEqual(spectatorFrames(before,next,joined.map(beat=>beat.event))[0].event.cityEvents.map(e=>e.city),['c1','c2']);
  assert.deepEqual(newSpectatorEvents([work],[{...work,cityBatch:batch}]).length,1);
});
