// Run a built candidate on loopback, with the identical ranking routes and
// an in-memory D1 adapter. No access to any external database or service.
import { createServer } from 'node:http'
import { memoryDb } from './memory-db.mjs'
import { resolve } from 'node:path'
import { pathToFileURL } from 'node:url'
const worker = (await import(pathToFileURL(resolve(process.argv[2], 'worker.mjs')))).default
const { DB } = memoryDb()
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
