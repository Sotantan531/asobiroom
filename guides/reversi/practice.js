// Replay one legal opening. These diagrams use the same rules, board and disc
// animation as the game, without starting a match or submitting a record.
import { initial, flips, move, counts } from '../../reversi/rules.js?v=20261220';
import { coord, projection, sequence, spot } from '../../reversi/motion.js?v=20261220';
import { makeFelt, makeFrame, surface } from '../../reversi/surface.js?v=20261220';
import { relief } from '../../reversi/relief.js?v=20261220b';

const cells = Array.from({ length: 64 }, (_, i) => coord(i));
function place(board, square, side) {
  const i = cells.indexOf(square);
  const f = flips(board, i, side);
  if (!f.length) return null;
  return { board: move(board, { i, f }, side), i, f, side };
}

function question(opening, prompt, hint, options) {
  const path = opening.split(' ');
  const start = path.reduce((turn, square, n) => place(turn.board, square, n % 2 ? -1 : 1), { board: initial() });
  const choices = options.map(([square, end, explanation]) => {
    const black = place(start.board, square, 1);
    const white = place(black.board, 'A1', -1);
    return { black, white, end: cells.indexOf(end), explanation };
  });
  return { path, start, choices, prompt, hint };
}

import { firstLine as opening, secondLine } from '../../reversi/corners.js?v=lesson1';
export const questions = [
  question(
    opening,
    '白がC2に置きました。金色のマスを選ぶと、同じ局面から何度でも手を試せます。',
    'B2から右下へたどると、E5に白があります。B2とE5の間がすべて黒になったら？',
    [
      ['B2', 'E5', 'C2とC3を黒に返せますが、E5は白のまま。A1からE5までの間に黒が3枚並びます。'],
      ['F5', 'B2', 'E5の白を1枚返します。A1に隣り合う3マスは空いていて、白はどの方向にも黒を挟めません。'],
    ],
  ),
  question(
    secondLine,
    '黒F5でE5が黒に、白C1でD2が白になりました。今度はB2に置いても大丈夫？',
    'A1から右に見るとC1に白があります。右下の斜めの列は、白に届く前にどこで途切れますか？',
    [
      ['B1', 'C1', 'C2、D3、E4の3枚を返せます。でも右隣のC1は白。左から白がA1に打てば、B1を挟めます。'],
      ['B2', 'F6', '今度はE5も黒。C3を返すとB2から黒が4枚続き、F6は空き。白はこの列を挟めません。'],
    ],
  ),
];

function createBoard(host, artwork) {
  const canvas = host.querySelector('canvas');
  const view = projection(384, 384, Math.PI / 2, 0);
  const point = (i) => view.xy(...spot(i));
  const layer = relief(canvas, artwork);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const pen = canvas.getContext('2d');
  let frame;

  function pin(button, i) {
    const [x, y] = point(i);
    button.style.left = (x / view.w) * 100 + '%';
    button.style.top = (y / view.h) * 100 + '%';
  }

  // The marked ray stops at the closing white stone, or the first gap.
  function trace(choice, last) {
    const [x, y] = point(choice.end);
    const [u, v] = point(last);
    pen.save();
    pen.lineCap = 'round';
    pen.strokeStyle = '#09271deb';
    pen.lineWidth = 6;
    pen.beginPath();
    pen.moveTo(...point(0));
    pen.lineTo(x, y);
    pen.stroke();
    pen.strokeStyle = choice.white ? '#ffdb68' : '#aaffef';
    pen.lineWidth = 3;
    pen.setLineDash([4, 7]);
    pen.stroke();
    pen.beginPath();
    pen.arc(x, y, view.scale * 0.42, 0, 2 * Math.PI);
    if (choice.white) pen.setLineDash([]);
    pen.stroke();
    pen.beginPath();
    pen.arc(u, v, view.scale * 0.09, 0, 2 * Math.PI);
    pen.fillStyle = '#ffe18b';
    pen.fill();
    pen.restore();
  }

  function draw(turn, animate, choice) {
    cancelAnimationFrame(frame);
    const stones = (side) => cells.filter((_, i) => turn.board[i] === side).join('、');
    canvas.setAttribute('aria-label', `左上はA1。黒は${stones(1)}。白は${stones(-1)}。`);
    const chain = animate && sequence(turn.i, turn.side, turn.f);
    const start = performance.now();
    function paint(time) {
      const elapsed = Math.max(0, time - start);
      if (chain && !reduced.matches && elapsed < chain.duration && !document.hidden) {
        layer.draw(view, turn.board, chain, elapsed);
        frame = requestAnimationFrame(paint);
      } else {
        layer.draw(view, turn.board, null, 0);
        if (choice) trace(choice, turn.i);
      }
    }
    paint(start);
  }
  return { pin, draw };
}

function mount(host, artwork) {
  const steps = host.querySelectorAll('.rv-steps button');
  const marks = host.querySelectorAll('.rv-spot');
  const options = host.querySelectorAll('.rv-options button');
  const corner = host.querySelector('.rv-corner');
  const reset = host.querySelector('.rv-reset');
  const next = host.querySelector('.rv-next');
  const result = host.querySelector('.rv-result');
  const score = result.querySelector('.rv-counts span');
  const board = createBoard(host, artwork);
  board.pin(corner, 0);

  let index = 0;
  let choice = null;
  function display(turn, animate, branch) {
    board.draw(turn, animate, branch);
    const [black, white] = counts(turn.board);
    score.setAttribute('aria-label', `黒${black}枚、白${white}枚`);
    score.firstElementChild.textContent = black;
    score.lastElementChild.textContent = white;
  }

  function explain(tone, title, text, label, action) {
    result.dataset.tone = tone;
    result.querySelector('strong').textContent = title;
    result.querySelector('p').textContent = text;
    next.textContent = label;
    next.onclick = action;
  }

  function show(n, animate = false, hint = false) {
    index = n;
    choice = null;
    const q = questions[n];
    display(q.start, animate);
    corner.hidden = false;
    corner.disabled = true;
    reset.disabled = !hint;
    steps.forEach((button, i) => button.setAttribute('aria-pressed', i === n));
    q.choices.forEach(({ black }, i) => {
      const name = coord(black.i);
      board.pin(marks[i], black.i);
      marks[i].hidden = false;
      marks[i].textContent = name;
      marks[i].setAttribute('aria-label', '黒を' + name + 'に置く');
      options[i].setAttribute('aria-pressed', false);
      options[i].setAttribute('aria-label', name + 'で' + black.f.length + '枚返す');
      options[i].querySelector('b').textContent = name;
      options[i].querySelector('span').textContent = black.f.length + '枚返す';
    });
    explain('ready', hint ? '角から先をたどろう' : (q.path.length + 1) + '手目・黒の番',
      hint ? q.hint : q.prompt, hint ? '説明に戻る' : 'ヒントを見る', () => show(n, false, !hint));
  }

  function respond() {
    corner.hidden = true;
    const { white } = choice;
    display(white, true, choice);
    const other = questions[index].choices.find((o) => !o.white);
    explain('risk', '白が角を取りました', `白はA1に置いて${white.f.map(coord).join('、')}を返しました。この角の白は最後まで返せません。`,
      '黒' + coord(other.black.i) + 'を試す', () => choose(other));
  }

  function choose(option) {
    choice = option;
    const { black, white, explanation } = choice;
    display(black, true, choice);
    marks.forEach((marker) => (marker.hidden = true));
    options.forEach((button, i) => button.setAttribute('aria-pressed', choice === questions[index].choices[i]));
    reset.disabled = false;
    corner.hidden = false;
    corner.disabled = !white;
    if (white) {
      explain('risk', '白はA1に置けます', explanation, '白をA1に置く', respond);
    } else if (index === 0) {
      explain('safe', '正解！ A1を守れます', explanation, '白C1で第2問へ', () => show(1, true));
    } else {
      explain('safe', '正解！ A1を守れます', explanation, '7手目のB2と比較', () => {
        show(0);
        choose(questions[0].choices[0]);
      });
    }
  }

  steps.forEach((step, i) => {
    step.onclick = () => show(i);
    options[i].onclick = () => choose(questions[index].choices[i]);
    marks[i].onclick = () => {
      options[i].focus({ preventScroll: true });
      choose(questions[index].choices[i]);
    };
  });
  corner.onclick = () => {
    next.focus({ preventScroll: true });
    respond();
  };
  reset.onclick = () => {
    options[0].focus({ preventScroll: true });
    show(index);
  };
  // On short screens a tap on the board can otherwise leave the explanation off screen.
  host.addEventListener('click', (event) => {
    if (!event.target.closest('button')) return;
    const area = host.offsetHeight <= innerHeight - 12 ? host : result;
    const rect = area.getBoundingClientRect();
    if (rect.top < 0 || rect.bottom > innerHeight) area.scrollIntoView({ block: 'nearest' });
  });
  show(0);
}

// Reserve the space before in-page navigation. Leave the article responsive
// by making the two game textures on separate turns, only near the board.
async function prepare(host) {
  host.setAttribute('aria-busy', 'true');
  host.hidden = false;
  if (globalThis.IntersectionObserver) {
    await new Promise((resolve) => {
      const observer = new IntersectionObserver(([entry]) => {
        if (!entry.isIntersecting) return;
        observer.disconnect();
        resolve();
      }, { rootMargin: '720px 0px' });
      observer.observe(host);
    });
  }
  const breathe = () => new Promise((resolve) => {
    if (globalThis.requestIdleCallback) requestIdleCallback(resolve, { timeout: 90 });
    else setTimeout(resolve, 0);
  });
  await breathe();
  const wood = surface(720, makeFrame);
  await breathe();
  const felt = surface(704, makeFelt);
  await breathe();
  mount(host, { wood, felt });
  host.removeAttribute('aria-busy');
}

const lab = globalThis.document?.querySelector('.rv-lab');
if (lab?.querySelector('canvas').getContext('2d')) {
  prepare(lab).catch((error) => {
    lab.hidden = true;
    console.warn('練習盤を描画できませんでした。', error);
  });
}
