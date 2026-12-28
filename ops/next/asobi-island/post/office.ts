import type { App } from '../app';
import { areas } from '../game/board';
import { defaultConfig } from '../storage';
import { letters, allBooks } from './records';
import { rememberStation } from './bridge';
import { pouch } from './pouch';
import { spots } from './walk.mjs';
import { ceremony, counters, grades, ranks, canVisit } from './colours';
import {
  chart,
  flight,
  clamp,
  grade,
  hz,
  tick,
  modes,
  jst,
  type District,
  type Flight,
  type Service,
} from './flight.mjs';
import type { Best } from './postbook.mjs';
import type { Camps } from './camps';
import { Counter } from './counter';
import { Sky } from './sky';
import { Visit } from './visit';
import { Vista, hours } from './vista';
import { controls, instruments, HUD } from './hud';
import { compose, save, print, pictures } from './paper';
import * as view from './station';
import './office.css';
import './controls.css';

type Page =
  | 'desk'
  | 'letter'
  | 'route'
  | 'flight'
  | 'pause'
  | 'result'
  | 'album'
  | 'detail'
  | 'friends'
  | 'walk'
  | 'photo'
  | 'vista';
const tracks = ['beach', 'jungle', 'volcano'] as const;
const sea = ['shore', 'rainforest', 'caldera'] as const;

export class Office {
  private page: Page = 'desk';
  private area: District = 0;
  private day = jst();
  private books = allBooks(this.day);
  private stroll = pouch.list(this.area);
  private counter: Counter;
  private visit?: Visit;
  private vista?: Vista;
  private task = 0;
  private tile = 0;
  private misses = 0;
  private received = false;
  private sky?: Sky;
  private run?: Flight;
  private best?: Best | null;
  private fresh = false;
  private advanced = false;
  private left = 0;
  private hud?: HUD;
  private service: Service = 'shore';
  private ghost = true;
  private filter = 0;
  private contest = 1;
  private note = 0;
  private panel?: HTMLElement;
  private collectionTop = 0;
  private from: Page = 'desk';
  private file?: File;
  private format = 0;
  private draft = false;
  private preview?: HTMLCanvasElement;
  private abort = new AbortController();

  constructor(
    private app: App,
    private camps: Camps,
  ) {
    this.camps.hide();
    this.counter = new Counter(app.board, this.area);
    const { signal } = this.abort;
    document.addEventListener(
      'visibilitychange',
      () => {
        if (document.hidden && this.flying) this.move('pause');
        else if (!document.hidden) this.checkDate();
      },
      { signal },
    );
    let midnight = 0;
    const schedule = () => {
      // Recalculate the delay after a suspended tab wakes up. The game
      // remains playable offline without polling the network or storage.
      const delay = (jst() + 1) * 86400_000 - 9 * 3600_000 - Date.now();
      midnight = window.setTimeout(
        () => {
          if (signal.aborted) return;
          this.checkDate();
          schedule();
        },
        Math.max(100, delay + 40),
      );
    };
    schedule();
    signal.addEventListener('abort', () => clearTimeout(midnight), { once: true });
    // Changes in another tab or after a day boundary should be reflected
    // on the next visit. Do not recreate an active flight at midnight.
    addEventListener(
      'pageshow',
      () => {
        if (this.page === 'desk') this.move('desk');
      },
      { signal },
    );
  }
  get flying() {
    return this.page === 'flight';
  }
  private checkDate() {
    if (this.day === jst() || !['desk', 'route', 'album'].includes(this.page)) return;
    const sheet = this.app.app.querySelector<HTMLElement>('.post-page');
    const top = sheet?.scrollTop ?? 0;
    this.refresh();
    this.display();
    const page = this.app.app.querySelector<HTMLElement>('.post-page');
    if (page) page.scrollTop = top;
  }
  get p() {
    return this.books[this.area];
  }
  private get completed() {
    return this.stroll.filter(Boolean).length;
  }
  private refresh() {
    this.day = jst();
    this.books = allBooks(this.day);
    this.stroll = pouch.list(this.area);
    this.camps.refresh(this.books);
  }
  private stopSky() {
    this.sky?.dispose();
    this.sky = undefined;
    this.hud = undefined;
  }
  private move(page: Page) {
    if (this.page === 'flight') this.app.hub.configure([], '');
    if (page !== 'flight' && page !== 'pause') this.stopSky();
    if (page !== 'walk') {
      this.visit?.dispose();
      this.visit = undefined;
    }
    if (page !== 'vista' && page !== 'photo') {
      this.vista?.dispose();
      this.vista = undefined;
    }
    if (page !== 'photo') {
      this.file = undefined;
      this.preview = undefined;
      this.draft = false;
    }
    if (page === 'desk' || page === 'route' || page === 'album') this.refresh();
    if (page === 'letter') this.note = this.p.level;
    if (page === 'photo' || page === 'friends') this.from = this.page;
    this.page = page;
    this.display();
    this.app.resetTime();
  }
  private station(body: string, title: string, choose = false) {
    const { app, area, page, p } = this;
    const previous = document.activeElement;
    const restore =
      previous instanceof HTMLButtonElement && app.app.contains(previous) && previous.matches(':focus-visible')
        ? previous.dataset.cmd
        : null;
    const stage = page === 'walk' || this.vista ? '' : view.counter(p, ceremony(this.books));
    app.app.innerHTML = view.screen(
      area,
      page,
      title,
      body,
      stage,
      choose,
      letters.temporary || pouch.temporary,
    );
    this.panel = app.app.querySelector<HTMLElement>('.post-stage')!;
    // Give the most frequent action its own row. A sticky button above the
    // scroll surface can cover a destination on short landscape displays.
    const action = app.app.querySelector<HTMLButtonElement>(
      '[data-cmd="delivery:start"], [data-cmd="delivery:give"]',
    );
    if (action) {
      const frame = app.app.querySelector<HTMLElement>('.post-paper')!;
      const footer = document.createElement('footer');
      frame.classList.add('fixed-post');
      footer.appendChild(action);
      frame.appendChild(footer);
    }
    if (page === 'album') app.app.querySelector<HTMLElement>('.post-page')!.scrollTop = this.collectionTop;
    if (page === 'walk') {
      app.app.querySelector<HTMLElement>('.post-scroll')!.scrollLeft = this.task > 5 ? 512 : 0;
    }
    if (page === 'photo') {
      this.file = undefined;
      this.preview = app.app.querySelector<HTMLCanvasElement>('.post-picture')!;
      this.draft = true;
    }
    if (restore) {
      // Keep keyboard users on the selected route, view, letter, etc.
      // Only restore an existing on-screen key. Touch gestures should never
      // scroll the album back to its first button.
      const keys = Array.from(app.app.querySelectorAll<HTMLButtonElement>('button[data-cmd]:not(:disabled)'));
      const key =
        keys.find((node) => node.dataset.cmd === restore) ||
        keys.find((node) => node.classList.contains('bright')) ||
        keys.find((node) => node.classList.contains('post-key'));
      key?.focus({ preventScroll: true });
      if (key?.closest('.post-page')) key.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
  }
  display() {
    const { app, p, page, area, books } = this;
    if (page !== 'flight' && page !== 'pause') {
      app.mixer.play(tracks[area], sea[area]);
      app.hub.configure([], '');
      if (this.completed >= 3 || this.books.some((book) => book.level > 0)) rememberStation();
    }
    const selected = books.reduce((a, b) => a + b.stamps, 0);
    switch (page) {
      case 'desk':
        return this.station(view.desk(p, this.completed, ceremony(books)), '島の郵便局', true);
      case 'letter':
        return this.station(view.letterPage(p, this.note, books), areas[area] + '郵便局');
      case 'route':
        return this.station(view.routePage(p, this.service, this.ghost, this.day), '航路を選ぼう', true);
      case 'walk':
        return this.station(
          view.walk(this.task, area, this.tile, this.stroll, this.misses, this.received),
          'なぞ解き便',
        );
      case 'vista':
        return this.station(
          view.vista(p, this.completed, ceremony(books), this.vista!.angle, this.vista!.hour),
          '島の眺め',
        );
      case 'album':
        return this.station(view.album(p, this.filter, selected), '消印帳', true);
      case 'detail':
        return this.station(view.detail(this.contest, p), '競技の詳細');
      case 'friends':
        return this.station(view.friends(p), 'みんなで遊ぶ');
      case 'photo':
        return this.station(view.photo(this.format), '記念撮影');
      case 'result':
        return this.station(
          view.result(this.run!, p, this.best ?? null, this.fresh, this.advanced),
          '配達の記録',
        );
      case 'flight': {
        const run = this.run!;
        app.app.innerHTML = instruments(run);
        app.hub.configure(this.service === 'pair' ? [0, 1] : [0], controls(run));
        this.hud = new HUD(app.app);
        this.hud.update(run);
        return;
      }
      case 'pause':
        app.app.innerHTML = view.paused(this.run!);
        return;
    }
  }

  back() {
    switch (this.page) {
      case 'desk':
        return false;
      case 'flight':
        this.move('pause');
        break;
      case 'pause':
        this.move('flight');
        break;
      case 'detail':
        this.move('album');
        break;
      case 'result':
        this.move('route');
        break;
      case 'photo':
      case 'friends':
        this.move(this.from);
        break;
      default:
        this.move('desk');
    }
    return true;
  }

  private start() {
    this.stopSky();
    const route = chart(this.area, this.service);
    this.best = letters.best(route);
    this.run = flight(route);
    this.fresh = this.advanced = false;
    this.left = 0;
    this.counter.hide();
    this.sky = new Sky(
      this.app.board,
      route,
      this.ghost && this.best ? this.best.trace : null,
      this.best?.tick,
    );
    this.app.mixer.play('race', sea[this.area]);
    this.app.mixer.sound('start');
    this.move('flight');
  }

  private beginTask(index: number) {
    this.task = index;
    const choices = spots(this.area, this.task).choices;
    this.tile = choices[0];
    this.received = this.stroll[this.task];
    this.misses = 0;
    if (this.received) this.tile = spots(this.area, index).tile;
    this.visit ??= new Visit(this.app.board, this.area);
    this.counter.hide();
    this.move('walk');
  }
  private onWalk(action: string, n: number) {
    const area = this.area;
    const parcel = spots(area, this.task);
    const top = this.app.app.querySelector<HTMLElement>('.post-page')!.scrollTop;
    if (action === 'slip' && Number.isInteger(n) && n >= 0 && n < 9) return this.beginTask(n);
    if (action === 'prev' || action === 'next' || action === 'place') {
      const tile = action === 'place' ? n : this.tile + (action === 'prev' ? -1 : 1);
      if (!Number.isInteger(tile) || tile < parcel.lower || tile > parcel.upper || this.received) return;
      this.tile = tile;
      this.app.mixer.sound('step');
    }
    if (action === 'give' && !this.received) {
      if (this.tile === parcel.tile) {
        const completed = pouch.give(area, this.task, this.tile);
        this.received = true;
        this.refresh();
        this.app.mixer.sound(completed && this.completed === 9 ? 'unlock' : 'award');
      } else {
        this.misses++;
        this.app.mixer.sound('brake');
      }
    }
    if (action === 'more') {
      const next = this.stroll.indexOf(false);
      return next < 0 ? this.move('desk') : this.beginTask(next);
    }
    if (action === 'again') this.received = false;
    if (action === 'reply' && this.stroll[this.task]) {
      this.tile = parcel.tile;
      this.received = true;
    }
    this.display();
    if (!this.received && action !== 'again') {
      this.app.app.querySelector<HTMLElement>('.post-page')!.scrollTop = top;
    }
  }

  act(arg: string) {
    const [action, value] = arg.split('.');
    const n = Number(value);
    const index = Number.isInteger(n);
    const { page, app } = this;
    if (action === 'greet') {
      this.counter.greet();
      app.mixer.sound('coin', 0.42);
      return;
    }
    if (page === 'flight') {
      if (action === 'hold') this.move('pause');
      return;
    }
    if (page === 'walk') return this.onWalk(action, n);
    if (action === 'resume' && page === 'pause') return this.move('flight');
    if (action === 'retry' && (page === 'pause' || page === 'result')) return this.start();
    if (action === 'start' && page === 'route') return this.start();
    if (action === 'vista' && page === 'desk' && canVisit(this.p, this.completed)) {
      this.counter.hide();
      this.camps.refresh(this.books);
      this.vista = new Vista(app.board, this.camps, this.area, ceremony(this.books));
      return this.move('vista');
    }
    if (
      page === 'vista' &&
      this.vista &&
      index &&
      n >= 0 &&
      n <= 2 &&
      (action === 'angle' || action === 'hour')
    ) {
      this.vista[action] = n;
      app.mixer.sound('slide');
      return this.display();
    }
    if (action === 'district' && index && n >= 0 && n <= 2 && ['desk', 'route', 'album'].includes(page)) {
      if (n === this.area) return;
      this.area = n as District;
      this.collectionTop = 0;
      this.counter.dispose();
      this.counter = new Counter(app.board, this.area);
      this.move(page);
      return;
    }
    if (action === 'mode' && page === 'route' && modes.includes(value as Service)) {
      this.service = value as Service;
      this.display();
      return;
    }
    if (action === 'ghost' && page === 'route') {
      this.ghost = !this.ghost;
      this.display();
      return;
    }
    if (action === 'read' && page === 'letter' && index && n >= 0 && n <= this.p.level) {
      this.note = n;
      app.mixer.sound('slide');
      this.display();
      return;
    }
    if (action === 'pair' && page === 'friends') {
      this.service = 'pair';
      this.move('route');
      return;
    }
    if (action === 'online' && page === 'friends') {
      app.command('online');
      return;
    }
    if (action === 'show' && page === 'album' && this.p.marks.some((mark) => mark.id === n)) {
      this.collectionTop = app.app.querySelector<HTMLElement>('.post-page')!.scrollTop;
      this.contest = n;
      this.move('detail');
      return;
    }
    if (action === 'filter' && page === 'album' && index && n >= 0 && n < 4) {
      this.filter = n;
      this.collectionTop = 0;
      this.display();
      return;
    }
    if (action === 'host' && page === 'detail' && n === this.contest) {
      app.createPostRoom(n);
      return;
    }
    if (action === 'game' && page === 'detail' && n === this.contest) {
      // The regular count/choose/difficulty flow owns any existing suspended
      // campaign and asks before replacing that save on a new game.
      app.config = { ...defaultConfig(), mode: 'free', game: n };
      app.menu('count');
      return;
    }
    if (page === 'photo') {
      if (action === 'format' && index && n >= 0 && n <= 2) {
        this.format = n;
        this.display();
      }
      if (action === 'print' && this.file) save(this.file);
      if (action === 'share' && this.file) this.share(this.file);
      return;
    }
    if (action === 'walk') return this.beginTask(Math.max(0, this.stroll.indexOf(false)));
    if (action === 'album' && page !== 'detail') {
      this.collectionTop = 0;
      this.filter = 0;
    }
    if (['album', 'friends', 'desk', 'photo', 'route', 'letter'].includes(action)) this.move(action as Page);
  }

  advance(dt: number) {
    if (!this.flying || !this.run || this.app.modal || document.hidden) return;
    const run = this.run;
    this.left += clamp(dt, 0, 0.16) * hz;
    while (this.left >= 1 && !run.done) {
      this.left -= 1;
      const [a, b] = this.app.hub.poll();
      const boost = run.boost,
        brake = run.brake,
        gate = run.gate;
      tick(run, a ?? {}, b ?? {});
      if (run.gate !== gate)
        this.app.mixer.sound(
          run.last?.value === 'seal' ? 'item' : run.last?.value === 'ring' ? 'coin' : 'slide',
        );
      else if (!boost && run.boost) this.app.mixer.sound('boost', 0.613);
      else if (!brake && run.brake) this.app.mixer.sound('brake', 0.612);
    }
    if (run.done) {
      const old = this.p.level;
      this.fresh = letters.deliver(run);
      if (typeof globalThis.crypto?.randomUUID === 'function') {
        document.dispatchEvent(
          new CustomEvent('asobi:airmail', { detail: { id: crypto.randomUUID(), stars: grade(run).stars } }),
        );
      }
      this.refresh();
      this.advanced = this.p.level > old;
      this.app.mixer.sound(this.advanced ? 'unlock' : grade(run).clear ? 'award' : 'finish');
      this.counter.greet();
      this.move('result');
    } else this.hud?.update(run);
  }

  paint(dt: number) {
    const { app, page, counter, panel } = this;
    if (this.sky && this.run) return this.sky.paint(dt, this.run, app.prefs.motion);
    if (!panel) return;
    if (page === 'walk' && this.visit)
      return this.visit.paint(dt, app.time, panel, app.prefs.motion, this.tile, this.received);
    if (this.draft && page === 'photo' && this.preview) {
      this.draft = false;
      void this.makePhoto(this.preview, panel);
    }
    if (this.vista) this.vista.paint(dt, app.time, panel, app.prefs.motion);
    else counter.paint(dt, app.time, this.p, panel, app.prefs.motion, ceremony(this.books), this.completed);
  }
  private async makePhoto(canvas: HTMLCanvasElement, panel: HTMLElement) {
    const output = this.app.app.querySelector<HTMLElement>('[data-output]')!;
    const button = (key: string) =>
      this.app.app.querySelector<HTMLButtonElement>('[data-cmd="delivery:' + key + '"]')!;
    const { p, area, run, from } = this;
    const posted = from === 'result' && run && run.route.area === area;
    try {
      // Rasterise the actual 3D scene at the image's exact print resolution.
      // Use the same sRGB tone-mapped drawing buffer, then restore it before
      // leaving this render pass. No second context or retained render target.
      const { canvas: source, host, time, prefs } = this.app;
      const { width, height } = source;
      const [, , w, h] = pictures[this.format];
      try {
        host.renderer.setSize(w, h, false);
        host.begin();
        if (this.vista) this.vista.paint(0, time, panel, prefs.motion, true);
        else this.counter.paint(0, time, p, panel, prefs.motion, ceremony(this.books), this.completed, true);
        compose(canvas, source, this.format, {
          place: areas[area],
          resident: counters[area].name,
          status: posted
            ? grades[grade(run).stars]
            : this.vista
              ? hours[this.vista.hour] + 'の' + counters[area].device
              : ranks[p.level],
          message: (this.vista ? counters[area].device : counters[area].site) + ' から 空の便り',
          quantity: posted
            ? '空の配達便　' + grade(run).score + ' pt'
            : '消印 ' + p.stamps + ' 枚　なぞ解き便 ' + this.completed + ' 通',
          date: new Date(((posted && run.route.day) || jst()) * 86400_000)
            .toISOString()
            .slice(0, 10)
            .replaceAll('-', '.'),
        });
      } finally {
        host.renderer.setSize(width, height, false);
        host.begin();
      }
      const file = await print(canvas);
      if (this.preview !== canvas) return;
      this.file = file;
      output.textContent = canvas.width + ' × ' + canvas.height + '　PNG';
      button('print').disabled = false;
      if (navigator.canShare?.({ files: [file] })) button('share').disabled = false;
      else button('share').hidden = true;
    } catch {
      if (this.preview === canvas)
        output.textContent = '画像を作れませんでした。サイズを変えてお試しください。';
    }
  }
  private share(file: File) {
    void navigator.share({ files: [file] }).catch((error) => {
      if (error?.name !== 'AbortError' && !this.abort.signal.aborted)
        this.app.toast('画像を保存してから共有できます。');
    });
  }
  dispose() {
    this.abort.abort();
    this.app.hub.configure([], '');
    this.stopSky();
    this.visit?.dispose();
    this.vista?.dispose();
    this.counter.dispose();
    this.camps.refresh();
    this.preview = undefined;
    this.file = undefined;
    this.run = undefined;
  }
}
