import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,campaignView,chooseBotAction,createGame,getMap,getStats,migrateGame} from '../docs/rules.js';
import {validVictoryMode} from '../docs/victory-rules.js';
const duo=[{name:'Coast'},{name:'Sierra'}];
test('new campaign modes advance beyond 30, high civic scores are informational',()=>{
  for(const mode of ['standard','conquest','science']){
    let s=createGame(duo,'la',{seed:39,victoryMode:mode});
    s.round=30;
    for(const b of Object.values(s.board).slice(0,90))Object.assign(b,{owner:0,level:2});
    assert(getStats(s,0).score>125);
    s=applyAction(applyAction(s,0,{type:'end'}),1,{type:'end'});
    assert.equal(s.phase,'playing');assert.equal(s.round,31);
    assert.equal(campaignView(s,1).victoryMode,mode);
  }
  assert(!validVictoryMode('civic'));assert.throws(()=>createGame(duo,'la',{victoryMode:'civic'}));
  assert.throws(()=>createGame(['You'],'la',{practice:true,victoryMode:'conquest'}));
});
test('old saved rules remain separate from new default standard',()=>{
  const current=createGame(duo,'sd',{seed:7});
  assert.equal(current.victoryMode,'standard');
  const old=createGame(duo,'sd',{seed:7,legacyVictory:true});
  assert.equal(old.victoryMode,undefined);assert.deepEqual(migrateGame(JSON.parse(JSON.stringify(old))),old);
  old.round=30;
  assert.equal(applyAction(applyAction(old,0,{type:'end'}),1,{type:'end'}).victoryReason,'civic');
});
import {getProductionOptions,getResearchOptions} from '../docs/rules.js';
import {SCIENCE_PROJECT,scienceProgress,FUTURE_TECH_IDS} from '../docs/victory-rules.js';

test('all three modes offer the same five discoveries across saved research paces; only Science and Standard award victory',()=>{
  for(const victoryMode of ['science','standard','conquest'])for(const researchPace of [0,1,2]){
    const scienceVictory=victoryMode!=='conquest';
    let s=createGame(duo,'la',{seed:39,victoryMode,researchPace});
    delete s.futureCouncil;
    s=applyAction(s,0,{type:'found',unit:s.units[0].id});
    const city=s.cities[0].id;
    s.players[0].technologies.push('radio','motorization','industry');
    assert.equal(s.futureCouncil,1);
    const future=state=>getResearchOptions(state,0).filter(t=>FUTURE_TECH_IDS.includes(t.item));
    assert.deepEqual(future(s).map(t=>t.cost),[400,600,900,1350,2025]);
    assert(future(s).every(option=>option.locked));
    s.players[0].science=getResearchOptions(s,0).find(option=>option.item==='rocketry').cost;
    s=applyAction(s,0,{type:'research',item:'rocketry'});
    assert(!getProductionOptions(s,city).some(option=>option.item==='orbitalSurvey'));
    assert.throws(()=>applyAction(s,0,{type:'produce',city,item:'orbitalSurvey'}));
    for(const [i,id] of FUTURE_TECH_IDS.entries()){
      const available=future(s).filter(option=>option.enabled);
      assert.deepEqual(available.map(option=>option.item),[id]);
      s.players[0].science=available[0].cost+7;
      s=applyAction(s,0,{type:'research',item:id});
      assert.equal(s.players[0].science,7);
      assert(future(campaignView(s,0)).find(t=>t.item===id).completed);
      if(scienceVictory)assert.equal(scienceProgress(campaignView(s,0),0).completedFuture,i+1);
      assert.equal(scienceProgress(campaignView(s,1),0),null);
      assert.equal(s.phase,scienceVictory && i===4?'finished':'playing');
    }
    if(scienceVictory){
      assert.equal(s.victoryReason,'science');
      assert.deepEqual(s.winners,[0]);
      assert.equal(campaignView(s,1).scienceVictoryMethod,'future');
    }else{
      assert.equal(applyAction(s,0,{type:'end'}).turn,1);
      assert.equal(scienceProgress(s,0),null);
    }
  }
});

test('the final future discovery is individual and wins for every ally on its harvest',()=>{
  let s=createGame(['A','B','C'],'sf',{seed:7,victoryMode:'standard',teams:[0,1,0],simultaneousTeams:true});
  s=applyAction(s,2,{type:'found',unit:s.units.find(u=>u.seat===2).id});
  s.players[0].technologies.push(...FUTURE_TECH_IDS.slice(0,4));
  s.players[2].technologies.push('rocketry');
  assert.throws(()=>applyAction(s,2,{type:'research',item:'interstellarNavigation'}));
  s.players[2].technologies.push(...FUTURE_TECH_IDS.slice(0,4));
  s.players[2].science=2024;
  s=applyAction(s,2,{type:'research',item:'interstellarNavigation'});
  assert.equal(s.phase,'playing');
  s=applyAction(s,2,{type:'end'});
  assert.equal(s.phase,'playing');
  s=applyAction(s,0,{type:'end'});
  assert.equal(s.victoryReason,'science');assert.deepEqual(s.winners,[0,2]);
  assert.equal(s.log.at(-1).text,'Team A won a science victory.');
});

test('legacy civic contests retain their original research catalog',()=>{
  let old=createGame(duo,'sf',{seed:7,legacyVictory:true});
  old=applyAction(old,0,{type:'found',unit:old.units[0].id});
  old.players[0].technologies.push('rocketry');
  assert(!getProductionOptions(old,old.cities[0].id).some(x=>x.item==='orbitalSurvey'));
  assert(!getResearchOptions(old,0).some(x=>x.item==='rocketry' || FUTURE_TECH_IDS.includes(x.item)));
  assert.throws(()=>applyAction(old,0,{type:'research',item:'orbitalSystems'}));
});

function addMilitia(state,seat,target) {
  const map=getMap(state);
  const tile=map.neighbors(target).find(id=>!['ocean','mountains'].includes(map.byId[id].terrain)
    && !state.units.some(unit=>unit.tile===id) && !state.cities.some(city=>city.tile===id));
  assert.ok(tile);
  const id='militia-'+state.nextId++;
  state.units.push({id,type:'melee',seat,tile,hp:100,maxHp:100,moves:2,maxMoves:2});
  return id;
}
test('a science-only survivor keeps taking turns after a conquest-worthy capital capture',()=>{
  for (const mode of ['science','conquest']) {
    let s=createGame(duo,'la',{seed:39,victoryMode:mode});
    for (let seat=0;seat<2;seat++) {
      s=applyAction(s,seat,{type:'found',unit:s.units.find(u=>u.seat===seat).id});
      s=applyAction(s,seat,{type:'end'});
    }
    const target=s.cities.find(city=>city.seat===1);
    target.hp=1;
    const strike={type:'attack',unit:addMilitia(s,0,target.tile),tile:target.tile};
    if(mode==='conquest')assert.deepEqual(chooseBotAction(s),strike);
    s=applyAction(s,0,strike);
    assert.equal(s.phase,'playing');assert.ok(!s.players[1].eliminated);
    s=applyAction(s,0,{type:'resolveCapture',city:target.id,item:'keep'});
    assert(s.players[1].eliminated);
    if(mode==='conquest')assert.equal(s.victoryReason,'conquest');
    else {
      for(let i=0;i<3;i++) {
        const previous=s.round;
        s=applyAction(s,0,{type:'end'});
        assert.equal(s.phase,'playing');assert.equal(s.turn,0);assert.equal(s.round,previous+1);
      }
    }
  }
});
test('holding all original capitals cannot win while another civilization still has a city',()=>{
  let s=createGame(['A','B','C'],'la',{seed:47,victoryMode:'conquest'});
  for(let seat=0;seat<3;seat++){
    if(seat!==2)s=applyAction(s,seat,{type:'found',unit:s.units.find(u=>u.seat===seat).id});
    s=applyAction(s,seat,{type:'end'});
  }
  // B retains a secondary city even after losing its original capital.
  const founder=s.units.find(u=>u.seat===2);
  const second=getMap(s).tiles.find(t=>t.terrain==='urban' && s.board[t.id].owner===null && t.id!==founder.tile);
  s.cities.push({...s.cities[1],id:'second',tile:second.id,originalSeat:null});
  const target=s.cities.find(c=>c.originalSeat===1);target.hp=1;
  s=applyAction(s,0,{type:'attack',unit:addMilitia(s,0,target.tile),tile:target.tile});
  s=applyAction(s,0,{type:'resolveCapture',city:target.id,item:'keep'});
  assert.equal(s.phase,'playing');assert(!s.players[1].eliminated);
  // B eliminates C's never-founded settler. A already holds all actual capitals.
  s=applyAction(s,0,{type:'end'});
  s.units.find(u=>u.id===founder.id).hp=1;
  s=applyAction(s,1,{type:'attack',unit:addMilitia(s,1,founder.tile),tile:founder.tile});
  assert.equal(s.phase,'playing');
  assert.equal(s.players[2].eliminated,true);
  assert.ok(!s.players[1].eliminated);
  s=applyAction(s,1,{type:'end'});
  const finalCity=s.cities.find(city=>city.seat===1);
  finalCity.hp=1;
  const lastStrike={type:'attack',unit:addMilitia(s,0,finalCity.tile),tile:finalCity.tile};
  assert.deepEqual(chooseBotAction(s),lastStrike);
  s=applyAction(s,0,lastStrike);
  s=applyAction(s,0,{type:'resolveCapture',city:finalCity.id,item:'keep'});
  assert.equal(s.phase,'finished');assert.equal(s.victoryReason,'conquest');
  assert.deepEqual(s.winners,[0]);
});
test('an autonomous science campaign researches all five future discoveries from the untouched settler opening',()=>{
  let state=createGame(duo,'sd',{seed:417005,victoryMode:'science'});
  const milestones=new Set();
  for(let order=0;order<3500 && state.phase==='playing';order++){
    const action=chooseBotAction(state);
    milestones.add(action.type+'/'+action.item);
    state=applyAction(state,state.turn,action);
  }
  assert(milestones.has('research/rocketry'));for(const id of FUTURE_TECH_IDS)assert(milestones.has('research/'+id));
  assert.equal(state.victoryReason,'science');
});


test('switching a city away from its launch preserves private, resumable mission progress',()=>{
  let s=createGame(duo,'sd',{seed:53,victoryMode:'science'});
  s=applyAction(s,0,{type:'found',unit:s.units[0].id});
  const city=s.cities[0].id, name=s.cities[0].name;
  s.players[0].technologies.push('rocketry');
  delete s.futureCouncil;
  s.cities[0].productionRevision=1;
  s.cities[0].queue={item:'orbitalSurvey',required:60,progress:0};
  s=applyAction(applyAction(s,0,{type:'end'}),1,{type:'end'});
  const earned=s.cities[0].queue.progress;
  assert(earned>0);
  const switchTo=item=>s=applyAction(s,0,{type:'switchProduction',city,item,expected:s.cities[0].productionRevision});
  switchTo('scout');
  const restored=JSON.parse(JSON.stringify(s));
  const parked=scienceProgress(campaignView(restored,0),0);
  assert.equal(parked.cityName,name);assert.equal(parked.production,earned);assert.equal(parked.paused,true);
  assert.equal(scienceProgress(campaignView(restored,1),0),null);
  const projected=campaignView(restored,0);
  projected.cities.push({...projected.cities[0],id:'other',name:'Second city',queue:{item:'orbitalSurvey',progress:earned}});
  assert.equal(scienceProgress(projected,0).cityName,'Second city');
  projected.cities[1].queue.progress=earned-1;
  assert.equal(scienceProgress(projected,0).cityName,name);
  switchTo('orbitalSurvey');
  const resumed=scienceProgress(campaignView(s,0),0);
  assert.equal(resumed.production,earned);assert.equal(resumed.paused,false);
  s.cities[0].queue.progress=59;
  const initial=s.players[0].science, income=getStats(s,0).scienceIncome;
  s=applyAction(s,0,{type:'end'});
  assert.equal(s.phase,'playing');assert.equal(s.players[0].science,initial+income+60);
  assert.equal(s.cities[0].queue,null);
  assert(!getProductionOptions(s,city).some(o=>o.item===SCIENCE_PROJECT.id));
});
