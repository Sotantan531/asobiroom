import { arrowKind, prepTime } from './yatsugae.js?v=kyudo20261227';
import { prepAge } from './interval.js?v=kyudo20261227';
import { handoff, fieldMove } from './online-interval.js?v=kyudo20261227';
import { entersOnline, onlineDeparture } from './footwork.js?v=kyudo20261227';
import { onlineDesk, rounds } from './online-desk.js?v=kyudo20261227';
import { OnlineConnection, storedSeat } from './online-net.js?v=kyudo20261227';
import { onlineScene, reviewArrow } from './online-scene.js?v=kyudo20261227';
import { alignSight } from './lens.js?v=kyudo20261227';
import { clamp, equipment, isEnteki, ENTEKI_AIM_LIMIT, onlineRoster, sampleDraw, moveAim } from './online-rules.js?v=kyudo20261227';
import { COLLEGE_PRESETS } from './flight.js?v=kyudo20261227';

import { startDraw, drawCue, paceCue } from './draw-control.js?v=kyudo20261227';
import { advanceStroke, beginStroke, strokeBatch, keyIndex } from './online-stroke.js?v=kyudo20261227';
import { playback, visibleScores, remoteDraw } from './online-playback.js?v=kyudo20261227';

const PREF = 'asobiroom-kyudo-match-v1';

// The shared game owns the WebGL context and audio graph. This adapter takes
// over the frame only while an authenticated real-time match is in progress.
export function createOnline({ landing, config, roster, profile, world, onOpen, onClose }) {
  const desk = onlineDesk(action);
  const scene = onlineScene(world);
  const sight = document.getElementById('sight').cloneNode(true);
  sight.id = 'onlineSight';
  desk.live.append(sight);
  const net = new OnlineConnection({ state: receive, aim: remoteAim, link, lost });
  let playing = false, ended = false, overlay = false;
  let room, choices, order, ownTurn, held, sending, sentAt, previousFrame, skippedAt;
  let preferences = {};
  const keys = new Map();
  const review = playback();
  const releases = new Map();
  let visible = null, scoreStamp = null;
  let camera = 'auto', follow = '', slow = false, pinned = null;
  function autoField(state,now) {
    const choices = [0,1].map(seat => {
      const last = state.lasts?.[seat];
      if (last && now < last.until) return {seat,priority:now <= last.at + last.shot.contactTime*1000 + 500 ? 8 : 1};
      const t = state.turns?.[seat];
      if (!t) return {seat,priority:-1};
      const score = t.kaiAt != null || t.cpuAt && t.cpuAt - now < 1900 ? 6 :
        t.began != null && t.began < now ? 4 : 2;
      return {seat,priority:score + (important(t) ? 1 : 0)};
    });
    const next = choices[0].priority >= choices[1].priority ? 0 : 1;
    if (!pinned || now < pinned.at || choices[pinned.seat].priority < 0 ||
      pinned.seat !== next && now - pinned.at > 2400) pinned = {seat:next,at:now};
    return pinned.seat;
  }
  function important(t) {
    return t && (t.hot || follow === t.seat + '-' + t.lane);
  }
  function showScores() {
    const state = visible?.state ?? room;
    const at = visible?.now ?? net.now();
    scoreStamp = scoreKey(state,at);
    desk.scores(visibleScores(state,at),false);
  }
  function scoreKey(state,at) {
    return state.rev + '/' + state.lasts.map(last => Number(!!last && at >= last.at + last.shot.contactTime*1000)).join('');
  }

  let controls = [];
  const mine = s => s.turns?.find(t => t && t.controller === s.id);
  const observing = s => s.spectator || (s.players[s.seat]?.controls || []).every(id => id !== s.id) && s.id >= 2 ||
    (!s.spectator && s.players[s.seat]?.controls?.every(id => id === -1));

  try { preferences = JSON.parse(localStorage.getItem(PREF) || '{}'); } catch {}

  // Older installations stored only the last 28 m setup.
  if (!preferences?.near && !preferences?.far) preferences = { near: preferences || {} };

  function open(replay) {
    if (playing || net.busy || net.seat) return;
    review.reset();
    releases.clear();
    camera = 'auto';
    follow = '';
    slow = false;
    pinned = null;
    visible = null;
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
    landing.clear();
    cancel();
    if (playing) {
      playing = false;
      sight.hidden = true;
      scene.leave();
      desk.active(false);
      onClose();
    }
    ownTurn = previousFrame = skippedAt = null;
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
    if (room?.phase === 'ended') return finish();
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
    if (room) desk.lobby(room, order, choices, net.seat.kind, false, controls);
    else desk.status('道場に接続しています…');
  }
  function lobby() {
    if (room.id >= 2) return desk.lobby(room, [], [], net.seat.kind, net.ready, []);
    if (!order) {
      const cfg = config();
      const people = roster().map((p, i) => ({
        ...cfg, ...p,
        name: i || cfg.roster?.[i]?.name ? p.name : room.players[room.seat].name,
        patch: p.patch || cfg.patchOverrides?.[p.college] || COLLEGE_PRESETS[p.college]?.patch,
      }));
      choices = onlineRoster(people, { ...room.options, lanes: people.length }, room.players[room.seat].name);
      order = Array.from({ length: room.options.lanes }, (_, i) => i);
      controls = room.players[room.seat].controls?.slice() || order.map(() => room.seat);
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
    controls = controls.map(id => id < 2 || room.members.some(m => m.id === id && !m.left && m.team === room.seat) ? id : room.seat);
    desk.lobby(room, order, choices, net.seat.kind, net.ready, controls);
  }

  function action(op, data) {
    if (op === 'back') op = playing ? 'continue' : 'leave';
    if (op === 'leave' || op === 'home') return leave();
    if (op === 'again') {
      const options = {...room.options, ...(room.options.first === 'swap' ? {designated:room.first} : {})};
      leave();
      return open(options);
    }
    if (op === 'continue') {
      desk.close();
      desk.live.focus({ preventScroll: true });
      return;
    }
    if (op === 'control') {
      if (data.slot === 'all') controls.fill(data.id);
      else controls[data.slot] = data.id;
      return lobby();
    }
    if (op === 'choose') {
      const t = room.turns?.[room.seat];
      if (t && !held && room.id === room.seat && t.lane !== +data) net.send({type:'choose',id:t.id,lane:+data});
      return;
    }
    if (op === 'camera') {
      camera = data;
      if (camera !== 'auto' && visible?.playback.view === 2) review.action('field','',net.now());
      return;
    }
    if (op === 'slow') { slow = !slow; return; }
    if (op === 'follow') {
      follow = data;
      review.action('field',data.split('-')[0],net.now());
      return;
    }
    if (['field','pace','pause','prev','next','live'].includes(op)) {
      if (op === 'field') {follow = ''; camera = 'auto';}

      if (playing && !ownTurn) review.action(op,data,net.now());
      return;
    }
    if (op === 'skip') {
      if (!playing || overlay || desk.modal.open || !net.ready || held || sending || !ownTurn ||
          ownTurn.began != null || ownTurn.skipped) return;
      const elapsed = (net.now() - ownTurn.at) / 1000;
      if (elapsed >= handoff(ownTurn) && elapsed < preparation(ownTurn).duration &&
          net.send({ type: 'skip', id: ownTurn.id })) {
        if (data?.detail) skippedAt = {turn:ownTurn.id, x:data.clientX, y:data.clientY};
        desk.live.focus({ preventScroll: true });
      }
      return;
    }
    if (op === 'scores') {
      cancel();
      return showScores();
    }
    if (op === 'replay' && ended) {
      return void reviewArrow(room,releases.get(+data)).catch(() => desk.status('射技の再生を開始できませんでした。'));
    }
    if (op === 'download' && ended) {
      const { options, winner, reason, started, ended, players } = room;
      const teams = players.map(p => ({ name:p.name, roster:p.roster.map(m=>m.name) }));
      const data = { teams, options, history:rounds(room), winner, reason, started, ended };
      const href = URL.createObjectURL(new Blob([JSON.stringify(data)], {type:'application/json'}));
      const a = document.createElement('a');
      a.download = 'kyudo-' + started + '.json';
      a.href = href;
      a.click();
      setTimeout(() => URL.revokeObjectURL(href),5000);
      return;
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
        { type: 'ready', controls, roster: order.map(index => choices[index]) });
      return;
    }
    if (['private', 'join','support','watch', 'random', 'resume'].includes(op)) {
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
    room = s;
    if (s.phase === 'lobby') {
      lobby();
      if (s.rejected) desk.status('参加状況が変わりました。編成と準備状況を確認してください。');
      return;
    }
    for (const last of s.lasts || []) if (last && !last.verdict.fault) {
      if (!releases.has(last.turn.id)) releases.set(last.turn.id,last);
      if (releases.size > 240) releases.delete(releases.keys().next().value);
    }
    if (s.phase === 'ended' && (!playing || !s.last)) return finish();
    if (!playing) {
      playing = true;
      desk.active(true);
      scene.enter(s.options.target);
      onOpen();
      if (!net.seat.started) {
        net.seat.started = true;
        net.persist();
        if (!s.spectator) window.asobiActivity?.play?.('kyudo');
      }
    }
    if (observing(s)) review.push(s);
    const t = mine(s);
    const changed = ownTurn?.id !== t?.id;
    if (changed || s.rejected) {
      cancel();
      sending = false;
      skippedAt = null;
    }
    if (t) {
      review.live();
      if (changed || s.rejected || !held && !sending) ownTurn = structuredClone(t);
    } else ownTurn = null;
  }
  function remoteAim(t, now) {
    if (!room?.turns || !t || room.turns[t.seat]?.id !== t.id || t.controller === room.id) return;
    const turns = room.turns.slice();
    turns[t.seat] = t;
    room = {...room, turns, now, turn:room.turn?.id === t.id ? t : room.turn};
    if (observing(room)) review.push(room);
  }
  function finish() {
    if (ended) return;
    ended = true;
    const complete = room.winner != null && ['team', 'regular', 'izume', 'enkin', 'enteki'].includes(room.reason);
    if (complete && !room.spectator && net.seat?.started) window.asobiPlayer?.record?.('kyudo', 'clear');
    net.leave(false);
    detach();
    desk.scores(room, true, [...releases.values()]);
  }

  function preparation(turn, state = room) {
    const kind = arrowKind(turn.arrow - 1, turn.arrows);
    if (turn.skipped) return { kind, feet: 0, duration: handoff(turn) };
    if(turn.plan) return {kind,feet:turn.feet??0,duration:Math.max(handoff(turn),turn.plan.breath-turn.at/1000)};
    const entering = state.options.progress === 'independent'
      ? turn.kind === 'regular' && turn.arrow === 1 && turn.slot === 0
      : entersOnline(state,turn,isEnteki(turn.target) && state.options.lanes === 1);
    const feet = entering ? 1.3 : 0;
    return { kind, feet, duration: feet + prepTime(kind) - (turn.overlap || 0) };
  }
  function canShoot() {
    return playing && net.ready && !sending && !overlay && !document.querySelector('dialog[open]') &&
      ownTurn && (ownTurn.began != null || net.now() >= ownTurn.at + preparation(ownTurn).duration * 1000) && net.now() < (ownTurn.deadline ?? Infinity);
  }
  function cancel() {
    const id = held?.id;
    if (held && !held.sentKai && !sending && net.ready && ownTurn?.stroke?.keyboard && ownTurn.stroke.key && mine(room)?.id === ownTurn.id) {
      sampleInput(0,0);
      flush(net.now());
    }
    held = null;
    keys.clear();
    if (typeof id === 'number' && desk.live.hasPointerCapture(id)) desk.live.releasePointerCapture(id);
  }
  function take(id, x = 0, y = 0) {
    if (landing.current || !canShoot() || held) return false;
    const t = ownTurn;
    const at = Math.max(net.now(),t.stroke?.stamp || 0);
    const { w, h } = world().viewport;
    const g = startDraw(w,h,x,y,id === 'keyboard');
    if (t.began == null) {
      const input = { at, keyboard:g.keyboard, side:g.side, ratio:g.lift/g.span };
      if (!net.send({ type:'begin', id:t.id, ...input })) return false;
      beginStroke(t,at,g.keyboard,g.side,input.ratio,t.focusEnabled);
      if (t.focus > .85) world().audio.focus();
    } else if (!t.stroke || t.stroke.keyboard !== g.keyboard) return false;
    held = { id, x, y, dirty:false, events:[], unit:100/g.span, sentKai:t.kaiAt != null };
    sentAt = at;
    if (g.keyboard && !held.sentKai) sampleInput(0,0);
    return true;
  }
  function sampleInput(x,y) {
    if (!held || !ownTurn || ownTurn.kaiAt != null) return;
    const at = Math.max(net.now(),ownTurn.stroke.stamp);
    const event = [at,x,y];
    if (!strokeBatch(ownTurn,[event],at)) return;
    held.events.push(event);
    if (held.events.length >= 40 || ownTurn.stroke.fault != null) flush(at);
  }
  function flush(stamp) {
    if (!held || !ownTurn || held.sentKai) return;
    const t = ownTurn;
    const at = Math.max(stamp,t.stroke.stamp);
    advanceStroke(t,at);
    const events = held.events;
    held.settling = t.stroke.pose !== t.stroke.time;
    held.events = [];
    net.send({type:'stroke',id:t.id,at,events});
    sentAt = at;
    if (t.kaiAt != null) { held.sentKai = true; keys.clear(); }
    if (t.stroke.fault != null) { sending = true; cancel(); }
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
    const dx = e.clientX - held.x, dy = e.clientY - held.y;
    if (!dx && !dy) return;
    if (ownTurn.kaiAt == null) {
      sampleInput(dx*held.unit,dy*held.unit);
      if (!held) return;
    } else {
      const scale = .115 / Math.max(300,Math.min(1050,world().viewport.w));
      nudge(dx*scale,-dy*scale);
    }
    held.x = e.clientX;
    held.y = e.clientY;
  }
  function release() {
    const at = Math.max(net.now(),ownTurn?.stroke?.stamp || 0,ownTurn?.movedAt || 0);
    flush(at);
    cancel();
    if (!ownTurn || sending) return;
    sending = net.send({ type: 'release', id: ownTurn.id, at, ...ownTurn.aim });
  }
  const live = desk.live;
  live.addEventListener('contextmenu', (e) => e.preventDefault());
  live.addEventListener('pointerdown', (e) => {
    if (e.button !== 0 || e.isPrimary === false || e.target.closest('button:not([data-hud=hold]),select,[data-hud=playback]')) return;
    e.preventDefault();
    // The hold button replaces Skip in exactly the same place. A second
    // tap after the server acknowledges Skip must not commit an early shot.
    if (skippedAt && (skippedAt.shown == null || e.timeStamp - skippedAt.shown < 320) &&
        Math.hypot(e.clientX-skippedAt.x,e.clientY-skippedAt.y)<28) return;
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
    } else if (e.code === 'KeyS' && !e.repeat && ownTurn) {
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
        keys.set(e.code, net.now() + 160);
        if (ownTurn.kaiAt != null) keyStep(e.code);
        else sampleInput(keys.size === 1 ? keyIndex(e.code) : 0,0);
      }
    }
  }, true);
  window.addEventListener('keyup', (e) => {
    if (!playing) return;
    if (keys.delete(e.code) && ownTurn?.kaiAt == null) sampleInput(keys.size === 1 ? keyIndex(keys.keys().next().value) : 0,0);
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
    const clock = net.now();
    // The referee can transfer a team turn on the exact contact tick.
    // Keep rendering the confirmed shot on its own lane, without delaying
    // receipt of the new turn, changing a deadline or sending a skip.
    const inspection = landing.online(room, clock);
    const watcher = observing(room);
    const slowed = watcher && slow && visible && [0,1].some(i=>{
      const prior = visible.state, t = prior.turns?.[i];
      const last = prior.lasts?.[i];
      return t && t.began != null && t.began <= visible.now && important(t) ||
        last && visible.now < last.at + last.shot.contactTime * 1000 + 500 && important(last.turn);
    });
    const playback = review.sample(room,clock,slowed);

    const state = watcher && !inspection ? playback.room : room;
    const now = watcher && !inspection ? playback.now : clock;
    visible = {state,now,playback};
    if (desk.modal.open && desk.page === 'scores' && scoreStamp !== scoreKey(state,now)) showScores();
    const leaving = !inspection && onlineDeparture(state,now);
    const freeView = !ownTurn && !held && !sending;
    const selected = freeView ? playback.view : null;
    const preferred = selected === 0 || selected === 1 ? selected :
      watcher && state.options.progress !== 'alternate' ? autoField(state,now) : state.seat;
    const field = state.turns?.[preferred] || state.lasts?.[preferred]?.until > now ?
      preferred : 1 - preferred;
    const tail = state.phase === 'ended' || state.options.progress === 'alternate' ? state.last : state.lasts?.[field];
    const last = inspection || (tail && (tail.until > now || leaving) ? tail : null);
    if (state.phase === 'ended' && !last) return finish();
    const turn = last?.turn || ownTurn || state.turns?.[field] || state.turn;
    if (!turn) return;
    const cfg = equipment(room.players[turn.seat].roster[turn.lane], turn.target);
    if (held && ownTurn && net.ready && !held.sentKai) {
      advanceStroke(ownTurn,now);
      const g = ownTurn.stroke;
      if (ownTurn.kaiAt != null || now - sentAt >= 100 && (held.events.length || held.settling || g.key || g.pose !== g.time)) flush(now);
    }
    if (held && ownTurn && net.ready && held.sentKai) {
      for (const [code, due] of keys) {
        let next = due;
        while (next <= now && next > now - 500) {
          keyStep(code);
          next += 1000 / 30;
        }
        keys.set(code, next <= now ? now + 1000 / 30 : next);
      }
      if (held.dirty && now - sentAt > 110) {
        net.send({ type: 'aim', id: ownTurn.id, at:now, ...ownTurn.aim });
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
    } else draw = turn === ownTurn ? sampleDraw(turn, cfg, now) : remoteDraw(turn, cfg, now);
    const { kind, feet, duration } = preparation(turn,state);
    if (turn.stroke && !last && turn.kaiAt == null) {
      draw.cue = drawCue(turn.stroke);
      draw.pace = paceCue(turn.stroke);
    }
    draw.inspecting = !!inspection;
    draw.playback = freeView && !inspection ? {...playback, watcher, camera, follow, slow, slowed} : null;
    draw.kind = kind;
    draw.sightEnabled = isEnteki(turn.target) && config().sightEnabled;
    // Both clients can reconstruct the handoff from an existing turn
    // stamp, including a reconnect. Respect a draw already in progress.
    if (!last && (turn.began == null || now < turn.began) && draw.t < duration) {
      draw.phase = 'prep';
      draw.age = draw.t;
      draw.duration = duration;
      draw.lineMove=fieldMove(state,turn,now);
      if (draw.t < feet) draw.opening = draw.t / feet;
      draw.formAge = turn.plan && !turn.skipped ? prepAge(turn.plan,now/1000) :
        Math.max(0,draw.t-feet)+(turn.skipped ? 0 : turn.overlap || 0);
    }
    if (draw.charge >= 99.5 && previousFrame?.charge < 99.5 && !last) world().audio.full();
    previousFrame = draw;
    // Start the guard on the first usable frame, not when the request
    // left this device. The response and painting can each take time.
    if (skippedAt?.turn === turn.id && draw.phase === 'breathe') skippedAt.shown ??= performance.now();
    desk.draw(state, turn, draw, now, net.ready, sending, !held && !last && !sending && ownTurn?.began != null);
    scene.render(state, turn, cfg, draw, now, timestamp, releases);
    sight.hidden = !(draw.sightEnabled && draw.phase === 'kai' && turn.controller === state.id);
    if (!sight.hidden) {
      const { viewport, camera } = world();
      alignSight(sight, viewport, camera, turn.aim, draw.sway);
    }
  }
  return { open, frame, get playing() { return playing; } };
}
