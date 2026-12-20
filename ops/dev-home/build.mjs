// Build just the authenticated portal's home-library.mjs. The existing Worker
// provides dev-progress.mjs and retains ownership of routing, auth and CSP.
import { readFileSync, writeFileSync } from 'node:fs';
import { createRequire } from 'node:module';
import { pathToFileURL } from 'node:url';
import assert from 'node:assert/strict';

const file = (p) => new URL(p, import.meta.url);
const read = (p) => readFileSync(file(p), 'utf8');
const catalog = createRequire(import.meta.url)('../../home-catalog.js');
const released = JSON.parse(read('released.json'));
const previews = JSON.parse(read('previews.json'));

// Match the shared dev-progress.mjs registry. Do not advertise unsupported achievements.
const tracked = new Set([
  'sector-01',
  'sector-02',
  'sector-04',
  'zero-dive',
  'dobon-quiz',
  'choice-ten',
  'bowling',
  'darts',
  'billiards',
  'homerun-impact',
  'kyudo',
  'gunman',
  'crystal-pop',
  'trick-shot',
]);
export function libraryGames() {
  const games = [...released, ...previews];
  assert.deepEqual(new Set(released.map((g) => g.id)), new Set(catalog.games.map((g) => g.id)));
  for (const key of ['id', 'href']) assert.equal(new Set(games.map((g) => g[key])).size, games.length);
  return games.map(({ desc, ...g }, i) => {
    const publicGame = catalog.games.find((item) => item.id === g.id);
    assert.match(g.id, /^[a-z0-9-]+$/);
    assert.match(g.href, /^(?:\/dev\/|https:\/\/asobiroom-[a-z-]+\.aza106302\.workers\.dev\/)/);
    assert(g.title && g.genre && desc && g.how && g.tip, g.id);
    if (publicGame) assert.equal(g.href, '/dev/refresh' + publicGame.href);
    const game = { ...publicGame, ...g, description: desc, dev: !publicGame, tracked: tracked.has(g.id) };
    if (g.id === 'reversi' || g.id === 'shogi') game.genre = 'ボード';
    if (!publicGame) game.recommended = i;
    return game;
  });
}

export function build() {
  const games = libraryGames();
  const screens = {};
  for (const { id } of games) {
    const data = readFileSync(file('screens/' + id + '.webp'));
    assert.equal(data.toString('ascii', 8, 12), 'WEBP', id);
    screens[id] = 'data:image/webp;base64,' + data.toString('base64');
  }
  const css = ['shell.css', '../../home-play.css', 'gallery.css', 'profile.css'].map(read).join('\n');
  // Use the CommonJS export of the shared search/sort code without mounting
  // the public catalog or enabling any production storage or network calls.
  const bootstrap = `(() => {
    const module = {exports: {}};
    ((window) => {\n${read('../../home-catalog.js')}\n})({});
    startLibrary(module.exports, ${JSON.stringify(games)}, ${JSON.stringify(screens)});
  })();`;
  const js = ['../../home-play.js', 'profile.js', 'host.js'].map(read).concat(bootstrap).join('\n;\n');
  assert(!/<\/script/i.test(js));
  const [head, tail] = read('shell.html')
    .replace('<!-- styles -->', () => '<style>' + css + '</style>')
    .split('<!-- scripts -->');
  assert(tail);
  return (
    "import {devTracker} from './dev-progress.mjs';\nexport const libraryHtml=" +
    JSON.stringify(head + '<script>') +
    '+devTracker+' +
    JSON.stringify('</script><script>\n"use strict";\n' + js + '</script>' + tail) +
    ';\n'
  );
}

if (process.argv[1] && pathToFileURL(process.argv[1]).href === import.meta.url) {
  assert(process.argv[2], 'Usage: node ops/dev-home/build.mjs OUTPUT/home-library.mjs');
  writeFileSync(process.argv[2], build());
}
