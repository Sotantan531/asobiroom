import { arrowKind, prepTime } from './yatsugae.js?v=kyudo20261227';
import { entersOnline, onlineDeparture } from './footwork.js?v=kyudo20261227';
import { onlineDesk } from './online-desk.js?v=kyudo20261227';
import { OnlineConnection, storedSeat } from './online-net.js?v=kyudo20261227';
import { onlineScene } from './online-scene.js?v=kyudo20261227';
import { alignSight } from './lens.js?v=kyudo20261227';
import { clamp, equipment, isEnteki, ENTEKI_AIM_LIMIT, onlineRoster, sampleDraw, moveAim } from './online-rules.js?v=kyudo20261227';
import { COLLEGE_PRESETS, TEMPO } from './flight.js?v=kyudo20261227';

const PREF = 'asobiroom-kyudo-match-v1';

// The shared game owns the WebGL context and audio graph. This adapter takes
// over the frame only while an authenticated real-time match is in progress.
export function createOnline({ config, roster, profile, world, onOpen, onClose }) {
  const desk = onlineDesk(action);
  const scene = onlineScene(world);
  const sight = document.getElementById('sight').cloneNode(true);
  sight.id = 'onlineSight';
  desk.live.append(sight);
  const net = new OnlineConnection({ state: receive, aim: remoteAim, link, lost });
  let playing = false, ended = false, overlay = false;
  let room, choices, order, ownTurn, held, sending, sentAt, previousFrame;
  let preferences = {};
  const keys = new Map();
  try { preferences = JSON.parse(localStorage.getItem(PREF) || '{}'); } catch {}

  // Older installations stored only the last 28 m setup.
  if (!preferences?.near && !preferences?.far) preferences = { near: preferences || {} };

  function open(replay) {
    if (playing || net.busy || net.seat) return;
    room = null;
    choices = order = null;
    ended = false;
    const cfg = config();
    const far = replay ? isEnteki(replay.target) : cfg.mode === 'enteki';
    const saved = replay || preferences[far ? 'far' : 'near'];
    desk.setup({
      ...cfg, ...saved,
      mode: far ? 'enteki' : 'shrine',
      target: (!far && saved?.target) || preferences.near?.target || cfg.target,
      farTarget: (far && replay?.target) || cfg.farTarget,
    }, profile(), storedSeat());
  }
  function detach() {
    cancel();
    if (playing) {
      playing = false;
      sight.hidden = true;
      scene.leave();
      desk.active(false);
      onClose();
    }
    ownTurn = previousFrame = null;
    sending = false;
  }
  function leave() {
    net.leave(!ended);
    detach();
    room = null;
    desk.close();
    document.getElementById('onlineOpen')?.focus({ preventScroll: true });
  }
  function lost(reason) {
    detach();
    open(room?.options);
    desk.status(reason);
  }
  function link(ready) {
    if (ready) return;
    cancel();
    // A late automatic retry could shoot on a different draw. If the server
    // did not commit the release, resuming requires another deliberate press.
    sending = false;
    if (playing) return;
    if (room) desk.lobby(room, order, choices, net.seat.kind, false);
    else desk.status('道場に接続しています…');
  }
  function lobby() {
    if (!order) {
      const cfg = config();
      const people = roster().map((p, i) => ({
        ...cfg, ...p,
        name: i || cfg.roster?.[i]?.name ? p.name : room.players[room.seat].name,
        patch: p.patch || cfg.patchOverrides?.[p.college] || COLLEGE_PRESETS[p.college]?.patch,
      }));
      choices = onlineRoster(people, { ...room.options, lanes: people.length }, room.players[room.seat].name);
      order = Array.from({ length: room.options.lanes }, (_, i) => i);
      const previous = room.players[room.seat].roster;
      if (previous) {
        const used = new Set();
        order = previous.map((person) => {
          let n = choices.findIndex((p, k) => !used.has(k) && p.name === person.name && p.model === person.model && p.kg === person.kg);
          if (n < 0) n = choices.findIndex((_, k) => !used.has(k));
          used.add(n);
          return n;
        });
      }
    }
    desk.lobby(room, order, choices, net.seat.kind, net.ready);
  }

  function action(op, data) {
    if (op === 'back') op = playing ? 'continue' : 'leave';
    if (op === 'leave' || op === 'home') return leave();
    if (op === 'again') {
      const options = room.options;
      leave();
      return open(options);
    }
    if (op === 'continue') {
      desk.close();
      desk.live.focus({ preventScroll: true });
      return;
    }
    if (op === 'skip') {
      if (!playing || overlay || desk.modal.open || !net.ready || held || sending || !ownTurn ||
          !isEnteki(ownTurn.target) || ownTurn.began != null || ownTurn.skipped) return;
      const elapsed = (net.now() - ownTurn.at) / 1000;
      if (elapsed >= TEMPO.prep && elapsed < preparation(ownTurn).duration) {
        net.send({ type: 'skip', id: ownTurn.id });
        desk.live.focus({ preventScroll: true });
      }
      return;
    }
    if (op === 'scores') {
      cancel();
      return desk.scores(room, false);
    }
    if (op === 'order') {
      const old = order.indexOf(data.choice);
      if (old >= 0) order[old] = order[data.slot];
      order[data.slot] = data.choice;
      lobby();
      desk.modal.querySelectorAll('[data-part="team"] select')[data.slot]?.focus({ preventScroll: true });
      return;
    }
    if (op === 'ready') {
      net.send(room.players[room.seat].ready ? { type: 'unready' } :
        { type: 'ready', roster: order.map((index) => choices[index]) });
      return;
    }
    if (['private', 'join', 'random', 'resume'].includes(op)) {
      const data = op === 'resume' ? storedSeat() : desk.submission(op);
      if (!data) return;
      world().audio.init();
      desk.busy(true);
      desk.status('接続しています…');
      if (op === 'resume') return net.resume(data);
      if (data.options) {
        preferences[isEnteki(data.options.target) ? 'far' : 'near'] = data.options;
        try { localStorage.setItem(PREF, JSON.stringify(preferences)); } catch {}
      }
      void net.enter(data);
    }
  }
  function receive(s) {
    const previous = room;
    room = s;
    if (s.phase === 'lobby') {
      lobby();
      if (s.rejected) desk.status('参加状況が変わりました。編成と準備状況を確認してください。');
      return;
    }
    if (s.phase === 'ended' && (!playing || !s.last || (net.now() >= s.last.until && !onlineDeparture(s, net.now())))) return finish();
    if (!playing) {
      playing = true;
      desk.active(true);
      scene.enter(s.options.target);
      onOpen();
      if (!net.seat.started) {
        net.seat.started = true;
        net.persist();
        window.asobiActivity?.play?.('kyudo');
      }
    }
    const t = s.turn;
    const changed = previous?.turn?.id !== t?.id;
    if (changed || s.rejected) {
      cancel();
      sending = false;
    }
    if (t?.seat === s.seat) {
      const live = ownTurn;
      ownTurn = structuredClone(t);
      if (!changed && live && !s.rejected && held) ownTurn.aim = live.aim;
    } else ownTurn = null;
    if (desk.modal.open && desk.page === 'scores') desk.scores(s, false);
  }
  function remoteAim(t) {
    if (room?.turn?.id === t.id && room.turn.seat !== room.seat && t.movedAt >= room.turn.movedAt) room.turn = t;
  }
  function finish() {
    if (ended) return;
    ended = true;
    const complete = room.winner != null && ['team', 'regular', 'izume', 'enkin', 'enteki'].includes(room.reason);
    if (complete && net.seat?.started) window.asobiPlayer?.record?.('kyudo', 'clear');
    net.leave(false);
    detach();
    desk.scores(room, true);
  }

  function preparation(turn) {
    const round = room.round.kind === turn.kind && room.round.no === turn.no ? room.round : room.history.at(-1);
    const kind = arrowKind(turn.arrow - 1, round.arrows);
    if (turn.skipped) return { kind, feet: 0, duration: TEMPO.prep };
    const feet = entersOnline(room, turn, isEnteki(turn.target)) ? 1.3 : 0;
    return { kind, feet, duration: feet + prepTime(kind) };
  }
  function canShoot() {
    return playing && net.ready && !sending && !overlay && !document.querySelector('dialog[open]') &&
      ownTurn && (ownTurn.began != null || net.now() >= ownTurn.at + preparation(ownTurn).duration * 1000) && net.now() < room.expires;
  }
  function cancel() {
    const id = held?.id;
    held = null;
    keys.clear();
    if (typeof id === 'number' && desk.live.hasPointerCapture(id)) desk.live.releasePointerCapture(id);
  }
  function take(id, x = 0, y = 0) {
    if (!canShoot() || held) return false;
    const t = ownTurn;
    if (t.began == null) {
      if (!net.send({ type: 'begin', id: t.id })) return false;
      t.began = t.movedAt = net.now();
      sentAt = t.began;
    }
    held = { id, x, y, dirty: false };
    return true;
  }
  function nudge(dx, dy) {
    if (!held || !ownTurn) return;
    const aim = ownTurn.aim;
    const far = isEnteki(ownTurn.target);
    const limit = far ? ENTEKI_AIM_LIMIT : 0.1;
    moveAim(ownTurn, equipment(room.players[room.seat].roster[ownTurn.lane], ownTurn.target),
      clamp(aim.x + dx, -limit, limit), clamp(aim.y + dy, far ? -limit : -0.12, limit), net.now());
    held.dirty = true;
  }
  function drag(e) {
    if (held?.id !== e.pointerId) return;
    const scale = 0.081 / Math.max(300, world().viewport.w);
    nudge((e.clientX - held.x) * scale, (held.y - e.clientY) * scale);
    held.x = e.clientX;
    held.y = e.clientY;
  }
  function release() {
    cancel();
    if (!ownTurn || sending) return;
    sending = net.send({ type: 'release', id: ownTurn.id, ...ownTurn.aim });
  }
  const live = desk.live;
  live.addEventListener('contextmenu', (e) => e.preventDefault());
  live.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.isPrimary === false || e.target.closest('[data-hud="score"], [data-hud="skip"]')) return;
    e.preventDefault();
    if (take(e.pointerId, e.clientX, e.clientY)) {
      try { live.setPointerCapture(e.pointerId); } catch { cancel(); }
    }
  });
  live.addEventListener('pointermove', drag);
  live.addEventListener('pointerup', (e) => {
    if (held?.id === e.pointerId) {
      drag(e);
      release();
    }
  });
  for (const name of ['pointercancel', 'lostpointercapture']) live.addEventListener(name, (e) => {
    if (held?.id === e.pointerId) cancel();
  });
  const arrows = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, 1], ArrowDown: [0, -1] };
  const keyStep = (code) => nudge(arrows[code][0] * 0.0004, arrows[code][1] * 0.0004);
  window.addEventListener('keydown', (e) => {
    if (!playing || overlay || document.querySelector('dialog[open]') || e.ctrlKey || e.altKey || e.metaKey || e.isComposing) return;
    if (e.code === 'Escape') {
      e.preventDefault();
      e.stopImmediatePropagation();
      action('scores');
    } else if (e.code === 'KeyS' && !e.repeat && ownTurn && isEnteki(ownTurn.target)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      action('skip');
    } else if ((e.code === 'Space' || Object.hasOwn(arrows, e.code)) &&
        (e.target === live || e.target === document.body || held)) {
      e.preventDefault();
      e.stopImmediatePropagation();
      if (e.repeat) return;
      if (e.code === 'Space') take('keyboard');
      else if (held) {
        keyStep(e.code);
        keys.set(e.code, net.now() + 160);
      }
    }
  }, true);
  window.addEventListener('keyup', (e) => {
    if (!playing) return;
    keys.delete(e.code);
    if (e.code === 'Space' && held?.id === 'keyboard') {
      e.preventDefault();
      e.stopImmediatePropagation();
      release();
    }
  }, true);
  document.addEventListener('asobi:menuopen', () => { overlay = true; cancel(); });
  document.addEventListener('asobi:menuclose', () => { overlay = false; });
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancel(); });
  window.addEventListener('blur', cancel);
  function frame(timestamp) {
    const now = net.now();
    const leaving = onlineDeparture(room, now);
    const last = room.last && (room.last.until > now || leaving) ? room.last : null;
    if (room.phase === 'ended' && !last) return finish();
    const turn = last?.turn || ownTurn || room.turn;
    const cfg = equipment(room.players[turn.seat].roster[turn.lane], turn.target);
    if (held && ownTurn && net.ready) {
      for (const [code, due] of keys) {
        let next = due;
        while (next <= now && next > now - 500) {
          keyStep(code);
          next += 1000 / 30;
        }
        keys.set(code, next <= now ? now + 1000 / 30 : next);
      }
      if (held.dirty && now - sentAt > 110) {
        net.send({ type: 'aim', id: ownTurn.id, ...ownTurn.aim });
        held.dirty = false;
        sentAt = now;
      }
    }
    let draw;
    if (leaving) {
      draw = { ...leaving, last, age: (now - last.until) / 1000 };
    } else if (last) {
      const since = (now - last.at) / 1000;
      const arrived = since >= last.shot.contactTime;
      draw = { ...last.verdict, last, phase: arrived ? 'aftermath' : 'flight', age: arrived ? since - last.shot.contactTime : since };
    } else draw = sampleDraw(turn, cfg, now);
    const { kind, feet, duration } = preparation(turn);
    draw.kind = kind;
    draw.sightEnabled = isEnteki(turn.target) && config().sightEnabled;
    // Both clients can reconstruct the handoff from an existing turn
    // stamp, including a reconnect. Respect a draw already in progress.
    if (!last && turn.began == null && draw.t < duration) {
      draw.phase = 'prep';
      draw.age = draw.t;
      draw.duration = duration;
      if (draw.t < feet) draw.opening = draw.t / feet;
      draw.formAge = Math.max(0, draw.t - feet);
    }
    if (draw.charge >= 99.5 && previousFrame?.charge < 99.5 && !last) world().audio.full();
    previousFrame = draw;
    desk.draw(room, turn, draw, now, net.ready, sending, !held && !last && !sending && ownTurn?.began != null);
    scene.render(room, turn, cfg, draw, now, timestamp);
    sight.hidden = !(draw.sightEnabled && draw.phase === 'kai' && turn.seat === room.seat);
    if (!sight.hidden) {
      const { viewport, camera } = world();
      alignSight(sight, viewport, camera, turn.aim, draw.sway);
    }
  }
  return { open, frame, get playing() { return playing; } };
}
