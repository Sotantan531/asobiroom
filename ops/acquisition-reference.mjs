// Frozen pre-change queries to check attribution, order and all response fields.
export async function reference(db, days, now) {
  const DAY = 86400000;
  const today = Math.floor((now+32400000)/DAY)*DAY-32400000;
  const lo = today - (days - 1) * DAY;
  const cte = `WITH window_pages AS (
    SELECT DISTINCT session_id FROM dev_telemetry
    WHERE kind='page' AND created>=? AND created<? AND session_id!=''
  ), ranked AS (
    SELECT t.session_id,t.source,t.game,t.created,
      ROW_NUMBER() OVER(PARTITION BY t.session_id ORDER BY t.created,t.id) rn
    FROM dev_telemetry t JOIN window_pages w USING(session_id)
    WHERE t.kind='page' AND t.created<?
  ), entries AS (
    SELECT session_id,source,game,created FROM ranked WHERE rn=1 AND created>=?
  ), plays AS (
    SELECT DISTINCT e.session_id,t.game FROM entries e JOIN dev_telemetry t
      ON t.session_id=e.session_id AND t.kind='start' AND t.created>=e.created AND t.created<?
  ) `;
  const run = async query => (await db.prepare(cte + query).bind(lo, now, now, lo, now).all()).results.map(row => ({ ...row }));
  const counts = 'COUNT(*) sessions,SUM(EXISTS(SELECT 1 FROM plays p WHERE p.session_id=e.session_id)) played';
  return {
    lo,
    sources: await run(`SELECT e.source,${counts} FROM entries e GROUP BY e.source ORDER BY sessions DESC`),
    landings: await run(`SELECT e.game,${counts} FROM entries e WHERE e.source='search' GROUP BY e.game ORDER BY sessions DESC`),
    played: await run(`SELECT p.game,COUNT(*) sessions FROM plays p JOIN entries e USING(session_id)
      WHERE e.source='search' GROUP BY p.game ORDER BY sessions DESC`),
    trend: await run(`SELECT date(e.created/1000,'unixepoch','+9 hours') day,${counts}
      FROM entries e WHERE e.source='search' GROUP BY day ORDER BY day`),
  };
}

