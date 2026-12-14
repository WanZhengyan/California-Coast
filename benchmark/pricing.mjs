export const usd = (rate, input, output) => input==null || output==null ? null
  : (rate.input*input+rate.output*output)/1e6;
export const rateFor = (model, route) => model.routeRates?.[route] ?? model;
export const money = n => Math.round(n*1e9)/1e9;

export function estimate(c) {
  const gamesPerRoute=c.models.length*c.seeds.length;
  const f=c.forecast;
  const calls=gamesPerRoute*f.rounds*f.calls;
  const hardCalls=gamesPerRoute*c.rounds*c.turnLimit;
  const rows=c.routes.flatMap(route=>c.models.map(m=>{
    const rate=rateFor(m,route);
    return {route,model:m.id,calls,inputTokens:calls*f.input,outputTokens:calls*f.output,
      estimateUSD:money(usd(rate,calls*f.input,calls*f.output)),
      heavyUSD:money(usd(rate,hardCalls*f.input,hardCalls*c.maxOutputTokens))};
  }));
  return {forecast:f,gamesPerRoute,rows,games:gamesPerRoute*c.routes.length,calls:calls*rows.length,
    maxRequests:hardCalls*rows.length,estimateUSD:money(rows.reduce((s,r)=>s+r.estimateUSD,0)),
    heavyUSD:money(rows.reduce((s,r)=>s+r.heavyUSD,0)),priceDate:c.priceDate};
}

export const promptBytes = ({system,user}) => Buffer.byteLength(system)+Buffer.byteLength(user);

// One outstanding call at a time across all routes. This is an admission
// estimate, not an invoice guarantee. Stop on unknown usage or a failed request.
export class Meter {
  calls=0; used=0; stopped=null;
  constructor(c){this.c=c}
  before(model,route,prompt){
    const c=this.c;
    if(c.mode!=='live')return;
    const rate=rateFor(model,route);
    const maxRate={input:Math.max(model.input,rate.input),output:Math.max(model.output,rate.output)};
    const reserve=usd(maxRate,promptBytes(prompt)+256,c.maxOutputTokens);
    if(!this.stopped && this.calls>=c.maxCalls)this.stopped='call_limit';
    if(!this.stopped && this.used+reserve>c.budgetUSD)this.stopped='budget_reserve';
    if(this.stopped)throw new Stop(this.stopped);
    this.calls++;
  }
  after(event){
    if(this.c.mode!=='live')return;
    this.used+=Math.max(event.reportedUSD??0,event.estimateUSD??0);
    if(event.error)this.stopped=event.error;
    else if(event.estimateUSD===null)this.stopped='missing_usage';
    else if(this.used>=this.c.budgetUSD)this.stopped='budget_reached';
  }
}
export class Stop extends Error {}

// Hold decision counts and input volume fixed to compare tariffs. Does not
// assume that different live agents would actually play the same game.
export function compareRates(c,rows) {
  const only=c.routes[0];
  const sample=rows.filter(r=>r.route===only);
  if(c.mode!=='mock'||!sample.length||sample.some(r=>!r.attempts||r.unknownUsage))return null;
  const projections=['native','litellm','openrouter'].filter(r=>c.models.every(m=>m[r])).map(route=>{
    let mockUSD=0,forecastUSD=0;
    for(const row of sample){
      const rate=rateFor(c.models.find(m=>m.id===row.model),route);
      mockUSD+=usd(rate,row.inputTokens,row.outputTokens);
      forecastUSD+=usd(rate,row.inputTokens,c.forecast.output*row.attempts);
    }
    return {route,mockUSD:money(mockUSD),forecastUSD:money(forecastUSD)};
  });
  return {baseRoute:only,attempts:sample.reduce((s,r)=>s+r.attempts,0),
    inputTokens:sample.reduce((s,r)=>s+r.inputTokens,0),outputPerCall:c.forecast.output,projections};
}
