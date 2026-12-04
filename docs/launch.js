import {validMapId, validNewMapSize} from './maps.js';
import {validWaterLayout} from './water-layout.js';

// Invitation links only provide a public room code. API requests always go to the configured room host.
export function invitationCode(input) {
  const raw = String(input || '').trim();
  let candidate = raw;
  if (/^https?:\/\//i.test(raw)) {
    try { candidate = new URL(raw).searchParams.get('room') || ''; }
    catch { return ''; }
  }
  return /^[a-z0-9]{6}$/i.test(candidate) ? candidate.toUpperCase() : '';
}

export function launchDestination(url, hasSolo, seats, watchSeats = {}) {
  const location = new URL(url);
  if (location.searchParams.has('room')) {
    const code = invitationCode(location.searchParams.get('room'));
    const watch=location.searchParams.get('watch')==='1';
    const saved=watch?watchSeats:seats;
    return {screen: code && saved[code] ? 'reconnect' : 'join', code,...(watch && {watch:true})};
  }
  if (location.hash === '#tutorial' || location.searchParams.get('setup') === 'tutorial') return {screen:'tutorial'};
  if (location.hash === '#campaign') return {screen: hasSolo ? 'solo' : 'home'};
  const setup = location.searchParams.get('setup');
  if (setup === 'guide' || setup === 'about') return {screen:setup};
  if (location.searchParams.get('play') === '1' && !setup) return hasSolo ? {screen:'solo'} : {screen:'setup',mode:'solo',region:null};
  if (['solo','create','host','join','watch'].includes(setup)) {
    const region = location.searchParams.get('region');
    const mode=setup==='host'?'create':setup;
    const mapId=validMapId(region)?region:null;
    const result={screen:'setup',mode,region:mapId};
    if(mode==='solo' || mode==='create'){
      const waterLayout=location.searchParams.get('waterLayout'),size=location.searchParams.get('size');
      if(validWaterLayout(mapId,waterLayout))result.waterLayout=waterLayout;
      if(validNewMapSize(size))result.mapSize=size;
    }
    return result;
  }
  return {screen:'home'};
}
