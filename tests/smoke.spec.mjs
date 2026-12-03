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
  const reset = page.locator('#catalogReset');
  await expect(reset).toBeEnabled();
  await reset.click();
  await expect(search).toHaveValue('');
  await expect(cards).toHaveCount(12);
  await expect(reset).toBeDisabled();
  const columns = await page.locator('#shelf').evaluate(e=>getComputedStyle(e).gridTemplateColumns.split(/\s+/).length);
  expect(columns).toBe(info.project.name.startsWith('mobile') ? 2 : 4);
  expect(await page.evaluate(()=>document.documentElement.scrollWidth-document.documentElement.clientWidth)).toBeLessThanOrEqual(1);
  await page.screenshot({path:info.outputPath('home-search.png'),fullPage:true});
});
test('catalog reset restores query, genre, tags, sort and period using native activation', async ({page},info) => {
  await page.goto('/');
  const search = page.getByRole('searchbox',{name:'ゲーム検索'});
  const reset = page.locator('#catalogReset');
  const cards = page.locator('#shelf > [data-game]:not([hidden])');
  await expect(reset).toBeDisabled();
  await search.fill('野球');
  await page.locator('.catalog-genres button').filter({hasText:'スポーツ・体感'}).click();
  const detail=page.locator('.theater-filter-options');
  if (!(await detail.evaluate(el=>el.open))) await detail.locator('summary').click();
  await page.locator('[data-quick="rich"]').click();
  await page.locator('#catalogPeriod').selectOption('month');
  await page.locator('#catalogSort').selectOption('light');
  await expect(cards).toHaveCount(1);
  await expect(reset).toBeEnabled();
  if(info.project.name.startsWith('mobile')) await reset.tap(); else {await reset.focus();await page.keyboard.press('Enter');}
  await expect(search).toHaveValue('');
  await expect(page.locator('#catalogSort')).toHaveValue('popular');
  await expect(page.locator('#catalogPeriod')).toHaveValue('week');
  await expect(page.locator('.catalog-genres button[aria-pressed="true"]')).toHaveText('すべて');
  await expect(page.locator('[data-quick][aria-pressed="true"]')).toHaveCount(0);
  await expect(cards).toHaveCount(12);
  await expect(reset).toBeDisabled();
  await search.fill('不存在のテスト文字列');
  await expect(cards).toHaveCount(0);
  await page.locator('#catalogSearchClear').click();
  await expect(search).toHaveValue('');
  await expect(cards).toHaveCount(12);
  await expect(reset).toBeDisabled();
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

test('phase 6: favorites and theme survive navigation and reload', async ({page}) => {
  await page.goto('/', {waitUntil:'load'});
  const search = page.getByRole('searchbox', {name:'ゲーム検索'});
  await search.fill('ビリヤード');
  const favorite = page.locator('#shelf [data-game="billiards"] .catalog-favorite');
  await expect(favorite).toHaveAttribute('aria-pressed','false');
  await favorite.click();
  await expect(favorite).toHaveAttribute('aria-pressed','true');
  const theme = page.locator('.asobi-theme-select');
  await theme.selectOption('dark');
  await expect(page.locator('html')).toHaveAttribute('data-asobi-theme','dark');
  await page.reload({waitUntil:'load'});
  await expect(favorite).toHaveAttribute('aria-pressed','true');
  await expect(theme).toHaveValue('dark');
  await expect(page.locator('html')).toHaveAttribute('data-asobi-theme','dark');
  await theme.selectOption('light');
  await expect(page.locator('html')).toHaveAttribute('data-asobi-theme','light');
  await favorite.click();
  await page.reload({waitUntil:'load'});
  await expect(favorite).toHaveAttribute('aria-pressed','false');
  await expect(theme).toHaveValue('light');
});
test('phase 6: guide and public information routes are reachable', async ({page,request}) => {
  const routes = new Set(['/games.html','/about.html','/updates.html','/credits.html','/privacy-policy.html','/contact.html']);
  await page.goto('/games.html',{waitUntil:'load'});
  for (const href of await page.locator('main a[href]').evaluateAll(nodes=>nodes.map(a=>a.getAttribute('href')))) {
    const url=new URL(href,local+'/games.html');
    if(url.origin!==local) continue;
    if(url.pathname==='/games.html' && url.hash) {
      const id=decodeURIComponent(url.hash.slice(1));
      expect(await page.evaluate(id=>!!document.getElementById(id),id),'guide anchor '+id).toBeTruthy();
    } else routes.add(url.pathname+url.search);
  }
  for(const game of games) routes.add(game.href);
  for(const path of routes) {
    const response=await request.get(local+path,{maxRedirects:0});
    // The static server may redirect directory paths to trailing-slash URLs.
    if(response.status()===301 || response.status()===302 || response.status()===308) {
      const redirect=new URL(response.headers().location,local+path);
      expect(redirect.origin).toBe(local);
      const target=await request.get(redirect.href,{maxRedirects:0});
      expect(target.ok(),path).toBeTruthy();
    } else expect(response.ok(),path).toBeTruthy();
  }
});


test('phase 6: Crystal Pop sound preference survives reload', async ({page})=>{
  await page.goto('/crystal-pop/');
  const sound=page.locator('#sound');
  await expect(sound).toHaveAttribute('aria-pressed','true');
  await sound.click();
  await expect(sound).toHaveAttribute('aria-pressed','false');
  await page.reload();
  await expect(sound).toHaveAttribute('aria-pressed','false');
  await sound.click();
  await page.reload();
  await expect(sound).toHaveAttribute('aria-pressed','true');
});
test('phase 6: community period and offline status remain consistent', async ({page})=>{
  let fail=false;
  await page.route('**/api/community?period=*',async route=>{
    const period=new URL(route.request().url()).searchParams.get('period');
    if(fail){await route.fulfill({status:503,headers:{'access-control-allow-origin':'*'},body:'unavailable'});return;}
    await route.fulfill({headers:{'access-control-allow-origin':'*'},json:{leaderboard:[{name:period==='month'?'月間テスト':'週間テスト',xp:10,avatar:'🐣|classic'}],feed:[]}});
  });
  await page.goto('/');
  await expect(page.locator('#arcadeLeaderboard')).toContainText('週間テスト');
  await expect(page.locator('#arcadePlayedCount')).toHaveText('0 / 12');
  await expect(page.locator('#arcadeTotalStarts')).toHaveText('0');
  await page.locator('.arcade-game-history summary').click();
  await expect(page.locator('#arcadeGameHistory a')).toHaveCount(12);
  await page.locator('#asobiCommunity [data-period="month"]').click();
  await expect(page.locator('#arcadeLeaderboard')).toContainText('月間テスト');
  fail=true;
  await page.locator('#arcadeReload').click();
  await expect(page.locator('#arcadeNetworkStatus')).toContainText('前回取得した');
  await expect(page.locator('#arcadeLeaderboard')).toContainText('月間テスト');
  await page.locator('#asobiCommunity [data-period="all"]').click();
  await expect(page.locator('#arcadeLeaderboard')).toContainText('取得できませんでした');
  await expect(page.locator('#arcadeLeaderboard')).not.toContainText('月間テスト');
});


test('phase 7: result sharing keeps independent controls and valid links for all games',async ({page})=>{
  await page.goto('/');
  await page.addScriptTag({url:local+'/asobi-share.js'});
  await page.evaluate(()=>{
    Object.defineProperty(navigator,'clipboard',{configurable:true,value:{writeText:async value=>{window.__sharedText=value;}}});
    Object.defineProperty(navigator,'share',{configurable:true,value:async()=>{throw new Error('unavailable');}});
    const host=document.createElement('section');host.id='shareTestFixture';
    document.body.append(host);
    for(const id of ['shareA','shareB']){const el=document.createElement('p');el.id=id;host.append(el);}
  });
  for(const game of games){
    await page.evaluate(id=>window.asobiShare.mount(document.querySelector('#shareA'),id,['TEST RESULT','123点']),game.id);
    const controls=page.locator('#shareA + .asobi-share-result');
    await expect(controls.getByRole('button')).toHaveCount(3);
    await controls.getByRole('button',{name:'結果を共有',exact:true}).click();
    await expect.poll(()=>page.evaluate(()=>window.__sharedText)).toContain('https://asobiroom.net'+game.href);
    await expect.poll(()=>page.evaluate(()=>window.__sharedText)).toContain('123点');
  }
  await page.evaluate(()=>window.asobiShare.mount(document.querySelector('#shareB'),'bowling',['TEST SECOND']));
  await expect(page.locator('#shareTestFixture .asobi-share-result')).toHaveCount(2);
  await page.evaluate(()=>window.asobiShare.remove(document.querySelector('#shareA')));
  await expect(page.locator('#shareTestFixture .asobi-share-result')).toHaveCount(1);
  await expect(page.locator('#shareB + .asobi-share-result')).toBeVisible();
});
test('phase 7: Gunman sound button state matches its persisted preference',async ({page})=>{
  await page.goto('/gunman.html');
  const mute=page.locator('#mute');
  await expect(mute).toHaveAttribute('aria-pressed','true');
  await mute.click();
  await expect(mute).toHaveAttribute('aria-pressed','false');
  await page.reload();
  await expect(mute).toHaveAttribute('aria-pressed','false');
  await mute.click();
  await expect(mute).toHaveAttribute('aria-pressed','true');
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
    // Every public game must provide a working branded return to the catalog.
    // A modal blocks the page header by design. Test the real, clickable home
    // link inside the startup modal when one is present, never force-click it.
    const startupModal = {'zero-dive':'#startModal','billiards':'#startOverlay','bowling':'#modal'}[game.id];
    const brand= startupModal
      ? page.locator(startupModal+' .asobi-modal-home')
      : page.locator('.asobi-unified-brand:visible').first();
    if(startupModal) await expect(page.locator(startupModal)).toBeVisible();
    await expect(brand).toBeVisible();
    await expect(brand).toHaveAccessibleName('asobiroom ホームへ戻る');
    if (startupModal) await expect(brand).toHaveAttribute('href','/');
    await brand.click();
    await expect(page).toHaveURL(local+'/');
    await expect(page.locator('#shelf [data-game]')).toHaveCount(games.length);
  });
}
