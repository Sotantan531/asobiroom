// Isolated DEV handler, never imported by a public Worker. The owner must
// deliberately supply a separate identity DB and same-origin DEV endpoint.
import {authenticateIdentity, canonicalId, decorateAvatar} from './player-identity.mjs';

const MIN=60000, DAY=1440*MIN;
const detail = {
  state:[], refresh:[], create:[], rotate:[], settings:['requests','invites','activity','scores'],
  request:['code'], approve:['ref'], reject:['ref'], remove:['ref'],
  block:['ref'], unblock:['ref'], invite:['ref','game','room'], stamp:['ref','stamp'],
};
const codePattern=/^[0-9A-F]{20}$/;
const uuid=/^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i;
const key=()=>Array.from(crypto.getRandomValues(new Uint8Array(10)),n=>n.toString(16).padStart(2,'0')).join('').toUpperCase();
const response=(data,status=200)=>Response.json(data,{status,headers:{'Cache-Control':'private, no-store','X-Content-Type-Options':'nosniff'}});
const fail=(error,status=400)=>response({error},status);
const signed='EXISTS (SELECT 1 FROM player_sessions WHERE player_id=? AND session_hash=?)';
const names=/https?:|www\.|@|(?:\d[\s()-]?){9,}|死ね|しね|シネ|殺す|ころす|コロス|自殺しろ|killyourself|kys|fuck|nigg/iu;
export function visibleName(name) {
  const n=String(name||'').normalize('NFKC').trim();
  return n && n.length<=16 && !/[\p{Cc}\p{Cf}<>]/u.test(n) && !names.test(n.replace(/\s/g,''))?n:'非公開ユーザー';
}
function valid(d) {
  if(!d || typeof d.action!=='string' || !Object.hasOwn(detail,d.action))return false;
  if(typeof d.playerId!=='string'||!uuid.test(d.playerId)||typeof d.sessionToken!=='string'||!/^[a-f0-9]{64}$/.test(d.sessionToken))return false;
  const fields=detail[d.action];
  if(Object.keys(d).length!==fields.length+3 || !fields.every(k=>Object.hasOwn(d,k))) return false;
  if(fields.includes('ref') && (typeof d.ref!=='string'||!uuid.test(d.ref)))return false;
  if(d.action==='request') return typeof d.code==='string' && codePattern.test(d.code);
  if(d.action==='settings')return fields.every(k=>typeof d[k]==='boolean');
  if(d.action==='stamp')return Number.isInteger(d.stamp)&&d.stamp>=0&&d.stamp<6;
  if(d.action==='invite'){
    if(d.game==='grand-prix')return typeof d.room==='string' && /^[0-9]{6}$/.test(d.room);
    if(!['darts','kyudo','billiards'].includes(d.game) || typeof d.room!=='string')return false;
    return d.game==='kyudo'?/^[A-HJ-NP-Z2-9]{8}$/.test(d.room):/^[0-9A-F]{8}$/.test(d.room);
  }
  return true;
}
const relationRows=`
WITH mine AS (
  SELECT ref,state,actor,updated,hi peer FROM friend_pairs_v1 WHERE lo=?
  UNION ALL SELECT ref,state,actor,updated,lo FROM friend_pairs_v1 WHERE hi=?
)
SELECT m.ref,m.state,m.actor,m.updated,p.name,p.avatar,p.frame,p.role,
  f.invites,f.activity,f.seen,f.scores,
  r.game,r.room,r.expires room_end, t.stamp,t.expires stamp_end,
  b.score
FROM mine m
JOIN player_profiles p ON p.player_id=m.peer
JOIN friend_settings_v1 f ON f.owner=m.peer
LEFT JOIN friend_inbox_v1 r ON r.pair=m.ref AND r.receiver=? AND r.kind='room'
LEFT JOIN friend_inbox_v1 t ON t.pair=m.ref AND t.receiver=? AND t.kind='stamp'
LEFT JOIN sports_bests b ON b.board='bowling-standard-v1' AND b.player_id=m.peer AND f.scores=1 AND m.state='accepted'
WHERE ${signed} AND (m.state='accepted' OR (m.state='pending' AND m.updated>?) OR (m.state='blocked' AND m.actor=?))
ORDER BY m.updated DESC,m.ref`;
async function snapshot(db,owner,auth,now) {
  const prefs=await db.prepare(`SELECT code,requests,invites,activity,scores FROM friend_settings_v1 WHERE owner=? AND ${signed}`).bind(owner,...auth).first();
  if(!prefs)return response({version:1,enabled:false});
  const [rows,personal]=await db.batch([
    db.prepare(relationRows).bind(owner,owner,owner,owner,...auth,now-7*DAY,owner),
    db.prepare(`SELECT score FROM sports_bests WHERE board='bowling-standard-v1' AND player_id=? AND ${signed}`).bind(owner,...auth),
  ]);
  const people=rows.results.map(row=>{
    const status=row.state==='pending'?(row.actor===owner?'outgoing':'incoming'):row.state;
    const item={ref:row.ref,status,name:visibleName(row.name)};
    if(status==='blocked')return item;
    item.avatar=decorateAvatar(row.avatar+'|'+row.frame,row.role);
    if(status!=='accepted')return item;
    item.canInvite=!!row.invites;
    if(row.activity && row.seen>0 && row.seen>now-2*MIN)item.recentUntil=row.seen+2*MIN;
    if(prefs.scores && row.scores && row.score!=null)item.bowling=row.score;
    // A six-digit cross-game room has no individual game. Keep v1's
    // nullable game column and its CHECK for all single-game rooms.
    if(prefs.invites && row.room_end>now && (row.game || /^[0-9]{6}$/.test(row.room)))
      item.invite={game:row.game??'grand-prix',room:row.room,expires:row.room_end};
    if(prefs.invites && row.stamp_end>now)item.stamp={index:row.stamp,expires:row.stamp_end};
    return item;
  });
  return response({version:1,enabled:true,people,code:prefs.code,
    settings:Object.fromEntries(detail.settings.map(k=>[k,!!prefs[k]])),
    ...(prefs.scores && personal.results.length?{bowling:personal.results[0].score}:{})});
}

async function handle(db,d) {
  const env={DB:db};
  const id=await canonicalId(env,d.playerId);
  // Unlike initial player sync, a social endpoint must not create a profile
  // or bind an unclaimed legacy session. Authenticate only existing sessions.
  if(!await db.prepare('SELECT 1 FROM player_sessions WHERE player_id=?').bind(id).first())return fail('session',401);
  const identity=await authenticateIdentity(env,d.playerId,d.sessionToken);
  const me=identity.player_id, auth=[me,identity.sessionHash], now=Date.now();
  const run=(text,...args)=>db.prepare(text).bind(...args,...auth).run();
  const action=d.action;
  if(action==='state')return snapshot(db,me,auth,now);
  if(action==='refresh'){
    const pref=await db.prepare('SELECT activity,seen FROM friend_settings_v1 WHERE owner=?').bind(me).first();
    if(pref?.activity && pref.seen<=now-MIN)await run(`UPDATE friend_settings_v1 SET seen=? WHERE owner=? AND activity=1 AND seen<=? AND ${signed}`,now,me,now-MIN);
  } else if(action==='create'){
    await run(`INSERT OR IGNORE INTO friend_settings_v1(owner,code,requests) SELECT ?,?,1 WHERE ${signed}`,me,key());
  } else if(action==='settings'){
    await run(`UPDATE friend_settings_v1 SET requests=?,invites=?,activity=?,scores=?,seen=? WHERE owner=? AND ${signed}`,
      +d.requests,+d.invites,+d.activity,+d.scores,d.activity?now:0,me);
  } else if(['rotate','request','invite','stamp'].includes(action)){
    // A single guarded update throttles even invalid codes. The lookup result
    // never contains the recipient's profile unless a relationship exists.
    const windowMs=action==='request'||action==='rotate'?10000:5000;
    const claim=await run(`UPDATE friend_settings_v1 SET next_send=? WHERE owner=? AND next_send<=? AND ${signed}`,now+windowMs,me,now);
    if(!claim.meta.changes)return fail('slow_down',429);
    if(action==='rotate'){
      await run(`UPDATE friend_settings_v1 SET code=? WHERE owner=? AND ${signed}`,key(),me);
    } else if(action==='request'){
      // Ordered pair uniqueness handles duplicate, crossed and concurrent requests.
      // Rejection or removal prevents the rejected side from immediately retrying.
      const capacity=`(SELECT count(*) FROM friend_pairs_v1 WHERE (lo=f.owner OR hi=f.owner) AND (state='accepted' OR (state='pending' AND updated>?)))<80`;
      const free=`(SELECT count(*) FROM friend_pairs_v1 WHERE (lo=? OR hi=?) AND (state='accepted' OR (state='pending' AND updated>?)))<80`;
      const send=await run(`INSERT INTO friend_pairs_v1(lo,hi,ref,actor,state,updated)
        SELECT min(?,f.owner),max(?,f.owner),?,?,'pending',? FROM friend_settings_v1 f
        WHERE f.code=? AND f.requests=1 AND f.owner!=? AND ${capacity} AND ${free} AND ${signed}
        ON CONFLICT(lo,hi) DO UPDATE SET ref=excluded.ref,actor=excluded.actor,state='pending',updated=excluded.updated
        WHERE (state='rejected' AND updated<=excluded.updated-${DAY}) OR (state='pending' AND updated<=excluded.updated-${7*DAY})`,
        me,me,crypto.randomUUID(),me,now,d.code,me,now-7*DAY,me,me,now-7*DAY);
      if(!send.meta.changes)return fail('unavailable',409);
    } else {
      const room=action==='invite';
      const push=await run(`INSERT INTO friend_inbox_v1(pair,receiver,kind,game,room,stamp,expires)
        SELECT p.ref,f.owner,?,?,?,?,? FROM friend_pairs_v1 p JOIN friend_settings_v1 f ON f.owner=CASE WHEN p.lo=? THEN p.hi ELSE p.lo END
        WHERE p.ref=? AND ? IN (p.lo,p.hi) AND p.state='accepted' AND f.invites=1 AND ${signed}
        ON CONFLICT(pair,receiver,kind) DO UPDATE SET game=excluded.game,room=excluded.room,stamp=excluded.stamp,expires=excluded.expires`,
        room?'room':'stamp',d.game==='grand-prix'?null:d.game??null,d.room??null,d.stamp??null,now+(room?10:3)*MIN,me,d.ref,me);
      if(!push.meta.changes)return fail('unavailable',409);
    }
  } else {
    const rules={
      approve:["state='pending' AND actor!=?",'accepted'],
      reject:["state='pending' AND actor!=?",'rejected'],
      remove:["state='accepted' OR (state='pending' AND actor=?)",'rejected'],
      block:["state IN ('pending','accepted') AND ? IN (lo,hi)",'blocked'],
    };
    let changed;
    if(action==='unblock') changed=await run(`DELETE FROM friend_pairs_v1 WHERE ref=? AND state='blocked' AND actor=? AND ${signed}`,d.ref,me);
    else {
      const [check,next]=rules[action];
      changed=await run(`UPDATE friend_pairs_v1 SET actor=?,state=?,updated=? WHERE ref=? AND ? IN (lo,hi)
        AND (${check}) AND (state!='pending' OR updated>?) AND ${signed}`,me,next,now,d.ref,me,me,now-7*DAY);
    }
    if(!changed.meta.changes)return fail('unavailable',409);
  }
  return snapshot(db,me,auth,now);
}

// Same validated handler for the private service binding and local D1 fixture.
export async function friendsEndpoint(db,d){
  if(!valid(d))return fail('input');
  try{return await handle(db,d);}
  catch(e){return e.status===401?fail('session',401):fail('unavailable',503);}
}

// Bounded, indexed maintenance. Invoke from the isolated instance only.
// Expired items are never rendered, including before this job runs.
export async function cleanupFriends(db,now=Date.now()){
  return db.batch([
    ...[['pending',7],['rejected',1]].map(([state,days])=>db.prepare(`DELETE FROM friend_pairs_v1 WHERE ref IN
      (SELECT ref FROM friend_pairs_v1 WHERE state=? AND updated<=? ORDER BY updated LIMIT 100)`).bind(state,now-days*DAY)),
    db.prepare(`DELETE FROM friend_inbox_v1 WHERE (pair,receiver,kind) IN
      (SELECT pair,receiver,kind FROM friend_inbox_v1 WHERE expires<=? ORDER BY expires LIMIT 100)`).bind(now),
  ]);
}
function validOrigin(url){
  return ['localhost','127.0.0.1'].includes(url.hostname) || url.origin==='https://asobiroom-dev.aza106302.workers.dev';
}
export default {
  async scheduled(event,env){
    if(env.FRIENDS_DEV==='isolated-v1' && env.FRIENDS_DEV_DB && validOrigin(new URL(env.FRIENDS_ORIGIN)))await cleanupFriends(env.FRIENDS_DEV_DB);
  },
  async fetch(request,env){
    const url=new URL(request.url);
    if(url.pathname!=='/api/friends' || env.FRIENDS_DEV!=='isolated-v1' || !env.FRIENDS_DEV_DB || url.origin!==env.FRIENDS_ORIGIN ||
       !validOrigin(url))return fail('unavailable',404);
    if(request.method!=='POST' || request.headers.get('Origin')!==url.origin)return fail('origin',403);
    if(request.headers.get('content-type')?.split(';')[0] !=='application/json' || Number(request.headers.get('content-length'))>1024)return fail('input');
    let d;
    try{
      const data=new Uint8Array(1024);
      let size=0;
      const reader=request.body.getReader();
      while(true){
        const {done,value}=await reader.read();
        if(done)break;
        if(size+value.byteLength>data.length){void reader.cancel();return fail('input');}
        data.set(value,size);
        size+=value.byteLength;
      }
      d=JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data.subarray(0,size)));
    }catch{return fail('input');}
    return friendsEndpoint(env.FRIENDS_DEV_DB,d);
  }
};
