import assert from 'node:assert/strict';
import test from 'node:test';
import {armyHit,armySilhouette} from '../docs/atlas-scene.js';
import {mapMoveAllowance,shoreOrder,unitMapModel} from '../docs/embarkation-ui.js';
import {inspectMapModel,miniatureMesh} from '../docs/miniature-preview.js';
import {UNIT_TYPES} from '../docs/unit-types.js';
import {translate} from '../docs/i18n.js';

const byId={shore:{id:'shore',terrain:'coast'},sea:{id:'sea',terrain:'ocean'},lake:{id:'lake',terrain:'ocean',waterway:'lake'}};
const map={byId};
const piece=(type,tile)=>({id:27,type,tile,seat:1,maxMoves:UNIT_TYPES[type].moves});

test('ship mode preserves the underlying formation and agrees in the map, inspector and movement preview',()=>{
  const state={board:{sea:{}},cities:[],intel:{visible:['sea'],explored:['sea']}};
  for(const [type,kind] of [['scout','troopTransport'],['armor','troopTransport'],['builder','civilTransport'],['settler','civilTransport']]){
    const u=piece(type,'sea'),land=piece(type,'shore');
    assert.equal(unitMapModel(u,byId.sea),kind);
    assert.deepEqual(inspectMapModel(state,byId.sea,byId,u),{kind:'unit',item:kind,owner:1});
    assert.equal(unitMapModel(u,byId.shore),type);
    assert.equal(unitMapModel(u,byId.lake),type);
    assert.equal(shoreOrder(u,map,byId.shore),'Disembark');
    assert.equal(shoreOrder(land,map,byId.sea),'Embark');
    assert.equal(mapMoveAllowance(u,byId.sea),2);
    assert.equal(mapMoveAllowance(land,byId.shore),UNIT_TYPES[type].moves);
    assert.equal(u.type,type);
  }
  for(const type of ['workboat','frigate']){
    const naval=piece(type,'sea');
    assert.equal(unitMapModel(naval,byId.sea),type);
    assert.equal(shoreOrder(naval,map,byId.shore),null);
    assert.equal(mapMoveAllowance({...naval,voyageUnderway:true},byId.sea),UNIT_TYPES[type].moves+2);
  }
  assert.equal(translate('Sail or disembark','zh-CN'),'航行或登陆');
  assert.equal(translate('Embarked','zh-CN'),'已登船');
});

test('both transport silhouettes remain selectable when the board is rotated, tilted and zoomed',()=>{
  for(const item of ['troopTransport','civilTransport']){
    const mesh=miniatureMesh({kind:'unit',item},byId.sea,{color:'#526d89'});
    for(const yaw of [-1.25,0,Math.PI/2,Math.PI])for(const pitch of [.46,.8,1]){
      const outline=armySilhouette(mesh,yaw,pitch);
      assert.ok(outline.right-outline.left>7 && outline.bottom-outline.top>6);
      for(const zoom of [.55,1,2.2]){
        // Pick a visible point on the deck at world (0,0,4.3), in screen coordinates first.
        const x=125,y=166,px=x*zoom,py=(y*pitch-4.3*Math.sqrt(1-pitch*pitch))*zoom;
        assert.ok(Number.isFinite(armyHit({baseX:x,baseY:y,z:0,factor:1,outline},px/zoom,py/(zoom*pitch))));
      }
    }
  }
});
