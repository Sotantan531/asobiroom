// Apply to the *currently deployed* authenticated DEV modules, not a main snapshot.
export function patchOne(source,from,to,label){
 if(!source.includes(from)||source.indexOf(from)!==source.lastIndexOf(from))throw Error('Unexpected DEV source: '+label);
 return source.replace(from,to);
}
export function patchWorker(source){
 let s=source;
 const start=s.indexOf("if(p==='/dev/home-library/popularity'){");
 const end=s.indexOf("if(p==='/dev/control')",start);
 if(start<0||end<0)throw Error('Missing authenticated DEV popularity route');
 const route=s.slice(start,end);
 const ids=route.match(/const ids=(\{[^}]+\}),metrics=Object.keys\(ids\)/)?.[1];
 if(!ids||!route.includes('FROM zero_events e,json_each(e.delta_json)'))throw Error('Unexpected DEV popularity implementation');
 JSON.parse(ids);
 s=s.slice(0,start)+
  "if(p==='/dev/home-library/popularity'){if(req.method!=='GET')return new Response('Method not allowed',{status:405,headers});try{const ids="+ids+",now=Date.now();const data=await devPopularityCache('catalog',()=>devPopularity(env.DB,now,ids));return Response.json(data,{headers})}catch{return Response.json({error:'unavailable'},{status:503,headers})}}"+s.slice(end);
 s=patchOne(s,'let platformStats;','const devPopularityCache=readCache({ttl:60000,max:1});','popularity cache');
 return "import {devPopularity,readCache} from './dev-read-queries.mjs';\n"+s;
}
export function patchAnalytics(source){
 let s="import {countsRows,readCache} from './dev-read-queries.mjs';\n"+source;
 s=patchOne(s,'const {results}=await db.prepare(query).bind(...(chart?[window.start]:[]),lo,hi,...keys).all();',
  'const {results}=await countsRows(db,lo,hi,keys,chart?window.g:null,chart?window.start:null,()=>db.prepare(query).bind(...(chart?[window.start]:[]),lo,hi,...keys).all());','overview counts');
 s=patchOne(s,'export async function overview(req,env){',
 `const overviewCache=readCache({ttl:10000,max:16}),versionCache=readCache({ttl:5000,max:1}),liveCache=readCache({ttl:2000,max:1});
 export async function overview(req,env){
   // Manual navigation and refresh always recompute; simultaneous automatic
   // requests for identical filters share the aggregate response.
   if(req.method!=='GET'||req.headers.get('X-Asobi-Auto')!=='1')return overviewRender(req,env);
   const u=new URL(req.url); const key=u.pathname+u.search;
   if(key.length>2048)return overviewRender(req,env);
   try {
     const value=await overviewCache(key,async()=>{
       const r=await overviewRender(req,env);
       if(!r.ok){const e=new Error('overview failed');e.response=r;throw e;}
       return {body:await r.text(),status:r.status,headers:[...r.headers]};
     });
     return new Response(value.body,{status:value.status,headers:value.headers});
   }catch(e){return e.response||new Response('統計の取得に失敗しました。再読み込みしてください。',{status:500,headers:H});}
 }
 async function overviewRender(req,env){`,'overview route');
 s=patchOne(s,'return Response.json({version:await overviewVersion(env.DB)},{headers:H});','return Response.json({version:await versionCache("overview",()=>overviewVersion(env.DB),{force:req.headers.get("X-Asobi-Auto")!=="1"})},{headers:H});','version cache');
 // Real-time page retains 5 s cadence; only coalesce simultaneous auto reads.
 s=patchOne(s,'export async function live(req,env){',`export async function live(req,env){
   if(req.method!=='GET'||req.headers.get('X-Asobi-Auto')!=='1'||new URL(req.url).searchParams.get('check')==='overview')return liveRender(req,env);
   try{
     const value=await liveCache('live',async()=>{
       const r=await liveRender(req,env);
       if(!r.ok){const e=new Error('live failed');e.response=r;throw e;}
       return await r.json();
     });return Response.json(value,{headers:H});
   }catch(e){return e.response||Response.json({error:'unavailable'},{status:503,headers:H});}
 }
 async function liveRender(req,env){`,'live route');
 const repl=[
  ["fetch(mode==='overview'?'/dev/stats/live?check=overview':'/dev/stats/live',{cache:'no-store',credentials:'same-origin'})","fetch(mode==='overview'?'/dev/stats/live?check=overview':'/dev/stats/live',{cache:'no-store',credentials:'same-origin',headers:force?{}:{'X-Asobi-Auto':'1'}})"],
  ["else if(force||version!==v||Date.now()-last>60000)","else if(force||(Date.now()-last>=30000&&version!==v)||Date.now()-last>=60000)"],
  ["const response=await fetch(location.href,{cache:'no-store',credentials:'same-origin'});","const response=await fetch(location.href,{cache:'no-store',credentials:'same-origin',headers:force?{}:{'X-Asobi-Auto':'1'}});"],
  ["last=Date.now();}version=v;s.dataset.state","last=Date.now();version=v;}if(mode==='live')version=v;s.dataset.state"],
  ["setInterval(()=>refresh(),5000);","setInterval(()=>refresh(),mode==='overview'?15000:5000);"]
 ];
 for(const [a,b] of repl)s=patchOne(s,a,b,'auto refresh '+a.slice(0,45));
 return s;
}
export function patchControl(source){
 let s="import {visitTotal,gameTotals,readCache} from './dev-read-queries.mjs';\nconst heatCache=readCache({ttl:60000,max:8});\n"+source;
 s=patchOne(s,`one(db,"SELECT COALESCE(SUM(CAST(json_extract(delta_json,'$.site_visit') AS INTEGER)),0) n FROM zero_events WHERE created>=?",today)`,'visitTotal(db,today)','control today');
 s=patchOne(s,`q(db,"SELECT j.key k,SUM(CAST(j.value AS INTEGER)) n FROM zero_events e,json_each(e.delta_json) j WHERE e.created>=? AND j.key IN ("+keys.map(()=>'?').join(',')+") GROUP BY k",lo,...keys)`,'gameTotals(db,lo,keys)','control game counts');
 s=patchOne(s,'[heat,device,source,ret,avg,flow,compare]','[heat,device,source,ret,avg,flow]','unused compare result');
 const redundant=`,q(db,"SELECT CASE WHEN created>=? THEN '今日' WHEN created>=? THEN '昨日' WHEN created>=? THEN '前週同日' ELSE 'other' END period,SUM(CAST(json_extract(delta_json,'$.site_visit') AS INTEGER)) n FROM zero_events WHERE created>=? GROUP BY period",today,today-DAY,today-7*DAY,today-7*DAY)`;
 s=patchOne(s,redundant,'','unused compare query');
 const heat=`q(db,"SELECT strftime('%w',created/1000,'unixepoch','+9 hours') w,strftime('%H',created/1000,'unixepoch','+9 hours') h,SUM(CAST(json_extract(delta_json,'$.site_visit') AS INTEGER)) n FROM zero_events WHERE created>=? GROUP BY w,h",lo)`;
 s=patchOne(s,heat,`heatCache(String(lo),()=>${heat})`,'cache exact hourly heatmap');
 s=patchOne(s,"WITH firsts AS (SELECT browser_id,MIN(created) first FROM dev_usage_events GROUP BY browser_id),recent AS (SELECT DISTINCT browser_id FROM dev_usage_events WHERE created>=?) SELECT COUNT(*) total,SUM(firsts.first>=?) new FROM recent JOIN firsts USING(browser_id)","WITH firsts AS (SELECT browser_id,MIN(created) first FROM dev_usage_events GROUP BY browser_id HAVING MAX(created)>=?) SELECT COUNT(*) total,SUM(first>=?) new FROM firsts",'cohort single scan');
 const old=`const sql="SELECT COALESCE(SUM(CAST(json_extract(delta_json,'$.site_visit') AS INTEGER)),0) n FROM zero_events WHERE created>=? AND created<?";const [x,y]=await Promise.all([one(db,sql,a,b),one(db,sql,c,z)]);`;
 s=patchOne(s,old,'const [x,y]=await Promise.all([visitRange(a,b),visitRange(c,z)]);','control period comparison');
 s=patchOne(s,'const comparisons=await Promise.all','const visitFlights=new Map(); const visitRange=(a,b)=>{const k=a+":"+b;if(!visitFlights.has(k))visitFlights.set(k,visitTotal(db,a,b));return visitFlights.get(k);};\n const comparisons=await Promise.all','deduplicate comparison');
 s=patchOne(s,'色が濃いほど訪問回数が多い。JST。','色が濃いほど訪問回数が多い。JST。最大60秒間の集計結果を再利用します。','heatmap freshness');
 return s;
}
