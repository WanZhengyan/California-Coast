import {BUILDINGS,UNIT_TYPES} from './rules.js';
import {translate} from './i18n.js';
import {ECONOMIC_VALUES} from './economic-account.js';
import {settlePayroll} from './unit-upkeep.js';

const format=new Intl.NumberFormat('en-US',{maximumFractionDigits:1});
const compact=new Intl.NumberFormat('en-US',{notation:'compact',maximumFractionDigits:1});
const amount=n=>format.format(n);
const short=n=>Math.abs(n)>=1000 ? compact.format(n) : amount(n);
const gold=new Intl.NumberFormat('en-US',{maximumFractionDigits:3});
const copy=(lang,en,zh)=>lang==='zh-CN'?zh:en;

export function economicHud(chip,account,lang){
  if(!chip)return;
  chip.hidden=!account;
  if(!account){
    chip.removeAttribute('aria-label');chip.removeAttribute('title');
    chip.querySelector('#economy-value').textContent='—';chip.querySelector('#economy-output').textContent='';
    return;
  }
  const {value,output}=account;
  const set=(selector,label)=>{const node=chip.querySelector(selector);if(node.textContent!==label)node.textContent=label;};
  set('.resource-label',copy(lang,'Assets','资产'));
  set('.economy-flow-label',copy(lang,'GDP','产出'));
  set('#economy-value',short(value));
  set('#economy-output',short(output));
  const summary=copy(lang,'Civilization assets '+amount(value)+' points. Gross output '+amount(output)+' points per turn. Open economic account.',
    '文明资产 '+amount(value)+' 点，每回合经济总产出 '+amount(output)+' 点。打开经济账目。');
  chip.title=summary;chip.setAttribute('aria-label',summary);
}

export function economicSummary(account,lang){
  if(!account)return '';
  return '<section class="economy-summary" translate="no"><h3>'+copy(lang,'Civilization assets','文明资产')+' · '+amount(account.value)+'</h3><p>'+
    copy(lang,'Gross output per turn','每回合经济总产出')+' '+amount(account.output)+'</p><button type="button" class="modal-secondary" data-act="economy">'+copy(lang,'View economic account','查看经济账目')+'</button></section>';
}

// Project recurring income on a detached balance. Orders and one-off
// transfers between now and harvest can change the actual settlement.
function projection({capital,maintenanceArrears=0},income){
  const after={capital,maintenanceArrears};
  settlePayroll(after,income);
  return after;
}

export function retirementForecast(player,income,saving,lang){
  const L=(en,zh)=>copy(lang,en,zh);
  const keep=projection(player,income);
  const retire=projection(player,income+saving);
  const outstanding=player.maintenanceArrears>0;
  const outcome=(label,after)=>{
    const debt=after.maintenanceArrears;
    const cash=gold.format(after.capital)+L(' gold',' 金币');
    const value=debt ? gold.format(debt)+L(' gold owed',' 金币未还') :
      outstanding ? L('Paid up · ','已还清 · ')+cash : cash;
    return '<div><dt>'+label+'</dt><dd'+(debt?' class="unpaid"':'')+'>'+value+'</dd></div>';
  };
  return '<section class="retirement-forecast" translate="no"><p>'+
    L('Next harvest estimate','下次收获预估')+' · '+L('Save '+saving+' gold/turn','退役每回合省 '+saving+' 金币')+
    '</p><dl>'+outcome(L('Keep','保留'),keep)+outcome(L('Retire','退役'),retire)+'</dl>'+
    '<p>'+(keep.maintenanceArrears?L('Arrears block recruitment of units with upkeep.','仍有欠费时，无法招募需要维护费的单位。')+'<br>':'')+
    L('Unit and cargo permanently lost. No refund.','退役会永久移除单位和所携物资，不退还金币。')+'</p></section>';
}

function overview(account,treasury,L){
  if(!treasury)return '';
  const {capital,maintenanceArrears=0,income,upkeep}=treasury;
  const after=projection(treasury,income);
  const metric=(label,value)=>'<div><dt>'+label+'</dt><dd>'+value+'</dd></div>';
  const net=(income>=0?'+':'')+gold.format(income);
  const review=maintenanceArrears>0 || after.maintenanceArrears>0;
  return '<section class="economy-overview"><dl>'+
    metric(L('Assets now','当前资产'),amount(account.value)+L(' pts',' 点'))+
    metric(L('Gross output / turn','每回合总产出'),amount(account.output)+L(' pts',' 点'))+
    metric(L('Gold now','当前金币'),gold.format(capital))+
    metric(L('Net gold / turn','每回合金币净收入'),net)+
    '</dl><div class="payroll-forecast"><p>'+L('Est. gold after payroll','预计结算后金币')+' <strong>'+gold.format(after.capital)+'</strong> · '+
    '<span>'+gold.format(account.flow.gold)+L(' income',' 收入')+'</span> <span>− '+gold.format(upkeep)+L(' upkeep',' 维护费')+'</span>'+
    (maintenanceArrears?' <span>− '+gold.format(maintenanceArrears)+L(' owed',' 欠费')+'</span>':'')+
    (after.maintenanceArrears?' <span>· '+L('Still owed ','仍欠 ')+gold.format(after.maintenanceArrears)+'</span>':'')+'</p>'+
    (review?'<button type="button" data-act="view-upkeep">'+L('Upkeep','维护费')+' <span aria-hidden="true">›</span></button>':'')+
    '</div></section>';
}

export function economicBreakdown(account,lang,esc,treasury){
  const L=(en,zh)=>copy(lang,en,zh);
  if(!account)return '<p>'+L('Take a player seat to see its economic account.','入座玩家席后可查看自己的经济账目。')+'</p>';
  const {assets,counts,flow,cities,structures,formations}=account;
  const row=(label,value,note='')=>'<div><dt>'+esc(label)+(note?' <small>'+esc(note)+'</small>':'')+'</dt><dd>'+amount(value)+'</dd></div>';
  const asset=(key,en,zh,note='')=>row(L(en,zh)+' × '+counts[key],assets[key],note);
  const assetList=asset('centers','City centers','城市中心')+asset('residents','Residents','居民')+
    asset('buildings','Completed buildings and wonders','已建建筑与奇观')+asset('units','Living units','现役单位')+
    asset('improvements','Working improvements','完好改良设施')+asset('development','District development levels','地块开发等级')+
    asset('depots','Wagon depots','商队货栈')+asset('roads','Domestic graded roads','国内整修道路')+
    asset('records','City charters, collections and atlases','城市特许、馆藏与地图集')+asset('goods','Goods in stock','库存货物');
  const f=ECONOMIC_VALUES.goldPerPoint;
  const flowList=row(L('Food harvest','粮食收成'),flow.food)+row(L('City production','城市生产力'),flow.production)+
    row(L('Science','科研'),flow.science)+row(L('Culture','文化'),flow.culture)+row(L('Gold before unit upkeep','扣除部队维护费前的金币'),flow.gold/f,flow.gold+L(' gold ÷ ',' 金币 ÷ ')+f);
  const detail=(id,title,body)=>body?'<details data-economy-section="'+id+'"><summary>'+title+'</summary><dl>'+body+'</dl></details>':'';
  const projects=structures.map(([item,count])=>row(translate(BUILDINGS[item].name,lang)+' × '+count,BUILDINGS[item].required*count)).join('');
  const units=formations.map(([item,{count,value}])=>row(translate(UNIT_TYPES[item].name,lang)+' × '+count,value)).join('');
  const harvest=cities.map(city=>'<li><strong>'+esc(translate(city.name,lang))+'</strong><span>'+L('Food ','粮食 ')+amount(city.food)+' · '+L('Production ','生产力 ')+amount(city.production)+'</span></li>').join('');
  return '<div class="economic-account" translate="no">'+overview(account,treasury,L)+'<section><h3>'+L('Civilization assets','文明资产')+' <strong>'+amount(account.value)+'</strong></h3><p>'+L('Current holdings, at fixed production values.','按固定生产价值计算当前持有的资产。')+'</p><dl>'+assetList+'</dl>'+
    detail('buildings',L('Buildings and wonders by type','按类型查看建筑与奇观'),projects)+detail('units',L('Units by type','按类型查看单位'),units)+'</section>'+
    '<section><h3>'+L('Gross output per turn (GDP index)','每回合经济总产出（GDP 指标）')+' <strong>'+amount(account.output)+'</strong></h3><p>'+L('Expected output this harvest, including idle cities. Food feeds residents and production funds projects. Only completed assets enter the stock above.',
    '本回合预计产出，包括空闲城市。粮食供养居民，生产力用于项目，建成的资产才计入上方总值。')+'</p><dl>'+flowList+'</dl>'+
    (harvest?'<details data-economy-section="harvest"><summary>'+L('Harvest by city','各城收成')+'</summary><ul>'+harvest+'</ul></details>':'')+'</section>'+
    '<details data-economy-section="method"><summary>'+L('How values are calculated','计价口径')+'</summary><p>'+L('Each city center is worth 12 points and each resident 2. Buildings, wonders and units use their base production cost. Builders and fishing crews retain the value of their unused charges. A finished land improvement is worth 3 and a fishery 3.5.',
    '每座城市中心计 12 点，每名居民计 2 点。建筑、奇观和单位按基础生产造价计价。建造者和渔业船队按剩余建造次数估值。每处陆地改良设施计 3 点，渔场计 3.5 点。')+'</p><p>'+L('Each developed district level is worth 2, with the first city-center level already included. A depot is worth 6, a domestic graded road 4, and a charter, collection or atlas 3. Two stored goods sell for 5 gold, so each is worth 5⁄6 of a point.',
    '每级地块开发计 2 点，城市中心已有的第一级含在中心价值内。每座货栈计 6 点，每条国内整修道路计 4 点，每份特许、馆藏或地图集计 3 点。两件库存货物可售 5 金币，每件价值为 5⁄6 点。')+'</p><p>'+L('Each food, production, science or culture unit adds 1 output point. Three recurring gold before upkeep add 1 point in every era. The account excludes treasury balances, political influence, one-off transfers and unfinished work. Point totals are rounded to one decimal place.',
    '每单位粮食、生产力、科研或文化贡献 1 点产出。各时代每回合维护费扣除前的 3 金币计 1 点。账目不计国库存款、政治影响力、一次性转移和未完工程。点数四舍五入至一位小数。')+'</p></details></div>';
}
