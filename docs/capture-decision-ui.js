import {getLanguage,translate} from './i18n.js';
import {getMap,getCaptureDecision} from './rules.js';
import {landCityId} from './city-territory.js';

const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const localName=(city,map,lang)=>city.name===map.byId[city.tile]?.name?translate(city.name,lang):city.name;

export function parcelCityLabel(state,map,tile,seat,lang,placing=null) {
  const holding=state.board?.[tile];
  if(!holding || holding.owner!==seat)return '';
  const owner=state.cities.find(c=>c.id===landCityId(state,tile));
  if(!owner || (!placing && tile===owner.tile))return '';
  const name=localName(owner,map,lang), zh=lang==='zh-CN';
  if(placing && placing.id!==owner.id) {
    const target=localName(placing,map,lang);
    return zh?'这块土地属于'+name+'。请选择'+target+'的土地。':'This tile belongs to '+name+'. Choose land belonging to '+target+'.';
  }
  if(placing)return '';
  return zh?'所属城市 · '+name:'City territory · '+name;
}

export function capacityWarning(percent,lang){
  if(!percent)return '';
  return lang==='zh-CN'?'全境生产力、金币、影响力、科研和文化总减产 '+percent+'%。':
    'Total empire-wide penalty of '+percent+'% to production, gold, influence, science and culture.';
}

export function capacityLabel(capacity,lang) {
  return capacity?(lang==='zh-CN'?'城市容量':'City capacity')+' · '+capacity.used+' / '+capacity.limit+(capacity.penaltyPercent?' · '+capacityWarning(capacity.penaltyPercent,lang):''):'';
}

export function captureDecisionBody(report,cityName,lang,confirming=false,busy=false) {
  const zh=lang==='zh-CN', L=(en,cn)=>zh?cn:en;
  const {population,keptPopulation,heldTiles,retainedTiles,limit,count,canKeep,penalty}=report;
  const quantity=(n,one,many,cn)=>zh?n+' '+cn:n+' '+(n===1?one:many);
  const districts=n=>quantity(n,'tile','tiles','格领土');
  const stat=(label,original,kept,razed)=>'<tr><th scope="row">'+label+'</th><td>'+original+'</td><td>'+kept+'</td><td>'+razed+'</td></tr>';
  const button=(action,title,disabled=false)=>'<button type="button" data-disposition="'+action+'"'+(disabled?' disabled':'')+'>'+title+'</button>';
  const loss=heldTiles-retainedTiles;
  const result='<table class="capture-forecast"><thead><tr><th scope="col">'+L('Measure','项目')+'</th><th scope="col">'+L('Now','当前')+'</th><th scope="col">'+L('Keep','保留')+'</th><th scope="col">'+L('Raze','夷平')+'</th></tr></thead><tbody>'+
    stat(L('Population','人口'),population,keptPopulation,0)+stat(L('Land (tiles)','领土（格）'),heldTiles,retainedTiles,0)+
    (report.occupationHarvests?stat(L('City HP','城市生命'),report.cityHp??'—',1,'—'):'')+'</tbody></table>';
  const founding=Number.isInteger(report.foundingTiles) ? (zh?report.foundingTiles+' 格':districts(report.foundingTiles)) : null;
  const landText=report.disputed ? L('Recaptured during the recovery period. Keeping the city preserves all current residents and tiles.','本城仍在争夺期。此次保留将留下全部现有人口和领土。') : zh?'建城时的领土'+(founding?'（'+founding+'）':'')+'将全部保留。'+(loss?'另有 '+loss+' 格后来自然扩张的领土将归为中立。':'这次占领不会使领土归为中立。'):
    'All founding territory'+(founding?' ('+founding+')':'')+' stays with the city. '+(loss?districts(loss)+' gained through natural growth will become neutral.':'No land will become neutral.');
  const capText=zh?'你的城市容量 · '+count+' / '+limit+(canKeep?' → '+(count+1)+' / '+limit:'（已满，无法保留）'):
    'Your city capacity · '+count+' / '+limit+(canKeep?' → '+(count+1)+' / '+limit:' (full, keeping is unavailable)');
  const penaltyText=zh?'夷平将使全部 '+heldTiles+' 格领土归为中立。在接下来的 '+penalty.turns+' 个己方回合，每回合损失 '+penalty.gold+' 金币和 '+penalty.influence+' 影响力。':
    'Razing releases all '+districts(heldTiles)+'. For your next '+quantity(penalty.turns,'turn','turns','')+', you lose '+penalty.gold+' gold and '+penalty.influence+' influence per turn.';
  const protectedSites=L('Completed buildings, wonders, improvements and harbors stay with the city.','已建成的建筑、奇观、地块改良和港口都随城市保留。');
  const recovery=report.occupationHarvests ? (zh?'保留后从 1 生命开始，前三次所属方收获不回血，第四次起每次最多恢复 '+report.recoveryHp+' 生命。':'If kept, the city starts at 1 HP. It cannot heal for '+report.occupationHarvests+' owner harvests, then repairs up to '+report.recoveryHp+' HP per harvest.') : '';
  const content=confirming?'<p>'+L('The city and its population will be permanently removed.','城市及其人口将永久消失。')+'</p><p>'+penaltyText+'</p>':
    result+'<p>'+landText+' '+protectedSites+'</p>'+(recovery?'<p>'+recovery+'</p>':'')+'<p class="capture-capacity">'+capText+(report.penaltyPercentAfterKeep?' · '+capacityWarning(report.penaltyPercentAfterKeep,lang):'')+'</p><p>'+penaltyText+'</p>';
  const buttons=confirming?button('back',L('Go back','返回选择'))+button('confirm',L('Confirm raze','确认夷平'),busy):
    button('keep',L('Keep city','保留城市'),busy||!canKeep)+button('raze',L('Raze city…','夷平城市…'),busy);
  return '<div class="modal-shell"><header class="modal-head"><div><small>'+L('Occupied city','已占领的城市')+'</small><h2 class="modal-title" id="capture-title" tabindex="-1">'+
    (confirming?L('Raze ','夷平')+escape(cityName)+(zh?'？':'?'):escape(cityName))+'</h2></div></header><div class="modal-body">'+content+'</div><footer class="capture-actions">'+buttons+
    (!confirming?button('map',L('Inspect map','查看地图')):'')+'</footer></div>';
}

// A player may dismiss the decision to inspect the map. Polls and language
// changes refresh the same decision without opening the dialog again.
export function mountCaptureDecision({current,submit,locate}) {
  const dialog=document.createElement('dialog');
  dialog.id='capture-decision';dialog.className='order-dialog capture-decision';dialog.translate=false;
  dialog.setAttribute('aria-labelledby','capture-title');document.body.append(dialog);
  let key='',confirming=false,previous='';
  function viewDecision(){
    const view=current();
    if(!view || view.spectating || view.state?.phase!=='playing' || !view.state.players[view.seat]?.pendingCapture)return null;
    const report=getCaptureDecision(view.state,view.seat);
    return report?{view,report}:null;
  }
  function refresh(view,report) {
    const city=view.state.cities.find(c=>c.id===report.city), lang=getLanguage();
    const name=city?localName(city,getMap(view.state),lang):report.cityName;
    const html=captureDecisionBody({...report,cityHp:city?.hp},name,lang,confirming,view.busy||!!view.roomStatus);
    if(html===previous)return;
    const focus=dialog.contains(document.activeElement)?document.activeElement.dataset.disposition:null;
    previous=html;dialog.innerHTML=html;
    if(dialog.open && focus)dialog.querySelector('[data-disposition="'+focus+'"]:enabled')?.focus({preventScroll:true});
  }
  function open() {
    const decision=viewDecision();
    if(!decision)return;
    const {view,report}=decision;
    confirming=false;locate(report.tile);refresh(view,report);
    if(!dialog.open)dialog.showModal();
    dialog.querySelector('#capture-title').focus({preventScroll:true});
  }
  function leave(){if(dialog.open)dialog.close();key='';previous='';confirming=false;}
  function paint(match) {
    const decision=viewDecision();
    if(!decision){leave();return;}
    const {view,report}=decision;
    const id=JSON.stringify([match,view.seat,report.city,view.state.round]);
    if(key!==id){key=id;open();}else if(dialog.open)refresh(view,report);
  }
  dialog.addEventListener('click',event=>{
    const action=event.target.closest('[data-disposition]')?.dataset.disposition;
    const decision=viewDecision();if(!decision || !action)return;
    const {view,report}=decision;
    if(action==='map'){dialog.close();return;}
    if(action==='raze' || action==='back'){
      confirming=action==='raze';refresh(view,report);
      dialog.querySelector('[data-disposition="'+(confirming?'back':'raze')+'"]')?.focus();return;
    }
    if(view.busy || view.roomStatus || (action==='keep'&&!report.canKeep) || (action==='confirm'&&!confirming))return;
    if(action==='keep' || action==='confirm')submit({type:'resolveCapture',city:report.city,item:action==='keep'?'keep':'raze'});
  });
  return {open,paint,leave};
}
