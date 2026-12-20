// Browser console, on a local page served from the repository root:
// await (await import('/sector-02/verify-foyer.mjs')).verifyFoyer()
// Only this test reads pixels. Run it on a visible tab so the browser
// composites the canvas and invalidates the default buffer between turns.
import { assets, snapshot, stage } from './stage.js?v=20261220';
import { gpu } from './webgl.js?v=20261220';
import { makeSurface } from './pigment.js?v=20261220';

export async function verifyFoyer() {
  const canvas = document.createElement('canvas');
  const engine = gpu(canvas, makeSurface);
  if (!engine) throw Error('WebGL unavailable');
  const gl = canvas.getContext('webgl2') || canvas.getContext('webgl');
  const next = () => new Promise((resolve) => requestAnimationFrame(resolve));
  canvas.style.cssText = 'position:fixed;top:0;left:0;width:8px;height:8px;pointer-events:none';
  document.body.append(canvas);
  try {
    const set = assets();
    let pixels = 0;
    for (const [w, h] of [
      [406, 844],
      [844, 406],
      [960, 540],
    ]) {
      async function grab(side) {
        await next();
        while (engine.pending()) await next();
        const view = snapshot(
          {
            phase: 'play',
            look: side,
            progress: 60,
            flashSide: 1,
            flashTime: side === 1 ? 0.55 : 0,
            enemies: [{ side: 1, stage: 2, reveal: 10 }],
          },
          (side * Math.PI) / 2,
          1,
          w / h,
        );
        const { frame, camera } = stage(set, view, w / h);
        engine.render(frame, camera, w, h);
        const rgba = new Uint8Array(w * h * 4);
        gl.readPixels(0, 0, w, h, gl.RGBA, gl.UNSIGNED_BYTE, rgba);
        if (gl.isContextLost() || gl.getError() !== gl.NO_ERROR) throw Error('WebGL error');
        return rgba;
      }
      const first = await grab(0);
      for (const side of [1, -1]) {
        const passage = await grab(side),
          restored = await grab(0);
        let changed = 0;
        for (let i = 0; i < first.length; i++) {
          if (first[i] !== restored[i]) throw Error(`Foyer mismatch at ${w}x${h}, side ${side}, byte ${i}`);
          if (first[i] !== passage[i]) changed++;
        }
        if (changed < w * h) throw Error('Failed to switch to a passage');
        pixels += w * h;
      }
    }
    return { version: gl.getParameter(gl.VERSION), pixels };
  } finally {
    engine.dispose();
    canvas.remove();
  }
}
