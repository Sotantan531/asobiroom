// stdin/stdout bridge for test-site.py. The game uses the site's production
// scripts and API contract. Requests only reach this in-memory Worker.
import { createInterface } from 'node:readline'
import { readFileSync } from 'node:fs'
import { memoryDb } from './memory-db.mjs'
import worker from '../stats-worker.mjs'

const { sql, DB } = memoryDb()
sql.exec(readFileSync(new URL('../stats-rollups-v1.sql', import.meta.url), 'utf8'))
const env = { DB, STATS_ROLLUPS_V1: '1' }
for await (const line of createInterface({ input: process.stdin })) {
  const { path, method, body } = JSON.parse(line)
  if (!path.startsWith('/api/')) throw Error('unexpected route')
  const req = new Request('https://stats.invalid' + path, {
    method,
    body,
    headers: { Origin: 'https://asobiroom.net', 'Content-Type': 'application/json' },
  })
  const response = await worker.fetch(req, env)
  console.log(JSON.stringify({ status: response.status, body: await response.text() }))
}
sql.close()
