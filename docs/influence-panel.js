import {roundHarvest} from './harvest-math.js';
import {getActions, getEra, hexDistance, getBorderCharter, getCityExpansions, getInfluenceIncomeSources, getMap} from './rules.js';
import {borderPriceDetails} from './city-expansion.js';
import {CIVICS, ERAS} from './progression.js';
import {CIVILIZATIONS} from './civilizations.js';
import {policyOptions} from './policy.js';
import {roomSeatTurn} from './room-turn.js';
import {warSupportCopy,warSupportRulesText} from './war-support-ui.js';
import {getLanguage, translate} from './i18n.js';

const escape = value => String(value ?? '').replace(/[&<>"']/g, char => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[char]));
const signed = value => value > 0 ? '+' + value : String(value);
const local = lang => (en, zh) => lang === 'zh-CN' ? zh : en;
const availableFirst = (a,b) => Number(Boolean(a.reason)) - Number(Boolean(b.reason));

function influenceOrders(view,lang) {
  const {state,seat} = view;
  const map = getMap(state), L = local(lang), t = value => translate(value,lang);
  function parcelName(id) {
    const tile=map.byId[id];
    return t(tile.name)+' ('+[tile.q,tile.r].map(n=>String(n).padStart(2,'0')).join(' / ')+')';
  }
  const cities = state.cities.filter(city => city.seat === seat);
  const cityName=city=>city.name===map.byId[city.tile]?.name?t(city.name):city.name;
  const expansions = getCityExpansions(state,seat);
  function explainPrice(city,tile,type) {
    const price=borderPriceDetails(state,seat,city,tile,type);
    if(!price || !(price.distanceFee || price.repeatFee))return '';
    const parts=[L(price.base+' base','基础 '+price.base)];
    if(price.distanceFee)parts.push(L(price.distanceFee+' for distance','距离 '+price.distanceFee));
    if(price.repeatFee)parts.push(L(price.repeatFee+' for prior purchases','此前购地 '+price.repeatFee));
    return L(' Influence: ',' 影响力：')+parts.join(' + ')+L('.','。');
  }
  const borders = cities.map(city => {
    const q = getBorderCharter(state,seat,city.id,expansions);
    const parcel = q.tile ? parcelName(q.tile) : '';
    const detail = q.tile ? L(`Annex ${parcel} now. Natural growth is due in ${q.turns} turns. Border progress resets from ${q.progress}/${q.required} to 0.`,`立即将「${parcel}」纳入领土。自然扩张还需 ${q.turns} 回合，扩张进度将从 ${q.progress}/${q.required} 归零。`) : '';
    return {key:String(city.id),target:cityName(city),result:parcel,tile:q.tile,detail:detail+(q.tile?explainPrice(city,q.tile,'charter'):''),reason:t(q.reason),cost:q.cost,action:{type:'charterBorder',city:city.id,tile:q.tile,expectedInfluence:q.cost}};
  });
  const missions = (state.intel?.diplomacy || []).filter(row => row.relation === 'rival' && row.delegationOrder).map(row => {
    const civ = CIVILIZATIONS[row.faction];
    const report = row.delegation;
    const detail = report ? L(`Report through round ${report.throughRound} · ${t(ERAS[report.era]?.name)} · ${report.cityCount} cities.`,`报告有效至第 ${report.throughRound} 轮：${t(ERAS[report.era]?.name)}，共 ${report.cityCount} 座城市。`) : '';
    return {key:String(row.seat),target:L(civ.name,civ.nameZh),detail,reason:t(row.delegationOrder.reason),cost:row.delegationOrder.cost,action:{type:'delegation',target:row.seat,expectedInfluence:row.delegationOrder.cost}};
  });
  const fronts=(state.intel?.diplomacy || []).filter(row=>row.warSupport).map(row=>{
    const offer=row.warSupport,civ=CIVILIZATIONS[row.faction],copy=warSupportCopy(offer,lang);
    return {key:String(row.seat),target:L(civ.name,civ.nameZh),...copy,cost:offer.cost,reason:t(offer.reason),
      action:{type:offer.active?'rallySupport':'mobilizeWar',target:row.seat}};
  });
  const policies = policyOptions(state,seat).filter(o => !o.current).map(o => ({
    key:o.id,target:t(o.name),detail:t(o.description),reason:o.reason === 'Civic required'
      ? L('Requires '+t(CIVICS[o.civic].name)+'.','需要先完成「'+t(CIVICS[o.civic].name)+'」。') : t(o.reason),
    cost:o.fee,action:{type:'policy',item:o.id}
  }));
  const claims=[];
  for (const id of state.intel?.visible || []) {
    if (state.board[id]?.owner!==null || !map.neighbors(id).some(tile=>state.board[tile]?.owner===seat)) continue;
    const [order]=getActions(state,seat,id);
    if (!order) continue;
    const city=cities.find(c=>c.id===order.city);
    const distance=city && hexDistance(city.tile,id);
    const detail=city ? L('Joins '+cityName(city)+', '+distance+' '+(distance===1?'hex':'hexes')+' from its center.','购入后归属'+cityName(city)+'，距市中心 '+distance+' 格。') : '';
    claims.push({key:id,target:parcelName(id),tile:id,cost:order.cost.influence,gold:order.cost.capital,reason:t(order.reason),detail:detail+explainPrice(city,id,'claim'),
      action:{type:order.type,tile:id,city:order.city,expectedInfluence:order.cost.influence}});
  }
  const soloOnly = state.practice || state.players.length === 1;
  const landPrice=L(' Outer rings and up to six previous purchases by this city raise the fee.',' 较远地块和本城之前最多六次购地都会提高费用。');
  return [
    {id:'border',title:L('Expand borders now','提前扩张'),description:L('Once per city each round, take its next growth parcel immediately. The frontier extends up to five hexes from the city center.','每座城市每轮可立即取得下一块自然扩张地块。扩张范围最远到市中心外五格。')+landPrice,button:L('Expand now','立即扩张'),
      empty:L('Found your first city to see the district it can annex.','先建立首都，即可看到可以纳入领土的地块。'),options:borders},
    {id:'claim',title:L('Buy neutral land','购买中立地块'),description:L('Choose visible neutral land next to your territory. It joins the nearest connected city within five hexes. Uses one border order.','选择紧邻己方领土的可见中立地块。地块将归属五格内与其连通的最近城市。消耗一次边境指令。')+landPrice,button:t('Claim district'),
      empty:L('No neutral parcel is visible along your border.','你的边界上没有可见的中立地块。'),options:claims},
    ...(state.warSupportRules===1 && !soloOnly?[{id:'war',title:L('War support','战争支持度'),description:warSupportRulesText(lang),
      button:L('Review war support','查看战争支持度'),empty:L('Meet a rival to review war mobilization.','接触一个对手后可查看战争动员。'),options:fronts}]:[]),
    {id:'mission',title:L('Send a delegation','派遣使团'),description:L('See a rival’s era and total city count for three rounds.','在三轮内查看对方所处的时代和城市总数。'),button:L('Send delegation','派遣使团'),
      empty:soloOnly?L('This practice campaign has no rival.','本场单人练习没有对手。'):L('Explore until you meet a rival civilization.','先探索地图，接触另一个文明。'),options:missions},
    {id:'policy',title:L('Change policy','调整政策'),description:L('Your first vote is free. Later changes cost influence and are limited to one per round.','第一次颁布政策免费，此后更换需花影响力，每轮限一次。'),button:L('Enact policy','颁布政策'),options:policies}
  ];
}

const sources = {
  cityCapacity:['City capacity penalty','城市超额减产'],raze:['Razing penalty','夷城惩罚'],
  trait:['Civilization trait','文明特性'],
  settlement:['Settled civilization','文明定居'],territory:['Territory size','领土规模'],development:['Settled land','已定居土地'],
  monuments:['Monuments','纪念碑'],civics:['Civics research','市政学研究'],festivals:['Festivals','节庆'],charters:['City charters','城市特许状'],
  participatoryBudgeting:['Participatory Budgeting','参与式预算'],atlases:['Published atlases','已出版的地图集'],exposition:['Exposition campuses','博览会大学园区'],portDues:['Port concessions','港口特许经营']
};

export function influencePanelModel(view,lang,selections={}) {
  const {state,seat} = view, p = state.players[seat], L = local(lang);
  const income = getInfluenceIncomeSources(state,seat);
  const wait = state.phase !== 'playing' ? L('The campaign has ended.','战役已结束。') :
    view.busy ? L('Updating orders…','正在同步指令…') :
    view.room?.phase === 'lobby' || roomSeatTurn(state,seat) !== 'active' ? L('Wait for your turn.','请等待你的回合。') : '';
  const cards = influenceOrders(view,lang);
  for (const card of cards) {
    card.options.sort(availableFirst);
    card.selected = card.options.find(o => o.key === selections[card.id]) || card.options[0];
    if(card.selected?.button)card.button=card.selected.button;
    card.reason = wait || card.selected?.reason || (!card.selected && card.empty) || '';
  }
  return {era:translate(getEra(state,seat).name,lang),balance:p.influence,gold:p.capital,rate:roundHarvest(Object.values(income).reduce((sum,n)=>sum+n,0)),income,cards};
}

function cardHtml(card,lang,model) {
  const L = local(lang), selected = card.selected;
  const cost=selected?.cost,gold=selected?.gold;
  const prices=[];
  if(cost)prices.push(L(cost+' influence',cost+' 影响力'));
  if(gold)prices.push(L(gold+' gold',gold+' 金币'));
  const amount=prices.length?prices.join(' + '):L('Free','免费');
  const target = !selected ? '' : card.options.length > 1 ?
    '<select data-pick="'+card.id+'" aria-label="'+escape(card.title)+'">'+card.options.map(o=>'<option value="'+escape(o.key)+'"'+(o.key===selected.key?' selected':'')+'>'+escape(o.target)+'</option>').join('')+'</select>' :
    '<strong class="influence-target">'+escape(selected.target)+'</strong>';
  const balances=[];
  if(cost)balances.push(L((model.balance-cost)+' influence left after spending','使用后剩余 '+(model.balance-cost)+' 点影响力'));
  if(gold)balances.push(L((model.gold-gold)+' gold left','剩余 '+(model.gold-gold)+' 金币'));
  const remaining = !card.reason && balances.length ? '<small class="influence-remaining">'+balances.join(' · ')+'</small>' : '';
  const preview = selected?.tile ? '<button type="button" class="influence-map" data-map="'+card.id+'">'+L('Show on map','地图定位')+'</button>' : '';
  return '<section class="influence-card"><div class="influence-row"><h3>'+card.title+'</h3>'+(selected?'<span class="influence-price">'+amount+'</span>':'')+'</div><p>'+card.description+'</p>'+
    (target?'<div class="influence-row influence-selection">'+target+preview+'</div>':'')+
    (selected?.detail?'<p class="influence-detail">'+escape(selected.detail)+'</p>':'')+
    (card.reason?'<p class="influence-reason">'+escape(card.reason)+'</p>':'')+
    (selected?'<button type="button" class="influence-issue" data-issue="'+card.id+'"'+(card.reason?' disabled':'')+'>'+card.button+' · '+amount+'</button>':'')+remaining+'</section>';
}

export function influencePanelHtml(model,lang,receipt='',incomeOpen=false) {
  const L = local(lang);
  const rows = Object.entries(model.income).filter(([,n])=>n!==0).map(([id,n])=>'<div><dt>'+L(...sources[id])+'</dt><dd>'+signed(n)+'</dd></div>').join('');
  const income = rows ? '<dl>'+rows+'</dl>' : '<p>'+L('Found a city to begin earning influence.','建立首都后开始获得影响力。')+'</p>';
  return '<header class="influence-head"><div><h2 id="influence-heading">'+L('Spend influence','使用影响力')+'</h2><div class="influence-balance"><span>'+L('Available','可用')+' <b>'+model.balance+'</b></span><span>'+L('Per turn','每回合')+' <b>'+signed(model.rate)+'</b></span><span>'+L('Era','时代')+' <b>'+escape(model.era)+'</b></span></div></div>'+
    '<button type="button" data-influence-close aria-label="'+L('Close','关闭')+'">×</button></header>'+
    '<div class="influence-scroll"><details class="influence-income"'+(incomeOpen?' open':'')+'><summary>'+L('Where your influence comes from','查看影响力收入来源')+'</summary>'+income+'</details>'+
    '<p class="influence-receipt" role="status"'+(receipt?'':' hidden')+'>'+escape(receipt)+'</p>'+
    '<div class="influence-cards">'+model.cards.map(card=>cardHtml(card,lang,model)).join('')+'</div></div>';
}

function applied(state,seat,action) {
  if (action.type === 'delegation') return state.intel?.diplomacy?.some(row=>row.seat===action.target && row.delegation);
  if (action.type==='rallySupport' || action.type==='mobilizeWar') {
    const offer=state.intel?.diplomacy?.find(row=>row.seat===action.target)?.warSupport;
    return offer?.active && offer.nextRound===state.round+2;
  }
  if (action.type === 'policy') return state.players[seat].policy === action.item;
  return state.board[action.tile]?.owner === seat;
}

export function mountInfluencePanel({getView,issue,showTile,closeLedger}) {
  const dialog=document.createElement('dialog');
  dialog.id='influence-panel';
  dialog.setAttribute('aria-labelledby','influence-heading');
  dialog.setAttribute('translate','no');
  document.body.append(dialog);
  const opener=document.getElementById('influence-open');
  let picks={}, model, markup='', receipt='', pending=null, session='', triggerButton=null, focusedMap=false;
  function paint() {
    const view=getView(), lang=getLanguage(), L=local(lang);
    const title=L('Spend influence','使用影响力');
    opener.title=title;
    opener.setAttribute('aria-label',title);
    if (!dialog.open || !view) return;
    if (session!==JSON.stringify([view.mode,view.session,view.seat])) {dialog.close();return;}
    if (pending && applied(view.state,view.seat,pending.option.action)) {
      const {card,option,before,goldBefore}=pending;
      const target=option.result || option.target;
      const player=view.state.players[view.seat],paid=[];
      if(option.cost)paid.push(L('Influence ','影响力 ')+before+' → '+player.influence);
      if(option.gold)paid.push(L('Gold ','金币 ')+goldBefore+' → '+player.capital);
      receipt=[card.button,target,...paid].join(' · ');
      pending=null;
    } else if(pending?.settled && !view.busy){
      pending=null;
      receipt=L('Order not confirmed. Review the current choices.','指令未确认，请查看当前可用选项。');
    }
    model=influencePanelModel(view,lang,picks);
    const body=dialog.querySelector('.influence-scroll');
    const incomeOpen=Boolean(dialog.querySelector('details')?.open);
    const next=influencePanelHtml(model,lang,receipt,incomeOpen);
    if (next===markup) return;
    const scroll=body?.scrollTop || 0;
    const focus=document.activeElement;
    const attrs=['data-issue','data-map','data-pick','data-influence-close'];
    const attr=attrs.find(key=>dialog.contains(focus) && focus.hasAttribute(key));
    const selector=attr?'['+attr+'="'+focus.getAttribute(attr)+'"]':null;
    const onSummary=dialog.contains(focus) && focus.tagName==='SUMMARY';
    markup=next;
    dialog.innerHTML=markup;
    dialog.querySelector('.influence-scroll').scrollTop=scroll;
    const nextFocus=onSummary?dialog.querySelector('summary'):selector?dialog.querySelector(selector):null;
    if(nextFocus && !nextFocus.disabled) nextFocus.focus({preventScroll:true});
    else if(attr) dialog.querySelector('[data-influence-close]').focus({preventScroll:true});
  }
  document.addEventListener('click',event=>{
    const trigger=event.target.closest('[data-influence-open]');
    if(!trigger) return;
    const view=getView();
    if(!view || document.body.classList.contains('on-title')) return;
    closeLedger();
    triggerButton=trigger;
    focusedMap=false;
    session=JSON.stringify([view.mode,view.session,view.seat]);
    picks=trigger.dataset.influenceCity ? {border:trigger.dataset.influenceCity} : {};
    pending=null;receipt='';markup='';
    dialog.innerHTML='';
    dialog.showModal();
    paint();
    dialog.querySelector('[data-influence-close]').focus({preventScroll:true});
  });
  dialog.addEventListener('change',event=>{
    const select=event.target.closest('[data-pick]');
    if(select){picks[select.dataset.pick]=select.value;paint();}
  });
  dialog.addEventListener('click',async event=>{
    const button=event.target.closest('button');
    if(button?.hasAttribute('data-influence-close')) {dialog.close();return;}
    if(!button || button.disabled || pending) return;
    const group=button.dataset.issue || button.dataset.map;
    const shown=model?.cards.find(row=>row.id===group)?.selected;
    if(!shown) return;
    const view=getView(), lang=getLanguage();
    const card=influencePanelModel(view,lang,picks).cards.find(row=>row.id===group);
    const option=card?.selected;
    if(!option || JSON.stringify(option.action)!==JSON.stringify(shown.action) || option.cost!==shown.cost || option.gold!==shown.gold) {paint();return;}
    if(button.dataset.map && option.tile) {focusedMap=true;dialog.close();showTile(option.tile);return;}
    if(!button.dataset.issue || card.reason) return;
    const request={card,option,before:view.state.players[view.seat].influence,goldBefore:view.state.players[view.seat].capital};
    pending=request;
    receipt='';
    try {await issue(option.action);}
    finally {
      request.settled=true;
      paint();
    }
  });
  dialog.addEventListener('close',()=>{
    pending=null;
    receipt='';
    if(!focusedMap && !document.body.classList.contains('on-title')){
      const origin=triggerButton?.isConnected && triggerButton.getClientRects().length ? triggerButton : opener;
      origin.focus({preventScroll:true});
    }
  });
  document.addEventListener('civitas-language',paint);
  document.addEventListener('civitas-screen',()=>{if(dialog.open && document.body.classList.contains('on-title')) dialog.close();});
  return {paint};
}
