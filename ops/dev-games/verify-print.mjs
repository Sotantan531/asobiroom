// Test-only encoder faults on an actual, completed game. No test seam in
// the distributed client. A late encoder must not create another download.
import assert from 'node:assert/strict';
import { readFile } from 'node:fs/promises';

// toDataURL and toBlob may use different PNG filters and compression levels.
// Decode the downloads so this compares all 3,168,000 actual pixels.
async function pixels(p, bytes) {
  return p.evaluate(async (encoded) => {
    const image = await createImageBitmap(
      new Blob([Uint8Array.from(atob(encoded), (c) => c.charCodeAt(0))], { type: 'image/png' }),
    );
    const canvas = document.createElement('canvas');
    const w = (canvas.width = image.width),
      h = (canvas.height = image.height);
    const ctx = canvas.getContext('2d', { willReadFrequently: true });
    ctx.drawImage(image, 0, 0);
    image.close();
    const data = ctx.getImageData(0, 0, w, h).data;
    canvas.width = canvas.height = 0;
    return [w, h, ...new Uint8Array(await crypto.subtle.digest('SHA-256', data))];
  }, bytes.toString('base64'));
}

export async function tryPrint(p, click, ordinary) {
  const busy = () => p.getAttribute('#saveDiary', 'aria-busy');
  const ready = () =>
    p.waitForFunction(() => document.getElementById('saveDiary').getAttribute('aria-busy') === 'false');
  const arrivals = [];
  const downloaded = (event) => arrivals.push(event.suggestedFilename());
  p.on('download', downloaded);
  const before = await p.evaluate(() => JSON.stringify(localStorage));
  await p.evaluate(() => {
    const proto = HTMLCanvasElement.prototype;
    const native = proto.toBlob,
      sync = proto.toDataURL;
    window.encoderProbe = {
      calls: 0,
      alternate: 0,
      late: [],
      mode: 'hold',
      restore() {
        proto.toBlob = native;
        proto.toDataURL = sync;
      },
    };
    proto.toBlob = function (callback, ...args) {
      const e = window.encoderProbe;
      e.calls++;
      if (e.mode === 'hold') return e.late.push(() => callback(new Blob(['late'], { type: 'image/png' })));
      if (e.mode === 'error') throw new Error('encoder error');
      if (e.mode === 'empty') return callback(null);
      return native.call(this, callback, ...args);
    };
    proto.toDataURL = function (...args) {
      const e = window.encoderProbe;
      e.alternate++;
      if (e.mode === 'error') throw new Error('no backup');
      return sync.apply(this, args);
    };
  });
  const progress = () => p.locator('#saveDiary').evaluate((el) => el.style.getPropertyValue('--written'));
  const answer = () => p.evaluate(() => encoderProbe.late.splice(0).forEach((fn) => fn()));
  const count = () => p.evaluate(() => [encoderProbe.calls, encoderProbe.alternate]);
  try {
    await click('#saveDiary');
    assert.equal(await busy(), 'true');
    assert(await p.isDisabled('#toMovie'));
    await p.keyboard.press('p');
    await p.waitForFunction(() => AsobiRoom.clock.paused);
    const done = await progress();
    await p.waitForTimeout(165);
    assert.equal(await progress(), done);
    assert.equal(await busy(), 'true');
    await p.keyboard.press('p');
    await p.waitForFunction(() => !AsobiRoom.clock.paused);
    await p.waitForFunction(() => encoderProbe.late.length === 1);
    await click('#memoryBack');
    await p.locator('#ending').waitFor();
    await answer();
    await click('#ticket');
    await p.locator('#memories').waitFor();
    await ready();
    assert.deepEqual(await count(), [1, 0]);
    assert.equal(arrivals.length, 0);
    const save = async (selector) => {
      const promise = p.waitForEvent('download');
      await click(selector);
      const result = await promise;
      const data = await readFile(await result.path());
      await result.delete();
      return data;
    };
    const retry = await save('#saveDiary');
    assert.equal(retry.subarray(1, 4).toString(), 'PNG');
    assert.deepEqual([retry.readUInt32BE(16), retry.readUInt32BE(20)], [1440, 2200]);
    const expected = await pixels(p, ordinary);
    assert.deepEqual(await pixels(p, retry), expected, 'fallback must preserve all 13 images and captions');
    await answer();
    await ready();
    assert.deepEqual(await count(), [2, 1]);
    assert.equal(arrivals.length, 1);
    await p.evaluate(() => {
      encoderProbe.mode = 'error';
    });
    await click('#saveDiary');
    await ready();
    assert.match(await p.textContent('#toast'), /保存できませんでした/);
    assert(await p.isEnabled('#saveDiary'));
    assert(await p.isEnabled('#toMovie'));
    assert.deepEqual(await count(), [3, 2]);
    await p.evaluate(() => {
      encoderProbe.mode = 'empty';
    });
    const recovered = await save('#saveDiary');
    assert.deepEqual(await pixels(p, recovered), expected);
    await click('#memoryBack');
    await p.locator('#ending').waitFor();
    const card = await save('#saveCard');
    assert.deepEqual([card.readUInt32BE(16), card.readUInt32BE(20)], [900, 1160]);
    assert.deepEqual(await count(), [5, 4]);
    assert.deepEqual(
      arrivals.map((name) => name.slice(0, -7)),
      ['life-diary-', 'life-diary-', 'life-jackpot-'],
    );
    await click('#ticket');
    await p.locator('#memories').waitFor();
    assert.equal(await p.evaluate(() => JSON.stringify(localStorage)), before);
    console.log(
      'PASS diary pause, cancellation, late callback, timeout, double failure, empty result, PNG equality, card',
    );
  } finally {
    p.off('download', downloaded);
    await p.evaluate(() => {
      encoderProbe.restore();
      delete window.encoderProbe;
    });
  }
}
