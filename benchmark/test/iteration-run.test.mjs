import assert from 'node:assert/strict';
import {test} from 'node:test';
import {existsSync, mkdtempSync, readFileSync, rmSync, writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {pathToFileURL} from 'node:url';
import {hash} from '../game.mjs';
import {assignment, config} from '../iteration/config.mjs';
import {runIteration} from '../iteration/run.mjs';
import {catalog, commentFor, validatePatch, briefFor} from '../iteration/changes.mjs';
import {elect} from '../iteration/election.mjs';
import {resolveActive} from '../iteration/versions.mjs';

function temp(t) {
  const dir = mkdtempSync(join(tmpdir(),'coast-iteration-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return join(dir,'run');
}
const tiny = ['--agents','12','--rounds','1','--turn-limit','2','--eval-rounds','1','--holdouts','1'];
const read = (...p)=>JSON.parse(readFileSync(join(...p),'utf8'));
const rows = (...p)=>readFileSync(join(...p),'utf8').trim().split('\n').map(line=>JSON.parse(line));

test('defaults, balanced paired seats and disjoint wraparound holdout seeds',()=>{
  assert.equal(config([]).mode,'estimate');
  const c = config(['mock','--seed','4294967295']);
  assert.deepEqual(c.arms,['shared']);
  assert.deepEqual(c.models.map(m=>m.id),['gpt','claude','gemini','deepseek']);
  const {agents,games,holdout} = assignment(c);
  assert.equal(agents.length,100);
  assert.equal(games.length,100);
  assert.equal(new Set(games.map(g=>g.seed)).size,50);
  for (const id of agents) {
    const pair = games.filter(g=>g.seats.includes(id));
    assert.equal(pair.length,2);
    assert.deepEqual(pair[0].seats,[...pair[1].seats].reverse());
    assert.equal(pair[0].seed,pair[1].seed);
    assert.equal(pair[0].map,pair[1].map);
  }
  assert.ok(holdout.seeds.every(seed=>!games.some(g=>g.seed===seed)));
  for (const args of [['live'],['live','--developer','gpt','--allow-paid'],['mock','--allow-paid'],
    ['mock','--agents','11'],['mock','--agents','13'],['mock','--arm','all'],
    ['mock','--arm','self','--developer','gemini'],['mock','--budget-usd','Infinity'],
    ['mock','--route','all'],['mock','--max-calls','0'],['mock','--deploy']])
    assert.throws(()=>config(args));
});

test('same-direction variants merge at the lower median. Opposite directions remain separate',async()=>{
  const comment = (i,target,delta)=>commentFor('A'+i,{target,delta,reason:'Help a city develop.'});
  const comments = [comment(0,'granary',-2),comment(1,'granary',-1),comment(2,'granary',1),
    ...catalog.slice(1,9).map(({target},i)=>comment(i+3,target,1))];
  const election = await elect({comments,seed:1,vote:(agent,options)=>{
    if (agent==='A0'||agent==='A1') assert.ok(options.every(o=>!o.text.includes('10 → 9')));
    return options.slice(0,5).map(o=>o.id);
  }});
  const brief = briefFor(election,comments);
  assert.deepEqual(brief.filter(x=>x.target==='granary').map(x=>x.delta).sort(),[-1,1]);
  assert.throws(()=>comment(0,'../rules.js',1));
  assert.throws(()=>comment(0,'granary',0.5));
  const change = {rank:1,delta:brief[0].delta};
  for (const bad of [[],[change,change],[{...change,rank:11}],[{...change,delta:0}],
    [{...change,delta:-change.delta}],[{...change,delta:2*change.delta}],[{...change,file:'rules.js'}]])
    assert.throws(()=>validatePatch(brief,{changes:bad}));
});

test('eight actual candidates reuse four elections without constructing any providers',async t=>{
  const dir = temp(t);
  const c = config(['mock','--arm','both','--out',dir,...tiny]);
  const result = await runIteration(c,{factory:()=>assert.fail('offline provider')});
  assert.equal(result.usage.providerRequests,0);
  assert.equal(result.usage.byStage.develop.calls,8);
  assert.equal(result.usage.byStage.comment.calls,48);
  assert.equal(result.usage.byStage.vote.calls,48);
  assert.equal(result.ablation.length,4);
  assert.equal(result.ablation[0].sameGame,true);
  const openings = new Map();
  for (const model of c.models) {
    const group = join(dir,'cohorts',model.id);
    const brief = read(group,'top10.json');
    assert.equal(brief.length,10);
    assert.doesNotMatch(JSON.stringify(brief),/gpt|claude|gemini|deepseek|authors|votes|A\d{3}/i);
    for (const e of rows(group,'actions.jsonl')) if (e.kind==='attempt')
      assert.equal(e.requestedModel,model.native);
    for (const g of rows(group,'games.jsonl')) {
      if (openings.has(g.seed)) assert.equal(g.initialHash,openings.get(g.seed));
      openings.set(g.seed,g.initialHash);
    }
    for (const arm of c.arms) {
      const version = join(dir,arm,model.id);
      const patch = read(version,'patch.json');
      assert.equal(patch.developer,(arm==='shared'?c.developer:model).native);
      assert.equal(patch.briefHash,hash(brief));
      const rules = await import(pathToFileURL(join(version,'docs','rules.js')).href);
      for (const {target,value} of patch.changes) {
        const item = rules.BUILDINGS[target] ?? rules.UNIT_TYPES[target] ?? rules.TECHS[target] ?? rules.CIVICS[target];
        assert.equal(item.cost??item.required,value);
      }
      assert.equal(read(version,'holdout.json').comparison.pass,false);
      assert.equal(resolveActive(dir,arm,model.id),join(dir,'baseline','docs'));
    }
  }
  await assert.rejects(runIteration(c),/EEXIST/);
});

test('fixture transports pin a distinct common developer and never expose authors or holdouts',async t=>{
  const dir = temp(t);
  writeFileSync(dir+'.json',JSON.stringify({vendor:'openai',native:'fixture-developer',input:2,output:8,apiKey:'SECRET'}));
  const c = config(['live',...tiny,'--out',dir,'--developer',dir+'.json','--allow-paid',
    '--max-calls','1000','--budget-usd','2']);
  let edits = 0;
  const factory = ({model})=>async ({system,user})=>{
    let reply;
    if (system.startsWith('Play California Coast')) {
      reply = {id:Number(user.match(/\n(\d+) \{"type":"end"/)[1])};
    } else {
      const data = JSON.parse(user);
      assert.doesNotMatch(user,/holdout|\bA\d{3}\b|authors|SECRET|gpt|gemini|deepseek|claude/i);
      if (data.catalog) {
        assert.equal(data.games.length,2);
        reply = {target:data.focus,delta:-1,reason:'Ease the early wait.'};
      } else if (data.options) {
        assert.equal(data.games.length,2);
        assert.equal(data.options.length,11);
        reply = data.options.slice(0,5).map(o=>o.id);
      } else {
        assert.equal(data.length,10);
        assert.equal(model.native,'fixture-developer');
        edits++;
        reply = {changes:[{rank:1,delta:-1}]};
      }
    }
    return {text:JSON.stringify(reply),resolvedModel:model.native,upstream:'fixture',inputTokens:20,outputTokens:9};
  };
  const result = await runIteration(c,{factory});
  assert.equal(edits,4);
  assert.equal(result.candidates.length,4);
  assert.doesNotMatch(JSON.stringify(read(dir,'manifest.json')),/SECRET/);
});

test('preflight overspend and mid-game provider drift stop all subsequent work',async t=>{
  const dir = temp(t);
  const c = config(['live',...tiny,'--out',dir,'--arm','self','--allow-paid','--budget-usd','1','--max-calls','500']);
  let calls = 0;
  const factory = ()=>async()=>({text:'{"id":0}',inputTokens:1,outputTokens:1,resolvedModel:'model-'+ ++calls});
  await assert.rejects(runIteration({...c,maxCalls:1},{factory}),/forecast/);
  assert.equal(calls,0);
  assert.equal(existsSync(dir),false);
  await assert.rejects(runIteration(c,{factory}),/drift/);
  assert.equal(calls,2);
  assert.equal(read(dir,'status.json').complete,false);
  assert.equal(existsSync(join(dir,'self')),false);
});

test('two cohort aliases cannot silently use one upstream player model',async t=>{
  const dir = temp(t);
  const c = config(['live',...tiny,'--out',dir,'--arm','self','--route','litellm','--allow-paid',
    '--budget-usd','2','--max-calls','500']);
  const factory = ()=>async ({system,user})=>{
    let reply;
    if (system.startsWith('Play California Coast')) reply = {id:Number(user.match(/\n(\d+) \{"type":"end"/)[1])};
    else {
      const data = JSON.parse(user);
      reply = data.focus ? {target:data.focus,delta:1,reason:'More time to catch up.'} :
        data.options.slice(0,5).map(o=>o.id);
    }
    return {text:JSON.stringify(reply),inputTokens:1,outputTokens:1,resolvedModel:'same-upstream'};
  };
  await assert.rejects(runIteration(c,{factory}),/same model/);
  assert.equal(read(dir,'status.json').complete,false);
  assert.equal(existsSync(join(dir,'self')),false);
});
