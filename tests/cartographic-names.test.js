import test from 'node:test';
import assert from 'node:assert/strict';
import {getMap} from '../docs/rules.js';
import {chartHit,pos} from '../docs/hex-survey.js';
import {buildDepositMesh} from '../docs/terrain-meshes.js';
import {cartographicFont,clearOfMapSymbols,geographicLayout,geographicSurvey,surveyedBox} from '../docs/cartographic-names.js';

function brush(){
  return {save(){},restore(){},measures:0,measureText(text){
    this.measures++;
    const em=parseFloat(this.font.match(/[\d.]+px/)[0]);
    return {width:[...text].reduce((w,c)=>w+(c.codePointAt(0)>255?1:.52)*em,0)};
  }};
}

test('the actual text rectangle cannot cross a blind hex, even if its corners all lie on known ground',()=>{
  const known=new Set();
  for(let q=0;q<5;q++)for(let r=0;r<4;r++)known.add(q+','+r);
  const rect=[82,114,242,164],has=id=>known.has(id);
  assert.ok(surveyedBox(rect,has));
  known.delete('2,2');
  for(const x of [rect[0],rect[2]])for(const y of [rect[1],rect[3]])assert.ok(chartHit(x,y,has));
  assert.ok(!surveyedBox(rect,has));
  assert.ok(!surveyedBox([-1,40,13,44],has));
});

test('each chart places localized whole names inside their mapped surface, in both projections',()=>{
  for(const size of ['standard','large','grand','epic'])for(const region of ['la','sf','sd']){
    const map=getMap(region,size),survey=geographicSurvey(map,map.tiles),g=brush();
    for(const lang of ['en','zh-CN'])for(const pitch of [1,.7]){
      const names=geographicLayout(g,survey,.85,pitch,lang);
      const sea=names.find(n=>n.kind==='water'),ridge=names.find(n=>n.kind==='ridge');
      assert.ok(sea && ridge,region+' '+size);
      assert.equal(sea.text,region==='sf'?(lang==='en'?'San Francisco Bay':'旧金山湾'):(lang==='en'?'Pacific Ocean':'太平洋'));
      if(region==='sd')assert.ok(names.some(n=>n.text===(lang==='en'?'San Diego Bay':'圣迭戈湾')));
      for(const name of names){
        const feature=survey.features.find(f=>f.kind===name.kind);
        const surface=new Set(map.tiles.filter(t=>name.kind==='ridge'?t.terrain!=='ocean':t.terrain==='ocean' && !t.waterway && t.name===feature.name).map(t=>t.id));
        // Sample the selected ink rectangle independently using normal map hit testing.
        const [l,t,r,b]=name.positions[0].rect;
        for(let i=0;i<=12;i++)for(let j=0;j<=6;j++)assert.ok(chartHit(l+(r-l)*i/12,t+(b-t)*j/6,id=>surface.has(id)),name.text);
      }
      const measurements=g.measures;
      assert.equal(geographicLayout(g,survey,.85,pitch,lang),names);
      assert.equal(g.measures,measurements,'repeat draws reuse text metrics and the placement search');
    }
  }
});

test('a sliver of water, even beside a known river, cannot reveal a truncated ocean name',()=>{
  const map=getMap('la'),water=map.tiles.find(t=>t.name==='Pacific Ocean'),g=brush();
  const neighbors=map.neighbors(water.id).map(id=>({...map.byId[id],terrain:'ocean',name:'Pacific Ocean',waterway:'river'}));
  const survey=geographicSurvey(map,[water,...neighbors]);
  assert.deepEqual(geographicLayout(g,survey,.5,.7,'en').filter(n=>n.kind==='water'),[]);
  const hidden=geographicSurvey(map,[]);
  assert.deepEqual(geographicLayout(g,hidden,1,1,'zh-CN'),[]);
});

test('letters move clear of surveyed shoals and fisheries without inspecting unknown deposits',()=>{
  const map=getMap('la','large'),survey=geographicSurvey(map,map.tiles),g=brush(),pitch=.7;
  const name=geographicLayout(g,survey,.88,pitch,'en').find(n=>n.kind==='water');
  const preferred=name.positions[0],at=id=>Object.hasOwn(map.byId,id);
  const fish=chartHit(preferred.x,preferred.y,at),model={sites:new Map(),board:{[fish]:{resource:'fish'}},showResources:true};
  assert.equal(map.byId[fish].name,'Pacific Ocean');
  assert.ok(!clearOfMapSymbols(preferred.rect,model,pitch));
  const moved=name.positions.find(c=>clearOfMapSymbols(c.rect,model,pitch));
  assert.ok(moved && moved!==preferred);
  model.showResources=false;assert.ok(clearOfMapSymbols(preferred.rect,model,pitch));
  model.sites.set(fish,{kind:'improvement',item:'fishery'});assert.ok(!clearOfMapSymbols(preferred.rect,model,pitch));
  let reads=0;
  const blind={...model,showResources:true,fog:{explored:new Set()},board:new Proxy({}, {get(){reads++;throw new Error('private deposit read');}})};
  assert.ok(clearOfMapSymbols(preferred.rect,blind,pitch));assert.equal(reads,0);
  const [x,y]=pos(map.byId[fish].q,map.byId[fish].r);
  model.sites.clear();model.showResources=true;
  assert.ok(!clearOfMapSymbols([x+15,y+9/pitch,x+19,y+13/pitch],model,pitch));
});

test('small map names share Latin italic and upright Chinese typography with the ocean label',()=>{
  for(const size of [11,13,19]){
    assert.match(cartographicFont(size,'en'),/^italic 500 /);
    assert.doesNotMatch(cartographicFont(size,'zh-CN'),/italic/);
  }
  assert.doesNotMatch(cartographicFont(13,'en',false),/italic/);
});

test('upright names stay within surveyed water when the map rotates through south',()=>{
  const map=getMap('sf','large'),survey=geographicSurvey(map,map.tiles),g=brush();
  const knownWater=id=>map.byId[id]?.terrain==='ocean' && !map.byId[id].waterway && map.byId[id].name==='San Francisco Bay';
  for(const degrees of [45,90,137,180,-90]){
    const yaw=degrees*Math.PI/180,cos=Math.cos(yaw),sin=Math.sin(yaw);
    const sea=geographicLayout(g,survey,1,.65,'en',yaw).find(feature=>feature.kind==='water');
    assert.ok(sea,'bay name visible at '+degrees+'°');
    for(const candidate of sea.positions.slice(0,4)){
      const [l,t,r,b]=candidate.rect;
      for(let i=0;i<=10;i++)for(let j=0;j<=4;j++){
        const u=l+(r-l)*i/10,v=t+(b-t)*j/4;
        assert.ok(chartHit(cos*u+sin*v,cos*v-sin*u,knownWater));
      }
      assert.ok(surveyedBox(candidate.rect,knownWater,yaw));
      const tile=chartHit(cos*candidate.x+sin*candidate.y,cos*candidate.y-sin*candidate.x,knownWater);
      assert.equal(surveyedBox(candidate.rect,id=>knownWater(id)&&id!==tile,yaw),false);
    }
  }
});

test('upright lettering avoids a tall deposit across map bearings and camera tilts',()=>{
  const tile={id:'3,3',q:3,r:3,terrain:'forest'},[x,y]=pos(tile.q,tile.r);
  const model={byId:new Map([[tile.id,tile]]),scene:{},sites:new Map(),board:{[tile.id]:{resource:'timber'}},showResources:true};
  const mesh=buildDepositMesh(tile,'timber'),v=mesh.vertices,stride=v.length/(3*mesh.triangleCount);
  let tip=0;
  for(let i=stride;i<v.length;i+=stride)if(v[i+2]>v[tip+2])tip=i;
  assert.ok(v[tip+2]>20);
  for(const pitch of [.50,.71,.92])for(const yaw of [0,Math.PI/3,-Math.PI/2]){
    model.yaw=yaw;
    const cos=Math.cos(yaw),sin=Math.sin(yaw),tx=x+v[tip],ty=y+v[tip+1];
    const u=cos*tx-sin*ty,w=sin*tx+cos*ty-v[tip+2]*Math.sqrt(1-pitch*pitch)/pitch;
    const rect=[u-1,w-1,u+1,w+1];
    assert.equal(clearOfMapSymbols(rect,model,pitch),false);
    model.showResources=false;assert.equal(clearOfMapSymbols(rect,model,pitch),true);
    model.showResources=true;
  }
});

test('the archipelago names each charted island and anchors its name on its own surveyed land',()=>{
  const map=getMap('channel-islands','large'),g=brush();
  const islandName=id=>map.byId[map.anchorId(map.islandLabels[id])].name;
  const known=map.tiles.filter(t=>!t.island || t.island==='santa-rosa');
  for(const [tiles,count] of [[map.tiles,8],[known,1],[known.filter(t=>!t.island),0]]){
    const survey=geographicSurvey(map,tiles),seen=new Set(tiles.map(t=>t.id));
    for(const yaw of [0,.84]){
      const names=geographicLayout(g,survey,.24,.8,'en',yaw).filter(f=>f.kind==='island');
      assert.equal(names.length,count);
      for(const name of names){
        const p=name.positions[0],cos=Math.cos(yaw),sin=Math.sin(yaw);
        const tile=map.byId[chartHit(cos*p.x+sin*p.y,-sin*p.x+cos*p.y,id=>seen.has(id))];
        assert.ok(tile?.island);
        assert.equal(name.text,islandName(tile.island));
        assert.ok(surveyedBox(p.rect,id=>seen.has(id),yaw));
      }
    }
  }
});
