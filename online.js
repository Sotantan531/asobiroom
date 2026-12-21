/* Shared casual multiplayer lobby. No account or contact details are sent. */
window.AsobiOnline = class {
  constructor(game, callbacks) {
    this.game = game;
    this.cb = callbacks;
    this.token = crypto.randomUUID();
    this.active = false;
    this.seq = -1;
    this.generation = 0;
    this.seat = -1;
    this.busy = false;
    this.lastOK = Date.now();
    this.started = false;
    this.sending = false;
    this.state = null;
    this.build();
    window.addEventListener('pagehide', (e) => {
      if (!e.persisted && (this.active || this.busy)) this.leave(false);
    });
  }
  build() {
    const style = document.createElement('style');
    style.textContent = `
      .net-panel[hidden],.net-panel [hidden],.net-bar[hidden]{display:none!important}
      .net-panel[open]{
        position:fixed;inset:0;margin:0;width:100%;height:100%;max-width:none;max-height:none;
        border:0;border-radius:0;background:#03131bea;display:flex;overflow:auto;
        padding:max(12px,env(safe-area-inset-top)) max(12px,env(safe-area-inset-right)) max(12px,env(safe-area-inset-bottom)) max(12px,env(safe-area-inset-left));
        overscroll-behavior:contain;color:#f4f4e7;z-index:10000;box-sizing:border-box;
      }
      .net-panel::backdrop{background:#06131c4d}
      .net-panel *,.net-bar *{box-sizing:border-box}
      .net-panel .net-box{
        width:min(456px,100%);flex:none;padding:clamp(15px,3.1vh,28px);margin:auto;
        background:linear-gradient(138deg,#163c3e,#0b2327);color:#f5fff7;
        border:1px solid #558879;border-radius:18px;font:500 14px/1.5 system-ui;
        text-align:left;box-shadow:0 24px 90px #0008;letter-spacing:normal
      }
      .net-panel .net-box h2{font:850 23px/1.3 system-ui;letter-spacing:.045em;color:#fff;margin:0 0 5px}
      .net-panel .net-box p{font:inherit;color:#c0dcd4;margin:7px 0}
      .net-panel .net-box label{display:grid;gap:4px;margin:10px 0;min-width:0;font:650 13px system-ui}
      .net-panel .net-box input,.net-panel .net-box select{
        width:100%;min-width:0;margin:0;padding:8px;height:41px;
        background:#051d20;color:#fff;border:1px solid #77988d;border-radius:8px;font:16px system-ui
      }
      .net-panel .net-darts{display:grid;grid-template-columns:1fr 1fr;gap:10px}
      .net-panel .net-darts label{margin:0}
      .net-panel .net-darts select{font-size:13px}
      .net-panel .net-box button,.net-bar button{
        min-height:41px;padding:8px 10px;border-radius:9px;border:1px solid #689d8a;
        background:#204d40;color:#fff;cursor:pointer;font:700 14px system-ui;letter-spacing:0;touch-action:manipulation
      }
      .net-panel .net-box button[data-action=random],.net-panel .net-box button[data-action=resume]{
        background:#ffd36b;color:#142420;border-color:#ffde92
      }
      .net-panel .net-actions{display:flex;gap:8px;flex-wrap:wrap;margin-top:12px}
      .net-panel .net-actions button{flex:auto}
      .net-panel .net-box button[data-action=join]{width:100%}
      .net-panel .net-box button:disabled{opacity:.5;cursor:default}
      .net-panel .net-box button:enabled:active{transform:translateY(1px)}
      .net-panel .net-box .net-status{white-space:pre-line;min-height:2.6em;margin-top:14px;overflow-wrap:anywhere;font-size:13px}
      .net-panel .net-code{font:700 clamp(21px,7vw,28px) monospace;letter-spacing:4px;color:#ffdb7a;user-select:all}
      .net-panel :focus-visible,.net-bar :focus-visible{outline:3px solid #ffd36b;outline-offset:2px}
      .net-bar{
        position:fixed;bottom:max(9px,env(safe-area-inset-bottom));left:50%;transform:translateX(-50%);
        width:max-content;max-width:94vw;z-index:9000;background:#071e2dee;border:1px solid #7caba2;
        color:white;padding:4px 6px 4px 13px;border-radius:14px;display:flex;gap:12px;
        align-items:center;font:12px system-ui;box-sizing:border-box
      }
      .net-bar button{min-height:35px;border:0;background:#3a5752;border-radius:9px;padding:6px 10px}
      .net-panel .net-box h2:focus{outline:0}
      @media(max-width:543px) and (max-height:660px){
        .net-panel .net-box{padding:12px;font-size:13px}
        .net-panel .net-box label{margin-block:5px}
        .net-panel .net-box h2{font-size:20px;margin:0}
        .net-panel .net-box .net-status{margin-top:7px;line-height:1.3}
        .net-panel .net-actions{margin-top:6px}
        .net-panel .net-box p:not(.net-status){display:none}
        .net-panel .net-box button{font-size:13px;min-height:37px}
        .net-panel .net-box input,.net-panel .net-box select{height:38px}
      }
      @media(min-width:544px) and (max-height:650px){
        .net-panel .net-box{width:min(735px,100%);padding:13px 15px;font-size:13px}
        .net-panel .net-box:has(.net-settings:not([hidden])){display:grid;column-gap:18px;grid-template-columns:1fr 1fr;align-content:start}
        .net-panel .net-settings{display:grid;grid-column:1/-1;grid-template-columns:1fr 1fr;gap:7px 18px;align-items:end}
        .net-panel .net-box label{margin:0}
        .net-panel .net-settings>label:nth-child(2){grid-column:1}
        .net-panel .net-darts{grid-column:1}
        .net-panel .net-settings>.net-actions{grid-column:2;grid-row:1}
        .net-panel .net-settings>label:last-of-type{grid-column:2;grid-row:2}
        .net-panel .net-settings>button{grid-column:2;grid-row:3}
        .net-panel .net-box p,.net-panel .net-actions{margin:4px 0 6px}
        .net-panel .net-code:empty{display:none}
        .net-panel .net-box .net-status{margin:7px 0 0}
        .net-panel .net-box h2{align-self:center;font-size:20px}
        .net-panel .net-box button{font-size:13px}
        .net-panel .net-box input,.net-panel .net-box select,.net-panel .net-box button{min-height:36px;height:36px;padding:5px}
      }
      @media(min-width:544px) and (max-height:358px){
        .net-panel .net-box p:not(.net-status){display:none}
        .net-panel .net-box h2{margin:0 0 5px;font-size:17px}
        .net-panel .net-box .net-status{line-height:1.3}
      }
    `;
    document.head.append(style);
    this.panel = document.createElement('dialog');
    this.panel.className = 'net-panel';
    this.panel.hidden = true;
    this.panel.setAttribute('role', 'dialog');
    this.panel.setAttribute('aria-label', 'オンライン対戦');
    this.panel.innerHTML =
      '<div class="net-box"><h2 tabindex="-1" autofocus>ONLINE MATCH</h2><p>ランダムな相手と対戦、または部屋コードで友達と対戦。</p><div class="net-settings"><label>表示名<input class="net-name" maxlength="20" value="プレイヤー"></label><label>ルール<select class="net-mode"></select></label><div class="net-darts"><label>上がり方<select class="net-out"><option value="open">オープンアウト</option><option value="double">ダブルアウト</option><option value="master">マスターアウト</option></select></label><label>ブル<select class="net-bull"><option value="fat">内外50点</option><option value="split">25 / 50点</option></select></label></div><div class="net-actions"><button data-action="random">ランダムマッチ</button><button data-action="private">部屋を作成</button></div><label>友達の部屋コード<input class="net-join" maxlength="8" placeholder="8文字の英数字" autocapitalize="characters" autocomplete="off"></label><button data-action="join">コードで参加</button></div><p class="net-status" role="status" aria-live="polite"></p><div class="net-code"></div><div class="net-actions"><button data-action="copy" hidden>コードをコピー</button><button data-action="resume" hidden>対戦に戻る</button><button data-action="cancel">閉じる</button></div></div>';
    document.body.append(this.panel);
    this.panel.oncancel = (e) => {
      e.preventDefault();
      this.action(this.active && this.started ? 'resume' : 'cancel');
    };
    const find = (s) => this.panel.querySelector(s);
    this.find = find;
    find('.net-join').onkeydown = e => {
      if (e.key === 'Enter' && !e.isComposing) this.action('join');
    };
    find('.net-mode').innerHTML = (
      this.game === 'billiards'
        ? [
            ['9', '9ボール'],
            ['8', '8ボール'],
          ]
        : [
            ['501', '501'],
            ['301', '301'],
            ['701', '701'],
            ['cr', 'クリケット'],
            ['cu', 'カウントアップ'],
          ]
    )
      .map(([v, t]) => `<option value="${v}">${t}</option>`)
      .join('');
    find('.net-darts').hidden = this.game !== 'darts';
    this.panel
      .querySelectorAll('button[data-action]')
      .forEach((b) => (b.onclick = () => this.action(b.dataset.action)));
    this.bar = document.createElement('div');
    this.bar.className = 'net-bar';
    this.bar.hidden = true;
    this.bar.innerHTML = '<span></span><button>退出</button>';
    this.bar.querySelector('button').onclick = () => this.open();
    document.body.append(this.bar);
  }
  visible(open) {
    if (open) {
      if (!this.panel.open) {
        this.panel.hidden = false;
        this.panel.showModal();
        this.panel.scrollTop = 0;
        this.cb.menu?.(true);
      }
    } else {
      if (!this.panel.open) return;
      this.panel.close();
      this.panel.hidden = true;
      this.cb.menu?.(false);
    }
  }
  open() {
    const resumed = this.active && this.started;
    this.find('.net-settings').hidden = resumed || this.active;
    this.find('[data-action=resume]').hidden = !resumed;
    this.find('[data-action=cancel]').textContent = resumed
      ? '退出して終了'
      : this.active
        ? 'キャンセル'
        : '閉じる';
    if (resumed) this.status('「退出して終了」でオンライン対戦から抜けます。');
    else if (!this.active)
      this.status('同じルールの相手とマッチします。部屋コード参加では作成者のルールを使います。');
    this.visible(true);
  }
  status(t) {
    this.find('.net-status').textContent = t;
  }
  async request(path, data, token = this.token) {
    const controller = new AbortController();
    const timer = setTimeout(() => controller.abort(), 12000);
    try {
      const res = await fetch('https://asobiroom-online.aza106302.workers.dev' + path, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json', Authorization: 'Bearer ' + token },
        body: JSON.stringify(data),
        signal: controller.signal,
        keepalive: data.type === 'leave',
      });
      const b = await res.json();
      if (b.error || !res.ok) throw Error(b.error || '通信に失敗しました');
      return b;
    } finally {
      clearTimeout(timer);
    }
  }
  connecting(on) {
    this.busy = on;
    for (const el of this.panel.querySelectorAll('.net-settings button,select,input')) el.disabled = on;
  }
  async action(kind) {
    if (kind === 'resume') {
      this.visible(false);
      return;
    }
    if (kind === 'copy') {
      try {
        await navigator.clipboard.writeText(this.code);
        this.status('部屋コードをコピーしました');
      } catch {
        this.status('表示されたコードを友達に伝えてください');
      }
      return;
    }
    if (kind === 'cancel') {
      await this.leave();
      return;
    }
    if (this.busy || this.active) return;
    const code = this.find('.net-join').value.trim().toUpperCase();
    if (kind === 'join' && !/^[A-Z0-9]{8}$/.test(code)) {
      this.status('8文字の部屋コードを入力してください');
      this.find('.net-join').focus();
      return;
    }
    this.connecting(true);
    this.status('接続しています…');
    const gen = ++this.generation;
    const token = this.token;
    try {
      const options = {
        mode: this.find('.net-mode').value,
        out: this.find('.net-out').value,
        bull: this.find('.net-bull').value,
      };
      const name = this.find('.net-name').value.trim() || 'プレイヤー';
      const r =
        kind === 'join'
          ? await this.request('/room', { type: 'join', code, game: this.game, name }, token)
          : await this.request('/match', { kind, game: this.game, name, options, token }, token);
      if (gen !== this.generation) {
        // A cancelled allocation can still have succeeded remotely. Release
        // just that seat, even when the next search has already started.
        if (r.code) this.releaseSeat(r.code, r.token || token);
        return;
      }
      this.code = r.code;
      this.token = r.token || token;
      this.active = true;
      this.waitStarted = this.lastOK = Date.now();
      this.seat = r.seat;
      this.seq = -1;
      this.started = false;
      this.find('.net-settings').hidden = true;
      this.find('.net-code').textContent = this.code;
      this.find('[data-action=copy]').hidden = false;
      this.find('[data-action=cancel]').textContent = 'キャンセル';
      this.status('相手の参加を待っています…');
      this.poll(gen);
    } catch (e) {
      if (gen === this.generation) this.status(e.message || '接続に失敗しました');
    } finally {
      if (gen === this.generation) this.connecting(false);
    }
  }
  lost(reason) {
    this.leave();
    this.open();
    this.status(reason);
  }
  async poll(gen) {
    if (!this.active || gen !== this.generation) return;
    try {
      const s = await this.request('/room', { type: 'poll', code: this.code });
      if (gen !== this.generation) return;
      if (s.phase === 'waiting' && Date.now() - this.waitStarted > 120000) {
        this.lost('2分以内に相手が見つかりませんでした。もう一度マッチするか、部屋を作成してください。');
        return;
      }
      this.receive(s);
    } catch (e) {
      if (gen !== this.generation) return;
      this.bar.querySelector('span').textContent = '再接続中…';
      this.status('再接続中… ' + e.message);
      if (Date.now() - this.lastOK > 45000) {
        this.lost('通信が途切れました。再度マッチしてください。');
        return;
      }
    }
    if (this.active && gen === this.generation && this.state?.phase !== 'ended')
      this.timer = setTimeout(() => this.poll(gen), 900);
  }
  receive(s) {
    // Poll and move responses may cross. A late packet must not roll
    // back the table, re-run a shot, or reopen a finished match.
    if (!this.active || s.code !== this.code || s.seq < this.seq) return;
    this.lastOK = Date.now();
    this.state = s;
    this.seat = s.seat;
    if (s.phase === 'waiting') return;
    if (!this.started) {
      this.started = true;
      this.bar.hidden = false;
      this.cb.start(s);
      this.visible(false);
    }
    if (s.phase === 'ended') {
      clearTimeout(this.timer);
      this.visible(false);
      this.bar.hidden = true;
    }
    this.bar.querySelector('span').textContent =
      s.phase === 'ended'
        ? '対戦終了'
        : s.pending
          ? 'ショット中'
          : s.turn === this.seat
            ? 'オンライン · あなたのターン'
            : 'オンライン · 相手のターン';
    if (s.seq !== this.seq) {
      this.seq = s.seq;
      this.cb.state(s);
    }
  }
  async move(move) {
    if (!this.canPlay()) return false;
    const gen = this.generation;
    this.sending = true;
    try {
      const s = await this.request('/room', { type: 'move', code: this.code, seq: this.seq, move });
      if (gen !== this.generation) return false;
      this.receive(s);
      return true;
    } catch (e) {
      if (gen !== this.generation) return false;
      this.status(e.message);
      this.bar.querySelector('span').textContent = e.message;
      return false;
    } finally {
      if (gen === this.generation) this.sending = false;
    }
  }
  canPlay() {
    return (
      this.active &&
      this.started &&
      !this.sending &&
      !this.panel.open &&
      this.state?.phase === 'playing' &&
      !this.state.pending &&
      this.state.turn === this.seat
    );
  }
  async releaseSeat(code, token) {
    try {
      await this.request('/room', { type: 'leave', code }, token);
    } catch {}
  }
  async leave(notify = true) {
    const { code, token, started } = this;
    ++this.generation;
    clearTimeout(this.timer);
    this.started = this.active = this.sending = false;
    this.state = null;
    this.seq = -1;
    this.seat = -1;
    this.code = null;
    this.token = crypto.randomUUID();
    this.bar.hidden = true;
    this.connecting(false);
    this.find('.net-code').textContent = '';
    this.find('[data-action=copy]').hidden = true;
    this.find('[data-action=resume]').hidden = true;
    if (started && notify) this.cb.leave?.();
    this.visible(false);
    if (code) await this.releaseSeat(code, token);
  }
};
