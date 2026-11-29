import assert from 'node:assert/strict';
import test from 'node:test';
import {publicContacts,ribbonMarkup} from '../docs/diplomacy-ui.js';
import {CIVILIZATIONS} from '../docs/civilizations.js';
const own={seat:0,relation:'self',name:'Host',faction:1};
const rival={seat:1,relation:'rival',name:'Guest',faction:0};
const view={seat:0,state:{players:[own,rival],intel:{seat:0,diplomacy:[own]}}};
test('the ribbon renders only documented contacts; an old server exposes only the local seat',()=>{
  assert.deepEqual(publicContacts(view),[own]);
  const html=ribbonMarkup(publicContacts(view),'zh-CN');
  assert.match(html,/太平洋联盟/);
  assert.doesNotMatch(html,/Guest|加州共和国|republic/);
  assert.equal(publicContacts({seat:0,state:{players:[own,rival]}}).length,1);
});
import {dossierMarkup} from '../docs/diplomacy-ui.js';
const fullView={...view,state:{...view.state,civilizationTraits:1,players:[{...own,influence:6,capital:12}]}};
const stats={cities:2,population:5,capitalIncome:7,influenceIncome:3,units:4};
test('own dossier shows the treasury and real trait; player names are quoted safely',()=>{
 const html=dossierMarkup(fullView,{...own,name:'<Pat>'},stats,'en');
 assert.match(html,/Pacific Exchange/);assert.match(html,/Influence/);assert.match(html,/\+3 \/ turn/);
 assert.match(html,/&lt;Pat&gt;/);assert.doesNotMatch(html,/<Pat>/);
 const historical=dossierMarkup({...fullView,state:{...fullView.state,civilizationTraits:undefined}},own,stats,'zh-CN');
 assert.match(historical,/影响力/);assert.doesNotMatch(historical,/太平洋商会/);
});
test('dossiers use authorized sighting records, bound counts and dated reports without consulting another treasury',()=>{
 const reported={...rival,firstMetRound:2,visibleUnits:1,visibleDistricts:3,knownCities:[{name:'<Quoted city>',tile:'11,7',lastSeenRound:3,visible:false}]};
 const html=dossierMarkup({...view,state:{...view.state,players:[own,{...rival,capital:9999,secret:'a hidden city'}]}},reported,stats,'en');
 assert.match(html,/First contact · round 2/);assert.match(html,/Last seen · round 3/);assert.match(html,/&lt;Quoted city&gt;/);
 assert.doesNotMatch(html,/9999|a hidden city|Gold|Population/);
 const ally=dossierMarkup(view,{...reported,relation:'ally',firstMetRound:null},stats,'zh-CN');
 assert.match(ally,/盟友/);assert.match(ally,/视野内单位/);assert.doesNotMatch(ally,/初次接触/);
});
test('delegations show the current authority quote, waiting reason or authorized report; only rivals have an order',()=>{
 const row={...rival,knownCities:[],delegationOrder:{enabled:true,cost:16,reason:null}};
 const html=dossierMarkup(fullView,row,stats,'en');
 assert.match(html,/Send delegation/);assert.match(html,/16 Influence/);assert.doesNotMatch(html,/data-send-delegation disabled/);
 assert.match(dossierMarkup({...fullView,busy:true},row,stats,'zh-CN'),/data-send-delegation disabled/);
 assert.match(dossierMarkup(fullView,{...row,delegationOrder:{enabled:false,cost:16,reason:'Wait for your turn.'}},stats,'en'),/Wait for your turn/);
 const chinese=dossierMarkup(fullView,{...row,delegation:{era:'modern',cityCount:2,sentRound:3,throughRound:5}},stats,'zh-CN');
 assert.match(chinese,/第 5 轮/);assert.match(chinese,/现代/);assert.match(chinese,/城市总数/);assert.doesNotMatch(chinese,/data-send-delegation/);
 assert.doesNotMatch(dossierMarkup(fullView,{...row,relation:'ally'},stats,'en'),/Send delegation/);
});

test('the unknown marker carries no name, color, count or seat identifier',()=>{
 const html=ribbonMarkup([own],'zh-CN',null,true);
 const hint=html.match(/<span class="delegate-unmet"[^>]*>[\s\S]*?<\/span>/)[0];
 assert.match(hint,/未知文明/);assert.doesNotMatch(hint,/data-contact|太平洋|加州|republic|pacific|arroyo|valley/);
 assert.doesNotMatch(ribbonMarkup([own],'en',null,false),/delegate-unmet/);
});


test('a full diplomatic ribbon and dossier use the civilization of each seat in both languages',()=>{
  const rows=CIVILIZATIONS.map((_,seat)=>({seat,faction:7-seat,relation:seat===7?'self':'rival'}));
  const view={seat:7,state:{players:rows,intel:{diplomacy:rows}}};
  const contacts=publicContacts(view);
  assert.equal(contacts.length,8);
  assert.equal(contacts[0].seat,7);
  for(const lang of ['en','zh-CN']){
    const buttons=ribbonMarkup(contacts,lang,4).match(/<button[^>]*>[\s\S]*?<\/button>/g);
    assert.equal(buttons.length,8);
    for(const row of rows){
      const civ=CIVILIZATIONS[row.faction],label=lang==='en'?civ.name:civ.nameZh;
      const seal=buttons.find(button=>button.includes('data-contact="'+row.seat+'"'));
      const dossier=dossierMarkup(view,row,null,lang);
      for(const html of [seal,dossier]){
        assert.ok(html.includes(label));
        assert.ok(html.includes('delegate-'+civ.id));
        assert.ok(html.includes('--civ:'+civ.color));
      }
      assert.ok(seal.includes('aria-expanded="'+(row.seat===4)+'"'));
    }
  }
});

import {applyAction,campaignView,createGame,getStats,UNIT_TYPES} from '../docs/rules.js';
import {currentAttackStrength} from '../docs/attack-mode.js';

test('a civilization portrait counts its own controlled hexes, deployed unit classes and current base attack',()=>{
  const game=createGame([{name:'Local'},{name:'Ally'},{name:'Rival'}],'la',{seed:175,teams:[0,0,1]});
  function piece(seat,type,hp) {
    const def=UNIT_TYPES[type];
    return {id:type+seat,seat,type,tile:game.units.find(u=>u.seat===seat).tile,hp:hp??def.maxHp,maxHp:def.maxHp,moves:0,maxMoves:def.moves};
  }
  game.units=[
    piece(0,'scout'),piece(0,'cutter',42),piece(0,'ranged',40),piece(0,'workboat'),piece(0,'signals'),piece(0,'settler'),
    piece(1,'armor'),piece(2,'destroyer')];
  const tiles=Object.keys(game.board);
  game.board[tiles[0]]={...game.board[tiles[0]],owner:0};
  game.board[tiles.at(-1)]={...game.board[tiles.at(-1)],owner:0};
  const before=Object.values(game.board).filter(tile=>tile.owner===0).length;
  const state=campaignView(game,0), owner={seat:0,state}, rows=publicContacts(owner);
  const self=rows.find(row=>row.relation==='self');
  const stats=getStats(state,0);
  assert.equal(stats.territories,before);
  const expectRow=(html,label,value)=>assert.ok(html.includes('<dt>'+label+'</dt><dd>'+value+'</dd>'),label);
  for(const [lang,labels] of [
    ['en',['Controlled hexes','Deployed units','Combat units','Civilian units','Military strength']],
    ['zh-CN',['控制地块','已部署单位','作战单位','非作战单位','军事力量']]
  ]){
    const profile=dossierMarkup(owner,self,stats,lang);
    [before,6,3,3,84].forEach((value,i)=>expectRow(profile,labels[i],value));
    assert.ok(profile.includes('0.75') && profile.includes('0.25'));
    const foreign=dossierMarkup(owner,rows.find(row=>row.relation==='ally'),stats,lang);
    assert.ok(!foreign.includes(labels[4]));
    const ribbon=ribbonMarkup(rows,lang,0);
    assert.match(ribbon,/delegate-self-tag/);
    assert.match(ribbon,lang==='en'?/View territory and forces/:/查看领土与军力/);
  }
  const wounded=state.units.find(u=>u.type==='ranged');
  assert.equal(currentAttackStrength(wounded,UNIT_TYPES.ranged),31);
  const healed={...state,units:state.units.map(u=>u===wounded?{...u,hp:u.maxHp}:u)};
  expectRow(dossierMarkup({...owner,state:healed},self,getStats(healed,0),'en'),'Military strength',88);
});

test('an opening settler shows zero military strength and no player dossier is produced for observers',()=>{
  const game=createGame([{name:'Local'},{name:'Rival'}],'la',{seed:46,opening:'settlers',mapSize:'large'});
  const state=campaignView(game,0), view={seat:0,state}, self=publicContacts(view).find(row=>row.relation==='self');
  const stats=getStats(state,0), html=dossierMarkup(view,self,stats,'en');
  for(const [label,value] of [['Controlled hexes',0],['Deployed units',1],['Civilian units',1],['Military strength',0]])
    assert.ok(html.includes('<dt>'+label+'</dt><dd>'+value+'</dd>'),label);
  const settler=game.units.find(u=>u.seat===0),founded=applyAction(game,0,{type:'found',unit:settler.id});
  const projected=campaignView(founded,0), totals=getStats(projected,0);
  assert.ok(totals.territories>0);
  const current=dossierMarkup({seat:0,state:projected},self,totals,'en');
  assert.ok(current.includes('<dt>Controlled hexes</dt><dd>'+totals.territories+'</dd>'));
  assert.ok(current.includes('<dt>Deployed units</dt><dd>0</dd>'));
  for(const guest of [{...view,seat:null},{...view,spectating:true},{...view,seat:1}]){
    assert.deepEqual(publicContacts(guest),[]);
    assert.equal(dossierMarkup(guest,self,stats,'en'),'');
  }
});
