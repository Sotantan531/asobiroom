// The guide loads the game's 01 rules (modes.js) on their own. A tap is an
// exact hit, so no aiming, match state, player profile or leaderboard is needed.
(() => {
  'use strict';
  if (typeof finishes !== 'function' || typeof pointsOf !== 'function') return;

  const root = document.querySelector('.out-lab');
  const double21 = new URLSearchParams(location.search).get('lesson') === 'double21';
  if (double21) {
    const section = root.closest('section');
    section.querySelector('h2').textContent = '残り21点。あと2投でダブルアウトを狙おう';
    section.querySelector('h2 + p').textContent = '最初にシングルの19か20を選んでから、次に狙う区画を選びます。3つのルールで結果を比べましょう。';
    root.querySelector('.out-header span').textContent = '残り21点から';
    root.querySelector('.out-log li:last-child').remove();
    root.querySelector('.out-targets').replaceChildren(...['S19', 'S20', 'D1', 'S1', 'S2', 'D2'].map(key => {
      const b = document.createElement('button');
      b.type = 'button';
      b.textContent = b.value = key;
      const score = document.createElement('span');
      score.textContent = read(b).v + '点';
      b.append(score);
      return b;
    }));
    const standard = document.createElement('a');
    standard.href = './#practice';
    standard.textContent = '残り60点の練習へ';
    root.after(standard);
  }
  const rows = root.querySelectorAll('[data-out]');
  const logs = root.querySelectorAll('.out-log li');
  const targets = root.querySelectorAll('.out-targets button');
  const note = root.querySelector('.out-comparison p');
  const undo = root.querySelector('.out-undo');
  const reset = root.querySelector('.out-reset');
  const initial = double21 ? 21 : 60;
  const hits = [];

  function read(button) {
    const key = button.value;
    const n = Number(key.slice(1));
    const m = 'SDT'.indexOf(key[0]) + 1;
    return { key, n, m, v: n * m, button };
  }

  function compare(out, balance, last) {
    if (balance < 0 || (balance === 1 && out !== 'open')) return 'bust';
    if (balance > 0) return hits.length === logs.length ? 'left' : 'open';
    // finishes() reads the active out rule. Keep the original setting intact.
    const saved = rules.out;
    try {
      rules.out = out;
      return finishes(last) ? 'win' : 'bust';
    } finally {
      rules.out = saved;
    }
  }

  function explain(balance, last) {
    if (double21) {
      if (!last) return 'S19とS20。次にダブルで0点にできるのは？';
      if (hits[0].key === 'S20') return '残り1点ではダブルで上がれません。オープンアウトならS1も使えます。';
      if (balance === 2) return 'あと2点。1の外側にある細いダブルを狙いましょう。';
      if (balance === 0 && last.m === 2) return 'S19 → D1で21点！ 3つのルールで成功です。';
      if (balance === 0) return 'ぴったりでも最後がシングル。2点をD1で取るとダブルアウトになります。';
      return balance < 0 ? '21点を超えました。1本戻して選び直しましょう。' : '残り1点。S19の次はD1を選びましょう。';
    }
    if (!last) return 'まずは T20 を選び、60点を一度に取ってみよう。';
    if (balance < 0) return '残りを' + Math.abs(balance) + '点超えました。3つともバーストで、投げる前の60点に戻ります。';
    if (balance === 0) {
      if (last.m === 2) return last.key + 'でぴったり0点。最後がダブルなら3つとも上がれます。';
      if (last.m === 3) return 'トリプルで0点。ダブルアウトだけはバーストです。次は S20 → D20 を試そう。';
      return 'シングルで0点。オープンアウトだけが成功です。' +
        (last.n === 20 ? '最後を同じ20点の D10 に変えてみよう。' : '本編ならダブル5でも10点を取れます。');
    }
    if (hits.length === logs.length) return '3投を終えて残り' + balance + '点。バーストではないので、次のターンに持ち越します。';
    if (hits.length === 2) {
      if (balance === 40) return '最後の1本。ダブル20なら残り40点を一度に取れます。';
      if (balance === 30) return 'あと1本。T10 で0点にできますが、ダブルアウトで上がるには本編のダブル15が必要です。';
    }
    if (balance === 40) return 'あと40点。D20 に入れる手と、内側の S20 に外した場合を比べてみよう。';
    if (balance === 20) return 'あと20点。S20 と D10 は同じ得点。どちらなら全部のルールで上がれる？';
    if (balance === 10) return 'S10 で0点。ダブルで上がるなら、本編ではダブル5が狙えます。';
    if (balance === 30) return 'T10 で0点。ダブルアウトも狙うなら、本編のダブル15か、2本使う S10 → D10 が候補です。';
    return 'あと50点。本編のインブルなら1本で上がれます。ここでは S10 → D20 の順でも試せます。';
  }

  function render(focus = false) {
    const last = hits.at(-1);
    const balance = hits.reduce((value, hit) => value - pointsOf(hit), initial);
    const done = balance <= 0 || hits.length === logs.length;
    logs.forEach((row, i) => {
      row.textContent = hits[i]?.key ?? i + 1 + '投目';
      row.toggleAttribute('data-set', !!hits[i]);
    });
    for (const row of rows) {
      const result = compare(row.dataset.out, balance, last);
      row.dataset.result = result;
      row.textContent = result === 'win' ? '成功　0点' : result === 'bust' ? 'バースト　' + initial + '点' : '残り' + balance + '点';
    }
    note.textContent = explain(balance, last);
    for (const b of targets) {
      b.disabled = done || (double21 && (hits.length === 0) !== ['S19', 'S20'].includes(b.value));
      b.toggleAttribute('data-last', b === last?.button);
    }
    undo.disabled = reset.disabled = !last;
    if (focus && done) undo.focus({ preventScroll: true });
  }
  for (const b of targets) b.onclick = (event) => {
    hits.push(read(b));
    render(event.detail === 0);
  };
  undo.onclick = (event) => {
    const removed = hits.pop();
    render();
    if (event.detail === 0) removed.button.focus({ preventScroll: true });
  };
  reset.onclick = (event) => {
    hits.length = 0;
    render();
    if (event.detail === 0) targets[0].focus({ preventScroll: true });
  };
  render();
  root.hidden = false;
})();
