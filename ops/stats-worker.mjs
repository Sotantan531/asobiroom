import {readStats,readRecords,activityQuery,popularityQuery,leaderboardQuery} from './stats-rollup-queries.mjs';
import {ensureIdentity,authenticateIdentity,identityEndpoint,decorateAvatar,SECRET_AVATARS,SECRET_FRAMES} from './player-identity.mjs';
import {sportsRanks} from './sports-ranks.mjs';
import {sushiRanks} from './ore-sushi/ranks.mjs';
// asobiroom.net の共有ゲーム記録 API (Cloudflare Workers + D1)
// ブラウザのプロフィール名でゲーム記録を自動集計。クリアはXPに残し、速報は開始のみ。
const SITE_ORIGINS = new Set(['https://asobiroom.net', 'https://www.asobiroom.net']);
const UUID = /^[a-f\d-]{36}$/i;
const NUMERIC = '(?:301|501|701|901|1101|1501)';
const BOARD = new RegExp('^(?:' + NUMERIC + '-(?:open|double|master)-(?:fat|split)|(?:cu|multi|jack|ladder)-(?:fat|split)|eagle|center|cr|cut|cc)$');
const DELTA_KEY = /^(?:plays|finished|wins|answered|correct|best|s[0-9]|q(?:[1-9]|[1-9][0-9]{1,2})\.(?:tries|right))$/;
const QUESTION_COUNT = 246;
const ACTIVITY_KEYS = Object.freeze({ 'ore-sushi': 'ore_sushi_play', yacht: 'yacht_play', 'otoshidama-gacha': 'otoshidama_gacha_play', 'new-year-jump': 'new_year_jump_play', 'gravity-crash': 'gravity_crash_play', shogi: 'shogi_play', reversi: 'reversi_play', 'hanger-toss': 'hanger_toss_play', 'choice-ten': 'choice_ten_play', kyudo: 'kyudo_play', visit: 'site_visit', darts: 'darts_play', 'dobon-quiz': 'dobon_play', 'sector-09': 'sector_play', 'sector-02': 'sector02_play', 'sector-03': 'sector03_play', billiards: 'billiards_play', bowling: 'bowling_play', 'crystal-pop': 'crystal_pop_play', 'homerun-impact': 'homerun_impact_play', gunman: 'gunman_play' });
// Shared game keys for validation and both rollups. Zero Dive submits its
// play count through /records. Sector 01 retains the legacy sector-09 wire ID.
const { visit: VISIT_METRIC, ...playKeys } = ACTIVITY_KEYS;
const GAME_METRICS = Object.freeze({ ...playKeys, 'zero-dive': 'plays' });
const GAMES = new Set(Object.keys(GAME_METRICS));
const PLAY_METRICS = Object.values(GAME_METRICS);
const METRIC_PARAMS = PLAY_METRICS.map(() => '?').join(',');
const AVATARS = new Set(['🐣', '🐈', '🐳', '🎯', '💣', '🦊', '🤖', '👑', '🐶', '🐰', '🐼', '🐸', '🦋', '🦄', '🐙', '🦈', '🐧', '🦖', '🚀', '🌙', '⭐', '🎮', '👾', '🐲',...SECRET_AVATARS.keys()]);
const FRAMES = new Set(['classic', 'sunshine', 'ocean', 'cherry', 'mint', 'cosmic', 'neon', 'royal', 'rainbow', 'pixel',...SECRET_FRAMES.keys()]);
const avatarOK = value => {
  if (typeof value !== 'string' || value.length > 32) return false;
  const [avatar, frame, ...unexpected] = value.split('|');
  return !unexpected.length && AVATARS.has(avatar) && (frame === undefined || FRAMES.has(frame));
};
const DAY_MS = 86400000;

function json(value, status = 200) {
  return Response.json(value, { status, headers: { 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff' } });
}
async function payload(request) {
  if (Number(request.headers.get('Content-Length') || 0) > 131072) return null;
  const source = await request.text();
  if (source.length > 131072) return null;
  try { return JSON.parse(source); } catch { return null; }
}
const normalizeName = value => typeof value === 'string' ? value.normalize('NFKC').trim() : '';
// 表示名は API 直叩きでも必ず確認する。既存の不適切な名前も公開時には伏せる。
const prohibitedName = /(?:https?:\/\/|www\.|[^\s@]+@[^\s@]+\.[^\s@]+|(?:\d[\s()-]?){9,}|死\s*ね|し\s*ね|シ\s*ネ|殺\s*す|こ\s*ろ\s*す|コ\s*ロ\s*ス|自殺\s*しろ|kill\s*yourself|\bkys\b|fuck|nigg)/iu;
const nameOK = value => {
  const name = normalizeName(value);
  return name.length > 0 && name.length <= 16 && !/[\p{Cc}\p{Cf}<>]/u.test(name) && !prohibitedName.test(name);
};
const visibleName = value => nameOK(value) ? normalizeName(value) : '非公開ユーザー';
const idOK = value => typeof value === 'string' && UUID.test(value);
const jstDayStart = timestamp => Math.floor((timestamp + 9 * 3600000) / DAY_MS) * DAY_MS - 9 * 3600000;

async function darts(request, env, url) {
  if (request.method === 'GET') {
    const board = url.searchParams.get('board') || '';
    if (!BOARD.test(board)) return json({ error: 'board' }, 400);
    const { results } = await env.DB.prepare(`SELECT COALESCE(p.name,r.name) name,r.score,COALESCE(p.role,'player') role FROM rankings r LEFT JOIN ranking_owners o ON o.record_id=r.id AND o.kind='darts' LEFT JOIN player_profiles p ON p.player_id=o.player_id WHERE r.board=? ORDER BY r.score DESC,r.created,r.id LIMIT 20`).bind(board).all();
    return json(results.map(row => ({ ...row, name: visibleName(row.name) })));
  }
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  const data = await payload(request);
  if (!data || !idOK(data.id) || !BOARD.test(data.board || '') || !nameOK(data.name) || !Number.isInteger(data.score)) return json({ error: 'input' }, 400);
  const { id, board, score } = data; const identity=await authenticateIdentity(env,idOK(data.playerId)?data.playerId:id,data.sessionToken,data.name,nameOK,true); const name=identity.name;
  const max = board === 'center' ? 14400 : board === 'eagle' ? 1200 : board.startsWith('multi') ? 2880 : board.startsWith('jack') ? 10000 : 3600;
  if (/^\d/.test(board) ? score >= 0 || score < -60 : board === 'cut' ? score > 0 || score < -3600 : score < 0 || score > max) return json({ error: 'score' }, 400);
  await env.DB.prepare('INSERT OR IGNORE INTO rankings(id,board,name,score,created) VALUES(?,?,?,?,?)').bind(id, board, normalizeName(name), score, Date.now()).run();
  await env.DB.prepare('INSERT OR IGNORE INTO ranking_owners(record_id,player_id,kind) VALUES(?,?,?)').bind(id,identity.player_id,'darts').run();
  return json({ saved: true });
}
async function dobon(request, env) {
  if (request.method === 'POST') {
    const data = await payload(request);
    if (!data || !idOK(data.id) || !Number.isInteger(data.question) || data.question < 0 || data.question >= QUESTION_COUNT || ![0, 1].includes(data.cleared)) return json({ error: 'input' }, 400);
    await env.DB.prepare('INSERT OR IGNORE INTO rounds(id,question,cleared) VALUES(?,?,?)').bind(data.id, data.question, data.cleared).run();
  } else if (request.method !== 'GET') return json({ error: 'method' }, 405);
  const { results } = await env.DB.prepare('SELECT question,count(*) AS total,sum(cleared) AS wins FROM rounds GROUP BY question').all();
  return json(results);
}
async function zeroRecords(request, env) {
  if (request.method === 'POST') {
    const batch = await payload(request);
    if (!Array.isArray(batch) || batch.length > 40 || batch.some(item => !item || !idOK(item.id) || !item.delta || typeof item.delta !== 'object' || Array.isArray(item.delta) || Object.keys(item.delta).length > 1000 || Object.entries(item.delta).some(([key, n]) => !DELTA_KEY.test(key) || !Number.isSafeInteger(n) || n < 0 || n > 1000000))) return json({ error: 'input' }, 400);
    if (batch.length) await env.DB.batch(batch.map(item => env.DB.prepare('INSERT OR IGNORE INTO zero_events(id,delta_json,created) VALUES(?,?,?)').bind(item.id, JSON.stringify(item.delta), Date.now())));
  } else if (request.method !== 'GET') return json({ error: 'method' }, 405);
  const { results } = await readRecords(env, () => env.DB.prepare("SELECT j.key AS metric, CASE WHEN j.key='best' THEN MAX(CAST(j.value AS INTEGER)) ELSE SUM(CAST(j.value AS INTEGER)) END AS total FROM zero_events AS e, json_each(e.delta_json) AS j GROUP BY j.key"));
  return json(Object.fromEntries(results.map(row => [row.metric, row.total])));
}
async function zeroRanking(request, env) {
  if (request.method === 'GET') {
    const { results } = await env.DB.prepare(`SELECT COALESCE(p.name,z.name) name,z.score,z.correct,COALESCE(p.role,'player') role FROM zero_scores z LEFT JOIN ranking_owners o ON o.record_id=z.id AND o.kind='zero-dive' LEFT JOIN player_profiles p ON p.player_id=o.player_id ORDER BY z.score DESC,z.created,z.id LIMIT 20`).all();
    return json(results.map(row => ({ ...row, name: visibleName(row.name) })));
  }
  if (request.method !== 'POST') return json({ error: 'method' }, 405);
  const data = await payload(request);
  if (!data || !idOK(data.id) || !nameOK(data.name) || !Number.isInteger(data.score) || !Number.isInteger(data.correct) || data.correct < 0 || data.correct > 10 || data.score !== data.correct * 100) return json({ error: 'input' }, 400);
  const identity=await authenticateIdentity(env,idOK(data.playerId)?data.playerId:data.id,data.sessionToken,data.name,nameOK,true);
  await env.DB.prepare('INSERT OR IGNORE INTO zero_scores(id,name,score,correct,created) VALUES(?,?,?,?,?)').bind(data.id, identity.name, data.score, data.correct, Date.now()).run();
  await env.DB.prepare('INSERT OR IGNORE INTO ranking_owners(record_id,player_id,kind) VALUES(?,?,?)').bind(data.id,identity.player_id,'zero-dive').run();
  return json({ saved: true });
}
async function activity(request, env) {
  if (request.method === 'POST') {
    const data = await payload(request);
    if (!data || !idOK(data.id) || !Object.hasOwn(ACTIVITY_KEYS, data.kind) || Object.keys(data).some(key => key !== 'id' && key !== 'kind')) return json({ error: 'input' }, 400);
    await env.DB.prepare('INSERT OR IGNORE INTO zero_events(id,delta_json,created) VALUES(?,?,?)')
      .bind(data.id, JSON.stringify({ [ACTIVITY_KEYS[data.kind]]: 1 }), Date.now()).run();
    return json({ saved: true });
  }
  if (request.method !== 'GET') return json({ error: 'method' }, 405);
  const period = new URL(request.url).searchParams.get('period') || 'all';
  if (!['day','week','month','all'].includes(period)) return json({error:'period'},400);
  const now = Date.now(), jst = new Date(now + 9 * 3600000), today = jstDayStart(now);
  const since = period === 'day' ? today : period === 'week' ? today - ((jst.getUTCDay()+6)%7)*DAY_MS : period === 'month' ? Date.UTC(jst.getUTCFullYear(),jst.getUTCMonth(),1)-9*3600000 : 0;
  const { results } = await readStats(env, () => env.DB.prepare(`SELECT j.key AS metric,SUM(CAST(j.value AS INTEGER)) AS total
    FROM zero_events e,json_each(e.delta_json) j
    WHERE e.created>=? AND j.key IN (${METRIC_PARAMS},?) GROUP BY j.key`)
    .bind(since, ...PLAY_METRICS, VISIT_METRIC), () => activityQuery(env.DB, since));
  const totals = Object.fromEntries(results.map(row => [row.metric, row.total]));
  const games = Object.fromEntries(Object.entries(GAME_METRICS).map(([id, key]) => [id, totals[key] || 0]));
  return json({ period, visits: totals[VISIT_METRIC] || 0, games });
}

// Catalog popularity: existing public API, synced with deployed Worker.
export async function popularity(request,env,now=Date.now()){
 if(request.method!=='GET')return json({error:'method'},405);
 const since={today:jstDayStart(now),week:now-7*DAY_MS,month:now-30*DAY_MS,all:0};
 const {results}=await readStats(env, () => env.DB.prepare(`SELECT j.key metric,
 SUM(CASE WHEN e.created>=? THEN CAST(j.value AS INTEGER) ELSE 0 END) today,
 SUM(CASE WHEN e.created>=? THEN CAST(j.value AS INTEGER) ELSE 0 END) week,
 SUM(CASE WHEN e.created>=? THEN CAST(j.value AS INTEGER) ELSE 0 END) month,
 SUM(CAST(j.value AS INTEGER)) all_time
 FROM zero_events e,json_each(e.delta_json) j
 WHERE j.key IN (${METRIC_PARAMS}) GROUP BY j.key`).bind(since.today,since.week,since.month,...PLAY_METRICS), () => popularityQuery(env.DB, since));
 const keys=Object.fromEntries(Object.entries(GAME_METRICS).map(([id,key])=>[id==='sector-09'?'sector-01':id,key]));
 const byMetric=new Map(results.map(row=>[row.metric,row]));
 const periods=Object.fromEntries(Object.entries(since).map(([period,start])=>[period,{since:start,games:Object.fromEntries(Object.entries(keys).map(([id,metric])=>[id,Math.max(0,Number(byMetric.get(metric)?.[period==='all'?'all_time':period])||0)]))}]));
 return json({generatedAt:now,timezone:'Asia/Tokyo',periods});
}

async function community(request, env, url) {
  if (request.method === 'POST') {
    const data = await payload(request);
    if (!data || typeof data !== 'object' || Array.isArray(data) || Object.keys(data).filter(k=>k!=='sessionToken').sort().join(',') !== 'action,avatar,game,id,name,playerId'
      || !idOK(data.id) || !idOK(data.playerId) || !nameOK(data.name) || !avatarOK(data.avatar)
      || !GAMES.has(data.game) || !['start', 'clear'].includes(data.action)) return json({ error: 'input' }, 400);
    const identity=await authenticateIdentity(env,data.playerId,data.sessionToken,data.name,nameOK,true); data.playerId=identity.player_id;data.name=identity.name;data.avatar=decorateAvatar(data.avatar,identity.role);
    const now = Date.now();
    const dayStart = jstDayStart(now);
    const existing=await env.DB.prepare('SELECT player_id,xp FROM community_events WHERE id=?').bind(data.id).first();
    if(existing)return existing.player_id===data.playerId?json({saved:true,xp:existing.xp,duplicate:true}):json({error:'event_conflict'},409);
    // The daily cap limits credited XP, never legitimate play-start feed entries.
    // A short global burst limit still protects the endpoint from request floods.
    const row=await env.DB.prepare("SELECT COUNT(*) AS total,SUM(CASE WHEN game=? THEN 1 ELSE 0 END) AS game_total FROM community_events WHERE player_id=? AND created>=? AND xp>0")
      .bind(data.game,data.playerId,dayStart).first();
    const burst=await env.DB.prepare('SELECT COUNT(*) AS n FROM community_events WHERE player_id=? AND created>?').bind(data.playerId,now-60000).first();
    if((burst?.n||0)>=120){const response=json({error:'rate_limit'},429);response.headers.set('Retry-After','60');return response;}
    const credited=(row?.total||0)<300&&(row?.game_total||0)<60;
    const xp=credited?(data.action==='start'?10:25):0;
    await env.DB.prepare('INSERT OR IGNORE INTO community_events(id,player_id,name,avatar,game,action,xp,created) VALUES(?,?,?,?,?,?,?,?)')
      .bind(data.id,data.playerId,normalizeName(data.name),data.avatar,data.game,data.action,xp,now).run();
    return json({saved:true,xp});
  }
  if (request.method !== 'GET') return json({ error: 'method' }, 405);
  const period = url.searchParams.get('period') || 'week';
  if (!['week', 'month', 'all'].includes(period)) return json({ error: 'period' }, 400);
  const now = Date.now();
  const japanNow = new Date(now + 9 * 3600000);
  const jstStart = jstDayStart(now);
  const weekStart = jstStart - ((japanNow.getUTCDay() + 6) % 7) * DAY_MS;
  const monthStart = Date.UTC(japanNow.getUTCFullYear(), japanNow.getUTCMonth(), 1) - 9 * 3600000;
  const since = period === 'all' ? 0 : period === 'month' ? monthStart : weekStart;
  const leaderboardSql = `SELECT SUM(c.xp) AS xp,
    COALESCE(p.name,(SELECT e.name FROM community_events e WHERE e.player_id=c.player_id ORDER BY e.created DESC,e.id DESC LIMIT 1)) AS name,
    COALESCE(p.avatar||'|'||p.frame,(SELECT e.avatar FROM community_events e WHERE e.player_id=c.player_id ORDER BY e.created DESC,e.id DESC LIMIT 1)) AS avatar,
    COALESCE(p.role,'player') AS role
    FROM community_events c LEFT JOIN player_aliases a ON a.alias_id=c.player_id LEFT JOIN player_profiles p ON p.player_id=COALESCE(a.player_id,c.player_id) WHERE c.created>=? GROUP BY COALESCE(a.player_id,c.player_id) ORDER BY xp DESC,MIN(c.created) ASC LIMIT 20`;
  // Existing callers still get the full response. Feed polls skip XP entirely.
  const feedOnly = url.searchParams.get('view') === 'feed';
  const [ranks, feed] = await Promise.all([
    feedOnly ? null : readStats(env, () => env.DB.prepare(leaderboardSql).bind(since), () => leaderboardQuery(env.DB, since)),
    env.DB.prepare("SELECT COALESCE(p.name,c.name) name,COALESCE(p.avatar||'|'||p.frame,c.avatar) avatar,COALESCE(p.role,'player') role,c.game,c.action,c.created FROM community_events c LEFT JOIN player_aliases a ON a.alias_id=c.player_id LEFT JOIN player_profiles p ON p.player_id=COALESCE(a.player_id,c.player_id) WHERE c.action='start' ORDER BY c.created DESC,c.id DESC LIMIT 12").all()
  ]);
  const visible = row => ({...row, name:visibleName(row.name), avatar:decorateAvatar(row.avatar,row.role)});
  return json({period, ...(feedOnly ? {} : {leaderboard:ranks.results.map(visible)}), feed:feed.results.map(visible)});
}


async function analyticsEvent(request,env){
 if(request.method!=='POST')return json({error:'method'},405);
 const d=await payload(request),now=Date.now(),uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 if(!d||!uuid.test(d.id||'')||!uuid.test(d.browserId||'')||!['visit','play'].includes(d.kind)||!Number.isSafeInteger(d.created)||d.created<now-7*DAY_MS||d.created>now+60000||Object.keys(d).some(k=>!['id','browserId','kind','game','created'].includes(k))||(d.kind==='play'?!GAMES.has(d.game):d.game!==''))return json({error:'input'},400);
 await env.DB.prepare('INSERT OR IGNORE INTO dev_usage_events(id,browser_id,kind,game,created,received) VALUES(?,?,?,?,?,?)').bind(d.id,d.browserId,d.kind,d.game,Math.min(d.created,now),now).run();
 return json({saved:true});
}
async function presenceEvent(request,env){
 if(request.method!=='POST')return json({error:'method'},405);
 const d=await payload(request),now=Date.now(),uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 if(!d||!uuid.test(d.browserId||'')||typeof d.game!=='string'||(d.game!==''&&!GAMES.has(d.game))||typeof d.playing!=='boolean'||(d.playing&&!d.game)||Object.keys(d).some(k=>!['browserId','game','playing'].includes(k)))return json({error:'input'},400);
 await env.DB.batch([env.DB.prepare('INSERT INTO dev_presence(browser_id,game,playing,seen) VALUES(?,?,?,?) ON CONFLICT(browser_id) DO UPDATE SET game=excluded.game,playing=excluded.playing,seen=excluded.seen').bind(d.browserId,d.game,d.playing?1:0,now),env.DB.prepare('DELETE FROM dev_presence WHERE seen<?').bind(now-86400000)]);
 return json({saved:true});
}


async function devTelemetry(request,env){
 if(request.method!=='POST')return json({error:'method'},405);
 if(Number(request.headers.get('Content-Length')||0)>4096)return json({error:'size'},413);
 let d;try{const raw=await request.text();if(raw.length>4096)return json({error:'size'},413);d=JSON.parse(raw);}catch{return json({error:'input'},400);}
 const uuid=/^[0-9a-f]{8}-[0-9a-f]{4}-4[0-9a-f]{3}-[89ab][0-9a-f]{3}-[0-9a-f]{12}$/i;
 const now=Date.now(),games=g=>typeof g==='string'&&(g===''||GAMES.has(g));
 if(!d||!uuid.test(d.id||'')||!games(d.game))return json({error:'input'},400);
 if(d.kind==='feedback'){
  if(!['bug','idea','other'].includes(d.category)||typeof d.message!=='string'||!d.message.trim()||d.message.length>600)return json({error:'input'},400);
  const r=await env.DB.prepare("INSERT OR IGNORE INTO dev_feedback(id,game,category,message,status,created) SELECT ?,?,?,?,'new',? WHERE (SELECT COUNT(*) FROM dev_feedback WHERE created>?)<20").bind(d.id,d.game,d.category,d.message.trim(),now,now-60000).run();
  return r.meta.changes?json({saved:true}):json({error:'limit'},429);
 }
 const kinds=['page','duration','start','clear','play_duration','error','experiment'];
 if(!uuid.test(d.browserId||'')||!uuid.test(d.sessionId||'')||!kinds.includes(d.kind))return json({error:'input'},400);
 const device=['mobile','desktop','tablet','unknown'].includes(d.device)?d.device:'unknown',source=['direct','internal','search','social','other'].includes(d.source)?d.source:'other';
 let detail='';
 if(d.kind==='error'){if(!['script','resource','promise','api','api_http'].includes(d.detail))return json({error:'input'},400);detail=d.detail;}
 if(d.kind==='experiment'){if(!['A','B'].includes(d.detail))return json({error:'input'},400);detail=d.detail;}
 const v=['duration','play_duration'].includes(d.kind)?Math.max(0,Math.min(1800,Math.floor(Number(d.value)||0))):0;
 const r=await env.DB.prepare("INSERT OR IGNORE INTO dev_telemetry(id,browser_id,session_id,kind,game,device,source,value,detail,created) SELECT ?,?,?,?,?,?,?,?,?,? WHERE (SELECT COUNT(*) FROM dev_telemetry WHERE created>?)<600").bind(d.id,d.browserId,d.sessionId,d.kind,d.game,device,source,v,detail,now,now-60000).run();
 return r.meta.changes?json({saved:true}):json({error:'limit'},429);
}

export default {
  async fetch(request, env) {
    const origin = request.headers.get('Origin');
    if (origin && !SITE_ORIGINS.has(origin)) return json({ error: 'origin' }, 403);
    if (request.method !== 'GET' && !SITE_ORIGINS.has(origin)) return json({ error: 'origin' }, 403);
    const cors = { 'Access-Control-Allow-Origin': origin || 'https://asobiroom.net', 'Access-Control-Allow-Methods': 'GET,POST,OPTIONS', 'Access-Control-Allow-Headers': 'Content-Type', 'Vary': 'Origin' };
    if (request.method === 'OPTIONS') return new Response(null, { status: 204, headers: cors });
    if (!env.DB) return new Response('D1 binding is missing', { status: 503, headers: cors });
    const url = new URL(request.url);
    try {
      const response = url.pathname === '/api/player' ? await identityEndpoint(request,env,{json,payload,idOK,nameOK,normalizeName,avatarOK})
        : url.pathname === '/api/ore-sushi' || url.pathname === '/api/ore-sushi/start' ? await sushiRanks(request,env,url,{json,idOK,nameOK,visibleName,authenticateIdentity})
        : url.pathname === '/api/sports-ranks' ? await sportsRanks(request,env,url,{json,payload,idOK,nameOK,visibleName,normalizeName,ensureIdentity:authenticateIdentity})
        : url.pathname === '/api/ranks' ? await darts(request, env, url)
        : url.pathname === '/api/stats' ? await dobon(request, env)
        : url.pathname === '/api/records' ? await zeroRecords(request, env)
        : url.pathname === '/api/zero-ranking' ? await zeroRanking(request, env)
        : url.pathname === '/api/dev-telemetry' ? await devTelemetry(request,env)
        : url.pathname === '/api/presence' ? await presenceEvent(request,env)
        : url.pathname === '/api/analytics-event' ? await analyticsEvent(request,env)
        : url.pathname === '/api/activity' ? await activity(request, env)
        : url.pathname === '/api/popularity' ? await popularity(request, env)
        : url.pathname === '/api/community' ? await community(request, env, url)
        : json({ error: 'not_found' }, 404);
      const headers = new Headers(response.headers);
      for (const [key, value] of Object.entries(cors)) headers.set(key, value);
      return new Response(response.body, { status: response.status, headers });
    } catch (error) {
      console.error(JSON.stringify({ message: 'asobiroom stats request failed', path: url.pathname, error: error instanceof Error ? error.message : String(error) }));
      const status=error?.status===401?401:500;const response=json({error:status===401?'session_revoked':'server'},status);
      const headers = new Headers(response.headers);
      for (const [key, value] of Object.entries(cors)) headers.set(key, value);
      return new Response(response.body,{status,headers});
    }
  }
};
