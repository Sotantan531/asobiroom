// Real browser test. Local HTTP only. No test hooks in the shipped game.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';
import { createRequire } from 'node:module';
import { canCompare, follow, differences } from './life-jackpot/alternate.js';
import { JOBS, EXAM_CONFIG } from './life-jackpot/catalog.js';
import { admission } from './life-jackpot/admission.js';
import { tryBoosts, tryPaths } from './verify-boosts.mjs';
import { tryPrint } from './verify-print.mjs';
import { tryMelody, tryTimeline } from './verify-melody.mjs';
import { classicLife as life, preview } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const { url, server } = await preview();
const game = url + life;
const phaseNames = ['result', 'battleResult', 'examResult', 'jobResult'];
let browser;
try {
  assert.equal((await fetch(game, { method: 'HEAD' })).headers.get('x-robots-tag'), 'noindex, nofollow');
  assert.equal((await fetch(game, { method: 'POST' })).status, 405);
  assert.equal((await fetch(game + 'missing.js')).status, 404);
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  for (const mobile of [true, false]) {
    const p = await browser.newPage({
      viewport: mobile ? { width: 390, height: 844 } : { width: 1366, height: 768 },
      isMobile: mobile,
      hasTouch: mobile,
      locale: 'ja-JP',
      reducedMotion: mobile ? 'no-preference' : 'reduce',
      serviceWorkers: 'block',
    });
    p.setDefaultTimeout(6500);
    const errors = [];
    p.on('pageerror', (e) => errors.push(e.message));
    p.on('console', (m) => {
      if (m.type() === 'error') errors.push(m.text());
    });
    p.on('response', (r) => {
      if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
    });
    await p.route('**/*', (r) => {
      if (
        r
          .request()
          .url()
          .startsWith(url + '/')
      )
        return r.continue();
      errors.push('external ' + r.request().url());
      return r.abort();
    });
    const click = async (selector) => {
      const btn = p.locator(selector).first();
      if (mobile) await btn.tap();
      else await btn.click();
    };
    const current = () => p.evaluate(() => document.body.dataset.phase);
    const wait = (...states) => p.waitForFunction((list) => list.includes(document.body.dataset.phase), states);
    const key = (name) => 'asobiroom.life-jackpot.' + name + '.v1';
    const saved = (name) => p.evaluate((k) => JSON.parse(localStorage.getItem(k)), key(name));
    const load = async () => {
      await p.goto(game);
      await p.waitForFunction(
        () => !!document.querySelector('#start').onclick && !!document.documentElement.dataset.asobiRoom,
      );
    };
    await load();
    assert.equal(await p.locator('asobi-controls [data-panel]').count(), 5);
    await click('#start');
    await wait('ready');
    await click('#spin');
    await wait('spin');
    await p.keyboard.press('p');
    await p.waitForFunction(() => window.AsobiRoom.clock.paused);
    const paused = await p.evaluate(() => window.AsobiRoom.clock.performance.now());
    await p.waitForTimeout(150);
    assert.equal(paused, await p.evaluate(() => window.AsobiRoom.clock.performance.now()));
    const pending = (await saved('continue')).reserved.round.pending;
    await load();
    await click('#continueGame');
    await wait('ready');
    await click('#spin');
    await wait('spin');
    await click('#instant');
    await wait('result');
    assert.deepEqual((await saved('continue')).stats, pending);
    const stamp = await saved('continue');
    await click('#peek');
    await p.locator('#memories').waitFor();
    assert.equal(await p.inputValue('#memoryAge'), '0');
    assert.equal(await p.locator('#memoryAge').isDisabled(), true);
    assert.equal(await p.locator('#saveDiary').isVisible(), false);
    await click('#memoryBack');
    await p.locator('#game').waitFor();
    assert.deepEqual(await saved('continue'), stamp);
    const visited = new Set();
    let abilitiesChecked = 0;
    let contestReloaded = false;
    const closeOdds = async () => {
      await click('#close');
      await p.waitForFunction(() => !window.AsobiRoom.clock.paused);
    };
    const readBoard = () =>
      p.evaluate(() =>
        [
          'battleTitle',
          'battlePlayer',
          'battleTarget',
          'contestBanner',
          'battleMessage',
          'battleReward',
          'battleReel',
        ].map((id) => {
          const el = document.getElementById(id);
          return el.textContent || el.getAttribute('aria-label');
        }),
      );
    for (let n = 0; n < 114; n++) {
      const phase = await current();
      visited.add(phase);
      if (phase === 'ending') break;
      if (phase === 'ready') {
        await tryBoosts(p, mobile, click, saved, abilitiesChecked === 0);
        abilitiesChecked++;
      }
      if (phase === 'battleReady') {
        const before = await readBoard();
        const need = Number(before[2]) - Number(before[1]);
        const wins = Math.max(0, Math.min(20, 21 - need));
        assert.equal(before[3], '突破率 ' + wins * 5 + '%');
        assert.equal(before[6], '抽選前。1から20点');
        await click('#odds');
        assert.equal(await p.locator('.bonusFaces .pass').count(), wins);
        assert.equal(await p.locator('.bonusFaces span').count(), 20);
        assert.equal(await p.locator('.bonusFaces .drawn').count(), 0);
        await closeOdds();
        if (!contestReloaded) {
          await click('#spin');
          await wait('battleSpin');
          const picked = await saved('continue');
          assert(picked.reserved.bonus >= 1 && picked.reserved.bonus <= 20);
          if (mobile) {
            await p.waitForFunction(() => document.getElementById('battle').dataset.eventPhase === 'spin');
            await click('#odds');
            assert.equal(await p.locator('.bonusFaces .drawn').count(), 0);
            assert.equal(await p.locator('.chanceLine b').innerText(), before[3]);
            assert(await p.evaluate(() => window.AsobiRoom.clock.paused));
          }
          await load();
          await click('#continueGame');
          await wait('battleReady');
          assert.deepEqual(await readBoard(), before);
          assert.deepEqual((await saved('continue')).reserved, picked.reserved);
          await click('#spin');
          await wait('battleSpin');
          await wait('battleResult');
          const recorded = await saved('continue');
          const last = recorded.log.at(-1).battle;
          assert.equal(last.bonus, picked.reserved.bonus);
          assert.equal(last.target, picked.battle.target);
          assert.equal(last.win, last.bonus >= need);
          assert.equal(recorded.bonuses.length, picked.bonuses.length + Number(last.win));
          contestReloaded = true;
          continue;
        }
      }
      if (phase === 'battleResult') {
        const board = await readBoard(),
          recorded = await saved('continue');
        const match = recorded.log.at(-1).battle;
        const margin = match.base + match.bonus - match.target;
        assert.equal(Number(board[1]), match.base + match.bonus);
        assert.equal(board[3], margin === 0 ? 'ぴったり突破！' : margin > 0 ? '突破！' : 'あと' + -margin + '点');
        assert.equal(board[6], '加点 ' + match.bonus + '点');
        if (match.win) assert(board[5].includes('次の' + Math.min(3, 11 - recorded.index) + '回'));
        await click('#odds');
        assert.equal(await p.locator('.bonusFaces .drawn').innerText(), '+' + match.bonus);
        await closeOdds();
        await load();
        await click('#continueGame');
        await wait('battleResult');
        assert.deepEqual(await readBoard(), board);
        assert.deepEqual((await saved('continue')).log, recorded.log);
        assert.deepEqual((await saved('continue')).bonuses, recorded.bonuses);
      }
      if (phase === 'examResult') {
        const copy = async () =>
          p.evaluate(() => ({
            labels: [...document.querySelectorAll('.examslot canvas')].map((c) => c.getAttribute('aria-label')),
            grade: [...document.querySelectorAll('.examslot')].map((b) => b.dataset.grade),
            details: document.getElementById('examDetail').textContent,
            verdict: document.getElementById('examOutcome').textContent,
            route: document.getElementById('education').textContent,
          }));
        const state = await saved('continue'),
          e = state.log.at(-1).exam,
          shown = await copy();
        assert.deepEqual(
          shown.labels,
          e.subjects.map((s, i) => s + '　' + e.scores[i] + '点'),
        );
        await load();
        await click('#continueGame');
        await wait('examResult');
        await p.waitForFunction(() =>
          [...document.querySelectorAll('.examslot canvas')].every(
            (c) =>
              c.clientHeight > 0 && c.getContext('2d').getImageData(c.width >> 1, c.height >> 1, 1, 1).data[2] > 0,
          ),
        );
        assert.deepEqual(await copy(), shown);
        assert.deepEqual((await saved('continue')).log, state.log);
      }
      if (phase === 'jobReady') {
        await click('#offers');
        await p.locator('.jobOffer').first().waitFor();
        const sum = await p
          .locator('.jobOffer b')
          .evaluateAll((nodes) => nodes.reduce((s, n) => s + Math.round(parseFloat(n.textContent) * 10000), 0));
        assert.equal(sum, 1000000);
        await click('#close');
        await p.waitForFunction(() => !window.AsobiRoom.clock.paused);
      }
      if (phase === 'fork') {
        await tryPaths(p, click, saved);
        await click('#forkoptions button');
      } else if (phase === 'examSelect') {
        const state = await saved('continue');
        const odds = admission(EXAM_CONFIG[state.life.application], state.stats, state.index + 1);
        assert.deepEqual(
          await p.locator('#examChoices .likelihood').allTextContents(),
          odds.map((x) => '合格率' + x.label),
        );
        await click('#odds');
        assert.deepEqual(
          await p.locator('.schoolRating b').allTextContents(),
          odds.map((x) => x.label),
        );
        assert.equal(await p.locator('.schoolRating.selected').count(), 0);
        await closeOdds();
        const id = '#examChoices button';
        await p.locator(id).nth(2).focus();
        assert.deepEqual(await saved('continue'), state);
        await click(id);
        await wait('examReady');
        await click('#odds');
        assert.equal(await p.locator('.schoolRating.selected b').innerText(), odds[0].label);
        await closeOdds();
      } else if (phase === 'spin') await click('#instant');
      else await click('#spin');
      if (phase === 'spin' || phase.endsWith('Spin')) await wait(...phaseNames);
      else await p.waitForFunction((prev) => document.body.dataset.phase !== prev, phase);
    }
    for (const step of ['fork', 'battleResult', 'examSelect', 'examResult', 'jobReady', 'jobResult', 'ending'])
      assert(visited.has(step), step);
    assert(contestReloaded);
    assert.equal(abilitiesChecked, 11);
    assert.equal(await saved('continue'), null);
    const album = await saved('album');
    assert.equal(album.length, 1);
    assert.equal(album[0].log.length, 12);
    assert.equal((await saved('jobs'))[album[0].jobId], 1);
    assert(canCompare(album[0]), 'Real draws must reproduce the same career.');
    const twelve = follow(album[0]).nodes.find((n) => n.age === 12);
    const edited = follow(album[0], { 12: { name: twelve.options[1][0] } });
    const changed = differences(album[0], edited);
    assert(changed[4].moved);
    await click('#otherLife');
    await click('#ifYears [data-age="12"]');
    await click('#ifOptions button:enabled');
    await p.locator('#ifResult').waitFor();
    assert.equal(await p.textContent('#jobB'), JOBS[edited.jobId - 1].name);
    assert.equal(await p.locator('#ifStops .different').count(), changed.filter((e) => e.moved).length);
    assert.deepEqual(
      await p.locator('.ifDifference b').allTextContents(),
      album[0].stats.map((n, i) => n + ' → ' + edited.stats[i]),
    );
    await click('#ifPrev');
    assert.equal(await p.inputValue('#ifFrame'), '11');
    await click('#ifNew');
    await click('#ifBack');
    assert.deepEqual(await saved('album'), album);
    assert.equal(await saved('continue'), null);
    assert.deepEqual(await saved('jobs'), { [album[0].jobId]: 1 });
    await tryMelody(p, mobile, album[0]);
    assert.deepEqual(await saved('album'), album);
    assert.deepEqual(await saved('jobs'), { [album[0].jobId]: 1 });
    await click('#ticket');
    await p.locator('#memories').waitFor();
    await click('#later');
    await p.waitForFunction(() => +document.getElementById('memoryAge').value === 1);
    const pendingPrint = p.waitForEvent('download');
    await click('#saveDiary');
    const print = await pendingPrint;
    const bytes = await readFile(await print.path());
    assert.equal(print.suggestedFilename(), 'life-diary-' + String(album[0].jobId).padStart(3, '0') + '.png');
    assert.equal(bytes.subarray(1, 4).toString(), 'PNG');
    assert.deepEqual([bytes.readUInt32BE(16), bytes.readUInt32BE(20)], [1440, 2200]);
    await print.delete();
    if (process.env.CHECK_PRINT === '1') await tryPrint(p, click, bytes);
    assert.deepEqual(await saved('album'), album);
    await click('#memoryBack');
    await p.locator('#ending').waitFor();
    await click('#endAlbum');
    assert.equal(await p.locator('.ribbon').count(), 12);
    assert((await p.locator('.ribbon[data-unlocked=true]').count()) >= 1);
    await click('[data-shelf=recent]');
    await click('.albumRow');
    await click('.cardView>button.secondary');
    await p.locator('#memories').waitFor();
    await tryTimeline(p, mobile, album[0]);
    await click('#memoryBack');
    await p.locator('#dialogbody.cardView').waitFor();
    assert.deepEqual(await saved('album'), album);
    assert.deepEqual(await saved('jobs'), { [album[0].jobId]: 1 });
    await click('.otherLife');
    await p.locator('#ifPick').waitFor();
    await p.keyboard.press('Escape');
    await click('.rememberCard');
    assert.equal((await saved('keeps'))[0].key, album[0].key);
    await click('#close');
    await click('#endhistory');
    assert.equal(await p.locator('.timelineItem').count(), 12);
    await click('#close');
    await click('#again');
    await wait('ready');
    assert.deepEqual((await saved('continue')).stats, [0, 0, 0, 0, 0, 0]);
    assert.deepEqual(await saved('album'), album);
    const before = await saved('continue');
    const keeps = await saved('keeps');
    const honors = await saved('honors');
    await p.goto(game + '?effects=1');
    await p.locator('.effects-menu').waitFor();
    await click('.effects-menu .spin');
    await wait('spin');
    await click('#instant');
    await wait('result');
    assert.deepEqual(await saved('continue'), before);
    assert.deepEqual(await saved('album'), album);
    assert.deepEqual(await saved('keeps'), keeps);
    assert.deepEqual(await saved('honors'), honors);
    assert.deepEqual(errors, []);
    await p.close();
    console.log(
      mobile ? 'phone' : 'desktop',
      'PASS · pause, same draw, route preview, stacked boosts, exam and contest odds, contest recovery, career, alternate routes, 12-note card, playable album, partial & full replay, PNG print, retry, viewer',
    );
  }
} finally {
  await browser?.close();
  server.close();
}
