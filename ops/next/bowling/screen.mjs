import {quick} from './quick.mjs';
import {models} from './models.mjs';

export function screen(replace) {
  const h=(a,b)=>replace('index.html',a,b);
  const g=(a,b)=>replace('game.js',a,b);
  const r=(a,b)=>replace('results.js',a,b);
  const p=(a,b)=>replace('panel.js',a,b);
  h('</head>','<link rel="stylesheet" href="/dev/refresh/next/bowling/club.css"></head>');
  h('<p>ポケット・ボウリング</p>',`<p>ポケット・ボウリング</p>
      <div id="clubFeature" hidden><b></b><span></span></div>
      ${quick}`);
  h('<option value="challenge">チャレンジ</option>',`<option value="challenge">チャレンジ</option>
      <optgroup label="ボウリングクラブ">
      <option value="hundred">100ピン・ラッシュ</option>
      <option value="split">スプリット道場</option>
      <option value="trick">トリックショット</option>
      <option value="tour">プロツアー · 全3戦</option>
      </optgroup>`);
  h('<fieldset class="weights">','<label id="splitLabel" hidden>配置<select id="splitChoice"></select></label>\n    <fieldset class="weights">');
  h('<p id="preview">','<p id="clubNote" hidden></p><p id="preview">');
  h('<button class="primary" id="newGame" disabled>ゲーム開始 <span>➜</span></button>',
    `<div class="duo" id="clubStart"><button class="primary" id="newGame" disabled>ゲーム開始 <span>➜</span></button>
      <button id="clubDuel" hidden>通信対戦</button></div>`);
  h('<button id="setupRanking">','<button id="clubLocker">マイボール</button><button id="setupRanking">');
  h('<b>REPLAY <span>×0.4</span></b>',`<b>REPLAY</b>
      <button id="clubPause">止める</button>
      <button id="clubCamera">上から</button>
      <select id="clubRate" aria-label="再生速度"><option value=".2">×0.2</option><option value=".4">×0.4</option><option value="1">×1</option></select>
      <input type="range" min="0" value="0" id="clubScrub" aria-label="リプレイ位置">`);
  h('<div id="shotMetrics">','<button id="shotMetrics" aria-label="球速・回転数・球筋を確認">');
  h('<b id="grip">OILED</b></div>', '<b id="grip">OILED</b></button>');
  h('<label><input id="assistSetting"', '<label><input id="clubHaptic" type="checkbox">衝突時の振動</label><label><input id="assistSetting"');

  g('const opts = loadOptions();',`import {BowlingClub} from '/dev/refresh/next/bowling/club.js';
const opts = loadOptions();
const club = new BowlingClub(opts,{wake,show,close,newGame,fullScore,challengeLog});`);
  g('const physics = new LanePhysics((v, info) => audio.hit(v, info));',`const onImpact = (v,info) => {
  audio.hit(v,info);
  if (info.kind==='post') status('ポールに接触。今回は失敗です。');
};
const standard = new LanePhysics(onImpact);
let physics = standard;`);
  g('    pose: replay ? film.sample(replay.time) : film.live,',`    pose: replay ? club.reviewFilm.sample(replay.time) : film.live,
    mini: club.mini,
    skin: club.skin,
    posts: replay ? (club.mark || club.log)?.posts : club.posts,
    traces: club.tracks[lane] || [],
    intro: state==='menu' && !motion.matches ? Math.max(0,1-age/1.15) : 0,`);
  g('    weight: replay ? shotWeight : opts.weight,','    weight: replay ? (club.mark?.weight ?? shotWeight) : opts.weight,');
  g('    lane: replay ? shotLane : lane,','    lane: replay ? (club.mark?.lane ?? shotLane) : lane,');
  g('    oilLength: OILS[opts.oil].length,','    oilLength: OILS[club.oil].length,');
  g("    view === diagram ? diagram : null,\n  );", "    view === diagram ? diagram : null,\n  );\n  if (replay) club.video?.paint();");
  g('  if (replay || waiting() || state' , '  if ((replay && !replay.paused) || data.intro || (!replay && waiting()) || state');
  g('    if (!replay) score(match);',`    if (!replay) { score(match); club.score(match); }
    $('shotMetrics').disabled=state!=='ready';`);
  g("    $('scoreDetails').disabled = !!replay;", "    $('scoreDetails').disabled = !!replay;\n    if(match.practice) $('scoreDetails').textContent='分析・回転';");
  g('  session?.abort();'  ,'  session?.abort();\n  club.reset();');
  g('  transition(\'menu\');\n  updateSetup();',`  physics = machine.p = standard;
  transition('menu');
  updateSetup();
  club.preview();`);
  g('  match = new Match(opts);',`  match = new Match(opts);
  // Special modes use a separate world. Their broadphase/order cannot affect ranked.
  physics = machine.p = club.special ? new LanePhysics(onImpact) : standard;
  club.start(match,physics);`);
  g("  transition('ready');", "  club.ready(physics,lane);\n  transition('ready');");
  g("  if (c) status(c.current.tip);",`  if (c) status(c.current.tip);
  else if (match.mode==='tour') status('第'+(club.stage+1)+'戦 · '+OILS[club.oil].label+' ／ オイル変化 '+physics.wear.passes+'投');`);
  g('oil: opts.oil, bumpers: opts.bumpers, speed', 'oil: club.oil, bumpers: !club.special && opts.bumpers, speed');
  g('  shotWeight = opts.weight;','  physics.lab=match.practice && club.lab.enabled ? club.lab : null;\n  shotWeight = opts.weight;');
  g('  match.usedBumpers ||= opts.bumpers;', '  match.usedBumpers ||= !club.special && opts.bumpers;');
  g(`  $('phaseLabel').textContent = 'IMPACT';`,`  $('phaseLabel').textContent = 'IMPACT';
  if (club.vibration && !motion.matches && typeof navigator.vibrate==='function')
    navigator.vibrate(Math.round(12+Math.min(hit.strength,10)*2));`);
  g('  audio.fall(++down);',`  down++;
  if (!club.mini || down%10===0) audio.fall(club.mini?down/10:down);`);
  g('const g = oilGrip(b.position.z, b.position.x, opts.oil);','const g = physics.grip(b.position.z, b.position.x);');
  g('  const r = match.count(ids, up);',`  club.beforeCount(physics);
  const r = match.count(ids, up);
  club.logShot(physics,film,r,OILS[club.oil].length);`);
  g('  results(match, opts, {', '  results(match, opts, {\n    club,');
  g("    replay: film.length >= 2 ? review : null,", "    bestReview: review,\n    replay: film.length >= 2 ? review : null,");
  g("includes(state) || film.length < 2) return;", "includes(state) || (!mark && film.length < 2)) return;");
  g('function review(restore = null) {','function review(restore = null, mark = null) {');
  g('  replay = { time: 0, x: film.hit?.x || 0, heard: false };', `  replay = { time: 0, x: (mark?.film || film).hit?.x || 0, heard: false };
  club.review(film,mark,replay,wake);`);
  g('  replay.time += dt * 0.4;',`  if (replay.paused) return;
  const film = club.reviewFilm;
  replay.time += dt * replay.speed;
  $('clubScrub').value = Math.round(replay.time*60);`);
  g('Math.min((film.length - 1) / 60, 1.75)', '(film.length - 1) / 60');
  g('  const restore = reviewEnd;', '  club.stopReview();\n  const restore = reviewEnd;');
  g("  $('assistSetting').disabled = $('bumperSetting').disabled = locked;",`  $('assistSetting').disabled = locked;
  $('bumperSetting').disabled = locked || !!club.special;
  if (club.special) $('bumperSetting').checked = false;
  $('clubHaptic').parentNode.hidden = typeof navigator.vibrate!=='function' || !navigator.maxTouchPoints || motion.matches;
  $('clubHaptic').checked = club.vibration;`);
  g("    (locked ? 'ランキング戦", "    (club.special ? 'クラブ競技ではバンパーを使えません。' : locked ? 'ランキング戦");
  g("    opts.bumpers = $('bumperSetting').checked;",`    if (!club.special) opts.bumpers = $('bumperSetting').checked;
    club.vibration=$('clubHaptic').checked;
    club.saveHaptic();`);
  g("      '<details><summary>レーンとピンの寸法",`      '<details><summary>クラブ競技・投球分析</summary><p>スプリット道場は配置を選び、5投それぞれで一掃に挑戦。7–10と4–7–10には奥に練習用の反射板があります。トリックショットはポールに触れずに目標本数を倒す全5面。100ピンは高さ約21 cmの小型ピンで1球勝負です。</p><p>プロツアーは3戦の合計を競い、会場ごとに目標点に挑みます。各会場終了時に進行を保存。自由練習とツアーでは球の通った板のオイルが減り、一部が奥まで運ばれます。記録画面や球速表示を押すと投球データを確認できます。</p><p>クラブ競技は通常の自己ベストや統一条件ランキングの対象外。月間リーグは自己申告のカジュアル記録です。</p></details>' +
      '<details><summary>レーンとピンの寸法`);
  g("  $('closeScore').onclick = close;",`  $('closeScore').onclick = close;
  const actions=$('closeScore').parentNode;
  club.report($('modalContent'),position,OILS[club.oil].length);
  $('modalContent').append(actions);`);
  g("$('help').onclick = help;",`$('shotMetrics').onclick = () => { if(ready()) $('scoreDetails').click(); };
$('help').onclick = help;`);
  g('const updateSetup = setup(opts, wake);','const updateSetup = setup(opts, wake);\nclub.init();');

  p("  write(settingsKey, JSON.stringify(o));", `  const raw = read(settingsKey);
  if (raw === null) { write(settingsKey, JSON.stringify(o)); return; }
  // Preserve unrelated fields in the existing options. Keep damaged input for recovery.
  try {
    const previous = JSON.parse(raw);
    if (previous && typeof previous === 'object' && !Array.isArray(previous))
      write(settingsKey, JSON.stringify({...previous,...o}));
  } catch {}`);
  p('    const alive = [];',`    $('pinMini').hidden = poses.length>11;
    if (poses.length>11) {
      $('pinsCount').textContent=poses.slice(1).filter(p=>p.visible && !p.down).length;
      return;
    }
    const alive = [];`);
  r('show, again, title, replay, rankedId, signal', 'show, again, title, replay, rankedId, signal, club, bestReview');
  r("  const saved = Array.from($('modalContent').childNodes);", "  let saved;");
  r('  if (c) {\n    const key',`  if (club?.special) {
    ({header,body,share}=club.finish(match));
  } else if (c) {
    const key`);
  r('const canRank = !c && !practice;', 'const canRank = !c && !practice && !club?.special;');
  r("  window.asobiShare?.mount($('recordActions'), 'bowling', share);",`  window.asobiShare?.mount($('recordActions'), 'bowling', share);
  club?.attach(match,restore,bestReview);
  saved=Array.from($('modalContent').childNodes);`);
  models(replace);
}
