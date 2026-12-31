// Run a built candidate on loopback, with the identical ranking routes and
// an in-memory D1 adapter. No access to any external database or service.
import { createServer } from 'node:http'
import { DatabaseSync } from 'node:sqlite'
import { readFileSync } from 'node:fs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const worker = (await import(pathToFileURL(resolve(process.argv[2], 'worker.mjs')))).default
const sql = new DatabaseSync(':memory:')
sql.exec(readFileSync(new URL('schema.sql', import.meta.url), 'utf8'))
const DB = {
  prepare(query) {
    const stmt = sql.prepare(query)
    return {
      bind: (...args) => ({
        first: () => stmt.get(...args),
        all: () => ({ results: stmt.all(...args) }),
        run: () => ({ meta: stmt.run(...args) }),
      }),
    }
  },
  batch: async (queries) => queries.map((q) => q.all()),
}
createServer(async (req, res) => {
  try {
    if (!req.url.startsWith('/dev/ore-sushi/')) {
      res.writeHead(404).end()
      return
    }
    const parts = []
    for await (const part of req) parts.push(part)
    const request = new Request('https://ore-sushi.invalid' + req.url.slice('/dev/ore-sushi'.length), {
      method: req.method,
      headers: req.headers,
      body: parts.length ? Buffer.concat(parts) : null,
    })
    const response = await worker.fetch(request, { DB })
    res.writeHead(response.status, Object.fromEntries(response.headers))
    res.end(Buffer.from(await response.arrayBuffer()))
  } catch (error) {
    console.error(error)
    res.writeHead(500).end()
  }
}).listen(Number(process.argv[3] || 4319), '127.0.0.1', () => console.log('ready'))
