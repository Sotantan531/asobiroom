// Optional worker for the software renderer. There is never more than
// one frame in flight. No game clocks, randomness or input live here.
import { stage, assets } from './stage.js?v=20261220b';
import { software } from './software.js?v=20261220b';
import { makeSurface } from './pigment.js?v=20261220';

const canvas = new OffscreenCanvas(1, 1);
const engine = software(canvas, makeSurface());
const set = assets();
self.onmessage = ({ data: { view, w, h, aspect } }) => {
  const { frame, camera, projected } = stage(set, view, aspect);
  engine.render(frame, camera, w, h);
  const bitmap = canvas.transferToImageBitmap();
  self.postMessage({ bitmap, projected }, [bitmap]);
};
