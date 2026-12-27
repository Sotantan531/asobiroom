import { nockingCue } from './yatsugae.js?v=kyudo20261227';
import { MODELS, TARGETS, TEMPO } from './flight.js?v=kyudo20261227';
import { atMewari } from './form.js?v=kyudo20261227';
import { POSITIONS_BY_SIZE } from './competition.js?v=kyudo20261227';
import { isEnteki, matchOptions, matchLabel, roundLabel, displayName, HYBRID_END } from './online-rules.js?v=kyudo20261227';

import { enkinPanel } from './mato.js?v=kyudo20261227';
import { presets } from './taikai.js?v=kyudo20261227';
import { distanceLabel, offMat } from './sen.js?v=kyudo20261227';

const node = (tag, text, cls) => {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  if (text != null) n.textContent = text;
  return n;
};
const set = (el, text) => {
  if (el.textContent !== text) el.textContent = text;
};
const gender = (p) => p.gender === 'female' ? '女子' : '男子';
const outfit = (p) => [gender(p), p.style === 'shamen' ? '斜面' : '正面',
  MODELS[p.model].brand + ' ' + p.kg + ' kg'].join(' · ');
const distance = (mm) => distanceLabel(mm == null ? null : mm / 1000);
const place = (slot, n) => POSITIONS_BY_SIZE[n]?.[slot] ?? (n === 1 ? '単独' : slot === 0 ? '大前' : '落');
// A timeout or withdrawal ends play before the referee archives the
// current round. Use the very same ledger for the scorebook and export.
export const rounds = (s) => {
  if (!s.round) return [];
  const last = s.history.at(-1);
  return last && last.kind === s.round.kind && last.no === s.round.no ? s.history : [...s.history, s.round];
};
const headline = {
  draw:'引き分け', hits:'本戦の的中数', regular: '本戦の総的中数', team: '団体競射', izume: '射詰競射', enkin: '遠近競射',
  leave: '途中退出', disconnect: '再接続時間の終了', time: '行射時間の終了', waiting: '待ち時間の終了',
};
const faces = {
  28: { standard: TARGETS.standard.name, star: TARGETS.star.name },
  60: { enteki: '得点制・五色的', entekiKasumi: '的中制・霞的' },
};
function pointMark(points) {
  const mark = node('span', points ?? '·', 'kn-mark');
  mark.setAttribute('role', 'img');
  mark.setAttribute('aria-label', points == null ? '未射' : points + '点');
  if (points != null) mark.dataset.points = points;
  const ring = TARGETS.enteki.rings.find((r) => r.points === points);
  if (ring) mark.style.backgroundColor = ring.color;
  return mark;
}

export function onlineDesk(actions) {
  const modal = node('dialog');
  modal.id = 'kyudoNet';
  modal.setAttribute('aria-labelledby', 'kn-title');
  modal.innerHTML = `
    <div class="dialog-top">
      <span class="eyebrow" data-part="discipline"></span>
      <button data-op="back" aria-label="戻る">×</button>
    </div>
    <h2 id="kn-title" tabindex="-1"></h2>
    <div data-page="setup">
      <button data-op="resume" hidden>切断した対戦に戻る</button>
      <div class="kn-distance" role="group" aria-label="射距離">
        <button data-distance="28">近的 <small>28 m</small></button>
        <button data-distance="60">遠的 <small>60 m</small></button>
      </div>
      <div class="kn-grid">
        <label class="kn-full">対戦での表示名<input data-key="name" maxlength="16" autocomplete="off"></label>
        <label class="kn-full">試合設定<select data-key="preset"><option value="">カスタム</option></select></label>
        <label>種別<select data-key="battle"><option value="individual">個人戦</option><option value="team">団体戦</option></select></label>
        <label>各自の射数<select data-key="arrows"><option value="1">1射</option><option value="2">一手　2射</option><option value="4">四ツ矢　4射</option><option value="8">8射</option><option value="12">12射</option><option value="16">16射</option><option value="20">20射</option><option value="custom">指定</option></select></label>
        <label>射数（1〜40）<input data-key="custom" type="number" min="1" max="40" value="6"></label>
        <label>区分<select data-key="division"><option value="male">男子</option><option value="female">女子</option><option value="separate">男女別立ち</option></select></label>
        <label><span data-part="diameter"></span><select data-key="target"></select></label>
        <label>団体の人数<select data-key="lanes"><option value="2">2人</option><option value="3">3人</option><option value="4">4人</option><option value="5">5人</option><option value="6">6人</option></select></label>
        <label>団体競射<select data-key="tieRule"><option value="pair">一手の後は一本</option><option value="single">一本競射</option><option value="repeat">一手を繰り返す</option><option value="draw">引き分け</option></select></label>
        <label>同中のとき<select data-key="tie"><option value="hybrid">射詰${HYBRID_END}本後に遠近</option><option value="izume">射詰で決着</option><option value="enteki">一本競射</option><option value="enkin">遠近で決着</option><option value="draw">引き分け</option></select></label>
        <label>射詰の八寸的<select data-key="izumeSmallAt"><option value="0">切り替えない</option><option value="4">4本目から</option><option value="5">5本目から</option><option value="6">6本目から</option><option value="9">9本目から</option></select></label>
      </div>
      <details class="kn-more">
        <summary>試合の詳細設定</summary>
        <div class="kn-grid">
          <label>先攻<select data-key="first">
            <option value="random">無作為</option><option value="host">ホスト先攻</option>
            <option value="guest">ゲスト先攻</option><option value="specified">射場を指定</option><option value="swap">前の試合と交代</option>
          </select></label>
          <label><span data-part="designation">先攻の射場</span><select data-key="designated"><option value="0">前射場</option><option value="1">後射場</option></select></label>
          <label>団体の進行<select data-key="progress"><option value="independent">両射場独立</option><option value="alternate">一射ごとに交代</option><option value="free">自由練習・射順選択</option></select></label>
          <label>同点のとき<select data-key="pointTie"><option value="rank">的中数・高得点の本数</option><option value="hits">的中数を比較</option><option value="shoot">ただちに競射</option></select></label>
          <label>競射の上限（0で無制限）<input type="number" data-key="tieLimit" min="0" max="50"></label>
          <label>上限に達したら<select data-key="tieEnd"><option value="draw">引き分け</option><option value="hits">本戦の的中数・同中は引き分け</option></select></label>
          <label>制限時間<select data-key="timer"><option value="shot">一射ごと</option><option value="archer">各選手の持ち時間</option><option value="field">射場の持ち時間</option><option value="none">制限なし</option></select></label>
          <label>持ち時間（秒）<input type="number" data-key="seconds" min="12" max="7200"></label>
          <label>切断猶予（秒・0で無効）<input type="number" data-key="reconnect" min="0" max="180"></label>
          <label>部屋のCPU基準的中率（%）<input type="number" data-key="cpuSkill" min="10" max="95"></label>
          <label>コードでの観戦<select data-key="spectators"><option value="false">不可</option><option value="true">許可</option></select></label>
          <label>準備の自動スキップ<select data-key="autoPrep"><option value="false">なし</option><option value="true">あり</option></select></label>
          <label>横風<select data-key="wind"><option value="true">あり</option><option value="false">無風</option></select></label>
          <label>集中力<select data-key="focus"><option value="true">呼吸に合わせる</option><option value="false">呼吸判定なし</option></select></label>
          <label>緊張<select data-key="pressure"><option value="true">あり</option><option value="false">なし</option></select></label>
        </div>
        <p>持ち時間は自分の手番の準備から離れまで。団体は矢所の確認中も次の選手に手番が移ると時計が進みます。競射ごとに回復します。制限時間なしでも通信切断時は猶予後に棄権となります。</p>
        <div class="kn-actions"><button data-op="save">条件を保存</button><button data-op="load">保存条件から複製</button><button data-op="reset">初期化</button></div>
      </details>
      <div data-part="scale" class="kn-scale" hidden>中心から</div>
      <p data-part="farRule" hidden></p>
      <p data-part="playRule"></p>
      <div class="kn-actions">
        <button data-op="random" class="primary">ランダム対戦</button>
        <button data-op="private">部屋を作る</button>
      </div>
      <div class="kn-join">
        <label>友達の部屋コード<input data-key="code" autocapitalize="characters" maxlength="8" autocomplete="off" placeholder="8文字の英数字"></label>
        <button data-op="join">参加する</button>
      </div>
      <details class="kn-more"><summary>仲間として参加・観戦</summary>
        <label>担当する射場<select data-key="team"><option value="0">前射場</option><option value="1">後射場</option></select></label>
        <div class="kn-actions"><button data-op="support">チームに参加</button><button data-op="watch">観戦する</button></div>
        <p>上の部屋コードを使用します。各射場の代表が準備完了する前に参加し、代表が担当選手を割り当てます。観戦は許可した部屋のみです。</p>
      </details>
      <p>同じ条件の相手を探します。コードで参加すると部屋の設定が優先されます。表示名は入室時、出場選手の名前・外見・弓具は準備完了時に相手に伝わります。</p>
    </div>
    <div data-page="lobby" hidden>
      <div data-part="invite" class="kn-invite"><span>部屋コード</span><b data-part="code"></b><button data-op="copy">コピー</button></div>
      <p data-part="ruleSummary"></p>
      <div data-part="members"></div>
      <h3 data-part="lineup">出場選手・立ち順</h3><div data-part="control"></div>
      <div data-part="team"></div>
      <p data-part="hint"></p>
      <div class="kn-actions">
        <button data-op="ready" class="primary">準備完了</button>
        <button data-op="leave">退出</button>
      </div>
    </div>
    <div data-page="scores" hidden>
      <p data-part="result"></p>
      <div data-part="lines"></div>
      <div data-part="replays" class="kn-more" hidden>
        <label>射技の再生<select data-part="replay"></select></label>
        <div class="kn-actions"><button data-op="replay">この射を見る</button>
        <button data-op="download">成績を保存</button></div>
      </div>
      <div class="kn-actions">
        <button data-op="continue" class="primary">対戦に戻る</button>
        <button data-op="resign">棄権する</button>
        <button data-op="again" class="primary">次の対戦へ</button>
        <button data-op="home">道場へ戻る</button>
      </div>
    </div>
    <div data-page="confirm" hidden>
      <p>退出すると相手の勝ちになります。通信中の制限時間は進みます。</p>
      <div class="kn-actions"><button data-op="continue" class="primary">対戦に戻る</button><button data-op="leave">棄権して退出</button></div>
    </div>
    <p data-part="status" role="status" aria-live="polite"></p>
  `;
  document.body.append(modal);
  const input = Object.fromEntries([...modal.querySelectorAll('[data-key]')].map((el) => [el.dataset.key, el]));
  const ui = Object.fromEntries([...modal.querySelectorAll('[data-part]')].map((el) => [el.dataset.part, el]));
  const button = (op) => modal.querySelector('[data-op="' + op + '"]');
  const pages = [...modal.querySelectorAll('[data-page]')];
  const title = modal.querySelector('h2');
  const distances = [...modal.querySelectorAll('[data-distance]')];
  for (const { points } of TARGETS.enteki.rings) ui.scale.append(pointMark(points));
  ui.scale.append('点');
  let page;

  function action(op) {
    const store = 'asobiroom-kyudo-room-options-v3';
    if (['save','load','reset'].includes(op)) {
      try {
        if (op === 'save') {
          const data = submission('private');
          if (!data) return;
          localStorage.setItem(store,JSON.stringify(data.options));
          return status('この端末に条件を保存しました。');
        }
        const saved = op === 'load' ? JSON.parse(localStorage.getItem(store)) : {};
        if (!saved) return status('保存した試合条件がありません。');
        input.preset.value = '';
        fill(matchOptions(saved));
        status(op === 'load' ? '条件を複製しました。' : '初期化しました。');
      } catch { status('この端末では保存・読み込みができません。'); }
      return;
    }
    if (op === 'copy') {
      try {
        navigator.clipboard.writeText(ui.code.textContent)
          .then(() => status('コードをコピーしました。'), () => status('コードを選択してコピーしてください。'));
      } catch {
        status('コードを選択してコピーしてください。');
      }
      return;
    }
    if (op === 'resign' && button('resign').dataset.guest === 'yes') return actions('leave');
    if (op === 'resign') return show('confirm', '対戦を棄権しますか');
    actions(op, op === 'replay' ? ui.replay.value : page);
  }
  modal.addEventListener('click', (event) => {
    const b = event.target.closest('[data-op]');
    if (b) action(b.dataset.op);
  });
  modal.addEventListener('cancel', (event) => {
    event.preventDefault();
    action('back');
  });
  input.code.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) {
      e.preventDefault();
      action('join');
    }
  });
  function show(key, label) {
    const changing = !modal.open || key !== page;
    for (const el of pages) el.hidden = el.dataset.page !== key;
    set(title, label);
    if (!modal.open) modal.showModal();
    if (changing) {
      modal.scrollTop = 0;
      title.focus({ preventScroll: true });
    }
    page = key;
  }
  function status(text) {
    set(ui.status, text);
  }
  function discipline(target) {
    set(ui.discipline, (isEnteki(target) ? '遠的　六十米' : '近的　二十八米') + ' ／ 通信対戦');
  }
  // Keep both faces while switching ranges without changing the offline setup.
  const selected = {};
  function chooseRange(metres) {
    for (const el of distances) el.setAttribute('aria-pressed', String(el.dataset.distance === String(metres)));
    input.target.replaceChildren(...Object.entries(faces[metres]).map(([id, label]) => new Option(label, id)));
    input.target.value = selected[metres];
    settingsChanged();
  }
  for (const el of distances) el.addEventListener('click', () => chooseRange(el.dataset.distance));
  input.preset.append(...Object.keys(presets).filter(k => k !== 'カスタム').map(k=>new Option(k,k)));
  input.preset.onchange = () => {
    const p = presets[input.preset.value];
    if (p) fill(matchOptions({
      ...p, battle:p.lanes === 1 ? 'individual' : 'team', target:input.target.value,
      tieRule:p.teamTie, timer:p.time, tie:p.soloTie === 'line' ? 'enkin' : undefined,
      autoPrep:p.pace === 'スピード',
    }));
  };
  function fill(o) {
    for (const [k,v] of Object.entries(o)) {
      if (input[k] && k !== 'target' && k !== 'tie') input[k].value = String(v);
    }
    if (!input.arrows.value) {
      input.arrows.value = 'custom';
      input.custom.value = o.arrows;
    }
    if (o.battle === 'individual') {
      input.lanes.value = '3';
      input.progress.value = 'independent';
      input.tieRule.value = 'pair';
    }
    if (o.tieRule === 'draw' && o.battle === 'individual') input.tie.value = 'draw';
    else input.tie.value = o.tie !== 'team' ? o.tie : 'hybrid';
    if (o.timer === 'none') input.seconds.value = '65';
    selected[isEnteki(o.target) ? 60 : 28] = o.target;
    chooseRange(isEnteki(o.target) ? 60 : 28);
  }
  function settingsChanged() {
    const target = input.target.value;
    const far = isEnteki(target);
    selected[far ? 60 : 28] = target;
    discipline(target);
    set(ui.diameter, far ? '的（直径100cm）' : '的（直径36cm）');
    const team = input.battle.value === 'team';
    const alternating = !team || input.progress.value === 'alternate';
    const hide = (key, value) => input[key].parentElement.hidden = value;
    hide('lanes',!team || far);
    input.division.querySelector('[value=separate]').textContent = team && far ? '男女混成' : '男女別立ち';
    hide('custom',input.arrows.value !== 'custom');
    hide('tieRule',!team);
    hide('tie',team);
    for (const opt of input.tie.options) opt.hidden = ['draw','enkin'].includes(opt.value) ? false : (opt.value === 'enteki') !== far;
    if (input.tie.selectedOptions[0]?.hidden || !input.tie.value) input.tie.value = far ? 'enteki' : 'hybrid';
    hide('izumeSmallAt',team || far || ['enkin','draw'].includes(input.tie.value));
    input.izumeSmallAt.querySelector('[value="9"]').disabled = input.tie.value === 'hybrid';
    if (input.tie.value === 'hybrid' && input.izumeSmallAt.value === '9') input.izumeSmallAt.value = '0';
    hide('progress',!team);
    hide('first',!alternating);
    hide('designated',!alternating || !['specified','swap'].includes(input.first.value));
    set(ui.designation,input.first.value==='swap'?'前の試合の先攻':'先攻の射場');
    hide('pointTie',target !== 'enteki');
    const free = team && input.progress.value === 'free';
    const archer = input.timer.querySelector('[value=archer]');
    archer.disabled = free;
    if (free && input.timer.value === 'archer') input.timer.value = 'shot';
    hide('seconds',input.timer.value === 'none');
    const draw = (team ? input.tieRule : input.tie).value === 'draw';
    hide('tieLimit',draw);
    hide('tieEnd',draw || !Number(input.tieLimit.value));
    ui.scale.hidden = target !== 'enteki';
    ui.farRule.hidden = !far;
    set(ui.farRule, target === 'enteki'
      ? '総得点で勝負。' + ({rank:'同点なら的中数、次に10・9・7・5・3点の本数を順番に比べます。',
        hits:'同点なら的中数を比べます。',shoot:'同点なら選択した方式で決着します。'})[input.pointTie.value]
      : '総的中数で勝負。');
    if (far && team) ui.farRule.textContent = '各射場3人立・1的。大前、中、落が同じ的を狙います。' + ui.farRule.textContent;
    if (target === 'enteki' && input.pointTie.value === 'rank' && team && input.tieRule.value !== 'single')
      ui.farRule.textContent += ' 規則第38条の方式に合わせるには団体競射で「一本競射」を選択します。';
    set(ui.playRule, (team ? alternating?'両チーム交互に行射。':'前射場と後射場は同時進行。' : '1対1で交互に行射。') +
      (input.timer.value === 'none' ? '制限なし。' : input.timer.selectedOptions[0].textContent + ' ' + input.seconds.value + '秒。') +
      '切断猶予 ' + input.reconnect.value + '秒。');
  }
  for (const [k,el] of Object.entries(input)) if (!['name','code','preset'].includes(k)) el.addEventListener('change', () => {
    if (k === 'timer') input.seconds.value = input.timer.value === 'shot' ? '65' : '600';
    if (k === 'progress' && input.progress.value === 'alternate') input.first.value='random';
    input.preset.value = '';
    settingsChanged();
  });
  function busy(value) {
    for (const el of modal.querySelectorAll('[data-page="setup"] :is(input, button, select)')) el.disabled = value;
  }
  function setup(cfg, name, saved) {
    selected[28] = cfg.target === 'star' ? 'star' : 'standard';
    selected[60] = cfg.farTarget === 'entekiKasumi' ? 'entekiKasumi' : 'enteki';
    input.preset.value = '';
    fill(matchOptions({...cfg, target:selected[cfg.mode === 'enteki' ? 60 : 28]}));
    input.name.value = displayName(name);
    input.code.value = '';
    button('resume').hidden = !saved;
    chooseRange(cfg.mode === 'enteki' ? 60 : 28);
    busy(false);
    status('');
    show('setup', 'オンライン対戦');
  }
  function submission(kind) {
    const name = displayName(input.name.value, '');
    if (!name) {
      status('表示名は連絡先やURLを含まない16文字以内にしてください。');
      input.name.focus();
      return;
    }
    const code = input.code.value.normalize('NFKC').trim().toUpperCase();
    const byCode = ['join','watch','support'].includes(kind);
    if (byCode && !/^[A-HJ-NP-Z2-9]{8}$/.test(code)) {
      status('8文字の部屋コードを入力してください。');
      input.code.focus();
      return;
    }
    if (byCode) return {name,kind,code,team:Number(input.team.value)};
    const o = {};
    for (const [k,el] of Object.entries(input)) {
      if (el.parentElement.hidden) continue;
      if (el.type === 'number' && (!el.value || !el.validity.valid)) {
        status('数値の範囲を確認してください。');
        if (el.closest('details')) el.closest('details').open = true;
        el.focus();
        return;
      }
      o[k] = el.type === 'number' || ['arrows','lanes','izumeSmallAt','designated'].includes(k) ? Number(el.value)
        : el.value === 'true' ? true : el.value === 'false' ? false : el.value;
    }
    if (input.arrows.value === 'custom') o.arrows = o.custom;
    if (o.tie === 'draw') o.tieRule = 'draw';
    return {name,kind,options:matchOptions(o)};
  }

  function lobby(room, order, choices, kind, ready, controls) {
    discipline(room.options.target);
    const me = room.players[room.seat];
    const peer = room.players[1 - room.seat];
    const synced = ready && peer && peer.absentUntil == null;
    ui.invite.hidden = kind === 'random';
    set(ui.code, room.code);
    set(ui.ruleSummary, matchLabel(room.options));
    ui.members.replaceChildren();
    for (const [label, p] of [[room.spectator ? '前射場' : 'あなた', me], [room.spectator ? '後射場' : '相手', peer]]) {
      const row = node('div');
      row.append(node('span', label), node('b', p?.name || '待機中'),
        node('strong', !p ? '―' : p.absentUntil ? '接続待ち' : p.ready ? '準備完了' : '編成中'));
      ui.members.append(row);
    }
    ui.control.replaceChildren();
    ui.team.replaceChildren();
    const guest = room.id >= 2;
    button('ready').hidden = ui.lineup.hidden = guest;
    if (guest) {
      set(ui.hint,room.spectator ? '観戦中です。両チームの準備完了後に始まります。' : '担当選手は射場の代表が指定します。');
      status(me?.controls?.includes(room.id) ? '担当選手が決まりました。' : '');
      show('lobby',room.spectator ? '観戦' : (room.seat === 0 ? '前射場' : '後射場') + 'の仲間として参加');
      return;
    }
    const disabled = me.ready || !ready;
    const control = (slot,id) => {
      const select = node('select');
      select.setAttribute('aria-label',slot === 'all' ? '操作の一括指定' : (slot + 1) + '番の担当');
      if (slot === 'all') select.append(new Option('一括指定',''));
      select.append(new Option('自分',room.seat),new Option('CPU',-1));
      for (const m of room.members) if (m.team === room.seat && !m.left && m.absentUntil == null)
        select.append(new Option(m.name + ' (' + m.id + ')',m.id));
      select.disabled = disabled;
      select.value = id;
      select.onchange = () => { if (select.value !== '') actions('control',{slot,id:Number(select.value)}); };
      return select;
    };
    if (kind !== 'random') ui.control.append(control('all',''));
    const list = node('div');
    for (const [i, index] of order.entries()) {
      const label = node('label');
      const select = node('select');
      label.append(node('span', (i + 1) + '番'), select);
      select.setAttribute('aria-label', (i + 1) + '番の選手');
      select.disabled = disabled;
      choices.forEach((p, n) => {
        const option = node('option', p.name + '　' + outfit(p));
        option.value = String(n);
        select.append(option);
      });
      select.value = String(index);
      select.addEventListener('change', () => actions('order', { slot: i, choice: Number(select.value) }));
      if (kind !== 'random') { label.className = 'kn-control'; label.append(control(i,controls[i])); }
      list.append(label);
    }
    ui.team.replaceChildren(...list.children);
    const separate = !isEnteki(room.options.target) && room.options.lanes > 1 && room.options.division === 'separate';
    set(ui.hint, separate ? '各性別の中で上の順を守り、男子の立ち、女子の立ちの順に行射します。' :
      '選手は道場の名簿から選べます。準備完了後は両者が揃うと自動で開始します。');
    button('ready').disabled = !ready || (!synced && !me.ready);
    set(button('ready'), me.ready ? '準備を取り消す' : '準備完了');
    status(!ready ? '接続を確認しています…' : !peer ? '相手の参加を待っています。' :
      !synced ? '相手の再接続を待っています。' : me.ready ? '相手の準備を待っています。' :
      '呼吸に合わせて長押し。上・横・斜め下に引き、会で狙って離します。PCでは空白キーと ↑ ← ↓ を使えます。');
    show('lobby', kind === 'random' && !peer ? '相手を探しています' : '対戦の準備');
  }

  function scores(s, ended, releases = []) {
    discipline(s.options.target);
    const scoring = s.options.target === 'enteki';
    const full = rounds(s);
    const outcome = s.winner == null ? (s.reason === 'draw' ? '引き分け' : '対戦終了') : s.spectator ? s.players[s.winner].name + ' の勝利' : s.winner === s.seat ? '勝利' : '敗北';
    show('scores', ended ? outcome : '対戦の記録');
    status('');
    let reason = headline[s.reason] || '結果';
    if (s.reason === 'enteki') reason = roundLabel(s.round);
    if (scoring && ['regular','team','enteki'].includes(s.reason)) {
      const {points,hits} = s.round;
      reason = roundLabel(s.round) + (points[0] !== points[1] ? 'の総得点' :
        hits[0] !== hits[1] ? 'は同点。的中数' : 'は同点・同中。高得点の本数');
    }
    const text = ended ? reason + (s.winner != null ? 'で決着。' : '。') :
      '通信中は行射時間が進みます。';
    set(ui.result, text + ' ' + matchLabel(s.options) + (ended && s.started ? '　試合時間 ' + Math.round((s.ended-s.started)/1000) + '秒' : ''));
    ui.lines.replaceChildren();
    for (const round of full.slice().reverse()) {
      const part = node('section');
      const total = round.arrows * s.options.lanes;
      const caption = node('h3', roundLabel(round));
      part.append(caption);
      const target = round.kind === 'enkin' ? (isEnteki(s.options.target) ? 'entekiLine' : 'line') : s.options.target;
      if (round.kind === 'enkin') {
        const rows = [0,1].filter(seat => round.rows[seat][0].length).map(seat => {
          const [x,y] = round.impacts[seat][0][0];
          return {name:s.players[seat].roster[0].name,x,y,...round.measures[seat]};
        });
        if (rows.length) part.append(enkinPanel(rows,target));
        if (round.repeated && round !== full.at(-1)) part.append(node('p', '決着せず、再競射へ。'));
        ui.lines.append(part);
        continue;
      }
      const table = node('table');
      if (scoring) table.className = 'kn-points';
      for (const seat of [0,1]) {
        const p = s.players[seat];
        const head = node('tr');
        const mark = (seat === 0 ? '前射場　' : '後射場　') + p.name;
        const done = round.count[seat];
        const score = (scoring ? round.points[seat] + '点　' : '') + round.hits[seat] + '中 / ' + done + '射';
        head.append(node('th', mark), node('th', score));
        table.append(head);
        const rate = n => n ? Math.round(100 * round.hits[seat] / n) + '%' : '―';
        const summary = node('tr');
        summary.append(node('td', '的中率 ' + rate(done)),node('td', '残り ' + (total - done) + '射'));
        table.append(summary);
        for (const [i, marks] of round.rows[seat].entries()) {
          const person = p.roster[i];
          const row = node('tr');
          const cell = node('td');
          const line = p.roster.filter(m=>isEnteki(s.options.target) || m.gender===person.gender);
          const still = round === s.round && s.turns?.[seat]?.lane === i;
          if (still) row.className = 'kn-current';
          const slot = line.indexOf(person);
          const name = node('td', (still ? '▶ ' : '') + (line.length > 1 ? place(slot,line.length) + '　' : '') + person.name);
          const hits = marks.filter(Boolean).length;
          let run = 0, best = 0;
          for (const hit of marks) {run = hit ? run+1 : 0;best = Math.max(best,run);}
          if (marks.length) {
            const impacts = round.impacts[seat][i];
            const kai = impacts.reduce((v,a)=>v+a[2],0)/marks.length/1000;
            const focus = impacts.reduce((v,a)=>v+a[3],0)/marks.length;
            name.append(node('small',hits + '中　' + Math.round(100*hits/marks.length) + '%　' +
              (hits === round.arrows ? '皆中' : '最長 ' + best + '連中')));
            name.append(node('small','平均会 ' + kai.toFixed(1) + '秒　集中 ' + Math.round(focus) + '%'));
          }
          const shots = round.scores[seat][i];
          for (let j = 0; j < round.arrows; j+=4) {
            const stand = node('div',null,'kn-stand');
            if (round.arrows > 4) stand.append(node('small',(1 + j/4) + '立'));
            for (let k = j; k < Math.min(j+4,round.arrows); k++)
              stand.append(scoring ? pointMark(shots[k]) : node('span',marks[k] == null ? '・' : marks[k] ? '○' : '×'));
            cell.append(stand);
          }
          row.append(name,cell);
          table.append(row);
        }
      }
      part.append(table);
      ui.lines.append(part);
    }
    if (full.length > 1 && full[1].no > 1) ui.lines.append(node('p', '本戦と直近の競射を表示しています。'));
    ui.replays.hidden = !ended || !full.length;
    button('replay').hidden = ui.replay.parentElement.hidden = !releases.length;
    if (ended) {
      ui.replay.replaceChildren(...releases.sort((a,b)=>b.at-a.at).map(({turn:t}) => {
        const name = s.players[t.seat].roster[t.lane].name;
        const number = t.kind === 'enkin' ? '' : ' 第' + t.arrow + '射';
        return new Option(roundLabel(t) + (t.seat ? '　後 ' : '　前 ') + name + number,t.id);
      }));
    }
    button('resign').hidden = button('continue').hidden = ended;
    button('home').hidden = button('again').hidden = !ended;
    set(button('resign'), s.id >= 2 ? '退出する' : '棄権する');
    button('resign').dataset.guest = s.id >= 2 ? 'yes' : 'no';
  }

  const live = node('section');
  live.id = 'kyudoLive';
  live.hidden = true;
  live.tabIndex = 0;
  live.setAttribute('aria-label', 'オンライン行射。長押しで弓を引き、ドラッグで狙い、離して射る');
  live.innerHTML = `
    <div class="kn-north">
      <div class="kn-heading">
        <span data-hud="round"></span>
        <b data-hud="actor"></b>
      </div>
      <button data-hud="score" aria-label="対戦記録と退出" aria-describedby="kn-count"><span id="kn-count" data-hud="count"></span><small>記録・退出</small></button>
    </div>
    <div data-hud="playback" hidden>
      <select data-hud="field" aria-label="観戦する射場"><option value="">自動追従</option><option value="0">前射場</option><option value="1">後射場</option><option value="2">全体</option></select>
      <select data-hud="camera" aria-label="観戦カメラ">
        <option value="auto">カメラ自動</option><option value="front">前射場全景</option><option value="back">後射場全景</option>
        <option value="focus">脇正面</option><option value="rear">背面</option><option value="mato">的側</option>
        <option value="path">矢道</option><option value="target">安土</option><option value="left">弓手</option>
        <option value="right">馬手</option><option value="flight">飛翔</option>
      </select>
      <select data-hud="follow" aria-label="追従選手"></select>
      <button data-hud="slow" aria-pressed="false">見せ場を等速</button>
      <button data-hud="prev" aria-label="前の離れ">前へ</button><button data-hud="pause">停止</button><button data-hud="next">次へ</button>
      <select data-hud="pace" aria-label="観戦速度">${[.25,.5,1,1.5,2,4,8,16].map(n=>'<option value="'+n+'">'+n+'倍</option>').join('')}</select>
      <button data-hud="live">ライブ</button>
    </div>
    <select data-hud="choose" aria-label="次に引く選手" hidden></select>
    <span data-hud="notice" role="status" hidden></span>
    <div class="kn-south">
      <div class="kn-meter">
        <small data-hud="gear"></small>
        <b data-hud="phase" role="status"></b>
        <span data-hud="help"></span>
        <div><i data-hud="bar"></i></div>
      </div>
      <button data-hud="skip" aria-keyshortcuts="S" hidden>準備を<br>スキップ<small data-hud="skipTimer"></small></button>
      <button data-hud="hold" tabindex="-1" aria-label="長押しで引く"><span data-hud="verb"></span><small data-hud="timer"></small></button>
    </div>
  `;
  document.getElementById('stage').append(live);
  const h = Object.fromEntries([...live.querySelectorAll('[data-hud]')].map((el) => [el.dataset.hud, el]));
  for (const key of ['field','pace','choose','camera','follow']) h[key].onchange = () => { actions(key,h[key].value); live.focus({preventScroll:true}); };
  for (const key of ['prev','next','pause','live','slow']) h[key].onclick = () => actions(key);
  h.skip.addEventListener('click', e => actions('skip', e));
  h.score.addEventListener('click', () => actions('scores'));
  let shown = false;
  function active(showing) {
    if (shown === showing) return;
    shown = showing;
    live.hidden = !showing;
    document.getElementById('menu').hidden = showing;
    if (showing) {
      modal.close();
      live.focus({ preventScroll: true });
    }
  }

  function draw(s, turn, frame, now, connection, pending, needsPress) {
    const { phase, age, kai, charge, focus, last } = frame;
    const me = turn.controller === s.id;
    const watch = frame.playback;
    h.playback.hidden = !watch || !watch.watcher && (s.options.lanes === 1 || s.options.progress === 'alternate');
    if (watch) {
      for (const key of ['prev','next','pause','pace','live','slow']) h[key].hidden = !watch.watcher;
      h.field.hidden = s.options.lanes === 1;
      h.field.value = watch.view ?? '';
      h.camera.value = watch.camera;
      h.follow.hidden = s.options.lanes === 1;
      h.slow.setAttribute('aria-pressed',String(watch.slow));
      set(h.slow,watch.slowed && watch.speed > 1 ? '等速再生中' : '見せ場を等速');
      if (h.follow.dataset.code !== s.code) {
        h.follow.dataset.code = s.code;
        h.follow.replaceChildren(new Option('選手を追従',''),...s.players.flatMap((p,seat)=>
          p.roster.map((m,lane)=>new Option((seat ? '後 ' : '前 ') + m.name,seat + '-' + lane))));
      }
      h.follow.value = watch.follow;
      if (watch.speed) h.pace.value = watch.speed;
      set(h.pause,watch.speed ? '停止' : '再生');
      h.live.disabled = watch.live;
    }
    const free = s.options.progress === 'free' && s.id === turn.seat && !last && turn.began == null;
    h.choose.hidden = !free;
    if (free && h.choose.dataset.id !== s.code + turn.id) {
      h.choose.dataset.id = s.code + turn.id;
      h.choose.replaceChildren(...s.players[turn.seat].roster.map((p,i) => {
        const o = new Option((i+1) + '　' + p.name,i);
        o.disabled = s.round.rows[turn.seat][i].length >= s.round.arrows;
        return o;
      }));
      h.choose.value = turn.lane;
    }
    const shooter = s.players[turn.seat].roster[turn.lane];
    const who = me ? 'あなた' : turn.seat === 0 ? '前射場' : '後射場';
    const lineSize = s.players[turn.seat].roster.filter((p) => isEnteki(turn.target) || p.gender === turn.gender).length;
    const position = s.options.lanes > 1 ? gender(shooter) + ' ' + place(turn.slot, lineSize) + '　' : '';
    const far = isEnteki(turn.target);
    const scoring = turn.target === 'enteki';
    const face = far ? '60m ' + (scoring ? '得点制' : '的中制') : TARGETS[turn.target].name;
    const prefix = turn.kind === 'enkin' ? '遠近競射' : roundLabel(turn) + '・' + face +
      (turn.arrows > 4 ? ' 第' + turn.stand + '立' : '') +
      (turn.arrows > 1 ? ' ' + ((turn.arrow - 1) % 4 + 1) + '射目' : '');
    set(h.round, prefix);
    set(h.actor, who + '　' + position + shooter.name);
    h.gear.hidden = turn.kind === 'enkin';
    set(h.gear, MODELS[shooter.model].brand + ' ' + shooter.kg + ' kg　' +
      (turn.wind < 0 ? '← ' : '→ ') + Math.abs(turn.wind).toFixed(1) + ' m/s');
    const round = s.round.kind === turn.kind && s.round.no === turn.no ? s.round : s.history.at(-1);
    // The referee commits at release. Reveal the result to both seats on impact.
    const value = (seat) => {
      const shot = s.lasts?.[seat];
      const inFlight = shot && shot.turn.no === round.no && shot.turn.kind === round.kind && now < shot.at + shot.shot.contactTime * 1000;
      const count = round.count[seat] - Number(!!inFlight);
      const hits = round.hits[seat] - Number(!!inFlight && shot.verdict.hit);
      const points = scoring ? round.points[seat] - (inFlight ? shot.verdict.points : 0) + '点' : '';
      return s.options.lanes === 1 ? points || hits + (far ? '中' : '') :
        (points ? points + ' ' : '') + hits + '中 / ' + count + '射';
    };
    const measure = (seat) => {
      const row = round.measures?.[seat];
      if (!row || phase === 'flight' && turn.seat === seat) return '―';
      return row.fault ? '失' : row.ground ? '矢道' : offMat(row,far) ? 'マット外' : distanceLabel(row.distance);
    };
    const totals = round.kind === 'enkin'
      ? '前 ' + measure(0) + '\n後 ' + measure(1)
      : s.options.lanes > 1 || s.spectator ? '前 ' + value(0) + '\n後 ' + value(1) :
        '自 ' + value(s.seat) + ' ／ 相 ' + value(1 - s.seat);
    if (h.count.textContent !== totals) {
      set(h.count, totals);
      h.score.classList.toggle('kn-far', far && s.options.lanes === 1);
      if (!matchMedia('(prefers-reduced-motion: reduce)').matches) h.count.animate?.([{color:'#ffe09e'},{color:'inherit'}],380);
    }
    const peer = s.players[1 - s.seat];
    const note = !connection ? '再接続中…' : peer.absentUntil ? '相手の接続が切れました。再接続を待っています。' :
      needsPress ? '押し直して行射を続けてください。制限時間は進んでいます。' : '';
    h.notice.hidden = !note;
    set(h.notice, note);
    let label = '', hint = '', action = '', progress = 0;
    if (phase === 'prep') {
      const cue = nockingCue(frame.kind, frame.formAge, shooter.style,shooter.shooting,turn.arrow-1,turn.arrows);
      label = frame.lineMove?.phase==='exit' ? '退場' : frame.opening != null ? '足踏み' : cue[0];
      action = '準備';
      progress = age / frame.duration;
      hint = frame.lineMove?.phase==='exit' ? '足を閉じて射位を離れる' : frame.opening != null ? '左右の足を開く' : cue[2];
    } else if (phase === 'breathe') {
      label = '弓構え';
      action = '引く';
      hint = s.options.focus ? '金の帯が満ちたら長押し' : '長押しで打起し';
      progress = focus;
    } else if (phase === 'uchi') {
      label = '打起し';
      action = frame.cue || '保つ';
      hint = (frame.pace || '矢印に沿って引く') + '　集中 ' + Math.round(focus*100) + '%';
      progress = age / TEMPO.uchi;
    } else if (phase === 'hiki') {
      label = age < TEMPO.daisan ? '大三' : shooter.style === 'shamen' && atMewari(age) ? '目割り' : '引分け';
      action = frame.cue || '引く';
      hint = frame.pace || '会に入ったらドラッグで狙う';
      progress = age / TEMPO.hiki;
    } else if (phase === 'kai') {
      label = '会　' + kai.toFixed(1) + ' 秒';
      action = '放つ';
      hint = '充実 ' + Math.floor(charge) + '%　' + (kai >= 10 ? '疲れ' : charge >= 99 ? '離して射る' : far ? '風上へ補正' : '左半月に合わせる');
      progress = charge / 100;
    } else if (phase === 'flight') {
      label = '離れ';
      action = '離れ';
    } else if (phase === 'exit') {
      label = action = '退場';
      hint = '足を閉じて射位を離れる';
    } else {
      label = (scoring ? last.verdict.points + '点　' : '') + (last.verdict.hit ? '的中' : '外れ');
      action = '残心';
      hint = last.verdict.label + '　' + distance(last.distance);
      progress = last.verdict.hit ? 1 : 0;
    }
    if (h.phase.textContent !== label) {
      set(h.phase, label);
      h.bar.style.backgroundColor = scoring && phase === 'aftermath'
        ? TARGETS.enteki.rings.find((r) => r.points === last.verdict.points)?.color || '' : '';
    }
    set(h.help, me || phase === 'aftermath' || phase === 'exit' ? hint : '行射を観戦中');
    set(h.verb, me ? pending ? '判定中' : needsPress ? '再開' : action : '観戦');
    set(h.timer, last ? (me ? '' : action) : turn.deadline == null ? '制限なし' : '残り' + Math.max(0, Math.ceil((turn.deadline - now) / 1000)) + '秒');
    const skip = me && !turn.skipped && connection && phase === 'prep' && age >= (turn.continuing ? .1 : TEMPO.prep+.1);
    h.skip.hidden = !skip;
    h.hold.hidden = skip;
    if (skip) set(h.skipTimer, h.timer.textContent);
    h.hold.setAttribute('aria-disabled', String(!me || !!last || pending || !connection || phase === 'prep'));
    h.bar.style.transform = 'scaleX(' + Math.max(0, Math.min(1, progress)) + ')';
  }
  return { modal, live, setup, status, submission, busy, active, lobby, scores, draw,
    close: () => modal.close(), get page() { return page; } };
}
