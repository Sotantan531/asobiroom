import { areas, tiles, zone, branches } from '../game/board';
import { items } from '../game/items';
import { itemReason, rivals } from '../game/interactions';
import { current, seatName, standings, type Match } from '../game/state';
import type { Session } from '../game/session';
import { rules, type TrialRun } from '../game/trials';
import { icon, itemPic, esc } from './art';
import { action, tag, portrait, cmd, coin, pause, bandeau, circle } from './widgets';
import { controls } from '../input';

const take: Record<number, [string, string, string]> = {
  8: ['イルカ', '海を渡って17へ！　コイン8枚で乗れるよ。', 'イルカに乗る'],
  32: ['遺跡の扉', '42へ進むか、35でコイン20枚か、28へ落下！', '扉を選ぶ'],
  48: ['ツタに挑戦', 'うまく跳べば55・53・51へ！　失敗は44へ。', 'ツタで跳ぶ'],
  61: ['トロッコ', '金の線路は71、銀は67！　落ちると57へ。', '乗り込む'],
};
const outcomes: Record<number, string[]> = {
  7: ['左の実', '中央の実', '右の実'],
  32: ['太陽の扉', '月の扉', '星の扉'],
  43: ['アイテム', 'コイン16枚', '4マス進む'],
  80: ['太陽', '月', '星'],
};
function shortPanel(title: string, detail: string, buttons: string, style = '') {
  return (
    '<section class="eventPanel wood ' +
    style +
    '"><div><h2>' +
    title +
    '</h2><p>' +
    detail +
    '</p></div><div class="evBtns">' +
    buttons +
    '</div></section>'
  );
}
export function scenePanel(s: Match, mine: boolean) {
  const st = s.stage,
    p = current(s);
  const who = tag(p.id);
  switch (st.type) {
    case 'branch': {
      const n = st.n,
        [title, hint, label] = take[n],
        can = n !== 8 || p.coins >= 8;
      return shortPanel(
        who + ' ' + tiles[n].title,
        can ? hint : 'コイン8枚で乗れるよ。あと' + (8 - p.coins) + '枚必要！',
        mine
          ? action('pass', '通常ルート' + (s.remaining ? ' ＋' + s.remaining : ''), 'next', 'small aqua') +
              action('choose:0', label, n === 8 ? 'coin' : 'next', 'small shine', !can)
          : '選んでいます…',
      );
    }
    case 'pick':
    case 'lock': {
      const n = st.type === 'pick' ? st.n : 80,
        first = outcomes[n];
      const description =
        n === 7
          ? '黄金なら6マス進む！ 直撃すると3マス戻るよ。'
          : n === 32
            ? '扉の行き先は毎回変わるよ。'
            : n === 43
              ? 'どのクリスタルを持ち帰る？'
              : p.misses.length === 2
                ? '残った鍵穴はあとひとつ！'
                : s.order[0] === p.id
                  ? 'ミニゲーム1位！ はずれを1個除外！'
                  : '正しい鍵穴を開けると優勝！';
      const choices = first
        .map((v, i) => {
          const barred = n === 80 && p.misses.includes(i);
          return action(
            'choose:' + i,
            barred ? 'はずれ' : v,
            barred
              ? 'close'
              : n === 43
                ? ['bag', 'coin', 'jump'][i]
                : n === 7
                  ? 'plant'
                  : ['compass', 'shield', 'star'][i],
            'small ' + (i === 0 ? 'blue' : i === 1 ? 'red' : '') + ' choice' + i,
            !mine || barred,
          );
        })
        .join('');
      return shortPanel(who + ' ' + tiles[n].title, description, choices, 'choice3');
    }
    case 'shop': {
      return (
        '<section class="wood shopPanel"><h2>' +
        who +
        ' ' +
        esc(tiles[st.n].title) +
        ' ' +
        coin(p.coins) +
        '</h2>' +
        '<p>好きなアイテムをひとつ買えるよ。バッグ ' +
        p.bag.length +
        ' / 3</p>' +
        '<div>' +
        st.offers
          .map(
            (id) =>
              '<button class="stock"' +
              cmd('buy:' + id) +
              (!mine || p.bag.length >= 3 || p.coins < items[id].price ? ' disabled' : '') +
              '>' +
              itemPic(id) +
              '<b>' +
              items[id].name +
              '<small>' +
              esc(items[id].text) +
              '</small></b>' +
              coin(items[id].price) +
              '</button>',
          )
          .join('') +
        '</div>' +
        (mine ? action('pass', '買わずに進む', 'next', 'small aqua') : '<p>選んでいます…</p>') +
        '</section>'
      );
    }
    case 'notice':
      return (
        '<div class="notice wood ' +
        st.tone +
        '">' +
        (st.item !== undefined
          ? itemPic(st.item)
          : icon(st.tone === 'bad' ? 'hit' : st.title.includes('コイン') ? 'coin' : 'star')) +
        '<div><h2>' +
        who +
        ' ' +
        esc(st.title) +
        '</h2><p>' +
        esc(st.detail) +
        '</p>' +
        (st.item === undefined ? '' : '<p class="itemTip">' + esc(items[st.item].text) + '</p>') +
        '</div>' +
        circle('next', 'つぎへ', 'next') +
        '</div>'
      );
    case 'treasure':
      return (
        '<div class="treasureTitle ink">' +
        icon('crown') +
        '黄金の宝箱を開けた！</div>' +
        action('next', '表彰式へ', 'next', 'small finishSkip')
      );
    default:
      return '';
  }
}
export function bagPanel(s: Match, slot: number) {
  const p = current(s);
  const limit = p.bag.length;
  const options = p.bag
    .map((id, i) => {
      const reason = itemReason(s, id);
      return (
        '<button class="stock"' +
        cmd('slot:' + i) +
        (reason ? ' disabled' : '') +
        '>' +
        itemPic(id) +
        '<b>' +
        items[id].name +
        '<small>' +
        esc(items[id].text) +
        '</small>' +
        (reason ? '<small class="dangerText">' + reason + '</small>' : '') +
        '</b>' +
        icon('next') +
        '</button>'
      );
    })
    .join('');
  const it = items[p.bag[slot]];
  let page = '';
  if (it) {
    page =
      '<div class="itemIntro">' +
      itemPic(p.bag[slot]) +
      '<div><h3>' +
      it.name +
      '</h3><p>' +
      esc(it.text) +
      '</p></div></div>';
    if (it.target === 'number') {
      page +=
        '<div class="exactNumbers">' +
        Array.from({ length: 6 }, (_, i) => action('target:' + (i + 1), String(i + 1), '', 'small')).join('') +
        '</div>';
    } else if (it.target === 'rival') {
      page +=
        '<div class="targetRow">' +
        rivals(s, p.bag[slot])
          .map(
            (id) =>
              '<button ' +
              cmd('target:' + id) +
              ' class="targetChoice">' +
              portrait(s.players[id].hero, id) +
              tag(id) +
              '<b>' +
              seatName(s, id) +
              '</b><small>' +
              s.players[id].pos +
              'マス</small></button>',
          )
          .join('') +
        '</div>';
    } else page += '<div>' + action('target:-1', 'つかう', 'check') + '</div>';
    page += action('bag', '選び直す', 'back', 'small aqua');
  } else
    page = limit
      ? options
      : '<div class="emptyBag">' +
        icon('bag') +
        '<h3>バッグは空っぽ</h3><p>紫のマスやお店でアイテムを手に入れよう！</p></div>';
  return (
    '<h2>' +
    tag(p.id) +
    ' アイテム <small>' +
    limit +
    ' / 3</small></h2><section class="bagPane">' +
    page +
    '</section>'
  );
}
export function statusPanel(s: Match, id: number) {
  const p = s.players[id];
  const t = tiles[p.pos];
  return (
    '<h2>' +
    tag(id) +
    ' ' +
    seatName(s, id) +
    '　' +
    (standings(s).indexOf(id) + 1) +
    '位</h2><div class="playerFace">' +
    portrait(p.hero, p.id) +
    '<div><h3>' +
    areas[zone(p.pos)] +
    '　' +
    p.pos +
    'マス</h3><p>' +
    esc(t.title) +
    '</p>' +
    coin(p.coins) +
    '</div></div>' +
    '<p>ミニゲーム ' +
    p.wins +
    '勝　移動 ' +
    p.distance +
    'マス</p><p>関門の突破 ' +
    p.gate.length +
    ' / 2　使用した道具 ' +
    p.uses +
    '個</p>' +
    (p.bag.length
      ? '<div class="held">' +
        p.bag.map((i) => '<div>' + itemPic(i) + esc(items[i].name) + '</div>').join('') +
        '</div>'
      : '')
  );
}
export function mapView(s: Match, aim: number) {
  const t = tiles[aim],
    party = s.players.filter((p) => p.pos === aim);
  return (
    '<section class="mapView">' +
    circle('close', 'マップを閉じる', 'close', 'mapClose') +
    '<div class="tinyLegend">' +
    areas
      .map((label, i) =>
        action('spot:' + [7, 44, 61][i], label, '', 'small ' + (zone(aim) === i ? '' : 'navy')),
      )
      .join('') +
    '</div>' +
    '<div class="pins">' +
    tiles
      .map((tile) => {
        const ids = s.players.filter((p) => p.pos === tile.n).map((p) => p.id);
        return (
          '<button type="button" class="pin tile-' +
          tile.kind +
          (tile.n === aim ? ' viewed' : '') +
          '" aria-label="' +
          tile.n +
          'マス ' +
          esc(tile.title) +
          '"' +
          cmd('spot:' + tile.n) +
          '>' +
          (ids.length ? '<span>' + ids.map(tag).join('') + '</span>' : '') +
          tile.n +
          '</button>'
        );
      })
      .join('') +
    '</div><section class="mapNote wood">' +
    circle('spot:' + Math.max(0, aim - 1), '前のマス', 'back') +
    '<div><h2>' +
    aim +
    '　' +
    esc(t.title) +
    party.map((p) => tag(p.id)).join('') +
    '</h2><p>' +
    esc(t.detail) +
    '</p></div>' +
    circle('spot:' + Math.min(80, aim + 1), '次のマス', 'next') +
    '</section>' +
    '<div class="mapPlayers">' +
    s.players
      .map((p) => '<button ' + cmd('spot:' + p.pos) + '>' + portrait(p.hero, p.id) + tag(p.id) + '</button>')
      .join('') +
    '</div></section>'
  );
}
export function placePins(el: HTMLElement, points: { x: number; y: number }[]) {
  el.querySelectorAll<HTMLElement>('.pin').forEach((o, i) => {
    if (points[i]) {
      o.style.left = points[i].x + '%';
      o.style.top = points[i].y + '%';
    }
  });
}

export function trialUI(session: Session, local: number[]) {
  const s = session.s,
    t = session.trial!;
  const n = t.data.n,
    { kind, goal, action } = t.rule,
    ids = t.data.targets;
  const focus = local[0] ?? s.active;
  let gauge = '';
  if (kind === 'tap') gauge = '<div class="pushRail"><b></b></div><strong class="counter"></strong>';
  if (kind === 'memory')
    gauge =
      '<div class="runes">' +
      ['太陽', '星', '月']
        .map(
          (k, i) => '<span class="rune">' + icon(['compass', 'star', 'shield'][i]) + '<b>' + k + '</b></span>',
        )
        .join('') +
      '</div><div class="remember"></div>';
  if (kind === 'cut' || kind === 'grip' || kind === 'swing' || kind === 'jump')
    gauge = '<div class="skillLane"><b></b><i></i></div><strong class="counter"></strong>';
  if (kind === 'dodge' || kind === 'cart')
    gauge =
      '<div class="turnArrow"></div><div class="skillLane"><b></b><i></i></div><strong class="counter"></strong>';
  if (ids.length > 1)
    gauge +=
      '<div class="joinRing">' +
      ids
        .map(
          (id) =>
            '<span class="trialMember pc' +
            id +
            '">' +
            portrait(s.players[id].hero, id) +
            tag(id) +
            '<b></b></span>',
        )
        .join('') +
      '</div>';
  const rule = kind === 'memory' || kind === 'dodge' || kind === 'cart' ? 'horizontal' : 'none';
  const input = controls({ id: -n, primary: action, secondary: '', pad: rule }, local);
  const markup =
    '<div class="trialUI event' +
    n +
    '">' +
    pause() +
    bandeau(tiles[n].title, zone(n)) +
    '<div class="trialTime plaque">' +
    icon('watch') +
    '<b></b></div>' +
    '<div class="trialGoal ink">' +
    (local.length ? '' : tag(focus) + ' ') +
    esc(goal) +
    (t.data.attempt > 1 ? '　' + t.data.attempt + '回目' : '') +
    '</div>' +
    '<div class="gameGauge">' +
    gauge +
    '</div><div class="signal"></div></div>';
  return { markup, input };
}
export function trialLive(el: HTMLElement, session: Session, id: number) {
  const sim = session.trial!,
    state = sim.actors[id],
    { kind } = sim.rule;
  const t = sim.ticks,
    i = sim.cue,
    wait = i < 0 ? -99 : sim.beats[i] - t;
  const put = (selector: string, value: string) => {
    const n = el.querySelector<HTMLElement>(selector);
    if (n && n.textContent !== value) n.textContent = value;
  };
  const skill = el.querySelector<HTMLElement>('.skillLane');
  const pos = (cursor: number, target: number, size: number) => {
    if (!skill) return;
    skill.style.setProperty('--pointer', Math.min(100, Math.max(0, cursor * 100)) + '%');
    skill.style.setProperty('--golden', target * 100 + '%');
    skill.style.setProperty('--size', size * 100 + '%');
  };
  put('.trialTime b', sim.seconds.toFixed(1));
  el.querySelectorAll<HTMLElement>('.trialMember').forEach((o, j) => {
    const a = sim.actors[sim.data.targets[j]],
      value = a.failed ? '×' : a.grade ? '○' : a.lane > 0.34 ? '→' : a.lane < -0.34 ? '←' : '';
    if (o.lastElementChild!.textContent !== value) o.lastElementChild!.textContent = value;
  });
  switch (kind) {
    case 'tap': {
      const bar = el.querySelector<HTMLElement>('.pushRail b')!;
      bar.style.width = Math.min(100, (100 * state.hits) / sim.target) + '%';
      put('.counter', state.hits + ' / ' + sim.target + ' 回');
      break;
    }
    case 'memory': {
      const recall = t >= sim.recall;
      el.querySelectorAll('.rune').forEach((o, i) => {
        const correct = t - state.last < 12 && sim.notes[Math.max(0, state.hits - 1)] === i - 1;
        o.classList.toggle('lit', recall ? correct : sim.light === i - 1);
      });
      put('.remember', recall ? '同じ順番で！　' + state.hits + ' / ' + sim.target : '順番を覚えよう');
      break;
    }
    case 'swing':
      pos((1 + sim.pendulum) / 2, 0.765, 0.14);
      put('.counter', sim.forward ? '右へ振れている！' : '次の振りを待とう');
      break;
    case 'cut':
      pos(sim.blade, sim.cutGoal(state), 0.32);
      put('.counter', '切れたツタ ' + state.combo + ' / 3');
      break;
    case 'grip':
      pos(1 - (sim.beats[0] - t + 42) / 180, 1 - 42 / 180, 0.2);
      put('.counter', '金の枠でつかまれ！');
      break;
    case 'jump':
      pos(1 - (sim.beats[0] - t) / 150, 1 - 23 / 150, 0.22);
      put('.counter', '金の帯でジャンプ！');
      break;
    case 'cart':
    case 'dodge': {
      const dir = sim.notes[i];
      put('.turnArrow', i < 0 ? '' : dir === -1 ? '◀ 左' : dir === 1 ? '右 ▶' : 'ジャンプ！');
      put(
        '.counter',
        kind === 'cart' ? '金の線路 ' + state.combo + ' / 3' : state.hits + ' / ' + sim.beats.length + ' 回避',
      );
      pos(1 - wait / 98, dir ? 0.71 : 0.765, dir ? 0.58 : 0.33);
      break;
    }
  }
}
