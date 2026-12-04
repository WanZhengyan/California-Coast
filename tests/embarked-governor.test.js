import test from 'node:test';
import assert from 'node:assert/strict';
import {applyAction,campaignView,chooseBotActionFromView,createGame,getMap,getRouteDetail} from '../docs/rules.js';

test('a governor without a navy boards at Santa Rosa, lands at Santa Cruz and attacks from shore',()=>{
  let state=createGame(['North','South'],'channel-islands',{mapSize:'large',seed:52,waterways:true});
  const map=getMap(state),home='24,7',target='31,7';
  const order=action=>{state=applyAction(state,state.turn,action);};
  state.barbarians={camps:[],parties:[]};
  const [homeSettler,rivalSettler]=state.units;
  homeSettler.tile=home;
  rivalSettler.tile=target;
  order({type:'found',unit:homeSettler.id});
  order({type:'end'});
  order({type:'found',unit:rivalSettler.id});
  order({type:'end'});
  state.players[0].technologies.push('navigation','celestialNavigation');
  const company='island-company';
  state.units.push({id:company,seat:0,type:'melee',tile:home,hp:100,maxHp:100,moves:2,maxMoves:2},
    {id:'lookout',seat:0,type:'scout',tile:'33,7',hp:75,maxHp:75,moves:0,maxMoves:3,sleeping:true});
  // A lookout sees the destination. Only the northern passage has been charted.
  for(const tile of map.tiles){
    if(tile.q>=23 && tile.q<=33 && tile.r>=5 && tile.r<=9)state.exploration[0][tile.id]=null;
  }
  const events=[];
  for(let i=0;i<125 && state.round<12;i++){
    const view=campaignView(state,state.turn);
    const action=state.turn===0 ? chooseBotActionFromView(view,'normal') : {type:'end'};
    const before=state.units.find(unit=>unit.id===company);
    const tile=map.byId[before.tile];
    if(action.unit===company && action.type==='move'){
      assert.deepEqual(getRouteDetail(view,company,action.tile).crossings,[]);
      const dest=map.byId[action.tile];
      if(!tile.island && !dest.island)events.push('sail');
      else if(tile.island && !dest.island)events.push('board');
      else if(!tile.island && dest.island==='santa-cruz')events.push('land');
    }
    order(action);
    if(action.unit===company && action.type==='attack' && action.tile===target){
      assert.equal(tile.island,'santa-cruz');
      events.push('attack');
      break;
    }
  }
  assert.deepEqual([...new Set(events)],['board','sail','land','attack']);
});
