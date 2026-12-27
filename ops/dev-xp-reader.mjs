// Isolated DEV-only alternative for the weekly and monthly XP component.
// Use a separate instance per isolated binding. Never cache names or session data.
import {leaderboardQuery} from './stats-rollup-queries.mjs';
const DAY=86400000, TZ=9*3600000, MAX_TAIL=200;
const probe=`SELECT g.token,
  COALESCE((SELECT max(rowid) FROM community_events),0) AS head,
  COALESCE((SELECT max(day) FROM stats_xp_v1),0) AS lastDay
  FROM dev_xp_generation g JOIN stats_ready_v1 r ON g.id=r.id WHERE g.id=1`;

const display=`
SELECT l.owner,l.original,l.first_at,l.xp,
  COALESCE(p.name,(SELECT e.name FROM community_events e WHERE e.player_id=l.original
    ORDER BY e.created DESC,e.id DESC LIMIT 1)) name,
  COALESCE(p.avatar||'|'||p.frame,(SELECT e.avatar FROM community_events e WHERE e.player_id=l.original
    ORDER BY e.created DESC,e.id DESC LIMIT 1)) avatar,
  COALESCE(p.role,'player') role
FROM leaders l LEFT JOIN player_profiles p ON p.player_id=l.owner
ORDER BY l.xp DESC,l.first_at,l.owner`;

// Only the cold path reads the whole selected period. One grouped reduction
// also covers aliases; each alias must point to a real profile (foreign key).
const cold=`WITH leaders AS (
  SELECT coalesce(a.player_id,x.player_id) owner,x.player_id original,
    sum(x.xp) xp,min(x.first_at) first_at FROM stats_xp_v1 x
    LEFT JOIN player_aliases a ON a.alias_id=x.player_id
  WHERE x.day>=? GROUP BY coalesce(a.player_id,x.player_id)
  ORDER BY xp DESC,first_at,owner LIMIT 20
)${display}`;

// Under append-only, nonnegative XP and a fixed period, unchanged non-leaders
// cannot displace the old leaders. Recalculate every changed owner (including
// all its aliases) and compare with the unchanged part of the old top 20.
// CROSS JOIN pins lookup order so SQLite reaches the (day,player_id) PK
// using both columns instead of scanning every player in the period.
const incremental=`WITH RECURSIVE
  days(day) AS (SELECT ? UNION ALL SELECT day+${DAY} FROM days WHERE day<?),
  touched AS MATERIALIZED (
    SELECT DISTINCT COALESCE(a.player_id,e.player_id) owner
    FROM community_events e LEFT JOIN player_aliases a ON a.alias_id=e.player_id
    WHERE e.rowid>? AND e.rowid<=? AND e.created>=?
  ),
  identities AS (
    SELECT t.owner,t.owner original FROM touched t
    WHERE NOT EXISTS(SELECT 1 FROM player_aliases a WHERE a.alias_id=t.owner)
    UNION ALL
    SELECT t.owner,a.alias_id FROM touched t CROSS JOIN player_aliases a WHERE a.player_id=t.owner
  ),
  revised AS (
    SELECT i.owner,i.original,sum(x.xp) xp,min(x.first_at) first_at
    FROM identities i CROSS JOIN days d CROSS JOIN stats_xp_v1 x
    WHERE x.day=d.day AND x.player_id=i.original GROUP BY i.owner
  ),
  previous AS (
    SELECT json_extract(j.value,'$[0]') owner,coalesce(json_extract(j.value,'$[1]'),json_extract(j.value,'$[0]')) original,
      json_extract(j.value,'$[2]') xp,json_extract(j.value,'$[3]') first_at
    FROM json_each(?) j
    WHERE NOT EXISTS(SELECT 1 FROM touched t WHERE t.owner=json_extract(j.value,'$[0]'))
  ),
  leaders AS (
    SELECT * FROM previous UNION ALL SELECT * FROM revised ORDER BY xp DESC,first_at,owner LIMIT 20
  )${display}`;

export function devXPReader(db) {
  const cache=new Map();
  async function snapshot(period,now) {
    if (!['week','month','all'].includes(period) || !Number.isSafeInteger(now)) throw Error('Invalid XP period');
    const jst=new Date(now+TZ), today=Math.floor((now+TZ)/DAY)*DAY-TZ;
    const since=period==='week'?today-(jst.getUTCDay()+6)%7*DAY:
      period==='month'?Date.UTC(jst.getUTCFullYear(),jst.getUTCMonth(),1)-TZ:0;
    const prior=cache.get(period);
    const usable=prior && prior.since===since && prior.today<=today && prior.head<=Number.MAX_SAFE_INTEGER-MAX_TAIL;
    const run=statement=>db.batch([db.prepare(probe),statement]);
    const build=()=>run(period==='all'?leaderboardQuery(db,0):db.prepare(cold).bind(since));
    let [state,report]=usable
      ? await run(db.prepare(incremental).bind(since,today,prior.head,prior.head+MAX_TAIL,since,prior.snapshot))
      : await build();
    let mode=usable?'incremental':period==='all'?'unchanged':'cold';
    const valid=s=>s && Number.isSafeInteger(s.head) && s.head>=0 && typeof s.token==='string';
    const stale=s=>!valid(s) || s.token!==prior.token || s.head<prior.head ||
      s.head>prior.head+MAX_TAIL || s.lastDay>today;
    const measured=[state,report];
    if (usable && stale(state.results[0])) {
      // Never serve the partial candidate when the tail was truncated or
      // versions changed. Re-read state and result in the SAME second batch.
      [state,report]=await build();
      mode='rebuilt';
      measured.push(state,report);
    }
    const marker=state.results[0];
    if (!valid(marker)) {
      cache.clear();
      // Only the legacy reader may answer while rollups are invalid.
      return null;
    }
    if (period!=='all' && marker.lastDay<=today) {
      const snapshot=JSON.stringify(report.results.map(r=>[r.owner,r.original===r.owner?null:r.original,r.xp,r.first_at]));
      cache.set(period,{since,today,head:marker.head,token:marker.token,snapshot});
    } else cache.delete(period);
    return {
      mode,
      // Keep the usual ranking rows separate from DEV-only cost counters.
      results:report.results.map(({xp,name,avatar,role})=>({xp,name,avatar,role})),
      meta:measured.map(item=>item.meta??null)
    };
  }
  // At most one cold calculation at the start of a simultaneous wave.
  // Waiters still perform their own snapshot and profile lookup; no response
  // or personal details are shared between callers.
  const running=new Map();
  return async function read(period,now=Date.now()) {
    if (period==='all') return snapshot(period,now);
    const pending=running.get(period);
    if (pending) {
      await pending;
      return snapshot(period,now);
    }
    let release;
    running.set(period,new Promise(resolve=>{ release=resolve; }));
    try { return await snapshot(period,now); }
    finally { running.delete(period); release(); }
  };
}
