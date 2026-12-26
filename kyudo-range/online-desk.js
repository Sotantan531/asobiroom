import { nockingCue } from './yatsugae.js?v=20261224r1';
import { MODELS, TARGETS, TEMPO } from './flight.js?v=20261224r1';
import { atMewari } from './form.js?v=20261224r1';
import { POSITIONS_BY_SIZE } from './competition.js?v=20261224r1';
import { matchOptions, matchLabel, roundLabel, displayName, HYBRID_END, REJOIN_MS, TURN_MS } from './online-rules.js?v=20261224r1';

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
const distance = (mm) => mm == null ? '地面' : (mm / 10).toFixed(1) + ' cm';
const place = (slot, n) => POSITIONS_BY_SIZE[n]?.[slot] ?? (n === 1 ? '単独' : slot === 0 ? '大前' : '落');
const rounds = (s) => {
  if (!s.round) return [];
  const last = s.history.at(-1);
  return last && last.kind === s.round.kind && last.no === s.round.no ? s.history : [...s.history, s.round];
};
const headline = {
  regular: '本戦の総的中数', team: '団体競射', izume: '射詰競射', enkin: '遠近競射',
  leave: '途中退出', disconnect: '再接続時間の終了', time: '行射時間の終了', waiting: '待ち時間の終了',
};

export function onlineDesk(actions) {
  const modal = node('dialog');
  modal.id = 'kyudoNet';
  modal.setAttribute('aria-labelledby', 'kn-title');
  modal.innerHTML = `
    <div class="dialog-top">
      <span class="eyebrow">近的　二十八米 ／ 通信対戦</span>
      <button data-op="back" aria-label="戻る">×</button>
    </div>
    <h2 id="kn-title" tabindex="-1"></h2>
    <div data-page="setup">
      <button data-op="resume" hidden>切断した対戦に戻る</button>
      <div class="kn-grid">
        <label class="kn-full">対戦での表示名<input data-key="name" maxlength="16" autocomplete="off"></label>
        <label>種別<select data-key="battle"><option value="individual">個人戦</option><option value="team">団体戦</option></select></label>
        <label>各自の射数<select data-key="arrows"><option value="2">一手　2射</option><option value="4">四ツ矢　4射</option></select></label>
        <label>区分<select data-key="division"><option value="male">男子</option><option value="female">女子</option><option value="separate">男女別立ち</option></select></label>
        <label>的<select data-key="target"><option value="standard">尺二・霞的</option><option value="star">尺二・星的</option></select></label>
        <label>団体の人数<select data-key="lanes"><option value="3">3人</option><option value="4">4人</option><option value="5">5人</option><option value="6">6人</option></select></label>
        <label>団体競射<select data-key="tieArrows"><option value="1">各自1射</option><option value="2">各自2射</option></select></label>
        <label>同中のとき<select data-key="tie"><option value="hybrid">射詰${HYBRID_END}本後に遠近</option><option value="izume">射詰で決着</option><option value="enkin">遠近で決着</option></select></label>
        <label>射詰の八寸的<select data-key="izumeSmallAt"><option value="0">切り替えない</option><option value="4">4本目から</option><option value="5">5本目から</option><option value="6">6本目から</option><option value="9">9本目から</option></select></label>
      </div>
      <p data-part="playRule"></p>
      <div class="kn-actions">
        <button data-op="random" class="primary">ランダム対戦</button>
        <button data-op="private">部屋を作る</button>
      </div>
      <div class="kn-join">
        <label>友達の部屋コード<input data-key="code" autocapitalize="characters" maxlength="8" autocomplete="off" placeholder="8文字の英数字"></label>
        <button data-op="join">参加する</button>
      </div>
      <p>同じ条件の相手を探します。コードで参加すると部屋の設定が優先されます。表示名は入室時、出場選手の名前・外見・弓具は準備完了時に相手に伝わります。</p>
    </div>
    <div data-page="lobby" hidden>
      <div data-part="invite" class="kn-invite"><span>部屋コード</span><b data-part="code"></b><button data-op="copy">コピー</button></div>
      <p data-part="ruleSummary"></p>
      <div data-part="members"></div>
      <h3>出場選手・立ち順</h3>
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
  let page;

  function action(op) {
    if (op === 'copy') {
      try {
        navigator.clipboard.writeText(ui.code.textContent)
          .then(() => status('コードをコピーしました。'), () => status('コードを選択してコピーしてください。'));
      } catch {
        status('コードを選択してコピーしてください。');
      }
      return;
    }
    if (op === 'resign') return show('confirm', '対戦を棄権しますか');
    actions(op, page);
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
  function settingsChanged() {
    const team = input.battle.value === 'team';
    input.lanes.parentElement.hidden = input.tieArrows.parentElement.hidden = !team;
    input.tie.parentElement.hidden = team;
    input.izumeSmallAt.parentElement.hidden = team || input.tie.value === 'enkin';
    input.izumeSmallAt.querySelector('[value="9"]').disabled = input.tie.value === 'hybrid';
    if (input.tie.value === 'hybrid' && input.izumeSmallAt.value === '9') input.izumeSmallAt.value = '0';
    set(ui.playRule, (team ? '1人で自チーム全員を操作。' : '1対1で交互に行射。') +
      '1射' + TURN_MS / 1000 + '秒。切断後' + REJOIN_MS / 1000 + '秒以内に再接続できます。');
  }
  for (const k of ['battle', 'tie']) input[k].addEventListener('change', settingsChanged);
  function busy(value) {
    for (const el of modal.querySelectorAll('[data-page="setup"] :is(input, button, select)')) el.disabled = value;
  }
  function setup(cfg, name, saved) {
    const options = matchOptions(cfg);
    for (const key of Object.keys(options)) input[key].value = String(options[key]);
    if (!input.tie.value) input.tie.value = 'hybrid';
    if (!input.lanes.value) input.lanes.value = String([3, 4, 5, 6].includes(cfg.lanes) ? cfg.lanes : 3);
    input.name.value = displayName(name);
    input.code.value = '';
    button('resume').hidden = !saved;
    settingsChanged();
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
    if (kind === 'join' && !/^[A-HJ-NP-Z2-9]{8}$/.test(code)) {
      status('8文字の部屋コードを入力してください。');
      input.code.focus();
      return;
    }
    const o = Object.fromEntries(Object.entries(input).map(([k, el]) =>
      [k, ['arrows', 'lanes', 'tieArrows', 'izumeSmallAt'].includes(k) ? Number(el.value) : el.value]));
    return kind === 'join' ? { name, kind, code } : { name, kind, options: matchOptions(o) };
  }

  function lobby(room, order, choices, kind, ready) {
    const me = room.players[room.seat];
    const peer = room.players[1 - room.seat];
    const synced = ready && peer && peer.absentUntil == null;
    ui.invite.hidden = kind === 'random';
    set(ui.code, room.code);
    set(ui.ruleSummary, matchLabel(room.options));
    ui.members.replaceChildren();
    for (const [label, p] of [['あなた', me], ['相手', peer]]) {
      const row = node('div');
      row.append(node('span', label), node('b', p?.name || '待機中'),
        node('strong', !p ? '―' : p.absentUntil ? '接続待ち' : p.ready ? '準備完了' : '編成中'));
      ui.members.append(row);
    }
    const disabled = me.ready || !ready;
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
      list.append(label);
    }
    ui.team.replaceChildren(...list.children);
    const separate = room.options.lanes > 1 && room.options.division === 'separate';
    set(ui.hint, separate ? '各性別の中で上の順を守り、男子の立ち、女子の立ちの順に行射します。' :
      '選手は道場の名簿から選べます。準備完了後は両者が揃うと自動で開始します。');
    button('ready').disabled = !ready || (!synced && !me.ready);
    set(button('ready'), me.ready ? '準備を取り消す' : '準備完了');
    status(!ready ? '接続を確認しています…' : !peer ? '相手の参加を待っています。' :
      !synced ? '相手の再接続を待っています。' : me.ready ? '相手の準備を待っています。' :
      '行射中は長押しで引き、ドラッグで狙い、指を離して射ります。');
    show('lobby', kind === 'random' && !peer ? '相手を探しています' : '対戦の準備');
  }

  function scores(s, ended) {
    const full = rounds(s);
    const outcome = s.winner == null ? '対戦終了' : s.winner === s.seat ? '勝利' : '敗北';
    show('scores', ended ? outcome : '対戦の記録');
    status('');
    const text = ended ? (headline[s.reason] || '結果') + (s.winner != null ? 'で決着。' : '。') :
      '通信中は行射時間が進みます。';
    set(ui.result, text + ' ' + matchLabel(s.options));
    ui.lines.replaceChildren();
    for (const round of full.slice().reverse()) {
      const part = node('section');
      const total = round.arrows * s.options.lanes;
      const caption = node('h3', roundLabel(round));
      part.append(caption);
      const table = node('table');
      for (const seat of [s.seat, 1 - s.seat]) {
        const p = s.players[seat];
        const head = node('tr');
        const mark = (seat === s.seat ? '自分　' : '相手　') + p.name;
        const score = round.kind === 'enkin' ?
          (round.rows[seat][0].length ? distance(round.distances[seat]) : '未射') : round.hits[seat] + '／' + total + '中';
        head.append(node('th', mark), node('th', score));
        table.append(head);
        for (const [i, marks] of round.rows[seat].entries()) {
          const row = node('tr');
          row.append(node('td', p.roster[i].name), node('td',
            Array.from({ length: round.arrows }, (_, j) => marks[j] == null ? '・' : marks[j] ? '○' : '×').join(' ')));
          table.append(row);
        }
      }
      part.append(table);
      ui.lines.append(part);
    }
    if (full.length > 1 && full[1].no > 1) ui.lines.append(node('p', '本戦と直近の競射を表示しています。'));
    button('resign').hidden = button('continue').hidden = ended;
    button('home').hidden = button('again').hidden = !ended;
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
      <button data-hud="score" aria-label="対戦記録と退出"><span data-hud="count"></span><small>記録・退出</small></button>
    </div>
    <span data-hud="notice" role="status" hidden></span>
    <div class="kn-south">
      <div class="kn-meter">
        <small data-hud="gear"></small>
        <b data-hud="phase" role="status"></b>
        <span data-hud="help"></span>
        <div><i data-hud="bar"></i></div>
      </div>
      <button data-hud="hold" tabindex="-1" aria-label="長押しで引く"><span data-hud="verb"></span><small data-hud="timer"></small></button>
    </div>
  `;
  document.getElementById('stage').append(live);
  const h = Object.fromEntries([...live.querySelectorAll('[data-hud]')].map((el) => [el.dataset.hud, el]));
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
    const me = turn.seat === s.seat;
    const shooter = s.players[turn.seat].roster[turn.lane];
    const who = me ? 'あなた' : '相手';
    const lineSize = s.players[turn.seat].roster.filter((p) => p.gender === turn.gender).length;
    const position = s.options.lanes > 1 ? gender(shooter) + ' ' + place(turn.slot, lineSize) + '　' : '';
    const prefix = roundLabel(turn) + ' ／ ' + TARGETS[turn.target].name + ' ／ ' + turn.arrow + '射目';
    set(h.round, prefix);
    set(h.actor, who + '　' + position + shooter.name);
    set(h.gear, MODELS[shooter.model].brand + ' ' + shooter.kg + ' kg　' +
      (turn.wind < 0 ? '← ' : '→ ') + Math.abs(turn.wind).toFixed(1) + ' m/s');
    const round = s.round.kind === turn.kind && s.round.no === turn.no ? s.round : s.history.at(-1);
    const value = (seat) => round.hits[seat] - Number(phase === 'flight' && turn.seat === seat && last?.verdict.hit);
    const measure = (seat) => !round.rows[seat][0].length || (phase === 'flight' && turn.seat === seat)
      ? '―' : distance(round.distances[seat]);
    set(h.count, round.kind === 'enkin'
      ? '自 ' + measure(s.seat) + ' ／ 相 ' + measure(1 - s.seat)
      : '自 ' + value(s.seat) + ' ／ 相 ' + value(1 - s.seat));
    const peer = s.players[1 - s.seat];
    const note = !connection ? '再接続中…' : peer.absentUntil ? '相手の接続が切れました。再接続を待っています。' :
      needsPress ? '押し直して行射を続けてください。制限時間は進んでいます。' : '';
    h.notice.hidden = !note;
    set(h.notice, note);
    let label = '', hint = '', action = '', progress = 0;
    if (phase === 'prep') {
      const cue = nockingCue(frame.kind, frame.formAge, shooter.style);
      label = frame.opening != null ? '足踏み' : cue[0];
      action = '準備';
      progress = age / frame.duration;
      hint = frame.opening != null ? '左右の足を開く' : cue[2];
    } else if (phase === 'breathe') {
      label = '弓構え';
      action = '引く';
      hint = '息が合う瞬間に長押し';
      progress = focus;
    } else if (phase === 'uchi') {
      label = '打起し';
      action = '保つ';
      hint = '押し続けて、静かに引き分ける';
      progress = age / TEMPO.uchi;
    } else if (phase === 'hiki') {
      label = age < TEMPO.daisan ? '大三' : shooter.style === 'shamen' && atMewari(age) ? '目割り' : '引分け';
      action = '狙う';
      hint = 'ドラッグで左半月へ';
      progress = age / TEMPO.hiki;
    } else if (phase === 'kai') {
      label = '会　' + kai.toFixed(1) + ' 秒';
      action = '放つ';
      hint = '充実 ' + Math.floor(charge) + '%　' + (kai >= 10 ? '疲れ' : charge >= 99 ? '離して射る' : '静かに伸び合う');
      progress = charge / 100;
    } else if (phase === 'flight') {
      label = '離れ';
      action = '離れ';
    } else if (phase === 'exit') {
      label = action = '退場';
      hint = '足を閉じて射位を離れる';
    } else {
      label = last.verdict.hit ? '的中' : '外れ';
      action = '残心';
      hint = last.verdict.label + '　' + distance(last.distance);
      progress = last.verdict.hit ? 1 : 0;
    }
    set(h.phase, label);
    set(h.help, me || phase === 'aftermath' || phase === 'exit' ? hint : '相手の行射を観戦中');
    set(h.verb, me ? pending ? '判定中' : needsPress ? '再開' : action : '観戦');
    set(h.timer, last ? (me ? '' : action) : '残り' + Math.max(0, Math.ceil((s.expires - now) / 1000)) + '秒');
    h.hold.setAttribute('aria-disabled', String(!me || !!last || pending || !connection || phase === 'prep'));
    h.bar.style.transform = 'scaleX(' + Math.max(0, Math.min(1, progress)) + ')';
  }
  return { modal, live, setup, status, submission, busy, active, lobby, scores, draw,
    close: () => modal.close(), get page() { return page; } };
}
