/* node ops/test-covers.mjs. Check the catalog and published files without a network or a DOM. */
import assert from 'node:assert/strict';
import { existsSync, readFileSync } from 'node:fs';

const url = (name) => new URL('../' + name, import.meta.url);
const read = (name) => readFileSync(url(name), 'utf8');
const file = (name) => readFileSync(url(name));
const registry = Array.from(
  read('home-catalog.js').matchAll(/\{ id: '([^']+)', title: '([^']+)', href: '([^']+)'/g),
);
const staticHome = read('index.html');
const cards = staticHome.match(/<article class="card"[^>]*>.*?<\/article>/gs) || [];
assert.ok(registry.length && registry.length === cards.length, 'check the catalog and fallback shelf');
const shots = new Set();
function checkWebP(bytes, width, height, label) {
  const tag = (i) => bytes.toString('ascii', i, i + 4);
  assert.equal(tag(0), 'RIFF', label);
  assert.equal(tag(8), 'WEBP', label);
  assert.equal(bytes.readUInt32LE(4), bytes.length - 8, label);
  if (tag(12) === 'VP8X') {
    assert.equal(bytes.readUIntLE(24, 3) + 1, width, label);
    assert.equal(bytes.readUIntLE(27, 3) + 1, height, label);
  } else {
    assert.equal(tag(12), 'VP8 ', label);
    assert.equal(bytes.readUInt16LE(26) & 0x3fff, width, label);
    assert.equal(bytes.readUInt16LE(28) & 0x3fff, height, label);
  }
  assert(!shots.has(bytes.toString('base64')), label + ' is used more than once');
  shots.add(bytes.toString('base64'));
}
let cardBytes = 0;
for (const [, id, title, path] of registry) {
  const card = cards.find((c) => c.includes('class="play" href="' + path + '"'));
  assert.ok(card?.includes('/thumbs/' + id + '-tile.webp'), id + ' missing on static shelf');
  const small = file('thumbs/' + id + '-tile.webp');
  checkWebP(small, 640, 360, id);
  cardBytes += small.length;
  for (const [kind, w, h] of [
    ['landscape', 1280, 720],
    ['portrait', 600, 800],
  ]) {
    const svg = read('thumbs/' + id + '-' + kind + '.svg');
    assert.ok(svg.includes('viewBox="0 0 ' + w + ' ' + h + '"'), id);
    const escaped = title
      .replaceAll('&', '&amp;')
      .replaceAll('<', '&lt;')
      .replaceAll('>', '&gt;')
      .replaceAll('"', '&quot;')
      .replaceAll("'", '&#x27;');
    assert.ok(svg.includes('<title id="title">' + escaped + '</title>'), id);
    const encoded = svg.match(/href="data:image\/webp;base64,([A-Za-z0-9+/=]+)"/);
    assert.ok(encoded, id + ' needs an embedded scene capture');
    const bytes = Buffer.from(encoded[1], 'base64');
    checkWebP(bytes, w, h, id + '-' + kind);
    if (kind === 'landscape') {
      const legacy = id + '/cover.svg',
        og = 'assets/home/' + id + '.webp';
      if (existsSync(url(legacy))) assert.equal(read(legacy) === svg, true, legacy);
      if (existsSync(url(og)) || read('guides/' + id + '/index.html').includes('/' + og)) {
        assert.ok(file(og).equals(bytes), og);
      }
    }
  }
}
// The current release and the fallback carousel also have text-free hero images.
const featureIds = new Set();
for (const script of ['home-play.js', 'home-theater.js']) {
  const list = read(script).split('const features = [')[1].split('\n  ]')[0];
  for (const [, id] of list.matchAll(/(?:\[|id: )'([^']+)',/g)) featureIds.add(id);
}
for (const id of featureIds) {
  checkWebP(file('assets/home/play/' + id + '.webp'), 1344, 756, id + ' feature');
}
console.log('Verified', registry.length, 'games and', shots.size, 'distinct images. Tile bytes', cardBytes);
