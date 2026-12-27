'use strict';
// Only the dedicated lesson document can select the read-only practice rules.
// Query parameters on the normal game can never change an eligible score.
const checkoutDrill = document.body.dataset.drill === 'checkout' ? guidePractice : null;
const gameClock = globalThis.AsobiRoom?.clock ?? globalThis;
const $ = (id) => document.getElementById(id),
  nums = [20, 1, 18, 4, 13, 6, 10, 15, 2, 17, 3, 19, 7, 16, 8, 11, 14, 9, 12, 5],
  targets = [20, 19, 18, 17, 16, 15, 25];
const levels = [
  ['C', 2, 42, 1.4],
  ['CC', 4, 52, 1.8],
  ['B', 6, 62, 2.2],
  ['BB', 8, 72, 2.6],
  ['A', 10, 82, 3],
  ['AA', 14, 105, 3.85],
  ['SA', 18, 132, 4.85],
];
let mode = '501',
  level = 2,
  round,
  player,
  scores,
  marks,
  darts,
  log,
  startScore,
  over,
  timer,
  gesture,
  busy;
let countedDartsMatch = false;
let online = null;
const is01 = () => !isNaN(Number(mode)),
  cap = () => checkoutDrill ? 1 :
    online?.active && is01()
      ? 15
      : mode === 'balloon'
        ? 20
        : cricket()
          ? 20
          : is01()
            ? +mode >= 701
              ? 20
              : 15
            : 8;
function polar(r, a) {
  return [r * Math.sin(a), -r * Math.cos(a)];
}
const rad = Math.PI / 10;
function wedge(inner, outer, i) {
  let a = (i - 0.5) * rad,
    b = a + rad;
  return (
    'M' +
    polar(inner, a) +
    ' L' +
    polar(outer, a) +
    ' A' +
    outer +
    ' ' +
    outer +
    ' 0 0 1 ' +
    polar(outer, b) +
    ' L' +
    polar(inner, b) +
    ' A' +
    inner +
    ' ' +
    inner +
    ' 0 0 0 ' +
    polar(inner, a) +
    'Z'
  );
}
function circle(r, fill, stroke = 'none') {
  return '<circle r="' + r + '" fill="' + fill + '" stroke="' + stroke + '"/>';
}
// A local turn has one clock. Menus and visibility changes preserve the
// remaining flight/delay instead of allowing the CPU to play behind them.
let waiting = null,
  suspended = false,
  resultPage = null,
  impacts = [],
  onlineLast = -1;
const paused = () => suspended || document.hidden || $('modal').open || !!online?.panel?.open;
function clearWait() {
  gameClock.clearTimeout(timer);
  timer = 0;
  waiting = null;
}
function resumeWait() {
  if (!waiting || paused() || timer) return;
  const job = waiting;
  job.at = gameClock.performance.now();
  timer = gameClock.setTimeout(() => {
    if (waiting !== job) return;
    timer = 0;
    if (paused()) {
      job.ms = 0;
      return;
    }
    waiting = null;
    job.fn();
  }, job.ms);
}
function schedule(fn, ms) {
  clearWait();
  waiting = { fn, ms };
  resumeWait();
}
// Skip only the post-turn presentation. Never advance a flight or CPU aim.
function finishPause() {
  if (paused() || !busy || !waiting || flight || online?.active || over) return false;
  const { fn } = waiting;
  clearWait();
  fn();
  return true;
}
function closeTurn(fn, ms) {
  if (stuck.length && motionOK()) {
    reviewAt = arenaClock.performance.now() + (ms > 1500 ? 530 : 245);
    requestDraw();
  }
  busy = true;
  schedule(fn, ms);
  hint();
}
function pauseGame() {
  if (suspended) return;
  suspended = true;
  if (waiting && timer) {
    gameClock.clearTimeout(timer);
    timer = 0;
    waiting.ms = Math.max(0, waiting.ms - (gameClock.performance.now() - waiting.at));
  }
  cancelInput();
  freezeField(true);
  stopAudio();
  document.body.classList.add('paused');
}
function resumeGame() {
  if (!suspended || document.hidden || $('modal').open || online?.panel.open) return;
  suspended = false;
  document.body.classList.remove('paused');
  freezeField(false);
  resumeWait();
  if (countedDartsMatch) startMusic();
  hint();
}
function reset() {
  countedDartsMatch = false;
  leg = 0;
  legs = [0, 0];
  first = 0;
  onlineLast = -1;
  beginLeg();
}
function beginLeg() {
  resultPage = null;
  clearWait();
  cancelField();
  clearLights();
  stopAudio();
  if (!checkoutDrill) rankedThrows = [0, 0];
  impacts = [];
  mode = currentMode();
  round = 1;
  player = first;
  pot = 50;
  scores = rules.bonus.map((v) => (is01() ? Math.max(2, +mode - v) : mode === 'cut' ? -v : v));
  marks = [{}, {}];
  darts = [];
  log = [];
  startScore = scores[player];
  over = busy = false;
  gesture = null;
  partyBegin();
  drawBoard();
  $('flash').textContent = '';
  render();
  if (aiTurn()) schedule(cpu, 550);
}
function hint() {
  document.body.classList.remove('aiming');
  const s = over
    ? '対戦終了'
    : busy && waiting
      ? 'ボードをタップで次へ'
      : online?.active && !online.canPlay()
        ? online.sending
          ? '投球を送信中…'
          : '相手の投球を待っています'
        : aiTurn()
          ? 'CPUが投球中'
          : matchMedia('(pointer:coarse)').matches
            ? '下から上に短くスワイプ'
            : '上へ素早くドラッグ · 矢印＋Space';
  $('swipeHint').textContent = s;
}
function ruleHint() {
  if (partyMode()) return party.message || '盤上の数字を狙おう';
  if (cricket()) return mode === 'cut' ? '15〜20とブルを各3回。失点の少ない側が勝ち' : '15〜20とブルを各3マーク';
  if (is01())
    return (
      { open: '残りを0に', double: 'ダブルアウト', master: 'マスターアウト' }[rules.out] +
      (rules.bull === 'split' ? ' · ブル25 / 50' : ' · ブル50')
    );
  if (mode === 'multi') return 'この投球は ' + Math.min(3, darts.length + 1) + ' 倍';
  if (mode === 'jack') return 'ブルでポット獲得';
  if (mode === 'cc') return '対象の数字だけが有効';
  if (mode === 'center') return '中心に近いほど高得点 · 最大600';
  if (mode === 'eagle') return 'ブルのみ有効 · 25 / 50';
  return '8ラウンドの合計点で勝負';
}
function slot(h, i) {
  if (!h?.label) return '<span class="slot empty"><i></i> ' + (i + 1) + '</span>';
  const color = h.bust ? 'bust' : h.n === 25 ? 'bull' : h.m === 3 ? 'triple' : !h.n ? 'off' : 'landed';
  return '<span class="slot ' + color + '">' + h.label + '</span>';
}
function render() {
  checkout(checkoutDrill?.suggest);
  cricketLights();
  const target = round === 8 ? 'ALL' : targets[round - 1] === 25 ? 'BULL' : targets[round - 1];
  const match = matchPlay();
  const title = checkoutDrill ? 'ダブルアウト' : match
    ? leg === 1 && mode === 'cr'
      ? 'CRICKET'
      : names[mode]
    : rules.entry === 'duel'
      ? '501 CPU DUEL'
      : names[mode];
  $('mode').textContent = title;
  $('mode').classList.toggle('long', title.length >= 12);
  $('round').textContent = checkoutDrill ? '練習 · 3投' : (match ? 'LEG ' + (leg + 1) + '  ·  ' : '') + 'R ' + round + ' / ' + cap();
  const current = online?.active ? (online.seat === player ? 'あなた' : '相手') : labelFor(player);
  $('turn').textContent =
    (over ? 'ゲーム終了' : current + 'の番') +
    (mode === 'cc' ? ' · 狙い ' + target : mode === 'jack' ? ' · ポット ' + pot : '');
  const length = mode === 'balloon' ? 1 : 3;
  $('ammo').textContent = '残り' + Math.max(0, length - darts.length) + '投';
  $('scores').innerHTML = scores
    .slice(0, solo() ? 1 : 2)
    .map((v, p) => {
      const who = checkoutDrill ? '記録対象外' : labelFor(p) + (p && rules.opponent === 'cpu' ? ' · ' + levels[effectiveLevel()][0] : '');
      const code = checkoutDrill ? '残り点数' : match
        ? legs[p] + ' LEG'
        : rules.opponent === 'local'
          ? p === first
            ? '先攻'
            : '後攻'
          : online?.active && p === online.seat
            ? 'YOU'
            : 'P' + (p + 1);
      return (
        '<div class="score ' +
        (p === player ? 'active' : '') +
        '"><div class="who"><small>' +
        code +
        '</small><b>' +
        who +
        '</b></div><strong class="' +
        (Math.abs(v) >= 10000 ? 'big' : '') +
        '">' +
        v +
        '</strong></div>'
      );
    })
    .join('');
  $('marks').hidden = !cricket();
  $('marks').innerHTML = cricket()
    ? targets
        .map(
          (n) =>
            '<div class="markrow" data-territory="' +
            cricketState(n) +
            '"><span>' +
            mark(0, n) +
            '</span><b>' +
            (n === 25 ? 'BULL' : n) +
            '</b><span>' +
            mark(1, n) +
            '</span></div>',
        )
        .join('')
    : '';
  partyRender();
  $('lane').innerHTML = Array.from({ length }, (_, i) => slot(darts[i], i)).join('');
  const flash = $('flash');
  if (!$('out').textContent && !flash.textContent) flash.textContent = ruleHint();
  $('out').hidden = !$('out').textContent;
  flash.hidden = !flash.textContent;
  $('history').innerHTML = log.length
    ? log.slice(-4).reverse().map(logLine).join('')
    : '<div class="empty">次の一投がここに残ります。</div>';
  $('recent').hidden = cricket() || partyMode();
  document.body.classList.toggle('network', !!online?.started);
  document.body.classList.toggle('special', !!(cricket() || partyMode()));
  document.body.classList.toggle('first', !impacts.length && !over);
  hint();
}
function logLine(t) {
  return '<div class="record"><small>' + t[0] + '</small><b>' + t[1] + '</b></div>';
}
function mark(p, n) {
  return ['–', '／', '×', '◎'][marks[p][n] || 0];
}
function remember(x, y, h, label, award = '', p = player, r = round, index = darts.length) {
  log.push(['R' + r + ' · ' + labelFor(p) + ' · ' + index, label]);
  impacts.push({ x, y, p, r, h, award });
}
function react(p) {
  if (!motionOK()) return;
  const score = $('scores').children[p]?.querySelector('strong');
  const last = $('lane').children[darts.length - 1];
  score?.animate?.([{ transform: 'scale(1.12)' }, { transform: 'scale(1)' }], {
    duration: 190,
    easing: 'ease-out',
  });
  last?.animate?.([{ transform: 'translateY(-3px) scale(1.09)' }, { transform: 'translateY(0) scale(1)' }], {
    duration: 192,
    easing: 'ease-out',
  });
}
function reviewPlot(shooter) {
  const host = $('grouping');
  if (!host) return;
  const group = impacts.filter((h) => h.p === shooter);
  const paint = BOARD_THEMES[boardTheme];
  let picture = circle(208, '#0f1a22', '#405763');
  nums.forEach((n, i) => {
    for (const [k, lo, hi, m] of bands) {
      const color = m === 1 ? (i % 2 ? '#596978' : '#2b3742') : i % 2 ? paint.green : paint.red;
      picture += '<path fill="' + color + '" stroke="#0d1a24" stroke-width="1.45" d="' + wedge(lo, hi, i) + '"/>';
    }
    const [x, y] = polar(188, i * rad);
    picture +=
      '<text x="' +
      x +
      '" y="' +
      (y + 7) +
      '" font-size="22" font-weight="700" fill="white" text-anchor="middle">' +
      n +
      '</text>';
  });
  picture += circle(boardSize.bull, paint.outer || paint.green) + circle(boardSize.innerBull, paint.inner || paint.red);
  for (const { x, y } of group) {
    if (Math.hypot(x, y) > boardSize.edge) continue;
    picture += '<circle cx="' + x + '" cy="' + y + '" r="6" fill="#fff8a3" stroke="#180e10" stroke-width="2.3"/>';
  }
  host.innerHTML = picture;
  const stat = (value, d) => '<span><b>' + value + '</b>' + d + '</span>';
  $('summary').innerHTML =
    stat(group.length, '投球') +
    stat(group.filter((m) => !m.h.n).length, '盤外') +
    stat(group.filter((m) => m.h.n === 25).length, 'ブル') +
    stat(group.filter((m) => m.h.m === 3).length, 'トリプル');
  for (const button of document.querySelectorAll('[data-shooter]'))
    button.setAttribute('aria-pressed', String(+button.dataset.shooter === shooter));
}
function end(w) {
  if (over) return;
  if (checkoutDrill) return checkoutDrill.finish();
  window.asobiPlayer?.record('darts', 'clear');
  over = true;
  busy = false;
  clearWait();
  recordResults(w);
  if (matchPlay() && w >= 0) legs[w]++;
  render();
  const more = matchPlay() && Math.max(...legs) < 2;
  const title = partyMode()
    ? partyTitle(w)
    : solo()
      ? '練習終了'
      : w < 0
        ? '引き分け'
        : labelFor(w) + (more ? ' がレッグ獲得' : 'の勝利！');
  const result = partyMode()
    ? partyResult()
    : solo()
      ? scores[0] + ' 点'
      : labelFor(0) + ' ' + scores[0] + '　対　' + labelFor(1) + ' ' + scores[1];
  const toggle = solo()
    ? ''
    : scores.map((v, p) => '<button data-shooter="' + p + '">' + labelFor(p) + '</button>').join('');
  resultPage = () => {
    show(
      '<div class="finalHead"><small>' +
        names[mode] +
        ' ／ ' +
        round +
        ' ラウンド</small><h2>' +
        title +
        '</h2><strong>' +
        result +
        (matchPlay() ? '<br>獲得レッグ　' + legs.join(' − ') : '') +
        '</strong></div>' +
        '<div class="review"><svg id="grouping" viewBox="-212 -212 424 424" aria-label="得点エリア内の着弾位置"></svg><div><div class="switch">' +
        toggle +
        '</div><div id="summary"></div></div></div>' +
        '<small id="rankStatus"></small><div class="buttons"><button onclick="setup()">設定変更</button><button class="primary" id="nextGame">' +
        (more ? (w < 0 ? '同じレッグを再戦' : '次のレッグへ') : 'もう一度遊ぶ') +
        '</button></div>',
      'result',
    );
    // The online scoreboard contains both profile names. Export only the
    // game rule, scores and anonymous sides, even for text-only sharing.
    const summary = rules.opponent === 'online'
      ? [names[mode], 'P1 '+scores[0]+'　対　P2 '+scores[1], round+' ラウンド']
      : [title, names[mode], String(result).replace(/<[^>]*>/g, '')];
    window.asobiShare?.mount($('rankStatus'), 'darts', summary);
    updateRankStatus();
    for (const button of document.querySelectorAll('[data-shooter]'))
      button.onclick = () => reviewPlot(+button.dataset.shooter);
    reviewPlot(0);
    $('nextGame').onclick = () => {
      closeModal();
      unlockSound();
      if (!more) reset();
      else {
        if (w >= 0) leg++;
        first = 1 - first;
        beginLeg();
      }
      arcadeCue('start');
    };
  };
  resultPage();
  arcadeCue(w < 0 ? 'draw' : 'finish');
}
function advance() {
  clearLights();
  effect = null;
  $('burst').hidden = true;
  const complete = solo() || player !== first;
  if (complete && round >= cap()) {
    const d = scores[0] - scores[1];
    end(solo() ? 0 : d === 0 ? -1 : (is01() || mode === 'cut' ? d < 0 : d > 0) ? 0 : 1);
    return;
  }
  arcadeCue('turn');
  if (complete) round++;
  player = solo() ? 0 : 1 - player;
  startScore = scores[player];
  darts = [];
  busy = false;
  resetPins();
  $('flash').textContent = '';
  render();
  if (aiTurn()) schedule(cpu, 450);
}
function play(x, y) {
  if (online?.active) {
    if (online.canPlay()) {
      const netGeneration = online.generation,
        seq = online.seq;
      const request = online.move({ x, y });
      hint();
      request.then((ok) => {
        if (online.generation !== netGeneration) return;
        if (!ok && seq === online.seq) {
          syncPins(online.state?.darts.hits || [], false);
          $('flash').textContent = '未送信 · 接続を確認してください';
          $('flash').hidden = false;
        }
        hint();
      });
    }
    return;
  }
  if (over) return;
  if (!countedDartsMatch) {
    countedDartsMatch = true;
    if (!checkoutDrill) window.asobiActivity?.play('darts');
  }
  if (!checkoutDrill) rankedThrows[player]++;
  let h = hit(x, y),
    label = h.label,
    bust = false,
    win = false;
  h.available = (marks[player][h.n] || 0) < 3 || (marks[1 - player][h.n] || 0) < 3;
  darts.push(h);
  if (partyMode()) {
    partyThrow(h, x, y);
    return;
  }
  if (is01()) {
    scores[player] -= pointsOf(h);
    if (
      scores[player] < 0 ||
      (scores[player] === 0 && !finishes(h)) ||
      (scores[player] === 1 && rules.out !== 'open')
    ) {
      scores[player] = startScore;
      bust = true;
      label += ' · BUST';
    } else win = scores[player] === 0;
  } else if (cricket()) {
    if (targets.includes(h.n)) {
      let old = marks[player][h.n] || 0;
      marks[player][h.n] = Math.min(3, old + h.m);
      if ((marks[1 - player][h.n] || 0) < 3)
        scores[mode === 'cut' ? 1 - player : player] += Math.max(0, old + h.m - 3) * h.n;
      win =
        targets.every((n) => marks[player][n] === 3) &&
        (mode === 'cut' ? scores[player] <= scores[1 - player] : scores[player] >= scores[1 - player]);
    }
  } else {
    const gain = trainingScore(h, x, y);
    scores[player] += gain;
    label += ' +' + gain;
  }
  h.bust = bust;
  presentHit(x, y, h, bust, win && is01());
  const turnDone = win || bust || darts.length === 3;
  const earned = is01() ? startScore - scores[player] : scores[player] - startScore;
  const award =
    turnDone && !bust
      ? awardFor(
          darts,
          cricket() ? 'cr' : mode,
          ['center', 'jack', 'multi'].includes(mode) ? darts.reduce((sum, v) => sum + pointsOf(v), 0) : earned,
        )
      : '';
  if (award) {
    celebrate(award);
    label += ' · ' + award;
  }
  if (!checkoutDrill && turnDone && player === 0 && !bust && (is01() || mode === 'cu')) {
    window.asobiPlayer?.result?.('darts', {
      bull: darts.filter(d => d.n === 25).length,
      turn: darts.length === 3 ? earned : undefined,
      out: is01() && win ? earned : undefined,
    });
  }
  remember(x, y, h, label, award);
  $('flash').textContent = award ? label.slice(0, -(' · ' + award).length) : label;
  render();
  react(player);
  if (turnDone) {
    closeTurn(win ? () => end(player) : advance, award ? 2350 : 900);
  } else if (aiTurn()) schedule(cpu, 720);
}
function show(html, kind = 'menu') {
  pauseGame();
  const modal = $('modal');
  modal.dataset.kind = kind;
  $('content').innerHTML = html;
  const heading = modal.querySelector('h2');
  if (heading) {
    heading.id = 'modalTitle';
    heading.tabIndex = -1;
    heading.setAttribute('autofocus', '');
  }
  if (!modal.open) modal.showModal();
  else heading?.focus({ preventScroll: true });
  modal.scrollTop = 0;
}
function closeModal() {
  if ($('modal').open) $('modal').close();
  resumeGame();
}
$('modal').onclose = resumeGame;
$('modal').oncancel = (e) => {
  if (over) {
    e.preventDefault();
    if ($('modal').dataset.kind !== 'result') resultPage?.();
  }
};
$('settings').onclick = () => {
  if (checkoutDrill) return checkoutDrill.retry();
  if (online?.started) {
    online.open();
    return;
  }
  setup();
};
const guide = [
  '狙いたい方向に素早く払って離すと投球。離す直前の動きが遅いとキャンセルされ、残りの矢は減りません。離した位置から、速く払うほどその方向へ遠く飛びます。目安は盤の下半分から真上へ、ゲージの白線付近で離します。矢印キーはShiftと一緒に押すと微調整できます。01では上がれる手順の次の得点エリアが水色に光ります。PCはドラッグのほか、矢印で離す位置を調整してスペースを押し、強さを決めて離すと上向きに投げられます。',
  '<b>01</b>　残りをぴったり0点にすると勝利。超えるとバーストし、そのターンの開始点に戻ります。ルール・ハンデで上がり方とブルの配点を変更できます。ダブルアウトはダブルかインブル、マスターアウトはダブル・トリプル・ブルで上がれます。',
  '<b>CRICKET</b>　15〜20とブルを各3マーク。相手が閉じるまで超過マークで加点。P1の陣地はオレンジ、P2の陣地は青。両者が3マークすると消灯します。全て閉じ、同点以上なら勝利。',
  '<b>COUNT-UP</b>　8ラウンドの合計点を競います。クリケット版は20から15、ブルの順に狙い、最終回は全対象が有効です。',
  '<b>PARTY</b>　設定のカテゴリーから6種類を選べます。バルーンは1投交代・割ったら負け。宝さがしはコインと罠、陣取りは数字の奪い合い、ぴったりは3投合計のお題です。詳しいルールはゲーム設定に表示。CPU・ローカル2人・ひとりに対応。ボード色はゲーム設定で保存できます。',
  '1ターン3投。上限ラウンドでは01は残りが少ない側、カットスロートは失点が少ない側、その他は得点が多い側の勝ちです。',
];
function helpPage(i) {
  show(
    '<h2>遊び方</h2><p>' +
      guide[i] +
      '</p><p><a href="/guides/darts/" target="_blank" rel="noopener">詳しい遊び方 ↗</a></p><div class="guideNav"><button ' +
      (i === 0 ? 'disabled' : '') +
      ' onclick="helpPage(' +
      (i - 1) +
      ')">前へ</button><span>' +
      (i + 1) +
      ' / ' +
      guide.length +
      '</span><button ' +
      (i === guide.length - 1 ? 'disabled' : '') +
      ' onclick="helpPage(' +
      (i + 1) +
      ')">次へ</button></div><div class="buttons"><button onclick="closeModal()">ゲームに戻る</button></div>',
  );
}
$('help').onclick = () => checkoutDrill ? checkoutDrill.help() : helpPage(0);
$('logOpen').onclick = () =>
  show(
    '<h2>投球記録</h2>' +
      (log.length ? log.slice().reverse().map(logLine).join('') : '<p>最初の1投を投げてみよう。</p>') +
      '<div class="buttons"><button onclick="closeModal()">ゲームに戻る</button></div>',
  );
function openKit() {
  show(
    '<h2>詳細設定</h2><div class="kitTabs"><button id="partsTab">パーツ</button><button id="tuneTab">重量・音量</button></div>' +
      workshop() +
      '<div class="buttons"><button id="kitBack">ゲーム設定に戻る</button></div>',
  );
  $('modal').dataset.kind = 'kit';
  wireWorkshop();
  const tabs = [$('partsTab'), $('tuneTab')];
  function tab(i) {
    document.querySelector('.workshop').dataset.tab = i;
    tabs.forEach((btn, k) => btn.setAttribute('aria-pressed', k === i));
    previewKit();
  }
  tabs.forEach((btn, i) => (btn.onclick = () => tab(i)));
  tab(0);
  $('kitBack').onclick = () => setup(true);
}
function onlineText(t) {
  return String(t).replace(
    /[&<>"']/g,
    (c) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[c],
  );
}
// In an online match the Worker owns the scores, checkout, leg length and
// turn. A poll can arrive between two throws and may skip an animation.
let localRules, lastRoomSeq = -1;
function connect() {
  return new window.AsobiOnline('darts', {
    menu(open) {
      if (open) pauseGame();
      else resumeGame();
    },
    start(s) {
      lastRoomSeq = -1;
      localRules = rules;
      closeModal();
      rules = {
        entry: s.options.mode,
        opponent: 'online',
        out: s.options.out,
        bull: s.options.bull,
        bonus: [0, 0],
      };
      reset();
      countedDartsMatch = true;
      window.asobiActivity?.play('darts');
    },
    state(s) {
      clearWait();
      if (s.phase === 'ended' || s.turn !== online.seat) {
        flight = null;
        cancelInput();
      }
      const d = s.darts;
      const last = s.last;
      const newShot = last && last.id !== onlineLast;
      // Awards are cosmetic. Require a complete consecutive turn from
      // this client or the authoritative state, never infer missing hits.
      const consecutive = last?.player === player && online.seq === lastRoomSeq + 1;
      const previous = consecutive ? darts : [];
      const priorMarks = marks;
      lastRoomSeq = online.seq;
      mode = s.options.mode;
      player = s.turn;
      scores = [...d.scores];
      marks = structuredClone(d.marks);
      first = d.first;
      startScore = d.start;
      round = d.round;
      darts = (d.hits || []).map((h) => hit(h.x, h.y));
      over = s.phase === 'ended';
      busy = false;
      if (newShot) {
        onlineLast = last.id;
        const h = hit(last.x, last.y);
        if (consecutive && cricket()) {
          // A triple can close a target. WHITE HORSE needs its state before the hit.
          h.available = priorMarks[0][h.n] !== 3 || priorMarks[1][h.n] !== 3;
          if (last.player === s.turn) {
            previous.forEach((old, i) => { if (darts[i]) darts[i].available = old.available; });
            if (darts.length) darts.at(-1).available = h.available;
          }
        }
        const label = h.label + (last.bust ? ' · BUST' : '');
        const group = last.player === s.turn ? darts : [...previous, h];
        const award =
          !last.bust && group.length === 3
            ? awardFor(
                group,
                mode,
                group.reduce((n, a) => n + pointsOf(a), 0),
              )
            : '';
        const endedTurn = last.player !== s.turn;
        const r = endedTurn && last.player !== first ? round - 1 : round;
        remember(
          last.x,
          last.y,
          h,
          label + (award ? ' · ' + award : ''),
          award,
          last.player,
          r,
          endedTurn ? '終' : d.count,
        );
        $('flash').textContent = label;
        presentHit(last.x, last.y, h, last.bust, over && is01() && scores[last.player] === 0);
        if (award && !over && !paused()) celebrate(award);
      }
      syncPins(d.hits || [], s.turn !== online.seat);
      render();
      if (newShot) react(last.player);
      if (!over) return;
      if (suspended && $('modal').open) closeModal();
      const title = s.winner < 0 ? '引き分け' : s.winner === online.seat ? 'あなたの勝利！' : '相手の勝利';
      resultPage = () => {
        show(
          '<h2>' +
            title +
            '</h2><p>' +
            onlineText(s.message || '対戦終了') +
            '</p><p>' +
            names[mode] +
            '　あなた ' +
            scores[online.seat] +
            ' 対 ' +
            scores[1 - online.seat] +
            ' 相手</p><div class="buttons"><button id="soloBack">ローカルに戻る</button><button class="primary" id="onlineAgain">オンライン対戦へ</button></div>',
          'result',
        );
        window.asobiShare?.mount($('onlineAgain').parentElement, 'darts', [
          title, names[mode], 'あなた '+scores[online.seat]+'　対　'+scores[1-online.seat]+' 相手',
        ]);
        $('onlineAgain').onclick = () => {
          closeModal();
          online.leave();
          online.open();
        };
        $('soloBack').onclick = () => {
          closeModal();
          online.leave();
        };
      };
      resultPage();
      arcadeCue(s.winner < 0 ? 'draw' : 'finish');
    },
    leave() {
      rules = localRules || { entry: '501', opponent: 'cpu', out: 'open', bull: 'fat', bonus: [0, 0] };
      localRules = null;
      reset();
    },
  });
}
const favoritesKey = 'asobiroom.catalog.favorites.v1';
let savedGames = new Set();
function refreshPreferences() {
  let theme;
  try {
    theme = localStorage.getItem('asobiroom-theme');
    const games = JSON.parse(localStorage.getItem(favoritesKey) || '[]');
    if (Array.isArray(games)) savedGames = new Set(games);
  } catch {}
  const dark = theme === 'dark' || (theme !== 'light' && matchMedia('(prefers-color-scheme:dark)').matches);
  document.documentElement.dataset.asobiTheme = dark ? 'dark' : 'light';
  if (!checkoutDrill) repaintFavorite();
}
function repaintFavorite() {
  $('favorite').textContent = savedGames.has('darts') ? '♥' : '♡';
  $('favorite').setAttribute('aria-pressed', String(savedGames.has('darts')));
}
if (!checkoutDrill) $('favorite').onclick = () => {
  if (savedGames.has('darts')) savedGames.delete('darts');
  else savedGames.add('darts');
  try {
    localStorage.setItem(favoritesKey, JSON.stringify([...savedGames]));
  } catch {}
  repaintFavorite();
};
$('sound').onclick = () => toggleMute(!checkoutDrill);
addEventListener('storage', refreshPreferences);
matchMedia('(prefers-color-scheme:dark)').addEventListener?.('change', refreshPreferences);
document.addEventListener('visibilitychange', () => (document.hidden ? pauseGame() : resumeGame()));
addEventListener('pagehide', () => {
  pauseGame();
  stopAudio();
});
addEventListener('pageshow', resumeGame);
document.addEventListener('keydown', (e) => {
  if (paused() || e.ctrlKey || e.metaKey || e.altKey || e.defaultPrevented) return;
  if (e.key === 'Escape') {
    e.preventDefault();
    if (gesture || charging || keyboard.shown) {
      cancelInput();
      hint();
    } else $(checkoutDrill ? 'help' : 'settings').click();
  }
  if (document.activeElement !== rig() && ['ArrowUp', 'ArrowDown', 'ArrowRight', 'ArrowLeft'].includes(e.key)) {
    rig().focus({ preventScroll: true });
    rig().onkeydown(e);
  }
});
refreshPreferences();
setLevel();
installThrow();
if (checkoutDrill) checkoutDrill.configure();
reset();
if (!checkoutDrill && window.AsobiOnline) {
  online = connect();
  $('netAnchor').append(online.bar);
  $('onlineButton').onclick = () => {
    unlockSound();
    online.open();
  };
} else if (!checkoutDrill) {
  $('onlineButton').disabled = true;
  $('onlineButton').textContent = '対戦サーバー未接続';
}

globalThis.AsobiRoom?.connect({
  active: () => countedDartsMatch && !over,
  online: () => !!online?.active && online.started && !over,
});
document.addEventListener('asobi:menuopen', () => {
  if (gesture || charging) {
    cancelInput();
    document.body.classList.remove('aiming');
    hint();
  }
});
