import {getCityCapacity} from './city-capacity.js';
import {capacityLabel} from './capture-decision-ui.js';
import {playerEconomicAccount} from './economic-account.js';
import {economicSummary} from './economic-account-ui.js';
import {borderFee} from './city-expansion.js';
import {unitUpkeep} from './unit-upkeep.js';
import {commerceLedger} from './commerce-ledger.js';
import {settlerPopulationReason} from './population.js';
import {illustration} from './illustrations.js';
import {RESOURCES,isProduce,materialShipmentGain,SHIPMENT} from './resources.js';
import {BUILDINGS,UNIT_TYPES,cityProjectTurns,getCityYield,getBorderCharter,getRazePenalty,productionNeedsRepair} from './rules.js';
import {SCIENCE_PROJECT} from './victory-rules.js';
import {seatMayOrder} from './team-turns.js';
import {getLanguage,translate} from './i18n.js';

function cityQuote(state,city,available,L,esc,repairNeeded) {
  if (!city) return '';
  const {queue}=city;
  const gain=repairNeeded?0:materialShipmentGain(city);
  const line=(label,value)=>'<div><span>'+esc(label)+'</span><strong>'+esc(value)+'</strong></div>';
  const food=city.food || 0;
  let rows=line(L('Stored food','城市储粮'),available ? food+' → '+(food+SHIPMENT.yield) : food);
  if (queue) {
    const product=UNIT_TYPES[queue.item] || BUILDINGS[queue.item] || (queue.item===SCIENCE_PROJECT.id ? SCIENCE_PROJECT : null);
    const name=translate(product?.name || (queue.item==='repair'?'Site repair':queue.item));
    rows+=line(name,queue.progress+(gain && available ? ' → '+(queue.progress+gain) : '')+' / '+queue.required);
    if (available && gain) {
      const left=queue.required-queue.progress,rate=getCityYield(state,city.id).production;
      const harvests=remaining=>{
        const turns=cityProjectTurns(state,city,remaining,rate);
        return turns==null?L('Awaiting production income','等待恢复生产力'):Math.max(1,turns);
      };
      rows+=line(L('Earliest finish (harvests)','最早完工（收获回合）'),harvests(left)+' → '+harvests(left-gain));
      if (gain<SHIPMENT.yield) rows+='<p>'+L('Only '+gain+' of the '+SHIPMENT.yield+' production fits this project.',
        '该项目只需 '+gain+' 点，本批货物的 '+SHIPMENT.yield+' 点生产力只能用上 '+gain+' 点。')+'</p>';
    } else if(repairNeeded){
      const name=translate(BUILDINGS[repairNeeded].name);
      rows+='<p>'+esc(L('Repair '+name+' before sending production to this project.','请先修复'+name+'，再向该项目运送生产力。'))+'</p>';
    } else if (settlerPopulationReason(city)) rows+='<p>'+esc(translate(settlerPopulationReason(city)))+'</p>';
    else if (!gain) rows+='<p>'+L('Production is full. The city checks completion at harvest.','生产进度已满，城市将在收获时结算项目。')+'</p>';
  } else rows+='<p>'+L('Choose a production project before sending materials.','为这座城市选择生产项目后即可运送材料。')+'</p>';
  return '<section class="shipment-quote" aria-live="polite">'+rows+'</section>';
}

export function ledgerBody(state, seat, accounts, selectedCity, busy, esc, stats) {
  const L=(en,zh)=>getLanguage()==='zh-CN'?zh:en;
  const budget=(label,amount,rate)=>'<h3><span>'+label+'</span>'+
    (Number.isFinite(amount) ? ' · '+amount : '')+'</h3>'+
    (Number.isFinite(rate) ? '<p class="modal-muted"><span>Income per turn</span> '+(rate>=0?'+':'')+rate+'</p>' : '');
  const player=state.players[seat];
  const cities=state.cities.filter(city=>city.seat===seat);
  const city=cities.find(c=>c.id===selectedCity) || cities[0];
  const border=city && getBorderCharter(state,seat,city.id);
  const spent=player.lastShipment===state.round;
  const waiting=busy || !seatMayOrder(state,seat) || spent;
  const destination=cities.length
    ? '<label class="cargo-destination"><span>Destination city</span><select name="supply-city">'+cities.map(c=>
      '<option value="'+esc(c.id)+'"'+(c===city?' selected':'')+'>'+esc(c.name)+'</option>').join('')+'</select></label>'
    : '';
  const repairNeeded=productionNeedsRepair(city);
  const rows=Object.entries(RESOURCES).map(([key,resource])=>{
    const {stock,income}=accounts[key],food=isProduce(key);
    const blocked=waiting || stock<SHIPMENT.goods;
    const gain=food ? SHIPMENT.yield : repairNeeded ? 0 : materialShipmentGain(city);
    const dispatch=(market,title,disabled)=>'<button type="button" class="cargo-order" data-act="cargo-'+key+'-'+market+'"'+(disabled?' disabled':'')+'>'+title+'</button>';
    const delivery=food ? L('Send food +4','运送粮食 +4') : repairNeeded ? L('Repair needed','需先修复') : gain ? L('Send production +'+gain,'运送生产力 +'+gain) : L('Send materials','运送材料');
    return '<div class="cargo-row">'+illustration(key)+'<div class="cargo-balance"><strong>'+resource.name+'</strong><small><span>Stored</span> '+stock+' · <span>Harvest</span> +'+income+'</small></div><div class="cargo-actions">'+
      dispatch('sell',L('Sell for 5 gold','出售得 5 金币'),blocked)+dispatch('city',delivery,blocked||!city||!gain)+'</div></div>';
  });
  const label=id=>translate(UNIT_TYPES[id]?.name || id);
  const roster=(state.units || []).filter(unit=>unit.seat===seat && unitUpkeep(unit.type)>0);
  const counts=new Map();
  for (const unit of roster) counts.set(unit.type,(counts.get(unit.type)||0)+1);
  const lines=[...counts].map(([type,count])=>'<li>'+esc(label(type))+' × '+count+' · '+(count*unitUpkeep(type))+'</li>').join('');
  const options=roster.map(u=>'<option value="'+esc(u.id)+'">'+esc(label(u.type))+' · '+esc(u.tile)+' · '+unitUpkeep(u.type)+'</option>').join('');
  const capacity=getCityCapacity(state,seat),penalty=getRazePenalty(state,seat);
  const ledger=Number.isFinite(stats?.unitMaintenance)?'<section class="payroll" translate="no"><h4 tabindex="-1">'+L('Unit maintenance','单位维护费')+'</h4>'+
    '<p>'+L('Income before upkeep','扣除维护费前收入')+' '+stats.grossCapitalIncome+' · '+L('Roster upkeep','部队维护费')+' '+stats.unitMaintenance+'</p>'+
    (player.maintenanceArrears?'<p><strong>'+L('Outstanding maintenance','拖欠维护费')+' '+player.maintenanceArrears+'</strong> · '+
      L('Income pays arrears at the next harvest. New paid recruits and higher-cost upgrades wait.','下次收获优先偿还欠费。偿清前暂停招募需付费的单位和提高维护费的升级。')+'</p>':'')+
    (capacity?.overBy?'<p>'+capacityLabel(capacity,getLanguage())+'</p>':'')+
    (penalty.turns?'<p>'+L('Razing penalty this turn','本回合夷城惩罚')+' · −'+penalty.gold+' '+L('gold','金币')+' · −'+penalty.influence+' '+L('influence','影响力')+'</p>':'')+
    (lines?'<details><summary>'+L('Costs by unit type','按兵种查看费用')+'</summary><ul>'+lines+'</ul></details>':'')+
    (roster.length?'<label class="cargo-destination">'+L('Review a unit for retirement','查看可退役的单位')+'<select name="payroll-unit">'+options+'</select></label> '+
      '<button type="button" class="modal-secondary" data-act="review-retirement"'+(busy || !seatMayOrder(state,seat)?' disabled':'')+'>'+L('Review retirement','查看退役详情')+'</button>':'')+
    '</section>':'';
  return '<section class="budget-guide">'+budget('Treasury',player.capital,stats?.capitalIncome)+economicSummary(playerEconomicAccount(state,seat,stats),getLanguage())+ledger+'<p>Use gold to buy eligible city projects, upgrade units or claim a neutral border tile.</p>'+budget('Influence',player.influence,stats?.influenceIncome)+
    (border?.tile?'<p>'+esc(city.name)+ ' · '+L('Next border charter: '+border.cost+' influence.','下一块扩张地：'+border.cost+' 点影响力。')+'</p>':
      '<p>'+L('Border charters start at '+borderFee(state,seat,null,null,'charter')+' influence in this era.','本时代城市扩张特许的起价为 '+borderFee(state,seat,null,null,'charter')+' 点影响力。')+'</p>')+
    '<button type="button" class="modal-secondary" data-influence-open>'+L('Spend influence','使用影响力')+'</button></section>'+
    '<p class="modal-desc">Each worked deposit adds one good at the end of your turn. Dispatch two of the same good once per turn.</p>'+destination+
    cityQuote(state,city,!spent,L,esc,repairNeeded)+(spent?'<p class="modal-muted">Shipment dispatched this turn.</p>':'')+
    '<div class="cargo-ledger">'+rows.join('')+'</div>'+commerceLedger(state,seat,city,busy,esc);
}
