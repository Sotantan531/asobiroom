// Local only. Serve the built preview and its actual Durable Object with no
// bindings, outbound fetches or stored data shared with a deployed Worker.
import { Miniflare } from 'miniflare'
import { fileURLToPath } from 'node:url'
import { existsSync } from 'node:fs'

export function localOptions(port = 0, release = false) {
  const root = fileURLToPath(new URL('./dist/', import.meta.url))
  return {
    host: '127.0.0.1',
    port,
    compatibilityDate: '2026-06-01',
    modulesRoot: root,
    modules: [
      { type: 'ESModule', path: root + (release ? 'rooms.js' : 'worker.js') },
      { type: 'CompiledWasm', path: root + 'rapier.wasm' },
    ],
    durableObjects: { ROOMS: { className: 'YachtRoom', useSQLite: true } },
    durableObjectsPersist: false,
    outboundService: () => new Response(null, { status: 403 }),
    ...(!release && existsSync(root + 'public/index.html')
      ? {
          assets: {
            directory: root + 'public',
            binding: 'ASSETS',
            routerConfig: { has_user_worker: true, invoke_user_worker_ahead_of_assets: true },
          },
        }
      : { serviceBindings: { ASSETS: () => new Response(null, { status: 404 }) } }),
  }
}

export function localServer(port = 0) {
  return new Miniflare(localOptions(port))
}

if (import.meta.main) {
  if (!existsSync(new URL('./dist/public/index.html', import.meta.url)))
    throw new Error('Run npm run build first')
  const mf = localServer(Number(process.env.PORT ?? 3377))
  console.log('YACHT local preview', (await mf.ready).href)
  for (const signal of ['SIGINT', 'SIGTERM']) process.once(signal, () => mf.dispose())
}
