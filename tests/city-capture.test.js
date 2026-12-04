import {campusStatus,universityYield} from '../docs/wonders.js';
import {getScenicWorkStatus} from '../docs/scenic-works.js';
import {FUTURE_TECH_IDS} from '../docs/victory-rules.js';
import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,campaignView,chooseBotAction,chooseBotActionFromView,combatPreview,createGame,
  getCaptureDecision,getCityCapacity,getInfluenceIncomeSources,getMap,getPendingTurnTasks,getProductionOptions,
  getRazePenalty,getStats,migrateGame} from '../docs/rules.js';
import {cityTerritory} from '../docs/city-territory.js';
import {getVisibleTiles} from '../docs/vision.js';
import {hexDistance} from '../docs/hex-distance.js';
import {galleryGame} from '../lib/room-gallery.js';

function campaign(){
  let game=createGame(['Coast','Valley','Sierra'],'la',{seed:39,mapSize:'large',victoryMode:'science'});
  for(let seat=0;seat<3;seat++){
    const settler=game.units.find(u=>u.seat===seat && u.type==='settler');
    // This parcel fixture uses the fixed Valley Gate shoreline and inland access road.
    if(seat===1)settler.tile='5,12';
    game=applyAction(game,seat,{type:'found',unit:settler.id});
    game=applyAction(game,seat,{type:'end'});
  }
  game.barbarians={camps:[],parties:[]};
  return game;
}
function invade(state,target,seat=0){
  const map=getMap(state);
  const from=map.neighbors(target.tile).find(id=>!['mountains','ocean'].includes(map.byId[id].terrain));
  target.hp=1;
  const unit='invader-'+target.id;
  state.units.push({id:unit,tile:from,seat,type:'melee',hp:100,maxHp:100,moves:2,maxMoves:2});
  assert.equal(combatPreview(state,unit,target.tile)?.capture,true);
  return applyAction(state,seat,{type:'attack',unit,tile:target.tile});
}
const decide=(state,city,item)=>applyAction(state,0,{type:'resolveCapture',city:city.id,item});
function stage(){
  const game=campaign(),target=game.cities.find(c=>c.seat===1);
  assert.equal(target.tile,'5,12');
  target.name='Valley Gate';target.population=5;target.food=28;
  const cell=(id,origin,features={})=>Object.assign(game.board[id],{owner:1,level:1,cityId:target.id,landOrigin:origin},features);
  cell('7,12','natural');               // Only connection to a purchased district.
  cell('8,12','claim',{resource:'iron',improvement:'mine'});
  cell('6,10','natural');cell('7,10','natural');cell('8,10','natural');
  cell('4,10','natural',{facility:'academy',facilityCity:target.id});
  cell('3,12','harbor',{improvement:'fishery',portCity:target.id});
  cell('4,13','charter',{resource:'fish',naturalWonder:'topanga',fieldStation:'archive'});
  target.portTile='3,12';target.buildings=['academy','harbor','shipyard'];
  target.buildingSites={academy:'4,10',harbor:'3,12',shipyard:'3,12'};
  return {game,target};
}

test('keeping a city transfers live sight of an isolated pillaged parcel; razing or losing it ends observation immediately',()=>{
  const {game,target}=stage(),map=getMap(game);
  game.units=[];
  const attackerSight=getVisibleTiles(game,0),defenderSight=getVisibleTiles(game,1);
  const outside=map.tiles.filter(t=>game.board[t.id].owner==null && hexDistance(target.tile,t.id)===5 &&
    !attackerSight.has(t.id) && !defenderSight.has(t.id));
  const outpost=outside.find(t=>map.neighbors(t.id).some(id=>outside.some(n=>n.id===id))).id;
  const beyond=map.neighbors(outpost).find(id=>outside.some(n=>n.id===id));
  Object.assign(game.board[outpost],{owner:1,cityId:target.id,landOrigin:'charter',improvement:'mine',pillaged:true});
  for(const [id,tile] of [['observed',outpost],['unobserved',beyond]])
    game.units.push({id,seat:2,type:'scout',tile,hp:60,maxHp:60,moves:2,maxMoves:2});
  const occupied=invade(game,target);
  assert.ok(campaignView(occupied,1).intel.visible.includes(outpost));
  assert.ok(!campaignView(occupied,0).intel.visible.includes(outpost));
  for(const order of ['keep','raze']){
    const result=decide(occupied,target,order);
    const winner=campaignView(result,0),defender=campaignView(result,1);
    assert.equal(winner.intel.visible.includes(outpost),order==='keep');
    assert.equal(winner.units.some(u=>u.id==='observed'),order==='keep');
    assert.ok(!winner.units.some(u=>u.id==='unobserved'));
    assert.ok(!winner.intel.visible.includes(beyond));
    assert.ok(defender.intel.explored.includes(outpost));
    assert.ok(!defender.intel.visible.includes(outpost));
    assert.ok(!defender.units.some(u=>u.id==='observed'));
  }
});

test('capture pauses ownership, all captor commands and victory until one authenticated decision',()=>{
  const {game,target}=stage(),before=JSON.stringify(game);
  const attackerCities=getCityCapacity(game,0).used;
  const occupied=invade(game,target);
  const decision=getCaptureDecision(occupied,0);
  assert.deepEqual(getCaptureDecision(campaignView(occupied,0),0),decision);
  assert.equal(decision.keptPopulation,2);assert.equal(decision.canKeep,true);
  assert.equal(decision.foundingTiles,target.foundingTiles.length);
  assert.equal(decision.heldTiles-decision.retainedTiles,3);
  assert.equal(getCityCapacity(occupied,0).used,attackerCities);
  assert.equal(occupied.cities.find(c=>c.id===target.id).seat,1);
  assert.equal(occupied.players[1].eliminated,undefined);assert.equal(occupied.phase,'playing');
  assert.deepEqual(getPendingTurnTasks(occupied,0),[{kind:'capture',city:target.id}]);
  assert.deepEqual(getProductionOptions(occupied,target.id),[]);
  assert.throws(()=>applyAction(occupied,0,{type:'end'}),/Decide whether/);
  assert.throws(()=>applyAction(occupied,0,{type:'research',item:'industry'}),/Decide whether/);
  assert.throws(()=>applyAction(occupied,1,{type:'resolveCapture',city:target.id,item:'keep'}),/turn/);
  assert.throws(()=>decide(occupied,{id:'wrong'},'keep'),/occupied/);
  assert.throws(()=>decide(occupied,target,'rest'),/occupied/);
  const privateView=campaignView(occupied,2),gallery=galleryGame(occupied,[0]);
  assert.equal(getCaptureDecision(privateView,0),null);
  assert.equal(gallery.cities.find(c=>c.id===target.id).occupiedBy,0);
  assert.ok(!JSON.stringify(gallery).includes('pendingCapture'));
  assert.ok(!JSON.stringify(privateView).includes('retainedTiles'));
  assert.deepEqual(chooseBotAction(occupied),{type:'resolveCapture',city:target.id,item:'keep'});
  assert.deepEqual(chooseBotActionFromView(campaignView(occupied,0)),chooseBotAction(occupied));
  const kept=decide(migrateGame(JSON.parse(JSON.stringify(occupied))),target,'keep');
  const city=kept.cities.find(c=>c.id===target.id);
  assert.equal(city.population,2);assert.equal(city.seat,0);assert.equal(city.occupiedBy,undefined);
  assert.equal(kept.players[1].eliminated,true);
  assert.equal(cityTerritory(kept,city).length,decision.retainedTiles);
  for(const id of [...target.foundingTiles,'7,12','8,12','4,10','3,12','4,13'])assert.equal(kept.board[id].owner,0,id);
  for(const id of ['6,10','7,10','8,10'])assert.equal(kept.board[id].owner,null,id);
  assert.equal(kept.board['8,12'].improvement,'mine');assert.deepEqual(city.buildings,target.buildings);
  assert.deepEqual(getRazePenalty(kept,0),{gold:0,influence:0,turns:0});
  assert.throws(()=>decide(kept,target,'raze'),/occupied/);
  assert.ok(!before.includes('occupiedBy'));
  assert.equal(occupied.cities.find(c=>c.id===target.id).population,5);
  assert.equal(occupied.board['8,10'].owner,1);
});

test('razing clears only that city’s improvements and holdings, preserving physical geography and neighboring cities',()=>{
  const {game,target}=stage(),map=getMap(game);
  const sibling={...target,id:'valley-sibling',tile:'6,9',originalSeat:null,portTile:null,
    foundingTiles:['6,9'],buildings:['academy'],buildingSites:{academy:'5,9'},population:1};
  game.cities.push(sibling);
  game.board[sibling.tile]={owner:1,cityId:sibling.id,landOrigin:'founding',level:1};
  game.board['5,9']={owner:1,cityId:sibling.id,landOrigin:'claim',facility:'academy',facilityCity:sibling.id,level:1};
  // Same geographic wonder and deposits are still there when the whole charter is gone.
  const occupied=invade(game,target),count=getCaptureDecision(occupied,0).heldTiles;
  const owned=cityTerritory(occupied,occupied.cities.find(c=>c.id===target.id));assert.equal(owned.length,count);
  const result=decide(occupied,target,'raze');
  assert.equal(result.cities.some(c=>c.id===target.id),false);
  assert.equal(result.players[1].eliminated,undefined);
  assert.deepEqual(result.cities.find(c=>c.id===sibling.id),sibling);
  assert.deepEqual(result.board['5,9'],game.board['5,9']);
  for(const id of owned){
    const parcel=result.board[id];
    assert.equal(parcel.owner,null,id);assert.equal(parcel.level,0);
    for(const key of ['facility','facilityCity','wonder','wonderCity','cityId','portCity','landOrigin','pillaged'])assert.equal(parcel[key],undefined,id);
    assert.equal(parcel.improvement,null);
    assert.equal(map.byId[id].terrain,getMap(result).byId[id].terrain);
  }
  assert.equal(result.board['8,12'].resource,'iron');
  assert.equal(result.board['4,13'].naturalWonder,'topanga');
  assert.equal(result.board['4,13'].fieldStation,'archive');
  assert.equal(result.board['4,13'].resource,'fish');
  const row=galleryGame(result,[0]).log.find(e=>e.type==='raze');
  assert.equal(row.city,target.id);assert.equal(row.cityName,target.name);
  assert.ok(!Object.hasOwn(row,'penalty'));
  assert.equal(campaignView(result,1).log.find(e=>e.type==='raze')?.cityName,target.name);
  assert.equal(campaignView(result,2).log.find(e=>e.type==='raze'),undefined);
});

test('full empires may keep with a production penalty or raze; independent razes stack and expire on exactly their owner’s harvests',()=>{
  const {game,target}=stage();
  const capital=game.cities.find(city=>city.seat===0);
  const sites=getMap(game).tiles.filter(t=>game.board[t.id].owner==null && t.terrain==='plains');
  for(let i=0;i<4;i++){
    const tile=sites[i].id,id='own-'+i;
    game.cities.push({...capital,id,tile,originalSeat:null,foundingTiles:[tile]});
    game.board[tile]={owner:0,cityId:id,level:0,landOrigin:'founding'};
  }
  let state=invade(game,target);
  const preview=getCaptureDecision(state,0);
  assert.equal(preview.canKeep,true);assert.equal(preview.penaltyPercentAfterKeep,10);
  assert.equal(chooseBotAction(state).item,'keep');
  assert.equal(getCityCapacity(decide(state,target,'keep'),0).penaltyPercent,10);
  state=decide(state,target,'raze');
  const rival=state.cities.find(c=>c.seat===2);
  state=decide(invade(state,rival),rival,'raze');
  assert.deepEqual(state.players[0].razePenalties,[3,3]);
  assert.equal(getCaptureDecision(state,0),null);
  for(const turns of [3,2,1,0]){
    const penalty=getRazePenalty(state,0);
    assert.deepEqual(penalty,{gold:turns?8:0,influence:turns?6:0,turns});
    const reference=structuredClone(state);delete reference.players[0].razePenalties;
    const stats=getStats(state,0),unpenalized=getStats(reference,0);
    assert.equal(unpenalized.capitalIncome-stats.capitalIncome,penalty.gold);
    assert.equal(unpenalized.influenceIncome-stats.influenceIncome,penalty.influence);
    const sources=getInfluenceIncomeSources(state,0);
    assert.equal(sources.raze||0,turns?-6:0);
    assert.equal(Object.values(sources).reduce((a,b)=>a+b,0),stats.influenceIncome);
    const {capital,influence}=state.players[0];
    state=applyAction(state,0,{type:'end'});
    assert.equal(state.players[0].capital,Math.max(0,capital+stats.capitalIncome));
    assert.equal(state.players[0].influence,Math.max(0,influence+stats.influenceIncome));
  }
  assert.equal(state.players[0].razePenalties,undefined);
});

test('simultaneous allies cannot hit an occupied city or bypass the decision by readying or winning science',()=>{
  const {game,target}=stage();
  game.teams=[0,1,0];
  game.teamPhase={team:0,readySeats:[],orders:[3,0,3],sequence:[0,0,0]};
  const map=getMap(game),rivalTroop=map.neighbors(target.tile).find(id=>!['ocean','mountains'].includes(map.byId[id].terrain));
  game.units.push({id:'ally',type:'melee',seat:2,tile:rivalTroop,hp:100,maxHp:100,moves:2,maxMoves:2});
  let state=invade(game,target);
  assert.throws(()=>applyAction(state,2,{type:'resolveCapture',city:target.id,item:'raze'}),/occupied/);
  assert.throws(()=>applyAction(state,2,{type:'attack',unit:'ally',tile:target.tile}),/within range/);
  state.players[2].technologies.push('rocketry',...FUTURE_TECH_IDS.slice(0,-1));
  state.players[2].science=2024;
  state=applyAction(state,2,{type:'research',item:FUTURE_TECH_IDS.at(-1)});
  state=applyAction(state,2,{type:'end'});
  assert.equal(state.phase,'playing');
  assert.deepEqual(state.teamPhase.readySeats,[2]);
  assert.ok(!state.players[2].technologies.includes(FUTURE_TECH_IDS.at(-1)));
  assert.equal(state.log.some(e=>e.type==='finish'),false);
  assert.throws(()=>applyAction(state,0,{type:'end'}),/Decide whether/);
  assert.equal(getCaptureDecision(state,0).city,target.id);
  const razed=decide(state,target,'raze');
  assert.equal(razed.players[1].eliminated,true);
  assert.equal(razed.phase,'playing');
  const final=applyAction(razed,0,{type:'end'});
  assert.equal(final.players[2].technologies.at(-1),FUTURE_TECH_IDS.at(-1));
  assert.equal(final.phase,'finished');assert.equal(final.victoryReason,'science');
  assert.deepEqual(final.winners,[0,2]);
  assert.equal(final.log.filter(event=>event.type==='finish').length,1);
  assert.ok(!Object.hasOwn(final,'deferredVictory'));
});

test('a rival’s turns leave the timer alone and a different city never receives the occupying player’s penalty',()=>{
  const {game,target}=stage();
  let state=decide(invade(game,target),target,'raze');
  for(const turns of [3,2,1]){
    assert.equal(getRazePenalty(state,0).turns,turns);
    state=applyAction(state,0,{type:'end'});
    assert.equal(state.turn,2);
    assert.equal(getRazePenalty(state,0).turns,turns-1);
    assert.equal(getInfluenceIncomeSources(state,2).raze,undefined);
    assert.equal(campaignView(state,2).players[0].razePenalties,undefined);
    state=applyAction(state,2,{type:'end'});
    assert.equal(getRazePenalty(state,0).turns,turns-1);
  }
});

test('an older external policy attempting end first recovers its occupied city on an explicit normal action',async()=>{
  const {playRoomAgent}=await import('../docs/agent-client.js');
  const {game,target}=stage(),occupied=invade(game,target),code='ABC234',ticket='a'.repeat(48),attempts=[];
  const snapshot={code,you:0,role:'player',phase:'playing',revision:3,players:[{controller:'agent'}],game:campaignView(occupied,0)};
  const fetchImpl=async(_url,options)=>{
    const request=options.body && JSON.parse(options.body);
    if(!request)return Response.json({room:snapshot});
    if(request.op==='join')return Response.json({token:ticket,room:snapshot});
    attempts.push(request.action);
    if(request.action.type==='end')return Response.json({error:'Decide whether to keep or raze the occupied city first.'},{status:422});
    const final=applyAction(occupied,0,request.action);
    assert.equal(final.cities.find(c=>c.id===target.id).seat,0);
    return Response.json({room:{...snapshot,phase:'finished',game:{phase:'finished',winners:[0]}}});
  };
  await playRoomAgent({server:'https://game.test',ticket,code,name:'Old governor',fetchImpl,wait:async()=>{},chooseAction:()=>({type:'end'})});
  assert.deepEqual(attempts,[{type:'end'},{type:'resolveCapture',city:target.id,item:'keep'}]);
});

test('world and scenic completions transfer intact on keep, remain unique after raze, and unfinished charters reopen',()=>{
  for(const choice of ['keep','raze']){
    const {game,target}=stage();
    for(const [id,cell] of Object.entries(game.board)){
      if(cell.naturalWonder==='topanga' && id!=='4,13')delete cell.naturalWonder;
      if(cell.cityId===target.id && cell.landOrigin==='natural')cell.landOrigin='claim';
    }
    game.exploration[2]={};
    const projects=[['ucla','6,10'],['hollywoodBowl','7,10'],['topangaTrail','8,10']];
    for(const [item,id] of projects){
      target.buildings.push(item);
      game.board[id].landOrigin='natural';
      if(item==='ucla'){
        Object.assign(game.board[id],{wonder:item,wonderCity:target.id});
        target.campusHonors=[item];
      }else{
        Object.assign(game.board[id],{facility:item,facilityCity:target.id});
        target.buildingSites[item]=id;
      }
    }
    target.queue={item:'stanford',grant:7,site:'7,12',progress:2,required:22};
    game.wonderRegistry={stanford:'commissioned'}; // Earlier saves recorded some completions on the city alone.
    const occupied=invade(game,target);
    let state=decide(occupied,target,choice);
    state=migrateGame(JSON.parse(JSON.stringify(state)));
    assert.equal(campusStatus(state,'ucla'),'complete');
    assert.equal(campusStatus(state,'hollywoodBowl'),'complete');
    assert.equal(campusStatus(state,'stanford'),'open');
    assert.equal(getScenicWorkStatus(state,'topangaTrail'),'complete');
    for(const [item,id] of projects){
      const parcel=state.board[id],retained=choice==='keep';
      assert.equal(parcel.owner,retained ? 0 : null);
      assert.equal(parcel.facility,retained ? game.board[id].facility : undefined);
      assert.equal(parcel.wonder,retained ? game.board[id].wonder : undefined);
      assert.equal(state.cities.some(c=>c.buildings.includes(item) || c.campusHonors?.includes(item) || c.buildingSites?.[item]),retained);
    }
    const capturedCity=state.cities.find(c=>c.id===target.id);
    if(capturedCity)assert.equal(universityYield(capturedCity,'culture'),universityYield(target,'culture'));
    const unseen=campaignView(state,2);
    assert.equal(campusStatus(unseen,'ucla'),'complete');
    assert.equal(unseen.scenicRegistry?.topangaTrail,undefined);
    assert.equal(unseen.completedScenicWorks,undefined);
    assert.equal(getScenicWorkStatus(unseen,'topangaTrail'),'open');
    state.exploration[2]={'4,13':null};
    const discovered=campaignView(state,2);
    assert.equal(discovered.scenicRegistry.topangaTrail,'complete');
    assert.equal(discovered.completedScenicWorks,undefined);
  }
});

test('every completed site survives even when the city has no empty natural parcels left to release',()=>{
  const {game,target}=stage();
  for(const [id,item] of [['6,10','berkeley'],['7,10','hollywoodBowl'],['8,10','tamLookout']]){
    target.buildings.push(item);target.buildingSites[item]=id;
    if(item==='berkeley'){game.board[id].wonder=item;game.board[id].wonderCity=target.id;}
    else {game.board[id].facility=item;game.board[id].facilityCity=target.id;}
  }
  target.campusHonors=['berkeley'];
  const occupied=invade(game,target),preview=getCaptureDecision(occupied,0);
  assert.equal(preview.keptPopulation,2);assert.equal(preview.disputed,false);
  assert.equal(preview.retainedTiles,preview.heldTiles);
  // A pending save from the old release predicted demolition of built plots.
  const old=JSON.parse(JSON.stringify(occupied)),previous=old.players[0].pendingCapture;
  delete previous.keptPopulation;delete previous.disputed;previous.retainedTiles-=3;
  assert.deepEqual(getCaptureDecision(campaignView(old,0),0),preview);
  const kept=decide(migrateGame(old),target,'keep'),city=kept.cities.find(c=>c.id===target.id);
  assert.deepEqual(city.buildings,target.buildings);assert.deepEqual(city.buildingSites,target.buildingSites);
  assert.deepEqual(city.campusHonors,['berkeley']);assert.equal(city.portTile,target.portTile);
  for(const id of cityTerritory(game,target)){
    assert.equal(kept.board[id].owner,0);
    assert.equal(kept.board[id].facility,game.board[id].facility);
    assert.equal(kept.board[id].wonder,game.board[id].wonder);
    assert.equal(kept.board[id].improvement,game.board[id].improvement);
  }
});

test('immediate repeated opposing transfers keep the protected population, land and garrison recovery clock after reload',()=>{
  const {game,target}=stage();
  // The defender retains another original settler and can fight to reclaim its town.
  game.units.push({id:'refugee',seat:1,tile:'4,13',type:'settler',maxHp:55,hp:55,moves:2,maxMoves:2});
  let state=decide(invade(game,target),target,'keep');
  const city=()=>state.cities.find(c=>c.id===target.id);
  assert.equal(city().hp,1);assert.equal(city().occupationHarvests,3);
  for(const seat of [1,0]){
    while(state.turn!==seat)state=applyAction(state,state.turn,{type:'end'});
    state=migrateGame(JSON.parse(JSON.stringify(state)));
    const before=city().population,tilesBefore=cityTerritory(state,city()).sort(),prior=city().seat;
    assert(city().occupationHarvests>0);assert.equal(city().hp,1);
    // Leave the city undefended to exercise the actual 1-HP breach on retake.
    state.units=state.units.filter(u=>u.tile!==city().tile);
    const map=getMap(state),from=map.neighbors(city().tile).find(id=>!['mountains','ocean'].includes(map.byId[id].terrain) && !state.units.some(u=>u.tile===id));
    const id='retake-'+seat;state.units.push({id,tile:from,seat,type:'melee',hp:100,maxHp:100,moves:2,maxMoves:2});
    state=applyAction(state,seat,{type:'attack',unit:id,tile:city().tile});
    const quote=getCaptureDecision(state,seat);
    assert.equal(quote.disputed,true);assert.equal(quote.keptPopulation,before);assert.equal(quote.retainedTiles,quote.heldTiles);
    assert.equal(city().seat,prior);assert.deepEqual(getCaptureDecision(campaignView(state,seat),seat),quote);
    state=applyAction(state,seat,{type:'resolveCapture',city:target.id,item:'keep'});
    assert.equal(city().seat,seat);assert.equal(city().hp,1);assert.equal(city().population,before);
    assert.equal(city().occupationHarvests,3);assert.deepEqual(cityTerritory(state,city()).sort(),tilesBefore);
  }
});

test('three owner harvests leave a kept city on 1 HP even when fortifications complete, then natural repairs resume',()=>{
  const {game,target}=stage();
  game.players[0].civics.push('mutualAid');game.players[0].technologies.push('tactics','motorization');
  let state=decide(invade(game,target),target,'keep');
  const city=()=>state.cities.find(c=>c.id===target.id);
  const oldMax=city().maxHp;
  state.players[0].capital=100000;
  const walls=getProductionOptions(state,target.id).find(o=>o.item==='modernWalls');
  state=applyAction(state,0,{type:'buyProduction',city:target.id,item:'modernWalls',gold:walls.gold,expected:city().productionRevision || 0});
  assert.equal(city().maxHp,oldMax+85);assert.equal(city().hp,1);
  for(const [index,expectedHp] of [1,1,1,21,41].entries()){
    while(state.turn!==0){
      const before=city().occupationHarvests;state=applyAction(state,state.turn,{type:'end'});
      assert.equal(city().occupationHarvests,before);
    }
    const control=structuredClone(state);control.players[0].civics=control.players[0].civics.filter(c=>c!=='mutualAid');
    const without=applyAction(control,0,{type:'end'}).cities.find(c=>c.id===target.id);
    state=applyAction(state,0,{type:'end'});
    assert.equal(city().hp,expectedHp);assert.equal(city().occupationHarvests,Math.max(0,2-index));
    assert.equal(city().food,without.food+(index>=3?2:0));
    const publicCity=galleryGame(state,[]).cities.find(c=>c.id===target.id);
    assert.equal(publicCity.occupationHarvests,city().occupationHarvests);
    if(index===1)state=migrateGame(JSON.parse(JSON.stringify(state)));
  }
});
