import { test, expect } from '@playwright/test';
import { createRequire } from 'node:module';
const require = createRequire(import.meta.url);
const { games } = require('../home-catalog.js');
const local = 'http://127.0.0.1:8765';
const startupControls = { kyudo: '#start', 'sector-01': '#start', 'sector-02': '#start' };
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
    if (game.id === 'dobon-quiz') {
      // The initial menu offers difficulty selection; #start is the in-game retry control.
      await expect(page.locator('#menu')).toBeVisible();
      const levels = page.locator('#levels > button');
      await expect(levels).toHaveCount(3);
      await expect(levels.first()).toBeVisible();
      const playable = page.locator('#levels > button:enabled').first();
      await expect(playable).toBeVisible();
      await page.screenshot({ path: info.outputPath('difficulty-menu.png') });
      await playable.click();
      await expect(page.locator('#menu')).toBeHidden();
      await expect(page.locator('#prompt')).toContainText('不正解は1つ');
      await expect(page.locator('#choices button.tile')).toHaveCount(11);
      await expect(page.locator('#choices button.tile').first()).toBeVisible();
      await expect(page.locator('#time')).toHaveText(/^(?:[1-7]?\d|80)$/);
      await expect(page.locator('#home')).toBeVisible();
      await page.screenshot({ path: info.outputPath('active-round.png') });
      await page.locator('#home').click();
      await expect(page.locator('#menu')).toBeVisible();
      await expect(page.locator('#choices button.tile')).toHaveCount(0);
    } else if (startup) {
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
