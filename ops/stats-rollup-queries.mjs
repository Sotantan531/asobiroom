// Read readiness and derived data in one D1 snapshot. A correction to the logs
// must never race a separate readiness probe. No cross-request result cache.
export async function readStats(env, legacy, optimized) {
  if (env.STATS_ROLLUPS_V1 !== '1') return legacy().all();
  return guardedBatch(env.DB, 'SELECT id FROM stats_ready_v1 WHERE id=1', legacy, optimized);
}

async function guardedBatch(db, ready, legacy, optimized) {
  try {
    const [state, report] = await db.batch([
      db.prepare(ready), optimized(),
    ]);
    if (state.results.length) return report;
  } catch (error) {
    if (!/no such table: (?:main\.)?stats_(?:ready|counts|xp|records|records_state)_v1\b/i.test(String(error))) throw error;
  }
  return legacy().all();
}

export function activityQuery(db, since) {
  if (since === 0) return db.prepare('SELECT metric,total FROM stats_counts_v1 WHERE day=0');
  return db.prepare(`SELECT metric,SUM(total) total FROM stats_counts_v1
    WHERE day>=? AND day!=0 GROUP BY metric`).bind(since);
}

const DAY = 86400000;
function ceilJstDay(ms) {
  return Math.ceil((ms + 32400000) / DAY) * DAY - 32400000;
}

// The public 7/30-day windows roll down to the millisecond. The day table
// covers whole buckets only. Each partial first day needs one indexed slice.
export function popularityQuery(db, {today, week, month}) {
  const w = ceilJstDay(week), m = ceilJstDay(month);
  const edge = column => `SELECT j.key metric,0 today,
      ${column === 'week' ? 'CAST(j.value AS INTEGER),0' : '0,CAST(j.value AS INTEGER)'},0
    FROM zero_events e,json_each(e.delta_json) j WHERE e.created>=? AND e.created<?
      AND (j.key='plays' OR substr(j.key,-5)='_play')`;
  return db.prepare(`WITH pieces(metric,today,week,month,all_time) AS (
    SELECT metric,0,0,0,total FROM stats_counts_v1 WHERE day=0
    UNION ALL
    SELECT metric,CASE WHEN day>=? THEN total ELSE 0 END,
      CASE WHEN day>=? THEN total ELSE 0 END,total,0
    FROM stats_counts_v1 WHERE day>=? AND day!=0
    UNION ALL ${edge('week')}
    UNION ALL ${edge('month')}
  )
  SELECT metric,SUM(today) today,SUM(week) week,SUM(month) month,SUM(all_time) all_time
    FROM pieces GROUP BY metric`).bind(today,w,m,week,w,month,m);
}

// Resolve aliases at read time, including links created after an event.
// Keep the earliest event for ties and the current profile for display.
export function leaderboardQuery(db, since) {
  return db.prepare(`WITH by_player AS (
    SELECT player_id,SUM(xp) xp,MIN(first_at) first_at FROM stats_xp_v1
    WHERE day>=? GROUP BY player_id
  ), leaders AS (
    SELECT COALESCE(a.player_id,b.player_id) owner,b.player_id original,
           SUM(b.xp) xp,MIN(b.first_at) first_at
    FROM by_player b LEFT JOIN player_aliases a ON a.alias_id=b.player_id
    GROUP BY COALESCE(a.player_id,b.player_id)
    ORDER BY xp DESC,first_at,owner LIMIT 20
  )
  SELECT l.xp,COALESCE(p.name,(SELECT e.name FROM community_events e
      WHERE e.player_id=l.original ORDER BY e.created DESC,e.id DESC LIMIT 1)) name,
    COALESCE(p.avatar||'|'||p.frame,(SELECT e.avatar FROM community_events e
      WHERE e.player_id=l.original ORDER BY e.created DESC,e.id DESC LIMIT 1)) avatar,
    COALESCE(p.role,'player') role
  FROM leaders l LEFT JOIN player_profiles p ON p.player_id=l.owner
  ORDER BY l.xp DESC,l.first_at,l.owner`).bind(since === 0 ? -32400000 : since);
}


// A checkpoint avoids one write per question. On invalidation the scalar
// subquery returns NULL, so the index range is empty before legacy fallback.
export function readRecords(env, legacy) {
  if (env.STATS_RECORDS_V1 !== '1') return legacy().all();
  return guardedBatch(env.DB, 'SELECT id FROM stats_records_state_v1 WHERE id=1',
    legacy, () => env.DB.prepare(`WITH values_by_metric(metric,n) AS (
      SELECT metric,total FROM stats_records_v1
      UNION ALL
      SELECT j.key,CAST(j.value AS INTEGER)
      FROM zero_events e,json_each(e.delta_json) j
      WHERE e.created >= (SELECT cutoff FROM stats_records_state_v1 WHERE id=1)
    )
    SELECT metric,CASE WHEN metric='best' THEN MAX(n) ELSE SUM(n) END AS total
    FROM values_by_metric GROUP BY metric`));
}
