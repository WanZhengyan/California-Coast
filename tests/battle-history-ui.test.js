import test from 'node:test';
import assert from 'node:assert/strict';
import {describeBattle,witnessedHealth,pendingIncoming,recentIncomingReport,outstandingIncoming,reviewedIncomingThrough,retainedOpenedReports} from '../docs/battle-history.js';
import {battleMarkers,paintBattleReport} from '../docs/battle-overlay.js';
import {createGame,getMap} from '../docs/rules.js';

const game=createGame(undefined,'la',{seed:417007});
const map=getMap(game);
const attacker={kind:'unit',type:'scout',seat:1,tile:'5,6'};
const target={kind:'unit',type:'scout',seat:0,tile:'4,7'};
const report={id:5,round:9,attacker,target,damage:26,retaliation:13,outcome:'hit'};

test('combat descriptions identify the same historical fight from each seat in both languages',()=>{
  for(const [locale,defender,observer,own] of [['en','Under attack','Observed battle','Your attack'],['zh-CN','我方遇袭','目击交战','我方进攻']]){
    const d=describeBattle(report,game.players,map,0,locale);
    assert.equal(d.category,defender);
    assert.equal(describeBattle(report,game.players,map,2,locale).category,observer);
    assert.equal(describeBattle(report,game.players,map,1,locale).category,own);
    assert.match(d.details,/26/);assert.match(d.details,/13/);assert.match(d.location,/4, 7/);
    assert.notEqual(d.source,d.target);
    const city={...target,kind:'city',name:'Coral Station'};
    const capture=describeBattle({...report,target:city,outcome:'captured'},game.players,map,0,locale);
    assert.match(capture.action,/Coral Station/);assert.match(capture.details,/City captured|城市被占领/);
  }
});

test('playback schedules distinct incoming attacks across snapshots and caps reconnect bursts',()=>{
  const reports=Array.from({length:15},(_,i)=>({...report,id:i+1,round:i+1}));
  reports.push({...report,id:16,round:15,target:attacker,attacker:target});
  assert.deepEqual(pendingIncoming(reports,0,0,0,15).map(r=>r.id),[14,15]);
  assert.deepEqual(pendingIncoming(reports,0,5,0,15).map(r=>r.id),[10,11,12,13,14,15]);
  assert.deepEqual(pendingIncoming(reports,0,12,14,15).map(r=>r.id),[15]);
  assert.deepEqual(pendingIncoming(reports,0,15,0,15),[]);
  assert.equal(recentIncomingReport(reports,0,0,18),null);
  assert.equal(recentIncomingReport(reports,0,0,16).id,15);
  assert.equal(recentIncomingReport(reports,0,15,16),null);
});

test('unseen origins never read a source tile, draw a flight path, or name an attacker',()=>{
  const hidden={...report,attacker:{kind:'unknown'},retaliation:0};
  const accessed=[],ctxCalls=[];
  const markers=battleMarkers(hidden,{get(key){accessed.push(key);return map.byId[key];}});
  assert.deepEqual(accessed,['4,7']);assert.equal(markers.from,null);
  const ctx=new Proxy({measureText(){return {width:8};}}, {get(target,key){
    return target[key] || ((...args)=>ctxCalls.push([key,...args]));
  }});
  const active=paintBattleReport(ctx,{report:hidden,...markers,still:true,start:0,duration:1200},1,500);
  assert.equal(active,false);
  assert.ok(ctxCalls.some(([op,text])=>op==='fillText' && text==='−26'));
  assert.ok(!ctxCalls.some(([op])=>op==='lineTo'));
  assert.equal(describeBattle(hidden,game.players,map,0,'en').source,'Unidentified attacker');
  assert.equal(describeBattle(hidden,game.players,map,0,'zh-CN').source,'未辨明的攻击者');
});

test('journal HP uses both witnessed endpoints and never infers missing health from the live board',()=>{
  const hit={...report,attacker:{...attacker,hpBefore:57,hpAfter:32},target:{...target,hpBefore:85,hpAfter:41}};
  assert.deepEqual(witnessedHealth(hit,'en'),[{label:'Defender HP',before:85,after:41},{label:'Attacker HP',before:57,after:32}]);
  assert.deepEqual(witnessedHealth({...hit,attacker:{kind:'unknown'}},'zh-CN'),[{label:'守方生命',before:85,after:41}]);
  assert.equal(witnessedHealth({...hit,attacker:{...attacker,hpAfter:32}},'en').length,1);
  assert.deepEqual(witnessedHealth(report,'en'),[]);
  assert.equal(witnessedHealth({...hit,target:{...hit.target,hpAfter:0}},'en')[0].after,0);
});

test('a stepped map review holds the witnessed impact without another animation frame or a hidden origin',()=>{
  const hidden={...report,attacker:{kind:'unknown'},retaliation:null};
  const points=battleMarkers(hidden,new Map(Object.entries(map.byId)));
  const calls=[];
  const ctx=new Proxy({measureText(){return {width:8};}}, {get(obj,key){
    return obj[key] || ((...args)=>calls.push([key,...args]));
  }});
  const image={report:hidden,...points,still:false,pinned:true,start:0,duration:2350};
  assert.equal(paintBattleReport(ctx,image,1,8000),false);
  assert.ok(calls.some(([op,text])=>op==='fillText' && text==='−26'));
  assert.ok(!calls.some(([op])=>op==='lineTo'));
  calls.length=0;
  assert.equal(paintBattleReport(ctx,{...image,pinned:false},1,8000),false);
  assert.deepEqual(calls,[]);
});


test('manual review acknowledges only a contiguous prefix of current incoming attacks',()=>{
  const first={...report,id:1},second={...report,id:2},third={...report,id:3};
  const outgoing={...report,id:4,attacker:target,target:attacker};
  const seen=new Set([1,2]);
  const through=records=>reviewedIncomingThrough(records,0,0,10,seen);
  assert.equal(through([first,second,outgoing]),2);
  assert.equal(through([first,second,third]),2);
  assert.equal(through([outgoing]),0);
  assert.equal(reviewedIncomingThrough([first,second,third],0,0,10,new Set([1,3])),1);
  assert.equal(reviewedIncomingThrough([first,second,third],0,1,10,new Set([3])),1);
  assert.equal(reviewedIncomingThrough([first,second,third],0,1,10,new Set([2,3])),3);
  assert.equal(reviewedIncomingThrough([first,second],0,0,10,new Set([2])),0);
  assert.equal(reviewedIncomingThrough([first,second],0,2,10,new Set()),2);
});

test('manual review starts at the earliest outstanding attack even beyond the autoplay limit',()=>{
  const records=Array.from({length:12},(_,i)=>({...report,id:i+1}));
  records[1]={...records[1],round:4};
  records[2]={...records[2],attacker:target,target:attacker};
  assert.deepEqual(outstandingIncoming(records,0,1,10).map(r=>r.id),[4,5,6,7,8,9,10,11,12]);
  assert.deepEqual(outstandingIncoming(records,0,12,10),[]);
});

test('replay labels retain explicit opens from this journal, including older browser records',()=>{
  const records=[{id:4},{id:5},{id:6}];
  assert.deepEqual(retainedOpenedReports(records,new Set([4]),undefined),[4]);
  assert.deepEqual(retainedOpenedReports(records,new Set([2,4]),[1,6]),[4,6]);
  assert.deepEqual(retainedOpenedReports(records,new Set(),{}),[]);
});
