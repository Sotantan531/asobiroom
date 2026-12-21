// Verify the cabinet against the real local checkpoint. The dialog cannot
// call spin, roll back a reward or reroll the preselected outcome.
import assert from 'node:assert/strict';
import { labels } from './life-jackpot/catalog.js';
import { growthTable } from './life-jackpot/routes.js';

export async function tryPaths(p, click, saved) {
  const before = await saved('continue');
  const possibilities = await p.locator('#forkoptions button').evaluateAll((buttons) =>
    buttons.map((b) => ({
      title: b.querySelector('b').textContent,
      ids: [...b.querySelectorAll('[data-skill]')].map((el) => Number(el.dataset.skill)),
      doubled: [...b.querySelectorAll('.stackable')].map((el) => Number(el.dataset.skill)),
    })),
  );
  const awarded = (i) => before.bonuses.some((b) => b.until >= before.index && b.ids.includes(i));
  await click('#odds');
  await p.waitForFunction(() => AsobiRoom.clock.paused);
  const control = p.locator('.powerSwitch select');
  assert.deepEqual(
    await control.locator('option').allTextContents(),
    possibilities.map((e) => e.title),
  );
  for (const [i, o] of possibilities.entries()) {
    assert.equal(await control.inputValue(), String(i));
    assert.equal(await p.textContent('.powerPicker>span'), o.title);
    const active = await p.locator('.powerKey').evaluateAll((nodes) => nodes.map((el) => Number(el.dataset.level)));
    assert.deepEqual(
      active,
      labels.map((_, j) => Number(o.ids.includes(j)) + Number(awarded(j))),
    );
    assert.deepEqual(o.doubled, o.ids.filter(awarded));
    const highlighted = Number(await p.getAttribute('.powerKey[aria-pressed=true]', 'data-skill'));
    assert(o.ids.includes(highlighted));
    assert.equal(active[highlighted], Math.max(...active));
    for (const [row, hot] of [false, true].entries()) {
      const pct = await p
        .locator('.powerRate b')
        .nth(row)
        .evaluate((el) => Math.round(parseFloat(el.lastChild.textContent) * 10));
      const counts = growthTable(hot, true, awarded(highlighted));
      assert.equal(
        pct,
        counts.slice(9).reduce((a, b) => a + b, 0),
      );
    }
    await click('.powerSwitch button:last-child');
  }
  assert.equal(await control.inputValue(), '0');
  await click('.powerSwitch button:first-child');
  assert.equal(await control.inputValue(), String(possibilities.length - 1));
  await control.selectOption('0');
  assert.equal(await p.textContent('.powerPicker>span'), possibilities[0].title);
  await click('#close');
  await p.waitForFunction(() => !window.AsobiRoom.clock.paused);
  assert.equal(await p.getAttribute('body', 'data-phase'), 'fork');
  assert.deepEqual(await saved('continue'), before);
}

export async function tryBoosts(p, mobile, click, saved, direct) {
  const run = await saved('continue');
  const { index, bonuses, routeLog } = run;
  const path = routeLog.at(-1);
  const expected = labels.map((_, i) => {
    const route = !!path?.ids.includes(i);
    const awards = bonuses.filter((b) => index <= b.until && b.ids.includes(i));
    const left = awards.reduce((n, b) => Math.max(n, Math.min(12 - index, b.until + 1 - index)), 0);
    return { i, route, active: left > 0, left, level: Number(route) + Number(left > 0) };
  });
  if (direct) {
    const board = await p.locator('#reels').boundingBox();
    const x = board.x + board.width / 6,
      y = board.y + board.height * 0.75;
    if (mobile) await p.touchscreen.tap(x, y);
    else await p.mouse.click(x, y);
    await p.waitForSelector('.powerSheet');
    assert.equal(await p.getAttribute('.powerKey[aria-pressed="true"]', 'data-skill'), '3');
  } else await click('#odds');
  await p.waitForFunction(() => window.AsobiRoom.clock.paused);
  const levels = await p.locator('.powerKey').evaluateAll((els) => els.map((el) => Number(el.dataset.level)));
  assert.deepEqual(
    levels,
    expected.map((e) => e.level),
  );
  if (!direct) {
    const best = Math.max(...levels);
    const picked = await p.getAttribute('.powerKey[aria-pressed="true"]', 'data-level');
    assert.equal(Number(picked), best);
  }
  const samples = direct ? [...expected].reverse() : [expected.find((x) => x.level === Math.max(...levels))];
  for (const { i, route, active, left, level } of samples) {
    await click('.powerKey[data-skill="' + i + '"]');
    assert.equal(await p.textContent('.powerSummary strong'), labels[i]);
    const normal = growthTable(false, route, active),
      fever = growthTable(true, route, active);
    const dom = await p
      .locator('.probabilities .probRow')
      .evaluateAll((els) =>
        els.map((el) => [...el.querySelectorAll('span')].map((v) => Math.round(parseFloat(v.textContent) * 10))),
      );
    assert.deepEqual(
      dom,
      normal.map((n, j) => [n, fever[j]]),
    );
    const expectedGold = level === 0 ? [140, 710] : level === 1 ? [230, 828] : [355, 906];
    assert.deepEqual(
      await p
        .locator('.powerRate b')
        .evaluateAll((ns) => ns.map((el) => Math.round(parseFloat(el.lastChild.textContent) * 10))),
      expectedGold,
    );
    if (left) assert((await p.textContent('.powerResult')).includes('残り' + left + '回'));
    if (route) assert((await p.textContent('.powerResult')).includes(path.name));
  }
  await click('.powerBase');
  assert.equal(await p.textContent('.powerSummary strong'), '基本の確率');
  await click('#close');
  await p.waitForFunction(() => !window.AsobiRoom.clock.paused);
  assert.deepEqual(await saved('continue'), run);
}
