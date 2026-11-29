import {getMap,getRepairOptions} from './rules.js';
import {translate} from './i18n.js';
import {siteItemNames} from './tile-economy-ui.js';
const escape=value=>String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
const caches=new WeakMap();
export function cityRepairs(state,city) {
  if(!city)return [];
  let entries=caches.get(state);if(!entries){entries=new Map();caches.set(state,entries);}
  if(!entries.has(city.id))entries.set(city.id,getRepairOptions(state,city.id));
  return entries.get(city.id);
}
export function repairChoices(city,rows,lang,enabled=true) {
  const zh=lang==='zh-CN',L=(en,cn)=>zh?cn:en;
  if(!rows.length)return '';
  return '<section class="site-repairs" translate="no"><h3>'+L('Site repairs','地块修复')+'</h3>'+rows.map(row=>{
    const revision=city.productionRevision || 0;
    const button=(type,label,price,ok)=>'<button type="button" data-repair-order="'+type+'" data-city="'+escape(city.id)+'" data-tile="'+escape(row.tile)+'" data-revision="'+revision+'" data-price="'+price+'"'+(enabled && ok?'':' disabled')+'>'+escape(label)+'</button>';
    const remaining=Math.max(0,row.required-row.progress);
    const duration=Number.isFinite(row.turns)?(zh?' · '+row.turns+' 回合':' · '+row.turns+(row.turns===1?' turn':' turns')):'';
    const queue= row.queued?L('Repair in progress','修复中'):row.progress?L('Saved work','已保留进度'):'';
    const reasons=[row.canProduce || row.queued?'':row.reason,row.canBuy?'':row.buyReason].filter(Boolean);
    return '<div class="site-repair"><strong>'+escape(siteItemNames(row.items,lang))+' · '+escape(row.tile)+'</strong>'+
      (row.replaces?'<small>'+L('Switching saves current work. A reserved site or deposit is released.','切换会保留当前项目进度，释放预留的地块或押金。')+'</small>':'')+
      (queue?'<p>'+queue+' · '+row.progress+' / '+row.required+'</p>':'')+
      '<div class="site-repair-buttons">'+button('repairSite',row.queued?L('In production','生产中'):(row.replaces?L('Switch to repair · '+remaining+' work','切换至修复 · '+remaining+' 生产力'):L('Produce · '+remaining+' work','生产修复 · '+remaining+' 生产力'))+duration,row.required,row.canProduce)+
      button('buyRepair',L('Repair now · '+row.gold+' gold','立即修复 · '+row.gold+' 金币'),row.gold,row.canBuy)+'</div>'+
      [...new Set(reasons)].map(reason=>'<small>'+escape(translate(reason,lang))+'</small>').join('')+'</div>';
  }).join('')+'</section>';
}
export function repairOrderFromControl(state,seat,data) {
  const city=state.cities.find(c=>c.id===data.city && c.seat===seat);
  if(!city || Number(data.revision)!==(city.productionRevision || 0))return null;
  const row=cityRepairs(state,city).find(o=>o.tile===data.tile);
  if(!row)return null;
  const type=data.repairOrder,expected=Number(data.revision),price=Number(data.price);
  if(type==='buyRepair' && row.canBuy && row.gold===price)return {type,city:city.id,tile:row.tile,expected,gold:price};
  if(type==='repairSite' && row.canProduce && row.required===price)return {type,city:city.id,tile:row.tile,expected,required:price,...(row.replaces?{replace:true}:{})};
  return null;
}
export function siteEventText(state,e,lang) {
  const verbs={pillage:['Site pillaged','地块遭到掠夺'],repairSite:['Repairs started','开始修复'],buyRepair:['Site repaired with gold','已用金币修复'],repairComplete:['Repairs complete','修复完成']};
  if(!Object.hasOwn(verbs,e.type))return '';
  const location=getMap(state).byId[e.tile]?.name;
  return [verbs[e.type][Number(lang==='zh-CN')],e.item && siteItemNames([e.item],lang),location && translate(location,lang)].filter(Boolean).join(' · ');
}
