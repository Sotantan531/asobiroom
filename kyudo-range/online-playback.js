import { TEMPO } from './flight.js?v=kyudo20261229';
import { sampleDraw } from './online-rules.js?v=kyudo20261229';

// An observer may resample only previously received state changes. This
// clock has no access to the connection, referee or future human inputs.
// Reuse immutable ledgers and rosters between motion-only samples.
export function playback() {
  const log = [];
  let position = null, speed = 1, last = 0, view = null;
  const live = () => { position = null; speed = 1; };
  function push(s) {
    const latest = log.at(-1);
    if (latest && latest.now > s.now) s = {...s,now:latest.now};
    log.push(s);
    while (log.length > 1200 || s.now - log[0].now > 180000) log.shift();
  }
  function sample(room, at, slowed = false) {
    const dt = Math.max(0, at - last);
    last = at;
    if (position == null || !log.length) return { room, now:at, view, speed, live:true };
    position = Math.max(log[0].now, position + dt * (slowed ? Math.min(1,speed) : speed));
    if (position >= at && speed >= 1) {
      live();
      return { room, now:at, view, speed, live:true };
    }
    position = Math.min(position,at);
    const s = log.findLast(entry=>entry.now<=position);
    return {room:s || log[0], now:position, view, speed, live:false};
  }
  function action(op,value,now) {
    if (op === 'field') view = value === '' ? null : +value;
    if (op === 'live') return live();
    if (op === 'pace') {
      if (position == null && +value > 1) return;
      position ??= now;
      speed = +value;
    }
    if (op === 'pause') {
      position ??= now;
      speed = speed ? 0 : 1;
    }
    if (op === 'prev' || op === 'next') {
      const cursor = position ?? now;
      // Seek between the actual pre-release cues. The two fields can
      // release milliseconds apart, even in the same snapshot. Their
      // arrival order need not match the timestamps on the arrows.
      let cue;
      for (const entry of log) {
        for (const shot of entry.lasts || [entry.last]) {
          if (!shot || (view != null && view !== 2 && shot.turn.seat !== view)) continue;
          const at = Math.max(log[0].now, shot.at - 300);
          if (op === 'prev' ? at < cursor && (cue == null || at > cue)
                            : at > cursor && (cue == null || at < cue)) cue = at;
        }
      }
      if (cue != null) position = cue;
      else if (op === 'prev' && log.length) position = log[0].now;
      else live();
      last = now;
    }
  }
  return { push, sample, action, live, reset() { log.length = 0; view = null; live(); } };
}

// Both results are authoritative at release, but a scorebook opened while
// arrows are travelling may only display impacts up to the viewer's clock.
export function visibleScores(room, now) {
  let state = room;
  for (const shot of room.lasts || []) {
    if (!shot || now >= shot.at + shot.shot.contactTime*1000) continue;
    if (state === room) state = structuredClone(room);
    const {kind,no,seat,lane} = shot.turn;
    const matches = r => r.kind === kind && r.no === no;
    const r = matches(state.round) ? state.round : state.history.find(matches);
    if (!r) continue;
    if (r.rows[seat][lane].pop()) r.hits[seat]--;
    r.points[seat] -= r.scores[seat][lane].pop();
    r.impacts[seat][lane].pop();
    r.count[seat]--;
    r.cursor--;
    if (r.measures) {
      r.measures[seat] = null;
      r.distances[seat] = null;
    }
    // Move onto a shoot-off only once both fields' arrows have landed.
    state.round = r;
    state.turns[seat] = shot.turn;
    state.history = state.history.filter(round => !matches(round));
  }
  return state;
}

// Estimate up to one packet interval of the visible movement. Never
// advance kai, release or the authoritative hand on behalf of the player.
export function remoteDraw(turn,cfg,now) {
  const state = sampleDraw(turn,cfg,now);
  const g = turn.stroke;
  if (!g || turn.kaiAt != null || now <= g.stamp) return state;
  const dt = Math.min(.11,(now - g.stamp)/1000);
  const moving = g.keyboard && g.part < 3 && g.key === g.part + 1;
  const desired = g.time + (moving ? dt : 0);
  const pose = g.pose + Math.max(-dt*1.65,Math.min(dt*1.65,desired-g.pose));
  state.phase = pose < TEMPO.uchi ? 'uchi' : 'hiki';
  state.age = state.phase === 'uchi' ? pose : Math.min(TEMPO.hiki,pose-TEMPO.uchi);
  return state;
}
