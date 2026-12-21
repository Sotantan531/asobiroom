import assert from 'node:assert/strict';
import { labels } from './life-jackpot/catalog.js';
import { marker } from './life-jackpot/card.js';

// A nonempty canvas is not proof that its composited layer survived a
// resize. Look for the six bright text fields in the actual screenshot.
async function assertPrinted(p) {
  await p.evaluate(
    () => new Promise((resolve) => requestAnimationFrame(() => requestAnimationFrame(() => resolve()))),
  );
  const r = await p.locator('#keepsake').boundingBox();
  const shot = await p.screenshot({
    clip: {
      x: r.x + r.width * 0.1,
      y: r.y + (r.height * 752) / 1160,
      width: r.width * 0.8,
      height: (r.height * 252) / 1160,
    },
    scale: 'css',
  });
  const amounts = await p.evaluate(async (data) => {
    const bytes = Uint8Array.from(atob(data), (c) => c.charCodeAt(0));
    const bitmap = await createImageBitmap(new Blob([bytes], { type: 'image/png' }));
    const box = document.createElement('canvas');
    const w = (box.width = bitmap.width),
      h = (box.height = bitmap.height);
    const ctx = box.getContext('2d');
    ctx.drawImage(bitmap, 0, 0);
    bitmap.close();
    const pixels = ctx.getImageData(0, 0, w, h).data;
    const bins = Array(6).fill(0);
    for (let y = 0; y < h; y++)
      for (let x = 0; x < w; x++) {
        const i = (y * w + x) * 4;
        if (pixels[i] > 145 && pixels[i + 1] > 145) bins[Math.floor((y * 3) / h) * 2 + Math.floor((x * 2) / w)]++;
      }
    return bins.map((n) => (n * 6) / (w * h));
  }, shot.toString('base64'));
  assert(
    amounts.every((n) => n > 0.008),
    'Printed stats missing after resize ' + JSON.stringify(amounts),
  );
}

// Exercise a real saved life. The song must never alter the printed pixels
// or navigate into replay while a finger is crossing the bottom row.
export async function tryMelody(p, mobile, entry) {
  const play = p.locator('#melodyPlay'),
    rail = p.locator('#melodyLine');
  const run = () => (mobile ? play.tap() : play.click());
  const image = (selector) => p.locator(selector).evaluate((c) => c.toDataURL());
  const print = await image('#keepsake');
  const original = p.viewportSize();
  await p.mouse.move(1, 1);
  await p.setViewportSize(mobile ? { width: 844, height: 390 } : { width: 390, height: 844 });
  await assertPrinted(p);
  await p.setViewportSize(original);
  await assertPrinted(p);
  assert.equal(await image('#keepsake'), print);
  const activate = (i) => p.waitForFunction((i) => document.getElementById('sleeve').dataset.note === String(i), i);
  await run();
  await activate(1);
  // The shared pause menu covers part of the card at desktop widths.
  await assertPrinted(p);
  await p.keyboard.press('p');
  await p.waitForFunction(() => AsobiRoom.clock.paused);
  const key = await rail.inputValue(),
    held = await image('#melodyPicture');
  await p.waitForTimeout(770);
  assert.equal(await rail.inputValue(), key);
  assert.equal(await image('#melodyPicture'), held);
  await p.keyboard.press('p');
  await p.waitForFunction(() => !AsobiRoom.clock.paused);
  await activate(Number(key) + 1);
  await run();
  assert.equal(await p.isVisible('#cardMemory'), false);
  const cdp = mobile ? await p.context().newCDPSession(p) : null;
  const order = Array.from({ length: 12 }, (_, i) => i);
  for (const keys of [order, order.slice().reverse()]) {
    const a = await p.locator('#keepsake').boundingBox();
    const x = (i) => a.x + (a.width * marker(i)) / 100,
      y = a.y + (a.height * 1020) / 1160;
    await p.evaluate(() => {
      window.tuneHits = [];
      const sleeve = document.getElementById('sleeve');
      const observer = new MutationObserver(() => {
        if (!sleeve.dataset.note) return;
        tuneHits.push(Number(sleeve.dataset.note));
        if (tuneHits.length === 12) observer.disconnect();
      });
      observer.observe(sleeve, { attributes: true, attributeFilter: ['data-note'] });
    });
    if (cdp) {
      for (const [type, i] of [
        ['touchStart', keys[0]],
        ['touchMove', keys[11]],
        ['touchEnd', null],
      ]) {
        await cdp.send('Input.dispatchTouchEvent', {
          type,
          touchPoints: i === null ? [] : [{ id: 3, x: x(i), y }],
        });
      }
    } else {
      await p.mouse.move(x(keys[0]), y);
      await p.mouse.down();
      await p.mouse.move(x(keys[11]), y);
      await p.mouse.up();
    }
    await p.waitForFunction(() => tuneHits.length === 12);
    assert.deepEqual(await p.evaluate(() => tuneHits), keys);
    const row = entry.log[keys.at(-1)];
    const most = Math.max(...row.v);
    await p.waitForFunction(
      (age) =>
        document.getElementById('melodyAge').textContent === age + '歳' &&
        !document.getElementById('cardMemory').hidden,
      row.age,
    );
    assert.equal(await p.textContent('#melodyLead'), labels[row.v.indexOf(most)] + ' ＋' + most);
    assert(await p.isVisible('#ending'));
    assert.equal(await image('#keepsake'), print);
  }
  await cdp?.detach();
  await rail.focus();
  await p.keyboard.press('ArrowRight');
  await activate(1);
  await p.keyboard.press('End');
  await activate(11);
  assert((await rail.getAttribute('aria-valuetext')).startsWith(entry.log[11].age + '歳'));
  await p.keyboard.press('Escape');
  assert.equal(await p.isVisible('#cardMemory'), false);
  await run();
  await activate(0);
  assert.equal(await image('#keepsake'), print);
  // The caller immediately enters full replay, then checks album integrity.
}

// Scrub a previously archived life through the real 13-key input. No
// data preparation, artificial awards or direct calls into the game.
export async function tryTimeline(p, mobile, entry) {
  const range = p.locator('#memoryAge');
  const cells = p.locator('#ageKeys i');
  assert.equal(await cells.count(), 13);
  assert.deepEqual(
    (await cells.allTextContents()).slice(0, 12),
    entry.log.map((s) => String(s.age)),
  );
  assert.equal(await cells.last().locator('svg').count(), 1);
  const cdp = mobile ? await p.context().newCDPSession(p) : null;
  async function stroke(action, i) {
    const b = await cells.nth(i).boundingBox();
    const x = b.x + b.width / 2,
      y = b.y + b.height / 2;
    if (cdp) {
      const type = 'touch' + action;
      await cdp.send('Input.dispatchTouchEvent', {
        type,
        touchPoints: action === 'End' || action === 'Cancel' ? [] : [{ id: 4, x, y }],
      });
    } else {
      await p.mouse.move(x, y);
      if (action === 'Start') await p.mouse.down();
      if (action === 'End') await p.mouse.up();
    }
  }
  async function at(i) {
    const scene = entry.log[i];
    await p.waitForFunction(
      (n) =>
        document.getElementById('memoryAge').valueAsNumber === n &&
        !document.getElementById('memoryStage').hasAttribute('data-scrubbing'),
      i,
    );
    assert.equal(await p.locator('#ageKeys i[data-lit]').count(), 1);
    assert(await cells.nth(i).evaluate((t) => t.hasAttribute('data-lit')));
    assert.equal(
      await p.textContent('#memoryStage'),
      scene ? scene.age + '歳　' + scene.stage : entry.log[11].age + '歳　就職',
    );
    assert.equal(await p.getAttribute('#memories', 'data-autoplay'), 'false');
  }
  for (const [from, to] of [
    [0, 12],
    [12, 0],
    [1, 8],
  ]) {
    await stroke('Start', from);
    await stroke('Move', to);
    if (to === 8) await at(to); // Hold and hear the note while reading.
    await stroke('End', to);
    await at(to);
  }
  if (cdp) {
    await stroke('Start', 4);
    await stroke('Cancel', 4);
    await p.waitForFunction(() => !document.getElementById('memoryStage').hasAttribute('data-scrubbing'));
    const after = Number(await range.inputValue());
    assert([4, 8].includes(after));
    await at(after);
    await cdp.detach();
  }
  await range.focus();
  await p.keyboard.press('End');
  await at(12);
  await p.keyboard.press('Home');
  await at(0);
  await p.keyboard.press('ArrowRight');
  await at(1);
  await p.keyboard.press('Space');
  await p.waitForFunction(() => document.getElementById('memories').dataset.autoplay === 'true');
  await p.keyboard.press('Enter');
  await at(1);
}
