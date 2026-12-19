import {translate} from './i18n.js';
import {capacityWarning} from './capture-decision-ui.js';

const escape=s=>String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));

// Route.turns counts turn boundaries, including a wait to recover the
// movement needed for founding. The production quote starts at deployment.
export function destinationLabel(route,map,round,production,lang) {
  const zh=lang==='zh-CN',tile=map.byId[route.tile];
  const name=translate(tile.name,lang);
  const when=production?
    (zh?'部署后第 '+(route.turns+1)+' 回合可建城':'Found on active turn '+(route.turns+1)+' after deployment'):
    (zh?'预计第 '+(round+route.turns)+' 回合建城':'Est. founding on turn '+(round+route.turns));
  return {name,coord:tile.q+' / '+tile.r,when};
}

export function settlementPreview(route,map,round,production,lang) {
  const zh=lang==='zh-CN';
  const header=production?(zh?'训练前选址':'Before training'):(zh?'更远的城址':'Farther afield');
  const open='<span class="site-preview" '+(production?'data-settler-preview':'data-survey-preview')+' translate="no"><b>'+header+'</b>';
  if(!route)return open+'<small>'+(zh?'已探索区域内暂无可达城址。可先侦察或清理路线。':
    'No reachable site on the explored map. Scout farther or clear a route.')+'</small></span>';
  const {name,coord,when}=destinationLabel(route,map,round,production,lang);
  const warning=capacityWarning(route.penaltyPercentAfterFound,lang);
  return open+'<strong>'+escape(name)+' · '+coord+'</strong><small>'+when+'</small>'+
    '<small>'+(zh?'仅按已探索地形估算，沿途情况可能变化。':'Estimate from explored terrain. Conditions may change.')+'</small>'+
    (warning?'<small class="route-penalty">'+escape(warning)+'</small>':'')+
    '<button type="button" data-settlement-route="'+escape(route.tile)+'">'+(zh?'预览路线':'Preview route')+'</button></span>';
}

export function routeControls(route,map,round,production,lang) {
  const zh=lang==='zh-CN';
  const {name,coord,when}=destinationLabel(route,map,round,production,lang);
  const back=production?(zh?'返回生产':'Back to production'):(zh?'关闭路线':'Close route');
  const step=!production && route.firstStop!=null;
  return '<div class="move-place"><strong>'+escape(name)+'</strong> <small>'+coord+'</small></div>'+
    '<div class="move-budget">'+when+'</div><div class="move-controls">'+
    '<button type="button" data-route-close>'+back+'</button>'+
    (step?'<button type="button" data-route-step>'+(zh?'查看第一段':'Review first leg')+'</button>':'')+'</div>';
}
