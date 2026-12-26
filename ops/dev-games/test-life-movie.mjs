// Exercise the real replay UI, download and decode the file entirely on loopback.
// This deliberately uses an older album row with no hidden random draws.
import assert from 'node:assert/strict';
import { createRequire } from 'node:module';
import { execFileSync } from 'node:child_process';
import { readFile } from 'node:fs/promises';
import { STAGES } from './life-jackpot/catalog.js';
import { classicLife as life, preview } from './serve.mjs';

const { chromium } = createRequire(import.meta.url)('playwright');
const album = 'asobiroom.life-jackpot.album.v1';
const log = STAGES.map(([age, stage, , outcomes], i) => ({
  age,
  stage,
  value: outcomes[i % 5],
  story: '絵日記の' + (i + 1) + 'ページ目',
  v: Array.from({ length: 6 }, (_, j) => 1 + ((5 * i + 3 * j) % 20)),
  fever: i === 3,
  freeze: i === 5,
  exam: i === 6 ? { title: '高校入試', pass: true, total: 253, line: 230, scores: [], subjects: [] } : null,
  battle: i === 9 ? { title: '全国大会', win: false, base: 95, bonus: 3, target: 100 } : null,
}));
const stats = log[0].v.map((_, j) => log.reduce((s, r) => s + r.v[j], 0));
const row = { key: 'movie-fixture', time: 1700000000000, stats, edu: 'u', school: '一般大学', jobId: 50, log };
const { url, server } = await preview();
let browser;

function inspect(path, music, exact) {
  const read = (program, args) =>
    execFileSync(program, args, { encoding: 'utf8', stdio: ['ignore', 'pipe', 'pipe'], timeout: 60000 });
  const report = JSON.parse(
    read('ffprobe', [
      '-v',
      'error',
      '-count_frames',
      '-show_entries',
      'format=duration:stream=codec_name,codec_type,width,height,sample_rate,channels,nb_read_frames',
      '-of',
      'json',
      path,
    ]),
  );
  const v = report.streams.find((s) => s.codec_type === 'video'),
    a = report.streams.find((s) => s.codec_type === 'audio');
  assert.equal(v.width, 720);
  assert.equal(v.height, 1280);
  assert.equal(!!a, music);
  if (exact) {
    assert.equal(Number(v.nb_read_frames), 600);
    assert(Math.abs(Number(report.format.duration) - 24) < 0.05);
  } else assert(Number(v.nb_read_frames) > 100);
  // A successful save alone is insufficient. Decode all frames and both channels.
  read('ffmpeg', ['-v', 'error', '-xerror', '-i', path, '-f', 'null', '-']);
  if (a) {
    assert.equal(a.channels, 2);
    assert.equal(Number(a.sample_rate), 48000);
    const pcm = execFileSync(
      'ffmpeg',
      ['-v', 'error', '-xerror', '-i', path, '-vn', '-ar', '8000', '-ac', '1', '-f', 's16le', '-'],
      { maxBuffer: 1048576 },
    );
    for (let i = 0; i < 15; i++) {
      let power = 0;
      for (let j = i * 12800; j < (i + 1) * 12800 - 512; j++) power += pcm.readInt16LE(j * 2) ** 2;
      assert(power / 12288 > 200 ** 2, 'silent bar ' + i);
    }
  }
  console.log(
    'Decoded',
    v.codec_name,
    v.nb_read_frames,
    'frames',
    a?.codec_name ?? 'silent',
    report.format.duration + 's',
  );
}
async function run(disabled = false) {
  const page = await browser.newPage({
    viewport: disabled ? { width: 844, height: 390 } : { width: 390, height: 844 },
    hasTouch: true,
    isMobile: true,
    locale: 'ja-JP',
    reducedMotion: disabled ? 'reduce' : 'no-preference',
    serviceWorkers: 'block',
  });
  page.setDefaultTimeout(18000);
  const errors = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push(m.text());
  });
  page.on('response', (r) => {
    if (r.status() >= 400) errors.push(r.status() + ' ' + r.url());
  });
  await page.route('**/*', (r) => (r.request().url().startsWith(url) ? r.continue() : r.abort()));
  await page.addInitScript(
    ({ album, row, disabled }) => {
      localStorage.setItem(album, JSON.stringify([row]));
      if (disabled) {
        Object.defineProperty(window, 'VideoEncoder', { value: undefined });
        Object.defineProperty(window, 'MediaRecorder', { value: undefined });
      }
    },
    { album, row, disabled },
  );
  await page.goto(url + life);
  await page.waitForFunction(() => !!document.querySelector('#album')?.onclick);
  const click = (s) => page.locator(s).first().tap();
  const read = (id) => page.locator('#' + id).evaluate((e) => e.valueAsNumber ?? e.value);
  const active = () => read('filmTime');
  const pause = async (on) => {
    await page.keyboard.press('p');
    await page.waitForFunction((state) => AsobiRoom.clock.paused === state, on);
  };
  await click('#album');
  await click('.albumRow');
  await click('#dialogbody button:has-text("人生リプレイ")');
  await click('#toMovie');
  await page.waitForSelector('#previewFilm:enabled');
  if (disabled) {
    assert.equal(await active(), 0);
    assert.equal(await page.locator('#format').textContent(), 'プレビュー専用');
    assert(!(await page.isVisible('#createFilm')));
    await click('#previewFilm');
  }
  await page.waitForFunction(() => document.getElementById('filmTime').valueAsNumber > 3);
  await pause(true);
  const frame = await active();
  await page.waitForTimeout(300);
  assert.equal(await active(), frame);
  await pause(false);
  await page.waitForFunction((n) => document.getElementById('filmTime').valueAsNumber > n, frame);
  await click('#previewFilm');
  await page.locator('#filmTime').fill('320');
  assert.equal(await active(), 320);
  assert.match(await page.locator('#filmTime').getAttribute('aria-valuetext'), /16歳/);
  if (!disabled) {
    const profile = await page.evaluate(async (log) => {
      const { support } = await import('./encode.js');
      const { shot, FPS, FRAMES } = await import('./short.js');
      const { compose } = await import('./overture.js');
      const bins = new Array(14).fill(0);
      for (let i = 0; i < FRAMES; i++) bins[shot(i / FPS).i + 1]++;
      const music = await compose(log);
      const left = music.getChannelData(0),
        right = music.getChannelData(1);
      let peak = 0,
        difference = 0;
      for (let i = 0; i < left.length; i++) {
        peak = Math.max(peak, Math.abs(left[i]), Math.abs(right[i]));
        difference += Math.abs(left[i] - right[i]);
      }
      return { bins, peak, difference, length: music.duration, format: await support(true) };
    }, log);
    assert.deepEqual(profile.bins, [...Array(13).fill(40), 80]);
    assert(profile.peak > 0.15 && profile.peak <= 1 && profile.difference > 10);
    assert.equal(profile.length, 24);
    await click('#track');
    await page.waitForSelector('#track:enabled');
    assert.equal(await page.getAttribute('#track', 'aria-pressed'), 'false');
    await click('#track');
    const start = async () => {
      await click('#createFilm:enabled');
      await page.waitForFunction(() => document.getElementById('filmProgress').value >= 1, null, {
        timeout: 60000,
      });
    };
    await start();
    await click('#cancelFilm');
    await page.waitForSelector('#createFilm:enabled');
    assert.equal(await active(), 320);
    await start();
    await pause(true);
    await page.waitForTimeout(250);
    const at = await read('filmProgress');
    await page.waitForTimeout(320);
    assert.equal(await read('filmProgress'), at);
    await pause(false);
    await page.waitForSelector('#downloadFilm:visible', { timeout: 180000 });
    const [item] = await Promise.all([page.waitForEvent('download'), click('#downloadFilm')]);
    assert.equal(item.suggestedFilename(), 'life-jackpot-050.' + profile.format.extension);
    const path = await item.path(),
      bytes = await readFile(path);
    assert(bytes.length > 200000);
    if (profile.format.extension === 'webm') assert.equal(bytes.readUInt32BE(0), 0x1a45dfa3);
    else assert.equal(bytes.toString('ascii', 4, 8), 'ftyp');
    if (process.env.CHECK_MOVIE === '1') inspect(path, true, profile.format.codec);
    console.log('Downloaded', item.suggestedFilename(), bytes.length, 'bytes');
  }
  await click('#clipBack');
  await page.waitForSelector('#saveDiary:visible');
  assert.equal(await page.evaluate(() => document.activeElement.id), 'toMovie');
  await click('#memoryBack');
  assert(await page.isVisible('#dialog[open]'));
  assert.deepEqual(await page.evaluate((k) => JSON.parse(localStorage.getItem(k)), album), [row]);
  assert.deepEqual(errors, []);
  await page.close();
}
try {
  browser = await chromium.launch({ executablePath: process.env.CHROMIUM || undefined });
  await run();
  await run(true);
  console.log('PASS life-jackpot film, pause, seek, cancellation, save, fallback, read-only album');
} finally {
  await browser?.close();
  server.close();
}
