// Shared online records use the server-reserved profile name automatically.
const api = path => window.asobiApi ? window.asobiApi(path) : 'https://asobiroom-stats.aza106302.workers.dev' + path;
const yacht = 'yacht-solo-v1';
const canShare = () => window.asobiPlayer?.publishCommunity?.() === true;
function notify(detail = {}) {
  window.dispatchEvent(new CustomEvent('sports-rank-status', {detail}));
}

// A separate storage key keeps opt-out and retry independent from bowling
// and baseball, including in tabs with older versions of this module.
function uploads(key, linked) {
  let pending = [], sending, memoryOnly = false;
  function read() {
    if (memoryOnly) return pending;
    try {
      const saved = JSON.parse(localStorage.getItem(key) || '[]');
      pending = Array.isArray(saved) ? saved.filter(e => e?.id && (e.board === yacht) === linked) : [];
    } catch { memoryOnly = true; }
    return pending;
  }
  function write(entries) {
    pending = entries;
    try { localStorage.setItem(key, JSON.stringify(entries)); } catch { memoryOnly = true; }
  }
  function clear() { write([]); }
  function contains(id) { return read().some(e => e.id === id); }
  function enabled() { return !linked || canShare(); }

  async function flush() {
    if (sending) return sending;
    if (!enabled() || !read().length || navigator.onLine === false) return;
    sending = (async () => {
      await window.asobiPlayer?.ready?.();
      while (enabled() && read().length) {
        const entry = pending[0], profile = window.asobiPlayer?.get?.();
        const mine = profile?.id === entry.playerId;
        if (linked && (!mine || profile.loggedOut)) {
          write(pending.slice(1));
          continue;
        }
        // Older games saved the personal best before enqueueing. Preserve that
        // local score but never post an unsigned hand or block a newer retry.
        if (linked && !entry.proof) {
          if (Number.isInteger(entry.score) && entry.score >= 5 && entry.score <= 325) {
            const bestKey = 'asobiroom.yacht.v1.soloBest.' + profile.id;
            try {
              const best = Number(localStorage.getItem(bestKey));
              if (!Number.isInteger(best) || best < entry.score || best > 325)
                localStorage.setItem(bestKey, JSON.stringify(entry.score));
            } catch { break; }
          }
          write(read().filter(e => e.id !== entry.id));
          continue;
        }
        const body = {...entry, ...(mine ? {name: profile.name} : {}), publish:true};
        if (linked) Object.assign(body, window.asobiPlayer.credentials());
        let response;
        try {
          response = await fetch(api('/api/sports-ranks'), {
            method: 'POST', headers: {'Content-Type':'application/json'}, body: JSON.stringify(body),
          });
        } catch { break; }
        if (response.status === 429 || response.status >= 500) break;
        write(read().filter(e => e.id !== entry.id));
        if (!response.ok) {
          notify({id:entry.id, error:true});
          throw Error('記録を登録できませんでした。プレイ条件をご確認ください。');
        }
        notify();
      }
    })().finally(() => { sending = null; });
    return sending;
  }

  async function submit(record) {
    const profile = window.asobiPlayer?.get?.();
    if (profile?.loggedOut) throw Error('ほかの端末へ引き継がれたためログアウトしています。');
    if (!profile?.id) throw Error('プロフィールを準備できませんでした。再読み込みしてください。');
    if (!enabled() || (linked && !record.proof)) return {queued:false, private:true};
    if (!contains(record.id)) {
      if (pending.length >= 50) throw Error('未送信の記録が多いため、接続後に再試行してください。');
      // Attach the current session only on delivery for new Yacht records.
      const entry = {...record, name:profile.name, playerId:profile.id, publish:true};
      if (!linked) Object.assign(entry, window.asobiPlayer?.credentials?.());
      write([...pending, entry]);
    }
    try { await flush(); } catch (error) { if (!contains(record.id)) throw error; }
    return {queued:contains(record.id)};
  }
  return {contains, clear, submit, flush, count:() => read().length};
}

const sports = uploads('asobiroom-sports-pending-v1', false);
const solo = uploads('asobiroom-yacht-pending-v1', true);
// A start is never queued. Only completed, already-ticketed matches can be retried.
export async function startYacht(id, physics) {
  const player = window.asobiPlayer;
  if (!canShare() || !player?.get()?.id || player.get().loggedOut || navigator.onLine === false)
    throw Error('local');
  // This runs while the board and guide are opening. Let a slow first paint
  // finish. The game independently caps the wait on the first tap at 1.2 s.
  const response = await fetch(api('/api/sports-ranks'), {
    method:'POST', headers:{'Content-Type':'application/json'}, signal:AbortSignal.timeout(10000),
    body:JSON.stringify({id, board:yacht, mode:'solo', action:'start', physics, name:player.get().name,
      ...player.credentials(), publish:true}),
  });
  if (!response.ok) throw Error('start');
  return response.json();
}
export function publishEnabled(){return true;}
export function setPublish(){window.dispatchEvent(new CustomEvent('sports-rank-status'));}
export function isSportsPending(id){return sports.contains(id) || solo.contains(id);}
export function pendingCount(){return sports.count() + solo.count();}
export async function flushSports(){await Promise.all([sports.flush(),solo.flush()]);}
export function submitSports(record){return (record.board === yacht ? solo : sports).submit(record);}
export async function getSportsRankings(board){const r=await fetch(api('/api/sports-ranks?board='+encodeURIComponent(board)),{cache:'no-store'});if(!r.ok)throw Error('ランキングを取得できませんでした。');const rows=await r.json();if(!Array.isArray(rows))throw Error('ランキングの応答が不正です。');return rows;}
export function addPublishControl(input){if(!input)return;input.checked=true;input.disabled=true;const label=input.closest('label');if(label){label.classList.add('automatic-ranking-note');label.textContent='● 対象モードの成績はプロフィール名で自動記録・公開されます';}}
window.addEventListener('online',()=>flushSports().catch(()=>{}));
window.addEventListener('asobi:session-revoked',()=>{sports.clear();solo.clear();notify({loggedOut:true});});
window.addEventListener('asobi:session-restored',()=>{sports.clear();solo.clear();notify();});
window.addEventListener('asobi:player-updated',()=>{if (!canShare() && solo.count()) solo.clear();});
if(pendingCount())flushSports().catch(()=>{});
