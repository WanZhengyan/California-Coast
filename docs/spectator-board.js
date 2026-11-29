import {createAtlas} from './atlas.js';
import {describeBattle} from './battle-history.js';
import {CIVILIZATIONS} from './civilizations.js';
import {getLanguage,setLanguage,translate} from './i18n.js';
import {BUILDINGS,getMap,IMPROVEMENTS,UNIT_TYPES} from './rules.js';
import {SCIENCE_PROJECT} from './victory-rules.js';
import {WONDERS} from './wonders.js';
import {galleryActionKind,newSpectatorEvents,SPECTATOR_HIGHLIGHT_MS} from './spectator-actions.js';

const words={
  cameraHelp:['Zoom while following the action. Drag the map to explore. Select Follow the action to resume.','跟随行动时也可缩放。拖动地图可自由浏览，选择“跟随行动”即可恢复跟随。'],
  watching:['Spectator','观战席'],room:['Room','房间'],round:['Round','回合'],
  controls:['Room controls','房间设置'],follow:['Follow the action','跟随行动'],
  world:['Whole map','全图'],city:['Locate a city','定位城市'],players:['Civilizations','文明'],
  zoomIn:['Zoom in','放大'],zoomOut:['Zoom out','缩小'],activity:['Recent actions','近期行动'],
  awaiting:['Waiting for the first order','等待第一条指令'],finished:['Campaign over','战役结束'],
  eliminated:['Eliminated','已淘汰'],battle:['Last battle','最近交战'],tile:['Map inspection','地块详情'],
  handoff:['Changing turns…','正在交替回合…'],online:['Reconnecting…','重新连接中…'],
  lastHighlight:['Last highlight','最近要闻']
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
  const latest=state.log.findLast(event=>galleryActionKind(event));
  if(state.phase==='finished')return spectatorFocusTile(state,state.winners[0]);
  if(galleryActionKind(latest)==='highlight' && latest.round===state.round)return latest.tile;
  const active=state.teamPhase?.activeSeats ?? [state.turn];
  const action=state.log.findLast(event=>event.round===state.round && active.includes(event.seat) && galleryActionKind(event));
  return action?.tile || spectatorFocusTile(state,active[0]);
}

export function spectatorNotice(state,event,locale) {
  if(!event || galleryActionKind(event)!=='highlight')return null;
  const zh=locale==='zh-CN', region=getMap(state);
  const faction=CIVILIZATIONS[state.players[event.seat]?.faction];
  const place=translate(region.byId[event.tile]?.name || event.tile,locale);
  const city=state.cities.find(c=>c.id===event.city || c.tile===event.tile);
  const location=city?translate(city.name,locale):place;
  const meta=[zh?'第 '+event.round+' 回合':'Round '+event.round,faction && translate(faction.name,locale)].filter(Boolean).join(' · ');
  const unit=UNIT_TYPES[event.item], building=BUILDINGS[event.item];
  const product=unit || building || (event.item===SCIENCE_PROJECT.id && SCIENCE_PROJECT);
  let title,detail;
  if((event.type==='produce' || event.type==='complete') && product) {
    const complete=event.type==='complete';
    if(unit)title=zh?(complete?'部队训练完成':'开始训练部队'):(complete?'Unit trained':'Training started');
    else if(building?.landmark)title=zh?(complete?'景点工程完工':'景点工程开工'):(complete?'Scenic work completed':'Scenic work started');
    else if(Object.hasOwn(WONDERS,event.item))title=zh?(complete?'大学建成':'开始建设大学'):(complete?'University completed':'University construction started');
    else if(building)title=zh?(complete?'建筑建成':'开始建造'):(complete?'Building completed':'Construction started');
    else title=zh?(complete?'项目完成':'项目启动'):(complete?'Project completed':'Project started');
    detail=location+' · '+translate(product.name,locale);
  }else if(event.type==='found'){
    title=zh?'建立新城':'City founded';detail=location;
  }else if(event.type==='improve'){
    title=zh?'地块改良完成':'Improvement built';
    detail=[place,translate(IMPROVEMENTS[event.item]?.name,locale)].filter(Boolean).join(' · ');
  }else {
    const report=event.battleId!=null && state.battles?.find(r=>r.id===event.battleId);
    title=report?.outcome==='captured' || event.type==='capture' ? (zh?'城市被占领':'City captured') :
      (zh?'交战':'Battle');
    if(report){
      const battle=describeBattle(report,state.players,region,null,locale);
      detail=[battle.action,place,zh?report.damage+' 点伤害':report.damage+' damage'].join(' · ');
    }else{
      // Legacy gallery entries may pre-date the public project or battle IDs.
      if(event.type==='complete' || event.type==='produce')title=zh?'城市生产':'City production';
      detail=translate(event.text,locale);
    }
  }
  return {meta,title,detail,tile:event.tile};
}

// Several cities can finish work in one harvest. The server holds the board
// for the combined dwell. Join the current part of that hold after a late poll.
export function spectatorBeats(events,remainingMs) {
  if(!events.length)return [];
  const hold=Math.max(0,Math.min(Number(remainingMs)||0,events.length*SPECTATOR_HIGHLIGHT_MS));
  if(!hold)return [{event:events.at(-1),ms:0}];
  const count=Math.ceil(hold/SPECTATOR_HIGHLIGHT_MS);
  return events.slice(-count).map((event,i)=>({event,ms:i?SPECTATOR_HIGHLIGHT_MS:hold-(count-1)*SPECTATOR_HIGHLIGHT_MS}));
}

export function spectatorNoticeCurrent(state,event,held=false) {
  if(!event || state.phase==='finished')return false;
  if(held)return true;
  const latest=state.log.findLast(e=>galleryActionKind(e));
  return event.round===state.round && latest?.round===event.round && latest.type===event.type &&
    latest.seat===event.seat && latest.tile===event.tile && latest.item===event.item &&
    latest.city===event.city && latest.battleId===event.battleId;
}

export function spectatorInspection(state,id,locale) {
  if(!id)return '';
  const tile=getMap(state).byId[id];
  if(!tile)return '';
  const city=state.cities.find(c=>c.tile===id), zh=locale==='zh-CN';
  const entries=[translate(city?.name || tile.name,locale),id];
  const owner=state.board?.[id]?.owner;
  const faction=CIVILIZATIONS[state.players[owner]?.faction];
  if(faction)entries.push(translate('Controlled by',locale)+(zh?'：':' ')+translate(faction.name,locale));
  else if(owner===null)entries.push(translate(tile.terrain==='ocean'?'Open water':'Unclaimed land',locale));
  const health=piece=>piece.hp+' / '+piece.maxHp+(zh?' 生命':' HP');
  if(city)entries.push(zh?city.population+' 人口':'Population '+city.population,health(city));
  for(const unit of state.units.filter(u=>u.tile===id))
    entries.push(translate(UNIT_TYPES[unit.type]?.name || unit.type,locale)+' '+health(unit));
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

export function mountSpectatorBoard(root,openRoom) {
  const header=make('header','watch-header'), identity=make('div','watch-heading');
  const kicker=make('p','watch-kicker'), title=make('h1'), turn=make('span','watch-round');
  identity.append(kicker,title);
  title.setAttribute('aria-live','polite');
  const language=button('watch-button','',()=>setLanguage(getLanguage()==='en'?'zh-CN':'en'));
  const controls=button('watch-button','',openRoom);
  header.append(identity,turn,language,controls);
  const roster=make('nav','watch-roster');
  const map=make('div','watch-map');
  const notice=make('aside','watch-notice'), noticeMeta=make('small'), noticeTitle=make('strong'), noticeDetail=make('span');
  notice.setAttribute('role','status');notice.setAttribute('aria-atomic','true');notice.hidden=true;
  notice.append(noticeMeta,noticeTitle,noticeDetail);
  const dock=make('div','watch-dock'), actions=make('div','watch-tools');
  const follow=button('watch-button','',()=>{
    following=!following;
    if(following){selected=null;updateMap();focusAction();}
    paintControls();
  });
  const zoomOut=button('watch-button','−',()=>atlas.zoomBy(.8));
  const zoomIn=button('watch-button','+',()=>atlas.zoomBy(1.25));
  const magnification=make('span','watch-zoom');
  const reset=button('watch-button','',()=>{selected=null;updateMap();atlas.reset();paintControls();});
  const cities=make('select','watch-button watch-cities');
  cities.onchange=()=>{if(cities.value)inspect(cities.value,true);};
  actions.append(follow,cities,zoomOut,magnification,zoomIn,reset);
  const attention=make('p','watch-inspection');
  const chronicle=make('details','watch-chronicle'), summary=make('summary'), activity=make('strong');
  summary.append(activity);
  const events=make('ol');
  chronicle.append(summary,events);
  dock.append(notice,actions,attention,chronicle);
  root.append(header,roster,map,dock);
  const lang=()=>getLanguage();
  let last=null, atlas=null, following=true, selected=null, featured=null, featureTile=null, featureTimer;
  let signature='',holdUntil=0,holdTimer,actionTile=null,controlsKey='',logKey='';

  function manualCamera(){
    if(following){following=false;paintControls();}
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
    atlas.restoreCamera(Number.isFinite(stored?.zoom) && stored.zoom>0 ? stored : {zoom:.85});
  }
  function updateMap(){
    atlas.update({state:last.state,campaignKey:last.room.code,selectedId:selected,showResources:true,cityLabelPicking:true});
  }
  function inspect(tile,focus){
    if(!tile)return;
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
    const description=spectatorNotice(last.state,featured,lang());
    notice.hidden=!description;
    if(description){
      const current=spectatorNoticeCurrent(last.state,featured,!!featureTile);
      notice.classList.toggle('is-past',!current);
      write(noticeMeta,current?description.meta:copy('lastHighlight',lang())+' · '+description.meta);
      write(noticeTitle,description.title);write(noticeDetail,description.detail);
    }
  }
  function scheduleNotices(incoming,fresh) {
    const highlights=incoming.filter(e=>galleryActionKind(e)==='highlight');
    const lastMap=incoming.findLast(e=>galleryActionKind(e));
    if(!highlights.length){
      if(lastMap){clearTimeout(featureTimer);featureTile=null;}
      return;
    }
    clearTimeout(featureTimer);
    if(galleryActionKind(lastMap)!=='highlight'){
      featured=highlights.at(-1);featureTile=null;
      return;
    }
    const beats=spectatorBeats(highlights,last.room.botDelayMs);
    function show(index){
      const {event,ms}=beats[index];
      featured=event;featureTile=ms?event.tile:null;
      paintNotice();
      if(following){
        if(actionTile!==event.tile)focusAction();
        const battle=!fresh && event.battleId!=null && last.state.battles?.find(r=>r.id===event.battleId);
        if(battle)atlas.playBattle(battle,false,1100,false);
      }
      if(index+1<beats.length)featureTimer=setTimeout(()=>show(index+1),ms);
      else if(ms)featureTimer=setTimeout(()=>{
        featureTile=null;paintNotice();
        if(following && actionTile!==spectatorActionTile(last.state))focusAction();
      },ms);
    }
    show(0);
  }
  function paintControls(){
    if(!last)return;
    const {state}=last, locale=lang();
    follow.setAttribute('aria-pressed',String(following));
    const city=state.cities.find(c=>c.tile===selected);
    const inspection=spectatorInspection(state,selected,locale);
    write(attention,inspection);attention.hidden=!inspection;
    cities.value=city?.tile || '';
    for(const node of roster.children)node.setAttribute('aria-pressed',String(
      !following && Boolean(selected) && spectatorFocusTile(state,Number(node.dataset.seat))===selected));
  }
  function paintTurn(){
    if(!last)return;
    const {room,state,roomStatus}=last, locale=lang(), status=spectatorStatus(state,room,locale);
    write(kicker,copy('watching',locale)+' · '+translate(getMap(state).shortName,locale)+' · '+copy('room',locale)+' '+room.code);
    write(title,status.heading);
    const phase=roomStatus ? copy('online',locale) : state.phase!=='finished' && performance.now()<holdUntil ? copy('handoff',locale) : '';
    write(turn,[locale==='zh-CN'?'第 '+state.round+' 回合':'Round '+state.round,phase].filter(Boolean).join(' · '));
  }
  function paintPickers(status) {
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
    const {state}=last,locale=lang();
    const recent=state.log.slice(-24).reverse(), combat=state.battles?.at(-1);
    const key=JSON.stringify([locale,recent,combat?.id]);
    if(key===logKey)return;
    logKey=key;
    const rows=recent.map(e=>{
      const info=spectatorNotice(state,e,locale);
      return info ? [info.meta,info.title+' · '+info.detail] : [locale==='zh-CN'?'第 '+e.round+' 回合':'Round '+e.round,translate(e.text,locale)];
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
    const previousLog=last?.state.log;
    const newSnapshot=fresh || last.room.revision!==next.room.revision;
    last=next;
    if(!atlas)atlas=createAtlas(map,{onSelect:tile=>inspect(tile,false),onNavigate:manualCamera,
      centerZoom:()=>following,onZoom:percent=>write(magnification,percent+'%')});
    const {state,room}=next,locale=lang(),status=spectatorStatus(state,room,locale);
    if(newSnapshot){
      clearTimeout(holdTimer);
      const wait=Math.max(0,room.turnDelayMs || 0);
      holdUntil=performance.now()+wait;
      if(wait)holdTimer=setTimeout(paintTurn,wait+10);
    }
    if(newSnapshot || signature!==locale){
      updateMap();
      if(fresh){restoreCamera();if(selected)updateMap();}
      if(newSnapshot)scheduleNotices(fresh?state.log:newSpectatorEvents(previousLog,state.log),fresh);
      if(following && actionTile!==(featureTile || spectatorActionTile(state)))focusAction();
      const mapLabel=getMap(state).name+' strategy map. Use arrow keys to preview a district. Press Enter or Space to select it. Use plus and minus to zoom, and Home to reset the view.';
      map.querySelector('canvas').setAttribute('aria-label',translate(mapLabel,locale)+' '+copy('cameraHelp',locale));
    }
    signature=locale;
    write(language,locale==='zh-CN'?'EN':'中文');
    language.setAttribute('aria-label',locale==='zh-CN'?'English':'简体中文');
    write(controls,copy('controls',locale));write(follow,copy('follow',locale));write(reset,copy('world',locale));
    follow.title=copy('cameraHelp',locale);
    write(activity,copy('activity',locale));
    zoomOut.setAttribute('aria-label',copy('zoomOut',locale));zoomIn.setAttribute('aria-label',copy('zoomIn',locale));
    cities.setAttribute('aria-label',copy('city',locale));roster.setAttribute('aria-label',copy('players',locale));
    attention.setAttribute('aria-label',copy('tile',locale));
    paintTurn();paintPickers(status);paintControls();paintLog();paintNotice();
    if(fresh)controls.focus({preventScroll:true});
  }
  function leave(){
    if(!last)return;
    rememberCamera();
    root.hidden=true;document.body.classList.remove('watching-game');atlas?.destroy();atlas=null;
    clearTimeout(holdTimer);clearTimeout(featureTimer);last=null;selected=null;following=true;featured=null;featureTile=null;notice.hidden=true;
    actionTile=null;controlsKey='';logKey='';signature='';chronicle.open=false;
  }
  window.addEventListener('pagehide',rememberCamera);
  document.addEventListener('civitas-language',()=>{if(last)paint(last);});
  document.addEventListener('civitas-screen',()=>{if(document.body.classList.contains('on-title'))leave();});
  return {paint,leave};
}
