import assert from 'node:assert/strict';
import { labels } from './life-jackpot/catalog.js';
import { marker } from './life-jackpot/card.js';

// Exercise a real saved life. The song must never alter the printed pixels
// or navigate into replay while a finger is crossing the bottom row.
export async function tryMelody(p, mobile, entry) {
  const play = p.locator('#melodyPlay'),
    rail = p.locator('#melodyLine');
  const run = () => (mobile ? play.tap() : play.click());
  const image = (selector) => p.locator(selector).evaluate((c) => c.toDataURL());
  const print = await image('#keepsake');
  const activate = (i) => p.waitForFunction((i) => document.getElementById('sleeve').dataset.note === String(i), i);
  await run();
  await activate(1);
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
