import {AI_LEVELS} from './ai-levels.js';
import {MAX_PLAYERS} from './civilizations.js';
import {teamLabel} from './teams.js';
import {civilizationPicker,compareCivilizations,validCivilization} from './campaign-choices.js';
export {teamLabel};
const levels=Object.fromEntries(AI_LEVELS.map(id=>[id,id[0].toUpperCase()+id.slice(1)]));
export const difficultyNotes={
  easy:'Easy starts with 1 city and keeps military patrols within three hexes of its cities.',
  normal:'Normal starts with 3 cities and balances scouting, growth and production.',
  hard:'Hard starts with 5 cities, expands early and coordinates attacks across its units.'
};
const presetLabels={
  open:'Open lobby for 2–8 people',duel:'You vs. computer',coop:'Two friends vs. two computers',
  free:'Four-way free-for-all',custom:'Custom seats'
};
export const difficultyLabel=id=>levels[id] || levels.normal;
const human=team=>({kind:'human',team});
const agent=team=>({kind:'agent',team});
const bot=team=>({kind:'bot',team,difficulty:'normal'});
const seatCounts=Array.from({length:MAX_PLAYERS-1},(_,i)=>String(i+2));
const teamChoices=Object.fromEntries(Array.from({length:MAX_PLAYERS},(_,i)=>[i,teamLabel(i)]));

// The live builder provisions a human host and an invitation for a second player.
export function newRoomSetup(count=2) {
  if (!Number.isInteger(count) || count<2 || count>MAX_PLAYERS) throw new RangeError('Choose two to eight seats.');
  return {preset:'custom', seats:Array.from({length:count},(_,seat)=>human(seat))};
}

// Continue to read configurations from the previous setup interface.
export function roomPreset(preset) {
  switch(preset){
    case 'open': return {preset,seats:[]};
    case 'coop': return {preset,seats:[human(0),bot(1),human(0),bot(1)]};
    case 'free': return {preset,seats:[human(0),human(1),bot(2),bot(3)]};
    default: return {preset,seats:[human(0),bot(1)]};
  }
}

export function changeRoomSetup(config,name,value) {
  if(name==='hostRole' && ['player','spectator'].includes(value)){
    if(value===(config.hostRole || 'player'))return config;
    const watching=value==='spectator';
    const current=config.seats.length ? config.seats : newRoomSetup().seats;
    const defaultSeat=watching ? agent : human;
    const seats=current.map((seat,index)=>{
      if(index===0)return {...(config.otherHostSeat || defaultSeat(seat.team)),team:seat.team};
      return seat.kind==='bot' || config.chosenControllers?.includes(index) ? seat : defaultSeat(seat.team);
    });
    // Another seat may have taken the host's former civilization in the other mode.
    if(seats[0].civilization && seats.slice(1).some(s=>s.civilization===seats[0].civilization))delete seats[0].civilization;
    const spectatorSeats=[...(config.spectatorSeats || [false,false])];
    if(watching && !spectatorSeats.includes(true))spectatorSeats[0]=true;
    return {...config,preset:'custom',hostRole:value,spectatorSeats,seats,otherHostSeat:current[0]};
  }
  const toggle=/^spectatorSeat-([01])$/.exec(name);
  if(toggle && typeof value==='boolean'){
    const flags=[...(config.spectatorSeats || [false,false])];
    flags[Number(toggle[1])]=value;
    if(config.hostRole==='spectator' && !flags.includes(true))return null;
    return {...config,spectatorSeats:flags};
  }
  if(name==='roomPreset' && Object.hasOwn(presetLabels,value)) {
    return value==='custom' && config.seats.length ? {...config,preset:'custom'} : roomPreset(value);
  }
  const seats=config.seats.map(s=>({...s}));
  if(name==='roomSeatCount' && seatCounts.includes(value)){
    const defaultSeat=config.hostRole==='spectator' ? agent : human;
    while(seats.length<Number(value))seats.push(defaultSeat(seats.length));
    seats.length=Number(value);
    return {...config,preset:'custom',seats,chosenControllers:config.chosenControllers?.filter(i=>i<seats.length)};
  }else{
    const match=/^seat-(kind|team|difficulty|civilization)-(\d+)$/.exec(name);
    if(!match)return null;
    const [,field,index]=match, seat=seats[index];
    if(!seat)return null;
    if(field==='kind' && (index!=='0' || config.hostRole==='spectator') && ['human','agent','bot'].includes(value)){
      if(seat.kind!==value)seats[index]=({human,agent,bot})[value](seat.team);
      const chosenControllers=Array.from(new Set([...(config.chosenControllers || []),Number(index)]));
      return {...config,preset:'custom',seats,chosenControllers};
    }
    else if(field==='team' && Object.hasOwn(teamChoices,value)) seat.team=Number(value);
    else if(field==='difficulty' && seat.kind==='bot' && Object.hasOwn(levels,value)) seat.difficulty=value;
    else if(field==='civilization' && ((index==='0' && config.hostRole!=='spectator') || seat.kind==='bot') && validCivilization(value)
      && (value==='random' || !seats.some((other,i)=>i!==Number(index) && other.civilization===value))) seat.civilization=value;
    else return null;
  }
  return {...config,preset:'custom',seats};
}

export function validRoomTeams(config) {
  return !config.seats.length || new Set(config.seats.map(seat=>seat.team)).size>=2;
}

function select(name,label,choices,selected,disabled){
  const options=Object.entries(choices).map(([id,text])=>'<option value="'+id+'"'+(String(selected)===id?' selected':'')+'>'+text+'</option>').join('');
  return '<label class="room-select"><span>'+label+'</span><select name="'+name+'"'+(disabled?' disabled':'')+'>'+options+'</select></label>';
}
export function difficultyField(selected,disabled=false) {
  return '<div class="room-difficulty">'+select('soloDifficulty','Computer difficulty',levels,selected,disabled)+
    '<p>'+difficultyNotes[selected]+'</p></div>';
}

function difficultyGuide(seats) {
  const chosen=new Set(seats.filter(s=>s.kind==='bot').map(s=>s.difficulty));
  if(!chosen.size)return '';
  const current=AI_LEVELS.filter(id=>chosen.has(id)).map(id=>'<p class="room-rule">'+difficultyNotes[id]+'</p>').join('');
  const others=AI_LEVELS.filter(id=>!chosen.has(id));
  return current+(others.length?'<details class="room-difficulty-guide"><summary>Compare computer difficulties</summary>'+
    others.map(id=>'<p>'+difficultyNotes[id]+'</p>').join('')+'</details>':'');
}

export function spectatorSeatFields(flags,disabled=false,lockedSeat=null) {
  return '<fieldset class="room-watch-settings"><legend>Spectator seats</legend>'+
    flags.map((enabled,i)=>'<label><input type="checkbox" name="spectatorSeat-'+i+'"'+(enabled?' checked':'')+
      (disabled||i===lockedSeat?' disabled':'')+'><span>Spectator seat '+(i+1)+'</span></label>').join('')+
    '<p class="room-rule">Spectators see the whole map. They never control a civilization.</p></fieldset>';
}

export function roomSetupFields(config,disabled=false) {
  if (!config.seats.length) config=newRoomSetup();
  const watching=config.hostRole==='spectator';
  const hostMode='<fieldset class="room-size room-host-mode"><legend>Host role</legend><div>'+
    [['player','Play in this room'],['spectator','Host as a spectator']].map(([value,label])=>
      '<label><input type="radio" name="hostRole" value="'+value+'"'+((watching===(value==='spectator'))?' checked':'')+
      (disabled?' disabled':'')+'><span>'+label+'</span></label>').join('')+'</div></fieldset>';
  const flags=config.spectatorSeats || [false,false];
  const count='<fieldset class="room-size"><legend>Number of playing seats</legend><div>'+seatCounts.map(n=>
    '<label><input type="radio" name="roomSeatCount" value="'+n+'"'+(config.seats.length===Number(n)?' checked':'')+(disabled?' disabled':'')+'><span>'+n+'</span></label>'
  ).join('')+'</div></fieldset>';
  const seats=config.seats.map((seat,i)=>{
    const hostSeat=i===0 && !watching;
    const kind=hostSeat ? '<strong class="room-host">Host</strong>' : select('seat-kind-'+i,'Controller',{human:'Human player',agent:'External agent',bot:'Computer'},seat.kind,disabled);
    return '<fieldset class="room-seat"><legend>Seat '+(i+1)+'</legend><div>'+kind+
      select('seat-team-'+i,'Team',teamChoices,seat.team,disabled)+
      (seat.kind==='bot'?select('seat-difficulty-'+i,'Difficulty',levels,seat.difficulty,disabled):'')+'</div>'+
      (hostSeat||seat.kind==='bot'?civilizationPicker('seat-civilization-'+i,seat.civilization,config.seats.map(s=>s.civilization),disabled):
        '<small>The invited player chooses their civilization.</small>')+'</fieldset>';
  }).join('');
  const sizes=new Map();
  for(const seat of config.seats) sizes.set(seat.team,(sizes.get(seat.team) || 0)+1);
  const unequal=new Set(sizes.values()).size>1;
  const teamHelp=[...sizes.values()].some(count=>count>1) ? '<p class="room-rule">Allies act together. Mark ready when you finish. The next team starts once every active ally is ready.</p>' : '';
  const agents=config.seats.filter(s=>s.kind==='agent').length;
  const invites=config.seats.filter(s=>s.kind==='human').length-Number(!watching);
  const invitation=invites ? '<p class="room-rule"><strong>Human seats to invite</strong> · '+invites+'</p>'
    : !agents && !watching ? '<p class="room-rule">Only the host needs to join. Computer seats are filled automatically.</p>' : '';
  return hostMode+count+'<div class="room-seats">'+seats+'</div>'+spectatorSeatFields(flags,disabled,watching && flags.filter(Boolean).length===1 ? flags.indexOf(true) : null)+compareCivilizations()+invitation+
    (agents?'<p class="room-rule"><strong>External agents to invite</strong> · '+agents+'</p>':'')+teamHelp+'<p class="room-rule">Allies share sight, discoveries and victory. Each player commands their own units and treasury.</p>'+
    '<p class="room-rule">The starting team is drawn at random.</p>'+
    (unequal?'<p class="room-rule">Teams are uneven. Each civilization controls its own cities and units.</p>':'')+
    difficultyGuide(config.seats)+
    (validRoomTeams(config)?'':'<p class="modal-error" role="alert">Assign the seats to at least two different teams.</p>');
}
