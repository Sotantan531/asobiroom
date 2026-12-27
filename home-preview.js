// One silent clip at a time. Keep the real cover in place until playback starts.
(() => {
  'use strict';
  const probe = document.createElement('video');
  if (!probe.canPlayType('video/webm; codecs="vp9"') || !window.IntersectionObserver) return;
  const clips = new Set([
    'billiards', 'bowling', 'choice-ten', 'crystal-pop', 'darts', 'dobon-quiz',
    'gravity-crash', 'gunman', 'hanger-toss', 'homerun-impact', 'kyudo',
    'new-year-jump', 'otoshidama-gacha', 'reversi', 'sector-01', 'sector-02',
    'shogi', 'zero-dive',
  ]);
  const reduced = matchMedia('(prefers-reduced-motion: reduce)');
  const mouse = matchMedia('(any-hover: hover) and (any-pointer: fine)');
  function automatic() {
    const net = navigator.connection;
    return mouse.matches && !reduced.matches && !net?.saveData && !/2g|3g/.test(net?.effectiveType);
  }

  let active;
  const visible = new IntersectionObserver((entries) => {
    for (const entry of entries) {
      if (active?.image === entry.target && !entry.isIntersecting) stop();
    }
  });
  function stop() {
    if (!active) return;
    const { image, button, video, timer } = active;
    active = null;
    clearTimeout(timer);
    visible.disconnect();
    button.setAttribute('aria-pressed', 'false');
    image.classList.remove('ap-previewing');
    if (!video) return;
    video.pause();
    video.removeAttribute('src');
    video.load();
    video.remove();
  }
  document.addEventListener('visibilitychange', () => { if (document.hidden) stop(); });
  addEventListener('pagehide', stop);
  addEventListener('blur', stop);
  document.addEventListener('keydown', e => { if (e.key === 'Escape') stop(); });
  document.addEventListener('pointerdown', e => { if (active && !active.button.contains(e.target)) stop(); }, true);
  reduced.addEventListener?.('change', stop);

  function play(item) {
    if (item !== active) return;
    const { image, button, src, hover } = item;
    if (document.hidden || !image.isConnected || (hover && !automatic())) return stop();
    const video = document.createElement('video');
    item.video = video;
    video.className = 'ap-clip';
    video.setAttribute('aria-hidden', 'true');
    video.muted = video.defaultMuted = video.playsInline = true;
    video.disablePictureInPicture = true;
    video.disableRemotePlayback = true;
    video.loop = !reduced.matches;
    function fail() {
      if (item !== active) return;
      stop();
      if (hover) return;
      const message = document.createElement('span');
      message.className = 'ap-preview-error';
      message.role = 'status';
      message.textContent = '動画を再生できません';
      image.append(message);
      setTimeout(() => message.remove(), 2300);
    }
    image.querySelector('.ap-preview-error')?.remove();
    button.setAttribute('aria-pressed', 'true');
    item.timer = setTimeout(fail, 12000);
    video.onplaying = () => {
      if (item !== active) return;
      clearTimeout(item.timer);
      image.classList.add('ap-previewing');
    };
    video.onerror = fail;
    video.onended = () => { if (item === active) stop(); };
    image.append(video);
    video.src = src;
    video.play().catch(fail);
  }

  window.asobiPreview = (image, game, src) => {
    if (!image || !clips.has(game.id) || image.querySelector('.ap-preview')) return;
    // Authenticated previews can pass a scoped URL for the matching build.
    src ||= '/assets/home/previews/' + game.id + '.webm?v=play1';
    const button = document.createElement('button');
    // The title art on these covers sits at the top or on the right edge.
    button.className = 'ap-preview';
    if (['billiards', 'bowling', 'gunman', 'hanger-toss', 'otoshidama-gacha'].includes(game.id))
      button.classList.add('ap-preview-low');
    button.type = 'button';
    button.setAttribute('aria-label', game.title + 'の動画プレビュー');
    button.title = '動画プレビュー';
    button.setAttribute('aria-pressed', 'false');
    button.innerHTML = '<svg aria-hidden="true" viewBox="0 0 24 24"><path d="M4 5h10q2 0 2 2v10q0 2-2 2H4q-2 0-2-2V7q0-2 2-2M17.5 10l4.5-3v10l-4.5-3z"/><path d="M5 5h14v14H5z"/></svg>';
    image.append(button);
    function start(hover) {
      stop();
      const item = active = { image, button, hover, src };
      visible.observe(image);
      if (hover) item.timer = setTimeout(() => play(item), 600);
      else play(item);
    }
    image.addEventListener('pointerenter', e => {
      if (e.pointerType === 'mouse' && automatic() && !active?.button.matches(':focus-visible')) start(true);
    });
    image.addEventListener('pointerleave', e => {
      if (e.pointerType === 'mouse' && active?.image === image && (active.hover || !button.matches(':focus-visible'))) stop();
    });
    button.addEventListener('click', () => {
      if (active?.image === image && active.video) stop();
      else start(false);
    });
  };
})();
