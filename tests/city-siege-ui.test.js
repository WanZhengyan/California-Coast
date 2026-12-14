import test from 'node:test';
import assert from 'node:assert/strict';
import {citySiegeReadout} from '../docs/city-siege-ui.js';
import {cityAttackHint,combatOutcome} from '../docs/attack-mode.js';
import {captureDecisionBody} from '../docs/capture-decision-ui.js';
import {translate} from '../docs/i18n.js';

const city={id:'a',tile:'1,1',seat:0,hp:1,maxHp:100};
const state={players:[{},{}],units:[{id:'g',type:'melee',seat:0,tile:'1,1',hp:68,maxHp:100}]};
test('the city inspector explains visible garrison defense, the one-HP duel and the exact recovery harvest',()=>{
  const en=citySiegeReadout(state,{...city,occupationHarvests:3},'en').join(' ');
  assert.match(en,/Garrison · Militia/);assert.match(en,/1 HP, the next attack hits the garrison/);
  assert.match(en,/3 more owner harvests/);assert.match(en,/\+20 HP on harvest 4/);
  const zh=citySiegeReadout({...state,units:[]},{...city,occupationHarvests:1},'zh-CN').join(' ');
  assert.match(zh,/无作战驻军/);assert.match(zh,/第 2 次收获恢复 20 生命/);
  assert.match(citySiegeReadout(state,{...city,hp:99},'en').join(' '),/\+1 HP/);
  assert.deepEqual(citySiegeReadout({...state,intel:{visible:[]}},city,'en'),[]);
});
test('the bilingual assault forecast distinguishes guard damage, clearing a guard by firing, and same-assault occupation',()=>{
  const cases=[
    [{siegeStage:'city',garrisonType:'melee'},/city first/,/先打城市/],
    [{siegeStage:'city',defenderType:'city'},/pauses city repairs/,/下次收获/],
    [{siegeStage:'occupation',advances:false},/current position/,/原地占领/],
    [{siegeStage:'garrison'},/defending combat unit/,/打击守城部队/],
    [{siegeStage:'garrison',defeated:true},/removes the guard/,/击败驻军/],
    [{siegeStage:'garrison',capture:true},/occupies the city in this assault/,/占领城市/],
  ];
  for(const [forecast,en,zh] of cases){
    const text=cityAttackHint(forecast,{},city);
    assert.match(text,en);assert.match(translate(text,'zh-CN'),zh);
  }
});
test('the breach inspector shows if another shot can take the city and when repairs resume',()=>{
  const breached={...city,hp:0,breach:true};
  const guard=citySiegeReadout(state,breached,'en').join(' ');
  assert.match(guard,/defeat the last guard/);assert.match(guard,/20 HP on harvest 2/);
  const clear=citySiegeReadout({...state,units:[]},breached,'zh-CN').join(' ');
  assert.match(clear,/战舰再攻击一次即可占领/);assert.match(clear,/第 2 次收获恢复 20 生命/);
});
test('the disposition preview describes protection on recapture and the new three-harvest repair pause',()=>{
  const report={heldTiles:8,retainedTiles:8,foundingTiles:5,population:4,keptPopulation:4,count:2,limit:5,disputed:true,canKeep:true,occupationHarvests:3,recoveryHp:20,cityHp:1,penalty:{turns:3,gold:4,influence:3}};
  for(const [lang,a,b] of [['en',/preserves all current residents and tiles/,/cannot heal for 3 owner harvests/],['zh-CN',/保留将留下全部现有人口和领土/,/第四次起每次最多恢复 20 生命/]]){
    const html=captureDecisionBody(report,'Coast',lang);
    assert.match(html,a);assert.match(html,b);
  }
});

test('a city bombardment always renders a translated outcome for archers and ships',()=>{
  const f={defenderType:'city',capture:false,defeated:false,attackerDefeated:false};
  for(const unit of [{range:2,captures:false},{range:1,domain:'sea',captures:false}]){
    const message=combatOutcome(f,city,unit);
    assert.match(message,/0 HP/);
    assert.match(translate(message,'zh-CN'),/[一-龥]/);
  }
  assert.match(combatOutcome(f,city,{captures:true}),/hold/);
  const capture=combatOutcome({...f,capture:true},city,{captures:true});
  assert.match(translate(capture,'zh-CN'),/占领/);
});
