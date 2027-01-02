// Production only. Reuse the existing DB binding and the exact game simulation.
// Ticket IDs, the start-rate window and the score counters live outside the
// UUID namespace used by the sports games. Their boards and limits stay intact.
import { Run, STEP, dishes, validParts, validSeed } from '../../ore-sushi/rules.js'

const day = 86400000
const week = (now) => Math.floor((now + 9 * 3600000 - 4 * day) / (7 * day))
const game = 'ore-sushi-v1:'
const tickets = game + 'run:'
const bands = game + 'band:'
const all = game + 'all:'
const overall = all + '-1'
const weekly = game + 'week:'
const startFields = new Set(['playerId', 'sessionToken', 'name', 'publish', 'fish', 'seed', 'rice', 'plate'])
const finishFields = new Set([
  'playerId',
  'sessionToken',
  'name',
  'publish',
  'fish',
  'ticket',
  'ticks',
  'score',
  'inputs',
])
const ticketPattern = /^\d{13}:[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/
const fishOK = (n) => Number.isInteger(n) && n >= 0 && n < dishes.length

// A complete two-hour replay can exceed the shared JSON helper's 128 KiB.
// Cap bytes even for a chunked request, without raising limits for other games.
async function readBody(request, limit) {
  if (!request.body || Number(request.headers.get('Content-Length')) > limit) return null
  const reader = request.body.getReader()
  const decoder = new TextDecoder()
  let text = '',
    size = 0
  try {
    for (;;) {
      const { done, value } = await reader.read()
      if (done) return JSON.parse(text + decoder.decode())
      size += value.byteLength
      if (size > limit) {
        await reader.cancel()
        return null
      }
      text += decoder.decode(value, { stream: true })
    }
  } catch {
    return null
  }
}

function validLog({ ticket, ticks, inputs, score }) {
  if (
    typeof ticket !== 'string' ||
    !ticketPattern.test(ticket) ||
    !Number.isSafeInteger(ticks) ||
    ticks < 1 ||
    ticks > 864000 ||
    !Number.isSafeInteger(score) ||
    score < 0 ||
    !Array.isArray(inputs) ||
    inputs.length > Math.min(ticks, 65000)
  )
    return false
  let last = -1
  for (const packed of inputs) {
    if (!Number.isSafeInteger(packed) || packed < 0 || packed >= ticks * 8 || packed >> 3 <= last)
      return false
    last = packed >> 3
  }
  return true
}

function matches({ fish, ticks, inputs, score }, [chosen, seed, rice, plate]) {
  if (fish !== chosen) return false
  const run = new Run(fish, undefined, seed, false, rice, plate)
  let j = 0,
    input = 0
  while (run.ticks < ticks && !run.caught) {
    if (j < inputs.length && inputs[j] >> 3 === run.ticks) input = inputs[j++] & 7
    run.step(input)
    input &= 3
  }
  return run.caught && run.ticks === ticks && run.score === score
}

// Keep one set of exact score frequencies per 256 points, updated only on
// an overall PB. A placement reads higher bands plus our own band's bins,
// never every higher player. Ties receive the same rank.
const bandId = (score) => "'" + bands + "' || printf('%08d'," + score + '/256)'
const rankSQL = `SELECT 1 +
  coalesce((SELECT sum(json_extract(data_json,'$.n')) FROM sports_attempts
    WHERE id>${bandId('mine.score')} AND id<'${bands}~'),0) +
  coalesce((SELECT sum(c.value) FROM json_each(
    (SELECT data_json FROM sports_attempts WHERE id=${bandId('mine.score')}),'$.points'
  ) c WHERE CAST(c.key AS INTEGER)>mine.score),0) AS rank
  FROM sports_bests mine WHERE board=? AND player_id=?`

async function issue(db, identity, data, now, json) {
  const id = crypto.randomUUID()
  const ticket = now + ':' + id
  const route = JSON.stringify([data.fish, data.seed, data.rice, data.plate])
  const owner = game + identity.player_id
  // Check and reserve in one statement. Bound the player/time index scan
  // even if a profile has a long history of plays.
  const insert = db
    .prepare(
      `INSERT INTO sports_attempts(id,player_id,board,data_json,created)
    SELECT ?,?,?,?,? WHERE NOT EXISTS (
      SELECT 1 FROM sports_attempts WHERE player_id=? AND created>? LIMIT 1 OFFSET 119
    )`,
    )
    .bind(tickets + ticket, owner, tickets, route, now, owner, now - 3600000)
  let result
  if (id.startsWith('0')) {
    // Occasional bounded, indexed expiry. Restrict both ranges to this game.
    ;[result] = await db.batch([
      insert,
      db
        .prepare(
          `DELETE FROM sports_attempts WHERE id IN (
        SELECT id FROM sports_attempts WHERE id>=? AND id<? ORDER BY id LIMIT 32
      )`,
        )
        .bind(tickets, tickets + (now - day)),
      db
        .prepare(
          `DELETE FROM sports_bests WHERE rowid IN (
        SELECT rowid FROM sports_bests WHERE board>=? AND board<? LIMIT 64
      )`,
        )
        .bind(weekly, weekly + week(now) + ':'),
    ])
  } else result = await insert.run()
  if (!result.meta.changes) return json({ error: 'limit' }, 429)
  return json({ ticket })
}

async function save(db, identity, entry, data, now, json) {
  const player = identity.player_id
  const { score, fish } = data
  const id = tickets + data.ticket
  // D1 executes this batch as a single transaction. An intervening finish,
  // expiry or session revocation suppresses every write, including counters.
  const open = `EXISTS (SELECT 1 FROM sports_attempts r JOIN player_sessions s ON s.player_id=?
    WHERE r.id=? AND r.player_id=? AND r.board=? AND r.data_json=? AND s.session_hash=?)`
  const guard = [player, id, game + player, tickets, entry.data_json, identity.sessionHash]
  const commands = [
    db
      .prepare(
        `UPDATE sports_attempts AS band SET data_json=json_set(band.data_json,
      '$.n',json_extract(band.data_json,'$.n')-1,
      '$.points.'||old.score,json_extract(band.data_json,'$.points.'||old.score)-1)
      FROM sports_bests AS old WHERE old.board=? AND old.player_id=? AND old.score<?
        AND band.id=${bandId('old.score')} AND ${open}`,
      )
      .bind(overall, player, score, ...guard),
    db
      .prepare(
        `INSERT INTO sports_attempts(id,player_id,board,data_json,created)
      SELECT ${bandId('?')},?,?,json_object('n',1,'points',json_object(printf('%d',?),1)),?
      WHERE NOT EXISTS (SELECT 1 FROM sports_bests WHERE board=? AND player_id=? AND score>=?)
        AND ${open}
      ON CONFLICT(id) DO UPDATE SET data_json=json_set(data_json,
        '$.n',json_extract(data_json,'$.n')+1,
        '$.points.'||CAST(? AS INTEGER),coalesce(json_extract(data_json,'$.points.'||CAST(? AS INTEGER)),0)+1)`,
      )
      .bind(score, bands, bands, score, now, overall, player, score, ...guard, score, score),
  ]
  // Reuse the indexed tie-break columns only on this game's boards. With
  // hrs = -created the earliest tied record is displayed first, independent
  // of the fish in max_distance. Equal scores still share the same rank.
  for (const scope of [all, weekly + week(now) + ':']) {
    for (const board of [-1, fish]) {
      commands.push(
        db
          .prepare(
            `INSERT INTO sports_bests(board,player_id,name,score,hrs,max_distance,created)
        SELECT ?,?,?,?,?,?,? WHERE ${open}
        ON CONFLICT(board,player_id) DO UPDATE SET name=excluded.name,score=excluded.score,
          hrs=excluded.hrs,max_distance=excluded.max_distance,created=excluded.created
        WHERE excluded.score>sports_bests.score`,
          )
          .bind(scope + board, player, identity.name, score, -now, fish, now, ...guard),
      )
    }
  }
  commands.push(
    db.prepare(`UPDATE sports_attempts SET data_json='null' WHERE id=? AND ${open}`).bind(id, ...guard),
    db.prepare(rankSQL).bind(overall, player),
  )
  const results = await db.batch(commands)
  if (!results.at(-2).meta.changes) return json({ error: 'invalid' }, 400)
  return json({ rank: results.at(-1).results[0].rank })
}

export async function sushiRanks(request, env, url, helpers) {
  const { json, idOK, nameOK, visibleName, authenticateIdentity } = helpers
  const db = env.DB
  const now = Date.now()
  const start = url.pathname === '/api/ore-sushi/start'
  const bad = () => json({ error: 'invalid' }, 400)
  if (!start && request.method === 'GET') {
    const fish = url.searchParams.get('fish') ?? '-1'
    const period = url.searchParams.get('period') ?? 'all'
    if ((fish !== '-1' && (!/^\d$/.test(fish) || !fishOK(Number(fish)))) || !['all', 'week'].includes(period))
      return bad()
    const scope = period === 'week' ? weekly + week(now) + ':' : all
    const { results } = await db
      .prepare(
        `SELECT coalesce(p.name,s.name) name,s.score,s.max_distance fish
      FROM sports_bests s LEFT JOIN player_profiles p ON p.player_id=s.player_id
      WHERE s.board=? ORDER BY s.score DESC,s.hrs DESC,s.max_distance DESC,s.created LIMIT 20`,
      )
      .bind(scope + fish)
      .all()
    return json({ rows: results.map(({ name, score, fish }) => ({ name: visibleName(name), score, fish })) })
  }
  if (request.method !== 'POST') return json({ error: 'method' }, 405)
  if (!/^application\/json(?:;|$)/i.test(request.headers.get('Content-Type'))) return bad()
  const data = await readBody(request, start ? 1024 : 600000)
  const allowed = start ? startFields : finishFields
  if (
    !data ||
    Object.keys(data).some((key) => !allowed.has(key)) ||
    data.publish !== true ||
    !idOK(data.playerId) ||
    !nameOK(data.name) ||
    typeof data.sessionToken !== 'string' ||
    !/^[a-f0-9]{64}$/.test(data.sessionToken) ||
    !fishOK(data.fish)
  )
    return bad()
  if (start ? !validSeed(data.seed) || !validParts(data.rice, data.plate) : !validLog(data)) return bad()
  let entry
  if (!start) {
    entry = await db
      .prepare(
        `SELECT data_json,created,player_id FROM sports_attempts
      WHERE id=? AND board=? AND data_json!='null'`,
      )
      .bind(tickets + data.ticket, tickets)
      .first()
    if (!entry || now - entry.created > day || now - entry.created + 1800 < data.ticks * STEP * 1000)
      return bad()
  }
  const identity = await authenticateIdentity(env, data.playerId, data.sessionToken, data.name, nameOK)
  if (start) return issue(db, identity, data, now, json)
  if (entry.player_id !== game + identity.player_id || !matches(data, JSON.parse(entry.data_json)))
    return bad()
  return save(db, identity, entry, data, now, json)
}
