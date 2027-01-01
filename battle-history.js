import {FACTIONS, UNIT_TYPES} from './rules.js';
import {SERVICE_RANKS,rankLabel} from './combat-training.js';
import {witnessedMode} from './attack-mode.js';
import {WILDS} from './barbarians.js';
import {closeMapPanel} from './map-workspace.js';
import {getLanguage, translate} from './i18n.js';

const storageKey='civitas.battle-summary';
const maxPlayback=6;
const exposure=2350;

const labels={
  all:['All battles','全部交战'], received:['Attacks on me','我方遇袭'], filter:['Filter battle reports','筛选战报'],
  noIncoming:['No attacks on your units or cities have been reported.','尚未记录针对我方部队或城市的攻击。'],
  attackerHp:['Attacker HP','攻方生命'], defenderHp:['Defender HP','守方生命'],
  arrivalHp:['Attacker HP on arrival','攻方到达时生命'],
  earlier:['Earlier battle','上一场'], later:['Later battle','下一场'], back:['Return to map','返回地图'],
  list:['Report list','战报列表'], pending:['Review pending attacks','回放待确认攻击'],
  history:['Battle reports','战报'], incoming:['Under attack','我方遇袭'], outgoing:['Your attack','我方进攻'],
  witnessed:['Observed battle','目击交战'], unidentified:['Unidentified attacker','未辨明的攻击者'],
  replayAgain:['Replay again','再次回放'],
  shortReplay:['Replay','回放'], replay:['Replay on map','在地图上回放'], dismiss:['Dismiss','收起'], close:['Close battle reports','关闭战报'],
  empty:['No battles have been reported.','目前没有战报。'], city:['City','城市'], unit:['Unit','部队'],
  destroyed:['Defender defeated','守方被击败'], occupied:['City occupied','城市被占领'], captured:['City captured','城市被占领'], repelled:['Raid repelled','劫掠被击退'],
  raided:['City raided','城市遭劫掠'], lost:['Attacker defeated','攻方被击败'], held:['No damage','未受伤害']
};
const words=(id,locale)=>labels[id][locale==='zh-CN'?1:0];
const incoming=(r,seat)=>(r.target.seat===seat || (Number.isInteger(seat) && r.citySeat===seat) || (r.garrisonHits || r.garrisonLost)?.some(g=>g.seat===seat)) && r.attacker.seat!==seat;
const turn=(n,zh)=>zh?'第 '+n+' 回合':'Turn '+n;

function combatant(part,players,locale) {
  if(part.kind==='unknown')return words('unidentified',locale);
  if(part.kind==='wild')return translate(WILDS[part.type]?.name || WILDS.raider.name,locale);
  const owner=FACTIONS[players[part.seat]?.faction];
  const name=part.kind==='city' ? (part.name || words('city',locale)) : (UNIT_TYPES[part.type]?.name || words('unit',locale));
  const rank=part.kind==='unit' && SERVICE_RANKS[part.serviceLevel-1];
  return [owner && translate(owner.name,locale),translate(name,locale),rank && rankLabel(rank,locale)].filter(Boolean).join(' · ');
}

export function describeBattle(report,players,region,seat,locale=getLanguage()) {
  const zh=locale==='zh-CN';
  const source=combatant(report.attacker,players,locale), target=combatant(report.target,players,locale);
  const disposition=incoming(report,seat)?'incoming':report.attacker.seat===seat?'outgoing':'witnessed';
  const district=region.byId[report.target.tile]?.name;
  const districtLabel=district && translate(district,locale);
  const location=[districtLabel,'('+report.target.tile.split(',').join(', ')+')'].filter(Boolean).join(' ');
  const details=[];
  if(report.siegeStage==='garrison' && report.cityName){
    const name=report.cityName===district ? translate(report.cityName,locale) : report.cityName;
    details.push(zh?'交战目标 · '+name+'的驻军':'Target · Garrison of '+name);
  }
  if(report.damage>0)details.push(zh?'守方损失 '+report.damage+' 生命':report.damage+' damage to defender');
  const mode=witnessedMode(report,UNIT_TYPES);
  if(mode)details.push(translate(mode==='ranged'?'Ranged strike':'Melee strike',locale));
  if(report.retaliation>0 || (mode==='ranged' && report.retaliation===0))
    details.push(zh?'反击造成 '+report.retaliation+' 伤害':report.retaliation+' counterdamage');
  const outcome=({destroyed:'destroyed',occupied:'occupied',captured:'captured',repelled:'repelled',looted:'raided'})[report.outcome] || (report.targetLost?'destroyed':null);
  if(outcome)details.push(words(outcome,locale));
  if(report.target.kind==='city' && report.target.hpAfter===0 && report.outcome==='hit')
    details.push(zh?'城防归零，归属未变':'City at 0 HP, ownership unchanged');
  if(report.attackerLost)details.push(words('lost',locale));
  if(report.loot>0)details.push(zh?'被掠走 '+report.loot+' 资金':report.loot+' capital looted');
  for(const guard of report.garrisonHits || []) {
    const name=combatant({...guard,kind:'unit'},players,locale);
    const hp=guard.hpBefore+' → '+guard.hpAfter+(zh?' 生命':' HP');
    const outcome=guard.hpAfter===0 ? (zh?' · 阵亡':' · defeated') : '';
    details.push((zh?'驻军 · ':'Garrison · ')+name+' · '+hp+outcome);
  }
  if(!report.garrisonHits && report.garrisonLost?.length){
    const names=report.garrisonLost.map(g=>combatant({...g,kind:'unit'},players,locale)).join(zh?'、':', ');
    details.push(zh?'城陷时损失的驻军 · '+names:'Garrison lost on capture · '+names);
  }
  if(report.garrison)details.push(zh?translate(report.garrison,locale)+'驻军':'Garrison of '+translate(report.garrison,locale));
  if(!details.length)details.push(words('held',locale));
  return {category:words(disposition,locale),turn:turn(report.round,zh),source,target,location,districtLabel,
    action:zh?source+' 攻击了 '+target:source+' attacked '+target,details:details.join(' · ')};
}

// Older reports may only have damage. A unit appearing after a capture may
// also lack a witnessed starting position and health.
export function witnessedHealth(report,locale=getLanguage()) {
  const readings=[];
  for(const [part,label] of [[report.target,'defenderHp'],[report.attacker,'attackerHp']]) {
    if(part.kind==='unknown' || !Number.isFinite(part.hpAfter))continue;
    if(Number.isFinite(part.hpBefore)){
      readings.push({label:words(label,locale),before:part.hpBefore,after:part.hpAfter});
    }else if(part===report.attacker && part.kind==='unit' && !part.tile && report.retaliation===null){
      readings.push({label:words('arrivalHp',locale),after:part.hpAfter});
    }
  }
  return readings;
}

function healthValue({before,after}) {
  return before===undefined ? String(after) : before+' → '+after;
}

export function recentIncomingReport(reports,seat,dismissed,round) {
  return reports.findLast(r=>incoming(r,seat) && r.id>dismissed && r.round>=round-1) || null;
}

export function pendingIncoming(reports,seat,played,dismissed,round) {
  return reports.filter(r=>incoming(r,seat) && r.id>Math.max(played,dismissed) && (played>0 || r.round>=round-1)).slice(-maxPlayback);
}

export function outstandingIncoming(reports,seat,dismissed,round) {
  return reports.filter(r=>incoming(r,seat) && r.id>dismissed && r.round>=round-1);
}

// Stop at the first unreviewed incoming alert, including any new room reports.
export function reviewedIncomingThrough(reports,seat,dismissed,round,seen) {
  const alerts=outstandingIncoming(reports,seat,dismissed,round);
  let through=dismissed;
  for(const alert of alerts){
    if(!seen.has(alert.id))break;
    through=alert.id;
  }
  return through;
}

// The journal already bounds the set of report IDs visible to this seat.
export function retainedOpenedReports(records,opened,saved) {
  const known=new Set(Array.isArray(saved) ? saved : []);
  return records.map(report=>report.id).filter(id=>opened.has(id) || known.has(id));
}

function readHistory() {
  try {return JSON.parse(localStorage.getItem(storageKey)) || {};} catch {return {};}
}
function make(tag,cls,content) {
  const element=document.createElement(tag);
  if(cls)element.className=cls;
  if(content)element.textContent=content;
  return element;
}
function button(cls) {
  const b=make('button',cls);b.type='button';return b;
}

export function mountBattleReports(atlas) {
  let view,region,key,records=[],recent=[],notice,playing,review=null,timer,lastQueued=0,lastRound=0;
  let played=0,dismissed=0,listVersion='',incomingOnly=false;
  let opened=new Set();
  const frame=document.getElementById('map-frame');
  const strip=make('aside','battle-dispatch');strip.id='battle-dispatch';strip.hidden=true;
  strip.setAttribute('translate','no');
  const copy=make('div','battle-dispatch-copy');copy.setAttribute('role','status');copy.setAttribute('aria-atomic','true');
  const heading=make('span','battle-meta'), line=make('strong'), detail=make('span','battle-detail');
  const reading=make('span','battle-review-health');
  const quick=make('span','battle-quick'),summary=make('span','battle-meta'),source=make('strong');
  quick.setAttribute('aria-hidden','true');quick.append(summary,source);
  copy.append(heading,line,detail,reading,quick);
  const actions=make('div','battle-dispatch-actions'), locate=button('battle-link'), history=button('battle-link battle-list'), dismiss=button('battle-dismiss');
  const earlier=button('battle-link battle-earlier'),later=button('battle-link battle-later');
  const fullLabel=make('span','battle-full-label'),shortLabel=make('span','battle-short-label');
  locate.append(fullLabel,shortLabel);
  actions.append(locate,earlier,later,history,dismiss);strip.append(copy,actions);frame.before(strip);
  const entry=button('text-btn battle-entry');entry.id='battle-reports-button';entry.setAttribute('translate','no');
  document.querySelector('.chronicle-head [data-open="log"]').before(entry);

  const dialog=make('dialog','order-dialog battle-history');dialog.id='battle-history';dialog.setAttribute('aria-labelledby','battle-history-title');dialog.setAttribute('translate','no');
  const shell=make('div','modal-shell'),head=make('header','modal-head'),title=make('h2','modal-title'),close=button('modal-close');
  title.id='battle-history-title';close.textContent='×';
  const filters=make('div','battle-filters'),all=button('battle-filter'),received=button('battle-filter');
  filters.setAttribute('role','group');filters.append(all,received);
  const pending=button('battle-link');
  const body=make('div','modal-body');head.append(title,pending,close);shell.append(head,filters,body);dialog.append(shell);document.body.append(dialog);

  function persist() {
    const old=readHistory();
    const retained=retainedOpenedReports(records,opened,old[key]?.opened);
    opened=new Set(retained);
    delete old[key];
    old[key]={played,dismissed,opened:retained};
    try{localStorage.setItem(storageKey,JSON.stringify(Object.fromEntries(Object.entries(old).slice(-24))));}catch{}
  }
  function describe(r){return describeBattle(r,view.state.players,region,view.seat);}
  function renderNotice() {
    const locale=getLanguage(), text=id=>words(id,locale);
    const count=records.length?' ('+records.length+')':'';
    entry.textContent=text('history')+count;
    title.textContent=text('history');close.setAttribute('aria-label',text('close'));
    strip.classList.toggle('reviewing',Boolean(review));
    history.textContent=review?text('list'):text('history')+count;
    fullLabel.textContent=text('replay');shortLabel.textContent=text('shortReplay');
    locate.setAttribute('aria-label',text('replay'));locate.hidden=Boolean(review);
    earlier.hidden=later.hidden=reading.hidden=!review;
    earlier.textContent=text('earlier');later.textContent=text('later');
    for(const step of [earlier,later]){
      step.title=step.textContent;
      step.setAttribute('aria-label',step.textContent);
    }
    dismiss.textContent=review?text('back'):'×';
    dismiss.setAttribute('aria-label',text(review?'back':'dismiss'));dismiss.title=dismiss.getAttribute('aria-label');
    if(!notice){strip.hidden=true;return;}
    const d=describe(notice);
    const damage=notice.damage>0?'−'+notice.damage+(locale==='zh-CN'?' 生命':' HP'):'';
    // Consecutive hits can have identical damage and source. Only use the
    // target the player witnessed, even if the attacker was never in sight.
    const sequence=!review && outstandingIncoming(records,view.seat,dismissed,lastRound).length>1;
    summary.classList.toggle('battle-sequence',sequence);
    if(sequence){
      const tile=make('span','battle-tile',notice.target.tile.replace(',', ', '));
      summary.replaceChildren(damage || text('held'),tile,make('span','battle-district',d.districtLabel));
    }else summary.textContent=[damage,d.category].filter(Boolean).join(' · ');
    source.textContent=d.source;
    quick.title=[d.action,d.details,d.location].join(' · ');
    heading.textContent=d.category+'  ·  '+d.turn;line.textContent=d.action;
    detail.textContent=d.details+'  ·  '+d.location;strip.hidden=false;
    if(review){
      earlier.disabled=review.index===0;later.disabled=review.index===review.reports.length-1;
      const position=(review.index+1)+' / '+review.reports.length;
      heading.textContent=position+'  ·  '+heading.textContent;
      reading.textContent=witnessedHealth(notice,locale).map(h=>h.label+' '+healthValue(h)).join('  ·  ');
      reading.hidden=!reading.textContent;
    }
  }
  function drawHistory() {
    const locale=getLanguage();
    const version=[key,locale,records.at(-1)?.id,records[0]?.id,incomingOnly,dismissed,lastRound,[...opened].join(',')].join('|');
    if(listVersion===version)return;
    listVersion=version;
    const fragment=document.createDocumentFragment();
    const attacks=records.filter(r=>incoming(r,view.seat));
    const outstanding=outstandingIncoming(records,view.seat,dismissed,lastRound);
    pending.hidden=!incomingOnly || !outstanding.length || attacks.length<2;
    pending.textContent=words('pending',locale);
    pending.onclick=()=>{
      dialog.close();
      replay(outstanding[0],true);
    };
    filters.setAttribute('aria-label',words('filter',locale));
    all.textContent=words('all',locale)+' ('+records.length+')';
    received.textContent=words('received',locale)+' ('+attacks.length+')';
    all.setAttribute('aria-pressed',String(!incomingOnly));
    received.setAttribute('aria-pressed',String(incomingOnly));
    const matching=incomingOnly ? attacks : records;
    if(!matching.length)fragment.append(make('p','battle-empty',words(incomingOnly?'noIncoming':'empty',locale)));
    for(let index=matching.length-1;index>=0;index--) {
      const r=matching[index],d=describe(r),row=make('article','battle-record');
      const step=(index+1)+' / '+matching.length+'  ·  '+d.turn;
      row.append(make('span','battle-meta',d.category+'  ·  '+step),make('h3','',d.action),make('p','',d.details));
      const readings=witnessedHealth(r,locale);
      if(readings.length){
        const health=make('dl','battle-health');
        for(const reading of readings){
          const pair=make('div','');
          pair.append(make('dt','',reading.label),make('dd','',healthValue(reading)));
          health.append(pair);
        }
        row.append(health);
      }
      const foot=make('div','battle-record-foot'),loc=make('span','',d.location),b=button('battle-link');
      b.textContent=words(opened.has(r.id)?'replayAgain':'replay',locale);b.dataset.report=String(r.id);
      b.setAttribute('aria-label',b.textContent+' · '+step+' · '+d.location+' · '+d.action);foot.append(loc,b);row.append(foot);fragment.append(row);
    }
    const scroll=body.scrollTop,active=document.activeElement?.dataset.report;
    body.replaceChildren(fragment);
    if(active)body.querySelector('[data-report="'+active+'"]')?.focus({preventScroll:true});
    body.scrollTop=scroll;
  }
  function visible(){return !document.hidden && !document.body.classList.contains('on-title') && !document.querySelector('dialog[open]');}
  function halt() {
    clearTimeout(timer);timer=null;playing=null;review=null;atlas.stopBattle();
  }
  function next() {
    if(playing || !visible() || !view)return;
    const r=recent.shift();
    if(!r){atlas.stopBattle();return;}
    playing=notice=r;
    played=Math.max(played,r.id);persist();
    renderNotice();strip.scrollTop=0;atlas.playBattle(r,false,exposure);
    timer=setTimeout(()=>{playing=null;next();},exposure);
  }
  function showReviewed(index) {
    if(!review || index<0 || index>=review.reports.length)return;
    review.index=index;
    playing=notice=review.reports[index];
    review.seen.add(notice.id);
    const through=reviewedIncomingThrough(records,view.seat,dismissed,lastRound,review.seen);
    if(through>dismissed || !opened.has(notice.id)){
      opened.add(notice.id);
      dismissed=through;
      persist();
    }
    recent=recent.filter(report=>report.id!==notice.id);
    renderNotice();strip.scrollTop=0;copy.scrollTop=0;atlas.playBattle(notice,true,exposure);
    if(document.activeElement===earlier && earlier.disabled)later.focus({preventScroll:true});
    if(document.activeElement===later && later.disabled)earlier.focus({preventScroll:true});
  }
  function replay(r,attacks) {
    if(!r)return;
    const reports=attacks?records.filter(report=>incoming(report,view.seat)):[...records];
    const index=reports.findIndex(report=>report.id===r.id);
    if(index<0)return;
    if(playing && !review && playing.id!==r.id)recent.unshift(playing);
    halt();
    review={reports,index,attacks,seen:new Set()};
    closeMapPanel();
    frame.scrollIntoView({block:'nearest',behavior:'instant'});
    showReviewed(index);
    (later.disabled?(earlier.disabled?dismiss:earlier):later).focus({preventScroll:true});
  }
  function stopReview(toList) {
    const id=notice.id,attacks=review.attacks;
    halt();
    notice=recentIncomingReport(records,view.seat,dismissed,lastRound);
    renderNotice();
    if(toList){
      openHistory(attacks);
      const rowButton=body.querySelector('[data-report="'+id+'"]');
      rowButton?.focus({preventScroll:true});rowButton?.scrollIntoView({block:'nearest'});
    }else{
      document.querySelector('#atlas canvas')?.focus({preventScroll:true});next();
    }
  }
  function visibilityChanged(){
    if(review && !document.body.classList.contains('on-title') && !document.querySelector('dialog[open]'))return;
    if(!visible()){
      if(playing && !review)recent.unshift(playing);
      halt();
      if(view){notice=recentIncomingReport(records,view.seat,dismissed,lastRound);renderNotice();}
    }else next();
  }
  function setFilter(value) {
    incomingOnly=value;
    body.scrollTop=0;
    drawHistory();
  }
  function openHistory(attacks=false){
    if(!view)return;
    setFilter(attacks);dialog.showModal();visibilityChanged();
  }
  all.onclick=()=>setFilter(false);
  received.onclick=()=>setFilter(true);
  entry.onclick=()=>openHistory();
  history.onclick=()=>review?stopReview(true):openHistory(Boolean(notice && incoming(notice,view.seat)));
  locate.onclick=()=>replay(notice,incoming(notice,view.seat));
  earlier.onclick=()=>showReviewed(review.index-1);later.onclick=()=>showReviewed(review.index+1);
  dismiss.onclick=()=>{
    if(review){stopReview(false);return;}
    const latest=records.findLast(r=>incoming(r,view.seat));
    dismissed=Math.max(dismissed,latest?.id||0);persist();recent=[];halt();notice=null;renderNotice();entry.focus({preventScroll:true});
  };
  body.onclick=e=>{
    const id=e.target.closest('[data-report]')?.dataset.report;
    if(!id)return;
    const r=records.find(x=>String(x.id)===id);
    dialog.close();replay(r,incomingOnly);
  };
  close.onclick=()=>dialog.close();
  dialog.onclick=e=>{if(e.target===dialog)dialog.close();};
  document.addEventListener('civitas-battle-history',()=>openHistory());
  document.addEventListener('visibilitychange',visibilityChanged);
  document.addEventListener('civitas-screen',visibilityChanged);
  // Dialogs block the battlefield. Keep pending reports until the map is available.
  new MutationObserver(visibilityChanged).observe(document.body,{subtree:true,attributes:true,attributeFilter:['open']});
  document.addEventListener('civitas-language',()=>{if(view){renderNotice();if(dialog.open)drawHistory();}});
  return {update(nextView,nextKey,nextRegion){
    const changed=key!==nextKey;
    view=nextView;region=nextRegion;
    if(changed){
      halt();if(dialog.open)dialog.close();
      key=nextKey;const saved=readHistory()[key]||{};
      opened=new Set(Array.isArray(saved.opened) ? saved.opened : []);
      played=Number(saved.played)||0;dismissed=Number(saved.dismissed)||0;
      lastQueued=0;recent=[];notice=null;
    }
    records=view.state.intel?.battles || [];
    const newest=records.at(-1)?.id || 0;
    if(!changed && newest===lastQueued && lastRound===view.state.round)return;
    lastRound=view.state.round;
    const delta=pendingIncoming(records,view.seat,played,dismissed,view.state.round).filter(r=>r.id>lastQueued);
    recent=recent.concat(delta).slice(-maxPlayback);lastQueued=newest;
    if(!playing && !recent.length)notice=recentIncomingReport(records,view.seat,dismissed,lastRound);
    renderNotice();if(dialog.open)drawHistory();next();
  }};
}
