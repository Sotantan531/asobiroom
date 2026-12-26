// Local browser regression. Resize the real game at each scene during one
// playthrough instead of maintaining an HTML replica of the cabinets.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { classicLife as life, preview } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const sizes = [
  [320, 480],
  [320, 530],
  [320, 568],
  [320, 768],
  [375, 667],
  [390, 844],
  [480, 480],
  [480, 520],
  [532, 800],
  [600, 680],
  [670, 621],
  [768, 1024],
  [480, 320],
  [568, 320],
  [600, 355],
  [605, 540],
  [844, 390],
  [915, 412],
  [1024, 768],
  [1280, 720],
  [1440, 900],
  [390, 844],
];
function scan() {
  const el = (id) => document.getElementById(id);
  const doc = document.documentElement;
  const errors = [];
  if (doc.scrollWidth - innerWidth > 1 || doc.scrollHeight - innerHeight > 2)
    errors.push(['scroll', doc.scrollWidth, doc.scrollHeight]);
  const bar = document.querySelector('asobi-controls').getBoundingClientRect().bottom;
  for (const b of document.querySelectorAll(
    '#game button, #intro button, #lobby .lead, #targetIntro, #ending button,#result,#chapter,#rarity,#outcome,#detail,.arena>section,.examglass',
  )) {
    if (!b.offsetWidth || b.closest('dialog') || getComputedStyle(b).clipPath !== 'none') continue;
    const r = b.getBoundingClientRect(),
      x = r.x + r.width / 2,
      y = r.y + r.height / 2;
    const name = b.id || b.className;
    if (
      b.matches('button:not([disabled])') &&
      (x < 0 || x > innerWidth || y < bar || y > innerHeight || !b.contains(document.elementFromPoint(x, y)))
    )
      errors.push([name, 'blocked']);
    if (b.scrollWidth - b.clientWidth > 3 || b.scrollHeight - b.clientHeight > 3)
      errors.push([name, 'overflow', b.scrollWidth - b.clientWidth, b.scrollHeight - b.clientHeight]);
    if (b.classList.contains('examglass') && r.height < 35) errors.push([name, 'height', r.height]);
  }
  if (el('continueGame').offsetWidth) {
    const lead = document.querySelector('#lobby .lead');
    const c = el('continueGame').getBoundingClientRect();
    if (!lead.offsetHeight || lead.getBoundingClientRect().bottom > c.top + 1 || c.height < 44)
      errors.push(['lost chapter prompt']);
    if (el('start').offsetHeight < 36 || el('bookStart').offsetHeight < 40) errors.push(['short title controls']);
  }
  if (el('reels').offsetWidth && el('reels').offsetHeight < 148)
    errors.push(['small reels', el('reels').offsetHeight]);
  if (['fork', 'examSelect'].includes(document.body.dataset.phase)) {
    const sky = el('moment');
    if (
      !sky ||
      sky.width * sky.height > 372000 ||
      (innerWidth === 390 && innerHeight === 844 && sky.clientHeight < 88)
    )
      errors.push(['choice illustration', sky?.width, sky?.height, sky?.clientHeight]);
    for (const b of document.querySelectorAll('.arena .forkchoice')) {
      if (b.offsetWidth && b.offsetHeight < 44) errors.push(['short target', b.textContent, b.offsetHeight]);
    }
    if (document.body.dataset.phase === 'examSelect') {
      const options = el('examChoices').querySelectorAll('.likelihood');
      if (options.length !== 3) errors.push(['missing pass rates']);
      for (const chip of options) {
        const b = chip.parentNode,
          bounds = b.getBoundingClientRect();
        const label = chip.getBoundingClientRect();
        if (
          label.left < b.querySelector('span').getBoundingClientRect().right ||
          label.bottom > bounds.bottom ||
          label.right > bounds.right ||
          label.top < bounds.top ||
          chip.scrollWidth - chip.clientWidth > 1 ||
          b.offsetHeight < 44
        )
          errors.push(['exam choice', chip.textContent, b.offsetHeight]);
      }
    }
  }
  if (document.body.dataset.phase === 'jobReady') {
    const letter = el('envelope');
    if (letter.clientHeight < 44 || letter.clientWidth < 120)
      errors.push(['letter touch area', letter.clientWidth, letter.clientHeight]);
    if (el('offers').scrollWidth > el('offers').clientWidth + 1) errors.push(['offer count']);
  }
  if (document.body.dataset.phase === 'jobResult') {
    for (const [id, min] of [
      ['earned', 28],
      ['jobCanvas', 42],
    ]) {
      const b = el(id);
      if (!b || b.clientHeight < min) errors.push([id, 'height', b?.clientHeight]);
    }
  }
  const actor = el('traveler');
  if (actor.offsetWidth) {
    const b = (id) => el(id).getBoundingClientRect();
    const a = b('traveler'),
      range = document.createRange();
    range.selectNodeContents(el('chapter'));
    const right = Math.max(range.getBoundingClientRect().right, b('step').right, b('demoLabel').right);
    const panel = actor.parentElement.getBoundingClientRect();
    const floor = Math.min(
      panel.bottom,
      ...['timeline', 'road'].filter((id) => b(id).width).map((id) => b(id).top),
    );
    if (a.left < right + 1 || a.right > b('pace').left - 1 || a.bottom > floor + 0.9 || a.top < panel.top)
      errors.push(['traveler overlap', a.left - right, b('pace').left - a.right, floor - a.bottom]);
    if (a.width < 32 || a.width !== a.height || actor.width !== actor.height)
      errors.push(['traveler aspect', a.width, a.height]);
  } else if (innerWidth === 390 && innerHeight === 844 && document.body.dataset.phase === 'ready')
    errors.push(['missing portrait']);
  if (el('stamp').offsetWidth) {
    const c = el('stamp'),
      a = c.getBoundingClientRect();
    if (Math.abs(c.width / c.height - a.width / a.height) > 0.065 || c.width * c.height > 181000)
      errors.push(['stamp shape or pixel budget', c.width, c.height, a.width, a.height]);
    if (a.height > 150 && a.width < a.height / 2.1) errors.push(['diary too narrow', a.width, a.height]);
    const b = el('peek');
    if (!b.contains(document.elementFromPoint(a.left + a.width * 0.5, a.top + a.height * 0.5)))
      errors.push(['replay blocked']);
  }
  const track = ['spin', 'reels', 'timeline'].flatMap((id) => {
    const b = el(id);
    const r = b.getBoundingClientRect();
    // Real taps on the primary button depress its face by 5 px.
    // Check the mechanical travel separately from movement of its base.
    const tr = getComputedStyle(b).transform;
    if (id === 'spin' && tr !== 'none') {
      const mat = new DOMMatrixReadOnly(tr);
      if (mat.m42 < -0.1 || mat.m42 > 5.1 || Math.abs(mat.m41) > 0.1) errors.push(['button travel', tr]);
      return [r.y - mat.m42, r.height];
    }
    return [r.y, r.height];
  });
  return { track, errors };
}
const { url, server } = await preview();
let browser;
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  const p = await browser.newPage({
    hasTouch: true,
    isMobile: true,
    reducedMotion: 'reduce',
    viewport: { width: 390, height: 844 },
  });
  p.setDefaultTimeout(10000);
  const errors = [];
  p.on('pageerror', (e) => errors.push(e.message));
  p.on('console', (e) => {
    if (e.type() === 'error') errors.push(e.text());
  });
  await p.addInitScript(() => (localStorage['asobiroom.life-jackpot.goal.v1'] = '99'));
  await p.goto(url + life);
  await p.locator('#start').waitFor();
  const phase = () => p.evaluate(() => document.body.dataset.phase);
  const click = (s) => p.locator(s).first().tap();
  const seen = new Set(),
    bounds = new Map();
  async function measure(scene) {
    for (const [width, height] of sizes) {
      await p.setViewportSize({ width, height });
      await p.waitForFunction(([w, h]) => innerWidth === w && innerHeight === h, [width, height]);
      await p.evaluate(
        () => new Promise((done) => requestAnimationFrame(() => requestAnimationFrame(() => done()))),
      );
      const { errors: issues, track } = await p.evaluate(scan);
      const size = width + 'x' + height;
      if (scene === 'ready') bounds.set(size, track);
      if (scene === 'result' || scene === 'spin') {
        const movement = Math.max(...track.map((v, i) => Math.abs(v - bounds.get(size)[i])));
        if (movement > 1.2) issues.push(['drum or control moved', movement]);
      }
      if (issues.length) errors.push([scene, size, issues]);
    }
    seen.add(scene);
  }
  for (let q = 0; q < 116; q++) {
    const part = await phase();
    if (!seen.has(part) && !part.endsWith('Spin')) {
      if (part === 'spin') await p.evaluate(() => window.AsobiRoom.pause());
      await measure(part);
      if (part === 'examSelect' && !seen.has('bookmark')) {
        const exact = () => p.evaluate(() => localStorage.getItem('asobiroom.life-jackpot.continue.v1'));
        const before = await exact();
        await p.reload();
        await p.locator('#continueGame').waitFor();
        await measure('bookmark');
        assert.match(await p.locator('#lobby .lead').innerText(), /入試.*志望校/);
        await click('#continueGame');
        await p.waitForFunction(() => document.body.dataset.phase === 'examSelect');
        assert.equal(await exact(), before);
      }
      if (part === 'spin') await p.evaluate(() => window.AsobiRoom.resume());
    }
    if (part === 'ending') break;
    if (part === 'intro') await click('#start');
    else if (part === 'fork') await click('#forkoptions button');
    else if (part === 'examSelect') await click('#examChoices button');
    else if (part === 'spin') await click('#instant');
    // Waiting for an actionable button can cross the end of a 450 ms
    // reduced-motion animation. A tap then advances past the result.
    // Let the short events finish naturally, and explicitly test the reel skip.
    else if (!part.endsWith('Spin')) await click('#spin');
    try {
      if (part === 'spin' || part.endsWith('Spin'))
        await p.waitForFunction(() => /result$/i.test(document.body.dataset.phase));
      else await p.waitForFunction((last) => document.body.dataset.phase !== last, part);
    } catch (cause) {
      throw new Error(`step ${q} from ${part}, now ${await phase()}, issues ${JSON.stringify(errors)}`, { cause });
    }
  }
  for (const key of [
    'intro',
    'bookmark',
    'ready',
    'spin',
    'result',
    'fork',
    'examSelect',
    'examReady',
    'examResult',
    'battleResult',
    'jobReady',
    'jobResult',
    'ending',
  ])
    assert(seen.has(key), key);
  assert.deepEqual(errors, []);
  await click('#again');
  assert.equal(await phase(), 'ready');
  console.log(
    'PASS',
    seen.size,
    'actual scenes,',
    sizes.length - 1,
    'sizes and rotation back, stable controls and usable exam reels',
  );
} finally {
  await browser?.close();
  server.close();
}
