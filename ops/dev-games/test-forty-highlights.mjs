// Actual browser input, deterministic local fixture. The second shot resumes
// at age 39 with the choices and timing assist used by the autoplay test.
import { capture } from './test-forty-audio-capture.mjs';
import { preview, life } from './serve.mjs';
import { create, draw, next } from './life-jackpot/forty/engine/index.js';
import { execFileSync } from 'node:child_process';
import { resolve } from 'node:path';
import { writeFileSync, mkdirSync } from 'node:fs';
const dir = resolve(process.argv[2]);
mkdirSync(dir, { recursive: true });
const { server, url } = await preview();
const config = { url: url + life, width: 390, height: 844, dpr: 1.5, quality: 91 };
const pause = (p, ms) => p.waitForTimeout(ms);
async function roll(p) {
  await p.tap('#lever');
  await p.waitForSelector('[data-phase=spin]');
  for (const i of [1, 0, 2]) {
    await pause(p, 510);
    await p.locator('.stop').nth(i).tap();
  }
  await p.waitForSelector('[data-phase=settled]');
  await pause(p, 1600);
}
try {
  for (const ending of [false, true]) {
    const output = resolve(dir, (ending ? 'part2' : 'part1') + '.mp4');
    console.log(
      await capture({
        ...config,
        output,
        prepare: async (p) => {
          if (ending) {
            let s = { ...create(1317), runId: 'local-preview' };
            while (next(s)?.age < 39) s = draw(s, 0, true);
            await p.evaluate(
              (state) => localStorage.setItem('asobiroom.life-jackpot.forty.v1.run', JSON.stringify(state)),
              s,
            );
            await p.reload();
            await p.tap('#resume');
          } else {
            await p.evaluate(() => {
              const native = crypto.getRandomValues.bind(crypto);
              crypto.getRandomValues = (a) =>
                a.length === 1 && a instanceof Uint32Array ? ((a[0] = 1317), a) : native(a);
            });
          }
          await pause(p, 1200);
        },
        play: async (p) => {
          await pause(p, 850);
          if (!ending) {
            await p.tap('#begin');
            await pause(p, 1500);
            await roll(p);
          }
          await roll(p);
          if (ending) {
            await p.tap('#push');
            await p.waitForSelector('#ending:not([hidden])', { timeout: 48000 });
            await pause(p, 3800);
          }
        },
      }),
    );
  }
  writeFileSync(resolve(dir, 'parts.txt'), "file 'part1.mp4'\nfile 'part2.mp4'\n");
  execFileSync(
    'ffmpeg',
    [
      '-loglevel',
      'error',
      '-y',
      '-f',
      'concat',
      '-safe',
      '1',
      '-i',
      'parts.txt',
      '-c',
      'copy',
      '-movflags',
      '+faststart',
      'life.mp4',
    ],
    { cwd: dir },
  );
} finally {
  server.close();
}
