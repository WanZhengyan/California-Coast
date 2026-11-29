// GitHub Pages serves gh-pages at the root. Publish precisely the docs tree
// already on origin/main, keeping the previous Pages commit as the parent.
import {execFileSync} from 'node:child_process';
import {createHash} from 'node:crypto';
import {readFileSync,writeFileSync} from 'node:fs';

const git = (...args) => execFileSync('git',args,{encoding:'utf8'}).trim();
const mode = process.argv[2] || '--check';
if (mode==='--refresh-room-assets') {
  const shell=new URL('../docs/game.html',import.meta.url);
  const before=readFileSync(shell,'utf8');
  const digest=bytes=>createHash('sha256').update(bytes).digest('hex').slice(0,12);
  const after=before.replace(/(\.\/[\w-]+\.(?:js|css))\?asset=[\da-f]+/g,(_,file)=>{
    return file+'?asset='+digest(readFileSync(new URL(file,shell)));
  });
  if (after!==before) writeFileSync(shell,after);
  // The two home links also need a fresh HTML cache key on GitHub Pages.
  const home=new URL('index.html',shell);
  const original=readFileSync(home,'utf8');
  const key=digest([...after.matchAll(/\.\/[\w-]+\.(?:js|css)\?asset=[\da-f]+/g)].map(m=>m[0]).join('\n'));
  const updated=original.replace(/(\.\/game\.html\?setup=(?:host|join))(?:&amp;ui=[\da-f]+)?"/g,'$1&amp;ui='+key+'"');
  if (original!==updated) writeFileSync(home,updated);
  process.exit(0);
}
if (!['--check','--publish'].includes(mode)) throw new Error('Choose --check, --publish or --refresh-room-assets.');
git('fetch','--quiet','--no-tags','origin',
  '+refs/heads/main:refs/remotes/origin/main',
  '+refs/heads/gh-pages:refs/remotes/origin/gh-pages');
const main = git('rev-parse','refs/remotes/origin/main');
const previous = git('rev-parse','refs/remotes/origin/gh-pages');
const siteTree = git('rev-parse',main+':docs');
const pagesTree = git('rev-parse',previous+'^{tree}');
for (const file of ['index.html','game.html','.nojekyll']) git('cat-file','-e',siteTree+':'+file);

if (siteTree===pagesTree) {
  console.log('GitHub Pages matches main/docs at '+main);
} else if (mode==='--check') {
  console.error('gh-pages is out of sync with main/docs at '+main);
  process.exitCode=1;
} else {
  const cname = tree => git('ls-tree',tree,'--','CNAME');
  if (cname(pagesTree) && cname(pagesTree)!==cname(siteTree)) {
    throw new Error('Resolve the custom-domain CNAME difference in main/docs before publishing.');
  }
  const next=git('commit-tree',siteTree,'-p',previous,'-m','Publish site from main '+main);
  // A normal push rejects a concurrent update to gh-pages.
  git('push','origin',next+':refs/heads/gh-pages');
  console.log('Published main/docs at '+main+' to gh-pages at '+next);
}
