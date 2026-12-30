// DEV only: reuse existing read-only rollups. No migrations or writes.
// All time units are milliseconds. Ranges are [lo, hi); null hi is unbounded.
export const DAY=86400000,JST=32400000;
export const floorDay=t=>Math.floor((t+JST)/DAY)*DAY-JST;
const ceilDay=t=>Math.ceil((t+JST)/DAY)*DAY-JST;
const missingRollup=e=>/no such table: (?:main\.)?stats_(?:ready|counts)_v1\b/i.test(String(e));
export async function readReady(db,legacy,rollup) {
  try {
    const [state,data]=await db.batch([db.prepare('SELECT id FROM stats_ready_v1 WHERE id=1'),rollup()]);
    if(state.results.length) return data;
  } catch(e) { if(!missingRollup(e)) throw e; }
  return legacy();
}
function bucketSQL(col,grain){
 const t=col+"/1000,'unixepoch','+9 hours'";
 return grain==='hour'?"strftime('%Y-%m-%dT%H:00',"+t+")":grain==='day'?"date("+t+")":grain==='week'?"date("+t+",'weekday 0','-6 days')":"strftime('%Y-%m',"+t+")";
}
// Build a disjoint set of indexed edge and daily queries. Only calendar day
// buckets use rollups; hourly graphs must keep their exact source timestamps.
export function rangePieces(ranges,metrics) {
 const groups=new Map(),lifetime=[];
 function addCompact(r,l,h,raw){
   if(h!==null&&l>=h)return;
   const key=JSON.stringify([raw,r.grain??null,h===null]);
   if(!groups.has(key))groups.set(key,{raw,grain:r.grain??null,open:h===null,spans:[]});
   groups.get(key).spans.push([r.label??null,l,h]);
 }
 for(const r of ranges){
   const lo=r.lo,hi=r.hi??null;
   if(hi!==null&&hi<=lo)continue;
   if(r.lifetime){
     lifetime.push(r.label??null);continue;
   }
   if(r.grain==='hour'){addCompact(r,lo,hi,true);continue;}
   const first=ceilDay(lo),last=hi===null?null:floorDay(hi);
   if(last!==null&&first>=last){addCompact(r,lo,hi,true);continue;}
   addCompact(r,lo,first,true);addCompact(r,first,last,false);
   if(last!==null)addCompact(r,last,hi,true);
 }
 const parts=[],ctes=[],params=[],bodyParams=[];
 // D1 constrains the number of compound SELECT terms. Pack intervals of
 // identical grain/kind into VALUES CTEs and use indexed range joins.
 for(const [i,g] of [...groups.values()].entries()){
   const name='r'+i, time=g.raw?'e.created':'s.day';
   ctes.push(name+'(label,lo,hi) AS (VALUES '+g.spans.map(()=>'(?,?,?)').join(',')+')');
   params.push(...g.spans.flat());
   const k=g.grain?bucketSQL(time,g.grain):'r.label';
   const condition=time+'>=r.lo'+(g.open?'':' AND '+time+'<r.hi');
   parts.push(g.raw?
     `SELECT ${k} k,j.key metric,CAST(j.value AS INTEGER) n FROM ${name} r CROSS JOIN zero_events e CROSS JOIN json_each(e.delta_json) j WHERE ${condition}`:
     `SELECT ${k} k,s.metric,s.total n FROM ${name} r CROSS JOIN stats_counts_v1 s WHERE ${condition} AND s.day!=0`);
 }
 for(const label of lifetime){parts.push('SELECT ? k,metric,total n FROM stats_counts_v1 WHERE day=0');bodyParams.push(label);}
 if(!parts.length||!metrics.length)return {sql:'SELECT NULL k,NULL metric,0 n WHERE 0',params:[]};
 return {sql:(ctes.length?'WITH '+ctes.join(',')+' ':'')+'SELECT k,metric,SUM(n) n FROM ('+parts.join(' UNION ALL ')+') WHERE metric IN ('+metrics.map(()=>'?').join(',')+') GROUP BY k,metric',params:[...params,...bodyParams,...metrics]};
}
const supported=keys=>keys.every(k=>k==='site_visit'||k==='plays'||k.endsWith('_play'));
const prepared=(db,p)=>db.prepare(p.sql).bind(...p.params);
export function popularityPlan(now,metrics){
 const today=floorDay(now);
 const windows={today:[today,null],week:[now-7*DAY,null],month:[now-30*DAY,null],hours:[now-DAY,now],previous:[now-14*DAY,now-7*DAY]};
 const boundaries=[...new Set(Object.values(windows).flat().filter(x=>x!==null))].sort((a,b)=>a-b);
 const ranges=boundaries.map((lo,i)=>({lo,hi:boundaries[i+1]??null,label:'p'+i}));
 const labels=Object.fromEntries(ranges.map(r=>[r.label,Object.entries(windows).filter(([,w])=>r.lo>=w[0]&&(w[1]===null||(r.hi!==null&&r.hi<=w[1]))).map(([key])=>key)]));
 const p=rangePieces([...ranges,{lo:0,hi:null,label:'all_time',lifetime:true}],metrics);
 return {...p,labels};
}
export async function devPopularity(db,now,ids){
 const metrics=Object.keys(ids),today=floorDay(now),plan=popularityPlan(now,metrics);
 const old=()=>db.prepare("SELECT j.key metric,SUM(CASE WHEN e.created>=? AND e.created<? THEN CAST(j.value AS INTEGER) ELSE 0 END) hours,SUM(CASE WHEN e.created>=? AND e.created<? THEN CAST(j.value AS INTEGER) ELSE 0 END) previous,SUM(CASE WHEN e.created>=? THEN CAST(j.value AS INTEGER) ELSE 0 END) today,SUM(CASE WHEN e.created>=? THEN CAST(j.value AS INTEGER) ELSE 0 END) week,SUM(CASE WHEN e.created>=? THEN CAST(j.value AS INTEGER) ELSE 0 END) month,SUM(CAST(j.value AS INTEGER)) all_time FROM zero_events e,json_each(e.delta_json) j WHERE j.key IN ("+metrics.map(()=>'?').join(',')+") GROUP BY j.key").bind(now-DAY,now,now-14*DAY,now-7*DAY,today,now-7*DAY,now-30*DAY,...metrics).all();
 const {results}=await (supported(metrics)?readReady(db,old,()=>prepared(db,plan)):old());
 const byMetric=new Map();
 for(const row of results){
   if(!Object.hasOwn(row,'k')){byMetric.set(row.metric,row);continue;}
   let v=byMetric.get(row.metric);
   if(!v){v={};byMetric.set(row.metric,v);}
   for(const key of row.k==='all_time'?['all_time']:(plan.labels[row.k]||[]))v[key]=(v[key]||0)+Number(row.n||0);
 }
 const periods=Object.fromEntries(['today','week','month','all','hours','previous'].map(k=>[k,{games:Object.fromEntries(metrics.map(m=>[ids[m],Math.max(0,Number(byMetric.get(m)?.[k==='all'?'all_time':k])||0)]))}]));
 return {periods,at:now};
}
export async function countsRows(db,lo,hi,keys,grain,start,legacy){
 const ranges=grain?[{lo,hi:Math.min(hi,start),label:null},{lo:Math.max(lo,start),hi,grain}]:[{lo,hi,label:null}];
 return supported(keys)?readReady(db,legacy,()=>prepared(db,rangePieces(ranges,keys))):legacy();
}
export async function visitTotal(db,lo,hi=null){
 const old=()=>db.prepare("SELECT COALESCE(SUM(CAST(json_extract(delta_json,'$.site_visit') AS INTEGER)),0) n FROM zero_events WHERE created>=?"+(hi===null?'':' AND created<?')).bind(lo,...(hi===null?[]:[hi])).all();
 const {results}=await readReady(db,old,()=>prepared(db,rangePieces([{lo,hi,label:null,lifetime:lo===0&&hi===null}],['site_visit'])));
 return {n:Number(results[0]?.n||0)};
}
export async function gameTotals(db,lo,keys){
 if(!keys.length)return [];
 const old=()=>db.prepare("SELECT j.key k,SUM(CAST(j.value AS INTEGER)) n FROM zero_events e,json_each(e.delta_json) j WHERE e.created>=? AND j.key IN ("+keys.map(()=>'?').join(',')+") GROUP BY k").bind(lo,...keys).all();
 const {results}=await (supported(keys)?readReady(db,old,()=>prepared(db,rangePieces([{lo,hi:null,label:'total',lifetime:lo===0}],keys))):old());
 return results.map(r=>({k:r.metric??r.k,n:r.n}));
}
// Isolate-local, bounded, no cross-user response caching or persistent writes.
// Only aggregate reports may be stored; errors are never cached.
export function readCache({ttl=60000,max=16,clock=Date.now}={}){
 const cache=new Map(),flights=new Map();
 return async function get(key,load,{force=false}={}){
   const now=clock(),c=cache.get(key);
   if(!force&&c&&now>=c.at&&now-c.at<ttl&&floorDay(now)===floorDay(c.at))return c.value;
   const flightKey=JSON.stringify([key,floorDay(now)]);
   if(flights.has(flightKey))return flights.get(flightKey);
   if(flights.size>=max)return load();
   const promise=Promise.resolve().then(load).then(value=>{
     if(floorDay(clock())===floorDay(now)&&(!cache.has(key)||cache.get(key).at<=now)){
       cache.delete(key);cache.set(key,{at:now,value});
       while(cache.size>max)cache.delete(cache.keys().next().value);
     }
     return value;
   }).finally(()=>flights.delete(flightKey));
   flights.set(flightKey,promise);return promise;
 };
}
