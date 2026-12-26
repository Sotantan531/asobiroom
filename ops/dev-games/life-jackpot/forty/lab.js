// The DEV entry script and this module must be omitted from any public build.
// No force parameters, seeds or test data are stored in the URL or storage.
import { AGES, ENDINGS, EVENTS, MODES, PEOPLE, RANKS, STATS, create, draw, next, finish } from './engine/index.js';

const path = '/dev/refresh/labs/life-jackpot/';
if (globalThis.AsobiRoom?.experimental && location.pathname.startsWith(path)) {
  const isolated = new URLSearchParams(location.search).get('effects') === '1';
  const link = document.createElement('a');
  link.href = isolated ? './' : '?effects=1';
  link.id = 'lab-link';
  link.textContent = isolated ? '通常プレイへ' : '演出テスト';
  document.querySelector('.opening small')?.append(link);
  if (isolated) {
    Promise.all([
      import('./main.js'),
      import('./direction.js'),
      import('./reels/atlas.js'),
      import('./audio/index.js'),
      import('./engine/preview.js'),
    ]).then(([{ lab }, direction, atlas, audio, { previewEnding }]) =>
      mount(lab, direction, atlas, audio, previewEnding),
    );
  }
}

// Generate actual prior turns so even a selected age has memories to replay.
// Job-specific stories need their own occupation before the selected spin.
export function before(seed, age, event) {
  let state = create(seed);
  for (const step of AGES) {
    if (step >= age) break;
    const appoint = event?.job && ((age === 24 && step === 22) || (age === 33 && step === 32));
    state = draw(state, 0, false, appoint ? { job: event.job } : {});
  }
  return state;
}

function mount(
  lab,
  { cuts, omens, seals, freezes, locations, sprite, plan },
  { symbols, symbolImage },
  { musicList, soundList },
  previewEnding,
) {
  const style = document.createElement('style');
  style.textContent = `
  #lab-open,#lab-fps{position:fixed;top:calc(var(--bar,0px) + 4px);z-index:500;font:700 12px/1.4 system-ui,sans-serif;background:#091c31e8;color:#bff6ff;border:1px solid #63dcfd96;border-radius:8px;padding:7px 9px}
  #lab-open{left:max(4px,env(safe-area-inset-left))}#lab-fps{right:5px;pointer-events:none}
  #lab-panel{--line:#365572;position:fixed;inset:0;width:min(96%,760px);height:fit-content;max-width:none;max-height:calc(100dvh - 20px - env(safe-area-inset-bottom) - env(safe-area-inset-top));color:#f1f8ff;background:#0a162a;padding:0;border:1px solid #7094ba;border-radius:16px;box-shadow:0 18px 90px #01050ef2;font:600 14px/1.45 system-ui,sans-serif;overscroll-behavior:contain;overflow:auto}
  #lab-panel::backdrop{background:#010613ba}
  #lab-panel header,#lab-panel footer{display:flex;align-items:center;gap:8px;position:sticky;z-index:2;padding:10px 14px;background:#102038}
  #lab-panel header{top:0;border-bottom:1px solid var(--line)}#lab-panel footer{bottom:0;border-top:1px solid var(--line)}
  #lab-panel header strong{font-size:17px;color:#ffe39b}#lab-panel header small{color:#9eeaf6}
  #lab-panel button,#lab-panel select,#lab-panel input{min-width:0;max-width:100%;font:inherit;min-height:38px;border-radius:8px;padding:6px 9px;border:1px solid var(--line)}
  #lab-panel button{color:#e9f4ff;white-space:nowrap}#lab-panel button:disabled{opacity:.44}
  #lab-panel input,#lab-panel select,#lab-panel option{color:#fff;background:#081224;font-size:16px;width:100%;text-overflow:ellipsis;user-select:auto}
  #lab-panel label{display:flex;min-width:0;flex-direction:column;color:#becee6;gap:2px;font-size:13px}
  #lab-panel .lab-check{display:flex;flex-direction:row;align-items:center;gap:6px;font-size:13px}
  #lab-panel .lab-check input{width:19px;height:19px;min-height:19px}
  #lab-panel nav{display:grid;grid-template-columns:repeat(5,minmax(0,1fr));margin:12px 12px 0;gap:3px}
  #lab-panel nav button{font-size:13px;padding:0;box-shadow:none;background:#172841}#lab-panel button[aria-pressed=true]{color:#081423;background:#87eaff;border-color:#bcf7ff}
  #lab-panel .lab-grid{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:9px}
  #lab-panel .lab-params{grid-template-columns:minmax(0,1.5fr) minmax(0,1fr) minmax(0,1fr);margin:10px 14px}
  #lab-panel .lab-wide{grid-column:1/-1}#lab-panel .lab-pane{padding:0 14px 12px}
  #lab-panel .lab-hint{font-weight:500;color:#b7d5ef;font-size:13px;padding:8px 10px;border-left:3px solid #61d5e9;background:#132844;overflow-wrap:anywhere}
  #lab-panel details{margin-top:10px}#lab-panel summary{cursor:pointer;color:#ffe7ae;padding:5px 0}
  #lab-panel .lab-primary{background:linear-gradient(#ffeaa2,#e8b248);color:#231806;border-color:#ffebb4;font-weight:800;margin-left:auto}
  #lab-panel .lab-right{margin-left:auto}#lab-panel .lab-row{display:flex;gap:7px;align-items:center;margin:8px 0}
  #lab-panel .lab-item{padding:6px;width:100%;white-space:normal;font-size:12px}
  #lab-panel .lab-item :is(canvas,div){width:100%;display:block;background-repeat:no-repeat;aspect-ratio:1}
  #lab-panel .lab-item canvas{height:auto;aspect-ratio:256/168}#lab-panel .lab-item .lab-land{aspect-ratio:16/9}#lab-panel .lab-item .lab-cut{aspect-ratio:2}
  #lab-panel .lab-item[aria-pressed=true]{grid-column:1/-1}
  #lab-panel pre{color:#e8f0f7;background:#06101e;padding:10px;white-space:pre-wrap;overflow-wrap:anywhere;user-select:text;line-height:1.45;font-size:13px}
  #lab-panel #lab-stats{grid-template-columns:repeat(3,minmax(0,1fr))}
  #lab-panel #lab-stats label{font-size:12px}
  @media(min-width:650px){#lab-panel .lab-grid:not(.lab-params){grid-template-columns:repeat(3,minmax(0,1fr))}
  #lab-panel #lab-stats{grid-template-columns:repeat(4,minmax(0,1fr))}}
  @media(max-width:380px),(max-height:510px){#lab-panel header,#lab-panel footer{padding:7px 9px;gap:5px}#lab-panel button{font-size:12px;padding:6px}#lab-panel header strong{font-size:15px}#lab-panel nav button{font-size:12px}}
  `;
  document.head.append(style);
  const panel = document.createElement('dialog');
  panel.id = 'lab-panel';
  panel.setAttribute('aria-labelledby', 'lab-title');
  panel.innerHTML = `
    <header><strong id="lab-title">演出スタジオ</strong><small>DEV・記録なし</small>
      <button id="lab-close" class="lab-right">閉じる</button></header>
    <nav aria-label="テスト項目"></nav>
    <div class="lab-grid lab-params">
      <label>乱数シード<input type="number" inputmode="numeric" id="lab-seed" value="12345" min="0" max="4294967295"></label>
      <label>年齢<select id="lab-age"></select><input id="lab-final-age" readonly value="35歳" hidden></label>
      <label>速度<select id="lab-speed"></select></label></div>
    <div class="lab-pane" data-page="draw">
      <div class="lab-grid">
        <button class="lab-wide" id="lab-college">理系入試を試す（国立で補欠合格）</button>
        <button class="lab-wide" id="lab-high">高校入試から進路を選ぶ</button>
        <button class="lab-wide" id="lab-six">6能力のFEVERを試す（手動停止）</button>
        <label class="lab-wide">人生イベント<select id="lab-event"></select></label>
        <div class="lab-hint lab-wide" id="lab-condition"></div>
        <label>フリーズ<select id="lab-freeze"></select></label>
        <label>特殊モード<select id="lab-mode"></select></label>
        <label>前兆・予告<select id="lab-omen"></select></label>
        <label>カットイン<select id="lab-cut"></select></label>
        <label>確定演出<select id="lab-seal"></select></label>
        <label>復活・昇格など<select id="lab-action"></select></label>
        <label>確定マーク<select id="lab-symbol"></select></label>
        <label>演出レベル<select id="lab-level"></select></label>
        <div class="lab-hint lab-wide" id="lab-selection" hidden></div>
      </div>
      <details><summary>ステータス調整・抽選前</summary><div class="lab-grid" id="lab-stats"></div>
      <p>年収・資産の単位は万円。誕生時は一部が初期値に戻ります。</p></details>
      <details><summary>抽選条件を見る</summary><div id="lab-rules" class="lab-hint"></div></details>
    </div>
    <div class="lab-pane" data-page="final" hidden>
      <label>エンディング<select id="lab-ending"></select></label>
      <p class="lab-hint" id="lab-final-hint"></p>
      <label>発表ランク<select id="lab-rank"></select></label>
      <p>指定した職業で35歳を迎える検証用の人生を生成します。</p>
    </div>
    <div class="lab-pane" data-page="art" hidden>
      <label>原画と図柄<select id="lab-atlas"></select></label>
      <p>絵をタップすると拡大・縮小します。</p><div class="lab-grid" id="lab-art"></div>
    </div>
    <div class="lab-pane" data-page="sound" hidden>
      <label>BGM<select id="lab-music"></select></label>
      <div class="lab-row"><button id="lab-play-music">BGMを再生</button><button id="lab-next-music">次の曲</button></div>
      <label>効果音<select id="lab-se"></select></label>
      <div class="lab-row"><button id="lab-play-se">効果音を再生</button><button id="lab-next-se">次の音</button></div>
      <button id="lab-stop">すべて停止</button><p class="lab-hint" id="lab-playing">共通音量とゲーム内の設定を使用します。</p>
    </div>
    <div class="lab-pane" data-page="log" hidden>
      <p>直近のテストの指定値と実際の抽選結果</p><pre id="lab-log"></pre>
    </div>
    <footer>
      <label class="lab-check"><input id="lab-monitor" type="checkbox">FPS・メモリ</label>
      <button id="lab-reset">初期化</button>
      <button id="lab-run" class="lab-primary">抽選を再生</button>
      <button id="lab-result" class="lab-primary" hidden>結末を再生</button>
      <button id="lab-home" class="lab-right" hidden>タイトルへ</button>
    </footer>
  `;
  const trigger = document.createElement('button');
  trigger.id = 'lab-open';
  trigger.textContent = 'DEV';
  trigger.title = '演出テストを開く・再生中は中断 (L)';
  trigger.setAttribute('aria-label', '演出テストを開く');
  const meter = document.createElement('output');
  meter.id = 'lab-fps';
  meter.hidden = true;
  document.body.append(trigger, panel, meter);
  const el = (k) => panel.querySelector('#lab-' + k);
  const value = (k) => el(k).value;
  const choose = (k, v) => (el(k).value = String(v));
  function fill(key, options, placeholder = '') {
    const target = el(key);
    if (placeholder) target.add(new Option(placeholder, ''));
    for (const [id, label] of options) target.add(new Option(label, id));
  }
  const entries = (o) => Object.entries(o);
  const named = (items) => items.map((item) => [item.name, item.name]);
  const numbered = (items, start = 0) => items.map((item, i) => [i + start, i + 1 + '　' + item]);
  fill(
    'age',
    [...AGES, 35].map((n) => [n, n + '歳']),
  );
  fill(
    'speed',
    [0.25, 0.5, 1, 1.5, 2, 4, 8].map((x) => [x, x + '倍']),
  );
  fill(
    'event',
    EVENTS.map((e) => [e.id, e.age + '歳　' + e.title]),
    'その年の通常抽選',
  );
  fill('mode', named(MODES), '自動');
  fill('omen', numbered(omens), '自動');
  fill('cut', numbered(cuts), '自動');
  fill('seal', numbered(seals), '自動');
  const freezeNames = freezes.length === 11 ? freezes.slice(1) : freezes;
  fill('freeze', numbered(freezeNames, 1), '自動');
  fill('action', entries({ revival: '復活', promotion: '昇格', bonus: '上乗せ' }), '自動');
  fill('symbol', entries(symbols), '自動');
  fill('level', entries(['白', '青', '緑', '紫', '赤', '金', '虹']), '自動');
  fill('ending', named(ENDINGS));
  fill(
    'rank',
    RANKS.map((r) => [r, r]),
    '自動',
  );
  fill(
    'atlas',
    entries({
      hero: '主人公の成長',
      people: '登場人物',
      story: '再会と隠しルート',
      suits: '35歳の衣装',
      bg: '舞台背景',
      cut: 'カットイン',
      symbols: '演出図柄',
    }),
  );
  fill('music', entries(musicList));
  fill('se', entries(soundList));
  const stats = STATS.map((k, i) => {
    const field = document.createElement('label');
    field.textContent = k;
    const input = document.createElement('input');
    input.type = 'number';
    input.inputMode = 'numeric';
    input.min = 0;
    input.max = ['幸福度', '健康'].includes(k) ? 100 : 1e8;
    input.id = 'lab-stat-' + i;
    field.append(input);
    el('stats').append(field);
    return input;
  });

  const modesAt = [3, 13, 26, 19, 21, 24, 28, 28, 31, 32, 32];
  const ages = [0, 5, 10, 15, 18, 22, 28, 32, 35];
  const suits = '科学者 経営者 スポーツ選手 芸術家 エプロン 料理人 作業着 宇宙飛行士 幻想世界'.split(' ');
  const presetKeys = ['freeze', 'omen', 'cut', 'seal', 'mode', 'symbol', 'action', 'level'];
  const seed = () => Number(value('seed')) >>> 0;
  const event = () => EVENTS.find((e) => e.id === value('event'));
  let active = 'draw',
    audition = false,
    report = {},
    state,
    graph;
  function summary() {
    const list = presetKeys.filter((k) => value(k)).map((k) => el(k).selectedOptions[0].textContent);
    el('selection').hidden = !list.length || value('age') === '35';
    el('selection').textContent = list.join(' ／ ');
  }
  for (const key of presetKeys) el(key).addEventListener('change', summary);
  function refresh() {
    const target = +value('age');
    const terminal = target === 35;
    if (event()?.age !== target) choose('event', '');
    state = before(seed(), target, event());
    for (const [i, k] of STATS.entries()) {
      stats[i].placeholder = String(state.stats[k]);
      stats[i].value = '';
    }
    for (const key of presetKeys) el(key).disabled = terminal;
    el('run').textContent = terminal ? '35歳を再生' : '抽選を再生';
    el('condition').textContent = terminal
      ? '全20回を経た人生。能力を調整して総合評価を確認できます。'
      : event()
        ? event().title + ' ／ ' + event().hint
        : '次の場面　' + next(state).title;
    const selected = MODES.find((m) => m.name === value('mode'));
    const available = event() ? [event()] : EVENTS.filter((e) => e.age === target);
    el('rules').replaceChildren();
    for (const row of available) {
      const line = document.createElement('p');
      line.textContent =
        row.title + ' ／ ' + row.hint + (row.win ? '　' + row.win : '') + (row.lose ? ' ⇆ ' + row.lose : '');
      el('rules').append(line);
    }
    if (selected && !terminal) el('condition').append(' ｜ ' + selected.hint);
    summary();
    el('rules').append('指定時は出現条件を無視。過去の分岐は先頭を選択します。');
  }
  function reset() {
    if (lab.busy()) return;
    choose('seed', 12345);
    choose('age', 28);
    choose('speed', 1);
    choose('event', '');
    for (const key of presetKeys) choose(key, '');
    choose('rank', '');
    el('ending').selectedIndex = 0;
    lab.speed(1);
    endingHint();
    refresh();
  }
  function admission(college) {
    if (lab.busy()) return;
    reset();
    choose('seed', 3);
    choose('age', college ? 18 : 15);
    refresh();
    hide();
    lab.audio.unlock();
    let s = create(3);
    for (const step of AGES) {
      if (step >= (college ? 18 : 15)) break;
      s = draw(s, step === 16 ? 1 : 0, true);
    }
    lab.school(s);
  }
  el('college').onclick = () => admission(true);
  el('high').onclick = () => admission(false);
  el('six').onclick = () => {
    if (lab.busy()) return;
    reset();
    choose('seed', 147);
    choose('age', 0);
    refresh();
    start(false, true);
  };
  function endingHint() {
    el('final-hint').textContent = ENDINGS[el('ending').selectedIndex].hint;
  }
  el('ending').onchange = endingHint;
  el('seed').onchange = () => {
    choose('seed', seed());
    refresh();
  };
  el('age').onchange = refresh;
  el('event').onchange = () => {
    if (event()) choose('age', event().age);
    refresh();
  };
  el('mode').onchange = () => {
    if (value('mode')) choose('age', modesAt[el('mode').selectedIndex - 1]);
    refresh();
  };
  function forced() {
    const f = {};
    if (event()) f.event = event().id;
    if (!presetKeys.some((k) => value(k))) return f;
    f.freeze = +value('freeze');
    f.revival = value('action') === 'revival';
    f.promotion = value('action') === 'promotion';
    f.bonus = value('action') === 'bonus';
    for (const key of ['mode', 'symbol']) if (value(key)) f[key] = value(key);
    for (const key of ['level', 'cut', 'seal', 'omen']) if (value(key)) f[key] = Number(value(key));
    // A demonstration of a guaranteed cue must also grant its benefit.
    let minimum = 0;
    if (f.mode || f.symbol || f.bonus || f.seal !== undefined) minimum = 4;
    else if (f.cut !== undefined || f.revival || f.promotion) minimum = 3;
    if (f.seal === 1 || f.symbol === 'gold7') minimum = 5;
    if (f.seal === 0 || f.symbol === 'rainbow7' || f.mode === MODES[9].name) minimum = 6;
    if (minimum) f.level = Math.max(f.level ?? 0, minimum);
    return f;
  }

  function controls() {
    const m = el('monitor').checked;
    if (graph) cancelAnimationFrame(graph);
    meter.hidden = !m;
    if (!m) return;
    let frames = 0,
      start = performance.now();
    function sample(now) {
      frames++;
      if (now - start >= 750) {
        const heap = performance.memory?.usedJSHeapSize;
        const text =
          Math.round((1000 * frames) / (now - start)) +
          ' FPS　JS ' +
          (heap ? (heap / 1048576).toFixed(1) + ' MB' : '未対応');
        meter.textContent = text;
        el('vitals').textContent = text;
        frames = 0;
        start = now;
      }
      graph = requestAnimationFrame(sample);
    }
    graph = requestAnimationFrame(sample);
  }
  const vitals = document.createElement('small');
  vitals.id = 'lab-vitals';
  vitals.style.cssText = 'display:block;text-align:right;margin:4px 14px;color:#92e6ff';
  panel.querySelector('nav').after(vitals);
  el('monitor').onchange = () => {
    vitals.textContent = el('monitor').checked ? '描画フレームとJSヒープを計測中…' : '';
    controls();
  };
  window.addEventListener('pagehide', () => cancelAnimationFrame(graph));
  window.addEventListener('pageshow', () => {
    if (el('monitor').checked) controls();
  });
  function art() {
    const grid = el('art');
    grid.replaceChildren();
    const type = value('atlas');
    const tiles = {
      hero: ages.map((age) => age + '歳'),
      people: Object.values(PEOPLE).map((p) => p.role + '・' + p.name),
      story: '父 大人のひなた 大人の蓮 同級生 花嫁 家族 稼ぐ猫 宇宙の実業家 仙人'.split(' '),
      suits,
      bg: locations,
      cut: cuts.slice(0, 24),
      symbols: Object.values(symbols),
    }[type];
    for (const [i, label] of tiles.entries()) {
      const button = document.createElement('button');
      button.className = 'lab-item';
      const icon = type === 'symbols' ? symbolImage(Object.keys(symbols)[i]) : document.createElement('div');
      if (type !== 'symbols') sprite(icon, type, i);
      if (type === 'bg') icon.classList.add('lab-land');
      if (type === 'cut') icon.classList.add('lab-cut');
      button.append(icon, i + 1 + '　' + label);
      button.setAttribute('aria-pressed', 'false');
      button.onclick = () => {
        const expand = button.getAttribute('aria-pressed') !== 'true';
        grid.querySelector('[aria-pressed=true]')?.setAttribute('aria-pressed', 'false');
        button.setAttribute('aria-pressed', expand);
        button.scrollIntoView({ block: 'center' });
      };
      grid.append(button);
    }
  }
  el('atlas').onchange = art;
  function stop() {
    if (!lab.busy() && audition) lab.audio.silence();
    audition = false;
    el('playing').textContent = '停止中';
  }
  function play(key, advance) {
    if (lab.busy()) return;
    const input = el(key);
    if (advance) input.selectedIndex = (input.selectedIndex + 1) % input.options.length;
    lab.audio.unlock();
    lab.audio.silence();
    lab.audio[key](input.value);
    audition = true;
    el('playing').textContent = '試聴　' + input.selectedOptions[0].textContent;
  }
  for (const key of ['music', 'se']) {
    el('play-' + key).onclick = () => play(key, false);
    el('next-' + key).onclick = () => play(key, true);
  }
  el('stop').onclick = stop;

  function log() {
    if (lab.busy()) return;
    const s = lab.last();
    const fx = s?.history?.length && report.年齢 !== 35 ? plan(s, report) : null;
    el('log').textContent = s?.history?.length
      ? JSON.stringify(
          {
            指定: report,
            実行シード: s.seed,
            抽選: s.history.at(-1),
            演出候補: fx
              ? {
                  図柄: symbols[fx.symbol],
                  予告: omens[fx.omen],
                  カットイン: cuts[fx.cut],
                  確定: seals[fx.seal],
                  背景: locations[fx.scene],
                }
              : undefined,
            職業: s.job,
            評価: s.history.length === AGES.length ? finish(s) : undefined,
            能力: s.stats,
            過去: s.history.slice(0, -1).map((h) => [h.age, h.title, h.success ? '成功' : '挫折']),
          },
          null,
          2,
        )
      : 'まだテストの記録はありません。';
  }
  function tab(id) {
    if (lab.busy()) return;
    stop();
    active = id;
    for (const pane of panel.querySelectorAll('[data-page]')) pane.hidden = pane.dataset.page !== id;
    for (const button of panel.querySelectorAll('nav button'))
      button.setAttribute('aria-pressed', button.id === 'lab-tab-' + id);
    const preview = id === 'draw' || id === 'final';
    el('run').hidden = id !== 'draw';
    el('result').hidden = id !== 'final';
    el('reset').hidden = !preview;
    el('home').hidden = preview;
    panel.querySelector('.lab-params').hidden = !preview;
    el('age').hidden = id === 'final';
    el('final-age').hidden = id !== 'final';
    if (id === 'final') endingHint();
    if (id === 'art') art();
    if (id === 'log') log();
    panel.scrollTop = 0;
  }
  for (const [id, text] of entries({ draw: '抽選', final: '結末', art: '原画', sound: '音響', log: '結果' })) {
    const button = document.createElement('button');
    button.textContent = text;
    button.id = 'lab-tab-' + id;
    button.onclick = () => tab(id);
    panel.querySelector('nav').append(button);
  }
  function show() {
    // A game sheet owns a pause. Close it before requesting a preview so
    // the shared clock does not strand the reels behind a hidden menu.
    if (lab.busy() || document.querySelector('#overlay:not([hidden])')) lab.close();
    if (lab.busy() || AsobiRoom.clock.paused) return;
    tab(active);
    panel.showModal();
  }
  function hide() {
    stop();
    panel.close();
    trigger.blur();
  }
  el('close').onclick = hide;
  el('home').onclick = () => {
    hide();
    lab.close();
  };
  el('reset').onclick = reset;
  panel.oncancel = (e) => {
    e.preventDefault();
    hide();
  };
  trigger.onclick = show;
  async function start(ending, manual = false) {
    if (lab.busy()) return;
    const useFinal = ending || +value('age') === 35;
    const current = ending ? previewEnding(value('ending'), seed()) : state;
    const base = { ...current, stats: { ...current.stats } };
    if (!ending)
      for (const [i, k] of STATS.entries()) {
        const input = stats[i];
        if (input.value !== '') base.stats[k] = Math.max(0, Math.min(+input.max, Math.trunc(input.valueAsNumber)));
      }
    const options = useFinal ? {} : forced();
    if (options.mode) {
      base.left = 0;
      base.mode = '';
    }
    const speed = Number(value('speed'));
    report = { 速度: speed, 年齢: useFinal ? 35 : +value('age'), ...options };
    if (ending) Object.assign(report, { 結末: value('ending'), ランク: value('rank') || '自動' });
    hide();
    lab.audio.unlock();
    lab.speed(speed);
    if (useFinal) await lab.result(base, ending ? value('rank') || undefined : undefined);
    else await lab.start(base, options, manual);
  }
  el('run').onclick = () => start(false);
  el('result').onclick = () => start(true);
  window.addEventListener(
    'keydown',
    (event) => {
      if (panel.open) {
        event.stopImmediatePropagation();
        if (event.key === 'Escape') {
          event.preventDefault();
          hide();
        }
      } else if (event.code === 'KeyL' && !event.repeat && !event.altKey && !event.ctrlKey && !event.metaKey) {
        event.stopImmediatePropagation();
        show();
      }
    },
    true,
  );
  reset();
  show();
}
