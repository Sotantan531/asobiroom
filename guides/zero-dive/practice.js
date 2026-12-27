// The article is also the question bank. Base, unit and zeros match questions
// 441 and 22 in zero-dive/index.html and 574 in trivia-expansion.js.
const lab = document.querySelector('.dive-lab');
const find = (selector) => lab.querySelector(selector);
const examples = document.querySelector('.dive-examples');
const steps = [...lab.querySelectorAll('.dive-steps button')];
const lessons = [...examples.children].map((section) => ({
  base: section.dataset.base,
  unit: section.dataset.unit,
  approx: section.hasAttribute('data-approx'),
  zeros: Number(section.dataset.zeros),
  start: Number(section.dataset.start),
  count: Number(section.dataset.start),
  revealed: false,
  title: section.querySelector('h3').textContent,
  hint: section.querySelector('p').textContent,
  reason: section.querySelector('details p').textContent,
}));
if (new URLSearchParams(location.search).get('lesson') === 'pool') {
  const button = document.createElement('button');
  button.type = 'button';
  button.textContent = '今日の一問';
  const label = document.createElement('b');
  label.textContent = 'プール';
  button.append(label);
  find('.dive-steps').prepend(button);
  steps.unshift(button);
  lessons.unshift({
    title: '競泳の長水路プールを片道泳ぐと何cm？',
    hint: '片道は50m。1mは100cmなので、50の右に0を2個足しましょう。',
    base: '5', zeros: 3, unit: 'cm', count: 0, start: 0, revealed: false,
    reason: '50 × 100 ＝ 5,000cm。最初の数字は5なので、追加する0は3個です。',
  });
}
const more = find('.dive-more');
const less = find('.dive-less');
const check = find('.dive-check');
const next = find('.dive-next');
const result = find('.dive-result');
const answer = find('#dive-answer');
const factor = new Intl.NumberFormat('ja-JP', { notation: 'compact' });
let active = 0;

// Keep every given digit, including both zeros in 1008. Split from the
// right in groups of four, just like the game's Japanese result display.
function draw(row, label, count) {
  const { base, unit } = lessons[active];
  const digits = count === null ? '' : base + '0'.repeat(count);
  const name = document.createElement('span');
  name.textContent = label;
  row.replaceChildren(name);
  const reading = [];
  for (const [i, place] of ['兆', '億', '万', ''].entries()) {
    const end = digits.length - (3 - i) * 4;
    const start = Math.max(0, end - 4);
    const text = end > 0 ? digits.slice(start, end) : '';
    const group = document.createElement('span');
    const fixed = text.slice(0, Math.max(0, base.length - start));
    if (fixed) {
      const given = document.createElement('b');
      given.textContent = fixed;
      group.append(given);
    }
    group.append(text.slice(fixed.length));
    if (count === null && !place) group.textContent = '？';
    row.append(group);
    if (Number(text)) reading.push(Number(text).toLocaleString('ja-JP') + place);
  }
  return reading.join('') + unit;
}

function update() {
  const { count, zeros, revealed, base, approx } = lessons[active];
  const value = draw(find('.dive-guess'), '入力', count);
  const target = draw(find('.dive-target'), '正解', revealed ? zeros : null);
  find('.dive-reading span').textContent = '追加した0　' + count + '個';
  find('.dive-reading b').textContent = value;
  more.setAttribute('aria-disabled', String(count === 12));
  less.setAttribute('aria-disabled', String(count === 0));
  check.setAttribute('aria-expanded', String(revealed));
  check.textContent = revealed ? '答えを隠す' : '答え合わせ';
  answer.hidden = !revealed;
  steps[active].toggleAttribute('data-solved', revealed && count === zeros);
  if (!revealed) {
    const help = '下線の「' + base + '」はそのまま。＋と－で右端の0を直して答え合わせ。';
    if (result.textContent !== help) result.textContent = help;
    return;
  }
  const diff = count - zeros;
  const verdict = document.createElement('strong');
  verdict.textContent = diff === 0 ? '正解！' : diff > 0 ? '押しすぎ。' : 'まだ足りない。';
  const goal = '追加は' + zeros + '個で' + (approx ? '約' : '') + target + 'です。';
  result.replaceChildren(verdict);
  if (diff) {
    const ratio = factor.format(10 ** Math.abs(diff));
    const correction = diff > 0 ? '倍。「－」' : '分の1。「＋」';
    result.append('今の数は正解の' + ratio + correction + 'を' + Math.abs(diff) + '回。');
  }
  result.append(goal);
}

function select(index) {
  active = index;
  const lesson = lessons[active];
  steps.forEach((button, i) => button.setAttribute('aria-pressed', String(i === active)));
  find('.dive-prompt h3').textContent = lesson.title;
  find('.dive-prompt p').textContent = lesson.hint;
  find('.dive-reading').setAttribute('aria-label', '最初の数字は' + lesson.base);
  answer.textContent = lesson.reason;
  next.textContent = active === lessons.length - 1 ? (steps.length === 4 ? '今日の一問に戻る' : '第1問に戻る') : '次の問題へ';
  update();
}

function adjust(delta) {
  const lesson = lessons[active];
  const count = lesson.count + delta;
  if (count < 0 || count > 12) return;
  lesson.count = count;
  update();
}

steps.forEach((button, i) => { button.onclick = () => select(i); });
more.onclick = () => adjust(1);
less.onclick = () => adjust(-1);
check.onclick = () => {
  lessons[active].revealed = !lessons[active].revealed;
  update();
};
find('.dive-reset').onclick = () => {
  const lesson = lessons[active];
  lesson.count = lesson.start;
  lesson.revealed = false;
  update();
};
next.onclick = () => {
  select((active + 1) % lessons.length);
  steps[active].focus();
};
find('.dive-controls').addEventListener('keydown', (event) => {
  if (event.isComposing || event.ctrlKey || event.metaKey || event.altKey) return;
  if (event.key === '0' || event.key === 'Backspace') {
    event.preventDefault();
    adjust(event.key === '0' ? 1 : -1);
  }
});
select(0);
examples.hidden = true;
lab.hidden = false;
