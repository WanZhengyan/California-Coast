import test from 'node:test';
import assert from 'node:assert/strict';
import {mapPicker,regionThumbnail,waterLayoutPicker} from '../docs/regions-ui.js';
import {translate} from '../docs/i18n.js';

test('the region plate follows an indented footprint and draws only public terrain',()=>{
  const row = (r, cols) => cols.map(q=>({q,r,terrain:'plains'}));
  const full = [...row(0,[0,1,2]),...row(1,[0,1,2]),...row(2,[0,1,2])];
  const cut = full.filter(t=>t.q!==2 || t.r!==1);
  const chart = regionThumbnail({tiles:cut});
  assert.notEqual(chart,regionThumbnail({tiles:full}));
  assert.equal(chart,regionThumbnail({tiles:cut.map(t=>({...t,resource:'iron',owner:2}))}));
  assert.match(chart,/class="region-rim"/);
});

test('the preview changes with the water preset and both setup languages describe the choice',()=>{
  const coast=mapPicker('sf',false,'large','coast');
  const lakes=mapPicker('sf',false,'large','lakes');
  assert.notEqual(lakes,coast);
  assert.equal(mapPicker('sf',false,'large','lakes'),lakes);
  for(const [id,selected] of [['sf','lakes'],['channel-islands','coast'],['catalina','coast']]){
    const fields=waterLayoutPicker(id,selected);
    for(const [,text] of fields.matchAll(/<(?:legend|small|strong|span)>([^<]+)<\//g))
      assert.notEqual(translate(text,'zh-CN'),text);
  }
});
