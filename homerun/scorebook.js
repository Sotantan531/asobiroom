import {
  getSportsRankings,
  submitSports,
  addPublishControl,
  publishEnabled,
  isSportsPending,
} from '/sports-ranking.js?v=20261119identity';

const $ = (id) => document.getElementById(id);

export function scorebook(suspend, restore) {
  let rankingMode = 'normal',
    rankingEntry = null,
    rankingSaved = false;
  let rankLoad = 0;
  async function showRankings() {
    const token = ++rankLoad,
      mode = rankingMode,
      host = $('rankingList');
    host.replaceChildren();
    host.textContent = 'オンラインの記録を読み込み中…';
    $('rankNormal').setAttribute('aria-pressed', String(mode === 'normal'));
    $('rankHard').setAttribute('aria-pressed', String(mode === 'hard'));
    if (!$('rankDialog').open) $('rankDialog').showModal();
    try {
      const rows = await getSportsRankings('impact-' + mode + '-v1');
      if (token !== rankLoad) return;
      host.replaceChildren();
      if (!rows.length) host.textContent = 'まだ記録がありません。最初の記録を目指そう！';
      rows.forEach((row, i) => {
        const line = document.createElement('div');
        line.className = 'rankRow';
        const rank = document.createElement('strong'),
          info = document.createElement('div'),
          name = document.createElement('b'),
          details = document.createElement('small');
        rank.textContent = String(i + 1);
        name.textContent =
          row.name + (row.role === 'admin' ? '【運営者】' : '') + ' · ' + row.score.toLocaleString() + 'pt';
        details.textContent =
          'HR ' +
          row.hrs +
          '本 / 最長 ' +
          row.maxDistance +
          'm / ' +
          new Date(row.created).toLocaleDateString('ja-JP');
        info.append(name, details);
        line.append(rank, info);
        host.append(line);
      });
    } catch {
      if (token !== rankLoad) return;
      host.textContent = '通信できませんでした。';
      const retry = document.createElement('button');
      retry.textContent = '再読み込み';
      retry.onclick = showRankings;
      host.append(retry);
    }
  }
  async function saveOnlineImpact() {
    if (!rankingEntry || rankingSaved) return;
    const entry = rankingEntry;
    $('rankSave').disabled = true;
    $('rankSave').hidden = true;
    $('rankMessage').textContent = 'オンラインへ送信中…';
    try {
      const r = await submitSports(entry, $('rankPlayer').value);
      if (rankingEntry?.id !== entry.id) return;
      if (r.skipped) {
        $('rankSave').disabled = false;
        $('rankSave').hidden = false;
        return;
      }
      rankingSaved = true;
      $('rankMessage').textContent = r.queued
        ? '記録を保存しました。接続が戻ったら自動送信します。'
        : 'オンラインランキングに記録を登録しました。自己ベストが順位に反映されます。';
    } catch (e) {
      if (rankingEntry?.id !== entry.id) return;
      $('rankSave').disabled = false;
      $('rankSave').hidden = false;
      $('rankMessage').textContent = e.message;
    }
  }
  addPublishControl($('impactPublish'));
  window.addEventListener('sports-rank-status', (e) => {
    if (rankingEntry && e.detail?.id === rankingEntry.id && e.detail?.error) {
      rankingSaved = false;
      $('rankSave').disabled = false;
      $('rankSave').hidden = false;
      $('rankMessage').textContent = '記録を登録できませんでした。名前とプレイ条件をご確認ください。';
    } else if (rankingSaved && !isSportsPending(rankingEntry?.id) && $('rankMessage').textContent.includes('接続'))
      $('rankMessage').textContent = 'オンラインランキングに登録しました。';
  });
  $('rankNormal').onclick = () => {
    rankingMode = 'normal';
    showRankings();
  };
  $('rankHard').onclick = () => {
    rankingMode = 'hard';
    showRankings();
  };
  for (const button of document.querySelectorAll('.rankOpen'))
    button.onclick = () => {
      suspend();
      showRankings();
    };
  $('rankClose').onclick = () => $('rankDialog').close();
  $('rankDialog').addEventListener('close', () => {
    restore();
  });
  $('rankSave').onclick = saveOnlineImpact;

  function save({ runMode, score, hrs, maxDistance, ballResults }) {
    rankingMode = runMode;
    rankingEntry = {
      mode: runMode,
      meet: runMode === 'hard' ? 'E' : 'S',
      power: runMode === 'hard' ? 'E' : 'S',
      id: crypto.randomUUID(),
      score,
      hrs,
      maxDistance,
      date: new Date().toISOString(),
    };
    rankingEntry = {
      ...rankingEntry,
      board: 'impact-' + runMode + '-v1',
      shots: ballResults.map((r) => r.submission),
    };
    const profileName = String(window.asobiPlayer?.get?.().name || '').trim();
    $('rankEntry').hidden = false;
    $('rankPlayer').value = profileName && profileName !== 'ゲスト' ? profileName : 'PLAYER';
    $('rankSave').disabled = false;
    $('rankPlayer').disabled = true;
    $('rankMessage').textContent = 'プロフィール名と成績が公開されます。';
    if (profileName && profileName !== 'ゲスト' && publishEnabled()) saveOnlineImpact();
  }
  return {
    select(m) {
      rankingMode = m === 'hard' ? 'hard' : 'normal';
    },
    reset() {
      rankingEntry = null;
      rankingSaved = false;
      $('rankSave').hidden = false;
    },
    save,
  };
}
export function contactFeedback(f) {
  if (f.miss && !Number.isFinite(f.timing)) return '見送り';
  if (f.miss)
    return (
      '空振り / ' +
      Math.abs(Math.round(f.timing * 1000)) +
      'ms ' +
      (f.timing < 0 ? '早い' : f.timing > 0 ? '遅い' : 'JUST')
    );
  return (
    (Number.isFinite(f.timing)
      ? 'タイミング ' +
        (Math.abs(f.timing) < 0.02
          ? 'JUST'
          : Math.abs(Math.round(f.timing * 1000)) + 'ms ' + (f.timing < 0 ? '早い' : '遅い'))
      : '') +
    (Number.isFinite(f.offset) ? ' / 芯から ' + Math.round(f.offset * 100) + 'cm' : '') +
    (Number.isFinite(f.angle) ? ' / 打ち出し ' + Math.round(f.angle) + '°' : '')
  );
}
export function drawShotReview(shotHistory) {
  const host = $('shotResults');
  host.replaceChildren();
  shotHistory.forEach((r, i) => {
    if (!r) return;
    const li = document.createElement('li'),
      title = document.createElement('b'),
      detail = document.createElement('small');
    title.textContent =
      i +
      1 +
      '球目 · ' +
      r.pitchName +
      ' ×' +
      r.multiplier +
      ' · ' +
      r.label +
      ' · ' +
      r.points.toLocaleString() +
      'pt';
    detail.textContent = r.speed
      ? r.distance +
        'm / ' +
        r.speed +
        'km/h / ' +
        (r.timingMs === null
          ? '—'
          : r.timingMs === 0
            ? 'JUST'
            : Math.abs(r.timingMs) + 'ms ' + (r.timingMs < 0 ? '早い' : '遅い')) +
        ' / 芯から ' +
        r.offset +
        'cm / ' +
        r.angle +
        '°'
      : r.timingMs === null
        ? '見送り'
        : Math.abs(r.timingMs) +
          'ms ' +
          (r.timingMs < 0 ? '早い' : r.timingMs > 0 ? '遅い' : 'JUST') +
          ' / 芯から ' +
          r.offset +
          'cm';
    li.classList.toggle('scored', r.points > 0);
    li.append(title, detail);
    host.append(li);
  });
}
