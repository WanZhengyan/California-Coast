import {observedRank} from '../docs/combat-training.js';
import {galleryActionKind} from '../docs/spectator-actions.js';
export {galleryActionKind};

// The gallery is a separate audience. Only these map and combat fields are public.
const pick=(value,fields)=>Object.fromEntries(fields.filter(key=>Object.hasOwn(value,key)).map(key=>[key,value[key]]));

const milestones=new Set(['start','end','finish','victory']);

// The rest of the barbarian journal contains private scouting news. Older
// campaigns record battles under that same type without a separate report ID.
const wildBattleMessages=new Set([
  'Camp cleared. Your treasury gains 12 capital.','A barbarian patrol was dispersed.',
  'Your unit engaged the barbarians.','The city defenses repelled the raid.',
  'Raiders struck the city and looted up to 3 capital.','Barbarian raiders clashed with your military unit.'
]);

function galleryEvent(event) {
  const fields=['round','seat','tile','type','text','from','unit','path'];
  if(['pillage','repairSite','buyRepair','repairComplete'].includes(event.type))fields.push('item','city');
  if(event.type==='capture' || event.type==='raze')fields.push('city','cityName');
  if(['produce','complete','found','cityBattery','attack'].includes(event.type))fields.push('city');
  if(['produce','complete','improve','train','upgrade'].includes(event.type))fields.push('item');
  if((event.type==='produce' || event.type==='complete') && typeof event.cityBatch==='string')fields.push('cityBatch');
  return pick(event,fields);
}

function galleryLog(game) {
  const reports=[...(game.spectatorReports || [])], result=[];
  // Match from the end because a capped log can lose an earlier attack on the same tile.
  for(let i=game.log.length-1;i>=0;i--) {
    const event=game.log[i];
    const wild=event.type==='barbarian' && wildBattleMessages.has(event.text);
    if(!wild && !milestones.has(event.type) && !galleryActionKind(event))continue;
    let row=galleryEvent(event);
    if(wild || event.type==='attack' || event.type==='cityBattery') {
      const index=reports.findLastIndex(r=>r.round===event.round && r.target.tile===event.tile &&
        (r.attacker.seat===event.seat || (wild && r.attacker.kind==='wild' && r.target.seat===event.seat)) &&
        (!event.from || r.attacker.tile===event.from));
      if(index>=0){
        const [report]=reports.splice(index,1);
        if(wild)row={round:report.round,seat:report.attacker.seat,type:'attack',tile:event.tile,from:report.attacker.tile,text:'Battle'};
        row.battleId=report.id;
      }else if(wild)continue;
    }
    result.push(row);
  }
  return result.reverse();
}

export function galleryGame(game,activeSeats) {
  if(!game)return null;
  const geography=['mapId','mapSize','openingFootprint','mapShape','waterLayout','waterways','naturalWonderVersion','round','turn','phase','teams','winners','victoryReason','victoryMode','futureCouncil','scienceVictoryMethod','firstSeat','rulesVersion','campaignVariety','manualPromotions','opening'];
  const publicFields=['owner','level','resource','improvement','naturalWonder','facility','fieldStation','wonder','pillaged'];
  return {
    ...pick(game,geography),
    ...(game.teamPhase && {teamPhase:{team:game.teamPhase.team,activeSeats,readySeats:game.teamPhase.readySeats}}),
    players:game.players.map(p=>pick(p,['name','faction','color','score','bot','eliminated'])),
    cities:game.cities.map(c=>pick(c,['id','name','seat','tile','hp','maxHp','population','originalSeat','occupiedBy','occupationHarvests','portTile','buildings','buildingSites'])),
    units:game.units.map(u=>({...pick(u,['id','seat','type','tile','hp','maxHp','fortified','drill']),...observedRank(game,u)})),
    board:Object.fromEntries(Object.entries(game.board).map(([id,c])=>[id,pick(c,publicFields)])),
    ...(game.barbarians && {barbarians:Object.fromEntries(['camps','parties'].map(key=>[key,(game.barbarians[key] || []).map(piece=>pick(piece,['id','tile','type','hp','maxHp']))]))}),
    log:galleryLog(game),
    battles:game.spectatorReports || []
  };
}
