// Offline overlay for the authenticated refresh bundle. Keep private game
// sources out of this repository. Patch only unique anchors and abort on drift.
export function patchDevResults(input) {
  const files = { ...input };
  function replace(path, anchor, value) {
    const source = files[path];
    if (!source || source.split(anchor).length !== 2)
      throw new Error('DEV results: missing or ambiguous insertion point in ' + path + ' (' + anchor.slice(0, 34) + ')');
    files[path] = source.replace(anchor, () => value);
  }
  const after = (path, anchor, suffix) => replace(path, anchor, anchor + suffix);
  const before = (path, anchor, prefix) => replace(path, anchor, prefix + anchor);

  const poster = '/dev/platform/features/asobi-share.js?v=poster1';
  const games = ['billiards', 'bowling', 'choice-ten', 'crystal-pop', 'darts', 'dobon-quiz',
    'gravity-crash', 'gunman', 'hanger-toss', 'homerun-impact', 'kyudo', 'new-year-jump',
    'otoshidama-gacha', 'reversi', 'sector-01', 'sector-02', 'shogi', 'zero-dive'];
  for (const game of games) {
    const path = ['kyudo', 'gunman', 'homerun-impact'].includes(game) ? game + '.html'
      : game === 'choice-ten' ? 'choice-ten/play.html' : game + '/index.html';
    const html = files[path];
    if (!html?.includes('data-game="' + game + '"')) throw new Error('Unexpected DEV game page: ' + path);
    const old = html.match(/<script\b[^>]*\bsrc="([^"]*\basobi-share\.js[^"]*)"/i);
    if (old) replace(path, old[1], poster);
    else before(path, '</head>', '<script src="' + poster + '"></script>\n');
    if (files[path].split('asobi-share.js').length !== 2) throw new Error('Duplicate share module: ' + path);
  }

  after('shogi/game.js', "$('resultReason').textContent = reason + ' · ' + ply() + '手';", `
  window.asobiShare?.mount($('review'), 'shogi', [
    $('winner').textContent, $('resultReason').textContent, mode === 'cpu' ? 'CPU Lv.' + level : '2人対戦',
  ]);`);
  before('reversi/game.js', "$('retry').textContent = mode === 'online'", `window.asobiShare?.mount($('resultScore'), 'reversi', [
    $('winner').textContent, '黒 '+b+' 石　白 '+w+' 石', moveNo()+' 手で終局',
  ]);
  `);
  after('gravity-crash/game.js', "$('#left').textContent = count;", `
    window.asobiShare?.mount($('#reason'), 'gravity-crash', [
      $('#winner').textContent, '沈めた支柱 '+hits+' 本', '残り '+count+' 本',
    ]);`);
  after('new-year-jump/jump.js', "$('resultCard').classList.toggle('success', result.ok);", `
    window.asobiShare?.mount($('copyText'), 'new-year-jump', [
      result.title, STAGES[stageId], result.error === null ? $('direction').textContent : '誤差 '+$('errorTime').textContent,
    ], { imageOnly:true, best:data.best === null ? '' : data.best+' ms' });`);
  after('hanger-toss/game.js', 'board.finish(level, ms, sim.throws);', `
      window.asobiShare?.mount($('rankStatus'), 'hanger-toss',
        ['LEVEL '+level+' CLEAR', fmt(ms), sim.throws+' 投'], { imageOnly:true, best:fmt(saved.record.best) });`);

  const gacha = 'otoshidama-gacha/gacha.js';
  after(gacha, 'stage.dataset.phase = phase = next;', "\n  window.asobiShare?.remove($('award'));");
  after(gacha, 'present(entry, award);', `
  if (!batch) window.asobiShare?.mount($('award'), 'otoshidama-gacha', [
    entry.item.name, entry.item.rarity, '図鑑 '+discovered()+' / 100', 'ゲーム内限定・換金不可',
  ], {imageOnly:true});`);
  after(gacha, 'spotlight.onclick = () => inspect(best.item, dialog, spotlight);', `
  window.asobiShare?.mount($('ten-summary'), 'otoshidama-gacha', [
    lastBatchSize+'連　'+best.item.rarity, best.item.name, '図鑑 '+discovered()+' / 100', 'ゲーム内限定・換金不可',
  ], {imageOnly:true});`);

  // Only anonymous sides and actual scores go into shared online results.
  replace('kyudo-range/game.js', `window.asobiShare?.mount($('resultStage'), 'kyudo', [
    session.outcome,
    hits + '/' + shots + '中',
    cfg.coach ? cfg.college + '大学 / 監督モード' : points + ' pt',
  ]);`, `window.asobiShare?.mount($('resultStage'), 'kyudo', [
    String(session.outcome).split(' / 優勝 ')[0],
    hits + '/' + shots + '中',
    cfg.coach ? '監督モード' : points + ' pt',
  ]);`);
  replace('crystal-pop/game.js',
    "window.asobiShare?.mount($('#resultText'),'crystal-pop',[game.won?'ステージクリア！':'チャレンジ終了',game.score.toLocaleString()+' pt']);",
    `window.asobiShare?.mount($('#resultText'),'crystal-pop',[
    game.score.toLocaleString()+' pt',game.won?'ステージクリア！':'チャレンジ終了',
    game.mode.toUpperCase()+' ・ 最大 '+maxCombo+' 連鎖'
  ],{best:game.mode.toUpperCase()+' '+best.toLocaleString()+' pt'});`);
  before('billiards/game.js', 'if ((!remote && selection.opponent', `if (remote) window.asobiShare?.mount($('endDetail'), 'billiards', [
    winner < 0 ? '試合終了' : winner === online.seat ? 'あなたの勝利！' : '相手の勝利',
    rules.mode + '-BALL', rules.moves + ' ショット',
  ]);
  `);
  replace('darts/game.js', `window.asobiShare?.mount($('rankStatus'), 'darts', [
      title,
      names[mode],
      String(result).replace(/<[^>]*>/g, ''),
    ]);`, `window.asobiShare?.mount($('rankStatus'), 'darts', rules.opponent === 'online' || online?.active
      ? [names[mode], 'P1 '+scores[0]+'　対　P2 '+scores[1], round+' ラウンド']
      : [title, names[mode], String(result).replace(/<[^>]*>/g, '')]);`);
  before('darts/game.js', "$('onlineAgain').onclick = () => {", `window.asobiShare?.mount($('onlineAgain').parentElement, 'darts', [
          title, names[mode], 'あなた '+scores[online.seat]+'　対　'+scores[1-online.seat]+' 相手',
        ]);
        `);

  const controls = 'asobi-controls.js';
  if (!files[controls]?.includes('document.fullscreenEnabled')) {
    before(controls, '    leave: ', `    full: '<path d="M3 9V3h6M15 3h6v6M3 15v6h6M21 15v6h-6"/>',
`);
    after(controls, "html = shortcuts() + button('favorite', 'favorite', 'お気に入り') + button('home', 'home', 'ホームに戻る');", `
      if (document.fullscreenEnabled && document.documentElement.requestFullscreen && document.exitFullscreen)
        html += button('fullscreen', 'full', document.fullscreenElement ? '全画面を終了' : '全画面で遊ぶ', 'soft');`);
    after(controls, "if (action === 'favorite') favorite();", `
      if (action === 'fullscreen') {
        btn.disabled = true;
        const fail = () => {
          btn.disabled = false;
          find('.notice').hidden = false;
          find('.notice').textContent = 'この画面では全画面を切り替えられません。';
        };
        try {
          const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
          Promise.resolve(change).then(() => { btn.disabled=false; },fail);
        } catch { fail(); }
      }`);
    before(controls, "  ui.addEventListener('change',", `  document.addEventListener('fullscreenchange', () => {
    const btn = find('[data-action="fullscreen"]');
    if (btn) btn.innerHTML = icon('full') + (document.fullscreenElement ? '全画面を終了' : '全画面で遊ぶ');
  });
`);
  }
  return files;
}
