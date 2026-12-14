import {advancementRoutes,serviceSpecialties} from './unit-service.js';
import {roundHarvest} from './harvest-math.js';
import {unitUpkeep} from './unit-upkeep.js';
import {attackMode,fieldStrength} from './attack-mode.js';
import {CIVICS,ERAS,TECHS,UNIT_TYPES} from './rules.js';

function esc(value) {
  return String(value??'').replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));
}
const label=text=>'<span>'+esc(text)+'</span>';
const change=(before,after)=>before===after ? String(after) : before+' → '+after;
const metric=(name,value)=>'<span class="service-metric">'+label(name)+'<b>'+esc(value)+'</b></span>';
export function retainedTraining(types=[]) {
  const skills=types.filter(type=>Object.hasOwn(serviceSpecialties,type));
  return skills.length ? '<p class="retained-training">'+label('Retained training')+' · '+
    skills.map(type=>label(serviceSpecialties[type])).join(' ')+'</p>' : '';
}
function prerequisite(name,ready) {
  return '<span class="service-gate '+(ready?'met':'missing')+'"><i aria-hidden="true">'+(ready?'✓':'○')+'</i>'+label(name)+'</span>';
}
// Quote a second order only through an intermediate formation the player
// has researched. Later upgrades are separate orders on a subsequent turn.
function stagedQuote(plan,plans) {
  if (!plan.qualified || UNIT_TYPES[plan.from].era!=='frontier' || plan.era!=='modern') return '';
  const options=[];
  for(const step of plans){
    if(!step.qualified || step.era!=='industrial')continue;
    const leg=advancementRoutes(step.to,UNIT_TYPES).find(route=>route.to===plan.to);
    if(leg && step.cost+leg.cost<plan.cost) options.push({step,leg,total:step.cost+leg.cost});
  }
  if (!options.length)return '';
  const {step,leg,total}=options.sort((a,b)=>a.total-b.total)[0];
  return '<p>'+label('Two turns via')+' '+label(UNIT_TYPES[step.to].name)+' · <b>'+
    step.cost+' + '+leg.cost+' = '+total+'</b> '+label('gold')+'</p>';
}

export function advancementPanel(plans,open=false,disabled=false,unitId='') {
  if (!plans.length) return '';
  const ready=plans.filter(p=>p.enabled).length;
  const cards=[...plans].sort((a,b)=>Number(b.enabled)-Number(a.enabled) ||
    ERAS[b.era].rank-ERAS[a.era].rank).map(plan=>{
    const def=UNIT_TYPES[plan.to],out=plan.outcome;
    const gates=[prerequisite(ERAS[plan.era].name+' Era',plan.eraReady)];
    if (plan.tech) gates.push(prerequisite(TECHS[plan.tech].name,plan.techReady));
    if (plan.civic) gates.push(prerequisite(CIVICS[plan.civic].name,plan.civicReady));
    gates.push(prerequisite(plan.station==='shipyard'?'Own shipyard waters':'Own land',plan.legalSite));
    const old=plan.current;
    const source=UNIT_TYPES[plan.from];
    const stats=metric('Strength',change(fieldStrength(source),fieldStrength(def)))+
      metric('Defense',change(source.defense+'%',def.defense+'%'))+
      metric('Vs cities',change(old.strength,out.strength))+metric('Range',change(old.range,out.range))+
      metric('Movement',change(old.maxMoves,out.maxMoves))+metric('HP',change(old.hp+' / '+old.maxHp,out.hp+' / '+out.maxHp))+
      metric('HP restored on upgrade','+'+(out.hp-old.hp));
    const capture=def.captures ? 'Can capture cities' :
      attackMode(def)==='ranged' ? 'Move into an empty city at 0 HP to capture it' : 'Cannot capture cities';
    const training=retainedTraining(plan.retained);
    const gains=serviceSpecialties[plan.to] ? '<p>'+label(serviceSpecialties[plan.to])+'</p>' : '';
    const balance=roundHarvest(plan.capital-plan.cost);
    const budget=metric('Treasury',plan.capital)+metric(balance<0?'Gold short':'Gold after upgrade',Math.abs(balance))+
      metric('Gold upkeep per turn',change(unitUpkeep(plan.from),unitUpkeep(plan.to)))+metric('Remaining movement',plan.moves);
    const price=metric('Price in gold',plan.cost);
    const staged=stagedQuote(plan,plans);
    const future=plan.future.length ? '<p>'+label('Later upgrades')+' · '+plan.future.map(t=>label(UNIT_TYPES[t].name)).join(' / ')+'</p>' : '';
    return '<article><header><b>'+esc(def.name)+'</b>'+label(def.role||'Military unit')+
      '</header>'+price+staged+'<div class="service-gates">'+gates.join('')+
      '</div><div class="service-metrics">'+stats+'</div>'+label(capture)+gains+training+'<div class="service-metrics service-ledger">'+budget+'</div>'+label('Spends all remaining movement')+future+
      (!plan.enabled?'<p>'+esc(plan.reason)+'</p>':'')+'<button type="button" class="service-commit" data-order="upgrade:'+esc(plan.to)+'" '+
      (disabled||!plan.enabled?'disabled':'')+'>'+label('Upgrade to')+' '+label(def.name)+' · '+plan.cost+' '+label('gold')+'</button></article>';
  }).join('');
  return '<details class="service-panel" data-service-plans data-unit="'+esc(unitId)+'" '+(open?'open':'')+'><summary>'+label('Upgrade paths')+'<small>'+ready+' / '+plans.length+'</small></summary>'+cards+'</details>';
}

const stations={city:'City infirmary',harbor:'Harbor repair',field:'Field Medicine',none:'No automatic care'};
export function recoveryPanel(unit,report,locked=false) {
  if (!report) return '';
  if (unit.hp>=unit.maxHp) return '<div class="recovery-healthy">'+label('Full health')+'</div>';
  const nearest=report.nearest;
  const care=label(stations[report.station])+(report.place?' · '+esc(report.place):'');
  const locate=nearest ? '<button type="button" class="service-location" data-order="locate-care">'+label('Locate care')+
    ' · <b>'+esc(nearest.name)+'</b> · '+label(nearest.hexes+' '+(nearest.hexes===1?'hex':'hexes'))+'</button>' : '';
  const rest=report.canRest ? '<button type="button" class="service-commit" data-order="recover" '+(locked?'disabled':'')+'>'+
    label('Rest this turn')+' · '+esc('+'+report.restGain)+' '+label('HP')+'</button>' : '';
  return '<section class="recovery-panel"><header>'+label('Next recovery')+'<b>+'+report.gain+' '+label('HP')+'</b></header>'+
    '<div>'+label('At the start of your next turn')+' · '+esc(report.hpAfter)+' / '+esc(unit.maxHp)+'</div><div>'+care+'</div>'+
    (report.resting?'<div>'+label('Rest order committed')+'</div>':'')+locate+rest+'</section>';
}
