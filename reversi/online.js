// POST protocol shared with the existing GameRoom. The server owns sequence
// numbers, pass decisions, side assignment and the final winner.
const NET = 'https://asobiroom-online.aza106302.workers.dev';
async function send(path, body, token, keepalive = false) {
  const ctl = new AbortController(),
    timer = setTimeout(() => ctl.abort(), 9000);
  try {
    const r = await fetch(NET + path, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
      signal: ctl.signal,
      body: JSON.stringify(body),
      keepalive,
    });
    const data = await r.json();
    if (!r.ok || data.error) throw Error(data.error || '通信エラー');
    return data;
  } finally {
    clearTimeout(timer);
  }
}
const $ = (id) => document.getElementById(id);
const label = (s) => {
  $('netMessage').textContent = s;
};
const drop = (n) => send('/room', { type: 'leave', code: n.code }, n.token, true).catch(() => {});
const describe = (err) =>
  err instanceof TypeError || err.name === 'AbortError'
    ? '通信できませんでした。接続を確認してください。'
    : err.message;
const invitation = '相手の参加を待っています…';

export function online({ receive, connection, unlock, reopen }) {
  let current = null,
    timer = 0;
  function lock(active) {
    for (const b of document.querySelectorAll('[data-net],#netJoin')) b.disabled = active;
  }
  function reset(text = 'ランダムか、部屋コードで対戦できます。') {
    $('room').hidden = true;
    $('find').hidden = false;
    $('netCode').textContent = '';
    $('netJoin').value = '';
    $('netCancel').textContent = '戻る';
    lock(false);
    label(text);
  }
  function stop(leave = true) {
    const n = current;
    current = null;
    clearTimeout(timer);
    if (leave && n?.code) drop(n);
  }
  function end(text) {
    stop();
    reset(text);
    reopen();
  }
  function accept(n, s) {
    if (n !== current || s.code !== n.code || s.seq < n.seq) return;
    const back = n.retrying;
    n.lastOK = Date.now();
    n.retrying = false;
    if (s.phase === 'waiting') {
      if (Date.now() - n.since > 120000) end('2分以内に相手が見つかりませんでした。再度お試しください。');
      else if (back) label(invitation);
      return;
    }
    if (s.seq === n.seq) {
      if (back) connection('');
      return;
    }
    if (
      s.game !== 'reversi' ||
      !Array.isArray(s.board) ||
      s.board.length !== 64 ||
      s.board.some((v) => ![0, 1, -1].includes(v)) ||
      ![0, 1].includes(s.turn)
    ) {
      end('対局データを取得できませんでした。再度お試しください。');
      return;
    }
    const first = !n.started;
    n.started = true;
    n.seq = s.seq;
    if (s.phase === 'ended') stop(false);
    receive(s, first, n.seat);
  }
  async function poll(n) {
    if (n !== current) return;
    let packet;
    try {
      packet = await send('/room', { type: 'poll', code: n.code }, n.token);
    } catch {
      if (n !== current) return;
      if (Date.now() - n.lastOK > 45000) {
        end('接続が切れました。もう一度対戦相手を探してください。');
        return;
      }
      if (!n.retrying) {
        n.retrying = true;
        if (n.started) connection('再接続中…');
        else label('再接続中…');
      }
    }
    if (packet) accept(n, packet);
    if (n === current) timer = setTimeout(() => poll(n), 1000);
  }
  async function begin(kind) {
    if (current) return;
    const code = $('netJoin').value.trim().toUpperCase();
    if (kind === 'join' && !/^[A-Z0-9]{8}$/.test(code)) {
      label('8文字の部屋コードを入力してください');
      $('netJoin').focus();
      return;
    }
    unlock();
    const token = crypto.randomUUID();
    const n = (current = { token, seq: -1, started: false, sending: false, retrying: false });
    label('接続中…');
    lock(true);
    $('netCancel').textContent = 'キャンセル';
    const base = { game: 'reversi', name: 'プレイヤー' };
    let s;
    try {
      s =
        kind === 'join'
          ? await send('/room', { ...base, type: 'join', code }, token)
          : await send('/match', { ...base, kind, options: {}, token }, token);
    } catch (e) {
      if (n === current) {
        current = null;
        label(describe(e));
        lock(false);
        $('netCancel').textContent = '戻る';
      }
      return;
    }
    n.code = s.code;
    // The player may have cancelled while /match was still in flight.
    if (n !== current) {
      if (s.code) drop(n);
      return;
    }
    n.since = n.lastOK = Date.now();
    n.seat = s.seat;
    $('find').hidden = true;
    $('room').hidden = kind !== 'private';
    $('netCode').textContent = s.code;
    label(invitation);
    if (s.phase) accept(n, s);
    poll(n);
  }
  async function move(i) {
    const n = current;
    if (!n || !n.started || n.sending || n.retrying) return;
    n.sending = true;
    const seq = n.seq;
    let packet;
    try {
      packet = await send('/room', { type: 'move', move: { i }, code: n.code, seq }, n.token);
    } catch (e) {
      if (n === current && seq === n.seq) {
        n.retrying = true;
        connection('送信を確認中…');
      }
    } finally {
      n.sending = false;
    }
    if (packet) accept(n, packet);
  }
  for (const b of document.querySelectorAll('[data-net]')) b.onclick = () => begin(b.dataset.net);
  $('netJoin').onkeydown = (e) => {
    if (e.key === 'Enter' && !e.isComposing) begin('join');
  };
  $('netCopy').onclick = async () => {
    const n = current;
    try {
      await navigator.clipboard.writeText($('netCode').textContent);
      if (n === current && !n?.started) label('部屋コードをコピーしました');
    } catch {
      if (n === current && !n?.started) label('表示されたコードを友達に伝えてください');
    }
  };
  return {
    move,
    reset,
    stop,
    get pending() {
      return !!(current?.sending || current?.retrying);
    },
  };
}
