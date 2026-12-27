import { getSportsRankings, submitSports, isSportsPending } from '/sports-ranking.js?v=20261119identity';
import { $, read, write, challengeLog, fullScore } from './panel.js?v=20261220';

const bestKey = 'asobiroom-bowling-best';
const board = 'bowling-standard-v1';
const challengeNames = { ladder: 'スペア攻略', random: 'ランダム5問', streak: '連続ストライク' };
const number = (key) => Number(read(key)) || 0;
export function bestLabel() {
  $('best').textContent = number(bestKey) || '—';
}
export async function ranks(show, back) {
  show(
    '<div class="kicker">TOP 20</div><h2 id="heading">オンラインランキング</h2><p>13ポンド ／ ハウス ／ 補助なし<br>ランキング戦の自己ベスト</p><div id="bowlingRankRows" role="status">読み込み中…</div><div class="actions"><button id="backFromRanks">戻る</button></div>',
    back,
  );
  $('backFromRanks').onclick = back;
  const host = $('bowlingRankRows');
  try {
    const rows = await getSportsRankings(board);
    if (!host.isConnected) return;
    host.replaceChildren();
    if (!rows.length) host.textContent = 'まだ記録がありません。';
    for (const [i, r] of rows.entries()) {
      const el = document.createElement('p');
      const pos = document.createElement('span'),
        name = document.createElement('span'),
        pts = document.createElement('b');
      pos.textContent = i + 1 + '位';
      name.textContent = r.name;
      pts.textContent = r.score + '点';
      el.append(pos, name, pts);
      host.append(el);
    }
  } catch {
    if (!host.isConnected) return;
    host.textContent = '通信できませんでした。';
    const retry = document.createElement('button');
    retry.textContent = '再読み込み';
    retry.onclick = () => ranks(show, back);
    host.append(retry);
  }
}
async function publish(status, id, card) {
  status.textContent = 'オンラインへ送信中…';
  try {
    await window.asobiPlayer?.ready?.();
    const r = await submitSports({
      id,
      board,
      mode: 'ranked',
      weight: 13,
      oil: 'house',
      assist: false,
      bumpers: false,
      frames: card.frames.map((f) => [...f]),
      score: card.total,
    });
    status.textContent = r.queued
      ? '送信待ちです。接続が戻ったら自動送信します。'
      : 'オンラインランキングに登録しました。自己ベストが順位に反映されます。';
  } catch (e) {
    status.textContent = e.message;
  }
}
export function listenForRank(id, el, signal) {
  window.addEventListener(
    'sports-rank-status',
    (e) => {
      if (e.detail?.id === id && e.detail.error)
        el.textContent = '登録できませんでした。プロフィール名をご確認ください。';
      else if (!isSportsPending(id) && el.textContent.includes('送信待ち'))
        el.textContent = 'オンラインランキングに登録しました。';
    },
    { signal },
  );
}
export function results(match, opts, { show, again, title, replay, rankedId, signal }) {
  const { cards, challenge: c, practice } = match;
  const summary = match.stats.map(
    (s, i) =>
      (cards.length === 2 ? 'P' + (i + 1) + ' ' : '') +
      'ストライク ' +
      s.strikes +
      '回 ／ スペア ' +
      s.spares +
      '回',
  );
  let header = '',
    body = '',
    share = [];
  const retry = c ? 'challengeAgain' : 'again';
  const setup = c ? 'challengeSettings' : 'endSettings';
  if (c) {
    const key = 'asobiroom-bowling-challenge-' + c.kind;
    const best = number(key),
      score = c.cleared;
    const goal = c.kind === 'ladder' ? 8 : c.kind === 'random' ? 5 : 3;
    if (score >= goal) window.asobiPlayer?.record('bowling', 'clear');
    write(key, Math.max(best, score));
    header = challengeNames[c.kind];
    body =
      '<div class="result-number">' +
      score +
      (c.kind === 'streak' ? ' 連続' : ' / ' + goal) +
      '</div><p>自己ベスト ' +
      Math.max(score, best) +
      (score > best ? '　記録更新！' : '') +
      '</p>' +
      challengeLog(c);
    share = [header, '成功 ' + score + ' 回'];
  } else if (practice) {
    header = '練習の記録';
    body =
      '<div class="result-number">' +
      match.practiceRolls +
      ' 投</div><p>' +
      summary[0] +
      '<br>最長 ' +
      match.stats[0].longest +
      ' 連続ストライク</p>';
    share = [header, match.practiceRolls + ' 投', ...summary];
  } else {
    const multi = cards.length === 2;
    const best = number(bestKey);
    const eligible = opts.mode === 'solo' && !match.usedBumpers;
    if (eligible) {
      write(bestKey, Math.max(cards[0].total, best));
      bestLabel();
    }
    if (!multi && !match.usedBumpers) window.asobiPlayer?.result?.('bowling', {
      score: cards[0].total, strikes: match.stats[0].strikes, streak: match.stats[0].longest,
    });
    window.asobiPlayer?.record('bowling', 'clear');
    header = multi
      ? cards[0].total === cards[1].total
        ? '引き分け'
        : 'プレイヤー' + (cards[0].total > cards[1].total ? 1 : 2) + 'の勝利！'
      : cards[0].total === 300
        ? 'パーフェクト！'
        : eligible && cards[0].total > best
          ? '自己ベスト更新！'
          : 'ゲーム終了';
    const score = cards.map((card) => card.total).join(' : ');
    body =
      '<div class="result-number">' +
      score +
      '</div>' +
      fullScore(match) +
      '<p id="onlineResultStatus" role="status">' +
      (match.usedBumpers
        ? 'バンパー使用 · 自己ベスト対象外'
        : opts.mode === 'ranked'
          ? ''
          : 'ランキング戦でオンライン記録に挑戦できます。') +
      '</p>';
    share = [header, 'スコア ' + score, ...summary];
  }
  const canRank = !c && !practice;
  const html =
    '<div class="kicker">POCKET BOWLING · RESULT</div><h2 id="heading">' +
    header +
    '</h2>' +
    body +
    '<div class="actions"><button id="' +
    setup +
    '">設定を変える</button><button id="' +
    retry +
    '" class="primary">もう一度' +
    (c ? '挑戦' : '遊ぶ') +
    '</button></div>' +
    '<div class="actions" id="recordActions">' +
    (replay ? '<button id="resultReplay">↺ リプレイ</button>' : '') +
    (canRank ? '<button id="resultRanking">ランキング</button>' : '') +
    '</div>';
  show(html, title);
  $(retry).onclick = again;
  $(setup).onclick = title;
  const saved = Array.from($('modalContent').childNodes);
  const restore = () => show(saved, title);
  if (replay) $('resultReplay').onclick = () => replay(restore);
  if (canRank) $('resultRanking').onclick = () => ranks(show, restore);
  window.asobiShare?.mount($('recordActions'), 'bowling', share);
  if (opts.mode === 'ranked' && cards[0].done) {
    const status = $('onlineResultStatus');
    listenForRank(rankedId, status, signal);
    publish(status, rankedId, cards[0]);
  }
}
