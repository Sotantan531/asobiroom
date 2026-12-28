// Serialized into the authenticated DEV gateway. The only two statements
// read pre-existing public-site signals. No event or identity is returned.
export function discover(publicGames,clock=Date.now,edge=globalThis.caches){
  const host='https://asobiroom-dev.aza106302.workers.dev';
  const path='/dev/refresh/next/discovery/';
  const available=new Map(publicGames);
  const cacheName='asobi-dev-discovery-v1';
  const state=new Map();
  const settings={
    playing:{
      ttl:30000,expanded:90000,limit:150,span:90000,max:600,
      statement:`WITH recent AS (
          SELECT CASE WHEN playing!=1 THEN '' WHEN game='sector-09' THEN 'sector-01' ELSE game END title
          FROM dev_presence INDEXED BY dev_presence_seen WHERE seen>=? AND seen<? LIMIT ?
        )
        SELECT title game,count(*) samples,count(*) people FROM recent GROUP BY title`
    },
    repeat:{
      ttl:3600000,expanded:21600000,limit:8000,span:86400000,max:35000,
      statement:`WITH recent AS (
          SELECT CASE WHEN kind!='play' OR browser_id='' THEN ''
              WHEN game='sector-09' THEN 'sector-01' ELSE game END title,
            CASE WHEN kind='play' AND game!='' THEN browser_id ELSE '' END person
          FROM dev_usage_events INDEXED BY dev_usage_created WHERE created>=? AND created<? LIMIT ?
        ), totals AS (
          SELECT title,person,count(*) starts FROM recent GROUP BY title,person
        )
        SELECT title game,sum(starts) samples,count(*) people,sum(starts>=2) repeats FROM totals GROUP BY title`
    }
  };
  const headers={'Content-Type':'application/json; charset=utf-8','Cache-Control':'private, no-store',
    'X-Content-Type-Options':'nosniff','X-Robots-Tag':'noindex, nofollow, noarchive','X-Frame-Options':'DENY',
    'Referrer-Policy':'no-referrer','Content-Security-Policy':"default-src 'none'; frame-ancestors 'none'"};
  function safe(data,kind,now){
    if(data?.v!==1||data.kind!==kind||!Number.isSafeInteger(data.at)||data.at>now||
       ![settings[kind].ttl,settings[kind].expanded].includes(data.ttl)||data.at+data.ttl<=now||!Array.isArray(data.rows)||data.rows.length>available.size||
       !['complete','limited'].includes(data.coverage)||data.coverage==='limited'&&data.rows.length)return;
    const seen=new Set(),rows=[];
    for(const {game,people,repeats} of data.rows){
      if(!available.has(game)||seen.has(game)||!Number.isInteger(people)||
         people<(kind==='repeat'?10:3)||people>settings[kind].max||
         kind==='repeat'&&(!Number.isInteger(repeats)||repeats<0||repeats>people))return;
      seen.add(game);
      rows.push(kind==='repeat'?{game,people,repeats}:{game,people});
    }
    return {v:1,kind,at:data.at,ttl:data.ttl,coverage:data.coverage,rows};
  }
  async function read(db,kind,now){
    const {max,span,statement}=settings[kind];
    // The private named cache holds only non-identifying totals. It is
    // never populated from a caller-provided URL, body or request header.
    const key=host+'/__dev-internal/discovery-v1/'+kind;
    let cache;
    try{
      cache=await edge?.open(cacheName);
      const hit=await cache?.match(key);
      const data=hit&&safe(await hit.json(),kind,now);
      if(data)return data;
    }catch{}
    const {results}=await db.prepare(statement).bind(now-span,now,max+1).all();
    const n=results.reduce((sum,row)=>sum+row.samples,0);
    if(!Number.isSafeInteger(n)||n<0||n>max+1)throw Error('Invalid sample');
    // Never extrapolate truncated input. Skip titles with an incomplete
    // publication window, including titles whose date has not arrived.
    const partial=n>max;
    const rows=partial?[]:results.filter(r=>available.has(r.game)&&r.people>=(kind==='repeat'?10:3)&&
      (available.get(r.game)===null||available.get(r.game)<=now-span));
    if(kind==='playing')rows.sort((a,b)=>b.people-a.people||a.game.localeCompare(b.game));
    else rows.sort((a,b)=>b.repeats*a.people-a.repeats*b.people||b.people-a.people||a.game.localeCompare(b.game));
    const ttl=n>settings[kind].limit?settings[kind].expanded:settings[kind].ttl;
    const data=safe({v:1,kind,at:now,ttl,coverage:partial?'limited':'complete',rows},kind,now);
    if(!data)throw Error('Invalid totals');
    try{
      if(cache)await cache.put(key,Response.json(data,{headers:{'Cache-Control':'max-age='+ttl/1000}}));
    }catch{}
    return data;
  }
  function load(db,kind){
    const now=clock(),entry=state.get(kind);
    if(entry&&entry.at<=now&&now<entry.until)return entry.request;
    const current={at:now,until:now+settings[kind].ttl};
    current.request=read(db,kind,now).then(data=>{
      // A late cache hit always expires relative to its original sample.
      current.until=data.at+data.ttl;
      return data;
    }).catch(()=>{
      // A missing binding or exhausted database should not cause a retry storm.
      current.until=now+30000;
      return null;
    });
    state.set(kind,current);
    return current.request;
  }
  return async function query(req,env,u){
    const deny=status=>new Response(null,{status,headers});
    if(u.origin!==host||u.href!==req.url||u.search||!u.pathname.startsWith(path))return deny(404);
    const site=req.headers.get('Sec-Fetch-Site');
    if(site&&site!=='same-origin'||req.headers.get('Origin')&&req.headers.get('Origin')!==u.origin)return deny(403);
    const kind=u.pathname.slice(path.length);
    if(!Object.hasOwn(settings,kind))return deny(404);
    if(req.method==='HEAD')return deny(200);
    if(req.method!=='GET')return deny(405);
    const data=await load(env.DB,kind);
    return data?Response.json(data,{headers}):deny(503);
  };
}
