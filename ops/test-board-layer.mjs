import assert from 'node:assert/strict';
import { boardContext, boardLayer } from '../asobi-board.js';
import { camera } from '../shogi/movement.js';
const next = async () => {
  await Promise.resolve();
  await Promise.resolve();
};
let stages = 0,
  destroyed = 0,
  swaps = [];
const surface = new EventTarget();
const loss = () => assert.equal(surface.dispatchEvent(new Event('webglcontextlost', { cancelable: true })), false);
const resume = () => surface.dispatchEvent(new Event('webglcontextrestored'));
const factory = Promise.resolve(() => ({
  id: ++stages,
  dispose() {
    destroyed++;
  },
}));
const guard = boardContext(surface, factory, (x) => swaps.push(x?.id ?? null));
loss();
await next();
assert.equal(stages, 0);
for (let i = 1; i <= 3; i++) {
  resume();
  resume();
  assert.equal(stages, i);
  loss();
  assert.equal(destroyed, i - 1);
  await next();
  assert.equal(destroyed, i);
}
resume();
guard.fallback();
await next();
guard.dispose();
resume();
await next();
assert.equal(stages, 4);
assert.equal(destroyed, 4);
assert.deepEqual(swaps, [1, null, 2, null, 3, null, 4, null]);
const cancel = boardContext(surface, factory, () => assert.fail('disposed during import'));
cancel.dispose();
await next();
assert.equal(stages, 4);
const stop = boardContext(surface, factory, () => {});
await next();
stop.dispose();
assert.equal(destroyed, 5);

let paints = 0,
  samples = 0,
  angle = 0;
function canvas() {
  const el = { width: 1, height: 1 };
  let ratio;
  const ctx = {
    canvas: el,
    setTransform(x) {
      ratio = x;
    },
    getTransform: () => ({ a: ratio }),
    resetTransform() {},
    save() {},
    restore() {},
    clearRect() {},
    translate() {},
    scale() {},
    rotate() {},
    drawImage(src, ...args) {
      if (args.length !== 8) return;
      assert(args.every(Number.isFinite));
      samples++;
      const [x, y, w, h, left, top, width, height] = args;
      assert.equal(x, 0);
      assert.equal(w, src.width);
      assert.equal(h, 1);
      assert(y >= 0 && y + 1 <= src.height + 1e-8);
      assert(top >= 0 && top < el.height);
      assert.equal(height, 1);
      assert(width > 0);
      // At zero yaw a strip starts and ends on the real projected edges.
      if (angle === 0) {
        const z = ((2 * (y + 0.5)) / src.height - 1) * depth;
        const [xx, yy] = view.xy(-radius, z);
        assert(Math.abs(xx * dpr - left) < 1);
        assert(Math.abs(yy * dpr - top - 0.5) < 1);
      }
    },
  };
  el.getContext = () => ctx;
  return el;
}
globalThis.document = { createElement: canvas };
const radius = 4.84,
  depth = radius * 1.095;
let view, dpr;
const host = canvas();
const layer = boardLayer(host, 2, (ctx, v, plate) => {
  paints++;
  plate({}, radius, depth);
});
for (const scale of [1, 1.25, 2, 3]) {
  globalThis.devicePixelRatio = scale;
  dpr = Math.min(scale, 2);
  for (angle of [0, -0.091, -0.217, Math.PI]) {
    view = camera(320, 416, 1.296, angle);
    const before = paints;
    layer(view);
    layer({ ...view });
    assert.equal(paints, before + 1);
  }
}
layer.release();
assert.equal(host.width, 1);
layer(view);
assert.equal(paints, 17);
console.log(
  'PASS ' + samples + ' projected scanlines, 16 cached views, context loss/restoration and interrupted imports',
);
