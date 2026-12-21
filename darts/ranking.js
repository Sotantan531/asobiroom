let rankedThrows = [0, 0],
  sending = null,
  rankMessage = '';
function readPref(key, fallback) {
  try {
    return JSON.parse(localStorage.getItem(key)) ?? fallback;
  } catch {
    return fallback;
  }
}
function savePref(key, val) {
  try {
    localStorage.setItem(key, JSON.stringify(val));
  } catch {}
}
let nicknames = readPref('fl-names', null) || [1, 2].map(() => 'ダーツ' + crypto.randomUUID().slice(0, 5));
savePref('fl-names', nicknames);
let pending = readPref('fl-pending', []);
if (!Array.isArray(pending)) pending = [];
async function rankRequest(path, opts = {}) {
  const controller = new AbortController();
  const timeout = setTimeout(() => controller.abort(), 10000);
  try {
    return await fetch(asobiApi(path), { ...opts, signal: controller.signal });
  } finally {
    clearTimeout(timeout);
  }
}
function rankKey() {
  if (is01()) return [mode, rules.out, rules.bull].join('-');
  return ['cu', 'multi', 'jack', 'ladder'].includes(mode) ? mode + '-' + rules.bull : mode;
}
function updateRankStatus() {
  const status = document.getElementById('rankStatus');
  if (!status) return;
  status.textContent = rankMessage;
  if (rankMessage.startsWith('記録は送信待ち') && pending.length) {
    const again = document.createElement('button');
    again.textContent = '再送信';
    again.onclick = () => {
      again.disabled = true;
      syncRanks();
    };
    status.append(again);
  }
}
async function syncRanks() {
  if (sending) return sending;
  sending = (async () => {
    while (pending.length) {
      const record = pending[0];
      let response;
      try {
        await window.asobiPlayer?.ready?.();
        const profile = window.asobiPlayer?.get?.();
        if (record !== pending[0] || profile?.loggedOut) break;
        const payload = { ...record };
        if (record.playerId === profile?.id) {
          payload.name = profile.name;
          payload.sessionToken = window.asobiPlayer?.credentials?.()?.sessionToken;
        }
        response = await rankRequest('/api/ranks', {
          method: 'POST',
          headers: { 'Content-Type': 'application/json' },
          body: JSON.stringify(payload),
        });
      } catch {
        break;
      }
      if (!response.ok || pending[0] !== record) break;
      pending.shift();
      savePref('fl-pending', pending);
    }
    if (rankMessage === 'ランキングへ送信中…' || rankMessage.startsWith('記録は送信待ち'))
      rankMessage = pending.length
        ? '記録は送信待ちです。接続後に再送します。'
        : 'オンラインランキングに登録しました。';
    updateRankStatus();
  })().finally(() => (sending = null));
  return sending;
}
function recordResults(w) {
  if (window.asobiPlayer?.get?.().loggedOut) {
    rankMessage = 'ほかの端末へ引き継がれたためログアウトしています。';
    return;
  }
  if (partyMode()) {
    rankMessage = partySaveRecord()
      ? 'パーティの記録をこの端末に保存しました。'
      : 'この端末では記録を保存できませんでした。';
    return;
  }
  if (rules.bonus.some((v, i) => v && (!i || !solo()))) {
    rankMessage = 'ハンデ戦はランキングの対象外です。';
    return;
  }
  const board = rankKey();
  let added = false;
  for (let p = 0; p < 2; p++) {
    if (p && rules.opponent !== 'local') continue;
    if (is01() && (p !== w || scores[p] !== 0)) continue;
    const score = is01() ? -rankedThrows[p] : mode === 'cut' ? -scores[p] : scores[p];
    const profile = window.asobiPlayer?.get?.(),
      eventId = crypto.randomUUID(),
      safeName = profile?.name || 'ゲスト';
    pending.push({
      id: eventId,
      playerId: p ? eventId : profile?.id,
      board,
      name: p ? 'ゲスト' : safeName,
      score,
    });
    added = true;
  }
  rankMessage = added ? 'ランキングへ送信中…' : '01は上がったプレイヤーの投数を記録します。';
  if (added) {
    savePref('fl-pending', pending);
    syncRanks();
  }
}
function showRanking() {
  if (partyMode()) {
    partyRanking();
    return;
  }
  const key = rankKey(),
    numeric = is01(),
    reverse = numeric || mode === 'cut';
  show(
    '<h2>オンラインランキング</h2><p id="boardLabel"></p><div id="rankList" aria-live="polite">読み込み中…</div><p>ハンデなしの人間プレイヤーが対象です。<a href="/contact.html">不適切な名前の通報</a></p><div class="chooser"><label>P1 のプロフィール名<input id="rankName0" maxlength="16"></label><label>P2 の自動登録名<input id="rankName1" maxlength="16"></label></div><div class="buttons"><button id="rankClose">ゲームに戻る</button></div>',
  );
  $('boardLabel').textContent =
    names[mode] +
    ' ／ ' +
    (numeric
      ? { open: 'オープンアウト', master: 'マスターアウト', double: 'ダブルアウト' }[rules.out] +
        ' ／ 上がりまでの投数'
      : mode === 'cut'
        ? '失点が少ない順'
        : '得点が高い順') +
    (key.endsWith('-split') ? ' ／ セパレートブル' : key.endsWith('-fat') ? ' ／ ブル50点' : '');
  for (let i = 0; i < 2; i++) {
    const input = $('rankName' + i);
    input.value = nicknames[i];
    input.onchange = () => {
      const next = input.value.trim();
      if (!window.asobiPlayer?.isPublicNameAllowed(next)) {
        input.setCustomValidity('16文字以内で、URL・連絡先・不適切な言葉を含まない名前にしてね。');
        input.reportValidity();
        input.value = nicknames[i];
        return;
      }
      input.setCustomValidity('');
      nicknames[i] = next;
      input.value = nicknames[i];
      savePref('fl-names', nicknames);
    };
  }
  for (let i = 0; i < 2; i++) {
    const input = $('rankName' + i);
    input.readOnly = true;
    input.value = i ? 'ゲスト（対面プレイヤー）' : window.asobiPlayer?.get?.().name || 'ゲスト';
  }
  $('rankClose').onclick = closeModal;
  const list = $('rankList');
  async function load() {
    try {
      await syncRanks();
      const res = await rankRequest('/api/ranks?board=' + encodeURIComponent(key));
      if (!res.ok) throw Error();
      const rows = await res.json();
      list.replaceChildren();
      if (!rows.length) list.textContent = 'まだ記録がありません。';
      rows.forEach((r, i) => {
        const row = document.createElement('div');
        row.className = 'rankRow';
        for (const val of [
          i + 1,
          (window.asobiPlayer?.publicName(r.name) || '非公開ユーザー') + (r.role === 'admin' ? '【運営者】' : ''),
          (reverse ? -r.score : r.score) + (numeric ? ' 投' : ' 点'),
        ]) {
          const col = document.createElement('span');
          col.textContent = val;
          row.append(col);
        }
        list.append(row);
      });
    } catch {
      list.textContent = '順位を取得できませんでした。';
      const retry = document.createElement('button');
      retry.textContent = '再読み込み';
      retry.onclick = () => {
        retry.disabled = true;
        load();
      };
      list.append(retry);
    }
  }
  load();
}
document.getElementById('ranking').onclick = showRanking;
window.addEventListener('online', syncRanks);
if (pending.length) syncRanks();

window.addEventListener('asobi:session-revoked', () => {
  pending = [];
  savePref('fl-pending', pending);
});
