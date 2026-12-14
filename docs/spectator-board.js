import {isEmbarkedUnit} from './embarkation.js';
import {createFullscreenControl} from './fullscreen-control.js';
import {createMapTiltControl,preferredMapTilt,preferredMapBearing} from './map-tilt-control.js';
import {unitRank,rankLabel} from './combat-training.js';
import {onMapResolutionChange,setStandardMapResolution,standardMapResolution} from './map-resolution.js';
import {tileEconomyRows} from './tile-economy-ui.js';
import {siteEventText} from './site-orders-ui.js';
import {citySiegeReadout} from './city-siege-ui.js';
import {formationLogText} from './unit-service-copy.js';
import {createAtlas} from './atlas.js';
import {describeBattle} from './battle-history.js';
import {mapIdentification,mapFeatureText} from './map-identification.js';
import {CIVILIZATIONS} from './civilizations.js';
import {getLanguage,setLanguage,translate} from './i18n.js';
import {availableWatchSpeeds,canAdjustWatchSpeed} from './room-turn.js';
import {BUILDINGS,getMap,IMPROVEMENTS,UNIT_TYPES} from './rules.js';
import {SCIENCE_PROJECT} from './victory-rules.js';
import {WONDERS,CIVIL_WONDERS} from './wonders.js';
import {createSpectatorPlayback,galleryActionKind,newSpectatorEvents,spectatorActionMs,spectatorFrames,spectatorScenes} from './spectator-actions.js';

const words={
  speed:['Match speed','对局速度'],speedHelp:['Changes the live pace for everyone watching this room.','调整本对局的实时速度，所有观众同步生效。'],
  speedShort:['Speed','对局速度'],
  cameraHelp:['Zoom while following the action. Drag the map to explore. Select Follow the action to resume.','跟随行动时也可缩放。拖动地图可自由浏览，选择“跟随行动”即可恢复跟随。'],
  watching:['Spectator','观战席'],room:['Room','房间'],round:['Round','回合'],
  tools:['More','更多'],toolsLabel:['Spectator tools','观战工具'],followShort:['Follow','跟随'],
  controls:['Room controls','房间设置'],follow:['Follow the action','跟随行动'],
  world:['Whole map','全图'],city:['Locate a city','定位城市'],players:['Civilizations','文明'],
  zoomIn:['Zoom in','放大'],zoomOut:['Zoom out','缩小'],activity:['Recent actions','近期行动'],
  awaiting:['Waiting for the first order','等待第一条指令'],finished:['Campaign over','战役结束'],
  eliminated:['Eliminated','已淘汰'],battle:['Last battle','最近交战'],tile:['Map inspection','地块详情'],
  handoff:['Changing turns…','正在交替回合…'],online:['Reconnecting…','重新连接中…'],
  lastHighlight:['Last highlight','最近要闻'],lastAction:['Last action','上一次行动']
};
const copy=(key,locale)=>words[key][locale==='zh-CN'?1:0];
const write=(node,value)=>{if(node.textContent!==value)node.textContent=value;};

export function spectatorStatus(state,room,locale) {
  const zh=locale==='zh-CN';
  const players=state.players.map((player,seat)=>{
    const civ=CIVILIZATIONS[player.faction];
    const faction=zh?civ.nameZh:civ.name;
    const member=room.players[seat];
    const name=member?.name || player.name || faction;
    return {seat,name,faction,color:civ.color,eliminated:!!player.eliminated,
      label:name===civ.name || name===civ.nameZh ? faction : name+' · '+faction};
  });
  const active=state.phase==='finished' ? [] : state.teamPhase?.activeSeats ?? [state.turn];
  const seats=state.phase==='finished' ? state.winners : active;
  const names=seats.map(seat=>players[seat]?.label).filter(Boolean).join(zh?'、':' + ');
  const heading=state.phase==='finished'
    ? names ? (zh?names+' 获胜':names+' won') : copy('finished',locale)
    : (zh?names+' 正在行动':names);
  return {players,active,heading};
}

export function spectatorFocusTile(state,seat) {
  const cities=state.cities.filter(city=>city.seat===seat);
  return cities.find(city=>city.originalSeat===seat)?.tile || cities[0]?.tile ||
    state.units.find(unit=>unit.seat===seat && unit.type==='settler')?.tile ||
    state.units.find(unit=>unit.seat===seat)?.tile;
}

export function spectatorActionTile(state) {
  if(state.phase==='finished')return spectatorFocusTile(state,state.winners[0]);
  const scenes=spectatorScenes(state.log),latest=scenes.at(-1);
  if(galleryActionKind(latest)==='highlight' && latest.round===state.round)return latest.tile;
  const active=state.teamPhase?.activeSeats ?? [state.turn];
  const action=scenes.findLast(event=>event.round===state.round && active.includes(event.seat));
  return action?.tile || spectatorFocusTile(state,active[0]);
}

export function spectatorNotice(state,event,locale) {
  const kind=galleryActionKind(event);
  if(!kind)return null;
  const zh=locale==='zh-CN', region=getMap(state);
  const faction=CIVILIZATIONS[state.players[event.seat]?.faction];
  const place=translate(region.byId[event.tile]?.name || event.tile,locale);
  const city=state.cities.find(c=>c.id===event.city || c.tile===event.tile);
  const location=city?translate(city.name,locale):place;
  const siteEvent=siteEventText(state,event,locale);
  const meta=[zh?'第 '+event.round+' 回合':'Round '+event.round,faction && translate(faction.name,locale)].filter(Boolean).join(' · ');
  if(event.cityEvents){
    const orders=event.cityEvents;
    const details=orders.slice(0,2).map(row=>spectatorNotice(state,row,locale).detail);
    const extra=orders.length-details.length;
    if(extra)details.push(zh?'另有 '+extra+' 项，见近期行动':extra+' more in Recent actions');
    const count=new Set(orders.map(row=>row.city)).size;
    let title=zh?count+' 座城市更新生产安排':count+' cities updated production';
    if(orders.every(row=>row.type==='complete'))title=zh?count+' 座城市完成生产':count+' cities finished production';
    if(orders.every(row=>row.type==='produce'))title=zh?count+' 座城市开始生产':count+' cities started production';
    return {meta,title,detail:details.join(zh?'；':' • '),tile:event.tile};
  }
  const unit=UNIT_TYPES[event.item], building=BUILDINGS[event.item];
  const product=unit || building || (event.item===SCIENCE_PROJECT.id && SCIENCE_PROJECT);
  let title,detail;
  if(kind==='map'){
    const labels={move:['Unit moved','部队移动'],claim:['Territory claimed','领土扩张'],contest:['Territory contested','争夺领土'],train:['Unit trained','部队训练'],promote:['Unit promoted','部队晋升'],upgrade:['Unit upgraded','部队升级']};
    title=labels[event.type][zh?1:0];
    const piece=state.units.find(u=>u.id===event.unit);
    detail=[piece && translate(UNIT_TYPES[piece.type]?.name,locale),place].filter(Boolean).join(' · ');
  }else if((event.type==='produce' || event.type==='complete') && product) {
    const complete=event.type==='complete';
    if(unit)title=zh?(complete?'部队训练完成':'开始训练部队'):(complete?'Unit trained':'Training started');
    else if(building?.landmark)title=zh?(complete?'景点工程完工':'景点工程开工'):(complete?'Scenic work completed':'Scenic work started');
    else if(building?.naturePreserve)title=zh?(complete?'自然保护地建成':'开始建设自然保护地'):(complete?'Nature preserve established':'Nature preserve started');
    else if(Object.hasOwn(CIVIL_WONDERS,event.item))title=zh?(complete?'世界奇观建成':'开始建造世界奇观'):(complete?'World wonder completed':'World wonder construction started');
    else if(Object.hasOwn(WONDERS,event.item))title=zh?(complete?'大学建成':'开始建设大学'):(complete?'University completed':'University construction started');
    else if(building)title=zh?(complete?'建筑建成':'开始建造'):(complete?'Building completed':'Construction started');
    else title=zh?(complete?'项目完成':'项目启动'):(complete?'Project completed':'Project started');
    detail=location+' · '+translate(product.name,locale);
  }else if(siteEvent){
    const [kind,...parts]=siteEvent.split(' · ');
    title=kind;detail=parts.join(' · ');
  }else if(event.type==='raze' || (event.type==='capture' && event.from!=null)){
    title=event.type==='raze'?(zh?'城市被夷平':'City razed'):(zh?'占领方保留了城市':'Captured city kept');
    detail=event.cityName && event.cityName!==region.byId[event.tile]?.name ? event.cityName : location;
  }else if(event.type==='found'){
    title=zh?'建立新城':'City founded';detail=location;
  }else if(event.type==='improve'){
    title=zh?'地块改良完成':'Improvement built';
    detail=[place,translate(IMPROVEMENTS[event.item]?.name,locale)].filter(Boolean).join(' · ');
  }else {
    const report=event.battleId!=null && state.battles?.find(r=>r.id===event.battleId);
    title=report?.siegeStage==='garrison' && report.outcome!=='occupied' ? (zh?'攻击城市驻军':'Garrison under attack') : report?.outcome==='occupied'?(zh?'城市被占领':'City occupied'):report?.outcome==='captured' || event.type==='capture' ? (zh?'城市被占领':'City captured') :
      (zh?'交战':'Battle');
    if(report){
      const battle=describeBattle(report,state.players,region,null,locale);
      detail=[battle.action,place,zh?report.damage+' 点伤害':report.damage+' damage'].join(' · ');
    }else{
      // Legacy gallery entries may pre-date the public project or battle IDs.
      if(event.type==='complete' || event.type==='produce')title=zh?'城市生产':'City production';
      detail=translate(formationLogText(event.text),locale);
    }
  }
  return {meta,title,detail,tile:event.tile};
}

// Several cities can finish work in one harvest. The server holds the board
// for the combined dwell. Join the current part of that hold after a late poll.
export function spectatorBeats(events,remainingMs,speed=1) {
  events=spectatorScenes(events);
  if(!events.length)return [];
  let remaining=(Number(remainingMs)||0)*speed;
  if(remaining<=0)return [{event:events.at(-1),ms:0}];
  const beats=[];
  for(let i=events.length-1;i>=0 && remaining>0;i--){
    const ms=Math.min(remaining,spectatorActionMs(events[i]));
    beats.push({event:events[i],ms});
    remaining-=ms;
  }
  return beats.reverse();
}

export function spectatorNoticeCurrent(state,event,held=false) {
  if(!event)return false;
  if(held)return true;
  if(state.phase==='finished')return false;
  const latest=state.log.findLast(e=>galleryActionKind(e));
  if(event.cityBatch && latest?.cityBatch===event.cityBatch)return event.round===state.round;
  return event.round===state.round && latest?.round===event.round && latest.type===event.type &&
    latest.seat===event.seat && latest.tile===event.tile && latest.item===event.item &&
    latest.city===event.city && latest.battleId===event.battleId;
}

export function spectatorInspection(state,id,locale) {
  if(!id)return '';
  const tile=getMap(state).byId[id];
  if(!tile)return '';
  const city=state.cities.find(c=>c.tile===id), zh=locale==='zh-CN';
  const identity=mapIdentification(state,tile);
  if(!identity)return '';
  const title=city && city.name!==tile.name ? city.name : translate(tile.name,locale);
  const entries=[title,id,translate(identity.surface,locale),...identity.features.map(feature=>mapFeatureText(feature,locale))];
  if(tile.sharedWaterway)entries.push(translate('Land and naval passage',locale));
  const owner=state.board?.[id]?.visibleBuildingSeat ?? state.board?.[id]?.owner ?? state.cities.find(c=>c.portTile===id)?.seat;
  const faction=CIVILIZATIONS[state.players[owner]?.faction];
  if(faction)entries.push(translate('Controlled by',locale)+(zh?'：':' ')+translate(faction.name,locale));
  else if(owner==null && state.board?.[id]?.owner===null)entries.push(translate(tile.terrain==='ocean'?'Open water':'Unclaimed land',locale));
  for(const row of tileEconomyRows(state,id,null,locale))entries.push(row.label+' · '+row.value);
  const health=piece=>piece.hp+' / '+piece.maxHp+(zh?' 生命':' HP');
  if(city && Number.isInteger(city.occupiedBy)){
    const occupier=CIVILIZATIONS[state.players[city.occupiedBy]?.faction];
    if(occupier)entries.push((zh?'占领方 · ':'Occupied by ')+translate(occupier.name,locale));
  }
  if(city)entries.push(zh?city.population+' 人口':'Population '+city.population,health(city),...citySiegeReadout(state,city,locale));
  for(const unit of state.units.filter(u=>u.tile===id)){
    const rank=unitRank(state,unit,UNIT_TYPES[unit.type]);
    entries.push(translate(UNIT_TYPES[unit.type]?.name || unit.type,locale)+(isEmbarkedUnit(unit,null,tile)?(zh?'（已登船）':' (embarked)'):'')+' '+health(unit)+(rank?' · '+rankLabel(rank,locale):''));
  }
  return entries.join(' · ');
}

function make(tag,cls,text) {
  const node=document.createElement(tag);
  if(cls)node.className=cls;
  if(text)node.textContent=text;
  return node;
}
function button(cls,text,act) {
  const node=make('button',cls,text);
  node.type='button';
  node.onclick=act;
  return node;
}

export function mountSpectatorBoard(root,openRoom,setWatchSpeed) {
  const header=make('header','watch-header'), identity=make('div','watch-heading');
  const kicker=make('p','watch-kicker'), title=make('h1'), turn=make('span','watch-round');
  const brand=make('span','watch-brand'), land=make('span'), coast=make('i','brand-coast'), context=make('span');
  brand.append(land,coast);
  kicker.append(brand,context);
  identity.append(kicker,title);
  title.setAttribute('aria-live','polite');
  const language=button('watch-button','',()=>setLanguage(getLanguage()==='en'?'zh-CN':'en'));
  const controls=button('watch-button','',openRoom);
  const fullscreen=createFullscreenControl('watch-fullscreen');
  fullscreen.element.classList.add('watch-button');
  const compact=window.matchMedia('(max-width: 720px), (max-width: 1000px) and (max-height: 540px)');
  const panel=make('section','watch-panel'), panelContext=make('p','watch-panel-context');
  panel.id='watch-tools-panel';
  const more=button('watch-button watch-more','',()=>setPanel(panel.hidden));
  more.setAttribute('aria-controls',panel.id);
  const closePanel=button('watch-button watch-panel-close','×',()=>setPanel(false,true));
  const roster=make('nav','watch-roster');
  const map=make('div','watch-map');
  const notice=make('aside','watch-notice'), noticeMeta=make('small'), noticeTitle=make('strong'), noticeDetail=make('span');
  notice.setAttribute('role','status');notice.setAttribute('aria-atomic','true');notice.hidden=true;
  notice.append(noticeMeta,noticeTitle,noticeDetail);
  const dock=make('div','watch-dock'), actions=make('div','watch-tools');
  const follow=button('watch-button watch-follow','',()=>{
    setPanel(false);
    following=!following;
    if(following){selected=null;updateMap();focusAction();}
    else atlas.stopTracking();
    paintControls();
  });
  const resolution=button('watch-button','',()=>setStandardMapResolution(!standardMapResolution()));
  resolution.dataset.mapResolution='standard';
  resolution.setAttribute('aria-pressed',String(standardMapResolution()));
  onMapResolutionChange(enabled=>resolution.setAttribute('aria-pressed',String(enabled)));
  const tiltControl=createMapTiltControl('watch-tilt',angle=>atlas?.set3DTilt(angle),angle=>atlas?.set3DBearing(angle));
  tiltControl.trigger.classList.add('watch-button');
  map.append(tiltControl.compass);
  const zoomOut=button('watch-button','−',()=>{setPanel(false);atlas.zoomBy(.8);});
  const zoomIn=button('watch-button','+',()=>{setPanel(false);atlas.zoomBy(1.25);});
  const magnification=make('span','watch-zoom');
  const reset=button('watch-button','',()=>{setPanel(false,true);selected=null;updateMap();atlas.reset();paintControls();});
  const cities=make('select','watch-button watch-cities');
  cities.onchange=()=>{if(cities.value)inspect(cities.value,true);};
  const speedGroup=make('label','watch-speed'), speedLabel=make('span','watch-speed-label');
  speedGroup.hidden=true;
  const speedSelect=make('select','watch-button watch-speed-select');
  speedSelect.onchange=()=>{
    if(last?.busy || last?.roomStatus){speedSelect.value=String(last.room.watchSpeed);return;}
    setWatchSpeed(Number(speedSelect.value));
  };
  speedGroup.append(speedLabel,speedSelect);
  const panelHeader=make('div','watch-panel-header'), panelTools=make('div','watch-panel-tools');
  panelHeader.append(panelContext,closePanel);
  const inspectionLink=button('watch-inspection-link','',()=>{
    setPanel(true);
    attention.focus({preventScroll:true});
    attention.scrollIntoView({block:'nearest'});
  });
  inspectionLink.setAttribute('aria-controls',panel.id);
  inspectionLink.hidden=true;
  const attention=make('p','watch-inspection');
  const chronicle=make('details','watch-chronicle'), summary=make('summary'), activity=make('strong');
  summary.append(activity);
  chronicle.ontoggle=()=>{if(last)paintLog();};
  const events=make('ol');
  chronicle.append(summary,events);
  attention.tabIndex=-1;
  function setPanel(open,restoreFocus=false){
    const show=open && compact.matches;
    if(!show)tiltControl.close();
    panel.hidden=!show;
    more.setAttribute('aria-expanded',String(show));
    if(show && last){
      paintPickers(spectatorStatus(last.state,last.room,lang()));
      paintControls();paintLog();
    }
    if(restoreFocus && compact.matches)more.focus({preventScroll:true});
  }
  function layout(){
    const small=compact.matches;
    const wasInPanel=panel.contains(document.activeElement);
    setPanel(false);
    root.classList.toggle('watch-compact',small);
    if(small){
      header.append(identity,turn,fullscreen.element,more);
      actions.append(follow,zoomOut,magnification,zoomIn,speedGroup);
      panelTools.append(cities,reset,tiltControl.element,resolution,language,controls);
      panel.append(panelHeader,roster,panelTools,attention,chronicle);
      dock.append(notice,inspectionLink,actions);
      root.append(header,panel,map,dock);
    }else{
      more.remove();
      header.append(identity,turn,language,fullscreen.element,controls);
      actions.append(follow,cities,zoomOut,magnification,zoomIn,tiltControl.element,reset,resolution,speedGroup);
      dock.append(notice,actions,attention,chronicle);
      root.append(header,roster,map,dock,panel);
    }
    if(wasInPanel)(small?more:controls).focus({preventScroll:true});
    if(last){paintPickers(spectatorStatus(last.state,last.room,lang()));paintControls();paintTurn();paintLog();}
  }
  compact.addEventListener('change',layout);
  map.addEventListener('pointerdown',()=>setPanel(false));
  root.addEventListener('keydown',event=>{
    if(event.key==='Escape' && !panel.hidden){event.preventDefault();setPanel(false,true);}
  });
  const lang=()=>getLanguage();
  let last=null, atlas=null, following=true, selected=null, featured=null, featureTile=null;
  let signature='',holdUntil=0,holdTimer,actionTile=null,controlsKey='',logKey='';
  let receivedAt=0,resumeOnSnapshot=false,liveSpeed=1;
  const playback=createSpectatorPlayback({show:showAction,settle:finishActions});
  const displayed=()=>playback.current?.state || last.state;
  layout();

  function manualCamera(){
    if(following){following=false;atlas.stopTracking();paintControls();}
  }
  const storageKey=code=>'civilization-ca.watch-camera.'+code;
  function rememberCamera(){
    if(!atlas || !last)return;
    try {sessionStorage.setItem(storageKey(last.room.code),JSON.stringify({...atlas.cameraView(),following,selected}));}
    catch { /* Camera controls also work with storage disabled. */ }
  }
  function restoreCamera(){
    let stored;
    try {stored=JSON.parse(sessionStorage.getItem(storageKey(last.room.code)));} catch { /* First visit. */ }
    following=stored?.following!==false;
    selected=!following && getMap(last.state).byId[stored?.selected] ? stored.selected : null;
    atlas.restoreCamera(Number.isFinite(stored?.zoom) && stored.zoom>0 ? stored : {zoom:compact.matches?1.25:.85});
    tiltControl.sync(atlas.get3DTilt());
    tiltControl.syncBearing(atlas.get3DBearing());
  }
  function updateMap(){
    atlas.update({state:displayed(),campaignKey:last.room.code,selectedId:selected,showResources:true,cityLabelPicking:true});
  }
  function inspect(tile,focus){
    if(!tile)return;
    if(!panel.hidden)setPanel(false,true);
    manualCamera();selected=tile;
    if(focus)atlas.focus(tile);
    updateMap();
    paintControls();
  }
  function focusAction() {
    actionTile=featureTile || spectatorActionTile(last.state);
    if(actionTile)atlas.focus(actionTile,{track:true});
  }
  function paintNotice(){
    const description=spectatorNotice(displayed(),featured,lang());
    notice.hidden=!description;
    if(description){
      const current=spectatorNoticeCurrent(last.state,featured,!!featureTile);
      notice.classList.toggle('is-past',!current);
      write(noticeMeta,current?description.meta:copy(galleryActionKind(featured)==='highlight'?'lastHighlight':'lastAction',lang())+' · '+description.meta);
      write(noticeTitle,description.title);write(noticeDetail,description.detail);
    }
  }
  function showAction({event,state,animate=true}){
    featured=event;featureTile=event.tile;
    updateMap();paintNotice();paintControls();paintTurn();
    if(following && actionTile!==featureTile)focusAction();
    if(animate && !event.cityEvents){
      const battle=event.battleId!=null && state.battles?.find(r=>r.id===event.battleId);
      atlas.playSpectatorAction(event,battle,state.units.find(u=>u.id===event.unit));
    }
  }
  function finishActions(){
    featureTile=null;
    updateMap();paintNotice();paintControls();paintTurn();
    if(following && actionTile!==spectatorActionTile(last.state))focusAction();
  }
  function queueSnapshot(previous,speed){
    const {state,room}=last;
    if(previous){
      const incoming=newSpectatorEvents(previous.log,state.log);
      if(playback.length+incoming.filter(galleryActionKind).length<=160){
        playback.append(spectatorFrames(previous,state,incoming));
        return;
      }
      // A viewer more than a full journal behind rejoins the live scene.
      playback.clear();playback.setSpeed(speed);featureTile=null;
    }
    // A newly opened gallery joins the current scene. Its older action history
    // stays available in the chronicle without restarting finished animations.
    const actions=state.log.filter(galleryActionKind);
    featured=spectatorScenes(actions).at(-1);
    const hold=Math.max(room.botDelayMs || 0,room.turnDelayMs || 0)-(performance.now()-receivedAt);
    if(hold<=0 || !actions.length)return;
    const beats=spectatorBeats(actions,hold,speed);
    playback.append(spectatorFrames(null,state,beats.map(b=>b.event)).map((frame,i)=>({...frame,ms:beats[i].ms,animate:false})));
  }
  function paintControls(){
    if(!last)return;
    const state=displayed(),locale=lang();
    follow.setAttribute('aria-pressed',String(following));
    const city=state.cities.find(c=>c.tile===selected);
    const inspection=spectatorInspection(state,selected,locale);
    write(attention,inspection);attention.hidden=!inspection;
    write(follow,copy(compact.matches?'followShort':'follow',locale));
    write(speedLabel,copy(compact.matches?'speedShort':'speed',locale));
    inspectionLink.hidden=!(compact.matches && inspection);
    root.classList.toggle('watch-inspecting',!inspectionLink.hidden);
    if(!inspectionLink.hidden)write(inspectionLink,copy('tile',locale)+' · '+translate(city?.name || getMap(state).byId[selected]?.name,locale));
    cities.value=city?.tile || '';
    for(const node of roster.children)node.setAttribute('aria-pressed',String(
      !following && Boolean(selected) && spectatorFocusTile(state,Number(node.dataset.seat))===selected));
  }
  function paintTurn(){
    if(!last)return;
    const {room,roomStatus}=last,locale=lang(),state=displayed(),event=playback.current?.event;
    const active=event && Number.isInteger(event.seat) ? {...state,phase:'playing',round:event.round,turn:event.seat,teamPhase:null} : state;
    const status=spectatorStatus(active,room,locale);
    write(land,locale==='zh-CN'?'加州':'California ');
    write(coast,translate('Coast',locale));
    write(context,copy('watching',locale)+' · '+translate(getMap(state).shortName,locale)+' · '+copy('room',locale)+' '+room.code);
    write(panelContext,context.textContent);
    write(title,status.heading);title.title=status.heading;
    const phase=roomStatus ? copy('online',locale) : !featureTile && state.phase!=='finished' && performance.now()<holdUntil ? copy('handoff',locale) : '';
    write(turn,[locale==='zh-CN'?'第 '+active.round+' 回合':'Round '+active.round,phase].filter(Boolean).join(' · '));
  }
  function paintPickers(status) {
    if(compact.matches && panel.hidden)return;
    const {state}=last,locale=lang();
    const key=JSON.stringify([locale,status.players,status.active,state.cities.map(c=>[c.id,c.name,c.tile,c.seat])]);
    if(key===controlsKey)return;
    controlsKey=key;
    const focusedSeat=roster.contains(document.activeElement)?document.activeElement.dataset.seat:null;
    roster.replaceChildren(...status.players.map(p=>{
      const node=button('watch-seat','',()=>inspect(spectatorFocusTile(last.state,p.seat),true));
      node.dataset.seat=p.seat;
      node.style.setProperty('--civ-color',p.color);
      node.classList.toggle('is-active',status.active.includes(p.seat));
      node.disabled=!spectatorFocusTile(state,p.seat);
      node.textContent=p.label;
      node.title=[p.label,p.eliminated ? copy('eliminated',locale) : ''].filter(Boolean).join(' · ');
      return node;
    }));
    if(focusedSeat!=null)roster.querySelector('[data-seat="'+focusedSeat+'"]')?.focus({preventScroll:true});
    const first=make('option','',copy('city',locale));first.value='';
    cities.replaceChildren(first);
    for(const p of status.players){
      const owned=state.cities.filter(c=>c.seat===p.seat);
      if(!owned.length)continue;
      const group=make('optgroup');group.label=p.label;
      for(const c of owned){
        const opt=make('option','',translate(c.name,locale));opt.value=c.tile;group.append(opt);
      }
      cities.append(group);
    }
    cities.disabled=cities.options.length===1;
  }
  function paintLog(){
    if(!chronicle.open || (compact.matches && panel.hidden))return;
    const {state}=last,locale=lang();
    const recent=[...state.log].reverse();
    const combat=state.battles?.at(-1);
    const key=JSON.stringify([locale,recent,combat?.id]);
    if(key===logKey)return;
    logKey=key;
    const rows=recent.map(e=>{
      const info=spectatorNotice(state,e,locale);
      return info ? [info.meta,info.title+' · '+info.detail] : [locale==='zh-CN'?'第 '+e.round+' 回合':'Round '+e.round,translate(formationLogText(e.text),locale)];
    });
    if(combat && !recent.some(e=>e.battleId===combat.id)){
      const battle=describeBattle(combat,state.players,getMap(state),null,locale);
      rows.push([copy('battle',locale),[battle.action,battle.details].filter(Boolean).join(' · ')]);
    }
    events.replaceChildren(...rows.map(([round,line])=>{
      const row=make('li');row.append(make('small','',round),make('span','',line));return row;
    }));
    if(!rows.length)events.append(make('li','',copy('awaiting',locale)));
  }
  function paint(next) {
    const fresh=!last || last.room.code!==next.room.code;
    if(fresh){leave();root.hidden=false;document.body.classList.add('watching-game');}
    const previous=last?.state;
    const newSnapshot=fresh || last.room.revision!==next.room.revision;
    last=next;
    if(!atlas)atlas=createAtlas(map,{spectatorPlayback:true,tilt:preferredMapTilt(),bearing:preferredMapBearing(),onTilt:tiltControl.sync,onBearing:tiltControl.syncBearing,onSelect:tile=>inspect(tile,false),onNavigate:manualCamera,
      centerZoom:()=>following,onZoom:percent=>write(magnification,percent+'%')});
    const {state,room}=next,locale=lang(),status=spectatorStatus(state,room,locale);
    if(state.phase!=='finished')liveSpeed=canAdjustWatchSpeed(room) ? room.watchSpeed : 1;
    const speed=liveSpeed;
    atlas.setSpectatorSpeed(speed);playback.setSpeed(speed);
    if(newSnapshot){
      receivedAt=performance.now();
      clearTimeout(holdTimer);
      const wait=Math.max(0,room.turnDelayMs || 0);
      holdUntil=performance.now()+wait;
      if(wait)holdTimer=setTimeout(paintTurn,wait+10);
    }
    if(newSnapshot || signature!==locale){
      if(fresh){updateMap();restoreCamera();}
      if(newSnapshot && !document.hidden){
        if(resumeOnSnapshot){playback.clear();playback.setSpeed(speed);featureTile=null;}
        queueSnapshot(resumeOnSnapshot?null:previous,speed);
        resumeOnSnapshot=false;
      }
      if(!playback.current || signature!==locale)updateMap();
      if(following && actionTile!==(featureTile || spectatorActionTile(state)))focusAction();
      const mapLabel=getMap(state).name+' strategy map. Use arrow keys to preview a district. Press Enter or Space to select it. Use plus and minus to zoom, and Home to reset the view.';
      map.querySelector('canvas').setAttribute('aria-label',translate(mapLabel,locale)+' '+copy('cameraHelp',locale));
    }
    signature=locale;
    write(language,locale==='zh-CN'?'EN':'中文');
    language.setAttribute('aria-label',locale==='zh-CN'?'English':'简体中文');
    write(controls,copy('controls',locale));write(more,copy('tools',locale));
    more.setAttribute('aria-label',copy('toolsLabel',locale));
    panel.setAttribute('aria-label',copy('toolsLabel',locale));
    closePanel.setAttribute('aria-label',locale==='zh-CN'?'关闭观战工具':'Close spectator tools');
    follow.setAttribute('aria-label',copy('follow',locale));
    write(reset,copy('world',locale));
    write(resolution,locale==='zh-CN'?'标准分辨率（1×）':'Standard resolution (1×)');
    resolution.title=locale==='zh-CN'?'在高像素密度屏幕上降低地图绘制开销。':'Reduce map drawing work on high-density screens.';
    follow.title=copy('cameraHelp',locale);
    speedGroup.hidden=!canAdjustWatchSpeed(room);
    if(!speedGroup.hidden){
      speedGroup.title=copy('speedHelp',locale);
      speedSelect.setAttribute('aria-label',copy('speed',locale));
      speedSelect.setAttribute('aria-description',speedGroup.title);
      const choices=availableWatchSpeeds(room),key=choices.join(',');
      if(speedSelect.dataset.choices!==key){
        speedSelect.replaceChildren(...choices.map(value=>{
          const option=make('option','',value+'×');
          option.value=String(value);
          return option;
        }));
        speedSelect.dataset.choices=key;
      }
      if(!next.busy && speedSelect.value!==String(room.watchSpeed))speedSelect.value=String(room.watchSpeed);
      speedSelect.setAttribute('aria-disabled',String(!!next.busy || !!next.roomStatus));
    }
    write(activity,copy('activity',locale));
    zoomOut.setAttribute('aria-label',copy('zoomOut',locale));zoomIn.setAttribute('aria-label',copy('zoomIn',locale));
    cities.setAttribute('aria-label',copy('city',locale));roster.setAttribute('aria-label',copy('players',locale));
    attention.setAttribute('aria-label',copy('tile',locale));
    paintTurn();paintPickers(status);paintControls();paintLog();paintNotice();
    if(fresh)(compact.matches?more:controls).focus({preventScroll:true});
  }
  function leave(){
    if(!last)return;
    rememberCamera();setPanel(false);fullscreen.leave();
    root.hidden=true;document.body.classList.remove('watching-game');atlas?.destroy();atlas=null;
    clearTimeout(holdTimer);playback.clear();last=null;selected=null;following=true;featured=null;featureTile=null;notice.hidden=true;
    actionTile=null;controlsKey='';logKey='';signature='';chronicle.open=false;receivedAt=0;resumeOnSnapshot=false;liveSpeed=1;
  }
  document.addEventListener('visibilitychange',()=>{
    if(!last)return;
    playback.clear();featureTile=null;
    if(!document.hidden){
      resumeOnSnapshot=true;
      playback.setSpeed(liveSpeed);queueSnapshot(null,liveSpeed);
      if(!playback.current)finishActions();
    }
  });
  document.addEventListener('civitas-watch-current',()=>{resumeOnSnapshot=false;});
  window.addEventListener('pagehide',rememberCamera);
  document.addEventListener('civitas-language',()=>{if(last)paint(last);});
  document.addEventListener('civitas-screen',()=>{if(document.body.classList.contains('on-title'))leave();});
  return {paint,leave};
}
