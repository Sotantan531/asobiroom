/* DEV only. Keep the existing emoji as a fallback for games that read the
   legacy profile. All artwork is local, editable data inside the DEV profile. */
(() => {
  'use strict';
  const avatars = ['🎮', '🐣', '🐈', '🐳', '🎯', '🦊', '🤖', '👑', '🐧', '🚀', '🌙', '⭐', '👾', '🐸'];
  const stickers = ['🚀', '🪐', '⭐', '👾', '🛸', '🌙', '💎', '🍒', '🌈', '⚡', '👑', '🏆', '⚾', '🎳', '🎮', '❤️'];
  const frames = { classic: 'ベーシック', gold: 'ゴールド', mint: 'ミント', neon: 'ネオン' };
  const defaults = [
    { glyph: '🚀', x: 48, y: 51, size: 23, angle: -15 },
    { glyph: '🪐', x: 82, y: 40, size: 19, angle: 8 },
    { glyph: '⭐', x: 16, y: 32, size: 11, angle: -17 },
  ];
  const side = 12;
  const blank = () => Array(side * side).fill('');
  const clamp = (n, low, high) => Number.isFinite(n) ? Math.max(low, Math.min(high, n)) : low;
  const color = (s, fallback) => typeof s === 'string' && /^#[a-f0-9]{6}$/i.test(s) ? s : fallback;
  const frame = (v) => Object.hasOwn(frames, v) ? v : 'classic';
  const copy = (v) => JSON.parse(JSON.stringify(v));
  const keepInView = (piece) => {
    const safe = 0.64 * piece.size;
    piece.x = clamp(piece.x, safe, 100 - safe);
    piece.y = clamp(piece.y, 2.6 * safe, 100 - 2.6 * safe);
    return piece;
  };

  // Start each new sticker in the largest remaining gap. Coordinates here
  // are relative to the banner, so distances account for its aspect ratio.
  function newPiece(glyph, pieces) {
    const piece = { glyph, x: 50, y: 50, size: 16, angle: 0 };
    if (!pieces.length) return piece;
    let free = -Infinity;
    for (let x = 11; x < 90; x += 6) {
      for (let y = 28; y <= 72; y += 11) {
        const gap = Math.min(...pieces.map(p => Math.hypot(x - p.x, (y - p.y) / 2.6) - p.size / 2));
        if (gap <= free) continue;
        free = gap;
        piece.x = x;
        piece.y = y;
      }
    }
    return piece;
  }

  function designFor(profile) {
    const s = profile.studio || {};
    const pixels = blank().map((_, i) => color(s.pixels?.[i], ''));
    return {
      avatar: profile.avatar || avatars[0],
      frame: frame(profile.frame),
      studio: {
        start: color(s.start, '#183399'),
        end: color(s.end, '#a451fa'),
        angle: clamp(s.angle ?? 120, 0, 360),
        stars: s.stars !== false,
        pixelMode: !!s.pixelMode && pixels.some(Boolean),
        pixels,
        pieces: Array.isArray(s.pieces)
          ? s.pieces.slice(0, 10).filter(p => stickers.includes(p?.glyph)).map(p => keepInView({
              glyph: p.glyph, size: clamp(p.size, 10, 28), angle: clamp(p.angle, -180, 180),
              x: p.x, y: p.y,
            }))
          : copy(defaults),
      },
    };
  }

  function drawPixels(canvas, pixels) {
    const ctx = canvas.getContext('2d');
    ctx.clearRect(0, 0, side, side);
    pixels.forEach((ink, i) => {
      if (!ink) return;
      ctx.fillStyle = ink;
      ctx.fillRect(i % side, Math.floor(i / side), 1, 1);
    });
  }

  function showAvatar(target, design) {
    const { studio, avatar } = design;
    target.classList.add('ps-avatar');
    target.dataset.frame = design.frame;
    target.style.background = 'linear-gradient(' + studio.angle + 'deg,' + studio.start + ',' + studio.end + ')';
    if (!studio.pixelMode) {
      target.textContent = avatar;
      return;
    }
    let canvas = target.querySelector('canvas');
    if (!canvas) {
      canvas = document.createElement('canvas');
      canvas.width = canvas.height = side;
      canvas.setAttribute('aria-label', '手描きのアイコン');
      target.replaceChildren(canvas);
    }
    drawPixels(canvas, studio.pixels);
  }

  function showBanner(el, studio, active) {
    el.classList.toggle('ps-stars', studio.stars);
    el.style.backgroundImage = 'linear-gradient(' + studio.angle + 'deg,' + studio.start + ',' + studio.end + ')';
    while (el.childElementCount > studio.pieces.length) el.lastElementChild.remove();
    studio.pieces.forEach((piece, i) => {
      const node = el.children[i] || document.createElement(active == null ? 'span' : 'button');
      if (node.textContent !== piece.glyph) node.textContent = piece.glyph;
      node.className = 'ps-sticker';
      node.style.cssText = 'left:' + piece.x + '%;top:' + piece.y + '%;font-size:' + (piece.size * .84) +
        'cqw;transform:translate(-50%,-50%) rotate(' + piece.angle + 'deg)';
      if (active != null) {
        node.type = 'button';
        node.dataset.index = i;
        node.setAttribute('aria-pressed', String(active === i));
        node.setAttribute('aria-label', piece.glyph + ' シール ' + (i + 1) + '、矢印キーで移動');
      }
      if (!node.parentNode) el.append(node);
    });
  }

  window.paintProfile = (profile) => {
    const design = designFor(profile);
    const header = document.querySelector('#profileAvatar');
    if (header) showAvatar(header, design);
    const head = document.querySelector('#main .phead');
    if (!head) return;
    showAvatar(head.querySelector('.avatar'), design);
    const box = head.parentElement;
    box.classList.add('ps-page');
    let banner = box.querySelector('.ps-banner');
    if (!banner) {
      banner = document.createElement('div');
      banner.className = 'ps-banner';
      banner.setAttribute('aria-hidden', 'true');
      box.prepend(banner);
    }
    showBanner(banner, design.studio);
  };

  const icons = {
    close: 'M6 6l12 12M6 18 18 6',
    undo: 'M3 11l6-6m-6 6h11a7 7 0 0 1 7 7v1M3 11l6 6',
    redo: 'M21 11l-6-6m6 6H10a7 7 0 0 0-7 7v1m18-8-6 6',
    random: 'M3 7h3c6 0 6 10 12 10h3m-4-4 4 4-4 4M3 17h3c2 0 3-1 4-2m4-6c1-1 2-2 4-2h3m-4-4 4 4-4 4',
    remove: 'M3 6h18M9 6V3h6v3M6 6l1 15h10l1-15m-8 4v7m4-7v7',
    pen: 'M4 15 16 3l5 5L9 20l-6 1 1-6ZM13 6l5 5',
    check: 'M4 12l5 5L20 6',
  };
  const icon = (id) => '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="' + icons[id] + '"/></svg>';
  // All HTML here is static. User text and stored values go through DOM properties.
  const button = (name, label, id) => '<button type="button" data-tool="' + name + '" title="' + label +
    '" aria-label="' + label + '">' + icon(id || name) + '</button>';
  const range = (id, label, low, high) => '<label class="ps-range">' + label +
    '<input type="range" id="ps-' + id + '" min="' + low + '" max="' + high + '"></label>';

  function markup() {
    return `<form id="pf" novalidate>
      <div class="ps-title">
        <h2 id="ps-title">プロフィール編集</h2>
        ${button('undo', '元に戻す')}${button('redo', 'やり直す')}${button('close', 'キャンセル', 'close')}
      </div>
      <div class="ps-body">
        <div class="ps-stage">
          <div class="ps-pass">
            <div class="ps-banner" aria-label="背景のシール"></div>
            <div class="ps-user">
              <button class="ps-avatar" type="button" data-tool="edit-icon" aria-label="アイコンを編集"></button>
              <div><strong></strong><small></small></div>
              <button type="button" data-tool="edit-text" aria-label="表示名・自己紹介を編集">${icon('pen')}</button>
            </div>
          </div>
          <div class="ps-hint">シールをドラッグして、好きな場所へ。</div>
        </div>
        <div class="ps-tools">
          <div class="ps-switches" role="group" aria-label="編集する項目">
            ${['背景', 'シール', 'アイコン', '名前・紹介'].map((s, i) =>
              `<button type="button" data-panel="${i}">${s}</button>`).join('')}
          </div>
          <section>
            <div class="ps-label"><b>グラデーション</b>
              <button type="button" data-tool="random">${icon('random')}おまかせ配色</button>
            </div>
            <div class="ps-colors">
              <label><input id="ps-start" type="color" aria-label="背景の色 1"><span></span></label>
              <label><input id="ps-end" type="color" aria-label="背景の色 2"><span></span></label>
            </div>
            ${range('angle', '角度', 0, 360)}
            <label class="ps-stars-toggle"><input type="checkbox" id="ps-stars">星空を重ねる</label>
          </section>
          <section hidden>
            <div class="ps-label"><b>シールを追加</b><span id="ps-count"></span></div>
            <div class="ps-stickers">${stickers.map(s => `<button type="button" data-add="${s}">${s}</button>`).join('')}</div>
            <div id="ps-adjust">
              ${range('size', '大きさ', 10, 28)}${range('rotation', '回転', -180, 180)}
              <button type="button" data-tool="remove">${icon('remove')}選んだシールを外す</button>
            </div>
            <p id="ps-help">背景のシールを押すと、大きさや角度を調整できます。</p>
          </section>
          <section hidden>
            <div class="ps-label"><b>アイコン</b><button type="button" data-tool="draw"></button></div>
            <div class="ps-emojis">${avatars.map(s => `<button type="button" data-emoji="${s}">${s}</button>`).join('')}</div>
            <div id="ps-paint" hidden>
              <div class="ps-pixel-grid"><canvas width="12" height="12" tabindex="0" aria-label="ドット絵。矢印キーで移動、スペースで描画"></canvas></div>
              <div><label>ペンの色<input type="color" id="ps-ink" value="#ffdc56"></label>
              <button type="button" data-tool="eraser" aria-pressed="false">消しゴム</button>
              <button type="button" data-tool="clear">全消し</button></div>
            </div>
            <div class="ps-label"><b>ふちどり</b></div>
            <div class="ps-frames">${Object.entries(frames).map(([k, s]) =>
              `<button type="button" data-frame="${k}" aria-label="${s}" title="${s}"><i></i></button>`).join('')}</div>
          </section>
          <section hidden>
            <label class="ps-field"><b>表示名</b><input name="name" maxlength="16" required autocomplete="off"></label>
            <label class="ps-field"><b>自己紹介</b><textarea name="bio" rows="4" maxlength="120"></textarea></label>
            <div id="ps-chars"></div>
          </section>
        </div>
      </div>
      <div class="ps-foot">
        <p role="alert" id="pe"></p>
        <small>DEV専用 · この端末に保存</small>
        <button type="button" data-tool="reset">デザインをリセット</button>
        <button type="submit">${icon('check')}保存する</button>
      </div>
    </form>`;
  }

  window.openProfileStudio = ({ arc, dialog, render }) => {
    const { profile } = arc.summary();
    let design = designFor(profile);
    let panel = 0, active = -1, drawing = design.studio.pixelMode;
    let erasing = false, cursor = 0;
    let step = 0;
    dialog.classList.add('ps-studio');
    dialog.setAttribute('aria-labelledby', 'ps-title');
    dialog.innerHTML = markup();
    const find = sel => dialog.querySelector(sel);
    const form = find('#pf');
    const banner = find('.ps-banner');
    const canvas = find('canvas');
    const name = form.elements.name;
    const bio = form.elements.bio;
    const error = find('#pe');
    const tool = key => find('[data-tool="' + key + '"]');
    const selected = () => design.studio.pieces[active];
    name.value = String(profile.name || '');
    bio.value = String(profile.bio || '');
    const snapshot = () => copy({ design, name: name.value, bio: bio.value });
    const history = [snapshot()];
    let typing = false;

    function textPreview() {
      find('.ps-user strong').textContent = name.value.trim() || '表示名';
      const intro = find('.ps-user small');
      intro.textContent = bio.value.trim();
      intro.hidden = !intro.textContent;
      find('#ps-chars').textContent = bio.value.length + ' / 120';
    }
    function repaint() {
      const avatar = find('.ps-avatar');
      showAvatar(avatar, design);
      find('.ps-frames').style.setProperty('--ps-swatch', avatar.style.backgroundImage);
      showBanner(banner, design.studio, active);
    }
    function controls() {
      const s = design.studio;
      const piece = selected();
      for (const key of ['start', 'end']) {
        const input = find('#ps-' + key);
        input.value = s[key];
        input.nextElementSibling.textContent = s[key].toUpperCase();
      }
      find('#ps-angle').value = s.angle;
      find('#ps-stars').checked = s.stars;
      find('#ps-count').textContent = s.pieces.length + ' / 10';
      form.querySelectorAll('[data-add]').forEach(b => b.disabled = s.pieces.length >= 10);
      find('#ps-adjust').hidden = !piece;
      find('#ps-help').hidden = !!piece;
      if (piece) {
        find('#ps-size').value = piece.size;
        find('#ps-rotation').value = piece.angle;
      }
      find('#ps-paint').hidden = !drawing;
      find('.ps-emojis').hidden = drawing;
      tool('draw').innerHTML = drawing ? '絵文字を使う' : icon('pen') + 'ドット絵を描く';
      tool('eraser').setAttribute('aria-pressed', String(erasing));
      form.querySelectorAll('[data-emoji]').forEach(b =>
        b.setAttribute('aria-pressed', String(b.dataset.emoji === design.avatar)));
      form.querySelectorAll('.ps-frames button').forEach(b =>
        b.setAttribute('aria-pressed', String(b.dataset.frame === design.frame)));
      tool('undo').disabled = !step;
      tool('redo').disabled = step === history.length - 1;
      if (drawing) drawPixels(canvas, s.pixels);
    }
    function selectPanel(next) {
      panel = next;
      form.querySelectorAll('.ps-switches button').forEach((b, i) =>
        b.setAttribute('aria-pressed', String(i === panel)));
      form.querySelectorAll('section').forEach((el, i) => el.hidden = i !== panel);
      if (panel !== 1) active = -1;
      find('.ps-hint').textContent = panel === 2 && drawing
        ? 'マスをなぞって、自分だけのアイコンを描こう。'
        : design.studio.pieces.length ? 'シールをドラッグして、好きな場所へ。' : '「シール」から背景を飾ろう。';
      controls();
      repaint();
    }
    function commit() {
      // Record one step per gesture, not per frame of a drag or brush stroke.
      const next = snapshot();
      if (JSON.stringify(history[step]) !== JSON.stringify(next)) {
        history.splice(step + 1);
        history.push(next);
        if (history.length > 40) history.shift();
        step = history.length - 1;
      }
      if (!selected()) active = -1;
      selectPanel(panel);
    }
    function undo(delta) {
      const entry = history[step + delta];
      if (!entry) return;
      step += delta;
      design = copy(entry.design);
      name.value = entry.name;
      bio.value = entry.bio;
      textPreview();
      drawing = design.studio.pixelMode || (drawing && !design.studio.pixels.some(Boolean));
      active = -1;
      selectPanel(panel);
    }

    // Chromium may suppress the first click after a touch drag. Handle
    // short toolbar taps on release, keeping keyboard and mouse clicks native.
    let tap;
    form.addEventListener('touchstart', e => {
      const b = e.target.closest('button[type="button"]:not(.ps-sticker)');
      tap = b && e.touches.length === 1 ? { b, point: e.touches[0] } : null;
    }, { passive: true });
    form.addEventListener('touchcancel', () => { tap = null; });
    form.addEventListener('touchend', e => {
      if (!tap || !e.cancelable || e.touches.length) return;
      const { b, point } = tap;
      tap = null;
      const end = e.changedTouches[0];
      if (Math.hypot(end.clientX - point.clientX, end.clientY - point.clientY) > 10) return;
      if (!b.contains(document.elementFromPoint(end.clientX, end.clientY))) return;
      e.preventDefault();
      b.click();
    }, { passive: false });
    form.addEventListener('click', e => {
      const b = e.target.closest('button');
      if (!b || b.type === 'submit') return;
      const d = b.dataset;
      const s = design.studio;
      if (d.panel) return selectPanel(Number(d.panel));
      if (d.index) {
        active = Number(d.index);
        return selectPanel(1);
      }
      if (d.emoji) {
        design.avatar = d.emoji;
        s.pixelMode = false;
      }
      if (d.frame) design.frame = d.frame;
      if (d.add && s.pieces.length < 10) {
        active = s.pieces.length;
        s.pieces.push(newPiece(d.add, s.pieces));
      }
      switch (d.tool) {
        case 'edit-icon': return selectPanel(2);
        case 'edit-text': selectPanel(3); name.focus(); return;
        case 'close': dialog.close(); return;
        case 'undo': return undo(-1);
        case 'redo': return undo(1);
        case 'reset':
          design = designFor({});
          drawing = erasing = false;
          active = -1;
          break;
        case 'random': {
          const value = () => '#' + Math.floor(Math.random() * 0x1000000).toString(16).padStart(6, '0');
          s.start = value();
          s.end = value();
          s.angle = Math.round(Math.random() * 360);
          break;
        }
        case 'remove':
          if (selected()) s.pieces.splice(active, 1);
          active = -1;
          break;
        case 'draw':
          drawing = !drawing;
          s.pixelMode = drawing && s.pixels.some(Boolean);
          break;
        case 'clear':
          s.pixels = blank();
          s.pixelMode = erasing = false;
          break;
        case 'eraser': erasing = !erasing; break;
      }
      commit();
    });

    form.addEventListener('focusout', () => { typing = false; });
    form.addEventListener('input', e => {
      const el = e.target;
      const s = design.studio;
      if (el === name || el === bio) {
        error.textContent = '';
        textPreview();
        // Keep native undo/IME editing intact; one focus session is one
        // history step for the toolbar, regardless of how much text is typed.
        if (typing) history[step] = snapshot();
        else commit();
        typing = true;
        return;
      }
      if (el.id === 'ps-ink') {
        erasing = false;
        tool('eraser').setAttribute('aria-pressed', 'false');
        return;
      }
      switch (el.id) {
        case 'ps-stars': s.stars = el.checked; break;
        case 'ps-start': case 'ps-end':
          s[el.id.slice(3)] = el.value;
          el.nextElementSibling.textContent = el.value.toUpperCase();
          break;
        case 'ps-angle': s.angle = Number(el.value); break;
        case 'ps-size':
          selected().size = Number(el.value);
          keepInView(selected());
          break;
        case 'ps-rotation': selected().angle = Number(el.value); break;
      }
      repaint();
    });
    form.addEventListener('change', e => {
      if (e.target.matches('input[type="color"],input[type="range"],input[type="checkbox"]')) commit();
    });

    // Both editors use pointer capture so dragging beyond the artwork never
    // loses the finger. Positions are percentages of the same banner on My Page.
    function gesture(surface, begin) {
      let pointer, move;
      surface.addEventListener('pointerdown', e => {
        if (pointer != null || !e.isPrimary || e.button !== 0) return;
        move = begin(e, surface.getBoundingClientRect());
        if (!move) return;
        pointer = e.pointerId;
        surface.setPointerCapture(pointer);
        move(e);
      });
      surface.addEventListener('pointermove', e => {
        if (e.pointerId === pointer) move(e);
      });
      surface.addEventListener('lostpointercapture', e => {
        if (e.pointerId !== pointer) return;
        pointer = move = null;
        commit();
      });
    }
    gesture(banner, (e, rect) => {
      const button = e.target.closest('[data-index]');
      if (!button) return;
      active = Number(button.dataset.index);
      selectPanel(1);
      const piece = selected();
      const { x, y } = piece;
      return event => {
        piece.x = x + (event.clientX - e.clientX) * 100 / rect.width;
        piece.y = y + (event.clientY - e.clientY) * 100 / rect.height;
        keepInView(piece);
        showBanner(banner, design.studio, active);
      };
    });
    const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
    banner.addEventListener('keydown', e => {
      if (!Object.hasOwn(arrows, e.key)) return;
      e.preventDefault();
      active = Number(e.target.dataset.index);
      panel = 1;
      const piece = selected();
      piece.x += arrows[e.key][0] * 2;
      piece.y += arrows[e.key][1] * 5;
      keepInView(piece);
      commit();
    });

    function paint(from, to) {
      const x = from % side, y = Math.floor(from / side);
      const dx = to % side - x, dy = Math.floor(to / side) - y;
      const steps = Math.max(1, Math.abs(dx), Math.abs(dy));
      for (let i = 0; i <= steps; i++) {
        const px = Math.round(x + dx * i / steps), py = Math.round(y + dy * i / steps);
        design.studio.pixels[py * side + px] = erasing ? '' : find('#ps-ink').value;
      }
      design.studio.pixelMode = design.studio.pixels.some(Boolean);
      drawPixels(canvas, design.studio.pixels);
      showAvatar(find('.ps-avatar'), design);
    }
    gesture(canvas, (_, rect) => {
      let last;
      return e => {
        const x = clamp(Math.floor((e.clientX - rect.left) / rect.width * side), 0, side - 1);
        const y = clamp(Math.floor((e.clientY - rect.top) / rect.height * side), 0, side - 1);
        const next = y * side + x;
        if (next !== last) paint(last ?? next, next);
        last = next;
      };
    });
    canvas.addEventListener('keydown', e => {
      if (Object.hasOwn(arrows, e.key)) {
        e.preventDefault();
        const [dx, dy] = arrows[e.key];
        const x = clamp(cursor % side + dx, 0, side - 1);
        const y = clamp(Math.floor(cursor / side) + dy, 0, side - 1);
        cursor = y * side + x;
        canvas.parentElement.style.setProperty('--cx', x);
        canvas.parentElement.style.setProperty('--cy', y);
      } else if (e.key === ' ' || e.key === 'Enter') {
        e.preventDefault();
        paint(cursor, cursor);
        commit();
      }
    });
    form.addEventListener('keydown', e => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'z' && e.target !== name && e.target !== bio) {
        e.preventDefault();
        undo(e.shiftKey ? 1 : -1);
      }
    });

    form.addEventListener('submit', e => {
      e.preventDefault();
      const value = name.value.normalize('NFKC').trim();
      if (!value || value.length > 16 || /[<>\p{Cc}\p{Cf}]/u.test(value)) {
        selectPanel(3);
        name.focus();
        error.textContent = '表示名は記号の < > を除く1〜16文字で入力してください。';
        return;
      }
      const next = { ...design, name: value, bio: bio.value.trim().slice(0, 120) };
      try {
        arc.edit(next);
        const saved = JSON.parse(localStorage.getItem('asobiroom.dev.profile.v2'));
        if (!saved || Object.keys(next).some(k => JSON.stringify(saved[k]) !== JSON.stringify(next[k]))) {
          throw new Error('Storage unavailable');
        }
      } catch {
        error.textContent = '保存できませんでした。このブラウザの空き容量と保存設定を確認してください。';
        return;
      }
      dialog.close();
      render(true);
    });
    dialog.addEventListener('close', () => {
      if (dialog.open) return;
      dialog.classList.remove('ps-studio');
      dialog.removeAttribute('aria-labelledby');
      form.remove();
    }, { once: true });
    textPreview();
    selectPanel(0);
    if (!dialog.open) dialog.showModal();
  };
})();
