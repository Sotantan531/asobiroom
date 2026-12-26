import { Link, savedSeat } from './net/link';
import { drawRoom } from './ui/room';
import { Mixer } from './audio/mixer';
import type { Motion } from './contracts';
import { zone } from './game/board';
import { createMatch } from './game/engine';
import { seats } from './game/random';
import { Session } from './game/session';
import {
  current,
  isBoardPhase,
  special,
  modes,
  type Action,
  type Mode,
  type Match,
  type Decision,
} from './game/state';
import { action as uiAction } from './ui/widgets';
import { InputHub, controls } from './input';
import { gameInfo, available } from './mini/catalog';
import { shelfGames, shelfPageSize } from './mini/recommend';
import { loadSim, loadView } from './mini/registry';
import {
  preferences,
  restore,
  saveLocal,
  keepScore,
  defaultConfig,
  loadLocal,
  set,
  type Save,
} from './storage';
import { boardLayer, boardLive } from './ui/board';
import { leavePanel, pausePanel, logPanel, settings, modal, replaceSave } from './ui/dialogs';
import { mapView, placePins, trialUI, trialLive, scenePanel, bagPanel, statusPanel } from './ui/events';
import { brief, signal, miniScreen, miniLive } from './ui/mini';
import {
  home,
  modeMenu,
  countScreen,
  chooseScreen,
  difficultyScreen,
  library,
  guideScreen,
  tourScreen,
  drawGame,
  podiumScreen,
  finalScreen,
  type Page,
} from './ui/screens';
import { Host } from './view/host';
import { Board } from './view/board';
import { Studio } from './view/studio';
import { Stage } from './view/challenge';
import { DiceView } from './view/diceView';

const el = (id: string) => document.getElementById(id)!;
const room = window.AsobiRoom;
const seed = () => crypto.getRandomValues(new Uint32Array(1))[0];
const music = ['beach', 'jungle', 'volcano'] as const;
const ambient = ['shore', 'rainforest', 'caldera'] as const;
const pages = (p: Page) => p === 'title' || p === 'menu';
type Panel = 'pause' | 'leave' | 'bag' | 'target' | 'log' | 'player' | 'settings' | 'replace' | 'map' | '';
export class App {
  game = el('game');
  app = el('app');
  ui = el('ui');
  overlay = el('overlay');
  popup = el('popup');
  sheets = el('sheets');
  alerts = el('alerts');
  controls = el('controls');
  hub = new InputHub(this.controls);
  prefs = preferences();
  mixer = new Mixer(this.prefs.environment);
  host: Host;
  board!: Board;
  studio!: Studio;
  stage?: Stage;
  config = defaultConfig();
  page: Page = 'title';
  session?: Session;
  private results?: Session;
  private rate = 1;
  panel: Panel = '';
  time = 0;
  demo = false;
  focus = 0;
  locals: number[] = [];
  aim = 0;
  actor = 0;
  slot = -1;
  chosen = 0;
  selected = -1;
  area = -1;
  shelf = 0;
  devMode = false;
  animation?: Motion;
  beforeFrame?: () => void;
  afterFrame?: () => void;
  link = new Link({
    current: () => this.session,
    message: (m) => this.toast(m),
    lobby: (playing) => {
      if (!playing) {
        if (this.session) {
          this.menu('room', false);
          this.stack = ['title', 'menu'];
        } else if (this.page === 'room') this.drawPage();
      } else if (this.session?.s.stage.type === 'finish') this.drawGame();
    },
    lost: () => {
      if (this.session) {
        this.menu('room', false);
        this.stack = ['title', 'menu'];
      } else if (this.page === 'room') this.drawPage();
    },
    stage: (m, fresh) => {
      if (fresh || !this.session) this.launch(m.state!, undefined, false, true);
      else {
        this.session.s = m.state!;
        this.session.init();
        this.changed();
      }
    },
  });
  private shared = false;
  private previous = 0;
  private epoch = 0;
  private ready = false;
  private stopped = false;
  private wasHidden = false;
  private saving = 0;
  private showWarning = false;
  private toastId = 0;
  private stack: Page[] = [];
  private repaint = true;
  private opener: HTMLElement | null = null;
  private loading = false;
  private lastSelect = 0;
  private keyFocus = 0;
  constructor(
    public canvas: HTMLCanvasElement,
    public boot: HTMLElement,
    public failure: (error: unknown) => void,
  ) {
    this.host = new Host(canvas, this.prefs.quality);
    document.documentElement.toggleAttribute('data-calm', !this.prefs.motion);
  }
  async initialize(progress: (t: string, v: number) => void) {
    progress('地図を広げています…', 19);
    const dice = DiceView.load(this.host.env.texture);
    await this.host.loadHeroes((n) => progress('冒険家が集まっています…　' + n + ' / 4', 20 + 12 * n));
    progress('桟橋に到着！', 72);
    this.board = new Board(this.host, await dice, this.mixer.sound);
    this.studio = new Studio(this.host);
    this.board.backdrop('title', 0, 0);
    progress('島の準備中…', 87);
    await this.host.renderer.compileAsync(this.board.scene, this.host.camera);
    progress('出発の準備ができたよ！', 100);
    this.listen();
  }
  start() {
    this.ready = true;
    this.boot.hidden = true;
    this.menu('title', false);
    this.previous = performance.now() / 1000;
    requestAnimationFrame(this.tick);
  }
  get active() {
    return !!this.session && this.session.s.stage.type !== 'finish';
  }
  get online() {
    return !!this.session?.online;
  }
  get modal() {
    return !!this.panel || this.shared;
  }
  private listen() {
    const gesture = () => this.mixer.open();
    addEventListener('pointerdown', gesture, { capture: true, passive: true });
    addEventListener('keydown', gesture, { capture: true });
    addEventListener('keydown', this.key);
    document.addEventListener('click', (e) => {
      const target = (e.target as Element)?.closest<HTMLButtonElement>('[data-cmd]');
      if (!target || target.disabled || this.shared || this.loading || this.stopped) return;
      if (this.panel && !this.popup.contains(target) && !this.sheets.contains(target)) return;
      this.command(target.dataset.cmd!);
    });
    this.app.addEventListener('change', (ev) => {
      const input = ev.target as HTMLSelectElement;
      if (this.page === 'library' && input.id === 'island-pages') {
        this.command('libpage:' + input.value);
        return;
      }
      if (this.page !== 'room' || !this.link.host || !input.id.startsWith('room-')) return;
      const key = input.id.slice(5);
      if (!['level', 'mode', 'game'].includes(key)) return;
      this.link.send({
        type: 'config',
        config: { ...this.link.lobby!.config, [key]: key === 'mode' ? input.value : Number(input.value) },
      });
    });
    this.app.addEventListener('keydown', (ev) => {
      if ((ev.target as HTMLElement)?.id === 'join-key' && ev.key === 'Enter') {
        ev.preventDefault();
        this.command('joinRoom');
      }
    });
    this.popup.addEventListener('input', (e) => {
      const input = e.target as HTMLInputElement;
      if (input.name === 'quality') {
        const q = Number(input.value);
        if (!Number.isInteger(q) || q < 0 || q > 4) return;
        this.host.setQuality(q);
        this.prefs.quality = q;
        this.repaint = true;
      } else {
        const scope = input.dataset.volume as 'master' | 'music' | 'effects' | 'environment';
        if (!scope) return;
        const v = input.valueAsNumber;
        if (scope === 'environment') {
          this.prefs.environment = v;
          this.mixer.setEnvironment(v);
        } else room.setVolume(scope, v);
        input.nextElementSibling!.textContent = v + '%';
      }
      set('settings', this.prefs);
    });
    let swipe: { id: number; x: number; y: number } | undefined;
    const flip = (next: boolean) => {
      const key = next ? '次のページ' : '前のページ';
      this.app.querySelector<HTMLButtonElement>('.bookPages [aria-label="' + key + '"]')?.click();
    };
    this.app.addEventListener('pointerdown', (ev) => {
      if (this.page === 'library' && (ev.target as Element)?.closest('.bookShelf') && ev.isPrimary)
        swipe = { id: ev.pointerId, x: ev.clientX, y: ev.clientY };
    });
    this.app.addEventListener('pointercancel', () => (swipe = undefined));
    this.app.addEventListener('pointerup', (ev) => {
      if (!swipe || swipe.id !== ev.pointerId) return;
      const d = ev.clientX - swipe.x,
        h = ev.clientY - swipe.y;
      swipe = undefined;
      if (this.page === 'library' && Math.abs(d) > Math.max(36, Math.abs(h) * 1.3)) flip(d < 0);
    });
    this.app.addEventListener('keydown', (ev) => {
      if (this.page !== 'library' || !['PageUp', 'PageDown'].includes(ev.code)) return;
      ev.preventDefault();
      flip(ev.code === 'PageDown');
    });
    room.connect({
      online: () => this.online,
      active: () => this.active,
      notice: () =>
        this.online
          ? 'オンライン対戦はメニューを開いても進みます。'
          : this.active
            ? '進行状況はこの端末に保存されます。'
            : '',
    });
    document.addEventListener('asobi:menuopen', () => {
      this.shared = true;
      this.hub.blocked = true;
      this.hub.clear();
    });
    document.addEventListener('asobi:menuclose', () => {
      this.shared = false;
      this.hub.blocked = !!this.panel;
      if (this.panel) room.pause();
    });
    document.addEventListener('asobi:pause', () => {
      this.hub.blocked = true;
      this.save();
    });
    document.addEventListener('asobi:resume', () => {
      this.hub.blocked = this.modal;
      this.resetTime();
    });
    document.addEventListener('fullscreenchange', () => {
      this.refreshSize();
      if (this.panel === 'settings') this.dialog('settings');
    });
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) {
        this.save();
        this.hub.clear();
        if (this.session && this.online) this.link.input(this.session, { x: 0, y: 0, a: false, b: false });
        if (!this.online && !this.modal) {
          if (this.active) this.pause();
          else this.wasHidden = room.pause();
        }
      } else {
        if (this.wasHidden && !this.modal) room.resume();
        this.wasHidden = false;
        this.resetTime();
      }
    });
    addEventListener('pagehide', () => {
      this.save();
      this.hub.clear();
    });
    addEventListener('pageshow', () => this.refreshSize());
    addEventListener('resize', this.refreshSize);
    this.canvas.addEventListener('webglcontextlost', (e) => {
      e.preventDefault();
      this.save();
      this.stopped = true;
      this.failure(new Error('WebGL context lost'));
    });
    this.canvas.addEventListener('webglcontextrestored', () => location.reload(), { once: true });
    this.game.addEventListener('contextmenu', (e) => {
      if (!(e.target as HTMLElement).closest('input,textarea')) e.preventDefault();
    });
  }
  refreshSize = () => {
    this.host.resize();
    this.repaint = true;
  };
  resetTime() {
    this.previous = performance.now() / 1000;
    this.repaint = true;
  }
  private key = (ev: KeyboardEvent) => {
    if (
      this.shared ||
      this.loading ||
      ev.defaultPrevented ||
      ev.isComposing ||
      ev.ctrlKey ||
      ev.metaKey ||
      ev.altKey
    )
      return;
    const code = ev.code,
      target = ev.target as HTMLElement;
    if (code === 'Escape' && !ev.repeat) {
      ev.preventDefault();
      this.command(this.panel ? 'close' : this.session ? 'pause' : 'back');
      return;
    }
    if (target?.closest?.('input,select,textarea,[contenteditable]')) return;
    if (this.panel === 'map' && ['ArrowLeft', 'ArrowRight'].includes(code)) {
      ev.preventDefault();
      this.showMap(Math.max(0, Math.min(80, this.aim + (code === 'ArrowLeft' ? -1 : 1))));
      return;
    }
    if (this.hub.active.length && !this.modal) return;
    if (code.startsWith('Arrow') || (code === 'Tab' && this.modal)) {
      const scope =
        this.panel === 'map'
          ? this.sheets
          : this.panel
            ? this.popup
            : this.page === 'match'
              ? this.ui
              : this.app;
      const options = [
        ...scope.querySelectorAll<HTMLElement>(
          'button:not(:disabled):not([tabindex="-1"]),input,select,a[href]',
        ),
      ].filter((b) => b.getClientRects().length);
      if (!options.length) return;
      const i = options.indexOf(document.activeElement as HTMLElement),
        delta = code === 'ArrowLeft' || code === 'ArrowUp' || ev.shiftKey ? -1 : 1;
      const next = i < 0 ? 0 : (i + delta + options.length) % options.length;
      options[next]?.focus();
      ev.preventDefault();
      return;
    }
    if (ev.repeat || this.modal || target?.closest?.('button,a')) return;
    if (code === 'Space' || code === 'Enter') {
      const selector =
        this.page === 'match' ? '[data-cmd="roll"], [data-cmd="next"]' : '.shine,[data-cmd="adventure"]';
      const btn = this.game.querySelector<HTMLButtonElement>(selector);
      if (btn) {
        ev.preventDefault();
        btn.click();
      }
    }
  };
  toast(text: string) {
    const msg = document.createElement('span');
    msg.textContent = text;
    this.alerts.replaceChildren(msg);
    clearTimeout(this.toastId);
    this.toastId = window.setTimeout(() => this.alerts.replaceChildren(), 2850);
  }
  private save() {
    if (!this.session || this.online || this.session.practice || !this.active || this.devMode || this.results)
      return false;
    const success = saveLocal(this.session);
    if (!success && !this.showWarning) {
      this.showWarning = true;
      this.toast('この端末に保存できません。ブラウザの保存設定を確認してください。');
    }
    return success;
  }
  track(kind: 'start' | 'clear') {
    if (this.devMode) return;
    try {
      window.devArcade?.record?.('asobi-island', kind);
    } catch {}
  }
  private clearStage() {
    this.stage?.dispose();
    this.stage = undefined;
    this.hub.configure([], '');
    this.demo = false;
    this.overlay.replaceChildren();
    this.ui.replaceChildren();
    this.game.removeAttribute('data-demo');
    this.game.removeAttribute('data-stage');
  }
  menu(page: Page, push = true) {
    if (page !== 'room' && (this.page === 'room' || this.online)) this.link.leave();
    if (this.page !== page && push) this.stack.push(this.page);
    if (this.session) {
      this.epoch++;
      this.clearStage();
      this.session = undefined;
      this.results = undefined;
      this.loading = false;
      this.boot.hidden = true;
      this.board.cut();
      this.devMode = false;
      this.mixer.stopFX();
    }
    this.close();
    this.page = page;
    this.roomActions();
    if (page === 'title') this.stack = [];
    this.game.dataset.page = page;
    this.mixer.play('title', 'shore');
    this.drawPage();
    this.resetTime();
  }
  drawPage() {
    const c = this.config;
    switch (this.page) {
      case 'title':
      case 'menu':
        this.app.innerHTML = home(this.page === 'menu');
        break;
      case 'mode':
        this.app.innerHTML = modeMenu();
        break;
      case 'count':
        this.app.innerHTML = countScreen(c);
        break;
      case 'choose':
        this.app.innerHTML = chooseScreen(c, this.chosen, this.selected);
        break;
      case 'difficulty':
        this.app.innerHTML = difficultyScreen();
        break;
      case 'library':
        this.app.innerHTML = library(c, this.area, this.shelf);
        break;
      case 'room':
        drawRoom(this.app, this.link);
        break;
      case 'guide':
        this.app.innerHTML = guideScreen(c);
        break;
    }
  }
  private chooseMode(mode: Mode) {
    this.config = { ...defaultConfig(), mode };
    this.area = -1;
    this.shelf = 0;
    this.menu(mode === 'record' || mode === 'free' ? 'library' : 'count');
  }
  private pick(hero: number) {
    const { heroes: p, humans } = this.config;
    if (this.chosen >= humans || !(seats as readonly number[]).includes(hero)) return;
    const index = p.indexOf(hero);
    if (index < this.chosen) {
      this.toast('ほかの人が選んだ冒険家だよ');
      return;
    }
    [p[index], p[this.chosen]] = [p[this.chosen], p[index]];
    this.chosen++;
    this.selected = hero;
    this.drawPage();
  }
  dialog(panel: Panel) {
    if (!panel) {
      this.close();
      return;
    }
    const s = this.session?.s;
    let html = '';
    switch (panel) {
      case 'settings':
        html = settings(this.prefs, this.online);
        break;
      case 'pause':
        if (s) html = pausePanel(s, this.online, this.session!.practice, this.devMode);
        break;
      case 'bag':
      case 'target':
        if (s) html = bagPanel(s, this.slot);
        break;
      case 'log':
        if (s) html = logPanel(s);
        break;
      case 'player':
        if (s) html = statusPanel(s, this.actor);
        break;
      case 'replace': {
        const save = loadLocal();
        if (save) html = replaceSave(save);
        break;
      }
      case 'leave':
        html = leavePanel(this.online, !!this.save() || !!(this.session?.practice && loadLocal()));
        break;
      case 'map':
        if (s) html = mapView(s, this.aim);
        break;
    }
    if (!html) return;
    if (!this.panel) this.opener = document.activeElement as HTMLElement;
    this.panel = panel;
    this.roomActions();
    this.game.toggleAttribute('data-map', panel === 'map');
    this.hub.blocked = true;
    this.app.inert = this.ui.inert = this.controls.inert = true;
    // The shared pause freezes every running document animation. Snapshot
    // the game first so the new dialog can animate past its transparent frame.
    room.pause();
    this.sheets.innerHTML = panel === 'map' ? html : '';
    this.popup.innerHTML = panel === 'map' ? '' : modal(html, 'panel-' + panel);
    this.popup.querySelector<HTMLElement>('[role=dialog]')?.focus({ preventScroll: true });
    this.resetTime();
  }
  close() {
    if (!this.panel) return;
    const map = this.panel === 'map';
    this.panel = '';
    this.roomActions();
    this.game.removeAttribute('data-map');
    this.sheets.replaceChildren();
    this.popup.replaceChildren();
    this.app.inert = this.ui.inert = this.controls.inert = false;
    this.hub.blocked = this.shared;
    if (!this.shared) room.resume();
    if (map) this.board.cut();
    if (this.opener?.isConnected) this.opener.focus({ preventScroll: true });
    this.opener = null;
    this.resetTime();
  }
  showMap(n: number) {
    if (!this.session) return;
    this.aim = n;
    this.dialog('map');
  }
  private pause() {
    if (room.open) room.open('pause');
    else this.dialog('pause');
  }
  private roomActions() {
    // Actions are discovered by the shared guide when the menu opens. Rebuild
    // when a game or modal changes so stale commands cannot survive a quit.
    const root = el('room-actions');
    root.replaceChildren();
    if (this.loading || this.panel || this.stopped) return;
    const add = (name: string, key = name) => {
      const a = document.createElement('button');
      a.type = 'button';
      a.tabIndex = -1;
      a.id = 'island-' + name;
      a.dataset.cmd = key;
      root.append(a);
    };
    const session = this.session;
    add('settings');
    if (!session) return;
    if (session.s.config.mode === 'adventure') add('map');
    add('log');
    if (session.practice) add('practice', 'endPractice');
    if (!this.online && this.active && !session.practice && !this.devMode && !this.results) add('suspend');
    add(this.online ? 'leave' : 'title', 'leave');
  }
  private sharedMenu(page: 'home' | 'more' | 'help') {
    if (room.open) {
      room.open(page);
      return;
    }
    this.toast('共通メニューを読み込んでいます。もう一度お試しください。');
  }
  private decision(d: Decision) {
    const session = this.session;
    if (!session || this.loading) return;
    this.close();
    if (this.online) {
      this.link.action(d);
      return;
    }
    if (!session.act(d, session.s.active)) {
      if (d.kind !== 'next') this.toast('今はその操作ができません');
    }
  }
  command(key: string) {
    const [k, arg] = key.split(':'),
      n = Number(arg);
    const session = this.session,
      s = session?.s,
      c = this.config;
    this.mixer.sound(
      ['back', 'undo', 'close', 'pass'].includes(k)
        ? 'back'
        : ['begin', 'team', 'level', 'fresh', 'restore'].includes(k)
          ? 'accept'
          : 'tap',
    );
    switch (k) {
      case 'home':
        this.sharedMenu('home');
        break;
      case 'help':
        this.sharedMenu('help');
        break;
      case 'favorite':
        this.sharedMenu('more');
        break;
      case 'menu':
        this.menu('menu');
        break;
      case 'back':
        if (this.stack.length) this.menu(this.stack.pop()!, false);
        break;
      case 'adventure':
      case 'free':
        this.chooseMode(k);
        break;
      case 'modes':
        this.menu('mode');
        break;
      case 'mode':
        if (Object.hasOwn(modes, arg)) this.chooseMode(arg as Mode);
        break;
      case 'game':
        if (available.includes(n)) {
          c.game = n;
          this.menu('count');
        }
        break;
      case 'filter':
        this.area = n;
        this.shelf = 0;
        this.drawPage();
        break;
      case 'suggested':
        if (
          !this.loading &&
          !this.online &&
          s?.stage.type === 'finish' &&
          (s.config.mode === 'free' || s.config.mode === 'record') &&
          n !== s.challenge.id
        ) {
          const index = shelfGames(this.area).indexOf(n);
          if (index === -1) break;
          this.shelf = Math.floor(index / shelfPageSize);
          this.launch(createMatch({ ...s.config, game: n }, seed()), undefined, this.devMode);
        }
        break;
      case 'browse':
        if (!this.online && s?.stage.type === 'finish') {
          this.stack = ['title', 'menu'];
          this.menu('library', false);
        }
        break;
      case 'libpage':
        this.shelf = n;
        this.drawPage();
        break;
      case 'count':
        c.humans = n;
        this.chosen = 0;
        this.selected = -1;
        c.heroes = [...seats];
        this.menu('choose');
        break;
      case 'select':
        this.pick(n);
        break;
      case 'undo':
        this.chosen = Math.max(0, this.chosen - 1);
        this.selected = -1;
        this.drawPage();
        break;
      case 'team':
        this.menu(c.humans < 4 ? 'difficulty' : 'guide');
        break;
      case 'level':
        c.level = n;
        this.menu('guide');
        break;
      case 'begin':
        if (loadLocal()) this.dialog('replace');
        else this.launch(createMatch(c, seed()));
        break;
      case 'fresh':
        this.launch(createMatch(c, seed()));
        break;
      case 'restore': {
        const save = loadLocal();
        if (!save) {
          this.toast('保存された冒険が見つかりません。');
          this.drawPage();
          break;
        }
        this.launch(save.s, save);
        if (save.restarted) this.toast('ルールが変わったので、この種目の説明から再開します。');
        break;
      }
      case 'rematch': {
        if (this.loading) break;
        const fresh = session?.rematch(seed());
        if (fresh) this.launch(fresh, undefined, this.devMode);
        break;
      }
      case 'watch':
      case 'highlight': {
        const match = k === 'highlight' ? this.results : session;
        const replay = match?.watch(k === 'highlight');
        if (replay) {
          this.results = match;
          this.session = replay;
          this.rate = 1;
          this.changed();
        }
        break;
      }
      case 'speed':
        this.rate = this.rate === 1 ? 2 : this.rate === 2 ? 0.5 : 1;
        if (this.results) el('watch-rate').textContent = '×' + this.rate;
        break;
      case 'endWatch':
        this.endWatch();
        break;
      case 'retry':
        if (this.online) {
          this.link.send({ type: 'rematch' });
          break;
        }
        if (s) this.launch(createMatch(s.config, seed()), undefined, this.devMode);
        break;
      case 'leave':
        if (this.active) this.dialog('leave');
        else this.menu('title');
        break;
      case 'suspend':
        if (!this.save()) {
          this.toast('保存に失敗しました。空き容量をご確認ください。');
          break;
        }
        this.menu('title');
        this.toast('中断しました。「つづきから」で再開できます。');
        break;
      case 'exit':
        this.menu('title');
        break;
      case 'settings':
        this.dialog('settings');
        break;
      case 'pause':
        this.pause();
        break;
      case 'log':
        this.dialog('log');
        break;
      case 'close':
        this.close();
        break;
      case 'mute':
        room.setVolume('muted', !room.levels.muted);
        this.dialog('settings');
        break;
      case 'motion':
      case 'quick': {
        const field = k === 'motion' ? 'motion' : 'fastCPU';
        this.prefs[field] = !this.prefs[field];
        set('settings', this.prefs);
        document.documentElement.toggleAttribute('data-calm', !this.prefs.motion);
        this.dialog('settings');
        break;
      }
      case 'screen':
        if (document.fullscreenElement) void document.exitFullscreen().catch(() => {});
        else
          void document.documentElement
            .requestFullscreen()
            .catch(() => this.toast('全画面に切り替えられませんでした。'));
        break;
      case 'map':
        this.showMap(current(s!).pos);
        break;
      case 'spot':
        this.showMap(n);
        break;
      case 'player':
        this.actor = n;
        this.dialog('player');
        break;
      case 'bag':
        this.slot = -1;
        this.dialog('bag');
        break;
      case 'slot':
        this.slot = n;
        this.dialog('target');
        break;
      case 'target':
        this.decision({ kind: 'use', slot: this.slot, target: n });
        break;
      case 'buy':
        this.decision({ kind: 'buy', item: n });
        break;
      case 'next':
      case 'pass':
      case 'roll':
        this.decision({ kind: k });
        break;
      case 'choose':
        this.decision({ kind: 'choose', index: n });
        break;
      case 'practice':
      case 'endPractice':
        this.close();
        this.hub.clear();
        session?.setPractice(k === 'practice');
        break;
      case 'online':
        this.menu('room');
        break;
      case 'createRoom':
        this.link.connect('new');
        this.drawPage();
        break;
      case 'joinRoom': {
        const code = (el('join-key') as HTMLInputElement).value.trim().normalize('NFKC').toUpperCase();
        this.link.connect(code);
        if (this.link.connecting) this.drawPage();
        break;
      }
      case 'resumeRoom': {
        const r = savedSeat();
        if (r) {
          this.link.connect(r.code, r.ticket);
          this.drawPage();
        }
        break;
      }
      case 'copyCode': {
        const code = this.link.lobby?.code;
        if (code) {
          if (navigator.clipboard)
            void navigator.clipboard.writeText(code).then(
              () => this.toast('コードをコピーしました。'),
              () => this.toast('ルームコード　' + code),
            );
          else this.toast('ルームコード　' + code);
        }
        break;
      }
      case 'roomHero':
        this.link.send({ type: 'hero', hero: n });
        break;
      case 'readyRoom':
        this.link.send({ type: 'ready' });
        break;
      case 'beginRoom':
        this.link.send({ type: 'start' });
        break;
    }
  }
  private endWatch() {
    if (!this.results) return;
    this.session = this.results;
    this.results = undefined;
    this.changed();
  }
  launch(s: Match, save?: Save, debug = false, connected = false) {
    this.results = undefined;
    this.close();
    this.clearStage();
    this.config = structuredClone(s.config);
    this.stack = [];
    this.app.replaceChildren();
    this.page = 'match';
    this.game.dataset.page = 'match';
    this.devMode = debug;
    this.board.cut();
    const session = (this.session = new Session(s, connected));
    if (connected) {
      session.playback = true;
      session.auto = (i) => !this.link.lobby?.members.some((m) => m.seat === i && m.live);
    }
    session.poll = () => this.hub.poll();
    session.changed = (action) => {
      this.changed(action);
    };
    if (!save) this.track('start');
    this.changed(undefined, save);
  }
  changed(action?: Action, save?: Save) {
    const session = this.session!;
    const { s } = session;
    const st = s.stage;
    const version = ++this.epoch;
    this.close();
    this.clearStage();
    this.mixer.stopFX();
    this.game.dataset.stage = st.type;
    this.loading = false;
    const challenge = st.type === 'brief' || st.type === 'play';
    const seats = st.type === 'trial' ? st.trial.targets : challenge ? s.challenge.players : [s.active];
    this.locals = seats
      .filter((id) => (this.online ? id === this.link.seat : s.players[id].human))
      .sort((a, b) => a - b);
    this.focus = this.locals[0] ?? seats[0] ?? s.active;
    if (st.type === 'podium' && action?.kind === 'played' && !this.devMode) {
      const first = s.players.find((p) => p.human && s.challenge.players.includes(p.id))?.id;
      if (first !== undefined) st.newRecord = keepScore(s, first);
    }
    if (st.type === 'finish') {
      if (!this.online && !this.devMode) set('resume', null);
      this.track('clear');
    }
    this.cues(s);
    const finish = () => {
      if (version !== this.epoch) return;
      if (save) {
        try {
          restore(session, save);
        } catch {
          this.toast('この場面の最初から再開します。');
          session.init();
        }
      }
      this.drawGame();
      if (this.online) this.link.flush();
      this.loading = false;
      this.boot.hidden = true;
      this.roomActions();
      this.resetTime();
      this.saving = 0;
      if (!save) this.save();
      if (save && (session.playing || session.inTrial)) this.pause();
    };
    if (!challenge) {
      finish();
      return;
    }
    const id = s.challenge.id;
    this.loading = true;
    this.roomActions();
    this.boot.className = 'inTransit';
    el('phase').textContent = gameInfo(id).title;
    const delay = window.setTimeout(() => {
      if (this.epoch === version && this.loading) this.boot.hidden = false;
    }, 250);
    void Promise.all([loadSim(id), loadView(id)])
      .then(([sim, view]) => {
        if (this.epoch !== version) return;
        if (!session.ready) session.setupSim(sim);
        this.stage = new Stage(this.host, this.overlay, view, s, this.focus, this.mixer.sound, this.locals);
        finish();
      })
      .catch((e) => {
        if (this.epoch !== version) return;
        this.stopped = true;
        this.failure(e);
      })
      .finally(() => clearTimeout(delay));
  }
  private drawGame() {
    const session = this.session!,
      { s } = session,
      st = s.stage;
    const mine = this.locals.includes(s.active);
    let html = '';
    if (session.playing) {
      html = miniScreen(s, this.focus, session.practice);
      if (this.results) {
        html +=
          '<div class="watchBar"><b>リプレイ</b><button type="button" class="cap small navy" data-cmd="speed" id="watch-rate" aria-label="再生速度">×1</button>' +
          (this.results.s.stage.type === 'podium' && this.results.s.stage.comeback
            ? uiAction('highlight', '逆転シーン', 'star', 'small')
            : '') +
          uiAction('endWatch', '結果に戻る', 'back', 'small aqua') +
          '</div>';
      } else this.hub.configure(this.locals, controls(gameInfo(s.challenge.id), this.locals));
    } else
      switch (st.type) {
        case 'tour':
          html = tourScreen(s);
          break;
        case 'draw':
          html = drawGame(s);
          break;
        case 'brief':
          this.demo = true;
          this.game.dataset.demo = '';
          html = brief(s, this.locals, this.online);
          break;
        case 'podium':
          html = podiumScreen(s, this.online, !!session.replay);
          break;
        case 'finish':
          html = finalScreen(s, this.online, this.link.host, this.area);
          break;
        case 'trial': {
          const { markup, input } = trialUI(session, this.locals);
          html = markup;
          this.hub.configure(this.locals, input);
          break;
        }
        default:
          html = boardLayer(s, mine) + scenePanel(s, mine);
      }
    if (this.online && Number.isFinite(session.limit) && session.limit >= 7)
      html += '<span id="room-wait"></span>';
    this.ui.innerHTML = html;
  }
  private cues(s: Match) {
    const st = s.stage,
      z = zone(current(s).pos),
      m = gameInfo(s.challenge.id).area;
    if (st.type === 'finish' || st.type === 'treasure') {
      this.mixer.play('victory', null);
      this.mixer.sound(st.type === 'treasure' ? 'unlock' : 'win');
    } else if (st.type === 'podium') {
      this.mixer.play('awards', null);
      this.mixer.sound('award');
    } else if (st.type === 'play' || st.type === 'brief' || st.type === 'draw') {
      this.mixer.play(special(s) ? 'bonus' : 'race', ambient[m]);
    } else {
      this.mixer.play(st.type === 'tour' ? 'title' : music[z], ambient[z]);
      if (st.type === 'notice')
        this.mixer.sound(st.tone === 'bad' ? 'hit' : st.item !== undefined ? 'item' : 'coin');
      if (st.type === 'travel' && st.moves[0].via === 'dolphin') this.mixer.sound('splash');
      if (st.type === 'shop') this.mixer.sound('item');
    }
  }
  private tick = (nowMs: number) => {
    if (this.stopped) return;
    if (!this.ready || document.hidden) {
      requestAnimationFrame(this.tick);
      return;
    }
    const now = nowMs / 1000,
      paused = room.clock.paused;
    const step = Math.max(0, now - this.previous);
    this.previous = now;
    if ((!paused || this.repaint) && !this.loading) {
      try {
        const delta = paused ? 0 : Math.min(0.16, step);
        this.repaint = false;
        this.beforeFrame?.();
        if (delta > 0) {
          this.time += delta;
          this.advance(delta);
        }
        if (!this.loading) this.render(delta, step);
        this.afterFrame?.();
      } catch (e) {
        this.stopped = true;
        this.failure(e);
        return;
      }
    }
    requestAnimationFrame(this.tick);
  };
  advance(dt: number) {
    const q = this.session;
    if (q) {
      const speed =
        this.prefs.fastCPU &&
        !q.online &&
        q.auto(q.s.active) &&
        !q.playing &&
        !q.inTrial &&
        isBoardPhase(q.s.stage) &&
        q.s.stage.type !== 'treasure'
          ? 2.1
          : 1;
      if (q.online && (q.playing || q.inTrial)) this.link.input(q, this.hub.poll()[this.link.seat]);
      else q.update(dt * (this.results ? this.rate : speed));
      if (this.results && q.ended && q.ticks - q.endAt > 85) this.endWatch();
      this.saving += dt;
      if (this.saving > 2.4) {
        if (q.inTrial || q.playing || q.s.stage.type === 'travel') this.save();
        this.saving = 0;
      }
    }
  }
  render(dt: number, wall = dt) {
    const { host, board, studio, time, session } = this;
    host.resize();
    host.begin();
    if (session) {
      const { s, elapsed } = session,
        st = s.stage;
      if (this.panel === 'map' || isBoardPhase(st)) {
        const map = this.panel === 'map';
        board.update({
          time,
          dt,
          elapsed,
          board: s,
          map,
          aim: this.aim,
          run: session.trial,
          override: this.animation,
        });
        board.paint();
        if (map) placePins(this.sheets, board.frame.spots);
        else if (session.inTrial) {
          trialLive(this.ui, session, this.focus);
          signal(this.ui, session, this.mixer.sound);
        } else boardLive(this.ui, board, s, elapsed);
      } else if (this.stage && session.sim) {
        this.stage.paint(session.sim, dt);
        if (!this.demo) {
          miniLive(this.ui, this.controls, session.sim, s, this.focus);
          signal(this.ui, session, this.mixer.sound);
        }
      } else {
        board.backdrop('title', time, dt, s.round);
        board.paint();
        if (st.type === 'podium')
          studio.paint(
            'podium',
            time,
            st.order.map((i) => s.players[i].hero),
            -1,
            elapsed,
          );
        if (st.type === 'finish') studio.paint('results', time, [s.players[s.winner].hero], -1, elapsed);
      }
    } else {
      if (this.page === 'choose') studio.sandbar.photo(board, this.prefs.motion ? time : 0, dt);
      else {
        board.backdrop('title', this.prefs.motion ? time : 0, dt);
        board.paint();
      }
      if (pages(this.page)) studio.paint('title', time);
      if (this.page === 'choose') studio.paint('crew', time, seats, this.selected);
    }
    host.end(performance.now() / 1000, wall);
  }
}
