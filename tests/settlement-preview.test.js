import test from 'node:test';
import assert from 'node:assert/strict';
import {destinationLabel,routeControls,settlementPreview} from '../docs/settlement-preview.js';

const map={byId:{'9,14':{name:'Santa Monica',q:9,r:14}}};
const route={tile:'9,14',turns:2,firstStop:'10,15',penaltyPercentAfterFound:10};

test('the production forecast counts from deployment and has no movement control',()=>{
  for(const lang of ['en','zh-CN']){
    const label=destinationLabel(route,map,12,true,lang);
    assert.equal(label.coord,'9 / 14');
    assert.match(label.when,lang==='en'?/turn 3/:/第 3 回合/);
    const markup=settlementPreview(route,map,12,true,lang);
    assert.match(markup,/data-settler-preview/);
    assert.match(markup,/10%/);
    assert.match(markup,/data-settlement-route="9,14"/);
    const controls=routeControls(route,map,12,true,lang);
    assert.match(controls,/data-route-close/);
    assert.doesNotMatch(controls,/data-route-step/);
    assert.match(controls,lang==='en'?/Back to production/:/返回生产/);
  }
});

test('the field forecast shows the game round and only offers review if movement is possible',()=>{
  for(const lang of ['en','zh-CN']){
    const label=destinationLabel(route,map,12,false,lang);
    assert.match(label.when,lang==='en'?/turn 14/:/第 14 回合/);
    const markup=settlementPreview(route,map,12,false,lang);
    assert.match(markup,/data-survey-preview/);
    assert.match(markup,lang==='en'?/explored terrain/:/已探索地形/);
    const controls=routeControls(route,map,12,false,lang);
    assert.match(controls,/data-route-step/);
    assert.doesNotMatch(controls,/data-move-confirm/);
    assert.doesNotMatch(routeControls({...route,firstStop:null},map,12,false,lang),/data-route-step/);
  }
});

test('unavailable routes have no button and destination names are escaped',()=>{
  for(const lang of ['en','zh-CN']){
    const empty=settlementPreview(null,map,12,false,lang);
    assert.doesNotMatch(empty,/<button/);
    assert.match(empty,lang==='en'?/No reachable site/:/暂无可达城址/);
    const named={byId:{'9,14':{...map.byId['9,14'],name:'<Bay & Hills>'}}};
    for(const render of [settlementPreview,routeControls]){
      assert.match(render(route,named,12,true,lang),/&lt;Bay &amp; Hills&gt;/);
    }
  }
});
