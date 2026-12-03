import { test, expect } from '@playwright/test';
import { createRequire } from 'node:module';
import { isolate, local } from './isolation.mjs';

const { games } = createRequire(import.meta.url)('../home-catalog.js');
const startupControls = {
  kyudo: '#start', 'sector-01': '#start', 'sector-02': '#start', bowling: '#newGame',
  'homerun-impact': '#start', billiards: '#startButton',
};
test.beforeEach(async ({ context }) => isolate(context));
test('catalog contains unique routes and IDs', () => {
  expect(games.length).toBeGreaterThanOrEqual(12);
  expect(new Set(games.map(g=>g.id)).size).toBe(games.length);
  expect(new Set(games.map(g=>g.href)).size).toBe(games.length);
});
test('catalog search composes with filters and random', async ({page},info) => {
  const response = await page.goto('/', {waitUntil:'load'});
  expect(response?.ok()).toBeTruthy();
  const search = page.getByRole('searchbox', {name:'ゲーム検索'});
  await expect(search).toBeVisible();
  const cards = page.locator('#shelf > [data-game]:not([hidden])');
  await expect(cards).toHaveCount(12);
  await search.fill('びりやーど');
  await expect(cards).toHaveCount(1);
  await expect(cards.first()).toHaveAttribute('data-game','billiards');
  await page.locator('#catalogRandom').click();
  await expect(page.locator('#shelf .catalog-picked')).toHaveAttribute('data-game','billiards');
  await search.fill('不存在のテスト文字列');
  await expect(cards).toHaveCount(0);
  await expect(page.locator('#catalogRandom')).toBeDisabled();
  await page.locator('#catalogReset').click();
  await expect(search).toHaveValue('');
  await expect(cards).toHaveCount(12);
  const columns = await page.locator('#shelf').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(/\s+/).length);
  expect(columns).toBe(info.project.name.startsWith('mobile') ? 2 : 4);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({path:info.outputPath('home-search.png'),fullPage:true});
});
test('crystal practice is isolated and repeatable', async ({page},info) => {
  const errors=[];page.on('pageerror',e=>errors.push(e.message));
  await page.goto('/crystal-pop/');
  const before=await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('crystal-pop-best-')).map(k=>[k,localStorage.getItem(k)]));
  // Intercept record methods only to verify that practice emits no score/activity.
  await page.evaluate(()=>{window.__practiceCalls=[];for(const [name,method]of [['asobiActivity','play'],['asobiPlayer','record']]){const api=window[name];if(api&&typeof api[method]==='function'){const old=api[method];api[method]=function(...args){window.__practiceCalls.push([name,method,...args]);return old.apply(this,args);};}}});
  await page.locator('#practiceLesson').selectOption('all');
  await page.locator('#practiceStart').click();
  await expect(page.locator('#modeTag')).toContainText('PRACTICE');
  await expect(page.locator('#practiceControls')).toBeVisible();
  await expect(page.locator('#score')).toHaveText('0');
  const box=await page.locator('#board').boundingBox();expect(box).toBeTruthy();
  const point=i=>({x:box.x+((i%8)+.5)*box.width/8,y:box.y+(Math.floor(i/8)+.5)*box.height/8});
  for(const i of [27,28]){const p=point(i);if(info.project.name.startsWith('mobile'))await page.touchscreen.tap(p.x,p.y);else await page.mouse.click(p.x,p.y);}
  await expect.poll(async()=>Number((await page.locator('#score').textContent()).replace(/,/g,'')),{timeout:20000}).toBeGreaterThan(0);
  await page.screenshot({path:info.outputPath('crystal-practice.png')});
  await page.locator('#practiceReset').click();await expect(page.locator('#score')).toHaveText('0');
  await page.locator('#practiceExit').click();await expect(page.locator('#menu')).toBeVisible();
  expect(await page.evaluate(()=>Object.keys(localStorage).filter(k=>k.startsWith('crystal-pop-best-')).map(k=>[k,localStorage.getItem(k)]))).toEqual(before);
  expect(await page.evaluate(()=>window.__practiceCalls)).toEqual([]);
  expect(errors).toEqual([]);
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
      await expect(page.locator(startup)).toBeVisible({ timeout: game.id === 'bowling' ? 30000 : 15000 });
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
