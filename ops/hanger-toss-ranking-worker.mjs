const SITE_ORIGINS=new Set(['https://asobiroom.net','https://www.asobiroom.net']);
// Deployment prepends const HTML = JSON.stringify(index.html). Bind D1 database as RANKS.

const json=(data,status=200)=>new Response(JSON.stringify(data),{status,headers:{'content-type':'application/json;charset=utf-8','cache-control':'no-store','x-content-type-options':'nosniff'}});
async function api(req,env,u){
 if(req.method==='GET'){
  const stage=u.searchParams.get('stage'),level=Number(u.searchParams.get('level')),kind=u.searchParams.get('kind');
  if(!(stage==='hanger'&&Number.isInteger(level)&&level>=0&&level<=10)||!['time','throws'].includes(kind))return json({error:'invalid parameters'},400);
  const table=kind==='throws'?'attempt_records':'records',order=kind==='throws'?'throws ASC,time_ms ASC':'time_ms ASC,throws ASC';
  const q=level===0?await env.RANKS.prepare('SELECT MAX(r.name) AS name,SUM(r.time_ms) AS time_ms,SUM(a.throws) AS throws,MAX(MAX(r.created_at,a.created_at)) AS created_at FROM records r JOIN attempt_records a ON a.player=r.player AND a.stage=r.stage AND a.level=r.level WHERE r.stage=? AND r.level BETWEEN 1 AND 10 GROUP BY r.player HAVING COUNT(DISTINCT r.level)=10 ORDER BY '+order+',created_at ASC LIMIT 50').bind(stage).all():await env.RANKS.prepare('SELECT name,time_ms,throws,created_at FROM '+table+' WHERE stage=? AND level=? ORDER BY '+order+',created_at ASC LIMIT 50').bind(stage,level).all();
  return json({records:q.results||[]});
 }
 if(req.method!=='POST')return json({error:'method not allowed'},405);
 if(!SITE_ORIGINS.has(req.headers.get('origin')))return json({error:'origin'},403);
 if(Number(req.headers.get('content-length')||0)>2048)return json({error:'size'},413);
 let b;try{const raw=await req.text();if(raw.length>2048)return json({error:'size'},413);b=JSON.parse(raw)}catch{return json({error:'invalid JSON'},400)}
 const name=typeof b.name==='string'?b.name.trim():'';
 if(!name||name.length>20||/[\u0000-\u001f\u007f]/.test(name)||typeof b.token!=='string'||!/^[0-9a-f-]{72}$/i.test(b.token)||!(b.stage==='hanger'&&[1,2,3,4,5,6,7,8,9,10].includes(b.level))||!Number.isInteger(b.time_ms)||b.time_ms<800||b.time_ms>3600000||!Number.isInteger(b.throws)||b.throws<1||b.throws>Math.floor(b.time_ms/140)+1)return json({error:'invalid record'},400);
 const hash=await crypto.subtle.digest('SHA-256',new TextEncoder().encode(b.token));const player=Array.from(new Uint8Array(hash),x=>x.toString(16).padStart(2,'0')).join('');
 const values=[player,b.stage,b.level,name,b.time_ms,b.throws,Date.now()];
 const stmt=(table,cond)=>env.RANKS.prepare('INSERT INTO '+table+'(player,stage,level,name,time_ms,throws,created_at) VALUES(?,?,?,?,?,?,?) ON CONFLICT(player,stage,level) DO UPDATE SET name=excluded.name,time_ms=excluded.time_ms,throws=excluded.throws,created_at=excluded.created_at WHERE '+cond).bind(...values);
 const updated=await env.RANKS.batch([stmt('records','excluded.time_ms<records.time_ms OR (excluded.time_ms=records.time_ms AND excluded.throws<records.throws)'),stmt('attempt_records','excluded.throws<attempt_records.throws OR (excluded.throws=attempt_records.throws AND excluded.time_ms<attempt_records.time_ms)')]);
 return json({ok:true,timeUpdated:(updated[0]?.meta?.changes||0)>0,throwsUpdated:(updated[1]?.meta?.changes||0)>0});
}
export default {async fetch(req,env){const origin=req.headers.get('origin'),allow=SITE_ORIGINS.has(origin),u=new URL(req.url);let res;try{if(u.pathname!=='/api/rankings')res=json({error:'not found'},404);else if(req.method==='OPTIONS'){res=new Response(null,{status:allow?204:403});}else if(origin&&!allow)res=json({error:'origin'},403);else res=await api(req,env,u)}catch(e){res=json({error:'server error'},500)}const headers=new Headers(res.headers);headers.set('Vary','Origin');if(allow){headers.set('Access-Control-Allow-Origin',origin);headers.set('Access-Control-Allow-Methods','GET, POST, OPTIONS');headers.set('Access-Control-Allow-Headers','Content-Type');headers.set('Access-Control-Max-Age','600')}return new Response(res.body,{status:res.status,headers})}};