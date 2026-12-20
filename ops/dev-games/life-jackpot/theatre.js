import { STAGES, JOBS, EDU, EXAM_CONFIG, labels, colors } from './catalog.js';
import { canCompare, follow, differences } from './alternate.js';
import { applicationAt } from './routes.js';
import { mirrors } from './twins.js';
import { symbols, iconElement } from './paint.js';
import { total, forkIcon } from './story.js';

const $ = (id) => document.getElementById(id);
function el(tag, str = '', cls = '') {
  const n = document.createElement(tag);
  n.textContent = str;
  if (cls) n.className = cls;
  return n;
}
const set = (id, text) => ($(id).textContent = text);
const signed = (v) => (v > 0 ? '+' + v : v < 0 ? '−' + -v : '±0');
const summary = (row) => EDU[row.edu] + ' ・ 総合 ' + total(row.stats);
const wins = (log) => log.filter((e) => e.battle?.win).length;
const school = (exam) => exam?.title.split('・').at(-1);
function milestone(left, right) {
  if (left.exam || right.exam) {
    const txt = (e) =>
      e.exam
        ? school(e.exam) + ' ' + e.exam.total + '点 ' + (e.exam.pass ? '合格' : '不合格')
        : e.battle
          ? '大会に出場'
          : '試験なし';
    return [txt(left), txt(right)];
  }
  if (left.battle || right.battle) {
    const txt = (e) =>
      e.battle ? (e.battle.win ? '勝利 ' : '敗退 ') + (e.battle.base + e.battle.bonus) + '点' : '出場なし';
    return [txt(left), txt(right)];
  }
  return [left.route || left.value, right.route || right.value];
}
function explanation(a, b, changes) {
  const tests = changes.find((s) => s.a.exam?.pass !== s.b.exam?.pass && s.a.exam && s.b.exam);
  if (tests)
    return tests.b.age + '歳の試験が' + (tests.b.exam.pass ? '合格に。知力と運を強化' : '不合格に。進路が変化');
  const titles = changes.find((s) => s.a.exam?.title !== s.b.exam?.title);
  if (titles) return milestone(titles.a, titles.b).join(' → ');
  if (wins(a.log) !== wins(b.log)) return '大会の勝ち数　' + wins(a.log) + '勝 → ' + wins(b.log) + '勝';
  if (a.edu !== b.edu) return '進路　' + EDU[a.edu] + ' → ' + EDU[b.edu];
  const delta = b.stats.map((n, k) => n - a.stats[k]);
  const gain = Math.max(...delta),
    loss = Math.min(...delta);
  const text = [];
  if (gain > 0) text.push(labels[delta.indexOf(gain)] + ' ' + signed(gain));
  if (loss < 0) text.push(labels[delta.indexOf(loss)] + ' ' + signed(loss));
  return text.length ? text.join('　') : 'この出目では最終能力は同じでした';
}
const chimes = [196, 247, 293.66, 369.99, 392, 493.88, 587.33, 739.99, 783.99, 987.77, 1174.66, 1479.98];
export function theatre({ clock, city, marquee, fx, audio, reduced, closeDialog, phase, restoreSong }) {
  const panel = $('parallel'),
    stage = mirrors($('twins'));
  const range = $('ifFrame');
  let row,
    other,
    changes,
    nodes,
    at,
    mode,
    edits,
    focus,
    callback,
    flight = 0,
    startTime = 0,
    sounded = -1,
    fade = false,
    progress = 0,
    step = 12;
  function redraw() {
    if (!panel.hidden) stage.draw(mode, progress, clock.performance.now());
  }
  new ResizeObserver(redraw).observe($('twins'));
  function transition(next) {
    mode = panel.dataset.mode = next;
    $('ifPick').hidden = mode !== 'choose';
    $('ifMovie').hidden = mode !== 'flight';
    $('ifResult').hidden = mode !== 'reveal';
    panel.scrollTop = 0;
    panel.querySelector('.ifDesk').scrollTop = 0;
    redraw();
  }
  function setRoute(n) {
    at = n;
    edits = {};
    const node = nodes[at];
    for (const [i, y] of Array.from($('ifYears').children).entries())
      y.setAttribute('aria-pressed', String(i === at));
    showFork(node);
  }
  function choice(label, note, icon, same, action) {
    const b = el('button', '', 'ifChoice');
    b.dataset.original = String(same);
    b.disabled = same;
    const text = el('b', label);
    b.append(
      iconElement(icon),
      text,
      el('small', same ? '本編の選択' : note),
      iconElement(same ? 'check' : 'next'),
    );
    b.onclick = () => {
      if (clock.paused || mode !== 'choose' || same) return;
      audio.tone(560, 0.133, 0.038, 0, 'triangle', 830);
      action();
    };
    $('ifOptions').append(b);
  }
  function showFork(node) {
    const { age, selected, previous, options } = node;
    const schoolCode = node.school;
    const newFork = age !== nodes[at].age;
    $('ifYears').hidden = newFork || !!schoolCode;
    $('ifUndo').hidden = !newFork && !schoolCode;
    set('ifIntro', newFork ? '新しい道がひらいた！' : schoolCode ? '志望校を選ぶ' : '何歳の選択を変えてみる？');
    set('ifPrompt', age + '歳　' + (schoolCode ? EXAM_CONFIG[schoolCode].name : node.title));
    const path = row.log[node.i];
    set(
      'ifPrior',
      newFork
        ? 'この人生で初めて出会う分岐です'
        : previous
          ? '本編は「' + (school(path.exam) || previous) + '」'
          : '次の道を選んでください',
    );
    $('ifOptions').replaceChildren();
    if (schoolCode) {
      const cfg = EXAM_CONFIG[schoolCode];
      cfg.schools.forEach(([name, line], level) => {
        choice(
          name,
          '合格ライン ' + line + ' / ' + cfg.subjects.length * 100 + '点',
          'school',
          !newFork && previous === selected && node.level === level,
          () => branch(node, { name: selected, level }),
        );
      });
    } else {
      for (const [name, ids, edu] of options) {
        const exam = applicationAt(age, edu);
        const hint = exam && name === previous ? '志望校を変更する' : ids.map((i) => labels[i] + ' ↑').join('　');
        choice(name, hint, forkIcon(name), name === previous && !exam, () => {
          if (exam) showFork({ ...node, school: edu, selected: name });
          else branch(node, { name });
        });
      }
    }
    if (newFork || schoolCode) $('ifOptions').querySelector('button:enabled')?.focus({ preventScroll: true });
  }
  function branch(node, answer) {
    edits[node.age] = answer;
    const route = follow(row, edits);
    if (route.ask) return showFork(route.ask);
    other = route;
    changes = differences(row, other);
    stage.cast(JOBS[other.jobId - 1]);
    if (reduced) return reveal();
    transition('flight');
    set('ifLine', '同じ運のまま、違う道をたどります');
    set('jobB', '運命が分岐中…');
    set('courseB', nodes[at].age + '歳から');
    set('ifNext', edits[nodes[at].age].name);
    $('ifChanges').replaceChildren(...STAGES.map(([age], i) => el('li', String(other.log[i]?.age ?? age))));
    $('ifSkip').focus({ preventScroll: true });
    audio.pull();
    startTime = clock.performance.now();
    sounded = -1;
    fade = false;
    flight = clock.requestAnimationFrame(advance);
  }
  function advance(t) {
    flight = 0;
    if (mode !== 'flight' || panel.hidden) return;
    progress = Math.max(0, Math.min(1, (t - startTime) / 1930));
    const i = Math.min(11, Math.floor((progress / 0.68) * 12));
    if (i > sounded) {
      sounded = i;
      for (const [j, n] of Array.from($('ifChanges').children).entries()) {
        n.classList.toggle('past', j <= i);
        n.classList.toggle('shift', j <= i && changes[j].moved);
      }
      const e = changes[i],
        pitch = chimes[i];
      audio.tone(pitch, 0.23, 0.044, 0, 'triangle');
      if (e.moved) audio.tone(pitch * 1.5, 0.38, 0.022, 0.015);
      set('ifNext', e.b.age + '歳　' + e.b.stage);
    }
    if (progress >= 0.68 && !fade) {
      fade = true;
      audio.chord('new', 0.049);
      set('jobB', JOBS[other.jobId - 1].name);
      set('courseB', summary(other));
    }
    if (progress >= 1) return reveal();
    redraw();
    flight = clock.requestAnimationFrame(advance);
  }
  function seek(n) {
    step = Math.max(0, Math.min(12, n));
    range.value = step;
    const final = step === 12;
    const e = changes[final ? 11 : step];
    const left = e.left,
      right = e.right;
    const time = final ? '就職時' : e.b.age + '歳';
    set('ifAge', time + 'までの累計　·　金色は変化');
    $('ifStops').style.setProperty('--past', (step / 12) * 100 + '%');
    range.setAttribute('aria-valuetext', time + 'までの累計');
    $('ifPrev').disabled = step === 0;
    $('ifForward').disabled = final;
    const same = other.jobId === row.jobId;
    set('ifOutcome', final ? (same ? '同じ職業、別の歩み' : '就職先が変わった！') : time + '　' + e.b.stage);
    const details = milestone(e.a, e.b);
    const diff =
      details[0] === details[1] ? details[1] + (e.a.battle ? ' ・ ' + e.a.battle.title : '') : details.join(' → ');
    set('ifReason', final ? explanation(row, other, changes) : diff);
    const changed = changes.filter((x) => x.moved).length;
    const age = nodes[at].age,
      edit = edits[age];
    const route = Number.isInteger(edit.level) ? school(other.log[nodes[at].i].exam) : edit.name;
    set(
      'ifLine',
      final
        ? age + '歳で「' + route + '」を選択 ・ ' + changed + '場面に変化'
        : '本編 ' + total(left) + '　→　もしも ' + total(right) + '　(' + signed(total(right) - total(left)) + ')',
    );
    $('ifStats').replaceChildren(
      ...labels.map((name, i) => {
        const cell = el('div', '', 'ifDifference');
        const d = right[i] - left[i];
        const head = el('span', name);
        head.prepend(iconElement(symbols[i]));
        head.style.color = colors[i];
        cell.dataset.diff = d > 0 ? 'up' : d < 0 ? 'down' : 'flat';
        cell.append(head, el('b', left[i] + ' → ' + right[i]), el('small', signed(d)));
        return cell;
      }),
    );
  }
  function reveal() {
    if (clock.paused || panel.hidden) return;
    if (flight) clock.cancelAnimationFrame(flight);
    flight = 0;
    progress = 1;
    transition('reveal');
    set('jobB', JOBS[other.jobId - 1].name);
    set('courseB', summary(other));
    if (!fade) audio.chord('new', 0.055);
    audio.scene('ending', 12, false, other.log);
    if (!reduced) fx.burst($('twins'), { level: 2, all: true, color: '#abffff' });
    $('ifStops').replaceChildren(
      ...changes.map(({ moved }) => el('i', '', moved ? 'different' : '')),
      el('i', '', 'end'),
    );
    seek(12);
    $('ifNew').focus({ preventScroll: true });
  }
  function choose() {
    audio.scene('intro', -1);
    audio.silence();
    fx.stop();
    progress = 0;
    fade = false;
    set('jobB', 'もうひとつの未来');
    set('courseB', '進路を変えて体験');
    set('ifLine', '同じ運で選び直し。図鑑と記録は変わりません。');
    transition('choose');
    setRoute(at);
  }
  function open(record, back = null) {
    if (!panel.hidden || !canCompare(record)) return;
    focus = document.activeElement;
    closeDialog();
    callback = back;
    row = record;
    nodes = follow(row).nodes;
    at = Math.max(...nodes.map((n, i) => ([12, 15, 18].includes(n.age) ? i : -1)));
    if (at < 0) at = 0;
    $('ifYears').replaceChildren(
      ...nodes.map((node, i) => {
        const y = el('button', node.age + '歳');
        y.dataset.age = node.age;
        y.setAttribute('aria-label', node.age + '歳　' + node.title);
        y.onclick = () => {
          if (!clock.paused && mode === 'choose') {
            setRoute(i);
            audio.tone(390 + i * 59, 0.179, 0.037);
          }
        };
        return y;
      }),
    );
    set('jobA', JOBS[row.jobId - 1].name);
    set('courseA', summary(row));
    stage.begin(JOBS[row.jobId - 1]);
    for (const id of ['intro', 'ending']) $(id).hidden = true;
    panel.hidden = false;
    marquee(false);
    city(11);
    audio.unlock();
    choose();
    $('ifYears').children[at].focus({ preventScroll: true });
  }
  function close() {
    if (panel.hidden || clock.paused) return;
    clock.cancelAnimationFrame(flight);
    flight = 0;
    panel.hidden = true;
    stage.clear();
    fx.stop();
    audio.silence();
    const intro = phase() === 'intro';
    $(intro ? 'intro' : 'ending').hidden = false;
    city(intro ? -1 : 12);
    marquee(intro);
    if (intro) audio.scene('intro', -1);
    else restoreSong();
    if (callback) callback();
    else if (focus?.isConnected) focus.focus({ preventScroll: true });
    other = changes = callback = focus = nodes = row = edits = null;
  }
  $('ifBack').onclick = close;
  $('ifSkip').onclick = () => {
    if (mode === 'flight') reveal();
  };
  $('ifUndo').onclick = $('ifNew').onclick = () => {
    if (clock.paused) return;
    choose();
    $('ifYears').children[at].focus({ preventScroll: true });
  };
  $('ifPrev').onclick = () => seek(step - 1);
  $('ifForward').onclick = () => seek(step + 1);
  range.oninput = () => {
    if (clock.paused || step === range.valueAsNumber) return;
    seek(range.valueAsNumber);
    if (step === 12 || changes[step].moved) audio.tone(chimes[step] || 1174.66, 0.124, 0.021);
  };
  document.addEventListener('keydown', (e) => {
    if (panel.hidden || clock.paused || e.defaultPrevented || e.metaKey || e.ctrlKey || e.altKey) return;
    if (e.key === 'Escape') {
      e.preventDefault();
      close();
      return;
    }
    if (e.target === range || !['ArrowLeft', 'ArrowRight'].includes(e.key)) return;
    const d = e.key === 'ArrowLeft' ? -1 : 1;
    e.preventDefault();
    if (mode === 'reveal') seek(step + d);
    else if (mode === 'choose' && !$('ifYears').hidden) {
      setRoute((at + nodes.length + d) % nodes.length);
      $('ifYears').children[at].focus({ preventScroll: true });
    }
  });
  return {
    open,
    get active() {
      return !panel.hidden;
    },
  };
}
