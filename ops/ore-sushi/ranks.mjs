import { Run, STEP, dishes, validSeed } from '../../ore-sushi/rules.js'

const day = 86400000
// Monday at midnight in Japan. All-time is period 0.
export const week = (now) => Math.floor((now + 9 * 3600000 - 4 * day) / (7 * day))
const isFish = (n) => Number.isInteger(n) && n >= 0 && n < dishes.length
const validId = (value) =>
  typeof value === 'string' && /^[a-f0-9]{8}-(?:[a-f0-9]{4}-){3}[a-f0-9]{12}$/i.test(value)
function routeSeed(ticket) {
  if (validId(ticket)) return 0
  if (typeof ticket !== 'string' || ticket.length !== 45 || !validId(ticket.slice(0, 36))) return null
  if (!/^[.:][0-9a-f]{8}$/.test(ticket.slice(36))) return null
  const seed = parseInt(ticket.slice(37), 16)
  return seed === 0 && ticket[36] === '.' ? null : seed
}
// Count complete higher bands, then just the strictly higher point values
// within our own band. Preserve competition ranking even for large ties.
export const rankSQL = `SELECT 1+
  coalesce((SELECT sum(players) FROM sushi_dev_bands WHERE band>mine.score/256),0)+
  coalesce((SELECT sum(c.value) FROM json_each(
    (SELECT points FROM sushi_dev_bands WHERE band=mine.score/256)
  ) c WHERE CAST(c.key AS INTEGER)>mine.score),0) AS rank
  FROM sushi_dev_best mine WHERE period=0 AND board=-1 AND player=?`
async function readEntry(req, limit) {
  if (!req.body || Number(req.headers.get('Content-Length')) > limit) return null
  const reader = req.body.getReader(),
    decoder = new TextDecoder()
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
export function verify(fish, ticks, inputs, score, seed = 0, legacyJump = false) {
  if (
    !isFish(fish) ||
    (seed !== 0 && !validSeed(seed)) ||
    !Number.isSafeInteger(ticks) ||
    ticks < 1 ||
    ticks > 864000 ||
    !Number.isSafeInteger(score) ||
    !Array.isArray(inputs) ||
    inputs.length > Math.min(ticks, 65000)
  )
    return null
  let last = -1
  for (const packed of inputs) {
    if (!Number.isSafeInteger(packed) || packed < 0 || packed >= ticks * 8 || packed >> 3 <= last) return null
    last = packed >> 3
  }
  const run = new Run(fish, undefined, seed, legacyJump)
  let j = 0,
    input = 0
  while (run.ticks < ticks && !run.caught) {
    if (j < inputs.length && inputs[j] >> 3 === run.ticks) input = inputs[j++] & 7
    run.step(input)
    input &= 3
  }
  return run.caught && run.ticks === ticks && run.score === score ? run : null
}
export async function ranks(req, db, now = Date.now()) {
  const url = new URL(req.url),
    path = url.pathname
  const respond = (data, status = 200) =>
    Response.json(data, { status, headers: { 'Cache-Control': 'no-store' } })
  const bad = () => respond({ error: 'invalid' }, 400)
  const query = (sql, ...vals) => db.prepare(sql).bind(...vals)
  if (path === '/ranks' && req.method === 'GET') {
    const board = Number(url.searchParams.get('fish') ?? -1)
    if (board !== -1 && !isFish(board)) return bad()
    const period = url.searchParams.get('period') === 'week' ? week(now) : 0
    const { results } = await query(
      'SELECT name,score,fish FROM sushi_dev_best WHERE period=? AND board=? ORDER BY score DESC,created LIMIT 20',
      period,
      board,
    ).all()
    return respond({ rows: results })
  }
  if (req.method !== 'POST' || !/^application\/json(?:;|$)/i.test(req.headers.get('Content-Type')))
    return bad()
  const data = await readEntry(req, path === '/ranks/start' ? 512 : 600000)
  if (!validId(data?.player)) return bad()
  const { player, fish, ticket, ticks, inputs, score } = data
  if (!isFish(fish)) return bad()
  if (path === '/ranks/start') {
    // A colon identifies the current rules on the existing one-use row.
    // Even old clients cannot issue a new jump-only ticket.
    if (data.legacyJump !== undefined || (data.seed !== undefined && !validSeed(data.seed))) return bad()
    const id = crypto.randomUUID() + ':' + (data.seed ?? 0).toString(16).padStart(8, '0')
    const res = await query(
      'INSERT INTO sushi_dev_runs(ticket,player,fish,started) SELECT ?,?,?,? WHERE (SELECT COUNT(*) FROM sushi_dev_runs WHERE player=? AND started>?)<120',
      id,
      player,
      fish,
      now,
      player,
      now - 3600000,
    ).run()
    if (!res.meta.changes) return respond({ error: 'limit' }, 429)
    if (id.startsWith('0'))
      await query(
        'DELETE FROM sushi_dev_runs WHERE ticket IN (SELECT ticket FROM sushi_dev_runs WHERE started<? ORDER BY started LIMIT 64)',
        now - 14 * day,
      ).run()
    return respond({ ticket: id })
  }
  const seed = routeSeed(ticket)
  if (
    path !== '/ranks' ||
    seed === null ||
    data.seed !== undefined ||
    data.legacyJump !== undefined ||
    typeof data.name !== 'string' ||
    data.name.length > 128 ||
    !Number.isSafeInteger(ticks) ||
    ticks < 1 ||
    !Number.isSafeInteger(score) ||
    score < 0 ||
    !Array.isArray(inputs)
  )
    return bad()
  const name =
    [
      ...data.name
        .normalize('NFKC')
        .replace(/[\p{C}<>]/gu, '')
        .trim(),
    ]
      .slice(0, 16)
      .join('') || 'お客さま'
  const entry = await query(
    'SELECT started FROM sushi_dev_runs WHERE ticket=? AND player=? AND fish=? AND finished IS NULL',
    ticket,
    player,
    fish,
  ).first()
  if (!entry || now - entry.started > day || now - entry.started + 1800 < ticks * STEP * 1000) return bad()
  const run = verify(fish, ticks, inputs, score, seed, ticket[36] !== ':')
  if (!run) return bad()
  // D1 executes the batch as a single transaction. Read the still-open
  // ticket in each upsert, then consume it in that same batch. A concurrent
  // delivery cannot write a second result, and a failed batch is retryable.
  const writes = []
  for (const period of [0, week(now)])
    for (const board of [-1, fish]) {
      writes.push(
        query(
          `INSERT INTO sushi_dev_best(period,board,player,name,fish,score,created)
           SELECT ?,?,player,?,fish,?,? FROM sushi_dev_runs WHERE ticket=? AND finished IS NULL
           ON CONFLICT(period,board,player) DO UPDATE SET name=excluded.name,
           fish=excluded.fish,score=excluded.score,created=excluded.created
           WHERE excluded.score>sushi_dev_best.score`,
          period,
          board,
          name,
          score,
          now,
          ticket,
        ),
      )
    }
  writes.push(
    query(
      'UPDATE sushi_dev_runs SET finished=?,score=?,laps=?,avoids=?,ticks=? WHERE ticket=? AND finished IS NULL RETURNING 1 AS accepted',
      now,
      score,
      run.laps,
      run.avoids,
      ticks,
      ticket,
    ),
    query(rankSQL, player),
  )
  const result = await db.batch(writes)
  if (!result.at(-2).results[0]?.accepted) return bad()
  return respond({ rank: result.at(-1).results[0].rank })
}
