import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync,readFileSync} from 'node:fs';
import test from 'node:test';

test('both multiplayer entry routes load the same content-addressed room modules and styles',()=>{
  const shell=new URL('../docs/game.html',import.meta.url);
  const html=readFileSync(shell,'utf8');
  const imports=JSON.parse(html.match(/<script type="importmap">([\s\S]*?)<\/script>/)[1]).imports;
  const resources=[...Object.values(imports),...Array.from(html.matchAll(/(?:src|href)="(\.\/[^"]+\?asset=[^"]+)"/g),m=>m[1])];
  for(const file of ['game.js','room-turn.js','room-setup.js','spectator-actions.js','spectator-board.js','atlas.js','fullscreen-control.js','i18n.js','zh-catalog.js']) {
    assert.ok(imports['./'+file],file+' must bypass previously cached multiplayer modules');
  }
  for(const file of ['catalina.js','channel-islands.js','embarkation.js','unit-types.js','water-layout.js','waterways.js','water-chart.js','water-key.js','water-navigation.js','vision.js','chart-surround.js']) {
    assert.ok(imports['./'+file],file+' must match the room’s map and visibility rules');
  }
  for(const file of ['atlas-scene.js','scene-mesh.js','terrain-meshes.js','deposit-meshes.js','terrain-landmarks.js',
    'unit-meshes.js','embarkation-ui.js','site-meshes.js','architecture-mesh.js','landscape-site-mesh.js',
    'map-tilt-control.js','battle-overlay.js','miniature-preview.js','illustrations.js']) {
    assert.ok(imports['./'+file],file+' must load the same revision as the rest of the 3D scene');
  }
  for(const file of ['hud.js','regions.css','spectator-board.css','title-screen.css']) {
    assert.ok(resources.some(url=>url.startsWith('./'+file+'?asset=')),file);
  }
  const staticHome=new URL('index.html',shell);
  const homePage=readFileSync(existsSync(staticHome)?staticHome:new URL('../app/campaign-document.html',shell),'utf8');
  const shellForBothHosts=html.replace(/(<meta name="california-coast-api-origin" content=")[^"]*/, '$1');
  const stamp=createHash('sha256').update(shellForBothHosts).digest('hex').slice(0,12);
  for(const screen of ['host','join','solo','guide','tutorial']) assert.ok(homePage.includes('game.html?setup='+screen+'&amp;ui='+stamp));
  const styleText=readFileSync(new URL('styles.css',shell),'utf8');
  const thumbnailSheet=styleText.match(/\.\/production-art\.css\?asset=[\da-f]+/)?.[0];
  assert.ok(thumbnailSheet, 'City production must load the current illustrated catalog.');
  for(const url of [...resources,thumbnailSheet]) {
    const [path,revision]=url.split('?asset=');
    const hash=createHash('sha256').update(readFileSync(new URL(path,shell))).digest('hex').slice(0,12);
    assert.equal(revision,hash,path+' changed; run node scripts/publish-pages.mjs --refresh-room-assets');
    for(const route of ['/California-Coast/game.html','/game']){
      const entry=new URL(route,'https://example.test');
      const expected=route.endsWith('.html')?'/California-Coast/':'/';
      assert.equal(new URL(url,entry).pathname,expected+path.slice(2));
    }
  }
});
