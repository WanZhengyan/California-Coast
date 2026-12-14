import assert from 'node:assert/strict';
import {applyAction} from '../docs/rules.js';
import {hash,opening} from './game.mjs';
import {engineDigest} from './run.mjs';
import {readJSON,readRows} from './report.mjs';
import {schedule} from './config.mjs';

// Replay the recorded orders without regenerating decisions or contacting any service.
export async function replay(dir){
  const manifest=readJSON(dir,'manifest.json'),c=manifest.config;
  const status=readJSON(dir,'status.json');
  const jobs=schedule(c), events=readRows(dir,'actions.jsonl');
  let event=await events.next(), games=0, committed=0;
  for await(const g of readRows(dir,'games.jsonl')){
    const planned=jobs.next().value;
    assert.ok(planned,'Extra game');
    for(const [key,val] of Object.entries(planned))assert.deepEqual(g[key],val,'Mismatch in '+key);
    let state=opening(c,g), attempts=0,forced=0;
    assert.equal(hash(state),g.initialHash,'Opening changed: '+g.gameId);
    assert.equal(state.turn,g.firstSeat);
    assert.deepEqual(state.players.map(p=>p.faction),g.factions);
    while(!event.done && event.value.gameId===g.gameId){
      const e=event.value;
      assert.equal(e.seq,attempts+forced+1);
      assert.equal(e.seat,state.turn);
      assert.equal(e.round,state.round);
      assert.equal(e.route,g.route);
      assert.equal(e.seed,g.seed);
      assert.equal(e.model,g.seats[e.seat]);
      if(e.kind==='forced')forced++;
      else {
        assert.equal(e.kind,'attempt');
        assert.equal(e.legal,!e.error);
        attempts++;
      }
      if(e.kind==='forced'|| e.legal){
        state=applyAction(state,e.seat,e.action);
        committed++;
      } else if(e.error==='engine_rejected') {
        assert.throws(()=>applyAction(state,e.seat,e.action));
      } else assert.equal(e.action,null);
      event=await events.next();
    }
    assert.equal(attempts,g.attempts);
    assert.equal(forced,g.forced);
    assert.equal(hash(state),g.finalHash,'Final state changed: '+g.gameId);
    assert.deepEqual(state.winners.map(s=>g.seats[s]),g.winners);
    assert.equal(state.victoryReason??null,g.reason);
    assert.equal(state.phase==='finished',g.status==='finished');
    assert.deepEqual(state.players.map(p=>p.score),g.scores);
    if(g.status==='round_limit')assert.ok(state.round>c.rounds);
    games++;
  }
  assert.equal(event.done,true,'Unmatched actions');
  assert.equal(games,status.gamesLogged);
  if(!status.stopped)assert.ok(jobs.next().done,'Missing games');
  return {games,committed,sameEngineFiles:engineDigest()===manifest.engine};
}
