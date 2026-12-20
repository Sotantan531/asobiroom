import { engine } from './engine.js';

// Use the same script import and version as the main-thread fallback.
// Only load Cannon once. The worker entry itself remains same-origin.
let compute;
self.onmessage = async ({ data }) => {
  try {
    compute ??= engine(await import('https://cdn.jsdelivr.net/npm/cannon-es@0.20.0/dist/cannon-es.js'));
    const frames = compute(data);
    self.postMessage(
      { token: data.token, frames },
      frames.map((f) => f.body.buffer),
    );
  } catch {
    self.postMessage({ token: data.token, unavailable: true });
  }
};
