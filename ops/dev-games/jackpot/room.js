import { createReels } from '../life-jackpot/reels.js';
import { playRoll } from '../life-jackpot/perform.js';
import { effects } from '../life-jackpot/effects.js';
import { rankFor } from '../life-jackpot/catalog.js';
import { iconElement, fit } from '../life-jackpot/paint.js';
import { band } from './band.js';

export const $ = (id) => document.getElementById(id);
export function el(tag, value = '', cls = '') {
  const n = document.createElement(tag);
  if (cls) n.className = cls;
  n.textContent = value;
  return n;
}
const visible = (id, on) => {
  $(id).hidden = !on;
};
const text = (id, v) => {
  $(id).textContent = v;
};
const six = (v) => Array(6).fill(v);
function durable(key, notify) {
  let failed = false;
  return {
    get failed() {
      return failed;
    },
    read() {
      try {
        return JSON.parse(localStorage.getItem(key)) ?? {};
      } catch {
        return {};
      }
    },
    write(data) {
      try {
        localStorage.setItem(key, JSON.stringify(data));
        failed = false;
      } catch {
        if (!failed) {
          failed = true;
          notify('この端末では保存できません。この画面内で遊べます。', 3100);
        }
      }
    },
  };
}
function valid(s, game) {
  if (s?.version !== 1 || !Number.isInteger(s.index) || s.index < 0 || s.index >= game.count) return false;
  if (!['choose', 'ready', 'spin', 'result', 'duel', 'live', 'verdict', 'ending'].includes(s.phase)) return false;
  if (
    !Array.isArray(s.stats) ||
    s.stats.length !== 6 ||
    !s.stats.every((v) => Number.isInteger(v) && v >= 0 && v <= 320)
  )
    return false;
  if (!Array.isArray(s.log) || s.log.length > game.count || !Array.isArray(s.choices)) return false;
  if (['spin', 'result'].includes(s.phase) && !(s.draw?.pending?.length === 6 && s.draw.feverHits?.length === 5))
    return false;
  if (['duel', 'live', 'verdict'].includes(s.phase) && !s.duel) return false;
  if (s.log.some((e) => !e || typeof e !== 'object')) return false;
  if (
    s.phase === 'spin' &&
    (!Array.isArray(s.draw.styles) || s.draw.styles.length !== 6 || s.draw.revivalCounts?.length !== 6)
  )
    return false;
  return game.valid(s);
}

export function startRoom(game) {
  const { skin, model, art } = game,
    { symbols, labels, colors, letters } = skin;
  const bonus = letters.join(''),
    room = window.AsobiRoom,
    clock = room?.clock ?? window;
  const audio = band(room, clock, game.music);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)').matches;
  const fx = effects($('sparks'), clock, reduced);
  const db = durable('asobiroom.' + game.id + '.career.v1', fx.notify);
  const seq = ['標準', '高速', 'じっくり'];
  let pace = 0,
    s = null,
    backup = null,
    past = null,
    menu = false,
    hidden = document.hidden;
  const positions = six(0);
  let phase = 'intro',
    projection = null,
    hoist = null,
    stats = six(0),
    pending = null,
    locked = six(false),
    ranks = six(false),
    spot = -1;
  let frame = 0,
    lastTap = -Infinity,
    fieldPos = 0,
    replaying = false,
    wallKey = '';
  const reels = createReels({
    canvas: $('reels'),
    rail: $('feverstrip'),
    skin,
    clock,
    reduced,
    state: () => ({
      positions,
      phase,
      locked,
      pending,
      stats,
      rankUps: ranks,
      spot,
      boosted: s ? labels.map((_, i) => !!model.boost(s, i)) : six(false),
    }),
  });
  $('machine').dataset.bonus = bonus;
  const live = () => !clock.paused && !menu && !$('dialog').open && !hidden;
  const speed = () => reduced || pace === 1;
  const icon = (i) => {
    const node = iconElement(symbols[i]);
    node.style.color = colors[i];
    return node;
  };
  function store() {
    if (s?.phase === 'ending') {
      past = s;
      backup = null;
    } else if (s) backup = s;
    db.write({ pace, backup, past });
  }
  function read() {
    const v = db.read();
    backup = valid(v.backup, game) && v.backup.phase !== 'ending' ? v.backup : null;
    past = valid(v.past, game) && v.past.phase === 'ending' ? v.past : null;
    if (Number.isInteger(v.pace) && seq[v.pace]) pace = v.pace;
  }
  function panel(title) {
    text('heading', title);
    const body = $('body');
    body.replaceChildren();
    body.scrollTop = 0;
    if (!$('dialog').open) {
      $('dialog').showModal();
      room?.pause();
    }
    return body;
  }
  function unpause() {
    if (!menu && !$('dialog').open && !hidden && !document.hidden) room?.resume();
  }
  function close() {
    if ($('dialog').open) $('dialog').close();
    unpause();
  }
  function call(top, mid, bottom, tier = 0) {
    text('stamp', top);
    text('message', mid);
    text('detail', bottom);
    $('call').dataset.tier = tier;
  }
  function setAction(label) {
    text('spin', label);
    $('spin').disabled = false;
  }
  function totals(node, values) {
    node.replaceChildren();
    values.forEach((v, i) => {
      const tile = el('div'),
        t = el('span', labels[i]);
      tile.append(icon(i), t, el('b', String(v)), el('small', rankFor(v)));
      node.append(tile);
    });
  }
  function meter() {
    const { stage, counter, sub, metrics } = game.banner(s, stats);
    text('stage', stage);
    text('counter', counter);
    text('serial', sub);
    $('meter').replaceChildren(
      ...metrics.map(([label, value]) => {
        const entry = el('div');
        entry.append(el('span', label), el('b', value));
        return entry;
      }),
    );
    totals($('totals'), stats);
  }
  function timeline() {
    $('timeline').replaceChildren(
      ...Array.from({ length: game.count }, (_, i) => {
        const dot = el('i');
        dot.dataset.state = i > s.index ? 'wait' : i < s.index ? 'past' : 'now';
        if (game.isEvent(i)) dot.classList.add('match');
        return dot;
      }),
    );
  }
  function choice() {
    const { ask, note, tip, tag } = game.ask(s);
    text('ask', ask);
    call(tag, note, tip);
    art.vista($('vista'), s);
    $('options').replaceChildren(
      ...s.choices.map((item, index) => {
        const { name, info, ids, mark } = game.choice(s, item);
        const b = el('button', '', 'option');
        b.dataset.kind = mark || '';
        const badge = el('span', '', 'badge');
        badge.append(iconElement(mark || symbols[ids[0]]));
        const copy = el('span', '', 'optionLabel');
        copy.append(el('b', name));
        if (info) copy.append(el('small', info));
        const ups = el('span', '', 'perks');
        for (const i of ids) {
          const perk = el('span', labels[i] + (model.boost(s, i, item) > 1 ? ' ↑↑' : ' ↑'));
          perk.style.color = colors[i];
          ups.append(perk);
        }
        b.append(badge, copy, ups, iconElement('next'));
        b.onclick = () => choose(index);
        return b;
      }),
    );
  }
  function choose(i) {
    if (!live() || phase !== 'choose' || s.choices[i] == null) return;
    audio.unlock();
    audio.chord('rank', 0.047);
    s.choice = s.choices[i];
    s.phase = 'ready';
    change();
  }
  function setBonus(msg, on) {
    text('feverstatus', msg);
    $('machine').dataset.fever = String(on);
  }
  function prepare() {
    const result = phase === 'result';
    const d = result ? s.draw : null;
    spot = -1;
    locked = six(result);
    pending = d?.pending ?? null;
    reels.reset();
    positions.splice(0, 6, ...(d ? pending.map((v) => v - 1) : six(0)));
    const v = s.draw;
    ranks = result && v ? stats.map((n, i) => rankFor(n) !== rankFor(n - v.pending[i])) : six(false);
    letters.forEach((l, i) => reels.setFeverSlot(i, d ? d.feverHits[i] : s.fever ? l : ''));
    $('machine').dataset.state = result ? (Math.max(...pending) >= 15 ? 'legend' : 'result') : phase;
    setBonus(
      result
        ? d.feverActive
          ? d.feverNext
            ? bonus + ' 継続！'
            : bonus + ' 終了'
          : '通常モード'
        : s.fever
          ? bonus + ' 継続中・' + s.chain + '連'
          : bonus + ' が揃うと高い数字のチャンス',
      result ? d.feverActive : s.fever,
    );
    reels.resize();
    if (phase === 'ready') {
      call(...game.ready(s));
      setAction('回す');
    }
    if (phase === 'result') {
      call(...game.result(s));
      setAction(game.next(s));
      $('reels').setAttribute('aria-label', pending.map((v, i) => labels[i] + ' ＋' + v).join('、'));
    } else $('reels').setAttribute('aria-label', '6つの能力のリール');
    if (phase === 'spin') perform();
  }
  function perform() {
    const d = s.draw;
    pending = d.pending;
    let n = 0,
      sum = 0;
    setAction('止める');
    call('SPIN', '上段の5文字に注目', '自動停止・タップでひとつずつ停止');
    projection = playRoll({
      clock,
      reels,
      draw: d,
      rate: pace === 2 ? 1 : 1.46,
      fast: speed(),
      reduced,
      positions,
      locked,
      audio,
      fx,
      focus: (i) => {
        spot = i;
      },
      onLand(i, v, all) {
        const before = rankFor(stats[i]);
        stats[i] += v;
        const now = rankFor(stats[i]);
        ranks[i] = before !== now;
        n++;
        sum += v;
        if (all) return;
        meter();
        if (ranks[i]) audio.chord('rank');
        const level = v >= 15 ? 3 : v >= 10 ? 2 : 1;
        fx.burst($('reels'), {
          i,
          level,
          color: v >= 15 ? '#ffdafa' : v >= 10 ? '#ffdf67' : colors[i],
          note: ranks[i] ? now + ' に昇格！' : v >= 15 ? 'RAINBOW' : v >= 10 ? 'GOLD' : '',
        });
        call(
          n + ' / 6　合計 ＋' + sum,
          labels[i] + ' ＋' + v,
          ranks[i]
            ? 'ランク ' + before + ' → ' + now
            : v >= 15
              ? '虹の大当たり！'
              : v >= 10
                ? '金の大当たり！'
                : '「止める」で次のリールへ',
          level,
        );
      },
      onFever(on, carry) {
        setBonus(on ? bonus + (carry ? ' 継続！' : ' 突入！') : '通常モード', on);
        call(
          on ? bonus : 'SPIN',
          on ? '高い数字のチャンス！' : '能力リールが回転中',
          '止めるタイミングで抽選は変わりません',
          on ? 2 : 0,
        );
        audio.scene('play', on);
      },
      onCue(lv, up) {
        audio.duck();
        audio.tone(165 + lv * 55, 0.4, 0.043, 0, 'triangle', 329 + lv * 87);
        if (up || lv >= 3) audio.chord('rank');
      },
      report: (a, b) => call('FREEZE', a, b, 3),
      onFinish(skipped) {
        projection = null;
        model.apply(s);
        change();
        const high = Math.max(...s.draw.pending);
        audio.chord(high >= 15 ? 'fever' : 'rank', 0.055);
        if (skipped || high >= 15) fx.burst($('call'), { level: high >= 15 ? 3 : 2, all: high >= 15 });
      },
    });
  }

  function drawField() {
    if ($('battle').hidden || !s) return;
    const view = fit($('field'), 2, 1550000);
    if (!view) return;
    art.field(view, s, fieldPos, reduced);
  }
  function eventUI() {
    const { title, badge, metrics, news, actions, label } = game.duel(s, replaying, fieldPos);
    text('rival', title);
    text('count', badge);
    $('odometer').replaceChildren(
      ...metrics.map(([k, v]) => {
        const x = el('div');
        x.append(el('small', k), el('b', String(v)));
        return x;
      }),
    );
    call(...news);
    $('tactics').replaceChildren(
      ...(actions || []).map(([id, name, disabled]) => {
        const b = el('button', name);
        b.disabled = !!disabled;
        b.dataset.action = id;
        b.onclick = () => action(id);
        return b;
      }),
    );
    visible('tactics', !!actions?.length);
    visible('watch', !!game.replay && phase === 'verdict' && !replaying);
    setAction(label);
    text('watch', 'スロー再生');
  }
  function encounter() {
    fieldPos = replaying || phase === 'live' || phase === 'duel' ? 0 : 1;
    eventUI();
    drawField();
    if (!replaying && phase !== 'live') return;
    const { duration, steps } = game.sequence(s);
    const start = clock.performance.now();
    const length = replaying
      ? reduced
        ? 580
        : duration * 1.85
      : speed()
        ? reduced
          ? 260
          : Math.min(710, duration * 0.26)
        : duration * (pace === 2 ? 1.2 : 1);
    let idx = 0,
      skip = false;
    hoist = () => {
      skip = true;
    };
    function animate(t) {
      const p = skip ? 1 : Math.min(1, (t - start) / length);
      fieldPos = p;
      if (!skip)
        while (idx < steps.length && p >= steps[idx][0]) {
          const [, fn] = steps[idx++];
          fn({ audio, fx, call, field: $('field'), replaying, update: eventUI, compact: length < 1000 });
        }
      drawField();
      if (p < 1) {
        frame = clock.requestAnimationFrame(animate);
        return;
      }
      frame = 0;
      hoist = null;
      if (skip) audio.silence();
      if (replaying) {
        replaying = false;
        show();
      } else {
        model.settle(s);
        change();
        if (skip) audio.chord('rank');
        game.after?.(s, { audio, fx, call, skip });
      }
    }
    frame = clock.requestAnimationFrame(animate);
  }
  function background() {
    const canvas = $('sky');
    const view = fit(canvas, 1.6, 2200000);
    if (!view) return;
    const key = [canvas.width, canvas.height, game.place(s)].join(':');
    if (key !== wallKey) {
      wallKey = key;
      art.sky(view, s);
    }
  }
  function show() {
    phase = s ? s.phase : 'intro';
    const intro = phase === 'intro',
      end = phase === 'ending',
      active = !(intro || end);
    const choosing = phase === 'choose',
      cabinet = ['ready', 'spin', 'result'].includes(phase);
    const duel = active && !cabinet && !choosing;
    document.body.dataset.phase = replaying ? 'replay' : phase;
    visible('intro', intro);
    visible('ending', end);
    visible('season', active);
    visible('fork', choosing);
    visible('machine', cabinet);
    visible('battle', duel);
    visible('actions', !choosing);
    visible('tactics', false);
    visible('skip', phase === 'spin');
    visible('watch', false);
    text('pace', seq[pace]);
    $('pace').disabled = ['live', 'spin'].includes(phase) || replaying;
    audio.scene(intro ? 'intro' : end ? 'ending' : duel ? 'duel' : 'play', !!s?.fever);
    background();
    if (intro) {
      visible('resume', !!backup);
      visible('past', !!past);
      $('start').classList.toggle('go', !backup);
      if (backup) text('resume', 'つづきから ・ ' + game.banner(backup, backup.stats).counter);
      art.logo($('logo'));
      return;
    }
    stats = s.stats.slice();
    if (end) {
      const { tag, name, description } = game.ending(s);
      text('feedback', '');
      text('final', tag);
      text('honor', name);
      text('tally', description);
      totals($('finalstats'), stats);
      art.card($('card'), s);
      $('card').setAttribute('aria-label', name + ' ' + description);
      return;
    }
    meter();
    timeline();
    if (choosing) choice();
    else if (cabinet) prepare();
    else encounter();
  }
  function change() {
    store();
    show();
  }
  function cancel() {
    clock.cancelAnimationFrame(frame);
    frame = 0;
    replaying = false;
    hoist = null;
    projection?.reset();
    projection = null;
    reels.reset();
    fx.stop();
    audio.silence();
  }
  function begin(next) {
    cancel();
    close();
    audio.unlock();
    s = next || { version: 1, ...model.newRun() };
    change();
    audio.chord('rank');
  }
  function guard() {
    if (!backup) return begin();
    const v = panel('最初から遊ぶ');
    v.append(el('p', game.warning));
    const abandon = el('button', '最初から始める', 'go'),
      keep = el('button', 'キャンセル');
    abandon.id = 'abandon';
    abandon.onclick = () => begin();
    keep.onclick = close;
    v.append(abandon, keep);
  }
  function action(act) {
    if (!live()) return;
    audio.unlock();
    if (projection) {
      projection.brake();
      return;
    }
    if (hoist) {
      hoist();
      return;
    }
    const now = clock.performance.now();
    // Keep a double-tap on "next" from starting two turns of a duel.
    if (now - lastTap < 132) return;
    lastTap = now;
    if (phase === 'ready') model.spin(s);
    else if (phase === 'duel') model.swing(s, act);
    else if (phase === 'result' || phase === 'verdict') {
      model.advance(s);
      audio.tone(494, 0.14, 0.038);
    } else return;
    change();
    if (phase === 'duel' && s.duel.turn === 0) audio.effect('enter');
    if (phase === 'ending' && game.finalChord) return game.finalChord(s, { audio, fx, card: $('card') });
    if (phase === 'ending') {
      audio.chord('fever', 0.095);
      fx.burst($('card'), { all: true, level: 3 });
    }
  }
  function history(state) {
    const zone = panel(game.record);
    if (!state) return;
    game.history(zone, state, totals);
  }
  function rules() {
    const zone = panel(game.manual);
    game.rules(zone, s);
    zone.append(
      el('h3', bonus + ' とフリーズ'),
      el(
        'p',
        '上段は1文字ごとに45%。5文字が揃う確率は約1.85%、継続率は75%。毎回0.5%のフリーズで6リールすべてが＋10以上になります。',
      ),
      el(
        'p',
        '＋10〜14は金、＋15〜20は虹。次の表はフリーズを除く各リールの確率です。対象を選択すると表に反映されます。',
      ),
    );
    const t = el('table');
    const line = el('tr');
    ['能力', '通常で＋10以上', bonus + 'で＋10以上'].forEach((v) => line.append(el('th', v)));
    t.append(line);
    const snap = s || model.newRun();
    labels.forEach((l, i) => {
      const row = el('tr');
      row.append(el('th', l));
      [false, true].forEach((hot) => {
        const tab = model.odds(snap, hot, i);
        row.append(el('td', (tab.slice(9).reduce((a, b) => a + b) / 10).toFixed(1) + '%'));
      });
      t.append(row);
    });
    zone.append(
      t,
      el(
        'p',
        'スペースで進む、数字の1〜3で選択、Sで一括停止、Pでポーズ。演出速度や停止操作によって結果は変わりません。',
      ),
    );
  }
  function rawCopy(txt) {
    const v = panel('結果を選択してコピー');
    const a = el('textarea');
    a.value = txt;
    a.readOnly = true;
    v.append(a);
    a.focus();
    a.select();
  }
  $('share').onclick = async () => {
    const src = s,
      txt = model.summary(src);
    try {
      await navigator.clipboard.writeText(txt);
      if (s === src) text('feedback', '結果をコピーしました');
    } catch {
      if (s === src) rawCopy(txt);
    }
  };
  $('save').onclick = () => {
    const canvas = $('card');
    canvas.toBlob((blob) => {
      if (!blob) {
        text('feedback', '保存できませんでした');
        return;
      }
      const link = el('a');
      link.href = URL.createObjectURL(blob);
      link.download = game.id + '.png';
      document.body.append(link);
      link.click();
      link.remove();
      window.setTimeout(() => URL.revokeObjectURL(link.href), 45000);
    });
  };
  $('reset').onclick = $('start').onclick = guard;
  $('again').onclick = () => begin();
  $('resume').onclick = () => {
    if (backup) begin(backup);
  };
  $('spin').onclick = () => action();
  $('watch').onclick = () => {
    if (phase === 'verdict' && !hoist && live()) {
      replaying = true;
      show();
    }
  };
  $('skip').onclick = () => {
    if (live()) projection?.skip();
  };
  $('history').onclick = $('endhistory').onclick = () => history(s);
  $('past').onclick = () => history(past);
  $('title').onclick = () => {
    cancel();
    s = null;
    show();
  };
  $('pace').onclick = () => {
    pace = (pace + 1) % 3;
    text('pace', seq[pace]);
    store();
    audio.tone(523 + pace * 80);
  };
  $('odds').onclick = $('rules').onclick = rules;
  $('close').onclick = close;
  $('dialog').addEventListener('close', unpause);
  document.addEventListener('asobi:menuopen', () => {
    menu = true;
  });
  document.addEventListener('asobi:menuclose', () => {
    menu = false;
    unpause();
  });
  document.addEventListener('asobi:resume', () => {
    if (hidden || document.hidden || $('dialog').open) room?.pause();
  });
  document.addEventListener('keydown', (e) => {
    if (!live() || e.altKey || e.ctrlKey || e.metaKey || e.isComposing || e.defaultPrevented) return;
    if (e.repeat) {
      if (e.code === 'Space' || e.code === 'Enter') e.preventDefault();
      return;
    }
    if (e.code === 'KeyS' && projection) {
      projection.skip();
      return;
    }
    if (phase === 'choose' && /^Digit[1-3]$/.test(e.code)) {
      choose(+e.code.slice(-1) - 1);
      return;
    }
    if (e.code !== 'Space' || e.target.closest?.('button,a,input,select,textarea')) return;
    e.preventDefault();
    if (phase === 'intro') begin(backup);
    else if (phase === 'ending') begin();
    else action();
  });
  function hide() {
    hidden = true;
    room?.pause();
  }
  function reveal() {
    hidden = false;
    unpause();
  }
  window.addEventListener('pagehide', hide);
  window.addEventListener('pageshow', reveal);
  document.addEventListener('visibilitychange', () => (document.hidden ? hide() : reveal()));
  const ro = new ResizeObserver(() => {
    background();
    drawField();
  });
  ro.observe($('sky'));
  ro.observe($('field'));
  room?.connect({
    active: () => !['intro', 'ending'].includes(phase),
    notice: () => (db.failed ? 'この端末では保存できません。離れると今回の進行は失われます。' : game.notice),
  });
  read();
  show();
}
