// This function is embedded at build time in the portal's protected script.
// Keep it self-contained. No requests to the unrelated live or overview feeds.
export function monitorHistory() {
  const toggle = document.getElementById('live-toggle');
  const status = document.getElementById('live-status');
  const button = document.getElementById('live-refresh');
  const message = document.getElementById('history-message');
  let data = document.getElementById('page-data');
  if (!toggle || !status || !button || !message || !data) return;

  const key = 'asobiroom-dev-live';
  const period = 30000;
  const formatter = new Intl.DateTimeFormat('ja-JP', {
    timeZone: 'Asia/Tokyo',
    hour: '2-digit',
    minute: '2-digit',
    second: '2-digit',
    hourCycle: 'h23',
  });
  const initial = data.dataset.state;
  const disclosure = document.getElementById('history-filters');
  if (initial === 'ready' && disclosure && window.matchMedia('(min-width: 860px)').matches) {
    disclosure.open = true;
  }
  const form = document.querySelector('form.filters');
  let active,
    timer,
    due = 0,
    failures = 0,
    signedOut = false,
    suspended = false;
  let lastSuccess = initial === 'ready' ? formatter.format(Date.now()) : '';
  let issue = initial === 'limit' ? '本日の利用上限' : initial === 'retry' ? '再試行待ち' : '';
  try {
    toggle.checked = localStorage.getItem(key) !== 'off';
  } catch {}
  // Selecting a preset after a date search should not keep an old range.
  form?.addEventListener('change', ({ target }) => {
    if (target.name === 'period' && target.value !== 'custom') {
      form.elements.from.value = form.elements.to.value = '';
    }
    if (['from', 'to'].includes(target.name) && target.value) form.elements.period.value = 'custom';
  });
  if (initial === 'invalid') {
    toggle.disabled = button.disabled = true;
    status.textContent = '日付を確認してください';
    return;
  }
  function display() {
    status.dataset.state = issue ? 'error' : toggle.checked ? 'ok' : '';
    status.textContent =
      issue || (toggle.checked ? '自動更新中' : '自動更新停止中') + (lastSuccess ? ' · ' + lastSuccess : '');
  }
  function schedule(delay) {
    clearTimeout(timer);
    if (delay !== undefined) due = Date.now() + delay;
    if (!toggle.checked || active || document.hidden || suspended || signedOut || !navigator.onLine) return;
    timer = setTimeout(() => refresh(false), Math.max(0, due - Date.now()));
  }
  function signIn() {
    signedOut = true;
    data.replaceChildren();
    issue = 'ログインを確認してください';
    toggle.disabled = true;
    button.textContent = '再ログイン';
    message.hidden = false;
    message.textContent = 'DEVに再度ログインして履歴を開いてください。';
  }
  function stale(reason, details) {
    issue = reason;
    message.hidden = false;
    message.textContent = (lastSuccess ? lastSuccess + ' 時点の履歴を表示中です。' : '') + details;
  }
  function healthy(doc) {
    if (doc) {
      data.replaceWith(doc);
      data = doc;
    }
    failures = 0;
    issue = '';
    lastSuccess = formatter.format(Date.now());
    message.textContent = '';
    message.hidden = true;
  }
  async function refresh(force) {
    if (signedOut) return location.reload();
    if (active || document.hidden || suspended || (!force && !toggle.checked)) return;
    clearTimeout(timer);
    const controller = new AbortController();
    active = controller;
    button.disabled = true;
    status.textContent = '確認中…';
    const timeout = setTimeout(() => controller.abort(), 15000);
    let delay = period;
    try {
      const headers = {};
      if (!force && data.dataset.version) headers['X-Asobi-History'] = data.dataset.version;
      const response = await fetch(location.href, {
        credentials: 'same-origin',
        cache: 'no-store',
        redirect: 'manual',
        signal: controller.signal,
        headers,
      });
      if (response.status === 204 && headers['X-Asobi-History']) return healthy();
      if ([401, 403].includes(response.status) || response.type === 'opaqueredirect') return signIn();
      if (!response.headers.get('Content-Type')?.includes('text/html')) throw Error('unavailable');
      const page = new DOMParser().parseFromString(await response.text(), 'text/html');
      const fresh = page.querySelector('body[data-page="history"] #page-data');
      if (!fresh && response.ok) return signIn();
      if (response.status === 503 && fresh?.dataset.state === 'limit') {
        delay = Math.max(1000, Number(response.headers.get('Retry-After') || fresh.dataset.retry || 60) * 1000);
        const reset = fresh.querySelector('strong')?.textContent || '利用枠のリセット時刻';
        if (!lastSuccess) {
          data.replaceWith(fresh);
          data = fresh;
          issue = '本日の利用上限';
          message.hidden = true;
        } else stale('本日の利用上限', reset + '以降に更新できます。');
        return;
      }
      if (!response.ok || fresh?.dataset.state !== 'ready') throw Error('unavailable');
      healthy(fresh);
    } catch {
      if (suspended || document.hidden) return;
      delay = Math.min(300000, 60000 * 2 ** Math.min(3, failures++));
      stale('更新できませんでした', '接続を確認してから「更新」を押してください。');
    } finally {
      clearTimeout(timeout);
      button.disabled = false;
      active = null;
      display();
      schedule(delay);
    }
  }
  toggle.addEventListener('change', () => {
    try {
      localStorage.setItem(key, toggle.checked ? 'on' : 'off');
    } catch {}
    display();
    schedule();
  });
  button.addEventListener('click', () => refresh(true));
  document.addEventListener('visibilitychange', () => schedule());
  window.addEventListener('online', () => schedule());
  window.addEventListener('offline', () => clearTimeout(timer));
  window.addEventListener('pagehide', () => {
    suspended = true;
    clearTimeout(timer);
    active?.abort();
  });
  window.addEventListener('pageshow', () => {
    suspended = false;
    schedule();
  });
  display();
  // The server already sent the first page. No immediate second fetch.
  schedule(Number(data.dataset.retry) * 1000 || period);
}
