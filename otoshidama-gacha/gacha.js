const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
import { ITEMS, RARITIES, TOTAL_WEIGHT, draw } from './items.js?v=20261210-16';
import { denominations } from './money.js?v=20261220';
import { celebration } from './confetti.js?v=20261220room';
import { createFanfare } from './fanfare.js?v=film1';
const $ = (id) => document.getElementById(id);
const stage = $('stage'),
  host = $('scene');
const colors = { N: '#ffebc5', R: '#9ff3aa', SR: '#95d4ff', SSR: '#e4b0ff', UR: '#ffdc7d', SECRET: '#ffadcb' };
const grandPrix = globalThis.AsobiGrandPrix;
const key = 'asobiroom.otoshidama.dev.v1';
const TEN_UNLOCK = 50,
  HUNDRED_UNLOCK = 75;
const motion = matchMedia('(prefers-reduced-motion: reduce)');
const particles = celebration($('particles')),
  music = createFanfare($('sound'));
let state = { pulls: 0, money: 0, found: {} },
  batch = null,
  lastBatchSize = 10;
let phase = 'loading',
  pending = null,
  lastItem = null,
  preview = null,
  display = null,
  moneyArtwork;
let batchTimer = 0,
  watch = 0,
  raf = 0,
  began = 0,
  spin = 0,
  tip = 0,
  drag = null;
let canAnimate = false,
  lastAngles = 0,
  hiddenAt = 0;
try {
  const v = !grandPrix && JSON.parse(localStorage.getItem(key));
  if (
    v &&
    Number.isSafeInteger(v.pulls) &&
    Number.isSafeInteger(v.money) &&
    v.found &&
    typeof v.found === 'object' &&
    !Array.isArray(v.found)
  )
    state = v;
} catch {}
function save() {
  try {
    localStorage.setItem(key, JSON.stringify(state));
  } catch {
    $('notice').textContent = '端末に保存できません。このページを閉じると記録が消えます。';
    $('notice').setAttribute('role', 'alert');
  }
}
function discovered() {
  return ITEMS.filter((i) => state.found[i.id]?.count > 0).length;
}
function yen(n) {
  return (n < 0 ? '−¥' : '¥') + Math.abs(n).toLocaleString('ja-JP');
}
function stats() {
  const n = discovered();
  $('money').textContent = yen(state.money);
  $('count').textContent = state.pulls.toLocaleString('ja-JP');
  $('progress').textContent = n + ' / 100';
  $('fill').style.width = n + '%';
  for (const [id, limit] of [
    ['ten', TEN_UNLOCK],
    ['hundred', HUNDRED_UNLOCK],
  ]) {
    $(id).dataset.locked = String(n < limit);
    $(id + '-hint').textContent = n < limit ? 'あと' + (limit - n) + '種類' : 'まとめて引く';
  }
  $('film-library').hidden = n !== ITEMS.length;
  $('unlock-note').textContent =
    n === 100
      ? '祝！ 全100種類をコンプリート'
      : (n < 50 ? '10連まで ' + n + ' / 50種類' : '10連解放済み') +
        '　｜　' +
        (n < 75 ? '100連まで ' + n + ' / 75種類' : '100連解放済み');
  fitNumbers();
}
function fitNumbers() {
  for (const el of [$('money'), $('count')]) {
    el.style.fontSize = '';
    const inner = el.parentElement.clientWidth - el.previousElementSibling.offsetWidth;
    const row = getComputedStyle(el.parentElement).flexDirection === 'row';
    const space = row ? Math.max(inner - 18, 44) : el.parentElement.clientWidth - 6;
    if (el.scrollWidth > space)
      el.style.fontSize =
        Math.max(9, Math.floor((parseFloat(getComputedStyle(el).fontSize) * space) / el.scrollWidth)) + 'px';
  }
}
new ResizeObserver(fitNumbers).observe(document.querySelector('.stats'));
function updateCount(item) {
  state.pulls++;
  state.money += item.amount;
  state.found[item.id] = {
    count: (state.found[item.id]?.count || 0) + 1,
    first: state.found[item.id]?.first || Date.now(),
  };
}
function commit(entries) {
  const before = discovered();
  for (const { item } of entries) updateCount(item);
  save();
  window.asobiPlayer?.result?.('otoshidama-gacha', { found: discovered() });
  markCollection(before);
  const after = discovered();
  if (before < 100 && after === 100) return '祝！ 全100種類をコンプリート';
  if (before < 75 && after >= 75) return '図鑑75種類達成　100連を解放！';
  if (before < 50 && after >= 50) return '図鑑50種類達成　10連を解放！';
  return '';
}
const specialReward = (item, first) => first || ['UR', 'SECRET'].includes(item.rarity);
const isCurrency = (item) => !!item && ['cash', 'coin', 'coins'].includes(item.model);
function visualFallback(item) {
  const host = $('fallback');
  host.replaceChildren();
  host.classList.remove('money-visual');
  host.hidden = false;
  if (!item) {
    host.textContent = 'お年玉';
    return;
  }
  if (!isCurrency(item)) {
    host.textContent = item.name;
    return;
  }
  host.classList.add('money-visual');
  const all =
    item.model === 'cash'
      ? denominations(item)
      : Array.from({ length: item.model === 'coins' ? 6 : 1 }, () => (item.model === 'coins' ? 1 : item.amount));
  const values = all.length > 9 ? all.slice(0, 5) : all,
    cols = Math.max(1, values.length > 5 ? Math.ceil(values.length / 2) : values.length),
    art = new Map();
  for (let start = 0; start < values.length; start += cols) {
    const row = document.createElement('div');
    row.className = 'money-row' + (item.model === 'cash' ? '' : ' coin');
    const list = values.slice(start, start + cols);
    row.style.setProperty('--note-width', list.length === 1 ? '76%' : list.length <= 3 ? '58%' : '48%');
    row.style.setProperty('--note-overlap', list.length <= 3 ? '-38%' : '-35%');
    for (let i = 0; i < list.length; i++) {
      const d = list[i];
      let c;
      try {
        if (!art.has(d)) art.set(d, moneyArtwork({ ...item, denom: d }));
        const src = art.get(d);
        if (!src || !src.width || !src.height) throw Error('missing artwork');
        c = document.createElement('canvas');
        c.width = src.width;
        c.height = src.height;
        const a = c.getContext('2d');
        if (!a) throw Error('canvas unavailable');
        a.drawImage(src, 0, 0);
      } catch (e) {
        c = document.createElement('div');
        c.className = 'safe-money';
        const num = document.createElement('b'),
          label = document.createElement('small');
        num.textContent = d.toLocaleString('ja-JP');
        label.textContent = '遊戯用・ASOBIROOM';
        c.append(num, label);
      }
      c.style.setProperty('--tilt', (i - (list.length - 1) / 2) * -3 + 'deg');
      row.append(c);
    }
    host.append(row);
  }
}
let sessionStarted = false;
function markStart() {
  if (sessionStarted) return;
  sessionStarted = true;
  try {
    window.asobiActivity?.play('otoshidama-gacha');
  } catch {}
}
function markCollection(before) {
  if (before < 100 && discovered() === 100) {
    try {
      window.asobiPlayer?.record('otoshidama-gacha', 'clear');
    } catch {}
  }
}
function clearFallback() {
  $('fallback').hidden = true;
  $('fallback').replaceChildren();
  $('fallback').classList.remove('money-visual');
}
function fallback() {
  canAnimate = false;
  $('hint').hidden = true;
  visualFallback(phase === 'result' ? lastItem : null);
}
function cancelMotion() {
  playClock.clearTimeout(watch);
  playClock.cancelAnimationFrame(raf);
  raf = 0;
  particles.cancel();
  for (const el of [$('new'), $('copy'), $('progress'), $('money'), $('sun')])
    el.getAnimations().forEach((a) => a.cancel());
  spin = 0;
  tip = 0;
  drag = null;
  lastAngles = 0;
}
function screen(next) {
  stage.dataset.phase = phase = next;
  window.asobiShare?.remove($('award'));
  const opening = phase === 'opening';
  const skip = opening && pending.special;
  const busy = opening || !!batch;
  $('shelf').disabled = $('book').disabled = busy || !!preview;
  $('rules').disabled = busy;
  $('open').disabled = busy;
  $('open').hidden = !!batch || skip || !!preview;
  $('open').textContent = opening ? '開封中…' : phase === 'result' ? 'もう一度引く' : 'ポチ袋を開く';
  $('ten').disabled = busy || $('ten').dataset.locked === 'true';
  $('hundred').disabled = busy || $('hundred').dataset.locked === 'true';
  $('ten').hidden = $('hundred').hidden = !!batch || !!preview;
  $('return').hidden = !preview;
  const tour = preview?.group.length > 1;
  $('previous').hidden = $('next').hidden = !tour;
  $('return').closest('footer').classList.toggle('gallery', tour);
  $('skip').hidden = !skip;
  $('skip-all').hidden = !batch;
  $('batch-progress').hidden = !batch;
  if (batch)
    $('batch-progress').textContent =
      batch.entries.length + '連開封中　' + (batch.index + 1) + ' / ' + batch.entries.length;
  host.setAttribute('aria-disabled', String(busy));
  host.setAttribute(
    'aria-label',
    preview
      ? 'ドラッグか矢印キーで回転'
      : phase === 'result'
        ? 'もう一度引く。ドラッグか矢印キーで回転'
        : 'ポチ袋を開く',
  );
  $('hint').hidden = phase !== 'result' || !!batch || !display || !canAnimate;
  $('hint').textContent = matchMedia('(pointer:coarse)').matches
    ? '↔ スワイプで回転'
    : '↔ ドラッグ・矢印キーで回転';
}
function offerEnding(slot) {
  const play = document.createElement('button');
  play.type = 'button';
  play.className = 'film-pass';
  play.setAttribute('aria-haspopup', 'dialog');
  play.textContent = '全100種類をコンプリート！';
  const detail = document.createElement('span');
  detail.textContent = 'シークレットムービーを見る';
  play.append(detail);
  play.onclick = showEnding;
  slot.replaceChildren(play);
  slot.hidden = false;
}

const film = $('film');
let screening;
$('film-library').onclick = showEnding;
$('film-close').onclick = () => film.close();
film.addEventListener('close', () => {
  if (film.open) return;
  screening?.abort();
  screening = null;
  wake();
});

async function showEnding() {
  if (film.open || preview || pending || batch || phase === 'loading' || discovered() !== ITEMS.length) return;
  screening?.abort();
  const controller = new AbortController();
  screening = controller;
  const loading = $('film-load');
  loading.hidden = false;
  loading.textContent = '上映の準備中…';
  film.querySelector('.film-controls').hidden = true;
  $('film-line').textContent = '';
  film.showModal();
  particles.cancel();
  music.stop();
  music.resume();
  try {
    // No extra download for incomplete collections. The showing owns no saves,
    // draw calls or profile events, even for a collection from an older release.
    const { screenEnding } = await import('./ending.js?v=film1');
    if (controller.signal.aborted || !film.open) return;
    const favorite = ITEMS.reduce((best, item) =>
      state.found[item.id].count > state.found[best.id].count ? item : best);
    screenEnding({
      film, music, motion, clock: playClock, signal: controller.signal,
      keepsake: { name: favorite.name, count: state.found[favorite.id].count },
    });
  } catch {
    if (controller.signal.aborted || !film.open) return;
    controller.abort();
    film.querySelector('.film-controls').hidden = true;
    loading.hidden = false;
    loading.textContent = 'ムービーを読み込めませんでした。図鑑はそのままです。通信を確認して開き直してください。';
  }
}

function ready() {
  cancelMotion();
  display?.clearPrize();
  clearFallback();
  canAnimate = !!display;
  pending = null;
  lastItem = null;
  $('new').hidden = $('breakdown').hidden = $('award').hidden = true;
  const complete = discovered() === ITEMS.length;
  if (complete) offerEnding($('award'));
  $('name').textContent = 'お年玉ガチャ';
  $('rarity').textContent = '謹 賀 新 年';
  $('quote').textContent = complete ? 'ムービーは図鑑から何度でも見られます。' : 'ポチ袋を開いて、全100種類を集めよう。';
  stage.style.setProperty('--tier', '#ffe08d');
  screen('ready');
  began = playClock.performance.now();
  if (!display) fallback();
  wake();
}
function prepare(entry) {
  if (entry.prepared) return;
  entry.prepared = true;
  try {
    display?.prepare(entry.item, isCurrency(entry.item));
  } catch (e) {
    console.warn('3D prize unavailable', entry.item.id, e);
    canAnimate = false;
  }
}
function start() {
  if (batch || preview || phase === 'loading' || phase === 'opening' || document.querySelector('dialog[open]'))
    return;
  music.resume();
  markStart();
  beginPull({ item: draw(grandPrix?.daily ? grandPrix.random : Math.random) });
}
function beginPull(entry) {
  cancelMotion();
  clearFallback();
  const { item } = entry;
  const first = entry.first ?? !(state.found[item.id]?.count > 0);
  const special = specialReward(item, first);
  const rare = item.rarity === 'UR' || item.rarity === 'SECRET';
  const duration = batch ? (special ? 1250 : batch.entries.length === 100 ? 125 : 190) : special ? 1950 : 450;
  pending = { item, first, special, rare, duration };
  canAnimate = !!display;
  stage.style.setProperty('--tier', '#ffe08d');
  $('new').hidden = $('breakdown').hidden = $('award').hidden = true;
  $('name').textContent = special ? '開封中…' : 'お年玉ガチャ';
  $('rarity').textContent = special ? '福 来 た る' : '開 封 中';
  $('quote').textContent = special ? '何が出るかな？' : '';
  screen('opening');
  music.windUp(special, !!batch);
  if (!canAnimate) visualFallback(null);
  began = playClock.performance.now();
  // Give the first frame to the input feedback before generating geometry.
  if (special && !motion.matches) display?.rest(1);
  watch = playClock.setTimeout(() => {
    if (!document.hidden) reveal();
  }, 3000);
  wake();
}
function wake() {
  if (raf || document.hidden || document.querySelector('dialog[open]')) return;
  raf = playClock.requestAnimationFrame(frame);
}
function frame(now) {
  raf = 0;
  if (document.hidden || document.querySelector('dialog[open]')) return;
  const elapsed = Math.max(0, now - began),
    reduced = motion.matches;
  if (phase === 'opening') {
    const entry = pending;
    if (!entry.prepared) {
      prepare(entry);
      began = playClock.performance.now();
      if (reduced) {
        reveal();
        return;
      }
      wake();
      return;
    }
    const progress = reduced
      ? 1
      : Math.min(1, elapsed / (canAnimate ? entry.duration : Math.min(entry.duration, 350)));
    if (progress >= 1) {
      reveal();
      return;
    }
    if (entry.special) {
      if (progress > 0.19 && !entry.untied) {
        entry.untied = true;
        music.untie(entry.rare);
      }
      if (progress > 0.435 && !entry.airborne) {
        entry.airborne = true;
        music.rise(entry.rare);
        stage.style.setProperty('--tier', colors[entry.item.rarity]);
        $('sun').animate(
          [{ transform: 'scale(.64)' }, { transform: 'scale(1.45)', opacity: 0.9 }, { transform: 'scale(1)' }],
          { duration: entry.duration * 0.5 },
        );
      }
    }
    if (canAnimate) display.open(progress, entry.special);
    wake();
  } else if (phase === 'result' && canAnimate) {
    const age = reduced || lastAngles ? 9000 : elapsed;
    display.show(age, spin, tip);
    if (age < 9000) wake();
  } else if (phase === 'ready' && display) {
    display.rest(reduced ? 1 : elapsed / 620);
    if (!reduced && elapsed < 620) wake();
  }
}
function reveal() {
  if (phase !== 'opening' || !pending) return;
  playClock.clearTimeout(watch);
  const entry = pending;
  prepare(entry);
  pending = null;
  if (grandPrix) {
    present(entry);
    grandPrix.finish(RARITIES.indexOf(entry.item.rarity));
    return;
  }
  const award = batch ? '' : commit([entry]);
  if (!batch) stats();
  present(entry, award);
  if (!batch) window.asobiShare?.mount($('award'), 'otoshidama-gacha', [
    entry.item.name, entry.item.rarity, '図鑑 '+discovered()+' / 100', 'ゲーム内限定・換金不可',
  ], {imageOnly:true});
  if (batch) {
    const current = batch;
    const hold = motion.matches ? 40 : entry.special ? 450 : current.entries.length === 100 ? 55 : 90;
    batchTimer = playClock.setTimeout(() => {
      if (current === batch) advanceBatch();
    }, hold);
  }
}
function present(entry, award = '', inspect = false) {
  const { item, first, special, rare } = entry;
  lastItem = item;
  stage.style.setProperty('--tier', colors[item.rarity]);
  stage.dataset.art = item.model;
  $('new').hidden = !first || inspect;
  $('rarity').textContent = (inspect ? '図鑑 No.' + String(item.id).padStart(3, '0') + ' / ' : '') + item.rarity;
  $('name').textContent = item.name;
  $('quote').textContent = item.quote;
  $('award').textContent = award;
  $('award').hidden = !award;
  if (award && discovered() === ITEMS.length) offerEnding($('award'));
  const desc = $('breakdown');
  desc.hidden = true;
  if (item.model === 'cash' && item.amount) {
    const notes = denominations(item),
      counts = {};
    for (const d of notes) counts[d] = (counts[d] || 0) + 1;
    desc.textContent =
      Object.entries(counts)
        .map(([d, n]) => Number(d).toLocaleString('ja-JP') + '円札 × ' + n.toLocaleString('ja-JP') + '枚')
        .join(' ＋ ') + (notes.length >= 10 ? '（札束表示）' : '');
    desc.hidden = false;
  }
  clearFallback();
  screen('result');
  began = playClock.performance.now();
  if (canAnimate) {
    display.show(0, 0, 0);
    display?.checkCurrency(item.id);
    wake();
  } else fallback();
  if (inspect) return;
  music.stamp(special, rare, !!award, !!batch);
  if (motion.matches || (batch && !special)) return;
  const impact = !!award || rare;
  particles.start(colors[item.rarity], special, impact);
  $('copy').animate(
    [
      { transform: 'translateY(11px)', opacity: 0.55 },
      { transform: 'translateY(0)', opacity: 1 },
    ],
    { duration: 200, easing: 'ease-out' },
  );
  if (first) {
    $('new').animate(
      [
        { transform: 'rotate(-23deg) scale(2.1)', opacity: 0 },
        { offset: 0.5, transform: 'rotate(-5deg) scale(.9)', opacity: 1 },
        { transform: 'rotate(-6deg) scale(1)' },
      ],
      { duration: 310 },
    );
    if (!batch)
      $('progress').animate(
        [{ transform: 'scale(1)' }, { transform: 'scale(1.16)' }, { transform: 'scale(1)' }],
        300,
      );
  }
  if (!batch && item.amount)
    $('money').animate(
      [{ transform: 'translateY(0)' }, { transform: 'translateY(-4px)' }, { transform: 'translateY(0)' }],
      300,
    );
}

function startTen(size) {
  if (
    ![10, 100].includes(size) ||
    batch ||
    preview ||
    phase === 'opening' ||
    phase === 'loading' ||
    discovered() < (size === 100 ? HUNDRED_UNLOCK : TEN_UNLOCK)
  )
    return;
  music.resume();
  if ($('ten-dialog').open) $('ten-dialog').close();
  const seen = new Set(ITEMS.filter((x) => state.found[x.id]?.count > 0).map((x) => x.id));
  const entries = Array.from({ length: size }, () => {
    const item = draw(),
      first = !seen.has(item.id);
    seen.add(item.id);
    return { item, first };
  });
  markStart();
  // Save the whole batch before the first animation. Reloading, skipping
  // and inspecting results can neither lose nor award an extra pull.
  batch = { entries, index: 0, award: commit(entries) };
  beginPull(entries[0]);
}
function advanceBatch() {
  if (document.hidden || !batch || phase !== 'result') return;
  if (++batch.index === batch.entries.length) finishTen();
  else beginPull(batch.entries[batch.index]);
}
function finishTen(skip = false) {
  if (!batch) return;
  playClock.clearTimeout(batchTimer);
  const { entries, award } = batch;
  lastBatchSize = entries.length;
  batch = null;
  cancelMotion();
  stats();
  if (skip) ready();
  else screen('result');
  const dialog = $('ten-dialog'),
    root = $('ten-results');
  $('batch-title').textContent = lastBatchSize + '連ガチャ結果';
  $('ten-again').textContent = 'もう一度' + lastBatchSize + '連';
  root.replaceChildren();
  let total = 0,
    firstCount = 0;
  // Highlight one real draw. Ties favour a new entry and keep draw order.
  const weight = ({ item, first }) => RARITIES.indexOf(item.rarity) * 2 + Number(first);
  const best = entries.reduce((a, b) => (weight(b) > weight(a) ? b : a));
  const spotlight = $('spotlight');
  spotlight.hidden = false;
  spotlight.style.setProperty('--c', colors[best.item.rarity]);
  spotlight.querySelector('strong').textContent = best.item.rarity + '　' + best.item.name;
  spotlight.onclick = () => inspect(best.item, dialog, spotlight);
  window.asobiShare?.mount($('ten-summary'), 'otoshidama-gacha', [
    lastBatchSize+'連　'+best.item.rarity, best.item.name, '図鑑 '+discovered()+' / 100', 'ゲーム内限定・換金不可',
  ], {imageOnly:true});
  entries.forEach(({ item, first }, index) => {
    total += item.amount;
    if (first) firstCount++;
    const card = document.createElement('button'),
      rarity = document.createElement('small'),
      name = document.createElement('strong'),
      quote = document.createElement('p');
    card.style.setProperty('--c', colors[item.rarity]);
    card.dataset.prize = item.id;
    card.style.setProperty('--delay', Math.min(index, 11) * 30 + 'ms');
    rarity.textContent = String(index + 1).padStart(2, '0') + ' ' + item.rarity;
    if (first) {
      const badge = document.createElement('em');
      badge.textContent = 'NEW';
      rarity.append(badge);
      card.className = 'first';
    }
    name.textContent = item.name;
    quote.className = 'item-quote';
    quote.textContent = item.quote;
    card.append(rarity, name, quote);
    card.onclick = () => inspect(item, dialog, card);
    root.append(card);
  });
  $('ten-money').textContent = yen(total);
  $('ten-new').textContent = firstCount + '種類';
  $('only-new').disabled = !firstCount;
  $('only-new').setAttribute('aria-pressed', 'false');
  $('batch-award').textContent = award;
  $('batch-award').hidden = !award;
  if (award && discovered() === ITEMS.length) offerEnding($('batch-award'));
  dialog.showModal();
  dialog.querySelector('.entries').scrollTop = 0;
  if (!motion.matches) {
    spotlight.animate(
      [
        { opacity: 0, transform: 'scale(.85)' },
        { opacity: 1, transform: 'scale(1.045)', offset: 0.62 },
        { transform: 'scale(1)' },
      ],
      { duration: 390, easing: 'ease-out' },
    );
  }
  music.stamp(firstCount > 0, RARITIES.indexOf(best.item.rarity) >= 4, !!award, false);
}
$('only-new').onclick = () => {
  const filter = $('only-new').getAttribute('aria-pressed') !== 'true';
  $('only-new').setAttribute('aria-pressed', String(filter));
  for (const card of $('ten-results').children) card.hidden = filter && !card.classList.contains('first');
  $('ten-dialog').querySelector('.entries').scrollTop = 0;
};

// Reuse the same viewer for owned prizes. This path never calls draw or commit.
function inspect(item, dialog, source) {
  if (!state.found[item.id]?.count || !dialog.open) return;
  // Cycle through distinct, visible results. Keep the original list's focus,
  // scroll and filter intact. The highlight can also show a repeat prize.
  const group = new Set([item]);
  if (dialog === $('ten-dialog')) {
    for (const card of $('ten-results').children) {
      if (!card.hidden) group.add(ITEMS.find((prize) => prize.id === +card.dataset.prize));
    }
  }
  preview = { dialog, source, scroll: dialog.querySelector('.entries').scrollTop, group: [...group], index: 0 };
  dialog.close();
  viewPrize();
  host.focus({ preventScroll: true });
}
function viewPrize() {
  const { dialog, group, index } = preview;
  const item = group[index];
  cancelMotion();
  const entry = { item };
  canAnimate = !!display;
  prepare(entry);
  $('return').textContent = dialog === $('dialog') ? '図鑑に戻る' : '結果一覧に戻る';
  present(entry, '', true);
  if (group.length > 1) $('rarity').textContent = index + 1 + ' / ' + group.length + '　' + item.rarity;
  music.flip(RARITIES.indexOf(item.rarity));
  if (!motion.matches) {
    $('copy').animate(
      [
        { transform: 'translateY(7px)', opacity: 0.3 },
        { transform: 'translateY(0)', opacity: 1 },
      ],
      { duration: 210, easing: 'ease-out' },
    );
  }
}
function flip(step) {
  if (!preview) return;
  const n = preview.group.length;
  preview.index = (preview.index + step + n) % n;
  viewPrize();
}
function returnToList() {
  if (!preview) return;
  const { dialog, source, scroll } = preview;
  preview = null;
  ready();
  dialog.showModal();
  source.focus({ preventScroll: true });
  dialog.querySelector('.entries').scrollTop = scroll;
}
$('return').onclick = returnToList;
$('next').onclick = () => flip(1);
$('previous').onclick = () => flip(-1);
$('shelf').onclick = () => $('book').click();
const FAV_KEY = 'asobiroom.catalog.favorites.v1';
let memoryFav = new Set();
function favorites() {
  try {
    const a = JSON.parse(localStorage.getItem(FAV_KEY) || '[]');
    memoryFav = new Set(Array.isArray(a) ? a : []);
  } catch {}
  return new Set(memoryFav);
}
function updateFav() {
  const on = favorites().has('otoshidama-gacha');
  $('fav').textContent = on ? '♥' : '♡';
  $('fav').setAttribute('aria-pressed', String(on));
}
updateFav();
$('fav').onclick = () => {
  const a = favorites();
  a.has('otoshidama-gacha') ? a.delete('otoshidama-gacha') : a.add('otoshidama-gacha');
  memoryFav = a;
  try {
    localStorage.setItem(FAV_KEY, JSON.stringify([...a]));
  } catch {}
  updateFav();
};
$('rules').onclick = () => $('rules-dialog').showModal();
$('rules-close').onclick = () => $('rules-dialog').close();
function theme() {
  let p = 'system';
  try {
    p = localStorage.getItem('asobiroom-theme') || 'system';
  } catch {}
  document.documentElement.dataset.asobiTheme =
    p === 'light' || p === 'dark' ? p : matchMedia('(prefers-color-scheme:dark)').matches ? 'dark' : 'light';
}
theme();
addEventListener('storage', theme);
matchMedia('(prefers-color-scheme:dark)').addEventListener?.('change', theme);
$('ten').onclick = () => startTen(10);
$('hundred').onclick = () => startTen(100);
$('skip-all').onclick = () => finishTen(true);
$('ten-close').onclick = () => $('ten-dialog').close();
$('ten-again').onclick = () => startTen(lastBatchSize);
$('open').onclick = start;
$('skip').onclick = reveal;
let filter = 'ALL',
  selectedItem = null;
function showDetail(item) {
  const root = $('detail');
  root.replaceChildren();
  const data = state.found[item.id];
  if (!(data?.count > 0)) {
    root.textContent = '未獲得のアイテム';
    return;
  }
  const name = document.createElement('strong'),
    quote = document.createElement('p'),
    meta = document.createElement('small');
  name.textContent = item.name;
  quote.textContent = item.quote;
  meta.textContent =
    '排出率 ' +
    ((item.weight / TOTAL_WEIGHT) * 100).toFixed(3).replace(/0+$/, '').replace(/\.$/, '') +
    '% ｜ 獲得 ' +
    data.count +
    '個 ｜ 初獲得 ' +
    new Date(data.first).toLocaleDateString('ja-JP');
  root.append(name, quote, meta);
  const inspectButton = document.createElement('button');
  inspectButton.textContent = display ? '3Dで見る' : '見る';
  inspectButton.onclick = () => inspect(item, $('dialog'), inspectButton);
  root.append(inspectButton);
}
function collection() {
  const root = $('collection');
  root.replaceChildren();
  $('detail').textContent = 'アイテムを選ぶと詳細が表示されます。';
  selectedItem = null;
  for (const item of ITEMS.filter((i) => filter === 'ALL' || i.rarity === filter)) {
    const data = state.found[item.id],
      found = data?.count > 0,
      b = document.createElement('button'),
      s = document.createElement('span'),
      n = document.createElement('strong'),
      c = document.createElement('small');
    b.style.setProperty('--c', colors[item.rarity]);
    b.classList.toggle('locked', !found);
    b.setAttribute('aria-pressed', 'false');
    s.textContent = 'No.' + String(item.id).padStart(3, '0') + ' / ' + item.rarity;
    n.textContent = found ? item.name : '？？？';
    c.textContent = found ? data.count + '個' : '未獲得';
    b.append(s, n);
    if (found) {
      const quote = document.createElement('p');
      quote.className = 'item-quote';
      quote.textContent = item.quote;
      b.append(quote);
    }
    b.append(c);
    b.onclick = () => {
      selectedItem?.setAttribute('aria-pressed', 'false');
      selectedItem = b;
      b.setAttribute('aria-pressed', 'true');
      showDetail(item);
    };
    root.append(b);
  }
  $('odds').textContent = RARITIES.map(
    (r) =>
      r + ' ' + (ITEMS.filter((x) => x.rarity === r).reduce((s, x) => s + x.weight, 0) * 100) / TOTAL_WEIGHT + '%',
  ).join(' / ');
}
for (const r of ['ALL', ...RARITIES]) {
  const b = document.createElement('button');
  b.textContent = r === 'ALL' ? 'すべて' : r;
  b.setAttribute('aria-pressed', String(r === filter));
  b.onclick = () => {
    filter = r;
    for (const x of $('filters').children) x.setAttribute('aria-pressed', String(x === b));
    collection();
  };
  $('filters').append(b);
}
$('book').onclick = () => {
  collection();
  $('dialog').showModal();
  $('dialog').querySelector('.entries').scrollTop = 0;
};
$('close').onclick = () => $('dialog').close();
for (const dialog of document.querySelectorAll('dialog')) dialog.addEventListener('close', wake);
addEventListener('storage', (e) => {
  if (e.key === FAV_KEY) updateFav();
});

let suppressClick = false;
function currentPose() {
  return canAnimate && display && !lastAngles ? display.angles() : { spin, tip };
}
function turn(y, x) {
  spin = y;
  tip = Math.max(-1.15, Math.min(1.15, x));
  lastAngles = 1;
  wake();
}
host.onpointerdown = (e) => {
  if (!e.isPrimary || e.button !== 0) return;
  suppressClick = phase === 'opening' || !!batch;
  if (suppressClick) return;
  if (phase !== 'result' || !canAnimate) return;
  drag = { id: e.pointerId, x: e.clientX, y: e.clientY, ...currentPose() };
  host.setPointerCapture(e.pointerId);
};
host.onpointermove = (e) => {
  if (drag?.id !== e.pointerId) return;
  const dx = e.clientX - drag.x,
    dy = e.clientY - drag.y;
  if (!suppressClick && Math.hypot(dx, dy) < 7) return;
  suppressClick = true;
  turn(drag.spin + dx * 0.016, drag.tip + dy * 0.01);
};
host.onlostpointercapture =
  host.onpointercancel =
  host.onpointerup =
    (e) => {
      if (drag?.id === e.pointerId) drag = null;
    };
host.onclick = (e) => {
  if (!suppressClick || !e.detail) start();
  suppressClick = false;
};
addEventListener('keydown', (e) => {
  if (e.ctrlKey || e.altKey || e.metaKey || document.querySelector('dialog[open]')) return;
  if (preview && e.key === 'Escape') {
    e.preventDefault();
    returnToList();
  } else if (phase === 'result' && canAnimate && !batch && e.key.startsWith('Arrow')) {
    e.preventDefault();
    const current = currentPose();
    turn(
      current.spin + (e.key === 'ArrowLeft' ? -0.32 : e.key === 'ArrowRight' ? 0.32 : 0),
      current.tip + (e.key === 'ArrowUp' ? -0.16 : e.key === 'ArrowDown' ? 0.16 : 0),
    );
  } else if ((e.key === ' ' || e.key === 'Enter') && (e.target === host || e.target === document.body)) {
    e.preventDefault();
    if (!e.repeat) start();
  } else if (e.repeat && (e.key === ' ' || e.key === 'Enter')) e.preventDefault();
});
document.addEventListener('visibilitychange', () => {
  if (document.hidden) {
    hiddenAt = playClock.performance.now();
    music.stop();
    particles.cancel();
    playClock.cancelAnimationFrame(raf);
    raf = 0;
    playClock.clearTimeout(batchTimer);
    playClock.clearTimeout(watch);
  } else {
    if (hiddenAt) began += playClock.performance.now() - hiddenAt;
    hiddenAt = 0;
    if (batch && phase === 'result') batchTimer = playClock.setTimeout(advanceBatch, 300);
    wake();
  }
});
motion.addEventListener?.('change', () => {
  particles.cancel();
  wake();
});
addEventListener('pagehide', (e) => {
  music.stop();
  particles.cancel();
  if (!e.persisted) {
    playClock.clearTimeout(watch);
    playClock.clearTimeout(batchTimer);
    playClock.cancelAnimationFrame(raf);
    display?.dispose();
  }
});
function lost() {
  const previous = display;
  // Wait until WebGL finishes dispatching the context-loss event.
  if (previous) queueMicrotask(() => previous.dispose());
  display = null;
  fallback();
  wake();
}
stats();
// Slow networks may leave a dynamic import pending for minutes. Allow an
// explicit 2D start without changing a draw when the download finally arrives.
const loadHint = playClock.setTimeout(() => {
  $('open').textContent = '簡易表示で始める';
  $('open').disabled = false;
  $('open').onclick = () => {
    $('open').onclick = start;
    ready();
  };
}, 5000);
try {
  const scene = await import('./showcase.js?v=20261220b');
  moneyArtwork = scene.moneyArtwork;
  if (phase === 'loading') display = scene.createShowcase(host, $('room-view'), lost, fallback, wake);
} catch (e) {
  console.warn('3Dを利用できないため簡易表示に切り替えました。', e.message);
} finally {
  playClock.clearTimeout(loadHint);
  $('open').onclick = start;
  if (phase === 'loading') ready();
}

grandPrix?.ready(start);
globalThis.AsobiRoom?.connect({ active: () => phase === 'opening' || !!batch });
document.addEventListener('asobi:pause', () => {
  drag = null;
});
