// Private service binding behind the authenticated DEV portal. No routes,
// public preview, cookies, D1 credentials, external fetch or production IDs.
import { DurableObject } from 'cloudflare:workers';
import { identityEndpoint, SECRET_AVATARS, SECRET_FRAMES } from './player-identity.mjs';
import { friendsEndpoint, cleanupFriends, visibleName } from './friends-worker.mjs';
import { leaderboard, observeProgress } from './social-dev-leaderboard.mjs';
import accounts from './social-dev-schema.sql';
import relationships from './friends-schema.sql';

const portal = 'https://asobiroom-dev.aza106302.workers.dev';
const limits = {player:131072, friends:1024, leaderboard:1024};
const headers = {'Cache-Control':'private, no-store', 'X-Content-Type-Options':'nosniff', 'X-Robots-Tag':'noindex'};
const json = (data,status=200) => Response.json(data,{status,headers});
const fail = (status,error='input') => json({error},status);
const idOK = id => typeof id==='string' && /^[0-9a-f]{8}-(?:[0-9a-f]{4}-){3}[0-9a-f]{12}$/i.test(id);
const normalizeName = s => typeof s==='string' ? s.normalize('NFKC').trim() : '';
const nameOK = s => typeof s==='string' && visibleName(s)!=='非公開ユーザー';
const avatars = new Set(['🐣','🐈','🐳','🎯','💣','🦊','🤖','👑','🐶','🐰','🐼','🐸','🦋','🦄','🐙','🦈','🐧','🦖','🚀','🌙','⭐','🎮','👾','🐲',...SECRET_AVATARS.keys()]);
const frames = new Set(['classic','sunshine','ocean','cherry','mint','cosmic','neon','royal','rainbow','pixel',...SECRET_FRAMES.keys()]);
function avatarOK(packed) {
  const [icon,frame,...extra] = packed.split('|');
  return !extra.length && avatars.has(icon) && frames.has(frame);
}

async function readJSON(req,limit) {
  if (!req.body || Number(req.headers.get('Content-Length'))>limit) return;
  const reader=req.body.getReader();
  let n=0;
  const data=new Uint8Array(limit);
  for (;;) {
    const {done,value}=await reader.read();
    if (done) break;
    if (n+value.length>limit) { await reader.cancel(); return; }
    data.set(value,n);
    n+=value.length;
  }
  return JSON.parse(new TextDecoder('utf-8',{fatal:true}).decode(data.subarray(0,n)));
}

function validPlayer(d) {
  if (typeof d.sessionToken!=='string' || !/^[0-9a-f]{64}$/.test(d.sessionToken)) return false;
  const keys=Object.keys(d);
  if (d.action==='restore') return keys.length===3 && typeof d.key==='string';
  if (!idOK(d.playerId) || !['sync','rename','backup'].includes(d.action ?? 'sync')) return false;
  if (keys.some(k=>!['playerId','sessionToken','action','name','avatar','frame','progress'].includes(k))) return false;
  if (d.name!==undefined && typeof d.name!=='string') return false;
  if (d.avatar!==undefined && !avatars.has(d.avatar)) return false;
  if (d.frame!==undefined && !frames.has(d.frame)) return false;
  if (d.progress!==undefined && (!d.progress || typeof d.progress!=='object' || Array.isArray(d.progress))) return false;
  const score=d.progress?.journey?.best?.['bowling.score'];
  return score===undefined || (Number.isInteger(score) && score>=0 && score<=300);
}

export default {
  async fetch(req,env) {
    const url=new URL(req.url);
    const local=env.SOCIAL_LOCAL==='1' && ['127.0.0.1','localhost'].includes(url.hostname);
    const root=local ? url.origin+'/dev/platform/social/' : 'https://social.invalid/';
    const resource=Object.keys(limits).find(key=>url.href===root+key);
    if (!resource || req.method!=='POST' || req.headers.get('Origin')!==(local?url.origin:portal) ||
        req.headers.get('Content-Type')!=='application/json' || req.headers.has('Authorization') ||
        (!local && req.headers.has('Cookie'))) return fail(403,'origin');
    let data;
    try { data=await readJSON(req,limits[resource]); }
    catch { return fail(400); }
    if (!data || typeof data!=='object' || Array.isArray(data) ||
        (resource==='player' && !validPlayer(data))) return fail(400);
    // One coordination unit per private DEV group: names, backup keys and
    // bilateral relationships are unique within the same group.
    const group=env.SOCIAL_ROOM.getByName(local?'local:'+url.origin:'dev:'+portal);
    try {
      const result=await group.dispatch(resource,data);
      return json(result.body,result.status);
    } catch {
      // Never include SQLite details, request data or credentials in errors.
      return fail(503,'unavailable');
    }
  }
};

// Only the D1 operations required by identityEndpoint and friendsEndpoint.
// All SQL comes from local modules. Arguments always remain bound parameters.
function adapter(storage) {
  const sql=storage.sql;
  return {
    prepare(text) {
      let args=[];
      return {
        bind(...values) { args=values; return this; },
        first() { return sql.exec(text,...args).toArray()[0] ?? null; },
        run() {
          const cursor=sql.exec(text,...args);
          const results=cursor.toArray();
          return {results,meta:{changes:cursor.rowsWritten}};
        }
      };
    },
    batch(statements) {
      return storage.transactionSync(()=>statements.map(stmt=>stmt.run()));
    }
  };
}

const minute=60000, day=1440*minute;
export class SocialRoom extends DurableObject {
  constructor(ctx,env) {
    super(ctx,env);
    this.db=adapter(ctx.storage);
    this.sql=ctx.storage.sql;
    ctx.storage.transactionSync(()=>{
      this.sql.exec(accounts);
      this.sql.exec(relationships);
    });
  }

  // Alarms exist only while there is expiring data. An expiry is checked on
  // every read as well, including when an alarm is delayed or retried.
  async scheduleCleanup() {
    const pending=this.sql.exec("SELECT updated FROM friend_pairs_v1 WHERE state='pending' ORDER BY updated LIMIT 1").toArray()[0];
    const rejected=this.sql.exec("SELECT updated FROM friend_pairs_v1 WHERE state='rejected' ORDER BY updated LIMIT 1").toArray()[0];
    const message=this.sql.exec('SELECT expires FROM friend_inbox_v1 ORDER BY expires LIMIT 1').toArray()[0];
    const next=Math.min(pending ? pending.updated+7*day : Infinity,
      rejected ? rejected.updated+day : Infinity,message?.expires ?? Infinity);
    if (!Number.isFinite(next)) return;
    const scheduled=await this.ctx.storage.getAlarm();
    if (scheduled===null || scheduled>next) await this.ctx.storage.setAlarm(Math.max(Date.now()+1000,next));
  }

  async alarm() {
    await cleanupFriends(this.db);
    await this.scheduleCleanup();
  }

  async dispatch(resource,data) {
    let response;
    try {
      if (resource==='player') {
        response=await identityEndpoint({method:'POST'},{DB:this.db},{
          payload:()=>data, json, idOK, nameOK, normalizeName, avatarOK
        });
      } else if (resource==='leaderboard') {
        response=await leaderboard(this.db,this.ctx.storage,data);
      } else if (resource==='friends') {
        response=await friendsEndpoint(this.db,data);
        if (response.ok && ['request','reject','remove','invite','stamp'].includes(data.action))
          await this.scheduleCleanup();
      } else return {status:404,body:{error:'unavailable'}};
      const body=await response.json();
      if (response.ok && resource==='player' && (data.action??'sync')==='sync' && body.progress)
        observeProgress(this.ctx.storage,data.playerId,body.progress);
      return {status:response.status,body};
    } catch(e) {
      return e.status===401 ? {status:401,body:{error:'session_revoked'}} : {status:503,body:{error:'unavailable'}};
    }
  }
}
