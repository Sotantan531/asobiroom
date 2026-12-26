// Normal speed, no developer flags. The public-test seed was found by sampling
// unforced admissions. Record the Web Audio bus and the visible game together.
import { capture } from './test-forty-audio-capture.mjs';
import { preview, life } from './serve.mjs';
import { atSchool, resume } from './test-forty-school.mjs';
import { resolve } from 'node:path';
const { server, url } = await preview();
try {
  console.log(
    await capture({
      url: url + life,
      width: 390,
      height: 844,
      dpr: 1.5,
      quality: 91,
      output: resolve(process.argv[2]),
      prepare: async (p) => {
        await resume(p, atSchool());
        await p.tap('#action');
      },
      play: async (p) => {
        const hit = async (ms, selector = '#action') => {
          await p.waitForTimeout(ms);
          await p.tap(selector);
        };
        await hit(1100, '[data-option="0"]');
        await hit(1750, '[data-option="0"]');
        await hit(1800);
        await hit(1250);
        await p.waitForSelector('[data-phase=between]');
        await hit(2200);
        await hit(1450);
        await p.waitForSelector('[data-beat=lost]');
        await p.waitForSelector('[data-beat=break]');
        await p.waitForSelector('[data-phase=settled]', { timeout: 27000 });
        await p.waitForTimeout(2650);
      },
    }),
  );
} finally {
  server.close();
}
