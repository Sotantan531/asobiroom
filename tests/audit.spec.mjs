import { test, expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { isolate, local } from './isolation.mjs';

const { games } = createRequire(import.meta.url)('../home-catalog.js');

const heavyScenes = new Set(['sector-01', 'sector-02', 'billiards', 'bowling', 'homerun-impact', 'kyudo']);

const starts = {
  'sector-01': '#start', 'sector-02': '#start', billiards: '#startButton',
  bowling: '#newGame', 'homerun-impact': '#start', kyudo: '#start',
  gunman: '[data-mode="practice"]', 'zero-dive': '#startBtn',
  'dobon-quiz': '#levels > button:enabled', 'choice-ten': '#start',
  'crystal-pop': '[data-mode="easy"]',
};

for (const game of games) {
  test(game.id, async ({ context, page }, info) => {
    const report = { route: game.href, viewport: page.viewportSize(), project: info.project.name,
      browser: page.context().browser().version(), steps: [], errors: [], browserConsoleErrors: [], localErrors: [] };
    await isolate(context);
    page.on('pageerror', error => report.errors.push(error.message));
    page.on('console', message => {
      if (message.type() === 'error' && !message.text().startsWith('Failed to load resource')) {
        report.browserConsoleErrors.push(message.text());
      }
    });
    page.on('response', response => {
      if (response.url().startsWith(local + '/') && response.status() >= 400 &&
          !response.url().endsWith('/favicon.ico')) report.localErrors.push(response.url());
    });
    const tap = async selector => {
      const control = page.locator(selector).first();
      const mobile = info.project.name.startsWith('mobile-');
      if (heavyScenes.has(game.id)) {
        await expect(control).toBeVisible({ timeout: 18000 });
        await expect(control).toBeEnabled({ timeout: 18000 });
        const point = await control.evaluate(element => {
          element.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' });
          const rect = element.getBoundingClientRect();
          return { x: rect.x + rect.width / 2, y: rect.y + rect.height / 2 };
        });
        if (mobile) await page.touchscreen.tap(point.x, point.y);
        else await page.mouse.click(point.x, point.y);
      } else if (mobile) await control.tap({ timeout: 18000 });
      else await control.click({ timeout: 18000 });
      report.steps.push(selector);
    };
    const drag = async (selector, from, to, hold = 0) => {
      const control = page.locator(selector);
      await expect(control).toBeVisible();
      await control.evaluate(element => element.scrollIntoView({ block: 'nearest', inline: 'nearest', behavior: 'instant' }));
      const box = await control.boundingBox();
      const point = ([x, y]) => ({ x: box.x + x * box.width, y: box.y + y * box.height });
      const startPoint = point(from);
      const endPoint = point(to);
      if (info.project.name === 'mobile-chromium') {
        const session = await context.newCDPSession(page);
        try {
          await session.send('Input.dispatchTouchEvent', { type: 'touchStart', touchPoints: [startPoint] });
          if (hold) await page.waitForTimeout(hold);
          await session.send('Input.dispatchTouchEvent', { type: 'touchMove', touchPoints: [endPoint] });
          await session.send('Input.dispatchTouchEvent', { type: 'touchEnd', touchPoints: [] });
        } finally {
          await session.detach();
        }
        report.steps.push(selector + ' touch gesture');
      } else {
        await page.mouse.move(startPoint.x, startPoint.y);
        await page.mouse.down();
        if (hold) await page.waitForTimeout(hold);
        await page.mouse.move(endPoint.x, endPoint.y);
        await page.mouse.up();
        report.steps.push(selector + ' mouse gesture');
      }
    };
    const capture = name => page.screenshot({ path: info.outputPath(name + '.png'), timeout: 20000 });
    const visible = selector => expect(page.locator(selector)).toBeVisible({ timeout: 12000 });
    try {
      expect((await page.goto(game.href)).ok()).toBeTruthy();
      if (starts[game.id]) await expect(page.locator(starts[game.id]).first()).toBeEnabled({ timeout: 35000 });
      await capture('title');
      if (info.project.name.startsWith('mobile-')) {
        const { width, height } = report.viewport;
        await page.setViewportSize({ width: height, height: width });
        await capture('title-landscape');
        await page.setViewportSize(report.viewport);
      }
      if (game.id === 'billiards') await tap('[data-player="local"]');
      if (game.id === 'sector-02') {
        // Use the longer supported difficulty for the UI flow. The rules suite covers all three timers.
        await tap('[data-difficulty="easy"]');
        await expect(page.locator('[data-difficulty="easy"]')).toHaveAttribute('aria-pressed', 'true');
      }
      if (game.id === 'bowling') {
        // High quality is the default; verify its backing resolution before the
        // software-rendered runner uses balanced for the longer physics flow.
        await expect(page.locator('#qualitySetting')).toHaveValue('high');
        await expect(page.locator('#scene')).toHaveAttribute('data-quality','high');
        const hd=await page.locator('#scene').evaluate(c=>({width:c.width,css:c.getBoundingClientRect().width,dpr:Math.min(2,Math.max(1,devicePixelRatio||1)),aa:c.getContext('webgl2')?.getContextAttributes()?.antialias}));
        expect(hd.width).toBeGreaterThanOrEqual(Math.floor(hd.css*hd.dpr)-1);
        // AA may be denied by software WebGL; record the actual negotiated context.
        report.steps.push('High quality WebGL antialias: '+String(hd.aa));
        await expect(page.locator('#scene')).toHaveAttribute('data-venue','classic');
        await expect(page.locator('#scene')).toHaveAttribute('data-reflections','on');
        await expect.poll(async()=>Number(await page.locator('#scene').getAttribute('data-render-count'))).toBeGreaterThan(0);
        await capture('classic-venue-high');
        // A real viewport resize may redraw. Require a quiet interval after layout settles.
        await expect.poll(async()=>page.locator('#scene').evaluate(async canvas=>{const before=canvas.dataset.renderCount;await new Promise(r=>setTimeout(r,900));return canvas.dataset.renderCount===before;}),{timeout:12000}).toBe(true);
        await page.locator('#qualitySetting').selectOption('balanced');
      }
      if (starts[game.id]) await tap(starts[game.id]);
      if (game.id === 'bowling') {
        await expect(page.locator('#scene')).toHaveAttribute('data-quality','balanced');
        await expect(page.locator('#scene')).toHaveAttribute('data-reflections','off');
        await expect(page.locator('#modal')).toBeHidden();
        const surface=await page.locator('#scene').evaluate(c=>c.width*c.height);
        expect(surface).toBeLessThanOrEqual(480000);
        await tap('#manual summary');
        await tap('#rollButton');
      }
      if (game.id === 'billiards') await expect(page.locator('#coinOverlay')).toBeHidden({ timeout: 18000 });
      if (['sector-01', 'sector-02', 'kyudo'].includes(game.id)) await visible('#hud');
      // The enemy approaches while the harness samples frames. Exercise the controls first.
      if (game.id === 'sector-02') {
        if (info.project.name === 'desktop') {
          for (const key of ['KeyA', 'KeyS', 'KeyE']) await page.keyboard.press(key);
          report.steps.push('A / S / E look and unlock');
        } else {
          await tap('#lookLeft');
          await expect(page.locator('#viewLabel')).toHaveText('LEFT CORRIDOR');
          await tap('#lookFront');
          await expect(page.locator('#viewLabel')).toHaveText('LOCKED ENTRANCE');
          await tap('#action');
        }
      }
      report.metrics = await page.evaluate(async () => {
        const times = [];
        const start = performance.now();
        await new Promise(resolve => {
          function frame(now) {
            times.push(now);
            if (performance.now() - start < 2500) requestAnimationFrame(frame);
            else resolve();
          }
          requestAnimationFrame(frame);
        });
        const gaps = times.slice(1).map((time, i) => time - times[i]).sort((a, b) => a - b);
        const navigation = performance.getEntriesByType('navigation')[0];
        return {
          frames: times.length,
          sampleMs: Math.round(performance.now() - start),
          fps: gaps.length ? +(gaps.length * 1000 / (times.at(-1) - times[0])).toFixed(1) : null,
          p95Ms: gaps.length ? +gaps[Math.ceil(gaps.length * .95) - 1].toFixed(1) : null,
          loadMs: Math.round(navigation.loadEventEnd),
          jsHeapBytes: performance.memory?.usedJSHeapSize ?? null,
          horizontalOverflowPx: Math.max(0, document.documentElement.scrollWidth - document.documentElement.clientWidth),
        };
      });
      // Inspect actual backing surfaces, not just CSS dimensions. No CI FPS threshold:
      // software rendering and shared runner load differ from physical devices.
      report.metrics.canvasSurfaces = await page.locator('canvas:visible').evaluateAll(nodes=>nodes.map(c=>({id:c.id,width:c.width,height:c.height,cssWidth:Math.round(c.getBoundingClientRect().width),cssHeight:Math.round(c.getBoundingClientRect().height)})));
      if(game.id==='zero-dive'){
        const sea=page.locator('#sea');
        const backing=await sea.evaluate(c=>({width:c.width,height:c.height}));
        expect(backing.width).toBeGreaterThan(0);
        expect(backing.height).toBeGreaterThan(0);
        expect(backing.width).toBeLessThanOrEqual(1200);
        expect(backing.height).toBeLessThanOrEqual(850);
        const launch=await page.locator('#launchSea').evaluate(c=>({width:c.width,height:c.height}));
        expect(launch.width).toBeGreaterThan(0);
        expect(launch.height).toBeGreaterThan(0);
        expect(launch.width).toBeLessThanOrEqual(960);
        expect(launch.height).toBeLessThanOrEqual(720);
      }
      switch (game.id) {
        case 'sector-01':
          if (info.project.name === 'desktop') {
            await page.keyboard.down('KeyW');
            await page.waitForTimeout(900);
            await page.keyboard.up('KeyW');
            report.steps.push('W movement');
          } else await tap('#run');
          break;
        case 'billiards': {
          // Interrupt a real drag before release. No shot should start, and
          // a new drag must work without the old capture blocking it.
          const track=page.locator('#powerTrack');
          await track.evaluate(el=>el.scrollIntoView({block:'nearest',behavior:'instant'}));
          const box=await track.boundingBox();
          await page.mouse.move(box.x+box.width*.5,box.y+box.height*.65);
          await page.mouse.down();
          try {
            await expect(track).toHaveClass(/dragging/);
            await page.evaluate(()=>window.dispatchEvent(new Event('blur')));
            await expect(track).toHaveAttribute('aria-valuenow','0');
            await expect(track).not.toHaveClass(/dragging/);
          } finally {await page.mouse.up();}
          await expect(track).toHaveAttribute('aria-valuenow','0');
          report.steps.push('interrupted power drag resets without shooting');
          await drag('#powerTrack', [.5, .2], [.5, .85]); break;
        }
        case 'darts': {
          // Decorative wire must preserve all playable sectors and stay out of input hit testing.
          await expect(page.locator('#boardWire > circle')).toHaveCount(6);
          await expect(page.locator('#boardWire > path')).toHaveCount(20);
          await expect(page.locator('#boardWire')).toHaveAttribute('pointer-events','none');
          await expect(page.locator('#board [id^="led-"]')).toHaveCount(82);
          const shots = page.locator('#history .record');
          for (let attempt = 0; attempt < 3 && !(await shots.count()); attempt++) {
            await drag('#stage', [.5, .83], [.5, .38]);
            await page.waitForTimeout(1200);
          }
          await expect(shots.first()).toBeAttached({ timeout: 8000 });
          break;
        }
        case 'homerun-impact':
          await expect(page.locator('#pitchLabel')).toContainText('投球準備', { timeout: 45000 });
          // Right click and repeated Space cannot begin an intentional swing.
          const field=page.locator('#field');
          const rect=await field.boundingBox();
          await page.mouse.move(rect.x+rect.width*.5,rect.y+rect.height*.5);
          await page.mouse.down({button:'right'});
          try { expect(await field.evaluate(el=>el.hasPointerCapture(1))).toBe(false); }
          finally { await page.mouse.up({button:'right'}); }
          await page.evaluate(()=>document.querySelector('#field').dispatchEvent(new KeyboardEvent('keydown',{key:' ',code:'Space',repeat:true,bubbles:true,cancelable:true})));
          await tap('#field');
          await expect(page.locator('#left')).not.toHaveText('10', { timeout: 20000 });
          break;
        case 'kyudo': await expect(page.locator('#hold')).toBeEnabled({ timeout: 15000 }); await drag('#hold', [.5, .5], [.55, .5], 2200); break;
        case 'gunman':
          await expect(page.locator('#signalBig')).toHaveText('FIRE!', { timeout: 10000 });
          await tap('#world');
          break;
        case 'zero-dive': await expect(page.locator('#launchCurtain')).toBeHidden(); await tap('#plusBtn'); await tap('#goBtn'); await visible('#answerNext'); break;
        case 'dobon-quiz':
          await tap('#choices button.tile');
          await expect(page.locator('#choices .pending')).toHaveCount(0, { timeout: 8000 });
          break;
        case 'choice-ten': await tap('#answerA'); break;
        case 'crystal-pop': await drag('#board', [.24, .24], [.37, .24]); break;
      }
      await capture('play');
      switch (game.id) {
        case 'sector-01': await tap('#pause'); await visible('dialog[open]'); await tap('#back'); await visible('#start'); break;
        case 'sector-02':
          await expect(page.locator('#terminal h2')).toHaveText('屋敷に捕まった', { timeout: 35000 });
          await expect(page.locator('#manorAttemptReview')).toContainText('最高解錠率');
          await expect(page.locator('#manorAttemptReview')).toContainText('解錠成功');
          await capture('result');
          await tap('#confirm');
          await tap('#pause');
          await tap('#back');
          await visible('#start');
          break;
        case 'billiards': await tap('#menuButton'); await visible('#startButton'); break;
        case 'darts':
          await tap('#settings');
          await visible('#modal');
          break;
        case 'bowling': {
          await expect(page.locator('#rollButton')).toBeEnabled({ timeout: 45000 });
          await capture('settled');
          const scoreBefore=await page.locator('#scoreTotal').textContent();
          const pinsBefore=await page.locator('#pinsCount b').textContent();
          await tap('#lastReplay');
          await visible('#replayCanvas');
          await tap('#replaySpeed');
          await expect(page.locator('#replaySpeed')).toHaveAttribute('aria-pressed','true');
          await page.locator('#replaySeek').evaluate(input=>{input.value=String(Number(input.max)/2);input.dispatchEvent(new Event('input',{bubbles:true}));});
          await expect(page.locator('#replayPlay')).toHaveText('再生');
          await capture('replay');
          await tap('#replayClose');
          await expect(page.locator('#modal')).toBeHidden();
          await expect(page.locator('#scoreTotal')).toHaveText(scoreBefore);
          await expect(page.locator('#pinsCount b')).toHaveText(pinsBefore);
          await expect(page.locator('#rollButton')).toBeEnabled();
          await tap('#settings');
          await visible('#newGame');
          await expect(page.locator('#qualitySetting')).toHaveValue('balanced');
          await page.locator('#qualitySetting').selectOption('high');
          await tap('#resume');
          await expect(page.locator('#scene')).toHaveAttribute('data-quality','high');
          await expect(page.locator('#scoreTotal')).toHaveText(scoreBefore);
          await expect(page.locator('#pinsCount b')).toHaveText(pinsBefore);
          break;
        }
        case 'kyudo': await visible('#nextArrow'); await tap('#pauseButton'); await tap('#pauseHome'); await visible('#start'); break;
        case 'gunman':
          for (let attempt = 1; attempt < 5; attempt++) {
            await tap('#next');
            await tap('#world');
          }
          await visible('#result');
          await expect(page.locator('#times .reaction-sample')).toHaveCount(5);
          await capture('result');
          await tap('#next');
          await tap('#home');
          await visible('[data-mode="practice"]');
          break;
        case 'zero-dive':
          for (let round = 0; round < 10; round++) {
            if (round > 0) { await tap('#goBtn'); await visible('#answerNext'); }
            const question = await page.locator('#questionText').textContent();
            await tap('#answerNext');
            if (round < 9) await expect(page.locator('#questionText')).not.toHaveText(question);
          }
          await visible('#resultModal');
          await capture('result');
          await tap('#restartBtn');
          break;
        case 'dobon-quiz':
          while (!(await page.locator('#result h2').count())) {
            const tile = page.locator('#choices button.tile:enabled').first();
            if (!(await tile.count())) break;
            await tap('#choices button.tile:enabled');
            await expect(page.locator('#choices .pending')).toHaveCount(0, { timeout: 8000 });
          }
          await visible('#result h2');
          await expect(page.locator('#dobonReview li')).toHaveCount(11);
          await expect(page.locator('#dobonReview .review-wrong')).toHaveCount(1);
          await expect(page.locator('#dobonReview .review-selection')).toHaveCount(11);
          await expect(page.locator('#dobonReview .review-selection').filter({hasText:'選択済み'})).not.toHaveCount(0);
          await capture('result');
          await tap('dialog.finale[open] button.action');
          await tap('#start');
          await visible('#prompt');
          await tap('#home');
          await visible('#menu');
          break;
        case 'choice-ten':
          if (await page.locator('#again').isVisible()) {
            await visible('#roundReview summary');
            await visible('#sameTheme');
            await capture('result');
            await tap('#sameTheme');
          }
          await tap('#menu');
          await visible('#start');
          break;
        case 'crystal-pop': await tap('#pause'); await tap('#backMenu'); await visible('[data-mode="easy"]'); break;
      }
      expect(report.errors).toEqual([]);
      expect(report.localErrors).toEqual([]);
    } catch (error) {
      report.failure = error.message;
      await page.screenshot({ path: info.outputPath('last-state.png'), timeout: 7000 }).catch(() => {});
      throw error;
    } finally {
      // Preserve a compact evidence row in CI logs as well as the ZIP.
      console.log('ASOBI_QUALITY '+JSON.stringify({game:game.id,project:report.project,metrics:report.metrics??null,steps:report.steps,errors:report.errors,localErrors:report.localErrors,failure:report.failure??null}));
      await writeFile(info.outputPath('observation.json'), JSON.stringify(report, null, 2) + '\n');
    }
  });
}
