// Bound privately to the authenticated preview. No D1, KV, public route,
// production API, user password, or browser session cookie in this Worker.
import {DurableObject} from 'cloudflare:workers';
import {proof,profileName,from,uuid,seedOK,periods,modes,activeLength,ticksToSeconds} from './score.mjs';

const game='sector-11';
const build=typeof __S11_BUILD__==='string'?__S11_BUILD__:'local';
const version='cathedral-v1';
const table=`
CREATE TABLE IF NOT EXISTS attempts(
  run TEXT PRIMARY KEY, actor TEXT NOT NULL, started INTEGER NOT NULL,
  seed INTEGER NOT NULL, outcome TEXT, ended INTEGER, ticks INTEGER,
  pieces INTEGER, records INTEGER, rooms INTEGER
) WITHOUT ROWID;
CREATE INDEX IF NOT EXISTS recent_attempts ON attempts(started);
CREATE INDEX IF NOT EXISTS by_player ON attempts(actor,started);
CREATE INDEX IF NOT EXISTS clears ON attempts(actor,ticks,ended) WHERE outcome='escape';
CREATE TABLE IF NOT EXISTS names(actor TEXT PRIMARY KEY, name TEXT NOT NULL) WITHOUT ROWID;`;
const modeStub=(env,level)=>env.SECTOR_TIMES.getByName(game+'/'+version+'/'+level);

// A timeline per difficulty. A repeated end message, an old tab or a lost
// response cannot award a second clear. The run itself is its dedup key.
export class CathedralTimes extends DurableObject {
  constructor(ctx,env){
    super(ctx,env);
    this.sql=ctx.storage.sql;
    ctx.blockConcurrencyWhile(async()=>{this.sql.exec(table);});
  }
  async submit(actor,data){
    if(!data||!uuid(actor)||!uuid(data.run)||!modes.includes(data.level))return 400;
    const now=Date.now(),sql=this.sql;
    const key=game+'/'+version+'/'+data.level;
    if(this.ctx.id.name!==key)return 400;
    const row=sql.exec('SELECT actor,seed,started,outcome FROM attempts WHERE run=?',data.run).toArray()[0];
    if(row&&actor!==row.actor)return 409;
    if(data.action==='start'){
      if(!seedOK(data.seed))return 400;
      if(row)return row.seed===data.seed?200:409;
      const n=sql.exec('SELECT COUNT(*) n FROM attempts WHERE actor=? AND started>?',actor,now-60000).one().n;
      if(n>=24)return 429;
      sql.exec('INSERT INTO attempts(run,actor,started,seed) VALUES(?,?,?,?)',data.run,actor,now,data.seed);
      return 201;
    }
    if(data.action!=='finish')return 400;
    if(!row)return 409;
    if(row.outcome)return row.outcome===data.outcome?200:409;
    if(!proof(data,now-row.started,data.level,row.seed))return 422;
    this.ctx.storage.transactionSync(()=>{
      sql.exec('UPDATE attempts SET ended=?,outcome=?,ticks=?,pieces=?,records=?,rooms=? WHERE run=? AND ended IS NULL',
        now,data.outcome,data.ticks,data.pieces,data.records,data.rooms,data.run);
      if(data.outcome==='escape'){
        const name=profileName(data.name);
        if(!name)sql.exec('DELETE FROM names WHERE actor=?',actor);
        else sql.exec('INSERT INTO names(actor,name) VALUES(?,?) ON CONFLICT(actor) DO UPDATE SET name=excluded.name',actor,name);
      }
    });
    return 200;
  }
  async hide(actor){
    if(uuid(actor))this.sql.exec('DELETE FROM names WHERE actor=?',actor);
  }
  async board(period='all'){
    if(!periods.includes(period))throw Error('Invalid ranking period');
    const sql=this.sql,now=Date.now(),begin=from(period,now);
    const results=sql.exec(`WITH best AS (
      SELECT actor,min(ticks) ticks FROM attempts
      WHERE outcome='escape' AND started>=? GROUP BY actor
    )
    SELECT COALESCE(n.name,'匿名') name, b.ticks, RANK() OVER(ORDER BY b.ticks) AS rank
    FROM best b LEFT JOIN names n ON b.actor=n.actor
    ORDER BY b.ticks, b.actor LIMIT 20`,begin).toArray().map(r=>({
      name:r.name,rank:r.rank,seconds:ticksToSeconds(r.ticks),
    }));
    const metrics=sql.exec(`SELECT COUNT(*) starts,COUNT(DISTINCT actor) players,
      COUNT(CASE WHEN outcome='escape' THEN 1 END) clears,
      COUNT(CASE WHEN outcome='caught' THEN 1 END) caught,
      COUNT(CASE WHEN outcome='abandon' OR (ended IS NULL AND started<?) THEN 1 END) abandoned,
      ROUND(COALESCE(AVG(ticks),0)/60,2) averageSeconds,
      MAX(ended) latest FROM attempts WHERE started>=?`,now-activeLength,begin).one();
    return {results,metrics,period};
  }
}

const response=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store'}});
const fail=status=>response({ok:false},status);
const supported=/^\/(?:[a-zA-Z0-9_.-]+\/)*[a-zA-Z0-9_.-]*$/;
async function bodyJSON(request){
  if(!/^application\/json(?:\s*;|$)/i.test(request.headers.get('content-type')||''))return null;
  if(Number(request.headers.get('content-length'))>3000)return null;
  const reader=request.body?.getReader();
  if(!reader)return null;
  const decoder=new TextDecoder();
  let text='',size=0;
  while(true){
    const {value,done}=await reader.read();
    if(done)break;
    size+=value.byteLength;
    if(size>3000){await reader.cancel();return null;}
    text+=decoder.decode(value,{stream:true});
  }
  try{return JSON.parse(text+decoder.decode());}catch{return null;}
}
// The assets binding may ignore Range. Resolve a single range for
// the small silent catalog clip in that case. Never buffer models here.
async function clip(request,file,headers){
  headers.set('Accept-Ranges','bytes');
  const buffer=request.method==='GET'&&request.headers.get('Range');
  const validator=request.headers.get('If-Range');
  const valid=!validator||(!validator.startsWith('W/')&&
    (validator===headers.get('ETag')||validator===headers.get('Last-Modified')));
  const match=valid&&buffer&&/^bytes=(\d*)-(\d*)$/i.exec(buffer.trim());
  if(!match||!(match[1]||match[2]))return new Response(file.body,{headers});
  const data=await file.arrayBuffer();
  const n=data.byteLength;
  const from=match[1]?Number(match[1]):Math.max(0,n-Number(match[2]));
  const end=match[1]&&match[2]?Math.min(n-1,Number(match[2])):n-1;
  headers.delete('Content-Length');
  if(from>=n||from>end){
    headers.set('Content-Range','bytes */'+n);
    return new Response(null,{status:416,headers});
  }
  headers.set('Content-Range','bytes '+from+'-'+end+'/'+n);
  return new Response(data.slice(from,end+1),{status:206,headers});
}
export default {
  async fetch(request,env){
    const url=new URL(request.url);
    const fn=url.pathname;
    if(url.origin!=='https://cathedral.invalid'||!supported.test(fn)||fn.includes('..'))return fail(404);
    if(fn.startsWith('/api/')){
      if(fn==='/api/rank'&&request.method==='GET'){
        const level=url.searchParams.get('level'),period=url.searchParams.get('period')||'all';
        if(!modes.includes(level)||!periods.includes(period))return fail(400);
        return response(await modeStub(env,level).board(period));
      }
      if(fn!=='/api/run'&&fn!=='/api/hide')return fail(404);
      const actor=request.headers.get('X-S11-Actor');
      if(request.method!=='POST'||!uuid(actor))return fail(403);
      const data=await bodyJSON(request);
      if(!data||typeof data!=='object')return fail(400);
      if(fn==='/api/hide'){
        if(data.action!=='hide')return fail(400);
        await Promise.all(modes.map(m=>modeStub(env,m).hide(actor)));
        return response({ok:true});
      }
      if(!modes.includes(data.level))return fail(400);
      const status=await modeStub(env,data.level).submit(actor,data);
      return response({ok:status===201||status===200},status);
    }
    if(!['GET','HEAD'].includes(request.method)||!env.ASSETS)return fail(404);
    if(fn.endsWith('.gz'))return fail(404);
    const target=new URL('https://cathedral.invalid'+fn);
    if(fn.endsWith('.glb'))target.pathname+='.gz';
    const headers=new Headers(request.headers);
    const video=fn==='/covers/clip.webm';
    // A weak or stale If-Range requires the whole current representation.
    if(fn.endsWith('.glb')||(video&&headers.has('If-Range')))headers.delete('Range');
    if(video)headers.delete('If-Range');
    const fileResponse=await env.ASSETS.fetch(target.href,{method:request.method,headers,redirect:'manual'});
    const output=new Headers(fileResponse.headers);
    output.set('X-Preview-Build',build);
    if(video&&fileResponse.status===200)return clip(request,fileResponse,output);
    return new Response(fileResponse.body,{headers:output,status:fileResponse.status});
  },
};
