import { address, neighborhood, places } from './districts.js';
import { picture } from './seaside.js';
import { panorama } from './waterfront.js';
import { postcard } from './postcard.js';
import { profession, workMark } from './stars.js';
import { iconElement } from './paint.js';
import { number } from './story.js';

const $ = (key) => document.getElementById(key);
function part(tag, text = '', className = '') {
  const node = document.createElement(tag);
  node.className = className;
  if (text) node.textContent = text;
  return node;
}
const set = (id, text) => {
  $(id).textContent = text;
};
function souvenir(list, n) {
  return new Promise((resolve, reject) => {
    const a = document.createElement('canvas');
    a.width = 1680;
    a.height = 1770;
    const c = a.getContext('2d');
    c.scale(1.5, 1.5);
    c.translate(0, 80);
    picture(c, list, true);
    a.toBlob((data) => {
      a.width = a.height = 1;
      if (!data) return reject(new Error('PNG'));
      const href = URL.createObjectURL(data);
      const link = part('a');
      link.href = href;
      link.download = 'life-harbor-' + n + '.png';
      link.hidden = true;
      document.body.append(link);
      link.click();
      link.remove();
      setTimeout(() => URL.revokeObjectURL(href), 15000);
      resolve();
    }, 'image/png');
  });
}
function fingers(target, map, choose, toggle, notify, clock) {
  const touches = new Map();
  let from, view, tap;
  function focus() {
    const [p, q] = Array.from(touches.values());
    if (!q) return { ...p, r: 0 };
    return { x: (p.x + q.x) / 2, y: (p.y + q.y) / 2, r: Math.max(5, Math.hypot(p.x - q.x, p.y - q.y)) };
  }
  function point(e) {
    const b = target.getBoundingClientRect();
    return { x: e.clientX - b.left, y: e.clientY - b.top };
  }
  function reset() {
    from = touches.size ? focus() : null;
    view = map.camera();
  }
  target.addEventListener('pointerdown', (e) => {
    if (clock.paused || e.button !== 0 || touches.size >= 2) return;
    e.preventDefault();
    touches.set(e.pointerId, point(e));
    target.setPointerCapture(e.pointerId);
    reset();
    tap = touches.size === 1;
  });
  target.addEventListener('pointermove', (e) => {
    if (!from || !touches.has(e.pointerId) || clock.paused) return;
    touches.set(e.pointerId, point(e));
    const pos = focus(),
      dx = pos.x - from.x,
      dy = pos.y - from.y;
    if (tap && Math.hypot(dx, dy) <= 7) return;
    tap = false;
    map.motion(from.x, from.y, view, dx, dy, from.r ? pos.r / from.r : 1);
    notify();
  });
  function end(e) {
    if (!touches.has(e.pointerId)) return;
    const p = point(e);
    if (e.type === 'pointerup' && tap && from && Math.hypot(p.x - from.x, p.y - from.y) <= 8 && !clock.paused) {
      const i = map.hit(p.x, p.y);
      if (i >= 0) choose(i, true);
      else if (map.close) toggle();
    }
    touches.delete(e.pointerId);
    tap = false;
    reset();
  }
  for (const event of ['pointerup', 'pointercancel', 'lostpointercapture']) target.addEventListener(event, end);
  target.addEventListener(
    'wheel',
    (e) => {
      if (clock.paused || e.ctrlKey || e.metaKey) return;
      e.preventDefault();
      const { x, y } = point(e);
      map.motion(x, y, map.camera(), 0, 0, Math.exp(-Math.sign(e.deltaY) * 0.16));
      notify();
    },
    { passive: false },
  );
  function release() {
    for (const id of touches.keys()) if (target.hasPointerCapture(id)) target.releasePointerCapture(id);
    touches.clear();
    tap = false;
    from = null;
  }
  document.addEventListener('asobi:pause', release);
  return release;
}
const melody = [523.25, 587.33, 659.26, 783.99, 880, 987.77, 1046.5];
export function harbor({
  clock,
  journal,
  audio,
  reduced,
  fx,
  marquee,
  phase,
  closeDialog,
  restore,
  entry,
  fromBook,
}) {
  const panel = $('harbor'),
    camera = $('mapMove'),
    where = $('portWhere'),
    rows = $('portJobs');
  const postcardOn = matchMedia('(min-aspect-ratio:11/10) and (min-width:532px) and (min-height:679px)');
  postcardOn.addEventListener('change', () => {
    if (!panel.hidden && data) scenery(data[at], id);
  });
  function scenery(p, i) {
    if (!postcardOn.matches) return;
    const paper = $('portScenery');
    if (paper.width !== 836) {
      paper.width = 836;
      paper.height = 536;
    }
    const c = paper.getContext('2d');
    c.clearRect(0, 0, 836, 536);
    const crew = p.jobs.filter((_, k) => p.lit[k]);
    crew.sort((a, b) => Number(i === b.id) - Number(i === a.id));
    postcard(c, crew[0]?.id ?? p.jobs[0].id);
    const offsets = [0, -219, 219];
    for (let j = 2; j >= 0; j--)
      if (crew[j]) profession(c, crew[j], 420 + offsets[j], j ? 279 : 268, j ? 202 : 326, 0.16 * j);
  }
  let data,
    at = 0,
    id = 0,
    reward = false,
    lastSeen = '',
    listBack,
    opener,
    scrollY,
    source,
    locked = false;
  const map = panorama($('portBase'), $('portLight'), clock, reduced, () => {
    const p = data[at];
    if (!p) return;
    audio.chord(p.full ? 'new' : 'gold', 0.079);
    announce();
  });
  function change() {
    const z = map.close;
    camera.setAttribute('aria-pressed', String(z));
    camera.setAttribute('aria-label', z ? '港全体を表示' : '場所を拡大');
    panel.dataset.zoom = String(z);
    if (camera.dataset.zoom === String(z)) return;
    camera.dataset.zoom = String(z);
    camera.replaceChildren(iconElement(z ? 'compass' : 'plus'), z ? '全体' : '拡大');
  }
  function toggle() {
    if (clock.paused) return;
    map.center(at, !map.close);
    change();
    audio.tone(784, 0.16, 0.037, 0, 'sine', map.close ? 1175 : 523);
  }
  function visit(job, el) {
    if (clock.paused) return;
    const back = () => {
      closeDialog();
      journal.sync();
      update(job.id);
      const btn = rows.querySelector('[data-job="' + job.id + '"]');
      (btn || el).focus({ preventScroll: true });
    };
    entry(job, back);
  }
  function announce() {
    const p = data[at];
    const target = p.jobs.find((j) => j.id === id);
    let text;
    if (reward && target) text = target.name + 'の明かりがともった！';
    else if (!p.n) text = '職業を選ぶと、出会うための条件がわかります。';
    else if (p.full) text = 'このエリアの明かりがすべてともりました！';
    else text = 'あと' + (p.jobs.length - p.n) + '職で完成。星を集めてみよう。';
    set('portHint', text);
  }
  function update(selected) {
    const p = data[at];
    set('portTotal', journal.count + ' / 100　・　' + data.filter((p) => p.full).length + 'か所完成');
    panel.style.setProperty('--local', p.tint);
    where.value = String(at);
    set('portName', p.name);
    set('portCount', p.n + ' / ' + p.jobs.length);
    $('portCount').dataset.complete = String(p.full);
    $('portInfo').dataset.unlocked = String(reward);
    $('portLight').setAttribute(
      'aria-label',
      p.name + '、発見済み ' + p.n + ' 件。場所を選択し、もう一度押すと拡大。矢印キーでも場所を移動できます。',
    );
    set('portSignName', p.name);
    set('portIntro', p.story);
    set('portNotes', p.story);
    scenery(p, id);
    announce();
    const first = selected || id || journal.pin?.id;
    rows.classList.toggle('alone', p.jobs.length === 1);
    let goal;
    rows.replaceChildren(
      ...p.jobs.map((j, i) => {
        const ok = p.lit[i],
          pin = journal.pin?.id === j.id;
        const b = part('button');
        b.type = 'button';
        b.className = 'portJob';
        b.dataset.job = j.id;
        b.dataset.lit = String(ok);
        b.dataset.pin = String(pin);
        const badge = part('span', '', 'placeIcon');
        if (ok) {
          const canvas = part('canvas');
          workMark(canvas, j);
          badge.append(canvas);
        } else badge.append(iconElement('lock'));
        const block = part('span', '', 'jobBrief');
        const no = 'No.' + number(j.id);
        block.append(part('small', no + '　' + j.rarity), part('strong', ok ? j.name : '条件を見る'));
        b.append(badge, block);
        if (pin) b.append(part('em', '目標'));
        b.setAttribute(
          'aria-label',
          no + '　' + (ok ? j.name : '未発見の職業') + (pin ? '　目標' : '') + '　条件を見る',
        );
        if (j.id === first) goal = b;
        b.onclick = () => visit(j, b);
        return b;
      }),
    );
    rows.scrollTo(0, 0);
    if (goal) {
      goal.dataset.chosen = 'true';
      // Aim at the centre of the scroll-snap target, otherwise the browser
      // prefers the adjacent (still locked) card in the middle of the rail.
      rows.scrollTop = goal.offsetTop + (goal.offsetHeight - rows.clientHeight) / 2;
      rows.scrollLeft = goal.offsetLeft + (goal.offsetWidth - rows.clientWidth) / 2;
    }
    rows.setAttribute('aria-label', p.name + 'の職業');
    bounds();
  }
  function bounds() {
    const vertical = rows.scrollHeight > rows.clientHeight + 1,
      max = vertical ? rows.scrollHeight - rows.clientHeight : rows.scrollWidth - rows.clientWidth;
    const v = vertical ? rows.scrollTop : rows.scrollLeft;
    const container = $('portList');
    container.classList.toggle('before', v > 3);
    container.classList.toggle('after', v < max - 3);
    container.dataset.direction = vertical ? 'column' : 'row';
  }
  function slide(sign) {
    const vertical = rows.scrollHeight > rows.clientHeight + 1;
    rows.scrollBy({
      top: vertical ? sign * rows.clientHeight * 0.85 : 0,
      left: vertical ? 0 : sign * rows.clientWidth * 0.82,
      behavior: reduced ? 'instant' : 'smooth',
    });
  }
  rows.onscroll = bounds;
  new ResizeObserver(bounds).observe(rows);
  $('portL').onclick = () => slide(-1);
  $('portR').onclick = () => slide(1);
  function choose(i, again = false) {
    if (clock.paused || panel.hidden) return;
    const n = (i + places.length) % places.length;
    if (again && n === at) {
      toggle();
      return;
    }
    if (at === n) return;
    at = n;
    reward = false;
    id = 0;
    map.select(at, id);
    change();
    update();
    const f = melody[n % 7];
    audio.tone(f, 0.23, 0.044);
    if (data[n].n) audio.tone(f * 1.5, 0.31, 0.029, 0.055);
  }
  function totals() {
    where.replaceChildren(
      ...data.map((p) => {
        const opt = part('option', p.name + '　' + p.n + ' / ' + p.jobs.length);
        opt.value = String(p.index);
        return opt;
      }),
    );
  }
  function indicate(row) {
    const e = $('harborEnd'),
      unseen = row.fresh && row.key !== lastSeen;
    e.dataset.reward = String(unseen);
    e.replaceChildren(iconElement(unseen ? 'star' : 'planet'), unseen ? '港に灯す' : '港の灯り');
    e.setAttribute('aria-label', unseen ? '港へ行って新しい明かりを灯す' : '星あかりの港を見る');
  }
  function open(row = null, book = false) {
    if (!panel.hidden) return;
    opener = document.activeElement;
    closeDialog();
    journal.sync();
    fx.stop();
    marquee(false);
    data = neighborhood(journal.book);
    listBack = book;
    const preferred = row?.jobId || journal.pin?.id || journal.album[0]?.jobId;
    id = preferred || data.find((p) => p.n)?.jobs.find((j) => journal.book[j.id])?.id || 0;
    at = address(id);
    if (at < 0) at = 10;
    const fresh = !!row?.fresh && row.key !== lastSeen;
    reward = !!(fresh && journal.book[id]);
    if (row) {
      lastSeen = row.key;
      indicate(row);
    }
    source = $(['intro', 'ending'].includes(phase()) ? phase() : 'game');
    scrollY = window.scrollY;
    source.inert = true;
    document.body.classList.add('visiting');
    panel.hidden = false;
    totals();
    update();
    map.begin(data, at, id, reward);
    change();
    audio.unlock();
    audio.scene('harbor', journal.count);
    if (reward && !reduced) audio.tone(294, 0.73, 0.035, 0, 'triangle', 1047);
    else audio.chord(reward ? 'gold' : 'ready', 0.091);
    $('portLight').focus({ preventScroll: true });
  }
  function close() {
    if (clock.paused || panel.hidden) return;
    release();
    map.end();
    panel.hidden = true;
    source.inert = false;
    document.body.classList.remove('visiting');
    window.scrollTo(0, scrollY);
    data = null;
    rows.replaceChildren();
    $('portScenery').width = $('portScenery').height = 1;
    audio.silence();
    restore();
    if (listBack) fromBook();
    else if (opener?.isConnected) opener.focus({ preventScroll: true });
    opener = source = null;
  }
  function sync() {
    if (panel.hidden) return;
    data = neighborhood(journal.book);
    reward = false;
    totals();
    update();
    map.begin(data, at, id, false);
    change();
  }
  const release = fingers($('portLight'), map, choose, toggle, change, clock);
  $('portBack').onclick = close;
  $('portNext').onclick = () => choose(at + 1);
  $('portPrev').onclick = () => choose(at - 1);
  where.onchange = () => choose(+where.value);
  camera.onclick = toggle;
  $('savePort').onclick = async () => {
    if (locked || clock.paused || panel.hidden) return;
    locked = true;
    try {
      await souvenir(data, journal.count);
      if (!panel.hidden) audio.chord('book');
    } catch {
      if (!panel.hidden) fx.notify('街を保存できません。端末の保存設定をご確認ください。');
    } finally {
      locked = false;
    }
  };
  document.addEventListener('keydown', (e) => {
    if (
      panel.hidden ||
      clock.paused ||
      e.defaultPrevented ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      e.target === where
    )
      return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    const key = e.key;
    if (e.target === $('portLight') && [' ', 'Enter', '+', '-'].includes(key)) {
      e.preventDefault();
      if (!e.repeat) toggle();
      return;
    }
    if (key === 'ArrowRight' || key === 'ArrowLeft') {
      e.preventDefault();
      choose(at + (key === 'ArrowRight' ? 1 : -1));
    } else if (e.target === $('portLight') && (key === 'ArrowDown' || key === 'ArrowUp')) {
      const p = data[at],
        dir = key === 'ArrowUp' ? -1 : 1;
      const choices = data.filter((q) => (q.y - p.y) * dir > 110);
      const d = (q) => Math.hypot(q.x - p.x, q.y - p.y);
      const q = choices.sort((a, b) => d(a) - d(b))[0];
      if (q) {
        e.preventDefault();
        choose(q.index);
      }
    }
  });
  return {
    open,
    sync,
    indicate,
    get active() {
      return !panel.hidden;
    },
  };
}
