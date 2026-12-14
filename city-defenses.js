import {drillDefense,recordExperience} from './combat-training.js';
import {afterDefense} from './attack-mode.js';
import {getVisibleTiles} from './vision.js';
import {sameTeam} from './teams.js';
import {seatMayOrder} from './team-turns.js';
import {battleSupport,openHostilities,supportedDamage} from './war-support.js';
import {prepareBattle} from './battle-reports.js';

import {FORTIFICATIONS,cityCenterProject,strongestWall,defenseProfile} from './fortifications.js';
export {FORTIFICATIONS,cityCenterProject} from './fortifications.js';

// Before defenses were city-center projects an exterior parcel could carry a
// wall marker. Preserve the building, health and investment while freeing it.
export function restoreCityDefenses(state) {
  if(!state?.cities?.length)return state;
  let cities=state.cities,board=state.board;
  state.cities.forEach((city,index)=>{
    let revised=city;
    for(const item of Object.keys(FORTIFICATIONS)) {
      if(!city.buildings.includes(item) || city.buildingSites?.[item]===city.tile)continue;
      const site=city.buildingSites?.[item],holding=state.board[site];
      if(holding?.facility===item && holding.facilityCity===city.id){
        if(board===state.board)board={...board};
        const {facility,facilityCity,...rest}=board[site];
        board[site]=rest;
      }
      revised={...revised,buildingSites:{...revised.buildingSites,[item]:city.tile}};
    }
    const strongest=strongestWall(city.buildings);
    if(strongest && city.buildings.some(id=>cityCenterProject(id) && id!==strongest)){
      const buildings=city.buildings.filter(id=>!cityCenterProject(id) || id===strongest);
      const buildingSites=Object.fromEntries(Object.entries(revised.buildingSites).filter(([id])=>!cityCenterProject(id) || id===strongest));
      revised={...revised,buildings,buildingSites};
    }
    if(city.queue && cityCenterProject(city.queue.item) && city.queue.site!==city.tile){
      revised={...revised,queue:{...city.queue,site:city.tile}};
    }
    if(revised!==city){
      if(cities===state.cities)cities=[...cities];
      cities[index]=revised;
    }
  });
  return cities===state.cities ? state : {...state,cities,board};
}

export function batteryTargets(state,seat,city,distance,units) {
  const battery=defenseProfile(city?.buildings)?.battery;
  if(!city || city.hp===0 || city.seat!==seat || state.phase!=='playing' || !seatMayOrder(state,seat) ||
    (state.intel && state.intel.seat!==seat) || !battery || city.batteryRound===state.round)return [];
  const visible=getVisibleTiles(state,seat),cityTiles=new Set(state.cities.filter(c=>c.hp!==0 || c.occupiedBy!=null).map(c=>c.tile));
  const enemyUnits=state.units.filter(u=>units[u.type]?.strength>0 && !sameTeam(state,seat,u.seat));
  const parties=state.barbarians?.parties || [];
  return [...enemyUnits,...parties].filter(piece=>piece.hp>0 && visible.has(piece.tile) &&
    !cityTiles.has(piece.tile) && distance(city.tile,piece.tile)<=battery.range).map(piece=>{
    const support=battleSupport(state,seat,piece.seat).attack;
    const hit=afterDefense(battery.damage,units[piece.type])-drillDefense(state,piece);
    const damage=Math.min(supportedDamage(hit,support),piece.hp);
    return {id:piece.id,tile:piece.tile,type:piece.type,seat:piece.seat ?? null,hp:piece.hp,maxHp:piece.maxHp,
      damage,...(support && {supportPenalty:support}),hpAfter:piece.hp-damage,distance:distance(city.tile,piece.tile)};
  }).sort((a,b)=>a.hpAfter-b.hpAfter || a.distance-b.distance || String(a.id).localeCompare(String(b.id)));
}

export function batteryOrder(city,round,target) {
  return {type:'cityBattery',city:city.id,round,tile:target.tile,target:target.id,expectedHp:target.hp,...(target.damage!=null && {expectedDamage:target.damage})};
}

export function reviewedBatteryTarget(targets,action,round) {
  if(action.round!==round)return null;
  return targets.find(t=>t.tile===action.tile && t.id===action.target && t.hp===action.expectedHp && (action.expectedDamage===undefined || t.damage===action.expectedDamage));
}

export function fireBattery(state,seat,action,targets,record,definitions) {
  const city=state.cities.find(c=>c.id===action.city && c.seat===seat);
  const target=reviewedBatteryTarget(targets,action,state.round);
  if(!city || !target)throw new Error('City battery orders changed. Review the target again.');
  const wild=target.seat===null;
  if(!wild)openHostilities(state,seat,target.seat);
  const group=wild ? state.barbarians.parties : state.units;
  const unit=group.find(u=>u.id===target.id);
  const finish=prepareBattle(state,city,unit,{attackMode:'ranged',defenderType:wild?'wild':'unit',
    attackerHpAfter:city.hp,defenderHpAfterHit:target.hpAfter,damage:target.damage,retaliation:0,defeated:target.hpAfter===0},
    {attackerKind:'city'});
  const survivor={...unit,hp:target.hpAfter};
  if(!wild && target.damage>0)recordExperience(state,survivor,definitions?.[unit.type],false);
  const survivors=group.flatMap(u=>u.id!==unit.id ? [u] : survivor.hp ? [survivor] : []);
  if(wild)state.barbarians={...state.barbarians,parties:survivors};
  else state.units=survivors;
  city.batteryRound=state.round;
  record(state,seat,'attack','The city battery fired on a field formation.',target.tile,{city:city.id,from:city.tile,damage:target.damage});
  finish();
}
