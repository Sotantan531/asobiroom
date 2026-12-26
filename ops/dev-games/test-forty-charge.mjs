// Local Chromium replay. The seed selects a natural FEVER on the first spin.
import { capture } from './test-forty-audio-capture.mjs';
import { preview, life } from './serve.mjs';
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
        await p.evaluate(() => {
          const original = crypto.getRandomValues.bind(crypto);
          crypto.getRandomValues = (a) =>
            a instanceof Uint32Array && a.length === 1 ? ((a[0] = 147), a) : original(a);
        });
        await p.tap('#begin');
        await p.waitForTimeout(750);
      },
      play: async (p) => {
        await p.waitForTimeout(1050);
        for (const hold of [true, false]) {
          await p.tap('#action');
          await p.waitForSelector('[data-phase=spin]');
          await p.waitForTimeout(1450);
          if (hold) {
            const { x, y, width, height } = await p.locator('#action').boundingBox();
            await p.mouse.move(x + width / 2, y + height / 2);
            await p.mouse.down();
            await p.waitForSelector('[data-charge="6"]');
            await p.waitForTimeout(600);
            await p.mouse.up();
          } else await p.tap('#action');
          await p.waitForSelector('[data-phase=settled]', { timeout: 35000 });
          await p.waitForTimeout(2450);
        }
      },
    }),
  );
} finally {
  server.close();
}
