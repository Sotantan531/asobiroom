// A single 01 visit. The usual stroke, flight, hit test and double-out
// referee run unchanged. No ranking or player script is loaded on this page.
const guidePractice = (() => {
  const target = new URLSearchParams(location.search).get('remaining') === '21' ? 21 : 60;
  const other = target === 60 ? 21 : 60;
  const next = 'practice.html?remaining=' + other;
  const guide = '/guides/darts/#practice';
  const tip = target === 60
    ? '真上の広いシングル20で40点を残し、外側の細いダブル20へ。トリプル20では上がれません。'
    : '20の右隣のシングル1で20点を残し、右下のダブル10へ。シングル20から始めると1点残ってバーストです。';
  const links = '<div class="drillFoot"><a href="' + guide + '">攻略ガイドに戻る</a>' +
    '<a href="' + next + '">残り' + other + '点で練習</a></div>';

  function configure() {
    rules = { entry: '501', opponent: 'solo', out: 'double', bull: 'split', bonus: [501 - target, 0] };
    document.title = '残り' + target + '点のダブルアウト練習｜FLIGHTLINE DARTS';
    $('otherDrill').textContent = '残り' + other + '点に変更';
    $('otherDrill').onclick = () => location.assign(next);
  }
  // Prefer a broad single followed by a double. Recalculate after each hit.
  // The game's normal search favours the inner bull and can recommend a
  // longer route than the example the player just studied.
  function suggest(total, count) {
    if (darts.at(-1)?.bust) return [];
    const single = total > 40 ? total - 40 : total % 2;
    if (count >= 2 && total >= 3 && total <= 60 && single > 0 && total !== 50) {
      const double = (total - single) / 2;
      return [{ n: single, m: 1, key: 'S' + single }, { n: double, m: 2, key: 'D' + double }];
    }
    return checkoutRoute(total, count);
  }
  function help() {
    show('<h2>残り' + target + '点を3投以内で</h2><p>' + tip + '</p>' +
      '<p>水色の区画が次の候補です。Sはシングル、Dはダブル。最後はダブルかインブルでぴったり0点にします。ブルは外25点、内50点です。</p>' +
      '<p>盤の下半分から狙う方向へ素早く払って離します。PCでは矢印で位置を決め、Spaceを押して強さを調整し、離すと上向きに投げます。</p>' +
      '<p>練習の成績は保存されず、ランキング・XP・実績の対象外です。</p>' +
      '<div class="buttons"><button class="primary" id="drillResume">練習に戻る</button></div>' + links);
    $('drillResume').onclick = closeModal;
  }
  function retry() {
    closeModal();
    unlockSound();
    reset();
    arcadeCue('start');
    rig().focus({ preventScroll: true });
  }
  function finish() {
    over = true;
    busy = false;
    clearWait();
    render();
    const win = scores[0] === 0;
    const bust = darts.at(-1)?.bust;
    const left = target - darts.reduce((sum, h) => sum + pointsOf(h), 0);
    const title = win ? darts.length + '投で成功！' : bust ? 'バースト' : '残り' + scores[0] + '点';
    const feedback = win ? '最後の' + darts.at(-1).label + 'でぴったり0点。ダブルアウト成功です。'
      : !bust ? tip
      : left === 1 ? '1点はダブルで上がれません。最後に偶数を残してみましょう。'
      : left < 0 ? '持ち点を' + -left + '点超えました。残り点数と水色の区画を確認しましょう。'
      : '得点はぴったりですが、最後はダブルかインブルに入れる必要があります。';
    resultPage = () => {
      show('<div class="finalHead"><small>残り' + target + '点からの練習 · 記録対象外</small><h2>' + title + '</h2></div>' +
        '<div class="review"><svg id="grouping" viewBox="-212 -212 424 424" aria-label="得点エリア内の着弾位置"></svg><div id="summary"></div></div>' +
        '<div><p class="drillLine">' + darts.map(h => h.label).join(' → ') + '</p><p id="feedback">' + feedback + '</p></div>' +
        '<div class="buttons"><button class="primary" id="nextGame">もう一度練習</button></div>' + links, 'result');
      reviewPlot(0);
      $('nextGame').onclick = retry;
    };
    resultPage();
    arcadeCue(win ? 'finish' : 'draw');
  }
  return { configure, suggest, help, retry, finish };
})();
