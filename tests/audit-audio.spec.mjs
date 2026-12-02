import { test, expect } from '@playwright/test';
import { writeFile } from 'node:fs/promises';
import { isolate } from './isolation.mjs';

const quizzes = [
  ['choice-ten', '/choice-ten/play.html', '#start', '#sound'],
  ['dobon-quiz', '/dobon-quiz/', '#levels > button:enabled', '#bgmToggle'],
  ['zero-dive', '/zero-dive/', '#startBtn', '#soundBtn'],
];

for (const [id, route, start, mute] of quizzes) {
  test(id + ' BGM signal and mute', async ({ context, page }, info) => {
    test.skip(info.project.name !== 'desktop', 'Audio comparison uses desktop Chromium.');
    await isolate(context);
    await context.addInitScript(() => {
      const connect = AudioNode.prototype.connect;
      const analysers = [];
      AudioNode.prototype.connect = function (destination, ...channels) {
        const result = connect.call(this, destination, ...channels);
        if (destination === this.context.destination) {
          const analyser = this.context.createAnalyser();
          analyser.fftSize = 512;
          connect.call(this, analyser, channels[0] || 0);
          analysers.push(analyser);
        }
        return result;
      };
      window.__asobiAuditSampleOutput = async () => {
        const end = performance.now() + 1200;
        const buffer = new Float32Array(512);
        let peakRms = 0;
        while (performance.now() < end) {
          for (const analyser of analysers) {
            analyser.getFloatTimeDomainData(buffer);
            const rms = Math.sqrt(buffer.reduce((sum, value) => sum + value * value, 0) / buffer.length);
            peakRms = Math.max(peakRms, rms);
          }
          await new Promise(resolve => setTimeout(resolve, 25));
        }
        return peakRms;
      };
    });
    const sample = () => page.evaluate(() => window.__asobiAuditSampleOutput());
    await page.goto(route);
    await page.locator(start).first().click();
    // Let the longest start animation and its effects finish before measuring the BGM.
    await page.waitForTimeout(4000);
    let before;
    await expect.poll(async () => {
      before = await sample();
      return before;
    }, { timeout: 15000 }).toBeGreaterThan(.001);
    await page.locator(mute).click();
    await page.waitForTimeout(500);
    const muted = await sample();
    await writeFile(info.outputPath('audio.json'), JSON.stringify({ route, before, muted }, null, 2) + '\n');
    expect(muted).toBeLessThan(.001);
  });
}
