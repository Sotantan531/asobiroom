import { test, expect } from '@playwright/test';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { games } = require('../home-catalog.js');
const local = 'http://127.0.0.1:8765';
const startupControls = { kyudo: '#start', 'sector-01': '#start', 'sector-02': '#start', 'dobon-quiz': '#start' };
test.beforeEach(async ({ context }) => {
  await context.routeWebSocket('**/*', ws => ws.close());
  await context.route('**/*', route => {
    const req = route.request();
    const url = new URL(req.url());
    const read = ['GET', 'HEAD'].includes(req.method());
    if (read && url.origin === local) return route.continue();
    if (read && url.origin === 'https://cdn.jsdelivr.net' && url.pathname.startsWith('/npm/three@0.170.0/') && !url.search) return route.continue();
    return route.abort('blockedbyclient');
  });
});
test('catalog contains unique routes and IDs', () => {
  expect(games.length).toBeGreaterThanOrEqual(12);
  expect(new Set(games.map(g=>g.id)).size).toBe(games.length);
  expect(new Set(games.map(g=>g.href)).size).toBe(games.length);
});
for (const game of games) {
  test(game.id + ' boot smoke', async ({ page }, info) => {
    const errors = [], missing = [];
    page.on('pageerror', error => errors.push(error.message));
    page.on('response', response => {
      if (response.url().startsWith(local + '/') && response.status() >= 400 && !response.url().endsWith('/favicon.ico')) missing.push(response.status() + ' ' + response.url());
    });
    const response = await page.goto(game.href, { waitUntil: 'load' });
    expect(response?.ok()).toBeTruthy();
    // Fixed-position screens can have a zero-height body even when fully rendered.
    const startup = startupControls[game.id];
    if (startup) {
      await expect(page.locator(startup)).toBeVisible({ timeout: 15000 });
      await expect(page.locator(startup)).toBeEnabled();
    } else {
      await expect(page.locator('body')).toBeVisible();
    }
    await expect(page).toHaveTitle(/\S/);
    await page.screenshot({ path: info.outputPath('startup.png') });
    expect(missing).toEqual([]);
    expect(errors).toEqual([]);
  });
}
