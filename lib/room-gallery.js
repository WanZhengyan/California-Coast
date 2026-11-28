// The gallery is a separate audience. Only these map and combat fields are public.
const pick=(value,fields)=>Object.fromEntries(fields.filter(key=>Object.hasOwn(value,key)).map(key=>[key,value[key]]));

export function galleryGame(game,activeSeats) {
  if(!game)return null;
  const geography=['mapId','mapSize','mapShape','waterways','naturalWonderVersion','round','turn','phase','teams','winners','victoryReason','victoryMode','firstSeat','rulesVersion','opening'];
  const events=new Set(['start','end','finish','victory','move','found','attack','cityBattery','capture','claim','contest']);
  const publicFields=['owner','level','resource','improvement','naturalWonder','facility','fieldStation','wonder','pillaged'];
  return {
    ...pick(game,geography),
    ...(game.teamPhase && {teamPhase:{team:game.teamPhase.team,activeSeats,readySeats:game.teamPhase.readySeats}}),
    players:game.players.map(p=>pick(p,['name','faction','color','score','bot','eliminated'])),
    cities:game.cities.map(c=>pick(c,['id','name','seat','tile','hp','maxHp','population','originalSeat','portTile','buildings','buildingSites'])),
    units:game.units.map(u=>pick(u,['id','seat','type','tile','hp','maxHp','fortified','drill'])),
    board:Object.fromEntries(Object.entries(game.board).map(([id,c])=>[id,pick(c,publicFields)])),
    ...(game.barbarians && {barbarians:Object.fromEntries(['camps','parties'].map(key=>[key,(game.barbarians[key] || []).map(piece=>pick(piece,['id','tile','type','hp','maxHp']))]))}),
    log:game.log.filter(e=>events.has(e.type)).map(e=>pick(e,['round','seat','tile','type','text','from','unit','path'])),
    battles:game.spectatorReports || []
  };
}
