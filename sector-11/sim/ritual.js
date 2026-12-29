import { MECHANISM as M, REACH, horizontal } from './tuning.js';
import { reachable } from './placement.js';

const labels = {
  key: '古い鍵を拾う', gear: '歯車を拾う', shard: '封印の欠片を拾う',
  lever: '歯車をはめて巻き上げる', altar: '紋章をはめる', secret: '仕掛けを動かす',
  bell: '鐘の綱を引く', record: '手記を読む', sign: '調べる',
};
function action(q, state) {
  if (q.type === 'door') {
    if (q.locked) {
      if (q.lock === 'key') return state.key ? '解錠して開ける' : '古い鍵が必要だ';
      return '鎖が張られている';
    }
    return Math.abs(q.target) > 1 ? '扉を閉める' : '扉を開ける';
  }
  if (q.type === 'dial') return '石盤を回す　' + state.turns + ' / 3';
  return labels[q.type];
}
function unavailable(q, s) {
  if (q.type === 'door' && q.locked && (q.lock !== 'key' || !s.key)) return action(q, s);
  if (q.type === 'lever' && !s.gear) return '歯車が欠けている';
  if (q.type === 'altar' && s.found < 5) return '欠片があと' + (5 - s.found) + 'つ必要だ';
  if (q.type === 'dial' && !s.altar) return '祭壇の封印が残っている';
  if (q.type === 'bell' && s.bellWait > 0) return '鐘の余韻　' + Math.ceil(s.bellWait) + '秒';
  return '';
}

function mission(s, rooms) {
  s.objective = s.escape ? '聖堂から脱出する' : s.altar ? '地下の封印室で石盤を回す' :
    s.found === 5 ? '大聖堂の祭壇に紋章をはめる' : '封印の欠片を集める';
  if (s.level === 'nightmare' || s.level === 'hard') {
    s.hint = '';
    return;
  }
  const area = type => rooms.get(s.sites.find(q => q.type === type)?.room);
  if (s.escape) s.hint = '封印室の東の格子を抜け、地下通路の奥へ。';
  else if (s.altar) s.hint = '祭壇の跡から階段を下りる。石盤は三度回す。';
  else if (s.found === 5) s.hint = '五つの欠片を祭壇に戻す。';
  else if (!s.key) s.hint = (area('key') || '修道院') + 'に古い鍵が残されている。';
  else if (!s.gear) s.hint = (area('gear') || '鍵のかかった部屋') + 'で歯車を探す。';
  else if (!s.lever) s.hint = (area('lever') || '地下') + 'の巻き上げ機に歯車をはめる。';
  else {
    const rest = s.sites.filter(q => q.type === 'shard' && !q.taken);
    s.hint = s.level === 'easy' ? '残る欠片　' + rest.map(q => rooms.get(q.room)).join('、') :
      '鉄格子の向こうと、上下階の奥まで探す。';
  }
}

export function ritual(map, state, space, machine, emit, finish) {
  const { player: p, sites, doors } = state;
  const rooms = new Map(map.rooms.map(q => [q.id, q.name]));
  const exit = sites.find(q => q.type === 'exit');
  let target = null, hold = false, room = null;
  const doorPoint = {};

  function updateRoom(initial = false) {
    if (room === p.room || !rooms.has(p.room)) return;
    room = p.room;
    state.area = rooms.get(room);
    state.visited.add(room);
    state.exploration = Math.round(100 * state.visited.size / rooms.size);
    if (!initial) emit('area', { id: room, name: state.area });
  }
  updateRoom(true);
  mission(state, rooms);
  for (const d of doors) d.type = 'door';

  function focus(eye) {
    const sn = Math.sin(eye.yaw), c = Math.cos(eye.yaw);
    let best = Infinity;
    target = null;
    function score(point, item, ignore) {
      const x = point.x - eye.x, z = point.z - eye.z;
      const d2 = x * x + z * z;
      if (d2 > REACH.use ** 2 || Math.abs(point.y - eye.y) > 1.85) return;
      const u = x * sn - z * c;
      if (u < -0.04) return;
      const d = Math.sqrt(d2);
      const yaw = Math.abs(Math.atan2(x * c + z * sn, u));
      const pitch = Math.abs(Math.atan2(point.y - eye.y, d) - eye.pitch);
      // Nearby low stonework is still operable without precisely aiming
      // down at one's toes. Across a shelf or wall the reach test still fails.
      const close = Math.max(0, 1.3 - d);
      if (yaw > 0.45 + close * 0.58 || pitch > 0.9 + close * 0.55) return;
      const cost = yaw + pitch * 0.55 + d * 0.13 + (item.type === 'door' ? 0.05 : 0);
      if (cost >= best || !reachable(space, eye, point, undefined, ignore)) return;
      best = cost;
      target = item;
    }
    for (const q of sites) if (!q.taken && q.type !== 'exit') score(q, q);
    for (const d of doors) {
      const o = machine.body(d);
      if (Math.abs(eye.x - o.x) > 3.5 || Math.abs(eye.z - o.z) > 3.5) continue;
      doorPoint.y = d.y + Math.min(d.h * 0.5, 1.31);
      for (const u of [-0.72, 0, 0.72]) {
        doorPoint.x = o.x + u * o.u * o.c;
        doorPoint.z = o.z - u * o.u * o.s;
        score(doorPoint, d, o);
      }
    }
    if (!target) state.focus = null;
    else {
      const locked = unavailable(target, state);
      state.focus = {
        id: target.id, type: target.type, label: locked || action(target, state), available: !locked,
      };
    }
  }

  function turn(q) {
    if (state.turns >= 3 || state.time - state.turnAt < M.click) return;
    state.turnAt = state.time;
    state.turns++;
    emit('dial', q);
    if (state.turns < 3) return;
    state.escapeAt = state.time;
    state.escape = q.taken = true;
    machine.activate('dial');
    mission(state, rooms);
    emit('escape', q);
  }
  function act(kind, eye) {
    focus(eye);
    const q = target;
    if (!q) return;
    const blocked = unavailable(q, state);
    if (blocked) {
      const needs = q.type === 'door' ? q.lock : q.type === 'lever' ? 'gear' : null;
      emit('locked', { id: q.id, x: q.x, y: q.y, z: q.z, text: blocked, needs });
      return;
    }
    if (q.type === 'door') machine.request(q, p, kind);
    else if (q.type === 'dial') {
      hold = true;
      turn(q);
    } else {
      if (q.type === 'shard') {
        state.fragments.add(q.group);
        state.found = state.fragments.size;
      } else if (q.type === 'record') state.records.add(q.id);
      else if (q.type === 'key') state.key = true;
      else if (q.type === 'gear') state.gear = true;
      else if (q.type === 'lever') {
        state.lever = true;
        state.leverAt = state.time;
        machine.activate('lever');
      } else if (q.type === 'altar') {
        state.altar = true;
        state.altarAt = state.time;
        machine.activate('altar');
      } else if (q.type === 'bell') {
        state.bellAt = state.time;
        state.bellWait = M.bell;
      } else if (q.type === 'secret') machine.activate(q.id);
      q.taken = q.type !== 'bell' && q.type !== 'sign';
      mission(state, rooms);
      emit(q.type, q);
    }
    focus(eye);
  }
  function tick(input, eye) {
    updateRoom();
    state.bellWait = Math.max(0, state.bellAt + M.bell - state.time);
    focus(eye);
    if (hold && input.use && target?.type === 'dial') turn(target);
    else hold = false;
    if (state.escape && horizontal(exit, p) <= REACH.exit && reachable(space, eye, exit)) finish('escape');
  }
  return { act, tick, focus };
}
