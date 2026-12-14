import {readFileSync, writeFileSync, createReadStream} from 'node:fs';
import {createInterface} from 'node:readline';
import {join} from 'node:path';
import {seededRandom} from '../docs/opening.js';
import {money,compareRates} from './pricing.mjs';
import {writeCalculator} from './calculator.mjs';
import {writeJSON} from './run.mjs';

export const readJSON=(dir,file)=>JSON.parse(readFileSync(join(dir,file),'utf8'));
export async function* readRows(dir,file) {
  const lines=createInterface({input:createReadStream(join(dir,file),'utf8'), crlfDelay:Infinity});
  for await (const line of lines)if(line.trim())yield JSON.parse(line);
}
const sum=xs=>xs.reduce((s,x)=>s+x,0);
const mean=xs=>xs.length?sum(xs)/xs.length:null;
const quantile=(sorted,q)=>sorted.length?sorted[Math.max(0,Math.ceil(q*sorted.length)-1)]:null;
export function interval(values,low=0,high=1) {
  // Marginal two-sided Hoeffding bound on the mean of independent seed scores.
  if(!values.length)return null;
  const m=mean(values), radius=(high-low)*Math.sqrt(Math.log(40)/(2*values.length));
  return [Math.max(low,m-radius),Math.min(high,m+radius)];
}
export function bootstrap(pairs) {
  // Resample entire seed blocks. For a ratio, recompute both sums on each draw.
  if(pairs.length<2)return null;
  const random=seededRandom(20261214,'cluster-ci');
  const samples=[];
  for(let i=0;i<4000;i++){
    let num=0,den=0;
    for(let j=0;j<pairs.length;j++){
      const [n,d]=pairs[Math.floor(random()*pairs.length)];
      num+=n;den+=d;
    }
    if(!den)return null;
    samples.push(num/den);
  }
  samples.sort((a,b)=>a-b);
  return [quantile(samples,0.025),quantile(samples,0.975)];
}

export function blocks(c,games,route,model){
  const out=new Map();
  for(const seed of c.seeds){
    const set=games.filter(g=>g.route===route && g.seed===seed);
    if(set.length!==c.models.length || set.some(g=>g.status!=='finished'))continue;
    if(new Set(set.map(g=>g.seats.indexOf(model))).size!==set.length ||
        new Set(set.map(g=>g.initialHash)).size!==1)throw Error('Unbalanced block: '+seed);
    const wins=set.filter(g=>g.winners.length===1 && g.winners[0]===model).length;
    const shared=set.filter(g=>g.winners.length>1 && g.winners.includes(model)).length;
    out.set(seed,{wins,shared,rate:wins/set.length});
  }
  return out;
}

function counter(){
  return {attempts:0,legal:0,retries:0,forced:0,inputTokens:0,outputTokens:0,unknownUsage:0,
    estimateUSD:0,reportedUSD:0,reportedCount:0,combinedUSD:0,unknownCost:0,
    latencies:[],errors:{},versions:new Set(),upstreams:new Set(),bySeed:new Map()};
}
export function countEvent(a,e) {
  if(e.kind==='forced'){a.forced++;return}
  a.attempts++;
  if(e.retry)a.retries++;
  if(e.legal)a.legal++;
  if(e.error)a.errors[e.error]=(a.errors[e.error]??0)+1;
  if(e.inputTokens==null || e.outputTokens==null)a.unknownUsage++;
  a.inputTokens+=e.inputTokens??0;a.outputTokens+=e.outputTokens??0;
  a.estimateUSD+=e.estimateUSD??0;
  if(e.reportedUSD!=null){a.reportedCount++;a.reportedUSD+=e.reportedUSD}
  if(e.reportedUSD==null && e.estimateUSD==null)a.unknownCost++;
  a.combinedUSD+=e.reportedUSD??e.estimateUSD??0;
  if(e.latencyMs!=null)a.latencies.push(e.latencyMs);
  if(e.resolvedModel)a.versions.add(e.resolvedModel);
  if(e.upstream)a.upstreams.add(e.upstream);
  if(!a.bySeed.has(e.seed))a.bySeed.set(e.seed,[0,0]);
  const pair=a.bySeed.get(e.seed);
  pair[1]++;if(e.legal)pair[0]++;
}
function finishRow(c,route,model,games,a,b) {
  const {latencies,bySeed,versions,upstreams,...totals}=a;
  latencies.sort((x,y)=>x-y);
  const seeds=[...b.values()], rates=seeds.map(x=>x.rate);
  const counted=seeds.length*c.models.length;
  return {route,model,mode:c.mode,seedBlocks:seeds.length,gamesForWins:counted,
    gamesLogged:games.length,finished:games.filter(g=>g.status==='finished').length,
    wins:sum(seeds.map(x=>x.wins)),shared:sum(seeds.map(x=>x.shared)),
    winRate:mean(rates),winCI95:interval(rates),winBootstrap95:bootstrap(rates.map(v=>[v,1])),
    ...totals,legalRate:a.attempts?a.legal/a.attempts:null,legalBootstrap95:bootstrap([...bySeed.values()]),
    p50ms:quantile(latencies,.5),p95ms:quantile(latencies,.95),
    estimateUSD:a.unknownUsage?null:money(a.estimateUSD),
    reportedUSD:a.reportedCount?money(a.reportedUSD):null,
    combinedUSD:a.unknownCost?null:money(a.combinedUSD),knownSubtotalUSD:money(a.combinedUSD),
    versions:[...versions],upstreams:[...upstreams]};
}
export async function summarize(c,games,events){
  const counters=new Map(), balanced=new Map(), rows=[], paired=[];
  for(const r of c.routes)for(const {id} of c.models)counters.set(r+'/'+id,counter());
  for await (const e of events)countEvent(counters.get(e.route+'/'+e.model),e);
  for(const route of c.routes)for(const {id} of c.models){
    const key=route+'/'+id,b=blocks(c,games,route,id);
    balanced.set(key,b);
    rows.push(finishRow(c,route,id,games.filter(g=>g.route===route),counters.get(key),b));
  }
  for(const [i,a] of rows.entries())for(const b of rows.slice(i+1)){
    if(a.model!==b.model && a.route!==b.route)continue;
    const left=a.route+'/'+a.model,right=b.route+'/'+b.model;
    const x=balanced.get(left),y=balanced.get(right);
    const seeds=[...x.keys()].filter(k=>y.has(k));
    const diffs=seeds.map(k=>x.get(k).rate-y.get(k).rate);
    paired.push({left,right,seeds,winDifference:mean(diffs),ci95:interval(diffs,-1,1),
      bootstrap95:bootstrap(diffs.map(v=>[v,1]))});
  }
  return {mode:c.mode,rows,paired,tariffComparison:compareRates(c,rows),
    attempts:sum(rows.map(x=>x.attempts)),legal:sum(rows.map(x=>x.legal)),
    estimateUSD:rows.some(r=>r.unknownUsage)?null:money(sum(rows.map(r=>r.estimateUSD))),
    knownSubtotalUSD:money(sum(rows.map(r=>r.knownSubtotalUSD))),
    unknownCost:sum(rows.map(r=>r.unknownCost))};
}

const pct=n=>n==null?'—':(100*n).toFixed(2)+'%';
const dollars=n=>n==null?'—':'$'+n.toFixed(5);
const ci=v=>v?v.map(pct).join(' – '):'—';
export function markdown(c,games,report,status) {
  const mock=c.mode==='mock';
  const lines=['# California Coast · '+(mock?'离线对照实验':'模型评测'),'',
    mock?'所有席位使用同一个本地策略。模型名只是价格标签。实际模型请求 0 次，实际费用 $0。':'实测结果受供应商版本、路由和采样影响。金额按服务商返回值优先，缺失时按目录单价估算。',
    '',`地图 \`${c.map}\`，规则 \`${c.rules}\`，种子 ${c.seeds.join('、')}。每席每回合最多 ${c.turnLimit} 次尝试，每局最多 ${c.rounds} 回合。`,
    '',`原定 ${status.plannedGames} 局，记录 ${games.length} 局，其中 ${games.filter(g=>g.status==='finished').length} 局正常结束。`+
      (status.stopped?' 提前停止，原因 '+status.stopped+'。':''),
    '',`共 ${report.attempts} 次决策，${report.legal} 次被引擎接受。按目录单价估算 ${dollars(report.estimateUSD)}。费用未知的请求有 ${report.unknownCost} 次。`,
    '','| 路线 | 标签 | 独胜 / 纳入局数 | 胜率 | 95% 区间 | 合法率 | 强制操作 | 输入 / 输出 Token | 估算 USD | 返回金额 USD |',
    '|---|---|---:|---:|---:|---:|---:|---:|---:|---:|'];
  for(const r of report.rows)lines.push(`| ${r.route} | ${r.model} | ${r.wins} / ${r.gamesForWins} | ${pct(r.winRate)} | ${ci(r.winCI95)} | ${pct(r.legalRate)} | ${r.forced} | ${r.inputTokens} / ${r.outputTokens} | ${dollars(r.estimateUSD)} | ${dollars(r.reportedUSD)} |`);
  lines.push('','同一条路线下，只有所有席位轮换均正常结束的种子才计入胜率。共享胜利单列。区间按独立种子用 Hoeffding 界计算，种子少时会很宽。固定测试集上的数值是描述性结果。','',
    '合法率按全部决策尝试计算，含错误与重试，未计入强制操作。Token 栏在用量缺失时仅加总已知数，返回金额仅加总有报价的请求。详见 summary.json 中的 unknownUsage、reportedCount 和配对差值。','');
  if(mock)lines.push('模拟输入按提示词 UTF-8 字节数除以 3 向上取整再加 12，输出按字节数除以 3 向上取整。真实输出可能包含额外推理 Token。','');
  if(report.tariffComparison){
    const t=report.tariffComparison;
    lines.push('## 按同一批操作量比较价格','',
      `固定 ${t.baseRoute} 这组离线对局的 ${t.attempts} 次决策及约 ${t.inputTokens} 个输入 Token。第二种情景把每次输出改为 ${t.outputPerCall} 个 Token。所有金额均为假设值。`,'',
      '| 路线 | 按模拟输出 | 按预算输出 |','|---|---:|---:|');
    for(const x of t.projections)lines.push(`| ${x.route} | ${dollars(x.mockUSD)} | ${dollars(x.forecastUSD)} |`);
    lines.push('');
  }
  return lines.join('\n');
}
export async function writeReport(dir){
  const {config:c,plan}=readJSON(dir,'manifest.json'),status=readJSON(dir,'status.json');
  const games=[];
  for await(const g of readRows(dir,'games.jsonl'))games.push(g);
  const report=await summarize(c,games,readRows(dir,'actions.jsonl'));
  writeJSON(dir,'summary.json',report);
  const cols=['mode','route','model','seedBlocks','gamesForWins','finished','gamesLogged','wins','shared','winRate','winLo95','winHi95','attempts','legal','legalRate','legalBootLo95','legalBootHi95','retries','forced','inputTokens','outputTokens','unknownUsage','estimateUSD','reportedUSD','reportedCount','combinedUSD','unknownCost','p50ms','p95ms'];
  const csv=[cols.join(',')];
  for(const r of report.rows){
    const row={...r,winLo95:r.winCI95?.[0],winHi95:r.winCI95?.[1],legalBootLo95:r.legalBootstrap95?.[0],legalBootHi95:r.legalBootstrap95?.[1]};
    csv.push(cols.map(k=>row[k]??'').join(','));
  }
  writeFileSync(join(dir,'summary.csv'),csv.join('\n')+'\n');
  writeFileSync(join(dir,'report.md'),markdown(c,games,report,status));
  writeCalculator(join(dir,'budget.html'),c,report,plan);
  return report;
}
