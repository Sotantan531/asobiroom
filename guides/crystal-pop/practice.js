/* Each example uses the same CrystalGame.play and jewel sprites as the game.
   Only the four-by-four opening position and repeatable refill are specific to this guide. */
(() => {
  'use strict';

  const lessons = [
    {
      rows: ['0010', '2102', '3231', '3024'], mark: 2,
      title: 'ピンクを横に4個そろえよう',
      question: '金枠の青をスワイプ。矢印でも試せます。',
      hint: '青の右にも下にもピンクがあります。右端のピンクを残せるのはどちら？',
    },
    {
      rows: ['4210', '2320', '3244', '0232'], mark: 5,
      title: '緑のT字を作ろう',
      question: '金枠のオレンジをどちらへ動かす？',
      hint: 'T字の横棒には左右の緑、縦棒には下の緑を2個使います。残しておきたい4個を探そう。',
    },
    {
      rows: ['3404', '1221', '00X1', '4113'], mark: 15,
      title: '残り3手。宝箱を落とそう',
      question: '右下のオレンジを上と左、どちらへ？',
      hint: '宝箱の真下の青が消えると、箱が1段落ちて回収できます。縦と横のどちらが箱の下を通るかな？',
    },
  ];
  const directions = { '-1': '左', 1: '右', '-4': '上', 4: '下' };

  function position(Game, lesson) {
    // A fixed random stream keeps all eight swaps free from accidental cascades.
    let seed = 2;
    const game = new Game('easy', () => (seed = seed * 16807 % 2147483647) / 2147483647);
    game.n = 4;
    game.moves = 3;
    game.board = [...lesson.rows.join('')].map(c => c === 'X' ? { c: -1, treasure: true } : { c: +c });
    return game;
  }

  async function tryMove(Game, lesson, a, b) {
    const game = position(Game, lesson);
    const turn = { game };
    const ok = await game.play(a, b, step => {
      if (step === 'swap') {
        turn.aligned = game.board.slice();
        turn.matched = new Set(game.matches().flatMap(run => run.ids));
      }
    });
    if (!ok) return null;
    turn.direction = directions[(a === lesson.mark ? b : a) - lesson.mark];
    turn.bomb = game.board.find(piece => piece.special);
    turn.chest = game.events.find(event => event.type === 'treasure');
    return turn;
  }

  function explanation(lesson, turn, fallen) {
    const { game, bomb, chest } = turn;
    if (lesson === lessons[2]) {
      return chest
        ? ['宝箱を回収！', '青3個で180点、宝箱でさらに700点。1手使って2手戻り、残りは' + game.moves + '手です。']
        : ['箱の右を縦に3個', '真下の青が残るので、宝箱は動きません。残りは' + game.moves + '手。右下のオレンジを上へ動かして比べよう。'];
    }
    if (lesson === lessons[0]) {
      return bomb
        ? ['横のラインボム！', fallen
          ? '一番上に残った左右の矢印が目印です。本編ではピンクとそろえて消すと、横一列に届きます。'
          : '下の段からピンクが入ると、右端もピンクのまま。横4個でラインボムができます。']
        : ['横に3個', '右端のピンクを左へ動かすと、かわりに右端が青に。青を下へ動かした場合と比べよう。'];
    }
    if (bomb?.special === 'big') {
      return ['T字でビッグボム！', fallen
        ? '星印のボムが下まで落ちました。本編では緑とそろえると、ボムを中心に周囲1マスまで消せます。'
        : '縦3個と横3個が交わります。重なる真ん中は1個なので、全部で5個。T字ならビッグボムです。'];
    }
    return bomb
      ? ['縦のラインボム', '緑が縦に4個そろいました。横の緑を両方残すには、どこから緑を入れるといいかな？']
      : ['横に3個', '真下の緑を使うと縦棒が途切れます。下の2個をどちらも残せる交換を探そう。'];
  }

  if (typeof module !== 'undefined') {
    module.exports = { lessons, position, tryMove };
    return;
  }

  const root = document.querySelector('.gem-lesson');
  // The chest sprite uses roundRect. Keep the illustrated lesson on older browsers.
  if (!root || typeof CrystalGame !== 'function' || typeof crystalArt === 'undefined'
      || typeof document.createElement('canvas').getContext('2d')?.roundRect !== 'function') return;

  const find = selector => root.querySelector(selector);
  const problems = [...root.querySelectorAll('.gem-problems button')];
  const frames = [...root.querySelectorAll('.gem-frames button')];
  const board = find('.gem-grid');
  if (getComputedStyle(board).display !== 'grid') return; // Leave the diagram in place if the board CSS failed.
  const choices = find('.gem-directions');
  const sound = find('.gem-audio');
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const pieces = ['ピンクのひし形', '青い六角形', '緑の五角形', 'オレンジの八角形', '紫の角を切った四角形'];
  const animations = new Set();
  let lesson, initial, result, frame, cursor, selected, drag, swiped;
  let revision = 0, playing = false, audible = false;

  const cells = Array.from({ length: 16 }, (_, i) => {
    const button = document.createElement('button');
    button.type = 'button';
    const tile = document.createElement('canvas');
    tile.width = tile.height = 128;
    tile.setAttribute('aria-hidden', 'true');
    button.append(tile);
    board.append(button);
    button.addEventListener('click', event => {
      if (playing || (swiped && event.detail)) return;
      if (frame) return showFrame(0);
      if (selected >= 0 && initial.near(selected).includes(i)) return play(selected, i);
      selected = selected === i ? -1 : i;
      if (audible) crystalAudio.select();
      moveFocus(i);
      highlight();
      if (selected >= 0) note('隣の宝石を選んでね', '上下左右の1マスと交換できます。同じ場所をもう一度選ぶと解除できます。');
      else clue();
    });
    return button;
  });

  function note(title, message, score) {
    find('.gem-note strong').textContent = score ? title + '　' + score + '点' : title;
    find('.gem-note p').textContent = message;
  }
  function clue() {
    note('ヒント', lesson.hint);
  }

  function motion(element, fromTo, duration) {
    if (reduced.matches || !element.animate) return;
    const anim = element.animate(fromTo, { duration, easing: 'ease-in-out' });
    animations.add(anim);
    return anim.finished.catch(() => {}).finally(() => animations.delete(anim));
  }

  function cancelMotion() {
    revision++;
    for (const anim of animations) anim.cancel();
    playing = false;
    drag = null;
  }

  function moveFocus(i) {
    if (cursor !== undefined) cells[cursor].tabIndex = -1;
    cursor = i;
    cells[i].tabIndex = 0;
  }

  function highlight() {
    cells.forEach((cell, i) => {
      cell.setAttribute('aria-pressed', String(i === selected));
      cell.classList.toggle('marked', frame === 0 && i === lesson.mark);
    });
  }

  function draw() {
    const tiles = [initial.board, result?.aligned, result?.game.board][frame];
    board.dataset.frame = frame;
    cells.forEach((cell, i) => {
      const p = tiles[i];
      const ctx = cell.firstChild.getContext('2d');
      ctx.clearRect(0, 0, 128, 128);
      crystalArt.jewel(ctx, p, 64, 64, 126, 0);
      const matched = frame === 1 && result.matched.has(i);
      const name = p.treasure ? '宝箱' : pieces[p.c];
      const kind = p.special === 'big' ? 'ビッグボム' : p.special ? (p.axis === 'h' ? '横' : '縦') + 'のラインボム' : '';
      const label = (1 + Math.floor(i / 4)) + '段目、' + (1 + i % 4) + '列目、' + name;
      cell.setAttribute('aria-label', label + (kind ? '、' + kind : '') + (matched ? '、そろった宝石' : !frame && i === lesson.mark ? '、金枠' : ''));
      cell.classList.toggle('matched', matched);
      cell.classList.toggle('prize', !!kind);
    });
    highlight();
    frames.forEach((button, i) => {
      button.disabled = !result && i > 0;
      button.setAttribute('aria-pressed', String(frame === i));
    });
    for (const choice of choices.children) {
      choice.setAttribute('aria-pressed', String(frame > 0 && choice.dataset.direction === result.direction));
    }
  }

  function animateFall() {
    const { game, chest, aligned } = result;
    if (chest && audible) crystalAudio.treasure();
    if (reduced.matches || !board.animate) return;
    if (chest) {
      const from = aligned.findIndex(p => p.treasure);
      const box = document.createElement('canvas');
      box.className = 'gem-treasure';
      box.setAttribute('aria-hidden', 'true');
      box.width = box.height = 128;
      crystalArt.jewel(box.getContext('2d'), aligned[from], 64, 64, 126, 0);
      cells[from].append(box);
      motion(box, [
        { transform: 'translateY(0)' },
        { transform: 'translateY(100%) scale(1.1)', opacity: 1, offset: .65 },
        { transform: 'translateY(100%) scale(.6)', opacity: 0 }
      ], 380).then(() => box.remove());
    }
    const fresh = [0, 0, 0, 0];
    game.board.forEach((piece, i) => {
      if (!game.fallOrigins.has(piece)) fresh[i % 4]++;
    });
    game.board.forEach((piece, i) => {
      const from = game.fallOrigins.get(piece);
      if (from === i) return;
      const offset = from === undefined ? -fresh[i % 4] : (from - i) / 4;
      const begin = { transform: 'translateY(' + offset * 100 + '%)', opacity: from === undefined ? 0 : 1 };
      motion(cells[i].firstChild, [
        begin, { ...begin, offset: chest ? .4 : .05 },
        { transform: 'translateY(6%)', offset: .84 },
        { transform: 'translateY(0)', opacity: 1 }
      ], chest ? 570 : 340);
    });
  }

  function showFrame(step) {
    cancelMotion();
    frame = step;
    selected = -1;
    board.setAttribute('aria-label', '4行4列の練習盤。' + (step ? 'マスを選ぶと交換前に戻ります。' : '隣り合う2個を選んで交換します。'));
    draw();
    if (!step) {
      find('.gem-question').textContent = lesson.question;
      return clue();
    }
    const piece = lesson === lessons[0] ? '青' : 'オレンジ';
    find('.gem-question').textContent = piece + 'を' + result.direction + 'へ。' +
      (step === 1 ? '次は「落下後」を確認。' : '別の方向でも試そう。');
    note(...explanation(lesson, result, step === 2), result.game.score);
    if (step === 1) {
      if (audible) crystalAudio.chime(1, !!result.bomb);
      for (const i of result.matched) {
        motion(cells[i].firstChild, [{ transform: 'scale(.92)' }, { transform: 'scale(1.15)' }, { transform: 'scale(1)' }], 310);
      }
    } else animateFall();
  }

  async function play(a, b) {
    const wasResult = frame > 0;
    result = null;
    showFrame(0);
    const current = revision;
    const turn = await tryMove(CrystalGame, lesson, a, b);
    if (current !== revision) return;
    if (!turn) {
      if (audible) crystalAudio.reject();
      note('この交換はできません', '縦か横に同じ色が3個以上そろう場所を探してみよう。手数は減りません。');
      for (const i of [a, b]) motion(cells[i].firstChild, [
        { transform: 'translateX(0)' }, { transform: 'translateX(-7%)' },
        { transform: 'translateX(7%)' }, { transform: 'translateX(0)' }
      ], 200);
      return;
    }
    playing = true;
    if (wasResult) await motion(board, [{ opacity: .7 }, { opacity: 1 }], 170);
    if (current !== revision) return;
    if (audible) crystalAudio.swap();
    await Promise.all([a, b].map((i, index) => {
      const other = index ? a : b;
      const x = (other % 4 - i % 4) * 100;
      const y = (Math.floor(other / 4) - Math.floor(i / 4)) * 100;
      return motion(cells[i].firstChild, [
        { transform: 'translate(0,0)' }, { transform: 'translate(' + x + '%, ' + y + '%)' }
      ], 175);
    }));
    if (current !== revision) return;
    result = turn;
    for (const choice of choices.children) {
      if (choice.dataset.direction === turn.direction) choice.lastChild.textContent = turn.game.score + '点';
    }
    showFrame(1);
  }

  function choose(index) {
    lesson = lessons[index];
    initial = position(CrystalGame, lesson);
    result = null;
    problems.forEach((button, i) => button.setAttribute('aria-pressed', String(i === index)));
    find('.gem-task h3').textContent = lesson.title;
    choices.replaceChildren();
    for (const target of initial.near(lesson.mark)) {
      if (!initial.legal(lesson.mark, target)) continue;
      const button = document.createElement('button');
      button.type = 'button';
      button.setAttribute('aria-pressed', 'false');
      const offset = target - lesson.mark;
      button.dataset.direction = directions[offset];
      const arrow = document.createElement('span');
      arrow.setAttribute('aria-hidden', 'true');
      arrow.textContent = ({ '-1': '←', 1: '→', '-4': '↑', 4: '↓' })[offset];
      button.append(arrow, directions[offset] + 'へ', document.createElement('small'));
      button.addEventListener('click', () => play(lesson.mark, target));
      choices.append(button);
    }
    moveFocus(lesson.mark);
    showFrame(0);
  }

  board.addEventListener('keydown', event => {
    const i = cells.indexOf(event.target);
    if (event.key === 'Escape') { showFrame(0); return; }
    const offset = { ArrowUp: -4, ArrowDown: 4, ArrowLeft: -1, ArrowRight: 1 }[event.key];
    if (!offset) return;
    event.preventDefault();
    const j = i + offset;
    if (playing || drag || !initial.near(i).includes(j)) return;
    if (event.shiftKey && frame) {
      if (!event.repeat) showFrame(0);
      return;
    }
    moveFocus(j);
    cells[j].focus({ preventScroll: true });
    if (event.shiftKey && !event.repeat) play(i, j);
  });

  board.addEventListener('pointerdown', event => {
    if (!event.isPrimary || event.button !== 0 || drag) return;
    swiped = false;
    const cell = event.target.closest('button');
    if (!cell || frame || playing) return;
    cell.setPointerCapture(event.pointerId);
    drag = { id: event.pointerId, i: cells.indexOf(cell), x: event.clientX, y: event.clientY, unit: cell.clientWidth };
  });
  function swipe(event) {
    if (drag?.id !== event.pointerId) return;
    const { i, x, y, unit } = drag;
    const dx = event.clientX - x, dy = event.clientY - y;
    const release = event.type === 'pointerup';
    if (release) drag = null;
    if (Math.max(Math.abs(dx), Math.abs(dy)) < unit * (release ? .22 : .4)) return;
    drag = null;
    swiped = true;
    const target = i + (Math.abs(dx) > Math.abs(dy) ? Math.sign(dx) : 4 * Math.sign(dy));
    if (initial.near(i).includes(target)) play(i, target);
  }
  board.addEventListener('pointermove', swipe);
  board.addEventListener('pointerup', swipe);
  // Keep a quick swipe from starting a browser fling that swallows the next tap.
  board.addEventListener('touchmove', event => {
    if (swiped && event.touches.length === 1 && event.cancelable) event.preventDefault();
  }, { passive: false });
  for (const type of ['pointercancel', 'lostpointercapture']) board.addEventListener(type, event => {
    if (drag?.id === event.pointerId) drag = null;
  });

  problems.forEach((button, i) => button.addEventListener('click', () => choose(i)));
  frames.forEach((button, i) => button.addEventListener('click', () => showFrame(i)));
  if (typeof crystalAudio !== 'undefined' && (window.AudioContext || window.webkitAudioContext)) {
    crystalAudio.toggle(false); // Start silent. The guide never starts music or persists settings.
    sound.hidden = false;
    const toggle = () => {
      audible = crystalAudio.toggle(false);
      sound.setAttribute('aria-pressed', String(audible));
      sound.title = audible ? '効果音をオフ' : '効果音をオン';
    };
    sound.addEventListener('click', toggle);
    document.addEventListener('visibilitychange', () => { if (document.hidden && audible) toggle(); });
  }

  cells.forEach(cell => { cell.tabIndex = -1; });
  choose(new URLSearchParams(location.search).get('lesson') === 't-shape' ? 1 : 0);
  root.hidden = false;
  document.querySelector('.gem-print').hidden = true;
})();
