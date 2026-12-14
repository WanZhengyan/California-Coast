import {FORTIFICATIONS,cityCenterProject} from './fortifications.js';
import {SETTLER_MIN_POPULATION, SETTLER_RESIDENT_COST} from './population.js';
import {illustration} from './illustrations.js';
import {SCENIC_WORKS} from './scenic-works.js';
import {scenicLandmark,scenicSiteHint} from './scenic-project-ui.js';
import {CIVIL_WONDERS,WORLD_WONDERS} from './wonders.js';
import {goldPerProduction,revisionOf} from './works.js';
import {ERAS} from './progression.js';
import {roundHarvest} from './harvest-math.js';

function escape(value) { return String(value??'').replace(/[&<>"']/g,ch=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[ch])); }
export function purchaseRateMarkup(eraId,rate=goldPerProduction[eraId]) {
  return '<span>'+escape(ERAS[eraId].name)+'</span> · '+rate+' <span>gold per production point</span>';
}
export function draftOrder(city,option,buy) {
  return {type:buy?'buyProduction':city.queue?'switchProduction':'produce',city:city.id,item:option.item,
    expected:revisionOf(city),...(option.kind==='building' && option.empireSurcharge!==undefined ? {required:option.required,grant:option.grant} : {}),...(buy ? {gold:option.gold} : {}),
    ...(buy && option.deployment?.buyTile ? {deploymentTile:option.deployment.buyTile} : {})};
}
function settlerGrowth(report) {
  if (!report || report.population>=SETTLER_MIN_POPULATION) return '';
  const timed=report.starvationTurns || report.growthTurns;
  const outlook=report.starvationTurns ? 'Population loss' : report.growthTurns ? 'Next citizen' : 'Food balance';
  const amount=timed ? timed+(timed===1?' turn':' turns') : String(report.surplus);
  return '<dl class="work-growth"><div><dt>Current residents</dt><dd>'+report.population+' / '+SETTLER_MIN_POPULATION+
    '</dd></div><div><dt>'+outlook+'</dt><dd>'+escape(amount)+'</dd></div></dl>'+
    (report.housing<SETTLER_MIN_POPULATION ? '<p class="works-reason">Increase housing so the city can grow to five residents. A Granary adds two spaces.</p>' : '');
}
export function orderButtons(option,allowed,growth) {
  const canBuy=option.kind!=='project' && !Object.hasOwn(WORLD_WONDERS,option.item) && !Object.hasOwn(SCENIC_WORKS,option.item);
  const wait=allowed ? '' : 'Wait for your turn.';
  const production=option.reason || wait, purchase=option.buyReason || wait;
  const shared=canBuy && production && production===purchase;
  const reasonId='work-reason-'+escape(option.item);
  const make=(key,label,price,reason)=>{
    const id=shared ? reasonId : reasonId+'-'+key;
    return '<div><button type="button" data-'+key+'="'+escape(option.item)+'" '+
      (reason?'disabled aria-describedby="'+id+'"':'')+'><span>'+label+'</span>'+price+'</button>'+
      (reason && !shared?'<small class="works-reason" id="'+id+'">'+escape(reason)+'</small>':'')+'</div>';
  };
  const controls=make('produce',option.kind==='unit'?'Train in city':'City production','',production)+
    (canBuy?make('buy','Buy with gold',' <b>'+option.gold+'</b>',purchase):'');
  const forecast=option.item==='settler' ? settlerGrowth(growth) : '';
  return '<div class="work-choices">'+controls+
    (shared?'<div class="work-shared-reason" id="'+reasonId+'"><small class="works-reason">'+escape(production)+'</small>'+forecast+'</div>':forecast)+'</div>';
}
const deploymentSources={barracks:'Barracks',city:'City center',harbor:'Harbor'};

export function trainingSummary(option) {
  if (!option.deployment) return '';
  const {source,tile,origin}=option.deployment;
  return '<small><span>'+deploymentSources[source]+'</span> · '+escape(origin || '—')+
    (tile && tile!==origin ? ' → '+escape(tile) : '')+
    (!tile?' · <span>Awaiting deployment</span>':'')+'</small>'+
    (option.trainingBonus ? '<small><span>Barracks training +25%</span> · '+option.productionRate+' <span>production / turn</span></small>' : '');
}

function workQuote(draft,city,option) {
  const purchase=draft.type==='buyProduction';
  const invested=city.queue?.item===option.item ? city.queue.progress : option.saved || 0;
  const remaining=roundHarvest(Math.max(0,option.required-invested));
  const row=(name,value,unit='',className='')=>'<div'+(className?' class="'+className+'"':'')+'><dt>'+name+'</dt><dd>'+escape(value)+
    (unit?' <span>'+unit+'</span>':'')+'</dd></div>';
  const timing=purchase ? 'Immediately' : option.turns===null ? (option.productionRate===0?'Awaiting production income':option.reason) : option.turns===0 && option.kind==='unit' ? 'Awaiting deployment' :
    option.turns+' '+(option.turns===1?'turn':'turns');
  let rows=row('Estimated completion',timing);
  if(option.empireSurcharge)rows+=row('Additional city costs',option.baseRequired+' × '+(100+option.empireSurcharge)+'% → '+option.required,'production');
  if (option.deployment) {
    const {source,origin,tile,buyTile}=option.deployment;
    rows+=row(deploymentSources[source],origin || '—')+row('Deployment tile',(purchase ? buyTile : tile) || 'Awaiting deployment');
    if (!purchase && option.trainingBonus) rows+=row('Barracks training +25%',
      (option.productionRate/1.25)+' × 1.25 = '+option.productionRate,'production / turn');
  }
  if (cityCenterProject(option.item)) rows+=row('City center',city.name+' · '+city.tile);
  if (option.upgradeFrom) rows+=row('Upgrade from',FORTIFICATIONS[option.upgradeFrom].name);
  if (option.item==='settler') rows+=row('Current residents',city.population)+row('Residents leaving on deployment',SETTLER_RESIDENT_COST);
  if (purchase) {
    const rate=option.purchaseRate ?? goldPerProduction[option.purchaseEra];
    const prorated=option.purchaseBasis!=null && option.purchaseBasis!==option.required;
    const subtotal=prorated ? option.fullGold+' × '+remaining+' / '+option.required : remaining+' × '+rate;
    const exact=prorated ? (option.fullGold*Math.round(remaining*1000))%(option.required*1000)===0 : Number.isInteger(roundHarvest(remaining*rate));
    const calculation=exact ? subtotal : '⌈'+subtotal+'⌉';
    rows+=row('Gold cost',calculation+' = '+draft.gold,'gold')+
      (prorated ? row('Full purchase price',option.fullGold,'gold') :
        '<div><dt>Current purchase rate</dt><dd>'+purchaseRateMarkup(option.purchaseEra,rate)+'</dd></div>');
  } else {
    rows+=row('Production remaining',remaining);
    if (WORLD_WONDERS[option.item]) rows+=row(CIVIL_WONDERS[option.item]?'Construction deposit':'Charter fee',option.grant ?? WORLD_WONDERS[option.item].grant,'gold','site-fee');
  }
  if(invested)rows+=row('Stored production',invested+' / '+option.required);
  return '<dl class="work-quote">'+rows+'</dl>';
}

export function orderReview(draft,city,option,sites,label,description='') {
  const q=city.queue, purchase=draft.type==='buyProduction';
  const other=q && q.item!==draft.item;
  const bank=other?'<p><span>Work saved if you switch</span> · <b>'+escape(label(q.item))+'</b> · '+q.progress+' / '+q.required+'</p>'+
    (q.grant ? '<p><span>Deposit refund</span> · '+q.grant+' <span>gold</span></p>' : ''):'';
  const options=sites.length?'<label><span>Construction tile</span><select data-work-site>'+sites.map(s=>
      '<option value="'+escape(s.id)+'" '+(draft.site===s.id?'selected':'')+'>'+escape(s.name)+' · '+escape(s.id)+'</option>').join('')+'</select></label>':'';
  const title=purchase?'Confirm purchase':other?'Confirm project change':'Confirm production';
  return '<div class="work-review"><button type="button" data-work-back>Back to production</button>'+
    '<div class="work-subject">'+illustration(option.item)+'<div><h3>'+escape(option.label)+'</h3>'+
    (description?'<p>'+escape(description)+'</p>':'')+'</div></div>'+workQuote(draft,city,option)+bank+options+
    '<button class="modal-primary" type="button" data-work-confirm>'+title+'</button></div>';
}

export function siteOrderAllowed(draft,city,option,sites,canOrder) {
  if (!draft || !city || !option || !canOrder || city.id!==draft.city || revisionOf(city)!==draft.expected) return false;
  if ((draft.required!=null && draft.required!==option.required) || (draft.grant!=null && draft.grant!==option.grant)) return false;
  if (draft.type==='buyProduction' ? !option.buyEnabled || option.gold!==draft.gold : !option.enabled) return false;
  return sites.some(s=>s.id===draft.site);
}

export function paintSiteBar(bar,draft,city,option,sites,canOrder) {
  bar.hidden=!draft;
  if (!draft) {bar.replaceChildren();return;}
  const selected=sites.find(s=>s.id===draft.site);
  const campus=selected && draft.university;
  const html='<button class="site-back" data-site-back type="button">Back to production</button><div class="work-bar-title">'+illustration(option.item)+'<div><strong>'+escape(option.label)+'</strong><small>'+escape(city.name)+'</small></div></div>'+
    (campus ? '<button type="button" data-site-details aria-expanded="false">Details</button>' : '')+
    workQuote(draft,city,option)+
    (SCENIC_WORKS[option.item] ? '<p class="scenic-site">'+scenicLandmark(option.item)+'</p><p>'+scenicSiteHint+'</p>' : '<p><span>'+escape(CIVIL_WONDERS[option.item]?.siteHint || 'Choose a highlighted tile on the map.')+'</span></p>')+
    '<label class="site-choice"><span>Construction tile</span><select data-site-list><option value="">Select a tile</option>'+
    sites.map(t=>'<option value="'+escape(t.id)+'" '+(selected?.id===t.id?'selected':'')+'>'+escape(t.name)+' · '+escape(t.id)+'</option>').join('')+'</select></label>'+
    (selected?.terrain ? '<p class="site-terrain"><span>Terrain</span><span class="site-divider"> · </span><span>'+escape(selected.terrain[0].toUpperCase()+selected.terrain.slice(1))+'</span></p>' : '')+
    (campus && Object.hasOwn(selected,'favored') ? '<small class="site-yield"><span>'+(selected.favored?'Specialty terrain':'Standard campus yield')+'</span></small>' : '')+
    (draft.type==='switchProduction' || (draft.type==='buyProduction' && city.queue && city.queue.item!==draft.item) ?
      '<small class="site-saved"><span>Work saved if you switch</span><span class="site-divider"> · </span><span>'+Number(city.queue?.progress||0)+' / '+Number(city.queue?.required||0)+'</span></small>' : '')+
    '<div class="work-bar-actions"><button data-site-cancel type="button">Cancel placement</button><button data-site-confirm type="button" '+
    (siteOrderAllowed(draft,city,option,sites,canOrder)?'':'disabled')+'><span>'+(draft.type==='buyProduction'?'Confirm purchase':'Confirm site')+'</span>'+
    '</button></div>';
  if(bar.dataset.rendered!==html){
    bar.innerHTML=html;
    bar.dataset.rendered=html;
    // A new phone selection must start at the top, even after reading a long quote.
    if(campus && bar.scrollTop && bar.querySelector('[data-site-details]').offsetHeight)bar.scrollTop=0;
  }
}
