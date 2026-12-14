import test from 'node:test';
import assert from 'node:assert/strict';
import {createClassicGame} from './classic-game.js';
import {applyAction,campaignView,chooseBotAction,combatPreview,getMap,getUnitOptions,migrateGame,UNIT_TYPES} from '../docs/rules.js';
import {SERVICE_RANKS,rankAttackNote,rankLabel,rankReadout,recordExperience,unitRank,attackTrainingNote,counterTrainingNote,defenseTrainingNote,militaryTraining,trainingPanel,promotionPanel} from '../docs/combat-training.js';
import {translate} from '../docs/i18n.js';
import {describeBattle} from '../docs/battle-history.js';
import {galleryGame} from '../lib/room-gallery.js';
import {spectatorInspection} from '../docs/spectator-board.js';

import {roomFixture} from './room-fixture.js';
import {captureRoomOrder} from '../docs/room-turn.js';

function engagement() {
  const state=createClassicGame(['Arroyo','Valley']);
  state.campaignVariety=1;
  const map=getMap(state), available=t=>!['ocean','mountains','forest','hills'].includes(t.terrain) &&
    state.cities.every(c=>c.tile!==t.id);
  const tile=map.tiles.find(t=>available(t) && map.neighbors(t.id).filter(id=>available(map.byId[id])).length>=3);
  const near=map.neighbors(tile.id).filter(id=>available(map.byId[id]));
  const piece=(id,type,seat,tile)=>{
    const {maxHp,moves}=UNIT_TYPES[type];
    return {id,type,seat,tile,maxHp,hp:maxHp,moves,maxMoves:moves};
  };
  state.units=[piece('ranger','ranged',0,tile.id),piece('first','melee',1,near[0]),piece('second','melee',1,near[1])];
  return state;
}
const order=(s,type,unit,more={})=>applyAction(s,s.turn,{type,unit,...more});
const pass=s=>order(s,'end');
const shoot=(s,unit,tile)=>order(s,'attack',unit,{tile});
const train=(s,unit,item)=>order(s,'train',unit,{item});
const unit=(s,id)=>s.units.find(u=>u.id===id);

test('three live strikes earn a permanent field drill, survive reload, and give a real choice on the same board',()=>{
  let s=engagement();
  const tile=s.units[1].tile, second=s.units[2].tile;
  assert.throws(()=>train(s,'ranger','assault'),/3 combat XP/);
  for (const [turn,expected] of [[1,1],[2,2],[3,4]]) {
    s=shoot(s,'ranger',tile);
    assert.equal(unit(s,'ranger').combatXP,expected);
    assert.equal(unit(s,'first')?.combatXP,turn===3?undefined:expected);
    assert.equal(campaignView(s,1).units.find(u=>u.id==='ranger').combatXP,undefined);
    s=pass(pass(s));
  }
  const ready=JSON.parse(JSON.stringify(s));
  const base=combatPreview(ready,'ranger',second);
  const panel=trainingPanel(militaryTraining(s,unit(s,'ranger'),UNIT_TYPES.ranged),true,false);
  assert.ok(panel.includes('data-order="train:assault"') && panel.includes('data-order="train:guard"'));
  assert.throws(()=>train(ready,'ranger','made-up'),/3 combat XP/);
  for(const drill of ['assault','guard']) {
    const trained=train(ready,'ranger',drill);
    assert.equal(unit(trained,'ranger').moves,0);
    const rival=pass(trained), rivalTile=unit(rival,'ranger').tile;
    assert.equal(campaignView(rival,1).units.find(u=>u.id==='ranger').drill,drill);
    const strike=combatPreview(rival,'second',rivalTile);
    assert.equal(strike.damage,42-(drill==='guard'?6:0));
    assert.equal(strike.roleNotes.includes(defenseTrainingNote),drill==='guard');
    assert.equal(shoot(rival,'second',rivalTile).units[0].hp,unit(rival,'ranger').hp-strike.damage);
    const readyAgain=pass(rival);
    assert.throws(()=>train(readyAgain,'ranger',drill==='guard'?'assault':'guard'),/untrained/);
    const forecast=combatPreview(readyAgain,'ranger',second);
    assert.deepEqual(combatPreview(campaignView(readyAgain,0),'ranger',second),forecast);
    assert.equal(forecast.damage,base.damage+(drill==='assault'?6:0));
    assert.equal(forecast.retaliation,0);
    assert.equal(forecast.roleNotes.includes(attackTrainingNote),drill==='assault');
    const actual=shoot(readyAgain,'ranger',second);
    assert.equal(unit(actual,'second').hp,forecast.defenderHpAfter);
    assert.equal(actual.battleReports[0].at(-1).damage,forecast.damage);
  }
  for(const text of [attackTrainingNote,defenseTrainingNote,counterTrainingNote,'Combat experience','Assault training','Guard training']) {
    assert.notEqual(translate(text,'zh-CN'),text);
  }
});

test('a kill earns a bonus and both field drills work on actual barbarian encounters',()=>{
  const s=engagement(), guard=s.units[0], tile=s.units[1].tile;
  s.units=s.units.filter(u=>u.id!=='first');
  guard.type='melee';guard.maxHp=100;guard.hp=100;
  s.barbarians={camps:[],parties:[{id:'look',tile,type:'lookout',hp:24,maxHp:24}]};
  const earned=shoot(s,'ranger',tile);
  assert.equal(unit(earned,'ranger').combatXP,2);
  for (const drill of ['guard','assault']) {
    const next=structuredClone(s);
    next.manualPromotions=1;
    next.units[0].drill=drill;
    next.barbarians.parties[0]={id:'raid',type:'raider',tile,hp:44,maxHp:44};
    const expected=combatPreview(next,'ranger',tile);
    assert.equal(expected.retaliation,drill==='guard'?8:14);
    assert.equal(expected.damage,drill==='assault'?44:42);
    const actual=shoot(next,'ranger',tile);
    assert.equal(actual.units[0].hp,expected.attackerHpAfter);
  }
});
test('legacy battles earn no XP and an old save cannot issue a training order',()=>{
  const s=engagement();delete s.campaignVariety;
  assert.throws(()=>train(s,'ranger','guard'));
  const next=shoot(s,'ranger',s.units[1].tile);
  assert.equal(next.units[0].combatXP,undefined);
  assert.equal(next.units[1].combatXP,undefined);
});

test('rank attack damage survives a save and matches forecasts, observed outcomes and bilingual reports',()=>{
  for(const [index,rank] of SERVICE_RANKS.entries()){
    let s=engagement();
    s.spectatorReports=[];
    const target=s.units[1].tile;
    const baseline=combatPreview(s,'ranger',target);
    s.units[0].combatXP=rank.xp;
    s=JSON.parse(JSON.stringify(s));
    const predicted=combatPreview(s,'ranger',target);
    assert.equal(predicted.damage,baseline.damage+rank.attack);
    assert.deepEqual(combatPreview(campaignView(s,0),'ranger',target),predicted);
    const visible=unit(campaignView(s,1),'ranger');
    assert.equal(visible.combatXP,undefined);
    assert.equal(unitRank(s,visible,UNIT_TYPES.ranged),rank);
    const gallery=galleryGame(s,[s.turn]);
    assert.equal(unit(gallery,'ranger').combatXP,undefined);
    for(const lang of ['en','zh-CN']){
      const display=rankReadout(militaryTraining(s,s.units[0],UNIT_TYPES.ranged),true,lang);
      assert.ok(display.includes(rankLabel(rank,lang)));
      const next=SERVICE_RANKS[index+1];
      if(next)assert.ok(display.includes(rank.xp+' / '+next.xp));
      assert.doesNotMatch(rankReadout(militaryTraining(s,visible,UNIT_TYPES.ranged),false,lang),/XP|经验/);
      assert.ok(spectatorInspection(gallery,s.units[0].tile,lang).includes(rankLabel(rank,lang)));
    }
    if(rank.attack){
      assert.ok(predicted.roleNotes.includes(rankAttackNote(rank)));
      assert.match(translate(rankAttackNote(rank),'zh-CN'),/攻击伤害/);
    }
    const after=shoot(s,'ranger',target);
    assert.equal(after.units[1].hp,s.units[1].hp-predicted.damage);
    assert.equal(after.units[0].combatXP,Math.min(28,rank.xp+1));
    for(const report of [after.battleReports[1].at(-1),after.spectatorReports.at(-1)]){
      assert.equal(report.damage,predicted.damage);
      assert.equal(report.attacker.combatXP,undefined);
      for(const lang of ['en','zh-CN']){
        const summary=describeBattle(report,s.players,getMap(s),1,lang);
        if(rank.xp)assert.ok(summary.source.includes(rankLabel(rank,lang)));
        const oldReport=structuredClone(report); delete oldReport.attacker.serviceLevel;
        assert.doesNotMatch(describeBattle(oldReport,s.players,getMap(s),1,lang).source,/Lv\.| 级/);
      }
    }
  }
});

test('armed formations retain drills and keep earning XP, while civilians and barbarian encounters cannot farm ranks',()=>{
  const s=engagement(),soldier=s.units[0],def=UNIT_TYPES[soldier.type];
  const recruitView=unit(campaignView(s,1),soldier.id);
  for(const xp of [0,1,2]){
    soldier.combatXP=xp;
    assert.deepEqual(unit(campaignView(s,1),soldier.id),recruitView);
  }
  soldier.drill='guard';
  assert.equal(militaryTraining(s,soldier,def).xp,3,'legacy drill-only record');
  for(let i=0;i<5;i++)recordExperience(s,soldier,def,false);
  assert.equal(soldier.combatXP,8);
  assert.equal(soldier.drill,'guard');
  recordExperience(s,soldier,def,true,true);
  assert.equal(soldier.combatXP,8,'barbarians never reduce an existing rank');
  soldier.combatXP=2;delete soldier.drill;
  recordExperience(s,soldier,def,true,true);
  assert.equal(soldier.combatXP,3);
  recordExperience(s,soldier,def,true,true);
  assert.equal(soldier.combatXP,3);
  const civilian=s.units[1];Object.assign(civilian,{type:'builder',hp:1,maxHp:55});
  assert.equal(shoot(s,'ranger',civilian.tile).units[0].combatXP,3);
  assert.equal(unitRank(s,civilian,UNIT_TYPES.builder),null);
  assert.equal(unitRank(s,{type:'scout',combatXP:10},UNIT_TYPES.scout),null);
  for(const xp of [7,15,27]){
    soldier.combatXP=xp;
    const before=unitRank(s,soldier,def).level;
    recordExperience(s,soldier,def,false);
    assert.equal(unitRank(s,soldier,def).level,before);
  }
});

test('earning enough XP creates a private choice, even through a save and another turn',()=>{
  const s=migrateGame(engagement()),target=s.units[1].tile;
  Object.assign(s.units[0],{combatXP:2,hp:12});
  assert.throws(()=>order(s,'promote','ranger'),/combat XP/);
  const spent=shoot(s,'ranger',target);
  assert.equal(spent.units[0].combatXP,3);
  assert.equal(spent.units[0].moves,0);
  assert.throws(()=>order(spent,'promote','ranger'),/spent/);
  const training=militaryTraining(spent,spent.units[0],UNIT_TYPES.ranged);
  assert.equal(training.rank.level,1);
  for(const lang of ['en','zh-CN']) {
    const button=promotionPanel(training,spent.units[0],false,lang);
    assert.match(button,/disabled/);
    assert.match(button,lang==='en'?/Needs 1 movement/:/至少需要 1 点移动力/);
  }
  const ready=migrateGame(JSON.parse(JSON.stringify(pass(pass(spent)))));
  assert.equal(ready.units[0].hp,12);
  assert.equal(unitRank(ready,ready.units[0],UNIT_TYPES.ranged).level,1);
  const offer={level:2,attack:2,hpAfter:62};
  assert.deepEqual(getUnitOptions(campaignView(ready,0),'ranger').promotion,offer);
  for(const observer of [campaignView(ready,1),galleryGame(ready,[ready.turn])]){
    const visible=unit(observer,'ranger');
    assert.equal(visible.combatXP,undefined);
    assert.equal(visible.serviceLevel,undefined);
  }
  const again=pass(pass(ready));
  assert.equal(unitRank(again,again.units[0],UNIT_TYPES.ranged).level,1);
  assert.deepEqual(getUnitOptions(again,'ranger').promotion,offer);
  assert.throws(()=>order(again,'promote','second'),/one of your units/);
  for(const moves of [1,again.units[0].maxMoves]){
    const copy=structuredClone(again);
    copy.units[0].moves=moves;
    const after=order(copy,'promote','ranger',{level:5,hpAfter:100,attack:99});
    assert.deepEqual(after.units[0],{...copy.units[0],hp:62,moves:0,serviceLevel:2});
    assert.equal(after.players[0].capital,copy.players[0].capital);
    assert.throws(()=>order(after,'promote','ranger'),/spent/);
    assert.throws(()=>order(pass(pass(after)),'promote','ranger'),/combat XP/);
  }
});

test('banked XP allows one permanent +2 promotion per turn and no further healing at max rank',()=>{
  let s=migrateGame(engagement());
  const target=s.units[1].tile,base=combatPreview(s,'ranger',target).damage;
  s.units[0].combatXP=28;
  for(let level=2;level<=5;level++) {
    const next=order(s,'promote','ranger');
    assert.equal(next.units[0].moves,0);
    assert.equal(next.units[0].serviceLevel,level);
    assert.equal(next.units[0].combatXP,28);
    assert.throws(()=>order(next,'promote','ranger'),/spent/);
    s=pass(pass(next));
    assert.equal(combatPreview(s,'ranger',target).damage,base+2*(level-1));
  }
  s.units[0].hp=1;
  assert.equal(getUnitOptions(s,'ranger').promotion,undefined);
  assert.throws(()=>order(s,'promote','ranger'),/combat XP/);
  for(const type of ['builder','settler','scout']){
    s.units[0].type=type;
    delete s.units[0].serviceLevel;
    assert.throws(()=>order(s,'promote','ranger'),/combat XP/);
  }
});

test('legacy automatic ranks are preserved once, without a bonus heal, and drills remain independent',()=>{
  const s=engagement();
  Object.assign(s.units[0],{combatXP:16,hp:8,moves:1,drill:'guard'});
  s.units[1].drill='assault';
  const migrated=migrateGame(s);
  assert.equal(migrated.manualPromotions,1);
  assert.equal(s.units[0].serviceLevel,undefined);
  assert.deepEqual(migrated.units[0],{...s.units[0],serviceLevel:4});
  assert.deepEqual(migrated.units[1],{...s.units[1],serviceLevel:2});
  assert.throws(()=>order(migrated,'promote','ranger'),/combat XP/);
  migrated.units[0].combatXP=28;
  const ready=migrateGame(JSON.parse(JSON.stringify(migrated)));
  assert.equal(ready.units[0].serviceLevel,4);
  assert.deepEqual(order(ready,'promote','ranger').units[0],{...ready.units[0],serviceLevel:5,hp:58,moves:0});
});

test('all governor difficulties can choose promotion from their own observations',()=>{
  const s=migrateGame(engagement());
  Object.assign(s.units[0],{combatXP:3,hp:13,moves:1});
  Object.assign(s.players[0],{research:'mining',civic:'craftsmanship'});
  for(const difficulty of ['easy','normal','hard']) {
    const action=chooseBotAction(campaignView(s,0),difficulty);
    assert.deepEqual(action,{type:'promote',unit:'ranger'});
    assert.equal(applyAction(s,0,action).units[0].hp,63);
  }
});

test('room promotion publishes confirmed rank and HP once, keeping earned XP private on both sides of a retry',async t=>{
  const f=roomFixture(t);
  const host=await f.call('POST',{op:'create',name:'West'},null,201),code=host.room.code;
  const guest=await f.call('POST',{op:'join',code,name:'East'});
  await f.launch(code,host.token);
  const s=migrateGame(engagement());
  Object.assign(s.units[0],{combatXP:8,hp:10,moves:1,drill:'guard'});
  f.sqlite.prepare('UPDATE game_rooms SET game=? WHERE code=?').run(JSON.stringify(s),code);
  const read=async token=>(await f.call('GET',{code},token)).room;
  const initial=await read(host.token),other=await read(guest.token);
  assert.equal(unit(other.game,'ranger').serviceLevel,undefined);
  assert.equal(unit(other.game,'ranger').combatXP,undefined);
  assert.deepEqual(getUnitOptions(initial.game,'ranger').promotion,{level:2,attack:2,hpAfter:60});
  const request=captureRoomOrder(initial,{type:'promote',unit:'ranger'});
  const {room}=await f.call('POST',request,host.token);
  await f.call('POST',request,host.token,409);
  const saved=await read(host.token);
  assert.equal(saved.revision,room.revision);
  assert.ok(saved.orderReceipts.includes(request.actionId));
  assert.deepEqual(unit(saved.game,'ranger'),{...unit(initial.game,'ranger'),hp:60,moves:0,serviceLevel:2});
  const seen=unit((await read(guest.token)).game,'ranger');
  assert.equal(seen.hp,60);
  assert.equal(seen.serviceLevel,2);
  assert.equal(seen.combatXP,undefined);
});
