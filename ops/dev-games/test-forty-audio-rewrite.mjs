// Named DEV demonstration, not a naturally rolled run and not an FPS test.
// node ops/dev-games/test-forty-audio-rewrite.mjs /path/to/output [--shots]
import { createRequire } from 'node:module';
import { join } from 'node:path';
import { capture } from './test-forty-audio-capture.mjs';
import { preview, life } from './serve.mjs';
const { chromium } = createRequire(import.meta.url)('playwright');
const dir = process.argv[2];
const { server, url: root } = await preview();
const url = root + life + '?effects=1';
const shots = process.argv.includes('--shots');
const width = 405,
  height = 720,
  dpr = 2;
async function prepare(p) {
  await p.locator('#lab-panel').waitFor();
  await p.addStyleTag({ content: '#lab-open{display:none!important}' });
  await p.evaluate(async () => {
    const art = ['people', 'hero', 'bg0', 'bg1', 'bg2', 'bg3', 'cut0', 'cut1', 'cut2'];
    await Promise.all(
      art.map((id) => {
        const image = new Image();
        image.src = './forty/art/' + id + '.webp';
        return image.decode();
      }),
    );
  });
  await p.tap('#lab-close');
  await p.evaluate(async () => {
    const { lab } = await import('./forty/main.js');
    const { before } = await import('./forty/lab.js');
    lab.start(before(22, 32), {});
    document.querySelector('#skip').click();
  });
  await p.waitForSelector('#machine[data-phase="settled"]');
  await p.waitForTimeout(680);
}
async function play(p) {
  const spin = async (flags) =>
    p.evaluate(async (force) => {
      const { lab } = await import('./forty/main.js');
      lab.start(lab.last(), { level: 6, revival: false, promotion: false, ...force });
    }, flags);
  const settle = async () => p.waitForSelector('#machine[data-phase="settled"]', { timeout: 65000 });
  const shot = async (name, match, ms) => {
    await p.locator('#show').filter({ hasText: match }).waitFor({ timeout: 30000 });
    await p.waitForTimeout(ms);
    await p.screenshot({ path: join(dir, name + '.png') });
  };
  await p.waitForTimeout(830);
  await spin({ freeze: 10, seal: 0 });
  if (shots) {
    await shot('rewrite-memory', '世界への切符', 232);
    await shot('rewrite-cut', '運命を変えろ', 925);
    await shot('rewrite-seal', '七光の聖域', 641);
  }
  await settle();
  await p.waitForTimeout(1320);
  await spin({ freeze: 0, seal: 11, mode: '神生RUSH' });
  if (shots) await shot('rewrite-crown', '天空の王冠', 658);
  await settle();
  await p.waitForTimeout(1650);
  const summary = await p.evaluate(async () => {
    const { lab } = await import('./forty/main.js');
    return lab
      .last()
      .history.slice(-2)
      .map(({ age, title, mode, freeze }) => ({ age, title, mode, freeze }));
  });
  if (summary[0].age !== 34 || summary[0].freeze !== 10 || summary[1].mode !== '神生RUSH')
    throw Error('Unexpected story');
  console.log(summary);
}
try {
  if (shots) {
    const b = await chromium.launch({
      executablePath: process.env.CHROMIUM || '/usr/bin/chromium',
      args: ['--enable-unsafe-swiftshader'],
    });
    try {
      const page = await b.newPage({
        viewport: { width, height },
        deviceScaleFactor: dpr,
        isMobile: true,
        hasTouch: true,
        locale: 'ja-JP',
      });
      await page.goto(url);
      await prepare(page);
      await play(page);
    } finally {
      await b.close();
    }
  } else {
    console.log(await capture({ url, output: join(dir, 'rewrite.mp4'), width, height, dpr, prepare, play }));
  }
} finally {
  server.close();
}
