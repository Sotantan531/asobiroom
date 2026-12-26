import type { App } from '../app';
export function install(app: App) {
  if (!__ISLAND_DEV__) return;
  const params = new URLSearchParams(location.search);
  if (params.has('lab')) {
    Object.assign(window, { island: app });
    // Browser comparisons drive the same renderer a frame at a time.
    if (params.has('still')) Object.assign(app, { tick: () => app.render(0) });
  }
  let started = false;
  const open = async () => {
    if (started) {
      document.getElementById('lab-toggle')?.click();
      return;
    }
    started = true;
    try {
      const { installDesk } = await import('./desk');
      installDesk(app);
    } catch {
      started = false;
      app.toast('確認ツールを読み込めませんでした。');
    }
  };
  addEventListener('keydown', (e) => {
    if (e.altKey && e.code === 'KeyD' && !e.repeat) {
      e.preventDefault();
      void open();
    }
  });
  if (params.has('debug')) void open();
}
