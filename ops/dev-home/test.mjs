// Offline integration smoke test. Use the candidate and actual DEV tracker,
// never a signed-in browser. No score, profile or telemetry leaves this test.
import { createRequire } from 'node:module';
import { pathToFileURL, fileURLToPath } from 'node:url';
import assert from 'node:assert/strict';
import { libraryGames, build } from './build.mjs';
import { readFileSync } from 'node:fs';
const { chromium } = createRequire(import.meta.url)('playwright');
const moduleURL = pathToFileURL(process.argv[2]);
assert.equal(readFileSync(moduleURL, 'utf8') === build(), true, 'rebuild the candidate');
const { libraryHtml } = await import(moduleURL);
const all = libraryGames();
const base = 'https://dev.invalid/dev/home-library/';
const profileKey = 'asobiroom.dev.profile.v2';
const browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
try {
  for (const mobile of [false, true]) {
    const errors = [];
    const page = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 850 },
      isMobile: mobile,
      hasTouch: mobile,
      colorScheme: mobile ? 'dark' : 'light',
      reducedMotion: 'reduce',
      serviceWorkers: 'block',
    });
    page.setDefaultTimeout(5000);
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text().slice(0, 160));
    });
    await page.route('**/*', (route) => {
      const url = route.request().url();
      if (route.request().method() === 'GET') {
        if (url === base)
          return route.fulfill({
            body: libraryHtml,
            contentType: 'text/html',
            headers: {
              'Content-Security-Policy':
                "default-src 'self'; script-src 'self' 'unsafe-inline'; style-src 'self' 'unsafe-inline'; img-src 'self' data: blob:; connect-src 'self'; object-src 'none'; frame-src 'none'; form-action 'none'; base-uri 'self'",
            },
          });
        if (url === 'https://dev.invalid/icon-192.png')
          return route.fulfill({ path: fileURLToPath(new URL('../../icon-192.png', import.meta.url)) });
        if (url.startsWith(base + 'popularity?'))
          return route.fulfill({
            json: { periods: { week: { games: { bowling: 17 } }, all: { games: { bowling: 1234 } } } },
          });
        if (url.startsWith(base + 'ranks?'))
          return route.fulfill({ json: { rows: [{ name: 'サンプル', xp: 110, score: 120 }] } });
      }
      errors.push(url);
      return route.abort();
    });
    await page.goto(base);
    const loc = (s) => page.locator(s);
    const click = (s) => (mobile ? loc(s).tap() : loc(s).click());
    const cards = loc('#apGames .ap-card');
    assert.equal(await cards.count(), all.length);
    assert.equal(await loc('.ap-grid').count(), 1);
    const byId = Object.fromEntries(all.map((g) => [g.id, g]));
    const actual = await cards.evaluateAll(async (nodes) =>
      Promise.all(
        nodes.map(async (n) => {
          const img = n.querySelector('img');
          img.loading = 'eager';
          await img.decode();
          return [
            n.dataset.gameId,
            n.querySelector('.ap-cover').getAttribute('href'),
            n.querySelector('.ap-shot-title').textContent,
            img.src.startsWith('data:image/webp;base64,') && img.naturalWidth > 0,
          ];
        }),
      ),
    );
    assert.equal(new Set(actual.map((row) => row[0])).size, all.length);
    for (const [id, href, title, ok] of actual) {
      assert.equal(href, byId[id].href);
      assert.equal(title, byId[id].title);
      assert(ok, id);
    }
    for (const width of mobile
      ? [320, 360, 390, 430, 667, 844, 390]
      : [768, 821, 930, 1024, 1199, 1200, 1280, 1440, 1920, 1366]) {
      await page.setViewportSize({ width, height: mobile ? (width > 480 ? 390 : 844) : 850 });
      const bad = await page.evaluate(() => {
        const result = [];
        if (document.documentElement.scrollWidth > innerWidth) result.push('page');
        for (const e of document.querySelectorAll(
          '.ap-top,.ap-card,.ap-shot-title,.ap-caption,.ap-card-meta,.ap-tools',
        )) {
          if (e.scrollWidth > e.clientWidth + 2) result.push(e.className + ':' + e.textContent.slice(0, 28));
        }
        return result;
      });
      assert.deepEqual(bad, [], String(width));
    }
    await click('[data-lib-genre="ボード"]');
    assert.equal(await cards.count(), all.filter((g) => g.genre === 'ボード').length);
    await click('[data-lib-genre="すべて"]');
    if (await loc('.ap-mobile-search').isVisible()) await click('.ap-mobile-search');
    await loc('#libSearch').fill('ちぇす');
    assert.equal(await cards.count(), 1);
    await click('[data-lib-fav="chess"]');
    await click('[data-lib-open="chess"]');
    assert.equal(await loc('#apGameTitle').textContent(), 'チェス');
    assert.equal(await loc('#libGameDialog [data-play]').getAttribute('href'), '/dev/chess/');
    assert.equal(await loc('.ap-rules h3').count(), 2);
    await click('[data-lib-close]');
    await click('[data-lib-tab=favorites]');
    assert.equal(await cards.count(), 1);
    await click('[data-lib-tab=home]');
    await loc('#libSort').selectOption('popular');
    assert.equal(await cards.first().getAttribute('data-game-id'), 'bowling');
    await click('.ap-shuffle');
    await click('[data-lib-close]');
    // Check each launch target through the click handler, cancelling navigation.
    const links = await page.evaluate(() => {
      const links = [];
      document.addEventListener('click', (e) => {
        const a = e.target.closest('a[data-play]');
        if (a) {
          e.preventDefault();
          links.push(a.dataset.play);
        }
      });
      for (const a of document.querySelectorAll('.ap-card a[data-play]')) a.click();
      return links;
    });
    assert.equal(links.length, all.length);
    await page.reload();
    await click('[data-lib-genre="最近遊んだ"]');
    assert.equal(await cards.count(), all.length);
    await click('[data-lib-tab=ranking]');
    await click('[data-rm=xp]');
    await loc('.rankrow').first().waitFor();
    await click('#profileMenu summary');
    await click('[data-tab=profile]');
    assert.equal(await loc('[data-lib-tab=profile]').getAttribute('aria-current'), 'page');
    await click('.phead [data-edit]');
    await click('[data-panel="1"]');
    await click('[data-add="🏆"]');
    await click('[data-panel="2"]');
    await click('[data-tool=draw]');
    await click('#ps-paint canvas');
    await click('[data-panel="3"]');
    await loc('[name=name]').fill('ほしぞら');
    await loc('[name=bio]').fill('ゲーム好き <b>テスト</b>');
    await click('#detail [type=submit]');
    await page.reload();
    assert.equal(await loc('.phead h2').innerText(), 'ほしぞら');
    assert.equal(await loc('#profileAvatar canvas').count(), 1);
    assert.equal(await loc('.ps-page .ps-sticker').count(), 4);
    assert((await loc('.ps-page').innerText()).includes('<b>テスト</b>'));
    const saved = () => page.evaluate((k) => localStorage.getItem(k), profileKey);
    const before = await saved();
    await click('#profileMenu summary');
    await click('#profileMenu [data-edit]');
    await click('[data-tool=random]');
    await click('[data-tool=close]');
    assert.equal(await saved(), before);
    await click('[data-lib-tab=favorites]');
    assert.equal(await cards.count(), 1);
    assert.deepEqual(errors, []);
    console.log(mobile ? 'mobile' : 'desktop', all.length, 'covers, links, filters, profile, reload OK');
    await page.close();
  }
} finally {
  await browser.close();
}
