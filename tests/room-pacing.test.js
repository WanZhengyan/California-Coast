import assert from 'node:assert/strict';
import test from 'node:test';
import {markTurnHandoff,remainingTurnDelay} from '../lib/room-pacing.js';

function watchedRoom() {
  return {
    members:[{spectators:[{enabled:false},{enabled:true}]},{controller:'agent'}],
    game:{phase:'playing',round:1,turn:0,teamPhase:{team:0}}
  };
}

test('a watched agent match holds the opening and each new side for one second of server time',()=>{
  const room=watchedRoom();
  markTurnHandoff(room,null,100);
  assert.equal(remainingTurnDelay(room,100),1000);
  assert.equal(remainingTurnDelay(room,1099),1);
  assert.equal(remainingTurnDelay(room,1100),0);
  let previous=room.game;
  room.game={...previous,turn:1}; // Another player on the same team is ready.
  markTurnHandoff(room,previous,1400);
  assert.equal(remainingTurnDelay(room,1400),0);
  previous=room.game;
  room.game={...previous,teamPhase:{team:1}};
  markTurnHandoff(room,previous,1550);
  const loaded=JSON.parse(JSON.stringify(room));
  assert.equal(remainingTurnDelay(loaded,1600),950);
  loaded.members[0].spectators[1].enabled=false;
  assert.equal(remainingTurnDelay(loaded,1600),0);
  previous=room.game;
  room.game={...previous,phase:'finished'};
  markTurnHandoff(room,previous,1600);
  assert.equal(remainingTurnDelay(room,1600),0);
});

test('sequential turns, ordinary matches and unopened observer galleries keep their intended pace',()=>{
  const room=watchedRoom();
  delete room.game.teamPhase;
  const previous=room.game;
  room.game={...previous,turn:1};
  markTurnHandoff(room,previous,100);
  assert.equal(remainingTurnDelay(room,100),1000);
  for(const members of [[{},{}],[{}, {controller:'agent'}],[{spectators:[{enabled:true}]}, {bot:true}]]) {
    const ordinary={...room,members};
    markTurnHandoff(ordinary,previous,100);
    assert.equal(remainingTurnDelay(ordinary,100),0);
    assert.equal(ordinary.members[0].turnReadyAt,undefined);
  }
});
