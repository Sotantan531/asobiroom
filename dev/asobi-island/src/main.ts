import './ui/board.css';
import './ui/screens.css';
import './ui/mini.css';
import './ui/events.css';
import './ui/dialogs.css';
import { artDefs, esc } from './ui/art';
import { action } from './ui/widgets';
import { App } from './app';

const canvas = document.getElementById('sea') as HTMLCanvasElement;
const panel = document.getElementById('boot')!;
function progress(title: string, n: number) {
  document.getElementById('phase')!.textContent = title;
  document.getElementById('progress')!.style.width = n + '%';
}
function failure(error: unknown) {
  console.error('ISLAND', error);
  panel.hidden = false;
  panel.className = 'fatal';
  const lost = String(error).includes('WebGL');
  const reason = lost
    ? '3Dを表示できませんでした。WebGL 2 に対応したブラウザで、ハードウェア アクセラレーションを有効にしてください。'
    : 'ゲームを読み込めませんでした。接続を確認して再読み込みしてください。';
  panel.innerHTML =
    '<div class="loadCard"><h1>ASOBI ISLAND</h1><p>' +
    esc(reason) +
    '</p><div class="failRow">' +
    action('reload', '再読み込み', 'retry') +
    '<a class="cap small aqua" href="/dev/">ホームへ</a></div></div>';
  panel.querySelector('button')!.onclick = () => location.reload();
}
async function boot() {
  if (!window.AsobiRoom) throw new Error('Asobiroom runtime is unavailable');
  document.body.insertAdjacentHTML('afterbegin', artDefs());
  progress('航海の準備中…', 12);
  const app = new App(canvas, panel, failure);
  await app.initialize(progress);
  if (__ISLAND_DEV__) {
    const { install } = await import('./dev/lab');
    install(app);
  }
  app.start();
}
boot().catch(failure);
