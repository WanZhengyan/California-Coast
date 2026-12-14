import assert from 'node:assert/strict';
import {createHash} from 'node:crypto';
import {existsSync, readFileSync} from 'node:fs';
import test from 'node:test';
import {regionThumbnail} from '../docs/regions-ui.js';
import {CAMPAIGN_MAPS, getMap} from '../docs/rules.js';
import {DEFAULT_MAP_SIZE} from '../docs/maps.js';

const site = new URL('../docs/', import.meta.url);
const staticHome = new URL('index.html', site);
const isPages = existsSync(staticHome);
const homepage = readFileSync(isPages ? staticHome : new URL('../app/campaign-document.html', site), 'utf8');
const guideDir = new URL(isPages ? '../' : '../project-template/', site);
const readmeNames = ['README.md', 'README.zh-CN.md'];
const guideNames = ['PLAYER-GUIDE.md', 'PLAYER-GUIDE.zh-CN.md'];
const readDocument = name => readFileSync(new URL(name, guideDir), 'utf8');
const readmes = readmeNames.map(readDocument);
const playerGuides = guideNames.map(readDocument);
const gameHome = attribute(homepage.match(/<link rel="canonical"[^>]*>/)[0], 'href');
const version = JSON.parse(readFileSync(new URL('package.json', guideDir), 'utf8')).version;

function attribute(tag, name) {
  const match = tag.match(new RegExp('\\s' + name + '="([^"]+)"'));
  assert.ok(match, 'Expected ' + name + ' on ' + tag);
  return match[1];
}

function checkLocalizedCaptures(urls, inGuide = true) {
  assert.equal(urls[1].split('?')[0], urls[0].split('?')[0].replace(/\.webp$/, '-zh.webp'));
  const captures = urls.map((url, language) => {
    if (inGuide) assert.ok(playerGuides[language].includes('./docs/' + url.slice(2).split('?')[0]), url);
    const bytes = readFileSync(new URL(url, site));
    assert.equal(bytes.toString('ascii', 0, 4), 'RIFF');
    assert.equal(bytes.toString('ascii', 8, 12), 'WEBP');
    return bytes;
  });
  assert.ok(!captures[0].equals(captures[1]), 'Expected separate English and Chinese captures');
  return captures;
}

// WebP stores its canvas dimensions in the first VP8, VP8L or VP8X chunk.
function imageSize(webp) {
  switch (webp.toString('ascii', 12, 16)) {
    case 'VP8X': return [webp.readUIntLE(24, 3) + 1, webp.readUIntLE(27, 3) + 1];
    case 'VP8L': {
      const bits = webp.readUInt32LE(21);
      return [(bits & 0x3fff) + 1, ((bits >>> 14) & 0x3fff) + 1];
    }
    case 'VP8 ': return [webp.readUInt16LE(26) & 0x3fff, webp.readUInt16LE(28) & 0x3fff];
    default: assert.fail('Expected a WebP image chunk');
  }
}

test('the homepage links directly to the changelog in both languages without an inline report', () => {
  const nav = homepage.match(/<header\b[\s\S]*?<nav\b[\s\S]*?<\/nav>/)[0];
  const link = nav.match(/<a\b[^>]*href="[^"]+\/CHANGELOG\.md"[^>]*>[^<]+<\/a>/)[0];
  assert.equal(attribute(link, 'href'), 'https://github.com/WanZhengyan/California-Coast/blob/main/CHANGELOG.md');
  assert.match(link, />Changelog<\/a>/);
  assert.equal(attribute(link, 'data-zh'), '更新报告');
  assert.equal(homepage.match(/\/CHANGELOG\.md/g).length, 1);
  assert.doesNotMatch(homepage, /whats-new|release-notes|release-changes/);
  for (const readme of readmes) assert.doesNotMatch(readme, /#whats-new/);
});

test('campaign setup and changelog identify the same release', () => {
  const game = readFileSync(new URL('game.html', site), 'utf8');
  const notes = readFileSync(new URL('CHANGELOG.md', guideDir), 'utf8');
  const release = 'v' + version;
  const header = game.match(/<header\b[\s\S]*?<\/header>/)[0];
  assert.ok(header.includes('>' + release + '</a>'));
  assert.ok(notes.match(/^## .+$/m)[0].startsWith('## ' + release + ' '));
});

test('each README has one stable changelog link in its introduction', () => {
  for (const [language, readme] of readmes.entries()) {
    const intro = readme.split(/^## /m)[0];
    const label = language ? '更新日志' : 'Changelog';
    assert.ok(intro.includes('[' + label + '](./CHANGELOG.md)'));
    assert.equal(readme.match(/\bCHANGELOG\.md\b/g)?.length, 1);
  }
});

test('each project introduction connects play, its player guide and the other language', () => {
  for (const [language, readme] of readmes.entries()) {
    for (const route of ['', 'game.html?setup=tutorial', 'game.html?setup=solo', 'game.html?setup=host']) {
      assert.ok(readme.includes('](' + new URL(route, gameHome).href + ')'), route || gameHome);
    }
    assert.ok(readme.includes('](./' + readmeNames[1 - language] + ')'));
    assert.ok(readme.includes('](./' + guideNames[language] + ')'));
    assert.ok(playerGuides[language].includes('](./' + readmeNames[language] + ')'));
    assert.ok(playerGuides[language].includes('](./' + guideNames[1 - language] + ')'));
    for (const doc of [readme, playerGuides[language]]) {
      for (const [, name] of doc.matchAll(/\]\(\.\/([\w.-]+\.md)(?:#[^)]*)?\)/g)) {
        assert.ok(existsSync(new URL(name, guideDir)), 'Missing document: ' + name);
      }
    }
  }
});

test('the public game name and design credits agree on the homepage and project pages', () => {
  // The banner is the heading on GitHub. Its alt text names the project in each language.
  const banner = './media/california-coast-banner.webp';
  const headingNames = ['California Coast', '加州海岸（California Coast）'];
  for (const [language, readme] of readmes.entries()) {
    const firstBlock = readme.split('\n\n')[0];
    const screenshot = './docs/art/coast-in-3d' + (language ? '-zh' : '') + '.webp';
    assert.ok(readme.includes('](' + screenshot + ')](' + screenshot + ')'), 'Missing full-size campaign preview');
    assert.equal(firstBlock, '# ![' + headingNames[language] + '](' + banner + ')');
  }
  assert.ok(existsSync(new URL(isPages ? banner : 'california-coast-banner.webp', guideDir)));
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

test('homepage shots, maps, stylesheets and scripts have current cache keys', () => {
  const urls = [...homepage.matchAll(/\b(?:href|src)="(\.\/(?:[\w-]+\.(?:css|js)|art\/[\w-]+\.(?:webp|svg))[^"]*)"/g)].map(match => match[1]);
  assert.equal(urls.filter(url => url.startsWith('./art/feature-')).length, 6);
  assert.equal(urls.filter(url => url.startsWith('./art/region-')).length, CAMPAIGN_MAPS.length);
  for (const url of new Set(urls)) {
    const target = new URL(url, site);
    const hash = createHash('sha256').update(readFileSync(target)).digest('hex').slice(0, 12);
    assert.equal(target.search, '?asset=' + hash, url);
  }
});

test('the player guides still provide the localized gameplay captures and films', () => {
  for (const name of ['shared-shores', 'skip-turn', 'conquest-research', 'defense-grid']) {
    const captures = checkLocalizedCaptures(['./art/' + name + '.webp', './art/' + name + '-zh.webp']);
    assert.deepEqual(imageSize(captures[0]), imageSize(captures[1]));
  }
  for (const name of ['shared-shores', 'skip-turn']) {
    const films = playerGuides.map((guide, language) => {
      const path = './film/' + name + (language ? '-zh' : '') + '.mp4';
      assert.ok(guide.includes('](' + new URL(path, gameHome).href + ')'));
      const film = readFileSync(new URL(path, site));
      assert.equal(film.toString('ascii', 4, 8), 'ftyp');
      return film;
    });
    assert.ok(!films[0].equals(films[1]), 'Expected two localized films for ' + name);
  }
});

test('the homepage presents bilingual features without videos or links to image files', () => {
  assert.doesNotMatch(homepage, /<(?:video|iframe|embed)\b|\/film\/|\.(?:mp4|webm|mov)\b|enlarge|放大|查看大图/i);
  for (const [link] of homepage.matchAll(/<a\b[^>]*>[\s\S]*?<\/a>/g)) {
    assert.doesNotMatch(link, /\bhref="[^"]+\.(?:webp|avif|svg|png|gif|jpe?g)\b|<img\b[^>]*src="\.\/art\//i);
  }
  const panels = [...homepage.matchAll(/<article class="feature" id="([^"]+)">([\s\S]*?)<\/article>/g)];
  assert.deepEqual(panels.map(panel => panel[1]), ['cities','research','multiplayer']);
  for (const [index, [, , panel]] of panels.entries()) {
    const image = panel.match(/<img\b[^>]*>/)[0];
    const pair = [attribute(image, 'src'), attribute(image, 'data-zh-src')];
    assert.equal(pair[0].split('?')[0], './art/feature-' + ['city','research','watch'][index] + '.webp');
    assert.match(attribute(image, 'data-zh-alt'), /[\u3400-\u9fff]/u);
    assert.ok(attribute(image, 'alt'));
    assert.match(panel, /<h3 data-zh="[^"]+">[^<]+<\/h3>/);
    const size = ['width', 'height'].map(name => Number(attribute(image, name)));
    for (const capture of checkLocalizedCaptures(pair, false)) assert.deepEqual(imageSize(capture), size);
  }
});

test('each campaign uses its setup thumbnail and starts the corresponding region', () => {
  const regions = [...homepage.matchAll(/<article class="region" data-region="([^"]+)">([\s\S]*?)<\/article>/g)];
  assert.deepEqual(regions.map(region => region[1]), CAMPAIGN_MAPS.map(map => map.id));
  for (const [, id, panel] of regions) {
    const img = panel.match(/<img\b[^>]+>/)[0];
    const path = new URL(attribute(img, 'src'), site);
    assert.equal(readFileSync(path, 'utf8').trim(), regionThumbnail(getMap(id, DEFAULT_MAP_SIZE)));
    assert.ok(panel.includes('game.html?setup=solo&amp;region=' + id + '&amp;'));
  }
});

test('the guides retain their localized full map and detail links', () => {
  for (const name of ['coast-in-3d','turn-orders','turn-orders-detail','channel-islands-overview']) {
    checkLocalizedCaptures(['./art/' + name + '.webp', './art/' + name + '-zh.webp']);
  }
  for (const [language, guide] of playerGuides.entries()) {
    const ext = language ? '-zh.webp' : '.webp';
    const bay = './docs/art/coast-in-3d' + ext;
    for (const doc of [guide, readmes[language]]) assert.ok(doc.includes('](' + bay + ')](' + bay + ')'));
    assert.ok(guide.includes('](./docs/art/turn-orders-detail' + ext + ')](./docs/art/turn-orders' + ext + ')'));
  }
});

test('existing guide films still play through their original links', () => {
  for (const name of ['coast-in-3d', 'research-walkthrough']) {
    const videos = playerGuides.map((guide, language) => {
      const path = './film/' + name + (language ? '-zh' : '') + '.mp4';
      const guideLink = '](' + new URL(path, gameHome).href + ')';
      assert.ok(guide.includes(guideLink));
      const video = readFileSync(new URL(path, site));
      assert.equal(video.toString('ascii', 4, 8), 'ftyp');
      if (name === 'research-walkthrough') {
        assert.ok(readmes[language].includes(guideLink));
        const oldName = language ? 'councils-v721-zh.mp4' : 'councils-v721.mp4';
        assert.deepEqual(readFileSync(new URL('./film/' + oldName, site)), video, 'Shared walkthrough links should play the current cut');
      }
      return video;
    });
    assert.ok(!videos[0].equals(videos[1]), 'Expected two localized films for ' + name);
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
