// Called behind the authenticated DEV gateway, with an isolated DEV D1 binding.
// An opaque device UUID groups results. Never pass production profile tokens
// into the preview. As with sports-ranks, verify the submitted turn history.
const BOARD = /^(solo|coop|battle|endless)-(choice|voice|keyboard|kana)-(5|8|12|20)(?:-2200)?$/;
const UUID = /^[a-f0-9]{8}-[a-f0-9]{4}-4[a-f0-9]{3}-[89ab][a-f0-9]{3}-[a-f0-9]{12}$/i;
const matches = (re, x) => typeof x === 'string' && re.test(x);
const DAY = 86400000;
const MAX_BYTES = 16384;

// Match the shared stats worker's public-name rules without importing its
// production-only routes and dependencies into a preview service.
const prohibited = /(?:https?:\/\/|www\.|[^\s@]+@[^\s@]+\.[^\s@]+|(?:\d[\s()-]?){9,}|死\s*ね|し\s*ね|シ\s*ネ|殺\s*す|こ\s*ろ\s*す|コ\s*ロ\s*ス|自殺\s*しろ|kill\s*yourself|\bkys\b|fuck|nigg)/iu;
function publicName(value) {
  const name = typeof value === 'string' ? value.normalize('NFKC').trim() : '';
  return name.length <= 16 && !/[\p{Cc}\p{Cf}<>]/u.test(name) && !prohibited.test(name) ? name : '';
}

function json(value, status = 200) {
  return Response.json(value, { status, headers: {
    'Cache-Control': 'private, no-store', 'X-Content-Type-Options': 'nosniff',
    'X-Robots-Tag': 'noindex, nofollow',
  } });
}

function validResult(d) {
  const { history, durationMs, clearMs } = d;
  const endless = d.board.startsWith('endless-');
  const riseMs = d.board.endsWith('-2200') ? 2200 : 790;
  if (!Array.isArray(history) || history.length < 1 || history.length > 4096 ||
      !Number.isSafeInteger(durationMs) || durationMs < 0 || durationMs > DAY) return false;
  let final = 1, peak = 1, correct = 0, travelMs = 0;
  for (let i = 0; i < history.length; i++) {
    const bit = history[i];
    if (bit !== 0 && bit !== 1 || (!endless && final === 11)) return false;
    // Lower bound from run.js, excluding the last movement. The 60 s buzzer
    // can occur during the last ascent or fall, after the answer was accepted.
    if (i + 1 < history.length) {
      travelMs += bit ? riseMs : final === 1 ? 440 : 700 + 200 * Math.min(8, final - 2)
        + 290 * Math.sqrt(Math.max(0, final - 10));
    }
    final = bit ? final + 1 : 1;
    correct += bit;
    peak = Math.max(peak, final);
  }
  if (durationMs < Math.round(travelMs) || d.final !== final || d.best !== peak ||
      d.correct !== correct || d.wrong !== history.length - correct) return false;
  if (endless) return clearMs === null;
  if (final === 11) return clearMs === durationMs && durationMs <= 60000;
  return clearMs === null && durationMs === 60000;
}

async function payload(request) {
  if (!/^application\/json(?:;|$)/i.test(request.headers.get('content-type') || '') ||
      Number(request.headers.get('content-length')) > MAX_BYTES) return null;
  const text = await request.text();
  if (text.length > MAX_BYTES) return null;
  try { return JSON.parse(text); } catch { return null; }
}

async function save(db, d, start, now) {
  const { board, name, id, playerId } = d;
  // Finishing also inserts the start if the original request was offline or
  // arrived out of order. Replays cannot overwrite an accepted result.
  const statements = [
    db.prepare('INSERT OR IGNORE INTO brain_lift_attempts(id, player_id, board, name, started) ' +
      'SELECT ?,?,?,?,? WHERE (SELECT count(*) FROM brain_lift_attempts WHERE player_id=? AND started>?) < 100')
      .bind(id, playerId, board, name, now, playerId, now - DAY),
  ];
  if (!start) {
    const bits = d.history.join('');
    statements.push(
      db.prepare('UPDATE brain_lift_attempts SET finished=?, name=?, final=?, best=?, clear_ms=?, ' +
        'duration_ms=?, correct=?, wrong=?, history=? ' +
        'WHERE id=? AND player_id=? AND board=? AND finished IS NULL')
        .bind(now, name, d.final, d.best, d.clearMs, d.durationMs, d.correct, d.wrong, bits, id, playerId, board),
      db.prepare('INSERT INTO brain_lift_bests(board, player_id, name, final, clear_ms, finished) ' +
        'SELECT board, player_id, name, final, clear_ms, finished FROM brain_lift_attempts ' +
        'WHERE id=? AND player_id=? AND board=? AND finished=? AND history=? AND duration_ms=? ' +
        'ON CONFLICT(board, player_id) DO UPDATE SET name=excluded.name, final=excluded.final, ' +
        'clear_ms=excluded.clear_ms, finished=excluded.finished ' +
        'WHERE excluded.final>brain_lift_bests.final OR (excluded.final=brain_lift_bests.final ' +
        'AND excluded.clear_ms<brain_lift_bests.clear_ms)')
        .bind(id, playerId, board, now, bits, d.durationMs),
    );
  }
  statements.push(db.prepare('SELECT board, player_id, history, duration_ms FROM brain_lift_attempts WHERE id=?').bind(id));
  const result = await db.batch(statements);
  const row = result.at(-1).results[0];
  if (!row) return json({ error: 'daily_limit' }, 429);
  if (row.board !== board || row.player_id !== playerId ||
      (!start && (row.history !== d.history.join('') || row.duration_ms !== d.durationMs)))
    return json({ error: 'event_conflict' }, 409);
  const duplicate = result[start ? 0 : 1].meta.changes === 0;
  if (start) return json({ saved: true, duplicate });
  return boardSummary(db, board, now, playerId, duplicate);
}

async function boardSummary(db, board, now, playerId, duplicate) {
  // A start without a recent finish is only a presence estimate, not a
  // heartbeat. No per-frame or per-answer D1 traffic.
  const cutoff = now - (board.startsWith('endless-') ? 300000 : 70000);
  const [scores, feed, summary] = await db.batch([
    // A nickname change takes effect on the next start, even with a lower
    // score. The player/time index bounds these lookups to the top 20.
    db.prepare('SELECT s.player_id, coalesce((SELECT a.name FROM brain_lift_attempts a ' +
      'WHERE a.player_id=s.player_id ORDER BY a.started DESC, a.rowid DESC LIMIT 1),s.name) AS name, ' +
      's.final, s.clear_ms AS clearMs FROM brain_lift_bests s WHERE s.board=? ' +
      'ORDER BY final DESC, clear_ms, finished, player_id LIMIT 20').bind(board),
    db.prepare('SELECT name, final FROM brain_lift_attempts WHERE board=? AND finished IS NOT NULL ' +
      'ORDER BY finished DESC, id DESC LIMIT 5').bind(board),
    db.prepare('SELECT count(*) AS plays, count(DISTINCT player_id) AS players, ' +
      'count(DISTINCT CASE WHEN finished IS NULL AND started>? THEN player_id END) AS active, ' +
      'count(finished) AS finishes, count(clear_ms) AS clears, coalesce(sum(correct),0) AS correct, ' +
      'coalesce(sum(wrong),0) AS wrong, coalesce(sum(duration_ms),0) AS durationMs ' +
      'FROM brain_lift_attempts WHERE board=?').bind(cutoff, board),
  ]);
  const { plays, ...stats } = summary.results[0];
  const rows = scores.results.map(({ name, final, clearMs }) => ({ name, final, clearMs }));
  const result = { rows, plays, recent: feed.results, stats };
  if (playerId) {
    result.saved = true;
    result.duplicate = duplicate;
    const rank = scores.results.findIndex(row => row.player_id === playerId) + 1;
    if (rank) result.rank = rank;
  }
  return json(result);
}

export async function ranks(request, env) {
  const url = new URL(request.url);
  const start = url.pathname.endsWith('/ranks/start');
  if (!start && !url.pathname.endsWith('/ranks')) return json({ error: 'path' }, 404);
  if (request.headers.get('sec-fetch-site') === 'cross-site') return json({ error: 'origin' }, 403);
  try {
    if (!start && request.method === 'GET') {
      const board = url.searchParams.get('board');
      if (!matches(BOARD, board)) return json({ error: 'board' }, 400);
      return await boardSummary(env.DB, board, Date.now());
    }
    if (request.method !== 'POST') return json({ error: 'method' }, 405);
    const d = await payload(request);
    if (!d || !matches(BOARD, d.board) || !matches(UUID, d.id) || !matches(UUID, d.playerId) ||
        !publicName(d.name)) return json({ error: 'input' }, 400);
    if (!start && !validResult(d)) return json({ error: 'invalid_result' }, 400);
    d.name = publicName(d.name);
    d.id = d.id.toLowerCase();
    d.playerId = d.playerId.toLowerCase();
    return await save(env.DB, d, start, Date.now());
  } catch {
    return json({ error: 'unavailable' }, 503);
  }
}
