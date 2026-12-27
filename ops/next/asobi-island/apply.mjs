// DEV-only overlay for the independently versioned island. Never write the
// original source tree, game rules, communication protocol, server or DO.
import { readFileSync } from 'node:fs';
import { createHash } from 'node:crypto';

export const baseRevision = 'ca39305e337008ed20e56368355730983647a9db';
const base = {
  'src/app.ts': 'f9f4ec56499e93a6b883af290fecfc5a8c7de5e7',
  'src/ui/art.ts': '690fa1ec56a4f538a6e76abaad3fd0c2b473c441',
  'src/ui/screens.ts': '6007c429ee067642452e942d650c6b1dc4c85e8c',
  'src/ui/screens.css': '51aed35930533198a62c2e18718623b3a12f65da',
};
export const inputs = Object.freeze(Object.keys(base));
const additions = [
  'flight.mjs',
  'flight.d.mts',
  'postbook.mjs',
  'postbook.d.mts',
  'bridge.ts',
  'camps.ts',
  'colours.ts',
  'residents.ts',
  'craft.ts',
  'sky.ts',
  'office.ts',
  'paper.ts',
  'counter.ts',
  'sculpt.ts',
  'office.css',
  'controls.css',
  'hud.ts',
  'walk.mjs',
  'walk.d.mts',
  'visit.ts',
  'station.ts',
  'pouch.ts',
  'stamps.mjs',
  'stamps.d.mts',
  'records.ts',
  'vista.ts',
];
function blob(body) {
  return createHash('sha1')
    .update('blob ' + Buffer.byteLength(body) + '\0' + body)
    .digest('hex');
}

export function apply(files) {
  const staged = Object.create(null);
  for (const name of inputs) {
    const source = files[name];
    if (typeof source !== 'string' || blob(source) !== base[name])
      throw Error('Island source changed. Reconcile ' + name);
    staged[name] = source;
  }
  for (const file of additions) {
    const name = 'src/post/' + file;
    if (Object.hasOwn(files, name)) throw Error('Island module collision: ' + name);
    staged[name] = readFileSync(new URL('./post/' + file, import.meta.url), 'utf8');
  }
  const edit = (name) => (before, after) => {
    const src = staged[name];
    if (!before || src.split(before).length !== 2)
      throw Error('Missing or ambiguous island anchor ' + name + ': ' + before.slice(0, 66));
    staged[name] = src.replace(before, () => after);
  };
  const app = edit('src/app.ts'),
    home = edit('src/ui/screens.ts');
  const anchor = "import { Host } from './view/host';";
  app(
    anchor,
    anchor +
      `
import type { Office } from './post/office';
import type { Camps } from './post/camps';
import { award, hasPost } from './post/bridge';`,
  );
  const init = "    this.menu('title', false);";
  app(
    init,
    init +
      `
    if (hasPost()) void this.postCamps().catch(() => {});`,
  );
  const mark = '  private listen() {';
  app(
    mark,
    `  postal?: Office;
  private camps?: Camps;
  // Keep the chosen event while a previous seat is checked. Only the first
  // lobby of an explicitly new room can receive a config message.
  private postalEvent = 0;
  private postalRequest = 0;
  createPostRoom(id: number) {
    if (this.page !== 'postal' || this.online || this.link.connecting || this.link.lobby ||
        !available.includes(id)) return;
    this.postalEvent = id;
    this.menu('room');
    if (savedSeat()) return;
    this.postalRequest = this.postalEvent;
    this.link.connect('new');
    this.drawPage();
  }
  private posting = false;
  private async postCamps() {
    const { Camps } = await import('./post/camps');
    return this.camps ??= new Camps(this.board);
  }
  private async openPost() {
    if (this.posting || this.page !== 'menu' || this.modal) return;
    this.posting = true;
    const door = this.app.querySelector<HTMLButtonElement>('.postal-door');
    if (door) {
      door.disabled = true;
      door.setAttribute('aria-busy','true');
    }
    try {
      const [{ Office }, camps] = await Promise.all([import('./post/office'), this.postCamps()]);
      if (this.page !== 'menu' || this.modal || this.stopped) return;
      this.board.backdrop('title', this.time, 0);
      this.postal = new Office(this, camps);
      this.menu('postal');
    } catch (error) {
      console.warn('Island post office unavailable', error);
      this.closePost();
      if ((this.page as Page) === 'postal') this.menu('menu', false);
      this.toast('郵便局を開けません。通信を確認してから画面を再読み込みしてください。');
    } finally {
      this.posting = false;
      if (door?.isConnected) {
        door.disabled = false;
        door.removeAttribute('aria-busy');
      }
    }
  }
  private closePost() {
    if (!this.postal) return;
    this.postal.dispose();
    this.postal = undefined;
    this.board.cut();
  }
` + mark,
  );
  const idle = '      if (!playing) {\n        if (this.session) {';
  app(
    idle,
    `      this.postalEvent = 0;
      if (!playing) {
        const requested = this.postalRequest;
        this.postalRequest = 0;
        const lobby = this.link.lobby;
        if (requested && this.page === 'room' && this.link.host && lobby?.members.length === 1) {
          this.link.send({ type:'config', config:{ ...lobby.config, mode:'free', game: requested } });
        }
        if (this.session) {`,
  );
  for (const cmd of ['joinRoom', 'resumeRoom']) {
    const start = "      case '" + cmd + "': {";
    app(start, start + '\n        this.postalRequest = 0;');
  }
  const newRoom = "      case 'createRoom':";
  app(newRoom, newRoom + '\n        this.postalRequest = this.postalEvent;');
  const roomPage = '        drawRoom(this.app, this.link);';
  app(
    roomPage,
    roomPage +
      `
        if (this.postalEvent && !this.link.lobby) {
          const panel = this.app.querySelector('.islandConnect');
          if (panel) {
            panel.classList.add('postal-room');
            panel.querySelector('h2')!.textContent = gameInfo(this.postalEvent).title;
            panel.querySelector('p')!.textContent = savedSeat()
              ? '前の席が有効なら復帰できます。新しい部屋を作ると前の席は失われます。'
              : '仲間にルームコードを伝えて、最大4人でこの競技に挑戦しよう。';
          }
        }`,
  );
  const active = '      active: () => this.active,';
  app(active, '      active: () => this.active || !!this.postal?.flying,');
  const pause = '      notice: () =>\n        this.online';
  app(
    pause,
    `      notice: () =>
        this.postal?.flying ? '配達を一時停止中。画面を閉じると、この便は最初からです。' :
        this.online`,
  );
  const push = '    if (this.page !== page && push) this.stack.push(this.page);';
  app(
    push,
    `    if (this.page !== page && push && this.page !== 'postal') this.stack.push(this.page);
    if (page !== 'room') this.postalRequest = this.postalEvent = 0;
    if (page !== 'postal') this.closePost();`,
  );
  const draw = "        this.app.innerHTML = home(this.page === 'menu');";
  app(
    draw,
    draw +
      `
        break;
      case 'postal':
        this.postal?.display();`,
  );
  const back = '        if (this.stack.length) this.menu(this.stack.pop()!, false);';
  app(
    back,
    `        if (this.postal?.back()) break;
` +
      back +
      `
        break;
      case 'postal':
        void this.openPost();
        break;
      case 'delivery':
        this.postal?.act(arg);`,
  );
  const launch = '  launch(s: Match, save?: Save, debug = false, connected = false) {';
  app(launch, launch + '\n    this.closePost();');
  const changed = '  changed(action?: Action, save?: Save) {';
  app(changed, changed + '\n    const priorStage = this.game.dataset.stage;');
  const stage = '    this.game.dataset.stage = st.type;';
  app(
    stage,
    stage +
      `
    if (st.type === 'podium') {
      const mark = award({
        before: priorStage, state: s, online: this.online, self: this.link.seat,
        live: this.link.lobby?.members.filter(m => m.live).map(m => m.seat),
        official: action?.kind === 'played', playback: !!this.results || (!this.online && session.playback),
        demo: this.devMode, practice: session.practice, reload: !!save,
      });
      if (mark) {
        this.toast(mark);
        if (this.camps) this.camps.refresh();
        else void this.postCamps().catch(() => {});
      }
    }`,
  );
  const advance = '  advance(dt: number) {';
  app(advance, advance + '\n    if (this.postal) return this.postal.advance(dt);');
  const render = '    host.begin();\n    if (session) {';
  app(
    render,
    `    host.begin();
    if (this.postal) this.postal.paint(dt);
    else if (session) {`,
  );
  const board = '        board.paint();\n        if (map) placePins';
  app(board, '        this.camps?.scene(time, this.prefs.motion, !map);\n' + board);
  const stageTitle = "        board.backdrop('title', time, dt, s.round);";
  app(stageTitle, stageTitle + '\n        this.camps?.scene(time, this.prefs.motion);');
  const title = "        board.backdrop('title', this.prefs.motion ? time : 0, dt);";
  app(title, title + '\n        this.camps?.scene(time, this.prefs.motion);');
  const page = "| 'guide' | 'match' | 'room';";
  home(page, "| 'guide' | 'match' | 'room' | 'postal';");
  const options = `        action('online', 'オンライン対戦', 'network', 'berry small') +
        resume +
        '</div></div>'`;
  home(
    options,
    `        action('online', 'オンライン対戦', 'network', 'berry small') +
        action('postal', '島の郵便局', 'envelope', 'small postal-door') +
        '</div></div>' +
        (resume ? '<div class="island-resume">' + resume + '</div>' : '')`,
  );
  const icon = "  network: 'M12 37";
  edit('src/ui/art.ts')(
    icon,
    `  envelope: 'M11 22H89V78H11ZM12 25L50 55L88 25M13 75L37 48M87 75L63 48',
` + icon,
  );
  const css = '.adventureOptions .startButton {';
  edit('src/ui/screens.css')(
    css,
    `.islandConnect.postal-room h2 {
  font-size: 1.37em;
  line-height: 1.2;
}
.islandConnect.postal-room p {
  line-height: 1.3;
}
@media(max-height: 540px) {
  .islandConnect.postal-room .joinArt { display:none; }
}
.island-resume {
  position: absolute;
  z-index: 5;
  left: calc(var(--safeL) + .44em);
  top: calc(var(--safeT) + .5em);
}
.island-resume .cap.small {
  font-size: clamp(12px, calc(1.42 * var(--u)), 20px);
  min-height: 2.65em;
}
.adventureOptions .postal-door {
  background: linear-gradient(#fffbdb, #ffdb81);
  color: #663517;
}
@media(prefers-reduced-motion:no-preference){
  html:not([data-calm]) .postal-door[aria-busy] .ic {
    animation: island-mail-ready .55s ease-in-out infinite alternate;
  }
}
@keyframes island-mail-ready {
  to {transform:translateY(-.16em) rotate(-10deg)}
}
#game:is([data-page='menu'], [data-page='title']) #alerts {
  padding-bottom: 0;
  align-items: center;
}
` + css,
  );
  Object.assign(files, staged);
}
