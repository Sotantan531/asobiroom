import type { App } from '../app';
export function install(app: App) {
  const params = new URLSearchParams(location.search);
  if (!__ISLAND_DEV__ || !params.has('lab')) return;
  Object.assign(window, { island: app });
  // Browser image comparisons can drive the same renderer a frame at a time.
  if (params.has('still')) Object.assign(app, { tick: () => app.render(0) });
}
