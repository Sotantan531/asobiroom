// Materialize the development overlay in a fresh directory. No Git operations,
// package installs, Worker updates, accounts, databases or network access.
import {
  cpSync,
  existsSync,
  lstatSync,
  mkdirSync,
  readFileSync,
  realpathSync,
  symlinkSync,
  writeFileSync,
} from 'node:fs';
import { resolve, relative, join, dirname, sep } from 'node:path';
import { fileURLToPath } from 'node:url';
import { inputs, apply } from './apply.mjs';

const base = 'dev/asobi-island';
const shell = [
  'asobi-runtime.js',
  'asobi-controls.js',
  'asobi-stage.css',
  'asobi-controls.css',
  'icon-192.png',
  'darts/audio/arena.mp3',
  ...['gear', 'tabi', 'paper', 'soil', 'release'].map((k) => 'kyudo-range/audio/' + k + '.mp3'),
];
const sourceSet = [
  'README.md',
  'docs',
  'index.html',
  'ops',
  'package.json',
  'package-lock.json',
  'public',
  'server',
  'src',
  'tests',
  'tools',
  'tsconfig.json',
  'vite.config.ts',
  '.prettierrc',
];

export function prepare(origin, destination, reuse = false) {
  const from = realpathSync(origin);
  const target = resolve(destination);
  if (existsSync(target) || !relative(from, target).startsWith('..' + sep))
    throw Error('Use a new destination separate from the source tree.');
  const parent = realpathSync(dirname(target));
  if (parent === from || parent.startsWith(from + sep)) throw Error('Use a separate destination.');
  const source = join(from, base),
    game = join(target, base);
  const overlay = Object.fromEntries(inputs.map((file) => [file, readFileSync(join(source, file), 'utf8')]));
  if (existsSync(join(source, 'src/post'))) throw Error('Review existing island post files first');
  const pkg = JSON.parse(readFileSync(join(source, 'package.json'), 'utf8'));
  if (pkg.name !== '@asobiroom/asobi-island' || pkg.private !== true)
    throw Error('Not an island development checkout');
  apply(overlay);
  const modules = reuse ? realpathSync(join(source, 'node_modules')) : null;
  mkdirSync(target);
  const onlyFiles = (src) => {
    const type = lstatSync(src);
    if (!type.isFile() && !type.isDirectory()) throw Error('Unexpected checkout entry ' + src);
    return true;
  };
  for (const path of [...shell, ...sourceSet.map((path) => base + '/' + path)]) {
    const output = join(target, path);
    mkdirSync(dirname(output), { recursive: true });
    cpSync(join(from, path), output, { recursive: true, errorOnExist: true, force: false, filter: onlyFiles });
  }
  for (const [path, body] of Object.entries(overlay)) {
    mkdirSync(dirname(join(game, path)), { recursive: true });
    writeFileSync(join(game, path), body);
  }
  if (modules) symlinkSync(modules, join(game, 'node_modules'), 'dir');
  return game;
}
if (process.argv[1] === fileURLToPath(import.meta.url)) {
  const [, , from, out, mode] = process.argv;
  if (!from || !out || (mode && mode !== '--reuse-modules'))
    throw Error('prepare.mjs SOURCE_ROOT NEW_ROOT [--reuse-modules]');
  console.log(prepare(from, out, mode === '--reuse-modules'));
}
