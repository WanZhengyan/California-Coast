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
  const styles=new URL('styles.css',shell);
  const previousStyles=readFileSync(styles,'utf8');
  const nextStyles=previousStyles.replace(/(\.\/[\w-]+\.css)\?asset=[\da-f]+/g,(_,file)=>
    file+'?asset='+digest(readFileSync(new URL(file,styles))));
  if(nextStyles!==previousStyles)writeFileSync(styles,nextStyles);
  const after=before.replace(/(\.\/[\w-]+\.(?:js|css))\?asset=[\da-f]+/g,(_,file)=>{
    return file+'?asset='+digest(readFileSync(new URL(file,shell)));
  });
  if (after!==before) writeFileSync(shell,after);
  // Entering any campaign from the homepage should load this release's game shell.
  const home=new URL('index.html',shell);
  const original=readFileSync(home,'utf8');
  // Export the actual setup maps without shipping the rules engine on the homepage.
  const {regionThumbnail}=await import('../docs/regions-ui.js');
  const {CAMPAIGN_MAPS,getMap}=await import('../docs/rules.js');
  const {DEFAULT_MAP_SIZE}=await import('../docs/maps.js');
  for(const {id} of CAMPAIGN_MAPS){
    writeFileSync(new URL('./art/region-'+id+'.svg',home),regionThumbnail(getMap(id,DEFAULT_MAP_SIZE))+'\n');
  }
  // Pages and the room host serve the same shell with different API origins.
  const key=digest(after.replace(/(<meta name="california-coast-api-origin" content=")[^"]*/, '$1'));
  const updated=original.replace(/(\.\/[\w-]+\.js)\?asset=[\da-f]+/g,(_,file)=>
    file+'?asset='+digest(readFileSync(new URL(file,home))))
    .replace(/(\b(?:href|src)=")(\.\/(?:[\w-]+\.(?:css|js)|art\/[\w-]+\.(?:webp|svg)))(?:\?asset=[\da-f]+)?"/g,
    (_,attribute,file)=>attribute+file+'?asset='+digest(readFileSync(new URL(file,home)))+'"')
    .replace(/href="(\.\/game\.html\?setup=[^"]+)"/g,(_,url)=>
    'href="'+url.replace(/&amp;ui=[\da-f]+/g,'')+'&amp;ui='+key+'"');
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
