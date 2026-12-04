import assert from 'node:assert/strict';
import {existsSync, readFileSync} from 'node:fs';
import test from 'node:test';

const site = new URL('../docs/', import.meta.url);
const staticHome = new URL('index.html', site);
const homepage = existsSync(staticHome) ? staticHome : new URL('../app/campaign-document.html', site);

test('the homepage, game and credits advertise working tab and home-screen icons under the project path', () => {
  for (const page of [homepage, new URL('game.html', site), new URL('asset-credits.html', site)]) {
    const head = readFileSync(page, 'utf8').split('</head>')[0];
    const links = Array.from(head.matchAll(/<link\b[^>]*>/gi), ([tag]) =>
      Object.fromEntries(Array.from(tag.matchAll(/\s([\w-]+)="([^"]+)"/g), ([, name, value]) => [name, value])));

    for (const [rel, size] of [['icon', 32], ['icon', 64], ['apple-touch-icon', 180]]) {
      const link = links.find(link => link.rel === rel && link.sizes === size + 'x' + size);
      assert.ok(link, page.pathname + ' is missing a ' + size + 'px ' + rel);
      if (rel === 'icon') assert.equal(link.type, 'image/png');
      const iconURL = new URL(link.href, 'https://example.org/California-Coast/game.html');
      assert.equal(iconURL.pathname, '/California-Coast/' + iconURL.pathname.split('/').pop());
      const png = readFileSync(new URL(link.href, site));
      assert.deepEqual(png.subarray(0, 8), Buffer.from('89504e470d0a1a0a', 'hex'));
      assert.deepEqual([png.readUInt32BE(16), png.readUInt32BE(20)], [size, size]);
    }

    const pinned = links.find(link => link.rel === 'mask-icon');
    assert.match(pinned.color, /^#[\da-f]{6}$/i);
    assert.match(readFileSync(new URL(pinned.href, site), 'utf8'), /viewBox="0 0 16 16"/);
    const fallback = links.find(link => link.rel === 'icon' && link.href.endsWith('.ico'));
    const ico = readFileSync(new URL(fallback.href, site));
    assert.equal(ico.readUInt16LE(2), 1);
    const sizes = Array.from({length: ico.readUInt16LE(4)}, (_, i) => ico.readUInt8(6 + 16 * i));
    assert.ok(sizes.includes(16) && sizes.includes(32));
  }
});
