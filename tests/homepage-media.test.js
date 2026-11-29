import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import test from 'node:test';

const site = new URL('../docs/', import.meta.url);
const staticHome = new URL('index.html', site);
const isPages = existsSync(staticHome);
const homepage = readFileSync(isPages ? staticHome : new URL('../app/campaign-document.html', site), 'utf8');
const guideDir = new URL(isPages ? '../' : '../project-template/', site);
const readmes = ['README.md', 'README.zh-CN.md'].map(name => readFileSync(new URL(name, guideDir), 'utf8'));
const version = JSON.parse(readFileSync(new URL('package.json', guideDir), 'utf8')).version;

function attribute(tag, name) {
  const match = tag.match(new RegExp('\\s' + name + '="([^"]+)"'));
  assert.ok(match, 'Expected ' + name + ' on ' + tag);
  return match[1];
}

function checkLocalizedCaptures(urls) {
  assert.equal(urls[1].split('?')[0], urls[0].split('?')[0].replace(/\.webp$/, '-zh.webp'));
  const captures = urls.map((url, language) => {
    assert.ok(readmes[language].includes('./docs/' + url.slice(2).split('?')[0]), url);
    const bytes = readFileSync(new URL(url, site));
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
    return bytes;
  });
  assert.ok(!captures[0].equals(captures[1]), 'Expected separate English and Chinese captures');
}

test('the homepage, campaign setup and README guides identify the same release', () => {
  const game = readFileSync(new URL('game.html', site), 'utf8');
  const notes = readFileSync(new URL('CHANGELOG.md', guideDir), 'utf8');
  const release = 'v' + version;
  for (const page of [homepage, game]) {
    const header = page.match(/<header\b[\s\S]*?<\/header>/)[0];
    assert.ok(header.includes('>' + release + '</a>'));
  }
  for (const readme of readmes) assert.ok(readme.includes('[' + release + ' '));
  assert.ok(notes.match(/^## .+$/m)[0].startsWith('## ' + release + ' '));
});

test('the public game name and design credits agree on the homepage and project pages', () => {
  assert.match(readmes[0], /^# California Coast$/m);
  assert.match(readmes[1], /^# 加州海岸/m);
  const title = homepage.match(/<title\b[^>]*>[\s\S]*?<\/title>/)[0];
  assert.ok(title.includes('California Coast') && attribute(title, 'data-zh').includes('加州海岸'));
  assert.equal(attribute(homepage.match(/<meta property="og:site_name"[^>]+>/)[0], 'content'), 'California Coast');
  const footer = homepage.match(/<footer\b[\s\S]*?<\/footer>/)[0];
  for (const notice of [footer, ...readmes]) {
    for (const credit of ['USACiv', 'Andrej Karpathy', 'Firaxis Games', '2K', 'Take-Two Interactive Software, Inc.', 'Sid Meier’s Civilization', 'ChatGPT']) {
      assert.ok(notice.includes(credit), 'Missing project credit: ' + credit);
    }
  }
});

test('showcase media, including social previews and both languages, use release-neutral links', () => {
  const references = homepage.matchAll(/(?:href|src|content|poster)="([^"]+\.(?:webp|mp4|jpe?g|png)(?:\?[^"]*)?)"/gi);
  for (const [, url] of references) assert.doesNotMatch(url, /(?:^|[\/_.?=-])v?\d+\.\d+|[\/_-]v\d+/i, url);
});

test('changing a homepage screenshot, film, stylesheet or script changes its browser cache key', () => {
  const urls = [...homepage.matchAll(/\b(?:href|src)="(\.\/(?:[\w-]+\.(?:css|js)|(?:art|film)\/[\w-]+\.(?:webp|mp4))[^"]*)"/g)].map(match => match[1]);
  assert.ok(urls.some(url => url.startsWith('./art/turn-orders-zh.webp')));
  assert.ok(urls.some(url => url.startsWith('./film/research-walkthrough.mp4')));
  for (const url of new Set(urls)) {
    const target = new URL(url, site);
    const hash = createHash('sha256').update(readFileSync(target)).digest('hex').slice(0, 12);
    assert.equal(target.search, '?asset=' + hash, url);
  }
});

test('each homepage screen opens its full capture and matches the README in the selected language', () => {
  const panels = homepage.match(/<article\b[^>]*data-screen="[^"]+"[^>]*>[\s\S]*?<\/article>/g);
  assert.ok(panels?.length >= 3);
  const initialScreen = homepage.match(/<input\b[^>]*name="screen"[^>]*\bchecked[^>]*>/)[0];
  const openingId = attribute(initialScreen, 'aria-controls');
  assert.equal(attribute(initialScreen, 'value'), 'opening');
  assert.equal(attribute(panels[0], 'id'), openingId);
  for (const panel of panels) {
    const image = panel.match(/<img\b[^>]*>/)[0];
    const links = panel.match(/<a\b[^>]*href="[^"]+\.webp(?:\?[^"]*)?"[^>]*>/g);
    const previews = [attribute(image, 'src'), attribute(image, 'data-zh-src')];
    assert.ok(links?.length);
    const full = [attribute(links[0], 'href'), attribute(links[0], 'data-zh-href')];
    for (const link of links) {
      assert.deepEqual([attribute(link, 'href'), attribute(link, 'data-zh-href')], full);
    }
    checkLocalizedCaptures(full);
    assert.deepEqual(previews, full);
    if (attribute(panel, 'id') === openingId) {
      assert.equal(full[0].split('?')[0], './art/turn-orders.webp');
      for (const [language, url] of full.entries()) {
        const map = './docs/' + url.slice(2).split('?')[0];
        const detail = map.replace('turn-orders', 'turn-orders-detail');
        assert.ok(readmes[language].includes('](' + detail + ')](' + map + ')'));
        assert.ok(existsSync(new URL(url.replace('turn-orders', 'turn-orders-detail'), site)));
      }
    }
  }
});

test('the homepage and both README walkthrough links lead to published MP4 files', () => {
  const link = homepage.match(/<a\b[^>]*data-zh-href="[^"]+\.mp4(?:\?[^"]*)?"[^>]*>[^<]*<\/a>/)[0];
  assert.doesNotMatch(link, /v\d+\.\d+/i);
  const urls = [attribute(link, 'href'), attribute(link, 'data-zh-href')];
  for (const [language, url] of urls.entries()) {
    assert.ok(readmes[language].includes('/' + url.slice(2).split('?')[0]), url);
    const video = readFileSync(new URL(url, site));
    assert.equal(video.toString('ascii', 4, 8), 'ftyp');
    const oldName=language ? 'councils-v721-zh.mp4' : 'councils-v721.mp4';
    assert.deepEqual(readFileSync(new URL('./film/'+oldName,site)),video,'Existing shared links should also play the version-free cut');
  }
});

test('both footer languages link to the asset credits and the complete bundled icon notices', () => {
  const footer = homepage.match(/<footer\b[\s\S]*?<\/footer>/)[0];
  const link = footer.match(/<a\b[^>]*href="\.\/asset-credits\.html#en"[^>]*>/)[0];
  const urls = [attribute(link, 'href'), attribute(link, 'data-zh-href')].map(href => new URL(href, site));
  const credits = readFileSync(urls[0], 'utf8');
  assert.deepEqual(urls.map(url => url.hash), ['#en', '#zh']);
  for (const [index, url] of urls.entries()) {
    assert.ok(credits.includes('<article id="' + url.hash.slice(1) + '"'));
    assert.ok(readmes[index].includes('asset-credits.html' + url.hash));
  }
  const bundled = new URL('./THIRD-PARTY-NOTICES.txt', site);
  assert.ok(credits.includes('href="./THIRD-PARTY-NOTICES.txt"'));
  const original = new URL(isPages ? '../THIRD-PARTY-NOTICES.txt' : '../node_modules/lucide-react/LICENSE', site);
  assert.deepEqual(readFileSync(bundled), readFileSync(original));
});
