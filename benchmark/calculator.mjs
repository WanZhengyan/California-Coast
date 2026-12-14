// A self-contained local report. Export only numeric rate data to the inline script.
import {writeFileSync} from 'node:fs';
import {rateFor} from './pricing.mjs';
import {routes} from './config.mjs';

const html = value => String(value).replaceAll('&','&amp;').replaceAll('<','&lt;')
  .replaceAll('>','&gt;').replaceAll('"','&quot;').replaceAll("'",'&#39;');
const routeNames={native:'原生 API',litellm:'LiteLLM',openrouter:'OpenRouter'};
const num=n=>n.toLocaleString('en-US');
const pct=x=>x==null?'—':(x*100).toFixed(2)+'%';
const usd=x=>x==null?'—':'$'+x.toFixed(5);

// This function runs in the browser. It has no transport or runtime dependencies.
function mount(rates) {
  const id=s=>document.getElementById(s);
  const inputs=[...document.querySelectorAll('input[type=number]')];
  const checks=[...document.querySelectorAll('input[type=checkbox]')];
  const n=x=>x.toLocaleString('en-US');
  const money=x=>x>0 && x<.00001?'<$0.00001':'$'+x.toLocaleString('en-US',{
    minimumFractionDigits:2,maximumFractionDigits:x<1?5:3
  });
  function paint(){
    const valid=inputs.every(i=>i.validity.valid);
    const [seeds,rounds,orders,input,output]=inputs.map(i=>i.valueAsNumber);
    const games=seeds*rates[0].length;
    const calls=games*rounds*orders;
    let sum=0, count=0;
    const totals=rates.map((list,i)=>{
      let subtotal=0;
      list.forEach(([inRate,outRate],j)=>{
        const cost=calls*(input*inRate+output*outRate)/1e6;
        id('cost'+i+'-'+j).textContent=valid?money(cost):'—';
        subtotal+=cost;
      });
      id('route'+i).textContent=valid?money(subtotal):'—';
      if(checks[i].checked){sum+=subtotal;count++}
      return subtotal;
    });
    totals.forEach((amount,i)=>{
      id('bar'+i).value=valid?amount/Math.max(...totals):0;
    });
    id('total').textContent=valid&&count?money(sum):'—';
    id('work').textContent=!valid?'请输入范围内的正整数。':!count?'请选择至少一条路线。':
      count+' 条路线 · '+n(games*count)+' 局 · '+n(calls*count*rates[0].length)+' 次请求';
  }
  document.addEventListener('input',paint);
  id('reset').addEventListener('click',()=>{
    inputs.forEach(i=>i.value=i.defaultValue);
    checks.forEach(i=>i.checked=i.defaultChecked);
    paint();
  });
  paint();
}

export function writeCalculator(file,config,report,plan) {
  const {models,forecast:f}=config;
  const choices=routes.filter(r=>models.every(m=>m[r]));
  const rates=choices.map(r=>models.map(m=>{
    const {input,output}=rateFor(m,r);
    return [Number(input),Number(output)];
  }));
  const inputs=[
    ['种子数量',config.seeds.length,100000],
    ['每局回合数',f.rounds,config.rounds],
    ['每席每回合请求',f.calls,config.turnLimit],
    ['每次输入 Token',f.input,1000000],
    ['每次输出 Token',f.output,config.maxOutputTokens]
  ];
  const mock=report.mode==='mock';
  const games=config.routes.map(r=>report.rows.find(x=>x.route===r));
  const finished=games.reduce((s,row)=>s+row.finished,0);
  const actual=games.reduce((s,row)=>s+row.gamesLogged,0);
  const faults=mock && config.faultEvery ? `每个席位每 ${Number(config.faultEvery)} 次尝试注入一次无效编号，检验重试流程。` : '';
  const names={gpt:'GPT',claude:'Claude',gemini:'Gemini',deepseek:'DeepSeek'};
  const modelName=id=>html(Object.hasOwn(names,id)?names[id]:id);
  const headings=choices.map(r=>'<th>'+routeNames[r]+'</th>').join('');
  const labels=choices.map((r,i)=>`<label class="card">
    <span><input type="checkbox" ${config.routes.includes(r)?'checked':''}> ${routeNames[r]}</span>
    <b id="route${i}">—</b><progress aria-label="${routeNames[r]} 相对开销" id="bar${i}" max="1" value="0"></progress></label>`).join('');
  const costs=models.map((m,j)=>`<tr><th>${modelName(m.id)}<small>${html(m.native)}</small></th>${choices.map((_,i)=>
    `<td><strong id="cost${i}-${j}">—</strong><small>${rates[i][j].join(' / ')}</small></td>`).join('')}</tr>`).join('');
  const results=report.rows.map(r=>`<tr><th>${modelName(r.model)}<small>${routeNames[r.route]}</small></th>
    <td>${num(r.attempts)}<small>${pct(r.legalRate)} 合法</small></td>
    <td>${r.wins} / ${r.gamesForWins}<small>${pct(r.winRate)}</small></td>
    <td>${r.winCI95?r.winCI95.map(pct).join(' – '):'—'}</td>
    <td>${num(r.inputTokens)}<small>${num(r.outputTokens)} 输出</small></td>
    <td>${usd(r.estimateUSD)}</td></tr>`).join('');
  const t=report.tariffComparison;
  const comparison=t ? `<section><h2>按模拟对局的请求量重新估算</h2>
<p>固定 ${routeNames[t.baseRoute]} 这组的 ${num(t.attempts)} 次决策和约 ${num(t.inputTokens)} 个输入 Token，分别套用三条路线的目录单价。每列代表一种输出长度。模拟未连接任何服务。</p>
<div class="scroll"><table><thead><tr><th>接入方式</th><th>按模拟输出</th><th>每次输出 ${t.outputPerCall} Token</th></tr></thead><tbody>
${t.projections.map(x=>`<tr><th>${routeNames[x.route]}</th><td>${usd(x.mockUSD)}</td><td>${usd(x.forecastUSD)}</td></tr>`).join('')}
</tbody></table></div></section>` : '';
  writeFileSync(file,`<!doctype html>
<html lang="zh-CN"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<meta http-equiv="Content-Security-Policy" content="default-src 'none'; style-src 'unsafe-inline'; script-src 'unsafe-inline'; base-uri 'none'; form-action 'none'">
<title>California Coast · Agent 评测预算</title>
<style>
*{box-sizing:border-box}body{margin:0;background:#f5f6f1;color:#153a3c;font:15px/1.6 system-ui,"PingFang SC",sans-serif;font-variant-numeric:tabular-nums}
main{max-width:1016px;padding:30px 24px 56px;margin:auto}header,.line{display:flex;justify-content:space-between;align-items:center;gap:12px}
header{font-size:12px;letter-spacing:.1em;font-weight:750;margin-bottom:18px}header span{letter-spacing:0;color:#496967}
.hero{background:#103b41;color:#fff;border-radius:18px;padding:24px 28px;display:flex;gap:20px;align-items:center;justify-content:space-between}
h1,h2,p{margin:0}h1{font-size:26px;letter-spacing:.03em}h2{font-size:19px}p,.sub{font-size:13px;color:#526867}p{margin-top:8px}.hero p{color:#c4e2dc}.hero b{display:block;font-size:clamp(28px,4vw,43px);line-height:1.25;color:#e7f9ad;overflow-wrap:anywhere}.hero aside{text-align:right}
section{background:white;border:1px solid #dce5de;border-radius:16px;padding:22px 26px;margin-top:16px}
button{background:none;border:1px solid #bccfc9;border-radius:8px;padding:6px 14px;color:#095956;font:inherit;font-size:13px;cursor:pointer}
button:hover,.card:hover{background:#eef9f4}input,button{accent-color:#087468}input:focus-visible,button:focus-visible{outline:3px solid #edab49}
.fields,.cards{display:grid;gap:12px;margin:16px 0}.fields{grid-template-columns:repeat(5,1fr)}label{font-size:13px;font-weight:600}
input[type=number]{display:block;font:inherit;font-size:17px;color:inherit;background:#f9fbf9;border:1px solid #cbdbd5;border-radius:8px;width:100%;margin-top:5px;padding:8px 10px}
input:invalid{border-color:#9f2f1c;background:#fff3ef}.cards{grid-template-columns:repeat(3,1fr)}
.card{padding:13px 16px;border:1px solid #d4dedb;border-radius:10px;cursor:pointer;min-width:0}.card:has(:checked){border-color:#589c92;background:#f0faf5}
.card span{display:flex;align-items:center;gap:6px}input[type=checkbox]{width:16px;height:16px;margin:0}
.card b{font-size:23px;display:block;overflow-wrap:anywhere;margin:4px 0 8px}progress{accent-color:#14796e;width:100%;height:6px;display:block}
.scroll{overflow:auto}table{border-collapse:collapse;width:100%;font-size:14px;white-space:nowrap}
th,td{padding:11px 10px;text-align:right;border-bottom:1px solid #e8eeea}th:first-child,td:first-child{text-align:left;padding-left:0}
th:last-child,td:last-child{padding-right:0}thead{font-size:13px;color:#566f6b}small{display:block;color:#526867;font-size:12px;font-weight:400}details{margin-top:10px}summary{color:#14695d;cursor:pointer;font-weight:600}
@media(max-width:740px){main{padding:16px 12px}header{font-size:10px;letter-spacing:.02em}.hero{display:block;padding:18px}.hero aside{text-align:left;margin-top:12px}section{padding:16px}.fields{grid-template-columns:repeat(2,1fr)}.cards{grid-template-columns:1fr;gap:8px}.card{display:grid;grid-template-columns:1fr 1fr;align-items:center;padding:8px 12px}.card b{font-size:18px;text-align:right;margin:0}.card progress{grid-column:span 2;margin-top:6px}table{font-size:13px}h1{font-size:23px}}
</style></head>
<body><main><header>CALIFORNIA COAST　/　AGENT BENCHMARK <span>离线计算 · USD</span></header>
<div class="hero"><div><h1>Agent 对战预算</h1><p id="work" aria-live="polite">${plan.games} 局 · ${num(plan.calls)} 次请求</p></div>
<aside><b id="total" aria-live="polite">${usd(plan.estimateUSD)}</b><p>所选路线合计估算</p></aside></div>
<p>${mock?'本次为离线模拟，所有席位共用同一策略，真实请求 0 次，实际收费 $0。':'下方是本次在线运行的记录。'}本页仅在本地计算，不会发起请求。</p>
<noscript>浏览器启用 JavaScript 后可调整预算。原始结果见下方表格。</noscript>
<section><div class="line"><h2>调整对战规模</h2><button id="reset" type="button">恢复初始值</button></div>
<p>每个种子轮换 ${models.length} 个席位，共 ${models.length} 局。勾选路线可加入合计，横条比较各路线的预计费用。</p>
<div class="fields">${inputs.map(([title,value,max])=>`<label>${title}<input type="number" min="1" max="${Number(max)}" required step="1" value="${Number(value)}" inputmode="numeric"></label>`).join('')}</div>
<div class="cards">${labels}</div>
<div class="scroll"><table><thead><tr><th>模型</th>${headings}</tr></thead><tbody>${costs}</tbody></table></div>
<p>粗体为各模型预计费用。下方小字依次为每百万输入和输出 Token 的美元单价。价格快照为 ${html(plan.priceDate)}。</p>
<p>${models.some(m=>m.id==='deepseek')?'DeepSeek 的原生 API 和 LiteLLM 按峰时价计算，OpenRouter 采用折扣快照。':''}LiteLLM 按所配上游计价。缓存、推理 Token、折扣和实际路由会影响账单。</p>
</section>
${comparison}
<section><h2>${mock?'离线模拟记录':'本次运行记录'}</h2><p>${html(config.rules)} · ${html(config.map)} · 已记录 ${actual} 局，正常结束 ${finished} 局。共 ${num(report.attempts)} 次尝试，${num(report.legal)} 次合法。按用量估算 ${usd(report.estimateUSD)}。</p>
<p>${mock?'模型名称仅用于匹配单价，模拟胜率不能用于模型排名。模拟 Token 按文本长度估计。':'用量缺失时仅统计已知 Token。实际金额以账单为准。'}${faults}上方参数不会改变本表。</p>
<div class="scroll"><table><thead><tr><th>标签 / 路线</th><th>尝试次数</th><th>独胜 / 纳入局数</th><th>胜率 95% 区间</th><th>输入 Token</th><th>估算 USD</th></tr></thead><tbody>${results}</tbody></table></div>
<p>仅完整轮换且全部结束的种子计入胜率。按独立种子计算 Hoeffding 区间，种子较少时区间较宽。合法率包含错误和重试，排除强制操作。</p>
<details><summary>计算方法与种子</summary><p>每条路线下，每个模型的请求次数等于种子数 × 席位数 × 每局回合数 × 每席每回合请求数。每次请求的费用为输入和输出 Token 数分别乘对应单价后相加，再除以一百万。</p>
<p>本次种子为 ${html(config.seeds.join('、'))}。回合上限为 ${Number(config.rounds)}，每席每回合最多 ${Number(config.turnLimit)} 次尝试，单次输出上限为 ${Number(config.maxOutputTokens)} Token。</p></details></section>
</main><script>(${mount.toString()})(${JSON.stringify(rates)})</script></body></html>\n`);
}
