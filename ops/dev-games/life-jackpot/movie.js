import { shortFilm, shot, FRAMES, FPS, WIDTH, HEIGHT, SECONDS } from './short.js';
import { compose } from './overture.js';
import { encode, support } from './encode.js';
import { iconElement } from './paint.js';

const $ = (id) => document.getElementById(id);
const stamp = (seconds) => '0:' + String(Math.floor(seconds)).padStart(2, '0');
const describe = (format) => (format.extension === 'mp4' ? 'MP4' : 'WebM');
export function studio({ steps, log, clock, audio, reduced, exit }) {
  const art = shortFilm(steps, reduced);
  const cancel = new AbortController();
  const ui = $('short'),
    film = ui.parentElement.querySelector('.film');
  const canvas = $('clipArt'),
    play = $('previewFilm'),
    track = $('track'),
    range = $('filmTime');
  const make = $('createFilm'),
    save = $('downloadFilm'),
    share = $('shareFilm');
  const listen = (el, type, fn) => el.addEventListener(type, fn, { signal: cancel.signal });
  const say = (text) => {
    $('movieInfo').textContent = text;
  };
  const levels = globalThis.AsobiRoom?.levels;
  let include = !!(
    !levels?.muted &&
    levels?.master !== 0 &&
    levels?.music !== 0 &&
    $('sound').getAttribute('aria-pressed') !== 'false'
  );
  let buffer = null,
    file = null,
    render = null,
    stopped = false,
    version = 0,
    format = null,
    busy = true;
  let playing = false,
    job = 0,
    start = 0,
    position = 0,
    heard = null,
    lastFrame = -1;
  const audioOn = () => include && buffer;
  function button() {
    play.replaceChildren(iconElement(playing ? 'hold' : position >= SECONDS ? 'replay' : 'watch'));
    const key = playing ? '一時停止' : position >= SECONDS ? '最初から再生' : '再生';
    play.setAttribute('aria-label', key);
    play.title = key;
  }
  function seek(t, draw = true) {
    position = Math.max(0, Math.min(SECONDS, t));
    const n = Math.min(FRAMES, Math.floor(position * FPS + 1e-7));
    if (lastFrame === n) return;
    lastFrame = n;
    range.value = String(n);
    range.style.setProperty('--cut', (100 * n) / FRAMES + '%');
    const s = shot(position);
    const part = s.i < 0 ? 'タイトル' : steps[s.i].stamp + ' ' + steps[s.i].title;
    const time = stamp(position);
    if ($('filmStamp').textContent !== time) $('filmStamp').textContent = time;
    range.setAttribute('aria-valuetext', time + '　' + part);
    if (draw) art.draw(canvas, n / FPS);
  }
  function halt() {
    playing = false;
    clock.cancelAnimationFrame(job);
    job = 0;
    audio.stopSample();
    heard = null;
    button();
  }
  function tick(now) {
    job = 0;
    if (stopped || !playing) return;
    const elapsed = Math.max(0, (now - start) / 1000);
    const audible = heard?.();
    const t = audible != null && Math.abs(audible - elapsed) < 0.17 ? audible : elapsed;
    seek(Math.max(t, position));
    if (elapsed >= SECONDS || t >= SECONDS) {
      seek(SECONDS);
      halt();
    } else job = clock.requestAnimationFrame(tick);
  }
  function toggle() {
    if (render || busy || clock.paused || stopped) return;
    if (playing) {
      halt();
      return;
    }
    if (position >= SECONDS) seek(0);
    audio.unlock();
    heard = audio.audition(audioOn(), position);
    start = clock.performance.now() - position * 1000;
    playing = true;
    button();
    job = clock.requestAnimationFrame(tick);
  }
  function setUI() {
    const working = !!render;
    track.setAttribute('aria-pressed', String(!!audioOn()));
    track.disabled = working || busy || !buffer;
    play.disabled = range.disabled = working || busy;
    make.hidden = working || !!file || (!busy && !format);
    make.disabled = busy || !format;
    $('making').hidden = !working;
    $('outbox').hidden = !file;
    const detail = busy ? '' : format ? describe(format) + '　' + WIDTH + '×' + HEIGHT : 'プレビュー専用';
    $('format').textContent = detail;
  }
  function explain() {
    if (!format) {
      say('このブラウザでは動画を保存できません。再生と絵日記の保存はできます。');
    } else if (!buffer) {
      say('この環境では音楽を作成できないため、音なしで保存できます。');
    } else {
      say(include ? 'この人生で伸びた能力から作った曲です。' : '音なしの動画を作ります。');
    }
  }
  async function prepare(first) {
    busy = true;
    setUI();
    const key = ++version;
    if (first) {
      say('この人生の曲を作っています…');
      try {
        buffer = await compose(log, cancel.signal);
      } catch {
        buffer = null;
        include = false;
      }
    }
    if (stopped || key !== version) return;
    let type = await support(!!audioOn()).catch(() => null);
    let soundMissing = false;
    if (!type && include) {
      type = await support(false).catch(() => null);
      soundMissing = !!type;
    }
    if (stopped || key !== version) return;
    if (soundMissing) include = false;
    format = type;
    busy = false;
    setUI();
    if (soundMissing) say('このブラウザでは音なしの動画を保存できます。');
    else explain();
    if (first && !reduced && !clock.paused && !document.hidden) toggle();
  }
  function changeTrack() {
    if (render || busy || !buffer || clock.paused) return;
    halt();
    file = null;
    include = !include;
    prepare(false);
  }
  function progress(r, sheet) {
    if (!render || stopped) return;
    const pct = Math.min(99, Math.floor(r * 100));
    if ($('filmProgress').value !== pct) {
      $('filmProgress').value = pct;
      $('percent').textContent = pct + '%';
    }
    if (sheet && !reduced) {
      canvas.getContext('2d').drawImage(sheet, 0, 0, canvas.width, canvas.height);
      seek(r * SECONDS, false);
    }
  }
  async function create() {
    if (render || busy || !format || file || clock.paused) return;
    halt();
    const run = (render = new AbortController());
    setUI();
    $('percent').textContent = '0%';
    $('filmProgress').value = 0;
    say(format.codec ? 'この端末で動画を作っています。' : 'この画面のまま約24秒お待ちください。');
    $('cancelFilm').focus({ preventScroll: true });
    const before = position;
    try {
      const data = await encode({
        film: art,
        format,
        signal: run.signal,
        clock,
        progress,
        buffer: audioOn() || null,
      });
      if (stopped || run.signal.aborted) return;
      const name = 'life-jackpot-' + String(steps[12].job.id).padStart(3, '0') + '.' + format.extension;
      file = new File([data], name, { type: data.type });
      share.hidden = true;
      try {
        share.hidden = !navigator.canShare?.({ files: [file] });
      } catch {}
      say((file.size / 1e6).toFixed(1) + ' MB　' + (include ? '曲付き' : '音なし') + 'の動画ができました。');
    } catch {
      if (stopped) return;
      say(run.signal.aborted ? '作成を中止しました。' : '動画を作れませんでした。絵日記は戻って保存できます。');
    } finally {
      render = null;
      if (!stopped) {
        setUI();
        lastFrame = -1;
        seek(file ? SECONDS : before);
        button();
        (file ? save : make).focus({ preventScroll: true });
      }
    }
  }
  function download() {
    if (!file || clock.paused) return;
    const link = document.createElement('a');
    const url = URL.createObjectURL(file);
    link.download = file.name;
    link.href = url;
    document.body.append(link);
    link.click();
    link.remove();
    setTimeout(() => URL.revokeObjectURL(url), 30000);
    say('ダウンロードを開始しました。保存先はブラウザで確認できます。');
  }
  async function shareFile() {
    if (!file || clock.paused || !navigator.share) return;
    try {
      await navigator.share({ files: [file] });
    } catch (e) {
      if (e.name !== 'AbortError' && !stopped) say('共有できませんでした。「動画を保存」をお試しください。');
    }
  }
  function leave() {
    if (stopped) return;
    stopped = true;
    halt();
    cancel.abort();
    render?.abort();
    art.dispose();
    file = buffer = null;
    canvas.width = canvas.height = 1;
    ui.hidden = true;
    film.hidden = false;
    exit();
  }
  listen(play, 'click', toggle);
  listen(canvas, 'click', toggle);
  listen(range, 'input', () => {
    if (render || busy || clock.paused) return;
    halt();
    seek(range.valueAsNumber / FPS);
    button();
  });
  listen(track, 'click', changeTrack);
  listen(make, 'click', create);
  listen(save, 'click', download);
  listen(share, 'click', shareFile);
  listen($('cancelFilm'), 'click', () => render?.abort());
  listen($('clipBack'), 'click', leave);
  listen(window, 'pagehide', (e) => {
    if (!e.persisted) leave();
  });
  film.hidden = true;
  ui.hidden = false;
  canvas.width = 540;
  canvas.height = 960;
  seek(0);
  button();
  $('clipBack').focus({ preventScroll: true });
  prepare(true);
  return {
    leave,
    key(e) {
      if (e.code === 'Escape') {
        e.preventDefault();
        if (render) render.abort();
        else leave();
      } else if (e.code === 'Space' && !e.target.closest('button,input')) {
        e.preventDefault();
        if (!e.repeat) toggle();
      }
    },
  };
}
