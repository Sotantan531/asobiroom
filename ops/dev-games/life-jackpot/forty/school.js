import { safe } from './cinema.js';
export const passLabel = (h) =>
  !h.age
    ? '誕生'
    : h.exam?.waitlist
      ? '補欠合格'
      : h.exam?.extra
        ? '追試合格'
        : h.revival
          ? '逆転成功'
          : h.exam
            ? h.success
              ? '合格'
              : '不合格'
            : h.success
              ? '成功'
              : '失敗';
export function verdict(h) {
  const x = h.exam;
  if (!x) return h.text;
  return x.total + ' / ' + x.max + '点　合格ライン ' + x.border + '点' + (x.extra ? '　追試＋' + x.extra : '');
}
export function examBoard(root, clock, audio, settings) {
  let frame,
    shown = [],
    last;
  function clear() {
    clock.cancelAnimationFrame(frame);
    root.hidden = true;
    root.replaceChildren();
  }
  function mount(x, index, rolling = false) {
    clear();
    const paper = x.papers[index];
    root.hidden = false;
    const count = paper.subjects.length;
    root.dataset.size = count;
    root.style.setProperty('--cols', count < 5 ? count : Math.ceil(count / 2));
    shown = paper.subjects.map(({ label, max }, i) => {
      const b = document.createElement('div');
      b.className = 'subject';
      b.dataset.slot = i;
      b.innerHTML = '<strong>' + safe(label) + '</strong><div><b>―</b></div><small>' + max + '点満点</small>';
      root.append(b);
      return b;
    });
    if (!rolling) return;
    let t = 0;
    const spin = () => {
      if (shown.every((el) => el.dataset.stopped)) return;
      const stamp = clock.performance.now();
      if (!last || stamp - last > 48) {
        last = stamp;
        t++;
        shown.forEach((el, i) => {
          if (el.dataset.stopped) return;
          el.classList.add('running');
          el.querySelector('b').textContent = settings.calm
            ? '…'
            : (t * 29 + 47 * i + 31) % (paper.subjects[i].max + 1);
        });
      }
      frame = clock.requestAnimationFrame(spin);
    };
    spin();
  }
  function brake(i, subject) {
    const item = shown[i];
    item.classList.remove('running');
    item.dataset.stopped = subject.points / subject.max >= 0.8 ? 'high' : 'normal';
    item.querySelector('b').textContent = subject.points;
    audio.se('land' + Math.min(i, 5));
    audio.se('tick' + (i % 3));
  }
  return { clear, mount, brake };
}
export const paperDelay = (i, count) => i * 245 + (i === count - 1 ? 465 : 0);
export const paperLength = (n) => paperDelay(n - 1, n) + 860;
export function examHeading(x, index, earned, status) {
  const p = x.papers[index],
    c = x.papers.length > 1;
  const need = Math.max(0, x.border - earned);
  const title = x.school + '　' + p.name;
  let main = earned + ' <small>点 ／ ボーダー ' + x.border + '点</small>';
  let line = c
    ? x.kind + ' ・ 共通' + p.subjects.length + '科目　' + p.max + '点満点'
    : p.subjects.length + '科目の得点を合計しよう';
  if (status === 'break')
    line = need
      ? '二次であと ' + need + '点 ／ ' + x.papers[1].max + '点満点'
      : 'ボーダー到達！　二次でさらに上を狙おう';
  else if (status === 'spin' || status === 'roll') line = need ? '合格まであと ' + need + '点' : '合格ライン到達！';
  else if (status === 'ready') main = '<small>合計 ' + x.border + '点以上で合格 ／ ' + x.max + '点満点</small>';
  return (
    '<span class="paper-title">' + safe(title) + '</span><b class="points">' + main + '</b><em>' + safe(line) + '</em>'
  );
}

export function scorecard(h) {
  const x = h.exam;
  return (
    '<h3>' +
    safe(x.school) +
    ' ・ ' +
    safe(x.kind) +
    '</h3><p>' +
    passLabel(h) +
    '　' +
    verdict(h) +
    '</p>' +
    x.papers
      .map(
        (p) =>
          '<h3>' +
          safe(p.name) +
          '　' +
          p.points +
          ' / ' +
          p.max +
          '点</h3><div class="marks">' +
          p.subjects
            .map(
              (sub) =>
                '<div style="--score:' +
                (sub.points * 100) / sub.max +
                '%"><span>' +
                safe(sub.label) +
                '</span><strong>' +
                sub.points +
                '</strong> / ' +
                sub.max +
                '点</div>',
            )
            .join('') +
          '</div>',
      )
      .join('') +
    '<p>' +
    safe(h.text) +
    '</p>'
  );
}
