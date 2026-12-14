import test from 'node:test';
import assert from 'node:assert/strict';
import {cityOccupantLoss,citySiegeReadout} from '../docs/city-siege-ui.js';
import {cityAttackHint,combatOutcome,siegeQuote} from '../docs/attack-mode.js';
import {captureDecisionBody} from '../docs/capture-decision-ui.js';
import {translate} from '../docs/i18n.js';

const city={id:'a',tile:'1,1',seat:0,hp:1,maxHp:100};
const state={players:[{},{}],units:[{id:'g',type:'melee',seat:0,tile:'1,1',hp:68,maxHp:100}]};
test('the city inspector explains visible garrison defense, the last point of city health and the exact recovery harvest',()=>{
  const en=citySiegeReadout(state,{...city,occupationHarvests:3},'en').join(' ');
  assert.match(en,/Garrison · Militia/);assert.match(en,/1 HP, a ranged strike will bring the city to 0 HP/);
  assert.match(en,/3 more owner harvests/);assert.match(en,/\+20 HP on harvest 4/);
  const zh=citySiegeReadout({...state,units:[]},{...city,occupationHarvests:1},'zh-CN').join(' ');
  assert.match(zh,/连带伤害四舍五入为 0/);assert.match(zh,/第 2 次收获恢复 20 生命/);
  assert.match(citySiegeReadout(state,{...city,hp:99},'en').join(' '),/\+1 HP/);
  assert.deepEqual(citySiegeReadout({...state,intel:{visible:[]}},city,'en'),[]);
});
test('damage previews show the actual loss for each occupant, even when rounded or lethal',()=>{
  assert.equal(cityOccupantLoss({type:'melee',hpBefore:8,hpAfter:3}),'Militia · 8 → 3 HP (−5)');
  assert.equal(cityOccupantLoss({type:'melee',hpBefore:8,hpAfter:8},'zh-CN'),'民兵 · 8 → 8 生命');
  const casualty={type:'builder',hpBefore:2,hpAfter:0};
  assert.equal(cityOccupantLoss(casualty),'Builder · 2 → 0 HP (−2) · defeated');
  assert.equal(cityOccupantLoss(casualty,'zh-CN'),'建设者 · 2 → 0 生命 (−2) · 阵亡');
});
test('the city inspector displays the guard’s current strength and health contribution but no civilian bonus',()=>{
  const read=(type,hp,lang)=>citySiegeReadout({...state,units:[{...state.units[0],type,hp}]},{...city,hp:50},lang).join(' ');
  assert.match(read('melee',100,'en'),/42 base strength · 100\/100 HP.*defense \+13, melee retaliation \+13.*25%/);
  assert.match(read('melee',50,'zh-CN'),/基础战力 42，生命 50\/100.*城防 \+6，近战反击 \+6.*25%/);
  const builder=read('builder',20,'en');
  assert.match(builder,/25%/);assert.doesNotMatch(builder,/City defense/);
});
test('the bilingual assault forecast distinguishes wall damage, field combat and entry after a melee victory',()=>{
  const cases=[
    [{siegeStage:'city',garrisonType:'melee'},/25% of the HP the city loses/,/25%，四舍五入/],
    [{siegeStage:'city',siegeOccupants:['builder']},/25% of the HP the city loses/,/25%，四舍五入/],
    [{siegeStage:'city',defenderType:'city'},/pauses city repairs/,/下次收获/],
    [{siegeStage:'city',defenderType:'city',cityHpAfter:0},/Move a combat unit/,/移入空城/],
    [{siegeStage:'garrison'},/Field combat/,/野战规则/],
    [{siegeStage:'garrison',defeated:true,siegeOccupants:['guard','builder']},/Other units/,/其他单位/],
    [{siegeStage:'garrison',defeated:true,siegeOccupants:['guard']},/Move a combat unit inside/,/移入城内/],
    [{siegeStage:'garrison',capture:true},/enter the city/,/进城占领/],
  ];
  for(const [forecast,en,zh] of cases){
    const text=cityAttackHint(forecast,{},city);
    assert.match(text,en);assert.match(translate(text,'zh-CN'),zh);
  }
});
test('the breach inspector hides obsolete defense bonuses, explains entry and shows when repairs resume',()=>{
  const breached={...city,hp:0,breach:true,buildings:['walls']};
  const guard=citySiegeReadout(state,breached,'en').join(' ');
  assert.doesNotMatch(guard,/counterdamage/);
  assert.match(guard,/no longer protects the Militia/);assert.match(guard,/20 HP on harvest 2/);
  const clear=citySiegeReadout({...state,units:[]},breached,'zh-CN').join(' ');
  const friendly={...state,intel:{seat:1,visible:[city.tile]},teams:[0,0]};
  assert.match(citySiegeReadout(friendly,breached,'en').join(' '),/Hold the center/);
  assert.match(citySiegeReadout({...friendly,units:[]},breached,'zh-CN').join(' '),/派兵/);
  assert.equal(translate('Battery disabled at 0 HP.','zh-CN'),'城市生命为 0，炮台停用。');
  const civilian=citySiegeReadout({...state,units:[{...state.units[0],type:'builder'}]},breached,'zh-CN').join(' ');
  assert.match(civilian,/野战规则/);assert.doesNotMatch(civilian,/城内无单位/);
  assert.match(clear,/战斗单位移入即可占领/);assert.match(clear,/第 2 次收获恢复 20 生命/);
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

test('ranged zero-HP forecasts keep ownership and a changed occupant invalidates the quote',()=>{
  const forecast={defenderType:'city',cityHpAfter:0,siegeOccupants:['guard'],cityGarrison:[]};
  const message=combatOutcome(forecast,city,{range:2,captures:false});
  assert.match(message,/stay under its current owner/);
  assert.match(translate(message,'zh-CN'),/归属不变/);
  assert.notEqual(siegeQuote(forecast),siegeQuote({...forecast,siegeOccupants:['guard','builder']}));
  assert.equal(translate('Move in to capture','zh-CN'),'进城占领');
  assert.equal(translate('Preview unit attack','zh-CN'),'预览攻击单位');
});
