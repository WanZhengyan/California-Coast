import assert from 'node:assert/strict';
import {test} from 'node:test';
import {mkdtempSync,rmSync,readFileSync,writeFileSync} from 'node:fs';
import {tmpdir} from 'node:os';
import {join} from 'node:path';
import {parseConfig,schedule} from '../config.mjs';
import {estimate,Meter,Stop,usd} from '../pricing.mjs';
import {decode,chooseAction} from '../strategy.mjs';
import {campaignView,applyAction} from '../../docs/rules.js';
import {hash,opening,play} from '../game.mjs';
import {createProvider} from '../providers.mjs';
import {run} from '../run.mjs';
import {bootstrap,interval,readJSON,readRows,summarize,writeReport} from '../report.mjs';
import {replay} from '../replay.mjs';

const tiny=['--seeds','0','--models','gpt,claude','--rounds','1','--turn-limit','3'];
const makeDir=t=>{
  const dir=mkdtempSync(join(tmpdir(),'cc-local-'));
  t.after(()=>rmSync(dir,{recursive:true,force:true}));
  return join(dir,'run');
};
function fakeConfig(t,options=[]){
  return parseConfig(['live',...tiny,'--out',makeDir(t),'--allow-paid','--budget-usd','10','--max-calls','200',...options]);
}
test('estimate is the default. Activation is explicit and configuration fails closed',()=>{
  assert.equal(parseConfig([]).mode,'estimate');
  for(const argv of [
    ['live'], ['live','--allow-paid'],['live','--max-calls','1','--budget-usd','1'],
    ['live','--allow-paid','--max-calls','1','--budget-usd','NaN'],['mock','--allow-paid'],
    ['mock','--models','gpt,gpt'],['mock','--models','gpt'],['mock','--seeds','1,01'],
    ['mock','--seeds','4294967296'], ['mock','--routes','alll'],['mock','--turn-limit','0'],
    ['live','--allow-paid','--max-calls','1','--budget-usd','1','--fault-every','1'],
    ['lve'],['mock','--typo']
  ])assert.throws(()=>parseConfig(argv));
});
test('each model has each seat once for every seed and route, with common opening and no governor head starts',()=>{
  const c=parseConfig(['mock','--seeds','0,4294967295','--routes','all']);
  const jobs=[...schedule(c)];
  assert.equal(jobs.length,24);
  assert.equal(new Set(jobs.map(j=>j.gameId)).size,24);
  for(const seed of c.seeds){
    const same=jobs.filter(j=>j.seed===seed);
    assert.equal(new Set(same.map(j=>hash(opening(c,j)))).size,1);
    const s=opening(c,same[0]);
    assert.ok(s.players.every(p=>!p.bot));assert.equal(s.cities.length,0);
    assert.ok(s.units.length===4 && s.units.every(u=>u.type==='settler'));
    for(const route of c.routes)for(const m of c.models)
      assert.deepEqual(same.filter(j=>j.route===route).map(j=>j.seats.indexOf(m.id)).sort(),[0,1,2,3]);
  }
});
test('cost multiplies all seats, rotations and routes with separate rates',()=>{
  const c=parseConfig(['estimate','--routes','all','--rounds','10','--calls-per-turn','6']);
  const p=estimate(c);
  assert.equal(p.games,48);assert.equal(p.calls,11520);
  assert.equal(p.rows[0].estimateUSD,.12288);
  assert.equal(p.rows.at(-1).estimateUSD,Number(usd({input:.0498,output:.1992},960*1200,960*16).toFixed(9)));
  assert.equal(usd(c.models[0],null,0),null);
});
test('strict id contract and asynchronous room strategy',async()=>{
  assert.deepEqual(decode('{"id":0}',1),{id:0});
  for(const s of ['oops','null','{"id":2}','{"id":"0"}','{"id":0,"action":1}','[]','{"id":0.5}','{"id":-1}'])
    assert.ok(decode(s,2).error);
  const c=parseConfig(['mock',...tiny]),s=opening(c,[...schedule(c)][0]);
  const pending=chooseAction(campaignView(s,s.turn),{seat:s.turn,name:'Seat',rejected:null,cityOrderLimit:1});
  assert.ok(pending instanceof Promise);
  assert.doesNotThrow(()=>applyAction(s,s.turn,{type:'end'}));
  assert.equal(applyAction(s,s.turn,await pending).cities.length,1);
});
test('offline mock does not construct providers. Faults are counted, forced actions are separate, no fake wins',async t=>{
  const c=parseConfig(['mock',...tiny,'--fault-every','1','--out',makeDir(t)]);
  const dir=await run(c,{factory:()=>assert.fail('no transport')});
  const r=await writeReport(dir);
  assert.equal(r.attempts,8);assert.equal(r.legal,0);
  for(const row of r.rows){
    assert.equal(row.winRate,null);assert.equal(row.retries,2);assert.equal(row.forced,2);
    assert.equal(row.errors.invalid_id,4);
    assert.equal(row.reportedUSD,null);assert.ok(row.estimateUSD>0);
  }
  assert.equal(readJSON(dir,'status.json').providerRequests,0);
  assert.equal((await replay(dir)).committed,4);
  await assert.rejects(run(c),/EEXIST/);
  const file=join(dir,'actions.jsonl');
  writeFileSync(file,readFileSync(file,'utf8').replace('"seq":1','"seq":999'));
  await assert.rejects(replay(dir));
});
test('same seed and rotation yield identical traces without network',async()=>{
  const c=parseConfig(['mock',...tiny]);
  async function trial() {
    const events=[];
    const g=await play(c,[...schedule(c)][0],{meter:new Meter(c),onEvent:e=>events.push(e)});
    return {g,events};
  }
  assert.deepEqual(await trial(),await trial());
});
test('budget preflight and per-request reserves reject before sending',async t=>{
  const c=fakeConfig(t);c.budgetUSD=1e-10;
  let created=0;
  await assert.rejects(run(c,{factory:()=>{created++}}),/forecast/);assert.equal(created,0);
  const meter=new Meter(c);
  assert.throws(()=>meter.before(c.models[0],'native',{system:'a',user:'b'}),Stop);
  assert.equal(meter.calls,0);
  c.budgetUSD=1;c.maxCalls=1;
  const m=new Meter(c);
  m.before(c.models[0],'native',{system:'a',user:'b'});
  m.after({estimateUSD:.03,reportedUSD:.05});
  assert.equal(m.used,.05);
  assert.throws(()=>m.before(c.models[0],'native',{system:'a',user:'b'}),/call_limit/);
});
test('all 12 adapter paths run end to end using only injected local HTTP fixtures',async t=>{
  const c=fakeConfig(t,['--models','gpt,claude,gemini,deepseek','--turn-limit','1','--routes','all']);
  const env=Object.fromEntries(['OPENAI','ANTHROPIC','GEMINI','DEEPSEEK','OPENROUTER'].map(s=>[s+'_API_KEY','fixture']));
  let calls=0;
  const factory=opts=>createProvider({...opts,env,fetchImpl:async(url,init)=>{
    calls++;
    const b=JSON.parse(init.body);
    const prompt=b.contents?.[0].parts[0].text??b.messages.at(-1).content;
    assert.doesNotMatch(prompt,/fixture|governorIndex|PRIVATE/);
    const id=Number(prompt.match(/\n(\d+) \{"type":"end"/)[1]);
    const text=JSON.stringify({id});
    if(url.includes('anthropic.com'))return Response.json({content:[{type:'text',text}],usage:{input_tokens:10,output_tokens:2}});
    if(url.includes('googleapis.com'))return Response.json({candidates:[{content:{parts:[{text}]}}],usageMetadata:{promptTokenCount:10,totalTokenCount:12}});
    return Response.json({choices:[{message:{content:text}}],usage:{prompt_tokens:10,completion_tokens:2,cost:.001}},
      {headers:{'x-litellm-response-cost':'0.002'}});
  }});
  const dir=await run(c,{factory});
  const r=await writeReport(dir);
  assert.equal(r.rows.length,12);assert.equal(calls,48);assert.equal(r.legal,48);
  for(const x of r.rows){
    assert.equal(x.inputTokens,40);assert.equal(x.outputTokens,8);assert.equal(x.legalRate,1);
    assert.equal(x.reportedUSD,x.route==='native'?null:x.route==='litellm'?.008:.004);
    assert.equal(x.combinedUSD,x.reportedUSD??x.estimateUSD);
  }
  assert.equal((await replay(dir)).games,12);
  for await (const row of readRows(dir,'actions.jsonl'))assert.equal(row.action.type,'end');
});
test('unknown provider usage or network errors halt subsequent calls, never assume free usage',async t=>{
  for(const failed of [false,true]){
    const c=fakeConfig(t);
    let calls=0;
    const dir=await run(c,{factory:()=>async()=>{
      calls++;if(failed)throw Object.assign(Error('SECRET'),{code:'timeout'});
      return {text:'bad',inputTokens:null,outputTokens:null,reportedUSD:null};
    }});
    assert.equal(calls,1);
    const r=await writeReport(dir);
    assert.equal(r.unknownCost,1);assert.equal(r.estimateUSD,null);assert.equal(r.legal,0);
    assert.doesNotMatch(readFileSync(join(dir,'actions.jsonl'),'utf8'),/SECRET/);
    assert.equal(readJSON(dir,'status.json').stopped,failed?'timeout':'missing_usage');
    assert.equal((await replay(dir)).games,1);
  }
});
test('whole-seed analysis excludes incomplete rotations, tracks ties and keeps paired comparisons',async()=>{
  const c=parseConfig(['mock','--models','gpt,claude','--routes','native,litellm','--seeds','1,2,3']);
  const games=[...schedule(c)].map(j=>({...j,initialHash:String(j.seed),
    status:j.seed===3 && j.route==='native' && !j.rotation?'round_limit':'finished',
    winners:j.seed===1?['gpt']:j.rotation?['gpt','claude']:['claude']}));
  const r=await summarize(c,games,[]);
  assert.equal(r.rows[0].gamesForWins,4);
  assert.equal(r.rows[0].winRate,.5);assert.equal(r.rows[0].shared,1);
  assert.equal(r.rows[1].winRate,.25);assert.equal(r.rows[2].gamesForWins,6);
  assert.deepEqual(r.paired.find(x=>x.left==='native/gpt' && x.right==='litellm/gpt').seeds,[1,2]);
  assert.equal(r.paired[0].winDifference,.25);
  assert.equal(interval([]),null);assert.deepEqual(interval([.25]),[0,1]);
  assert.equal(bootstrap([[1,2]]),null);
  assert.deepEqual(bootstrap([[1,2],[0,2]]),[0,.5]);
});
test('seed shuffling preserves common orders across routes, changing relative opponents between boards',()=>{
  const c=parseConfig(['mock','--shuffle-seats','--routes','all']);
  const jobs=[...schedule(c)];
  assert.deepEqual(jobs,[...schedule(c)]);
  const bases=[];
  for(const seed of c.seeds){
    const first=jobs.filter(j=>j.seed===seed && j.rotation===0);
    assert.equal(new Set(first.map(j=>j.seats.join(','))).size,1);
    const a=first[0].seats,i=a.indexOf('gpt');
    bases.push(a[(i+1)%a.length]);
    for(const m of c.models)
      assert.deepEqual(jobs.filter(j=>j.seed===seed && j.route==='native').map(j=>j.seats.indexOf(m.id)).sort(),[0,1,2,3]);
  }
  assert.ok(new Set(bases).size>1);
});
