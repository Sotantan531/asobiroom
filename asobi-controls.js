/* asobiroom shared navigation. See thumbs/README.md and GAME_ROOM.md. */
(() => {
  'use strict';
  const room = window.AsobiRoom;
  const guide = window.AsobiGuides?.[room?.game];
  if (!guide || document.querySelector('asobi-controls')) return;
  const [title, steps, actions, detail] = guide;
  const $ = (id) => document.getElementById(id);
  const safe = (s) =>
    String(s).replace(
      /[&<>"']/g,
      (ch) => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' })[ch],
    );
  const icons = {
    home: '<path d="m3 10 9-7 9 7v10h-6v-7H9v7H3Z"/>',
    pause:
      '<rect x="5" y="4" width="5" height="16" rx="1.5" fill="currentColor" stroke="none"/><rect x="14" y="4" width="5" height="16" rx="1.5" fill="currentColor" stroke="none"/>',
    play: '<path d="M6 5a1.5 1.5 0 0 1 2.35-1.25l11 7a1.5 1.5 0 0 1 0 2.5l-11 7A1.5 1.5 0 0 1 6 19Z" fill="currentColor" stroke="none"/>',
    help: '<path d="M3 5q4-2 9 .4 5-2.4 9-.4v14q-4-2-9 .4-5-2.4-9-.4Z M12 5.4v14"/>',
    audio: '<path d="M3 9v6h4l5 5V4L7 9z M16 8.5q3 3.5 0 7M19 5q6 7 0 14"/>',
    muted: '<path d="M3 9v6h4l5 5V4L7 9z M16 9l6 6m0-6-6 6"/>',
    more: '<g fill="currentColor" stroke="none"><circle cx="4.5" cy="12" r="2"/><circle cx="12" cy="12" r="2"/><circle cx="19.5" cy="12" r="2"/></g>',
    close: '<path d="m6 6 12 12m0-12L6 18"/>',
    back: '<path d="M20 12H4m7-7-7 7 7 7"/>',
    next: '<path d="M9 6l6 6-6 6"/>',
    live: '<circle cx="12" cy="12" r="2" fill="currentColor"/><path d="M7.6 7.6a6.2 6.2 0 0 0 0 8.8m8.8-8.8a6.2 6.2 0 0 1 0 8.8M5 5a10 10 0 0 0 0 14M19 5a10 10 0 0 1 0 14"/>',
    favorite:
      '<path d="M20 5.4a5.2 5.2 0 0 0-7.4 0l-.6.7-.6-.7a5.2 5.2 0 0 0-7.4 7.4l8 7.6 8-7.6a5.2 5.2 0 0 0 0-7.4Z"/>',
    spark: '<path d="m13.5 3-9 10H11l-.6 8 9-11H13Z"/>',
    music:
      '<path d="M9 17V5l12-2v12M9 9l12-2"/><ellipse cx="6" cy="17.5" rx="3" ry="2.5"/><ellipse cx="18" cy="15.5" rx="3" ry="2.5"/>',
    full: '<path d="M3 9V3h6M15 3h6v6M3 15v6h6M21 15v6h-6"/>',
    leave: '<path d="M10 4H4v16h6m-1-8h12m-5-5 5 5-5 5"/>',
  };
  const icon = (name) => `<svg aria-hidden="true" viewBox="0 0 24 24">${icons[name]}</svg>`;
  const host = document.createElement('asobi-controls');
  host.hidden = true;
  const ui = host.attachShadow({ mode: 'open' });
  const find = (selector) => ui.querySelector(selector);
  const extraLink = (href, label, kind = '') =>
    `<a class="guide ${kind}" href="${safe(href)}" target="_blank" rel="noopener" aria-label="${safe(label)}（新しいタブで開く）">${safe(label)} <span aria-hidden="true">↗</span></a>`;
  const tab = (id, label) =>
    `<button type="button" data-panel="${id}" aria-haspopup="dialog" aria-expanded="false">${icon(id)}<span>${label}</span></button>`;
  const stylesheet = document.createElement('link');
  stylesheet.rel = 'stylesheet';
  stylesheet.href = new URL('asobi-controls.css?v=read1', room.root);
  ui.innerHTML = `<div class="dock"><nav aria-label="ゲームのメニュー">
    <a href="${safe(room.home)}" class="brand" data-panel="home" aria-label="ホームに戻る" aria-haspopup="dialog" aria-expanded="false"><img width="30" height="30" src="${safe(new URL('icon-192.png', room.root))}" alt=""><span>ホーム</span></a>
    <div class="title">${safe(title)}</div>
    ${tab('pause', 'ポーズ')}${tab('help', '遊び方')}${tab('audio', '音量')}${tab('more', 'その他')}
    </nav></div>
    <dialog aria-labelledby="panel-title" aria-describedby="game-name">
    <div class="sheet"><header><div class="mark"></div><div class="heading"><small id="game-name">${safe(title)}</small><h2 id="panel-title"></h2></div><button class="icon" data-action="close" aria-label="閉じる" autofocus>${icon('close')}</button></header>
    <div class="scroll" tabindex="-1"><p class="notice" hidden></p><div class="content"></div></div>
    <footer></footer></div></dialog>`;
  const dialog = find('dialog'),
    content = find('.content'),
    footer = find('footer');
  // A finger held on the board can lift over a newly opened dialog. Some
  // mobile browsers dispatch that tap to the button now under the finger.
  // Each panel accepts fresh presses and keyboard/assistive activation.
  const presses = new Set();
  dialog.addEventListener('pointerdown', (e) => presses.add(e.pointerId), true);
  dialog.addEventListener('pointercancel', (e) => presses.delete(e.pointerId), true);
  dialog.addEventListener(
    'click',
    (e) => {
      if (!e.detail || !window.PointerEvent) return;
      const matched = e.pointerId > 0 ? presses.delete(e.pointerId) : presses.size > 0;
      if (!(e.pointerId > 0)) presses.clear();
      if (matched) return;
      e.preventDefault();
      e.stopImmediatePropagation();
    },
    true,
  );
  const visible = (id) => {
    const el = $(id);
    return el && !el.disabled && !el.closest('[hidden],.hidden') && el.style.display !== 'none';
  };
  const available = () => actions.filter((a) => visible(a[0]));
  const oldSound = () => {
    const names = {
      'sector-01': ['.audio'],
      'sector-02': ['.audio'],
      'zero-dive': ['#soundBtn'],
      gunman: ['#mute'],
      'dobon-quiz': ['#bgmToggle', '#sfxToggle'],
      billiards: ['#musicToggle', '#soundToggle'],
    }[room.game] || ['#sound'];
    return names
      .map((s) => document.querySelector(s))
      .filter(Boolean)
      .map((el, i) => {
        const pressed = el.getAttribute('aria-pressed');
        const off = /(?:OFF|オフ)/i.test(el.textContent.trim());
        const silent = pressed === null ? off : pressed === String(['gunman', 'new-year-jump'].includes(room.game));
        return { el, silent, label: names.length === 1 ? 'ゲーム音' : i === 0 ? 'BGM' : '効果音' };
      });
  };
  let page, parent, opener, preview;
  function button(action, symbol, label, style = 'row') {
    return `<button type="button" class="${style}" data-action="${action}">${icon(symbol)}<span>${safe(label)}</span>${style === 'row' ? icon('next') : ''}</button>`;
  }
  function nativeButton(id, label) {
    return `<button type="button" class="native" data-click="${safe(id)}">${safe(label)}${icon('next')}</button>`;
  }
  function updateFavorite() {
    const key = room.favoriteKey || 'asobiroom.catalog.favorites.v1';
    const stored = () => {
      try {
        const list = JSON.parse(localStorage.getItem(key));
        if (Array.isArray(list)) return list;
      } catch {}
      return [];
    };
    const target = find('[data-action="favorite"]');
    if (!target) return;
    const on = stored().includes(room.game);
    target.setAttribute('aria-pressed', String(on));
    target.querySelector('span').textContent = on ? 'お気に入りから外す' : 'お気に入りに追加';
  }
  function favorite() {
    try {
      const key = room.favoriteKey || 'asobiroom.catalog.favorites.v1';
      const raw = JSON.parse(localStorage.getItem(key) || '[]');
      const set = new Set(Array.isArray(raw) ? raw : []);
      if (set.has(room.game)) set.delete(room.game);
      else set.add(room.game);
      localStorage.setItem(key, JSON.stringify([...set]));
      updateFavorite();
    } catch {
      find('[data-action="favorite"] span').textContent = 'この端末では保存できません';
    }
  }
  function refreshMix() {
    const levels = room.levels;
    const silent = oldSound().filter((a) => a.silent);
    const muted = levels.muted || !levels.master || (!levels.music && !levels.effects);
    const top = find('[data-panel="audio"]');
    const state = muted || (silent.length === oldSound().length && silent.length) ? 'muted' : 'audio';
    if (top.dataset.mode !== state) {
      top.querySelector('svg').outerHTML = icon(state);
      top.dataset.mode = state;
      top.setAttribute('aria-label', state === 'muted' ? '音量（消音中）' : '音量');
    }
    if (page !== 'audio') return;
    for (const input of ui.querySelectorAll('[type="range"]')) {
      const v = levels[input.name];
      input.value = v;
      input.setAttribute('aria-valuetext', v + '%');
      input.style.setProperty('--value', v + '%');
      input.parentElement.querySelector('output').textContent = v + '%';
    }
    const btn = find('[data-action=mute]');
    btn.setAttribute('aria-pressed', String(muted));
    btn.innerHTML = icon(muted ? 'audio' : 'muted') + (muted ? '音を出す' : 'すべて消音');
    const local = find('.local-sound');
    local.hidden = !silent.length;
    local.textContent = silent.map((x) => x.label).join('・') + 'をこの作品でもオンにする';
    find('.mixer').classList.toggle('muted', levels.muted);
  }
  function listen(name) {
    const l = room.levels;
    if (l.muted || !l.master || !l[name]) return;
    try {
      preview ??= new (window.AudioContext || window.webkitAudioContext)();
      if (preview.state === 'suspended') preview.resume().catch(() => {});
      const t = preview.currentTime;
      const music = name === 'music';
      for (const [i, hz] of (music ? [329.63, 493.88, 659.25] : [660]).entries()) {
        const at = t + i * 0.058;
        const o = preview.createOscillator(),
          g = preview.createGain();
        o.type = 'sine';
        o.frequency.value = hz;
        if (!music) o.frequency.exponentialRampToValueAtTime(hz * 1.5, at + 0.066);
        const gain = ((0.074 * l.master) / 100) * (name === 'master' ? 1 : l[name] / 100);
        g.gain.setValueAtTime(0.00001, at);
        g.gain.exponentialRampToValueAtTime(gain, at + 0.007);
        g.gain.exponentialRampToValueAtTime(0.00001, at + (music ? 0.42 : 0.18));
        o.connect(g).connect(preview.destination);
        o.start(at);
        o.stop(at + 0.46);
      }
    } catch {
      /* The controls still work when audio is unavailable. */
    }
  }
  function shortcuts() {
    return `<div class="shortcuts">${available()
      .map((a) => nativeButton(...a))
      .join('')}</div>`;
  }
  function render(kind) {
    page = kind;
    dialog.dataset.panel = kind;
    const live = !room.clock.paused;
    const playing = room.active;
    const name = {
      home: 'ホームに戻る？',
      pause: live ? '通信対戦中' : 'ポーズ中',
      help: '遊び方',
      audio: '音量',
      more: 'その他',
    }[kind];
    find('h2').textContent = name;
    find('.mark').innerHTML = icon(kind === 'pause' && live ? 'live' : kind);
    const notice = live ? '通信対戦中は相手の手番や制限時間が進みます。' : room.notice;
    find('.notice').hidden = !notice;
    find('.notice').textContent = notice;
    for (const link of ui.querySelectorAll('[data-panel][aria-expanded]'))
      link.setAttribute('aria-expanded', String(link.dataset.panel === kind));
    let html = '',
      foot = '';
    if (kind === 'home') {
      html = `<p>${live ? '通信対戦から退出して、ゲーム一覧に戻ります。' : playing ? 'プレイを終了してゲーム一覧に戻ります。途中の状態は失われることがあります。' : 'このゲームを閉じて、ゲーム一覧に戻ります。'}</p>`;
      foot =
        button(parent ? 'parent' : 'close', 'back', 'キャンセル', 'soft') +
        `<a class="primary" href="${safe(room.home)}">${icon('home')}ホームに戻る</a>`;
    } else if (kind === 'pause') {
      html = `<div class="pairs">${button('help', 'help', '遊び方', 'soft')}${button('audio', 'audio', '音量', 'soft')}</div>${shortcuts()}${button('home', 'home', 'ホームに戻る')}`;
    } else if (kind === 'more') {
      html = shortcuts() + button('favorite', 'favorite', 'お気に入り') + button('home', 'home', 'ホームに戻る');
      if (document.fullscreenEnabled && document.documentElement.requestFullscreen && document.exitFullscreen)
        html += button('fullscreen', 'full', document.fullscreenElement ? '全画面を終了' : '全画面で遊ぶ', 'soft');
      if (!room.experimental) {
        const feedback = new URL('feedback.html', room.root);
        feedback.hash = 'game=' + room.game;
        html += '<div class="resources">' +
          extraLink(new URL('privacy-policy.html#rankings', room.root), '名前と記録の公開範囲') +
          extraLink(feedback, 'このゲームの不具合・改善要望') + '</div>';
      }
    } else if (kind === 'help') {
      html = `<ol>${steps.map((s, i) => `<li><b>${i + 1}</b><span>${safe(s)}</span></li>`).join('')}</ol>`;
      if (detail && visible(detail)) html += nativeButton(detail, 'ゲーム内の詳しい説明');
      if (!room.experimental) {
        const dest = new URL(room.game === 'choice-ten' ? 'choice-ten/' : `guides/${room.game}/`, room.root);
        html += extraLink(dest, '詳しい遊び方を別のタブで開く');
        // Each published entry points to one specific example in its own guide.
        const example = document.querySelector('link[rel="help"][title]');
        if (example?.href.startsWith(dest.href + '#')) html += extraLink(example.href, example.title, 'example');
      }
    } else if (kind === 'audio') {
      html = `<div class="mixer">${[
        ['master', '全体', 'audio'],
        ['music', 'BGM', 'music'],
        ['effects', '効果音', 'spark'],
      ]
        .map(
          ([id, text, mark]) =>
            `<label>${icon(mark)}<span>${text}</span><input type="range" min="0" max="100" step="1" name="${id}" aria-label="${text}の音量"><output></output></label>`,
        )
        .join('')}</div>
        <div class="pairs">${button('mute', 'muted', 'すべて消音', 'soft')}${button('test', 'play', '試しに聴く', 'soft')}</div><button class="native local-sound" data-action="unmute" hidden></button><small class="hint">この端末の全ゲームに適用されます。</small>`;
    }
    presses.clear();
    content.innerHTML = html;
    footer.innerHTML =
      foot ||
      (parent ? button('parent', 'back', '戻る', 'soft') : '') +
        button('close', 'play', live ? '対戦に戻る' : playing ? 'ゲームに戻る' : '閉じる', 'primary');
    find('.scroll').scrollTop = 0;
    refreshMix();
    updateFavorite();
  }
  function focusClose() {
    find('header button').focus({ preventScroll: true });
  }
  function show(kind) {
    if (dialog.open || document.querySelector('dialog[open]')) return;
    opener = ui.activeElement || document.activeElement;
    parent = null;
    room.pause();
    render(kind);
    dialog.showModal();
    focusClose();
    document.dispatchEvent(new Event('asobi:menuopen'));
  }
  function close() {
    if (!page) return;
    page = parent = null;
    if (dialog.open) dialog.close();
    for (const el of ui.querySelectorAll('[aria-expanded=true]')) el.setAttribute('aria-expanded', 'false');
    if (preview) {
      preview.close().catch(() => {});
      preview = null;
    }
    room.resume();
    document.dispatchEvent(new Event('asobi:menuclose'));
    if (opener?.isConnected && opener !== document.body) opener.focus?.({ preventScroll: true });
    if (ui.activeElement && ui.activeElement.matches('nav :not(:focus-visible)')) ui.activeElement.blur();
  }
  function back() {
    if (!parent) {
      close();
      return;
    }
    const dest = parent;
    parent = null;
    render(dest);
    focusClose();
  }
  function unmute() {
    for (const { el, silent } of oldSound()) if (silent) el.click();
    refreshMix();
  }
  ui.addEventListener('click', (e) => {
    const btn = e.target.closest('button,a');
    if (!btn) return;
    if (btn.hasAttribute('data-panel')) {
      e.preventDefault();
      show(btn.dataset.panel);
    } else if (btn.dataset.click) {
      const id = btn.dataset.click;
      close();
      if (visible(id)) $(id).click();
    } else {
      const action = btn.dataset.action;
      if (action === 'close') close();
      if (action === 'parent') back();
      if (action === 'favorite') favorite();
      if (action === 'fullscreen') {
        btn.disabled = true;
        const fail = () => {
          btn.disabled = false;
          find('.notice').hidden = false;
          find('.notice').textContent = 'この画面では全画面を切り替えられません。';
        };
        try {
          const change = document.fullscreenElement ? document.exitFullscreen() : document.documentElement.requestFullscreen();
          Promise.resolve(change).then(() => { btn.disabled=false; },fail);
        } catch { fail(); }
      }
      if (['home', 'help', 'audio'].includes(action)) {
        parent = page;
        render(action);
        focusClose();
      }
      if (action === 'mute') {
        const turningOn = btn.getAttribute('aria-pressed') === 'true';
        if (turningOn) {
          if (!room.levels.master) room.setVolume('master', 75);
          if (!room.levels.effects && !room.levels.music) {
            room.setVolume('effects', 85);
            room.setVolume('music', 65);
          }
          unmute();
        }
        room.setVolume('muted', !turningOn);
      }
      if (action === 'unmute') unmute();
      if (action === 'test') listen(room.levels.music ? 'music' : 'effects');
    }
  });
  ui.addEventListener('input', (e) => {
    if (e.target.type === 'range') room.setVolume(e.target.name, +e.target.value);
  });
  ui.addEventListener('change', (e) => {
    if (e.target.type === 'range') listen(e.target.name);
  });
  document.addEventListener('fullscreenchange', () => {
    const btn = find('[data-action="fullscreen"]');
    if (btn) btn.innerHTML = icon('full') + (document.fullscreenElement ? '全画面を終了' : '全画面で遊ぶ');
  });
  // No menu gestures, taps or hotkeys should reach a game's full-screen handlers.
  for (const name of [
    'keydown',
    'keyup',
    'keypress',
    'click',
    'dblclick',
    'pointerdown',
    'pointermove',
    'pointerup',
    'touchstart',
    'touchmove',
    'touchend',
    'mousedown',
    'mouseup',
    'wheel',
  ]) {
    host.addEventListener(name, (e) => e.stopPropagation());
  }
  dialog.addEventListener('cancel', (e) => {
    e.preventDefault();
    back();
  });
  dialog.addEventListener('close', () => {
    if (!dialog.open) close();
  });
  dialog.addEventListener('click', (e) => {
    if (e.target !== dialog) return;
    const rect = dialog.getBoundingClientRect();
    if (e.clientX < rect.left || e.clientX > rect.right || e.clientY < rect.top || e.clientY > rect.bottom) back();
  });
  function hotkey(e) {
    if (
      e.isComposing ||
      e.metaKey ||
      e.ctrlKey ||
      e.altKey ||
      e.repeat ||
      e.target.closest?.('input,textarea,select,[contenteditable]')
    )
      return;
    if (document.querySelector('dialog[open]')) return;
    if (dialog.open && e.key === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      back();
      return;
    }
    if (e.code !== 'KeyP' || e.shiftKey || ui.activeElement?.matches('input')) return;
    e.preventDefault();
    e.stopImmediatePropagation();
    if (dialog.open) close();
    else show('pause');
  }
  function mount() {
    if (!getComputedStyle(document.documentElement).getPropertyValue('--asobi-installable')) {
      host.remove();
      return;
    }
    host.hidden = false;
    document.documentElement.dataset.asobiRoom = room.game;
    room.open = show;
    room.close = close;
    document.addEventListener('asobi:mix', refreshMix);
    window.addEventListener('keydown', hotkey, true);
    const listenToGame = new MutationObserver(refreshMix);
    for (const { el } of oldSound())
      listenToGame.observe(el, { attributes: true, attributeFilter: ['aria-pressed'], childList: true });
    refreshMix();
    const dark = matchMedia('(prefers-color-scheme: dark)');
    function theme() {
      let key;
      try {
        key = localStorage.getItem(room.themeKey || 'asobiroom-theme');
      } catch {}
      host.toggleAttribute('dark', key === 'dark' || (key !== 'light' && dark.matches));
    }
    theme();
    dark.addEventListener?.('change', theme);
    window.addEventListener('storage', theme);
    window.dispatchEvent(new Event('resize'));
  }
  stylesheet.onload = mount;
  stylesheet.onerror = () => host.remove();
  document.body.append(host);
  ui.append(stylesheet);
})();
