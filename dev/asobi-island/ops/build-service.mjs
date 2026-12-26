import { build } from 'esbuild';
import { execFileSync } from 'node:child_process';
import { readFileSync, readdirSync, mkdirSync, writeFileSync } from 'node:fs';
import { resolve, extname, relative } from 'node:path';
import { createHash } from 'node:crypto';
import { fileURLToPath } from 'node:url';
export const types = {
  '.html': 'text/html; charset=utf-8',
  '.js': 'application/javascript; charset=utf-8',
  '.css': 'text/css; charset=utf-8',
  '.mp3': 'audio/mpeg',
  '.webp': 'image/webp',
  '.png': 'image/png',
  '.jpeg': 'image/jpeg',
  '.jpg': 'image/jpeg',
  '.svg': 'image/svg+xml',
  '.woff2': 'font/woff2',
  '.txt': 'text/plain; charset=utf-8',
  '.bin': 'application/octet-stream',
  '.json': 'application/json',
};
export const previewName = 'asobiroom-island-dev';
export async function compile(revision) {
  if (!/^[a-f0-9]{40}$/.test(revision)) throw Error('Expected a full git revision');
  const result = await build({
    entryPoints: ['server/worker.ts'],
    bundle: true,
    format: 'esm',
    external: ['cloudflare:workers'],
    platform: 'browser',
    target: 'es2022',
    minify: true,
    write: false,
    metafile: true,
    logLevel: 'error',
    define: { BUILD: JSON.stringify(revision) },
  });
  const deps = Object.keys(result.metafile.inputs);
  if (deps.some((f) => f.includes('node_modules/') || /(^|\/)view\//.test(f)))
    throw Error('Unexpected server dependency');
  return result.outputFiles[0].text;
}
export function describe(directory) {
  const manifest = {},
    byHash = {};
  for (const entry of readdirSync(directory, { withFileTypes: true, recursive: true })) {
    if (entry.isDirectory()) continue;
    const path = resolve(entry.parentPath, entry.name),
      suffix = extname(path);
    const name = '/' + relative(directory, path).replaceAll('\\', '/');
    if (
      !entry.isFile() ||
      !types[suffix] ||
      !/^\/(?:[a-zA-Z0-9_@-]+\/)*[a-zA-Z0-9_.@-]+$/.test(name) ||
      name.includes('..')
    )
      throw Error('Unexpected build asset ' + name);
    const file = readFileSync(path);
    const hash = createHash('sha256')
      .update(file.toString('base64') + suffix.slice(1))
      .digest('hex')
      .slice(0, 32);
    manifest[name] = { hash, size: file.length };
    byHash[hash] = { name, type: types[suffix] };
  }
  if (
    !manifest['/index.html'] ||
    !manifest['/room/asobi-runtime.js'] ||
    !manifest['/room/asobi-stage.css'] ||
    !manifest['/room/asobi-controls.js']
  )
    throw Error('Incomplete DEV shell');
  return { manifest, byHash };
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const revision = execFileSync('git', ['rev-parse', 'HEAD'], { encoding: 'utf-8' }).trim();
  const script = await compile(revision),
    files = describe('dist-dev');
  mkdirSync('dist-worker', { recursive: true });
  writeFileSync('dist-worker/worker.js', script);
  writeFileSync('dist-worker/bundle.json', JSON.stringify({ name: previewName, revision, ...files }, null, 2));
  console.log(
    revision,
    Object.keys(files.manifest).length,
    'assets, worker',
    Buffer.byteLength(script),
    'bytes',
  );
}
