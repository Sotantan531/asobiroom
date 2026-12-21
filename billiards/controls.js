const playClock = globalThis.AsobiRoom?.clock ?? globalThis;
// One captured gesture at a time. A lost finger, interrupted drag or
// rotation cancels the pull instead of accidentally firing the cue.
export function controls(game) {
  const $ = (id) => document.getElementById(id);
  const track = $('powerTrack'),
    pad = $('spinPad'),
    table = $('gameCanvas');
  let gesture = null,
    timer = 0;
  function cancel() {
    const g = gesture;
    gesture = null;
    playClock.clearInterval(timer);
    timer = 0;
    if (!g) return;
    if (g.node === track) {
      track.classList.remove('cancel');
      game.power(0);
    }
    if (g.node.hasPointerCapture(g.id)) g.node.releasePointerCapture(g.id);
  }
  function bind(node, start, move, finish) {
    node.addEventListener('pointerdown', (e) => {
      if (gesture || !game.allowed() || e.button !== 0) return;
      e.preventDefault();
      const g = (gesture = {
        id: e.pointerId,
        x: e.clientX,
        y: e.clientY,
        node,
        rect: node.getBoundingClientRect(),
      });
      node.setPointerCapture(g.id);
      node.focus({ preventScroll: true });
      start?.(e, g);
    });
    node.addEventListener('pointermove', (e) => {
      if (gesture?.id === e.pointerId && game.allowed()) move?.(e, gesture);
    });
    node.addEventListener('pointerup', (e) => {
      if (gesture?.id !== e.pointerId) return;
      const g = gesture,
        allow = game.allowed();
      cancel();
      if (allow) finish?.(e, g);
    });
    for (const name of ['lostpointercapture', 'pointercancel'])
      node.addEventListener(name, (e) => {
        if (gesture?.id === e.pointerId) cancel();
      });
  }
  function aim(e, g) {
    if (!g.moved && Math.hypot(e.clientX - g.x, e.clientY - g.y) < 5) return;
    g.moved = true;
    game.aim((g.x - e.clientX) * (e.shiftKey ? 0.00105 : 0.0053));
    g.x = e.clientX;
  }
  bind(table, null, aim, (e, g) => {
    aim(e, g);
    if (!g.moved) game.place(e.clientX - g.rect.left, e.clientY - g.rect.top);
  });
  for (const [id, dir] of [
    ['aimLeft', 1],
    ['aimRight', -1],
  ]) {
    const button = $(id);
    const step = (fine) => game.aim(dir * (fine ? 0.002 : 0.012));
    bind(button, (e) => {
      step(e.shiftKey);
      timer = playClock.setInterval(() => {
        if (game.allowed()) step(e.shiftKey);
        else cancel();
      }, 65);
    });
    button.onclick = (e) => {
      if (!e.detail && game.allowed()) step(e.shiftKey);
    };
  }
  function spin(e, { rect: r }) {
    game.spin(
      (e.clientX - r.left - r.width / 2) / (r.width / 2 - 8),
      (r.top + r.height / 2 - e.clientY) / (r.height / 2 - 8),
    );
  }
  bind(pad, spin, spin, spin);
  $('spinReset').onclick = () => {
    if (game.allowed()) game.spin(0, 0);
  };
  function pull(e, { rect: r }) {
    const outside = e.clientX < r.left - 29 || e.clientX > r.right + 29 || e.clientY < r.top - 18;
    track.classList.toggle('cancel', outside);
    const amount = outside ? 0 : Math.min(1, Math.max(0, (e.clientY - r.top) / r.height));
    if (Math.floor(amount * 5) !== Math.floor(game.state().power * 5)) game.tick();
    game.power(amount);
    return amount;
  }
  bind(track, pull, pull, (e, g) => {
    const value = pull(e, g),
      leave = track.classList.contains('cancel');
    track.classList.remove('cancel');
    if (!leave) game.shoot(value);
  });
  document.addEventListener('keydown', (e) => {
    if (e.key === 'Escape') {
      if (gesture) cancel();
      else game.escape();
      return;
    }
    if (
      gesture ||
      !game.allowed() ||
      e.ctrlKey ||
      e.metaKey ||
      e.altKey ||
      e.target.closest('input,select,textarea')
    )
      return;
    const { spin, power } = game.state(),
      key = e.key;
    const left = key === 'ArrowLeft',
      right = key === 'ArrowRight',
      down = key === 'ArrowDown',
      up = key === 'ArrowUp';
    if (e.target === pad) {
      if (left || right || down || up) game.spin(spin.x + (right - left) * 0.12, spin.y + (up - down) * 0.12);
      else if (key === 'Home') game.spin(0, 0);
      else return;
    } else if (e.target === track) {
      if (left || right || up || down) game.power(power + (right || down ? 0.08 : -0.08));
      else if (key === 'Home' || key === 'End') game.power(+(key === 'End'));
      else if (key === 'Enter' || key === ' ') {
        if (!e.repeat) game.shoot(power || 0.55);
      } else return;
    } else if (left || right) game.aim((left ? 1 : -1) * (e.shiftKey ? 0.002 : 0.012));
    else if (key === ' ' && !e.target.closest('button,a')) {
      if (!e.repeat) game.shoot(power || 0.55);
    } else return;
    e.preventDefault();
  });
  window.addEventListener('blur', cancel);
  return { cancel };
}
