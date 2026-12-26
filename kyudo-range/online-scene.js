import { arrowKind, prepTime } from './yatsugae.js?v=kyudo20261227';
import { positionOnLine, entekiYaw } from './footwork.js?v=kyudo20261227';
import { vec, smooth } from './engine.js?v=kyudo20261227';
import { TARGET, TARGETS, TSUNOMI, COLLEGE_PRESETS, flightAt, equipmentStats } from './flight.js?v=kyudo20261227';
import { dress, poseOther } from './archers.js?v=kyudo20261227';
import { FORWARD, LENGTH } from './gear.js?v=kyudo20261227';
import { shootingForm } from './form.js?v=kyudo20261227';
import { remoteDraw } from './online-playback.js?v=kyudo20261227';
import { watchCamera } from './viewing.js?v=kyudo20261227';
import { intoDraw } from './lens.js?v=kyudo20261227';
import { poseShooter } from './shooter.js?v=kyudo20261227';
import { entekiLaneX, entekiTargetX } from './targets.js?v=kyudo20261227';
import { dropArrow } from './shitsu.js?v=kyudo20261227';
import { sampleDraw, isEnteki, equipment } from './online-rules.js?v=kyudo20261227';

function outfit(person) {
  const preset = COLLEGE_PRESETS[person.college] || { top: '#f0eee5', hakama: '#171c23', inner: '#20252b' };
  return {
    ...preset, patch: person.patch,
    ...(person.customUniform ? { top: person.uniformTop, hakama: person.uniformHakama, inner: person.uniformInner, skin: false } : {}),
  };
}

// Server coordinates are relative to its canonical lane. Move the whole
// trajectory to the current field without recomputing a client-side hit.
function shiftFlight(last, pose, x, cfg) {
  const s = last.shot;
  if (last.verdict.fault) return {fault:true,form:pose,releasedAt:(last.at-last.turn.at)/1000,verdict:last.verdict};
  const move = (p) => ({ ...p, x: p.x + x - last.targetX });
  const shot = { ...s, origin: move(s.origin), impact: move(s.impact), contact: move(s.contact), target: move(s.target) };
  const { charge, perfect } = last.verdict;
  return {
    shot, form: pose, age: 0, releasedAt: (last.at - last.turn.at) / 1000,
    early: last.early, clean: perfect, verdict: last.verdict,
    turn: Math.PI * TSUNOMI[cfg.tsunomi].turn * (0.8 + 0.4 * cfg.torque) *
      (0.18 + 0.82 * charge / 100) * (last.early ? 0.16 : 1),
    snap: 0.19 - 0.09 * charge / 100,
  };
}

export async function reviewArrow(room, last) {
  if (!last || last.verdict.fault) return;
  const t = last.turn;
  const person = room.players[t.seat].roster[t.lane];
  const cfg = equipment(person, t.target);
  const d = sampleDraw(t, cfg, last.at);
  const relativeX = t.shooterX == null ? 0 : t.targetX - t.shooterX;
  const pose = shootingForm(cfg,d.phase,d.age,0,0,t.aim,d.sway,t.wind,d.charge,relativeX);
  const frozen = shiftFlight(last,pose,relativeX,cfg);
  const { reviewForm } = await import('./shot-studio.js?v=kyudo20261227');
  reviewForm(cfg,outfit(person),{...frozen,kind:arrowKind(t.arrow-1,t.arrows),kai:d.kai});
}

function audioGear(cfg, last) {
  const radius = TARGETS[last.turn.target].radius;
  return {...cfg,pan:last.turn.seat ? -.48 : .48, contactTime:last.shot.contactTime,
    rim:!last.shot.ground && Math.abs(last.shot.error - radius) <= .0045};
}

export function onlineScene(world) {
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let current, previous, flight, arrow, formation, hidden, field;
  let roof;
  const dir = vec();
  const pos = vec();

  function enter(target) {
    const { scene, range, gear, boardStations, windSock } = world();
    const far = isEnteki(target);
    windSock.visible = !far;
    range.switchTo(far ? 'enteki' : 'shrine');
    roof = range.stages[far ? 'enteki' : 'shrine']?.userData.roof;
    current = previous = formation = null;
    hidden = [...boardStations.map((station) => station.g), ...scene.children.filter((o) => o.userData.boardBatch)]
      .filter((o) => o.visible);
    for (const object of hidden) object.visible = false;
    gear.spareArrow.visible = false;
    for (const a of [...gear.arrowPool, ...gear.npcPool]) a.visible = false;
  }

  function leave() {
    if (roof) roof.visible = true;
    const { gear, actors } = world();
    actors.human.g.rotation.y = 0;
    for (const actor of actors.lineup) actor.g.rotation.y = 0;
    gear.spareArrow.visible = false;
    for (const a of [...gear.arrowPool, ...gear.npcPool]) a.visible = false;
    for (const object of hidden || []) object.visible = true;
    current = previous = formation = hidden = arrow = flight = null;
  }

  // Each field may be on a different roster, arrow or draw. Use two
  // visual clocks, never the leading shooter's stage as a remote clock.
  const atLane = (w, lane, f, mode, count, common) => mode === 'enteki'
    ? entekiLaneX(lane,f,count,!common) : w.laneX(lane,f,mode,count);
  const fieldTurn = (room, f, now) => room.lasts?.[f]?.until > now ? room.lasts[f].turn : room.turns?.[f];
  const poolArrow = (gear,t,count) => (t.seat ? gear.npcPool : gear.arrowPool)[((t.arrow-1)%4) * count + t.slot];

  function startTurn(w, room, turn, cfg, opening, now) {
    const { range, actors, gear, audio } = w;
    current = turn.id;
    flight = null;
    const far = isEnteki(turn.target);
    const common = far && room.options.lanes === 1 || turn.kind === 'enkin';
    field = common ? 0 : turn.seat;
    const line = room.players[turn.seat].roster.filter(p => far || p.gender === turn.gender);
    const otherGender = fieldTurn(room,1-turn.seat,now)?.gender ?? turn.gender;
    const opposite = room.players[1-turn.seat].roster.filter(p => far || p.gender === otherGender);
    const lanes = common ? 1 : Math.max(line.length,opposite.length);
    const fields = common ? 1 : 3;
    const x = atLane(w,turn.slot,field,cfg.mode,lanes,common);
    const targetX = far ? entekiTargetX(field,lanes,!common) : x;
    TARGET.x = targetX;
    const key = [turn.kind,turn.no,turn.stand,far ? '' : turn.gender,lanes,far ? '' : otherGender].join('/');
    if (formation?.key !== key || previous > now) {
      gear.spareArrow.visible = false;
      for (const a of [...gear.arrowPool, ...gear.npcPool]) a.visible = false;
    }
    formation = { line:line.length >= opposite.length ? line : opposite, x, targetX, yaw:entekiYaw(x,targetX), fields, lanes, key, common, otherGender };
    gear.set(cfg);
    range.reset(turn.target);
    range.update(fields, common ? 0 : -1, 0, lanes);
    const person = line[turn.slot];
    actors.human.g.position.set(x, 0, 0);
    dress(actors.human, person, () => outfit(person));
    const round = room.round.kind === turn.kind && room.round.no === turn.no ? room.round : room.history.at(-1);
    for (const actor of actors.lineup) {
      const seat = actor.field === field ? turn.seat : 1 - turn.seat;
      const roster = actor.field === field ? line : opposite;
      actor.online = actor.field < 2 && !!(fields & (1 << actor.field)) && actor.lane < roster.length;
      if (!actor.online) continue;
      actor.g.position.set(atLane(w,actor.lane,actor.field,cfg.mode,lanes,common), 0, 0);
      actor.g.rotation.y = far ? entekiYaw(actor.g.position.x,entekiTargetX(actor.field,lanes,!common)) : 0;
      const other = roster[actor.lane];
      dress(actor, other, () => outfit(other));
      const lane = room.players[seat].roster.indexOf(other);
      actor.wait = { phase:'waiting', kind:arrowKind(round.rows[seat][lane].length, round.arrows), lane };
    }
    arrow = poolArrow(gear,turn,lanes);
    arrow.otoya = arrowKind(turn.arrow - 1, round.arrows) === 'otoya';
    arrow.visible = true;
    if (opening != null) audio.step();
  }

  function motionFor(actor, room, now, opening) {
    const seat = actor.field;
    const t = fieldTurn(room,seat,now);
    const previous = room.lasts?.[seat];
    if (t && t.lane === actor.wait.lane && t.gender === actor.person.gender) {
      const kind = arrowKind(t.arrow-1,t.arrows);
      if (previous?.turn.id === t.id) {
        const since = Math.max(0,(now-previous.at)/1000);
        if (previous.verdict.fault) return {phase:'done'};
        return {phase:since > 1.1 ? 'lower' : 'zanshin', since, progress:Math.min(1,since-1.1), shot:previous.shot, kind};
      }
      const time = Math.max(0,(now-t.at)/1000) + (t.overlap || 0);
      if ((t.began == null || t.began > now) && !t.skipped && time < prepTime(kind))
        return { phase:'prep', age:time, kind };
      const cfg = equipment(actor.person,t.target);
      const d = remoteDraw(t,cfg,now);
      if (d.phase === 'prep') return {phase:'breathe',kind};
      return {phase:d.phase, age:d.age, sway:d.sway, kind};
    }
    if (t?.next?.lane === actor.wait.lane) {
      const kind = arrowKind(t.next.arrow-1,t.arrows);
      const next = room.turns?.[seat];
      const limit = next?.lane === actor.wait.lane ? next.overlap || 0 : 13;
      const age = Math.min(limit, (now - t.at)/1000 - 1.3);
      if (age > 0) return {phase:'prep',kind,age};
    }
    if (opening != null && actor.field === field) return {...actor.wait,phase:'enter',step:opening};
    const count = room.round.rows[seat][actor.wait.lane].length;
    const kind = arrowKind(count,room.round.arrows);
    if (kind === 'empty') return {phase:'done'};
    return {phase:'waiting',kind};
  }

  function otherFlight(w,room,turn,now,previous,muted) {
    if (formation.common || room.options.progress === 'alternate') return;
    const seat = 1-turn.seat, last = room.lasts?.[seat];
    if (!last || last.verdict.fault || last.until < now || last.at > now) return;
    const t = last.turn;
    if (!muted && previous != null && now > previous && now - previous < 550) {
      const cfg = audioGear(equipment(room.players[seat].roster[t.lane], t.target),last);
      const contact = last.at + 1000 * last.shot.contactTime;
      if (previous < last.at) w.audio.release(cfg, .75, false);
      if (previous < contact && now >= contact) w.audio.hit(cfg, last.verdict.hit);
    }
    const a = poolArrow(w.gear,t,formation.lanes);
    const age = (now-last.at)/1000;
    const point = flightAt(last.shot,Math.min(age,last.shot.contactTime));
    const x = isEnteki(t.target) ? entekiTargetX(seat,formation.lanes,true)
      : atLane(w,t.slot,seat,'shrine',formation.lanes,false);
    dir.set(point.vx,point.vy,point.vz).normalize();
    pos.set(point.x+x-last.targetX,point.y,point.z);
    a.visible = true;
    a.otoya = arrowKind(t.arrow-1,t.arrows)==='otoya';
    a.position.copy(pos).addScaledVector(dir,-LENGTH);
    a.quaternion.setFromUnitVectors(FORWARD,dir);
  }

  function advanceArrow(w, last, clock, age, cfg, muted) {
    const { shot, early, form } = flight;
    const t = flight.age = Math.max(0, Math.min(shot.contactTime, clock - flight.releasedAt));
    const point = flightAt(shot, t);
    pos.set(point.x, point.y, point.z);
    dir.set(point.vx, point.vy, point.vz).normalize();
    if (early && t < 0.136) {
      const ease = 1 - smooth(t / 0.136);
      pos.x += (form.origin.x - shot.origin.x) * ease;
      pos.y += (form.origin.y - shot.origin.y) * ease;
      pos.z += (form.origin.z - shot.origin.z) * ease;
      dir.lerp(form.dir, ease).normalize();
    }
    if (t >= shot.contactTime) {
      if (!flight.rest) {
        const hit = last.verdict.hit;
        const tip = hit ? w.range.stick(pos.clone(), dir, last.turn.target)
          : shot.ground ? pos.clone() : w.range.backstop(pos.clone(), dir);
        flight.rest = { tip };
        if (!muted && age < 0.5) w.audio.hit(audioGear(cfg,last), hit);
      }
      if (!flight.rest.tip) {
        arrow.visible = false;
        return;
      }
      pos.copy(flight.rest.tip);
      if (!quiet) {
        dir.x += Math.sin(81 * age) * Math.exp(-10 * age) * 0.026;
        dir.y += Math.sin(97 * age) * Math.exp(-13 * age) * 0.017;
        dir.normalize();
      }
    }
    arrow.position.copy(pos).addScaledVector(dir, -LENGTH);
    arrow.quaternion.setFromUnitVectors(FORWARD, dir);
  }

  function render(room, turn, cfg, frame, now, timestamp) {
    const w = world();
    const { actors, gear, viewport, camera, windSock, range, audio } = w;
    const { phase, age, last } = frame;
    w.sizeBuffers();
    const opposite = fieldTurn(room,1-turn.seat,now);
    if (current !== turn.id || previous > now || opposite && formation.otherGender !== opposite.gender) {
      startTurn(w,room,turn,cfg,frame.opening,now);
    }
    const { x, targetX, yaw } = formation;
    const dt = previous == null ? 1 / 60 : Math.max(0, Math.min(0.25, (now - previous) / 1000));
    const lastFrame = previous;
    previous = now;
    const clock = Math.max(0, (now - turn.at) / 1000);
    const own = room.id === turn.controller;
    const wide = !!frame.playback && (frame.playback.view === 2 || frame.playback.camera !== 'auto' || !!frame.playback.follow);
    if (roof) roof.visible = !wide;
    const quietPlayback = frame.playback?.speed > 2;
    const blend = !own ? 0 : phase === 'flight' && !last.early ? 1 : intoDraw(phase, age);
    const inspect = !wide && !last?.verdict.fault && phase === 'aftermath' && age < (isEnteki(turn.target) ? 1.15 : 0.55);
    const hide = inspect || (!wide && phase === 'flight' && !last.early && clock - flight?.releasedAt > 0.1);
    const leaving = phase === 'exit';
    const closeUp = !wide && phase === 'prep' && frame.opening == null;
    actors.human.g.visible = gear.bow.visible = !hide && !leaving;
    if (last && !flight) {
      const d = sampleDraw(turn, cfg, last.at);
      const pose = shootingForm(cfg, d.phase, d.age, x, 0, turn.aim, d.sway, turn.wind, d.charge, targetX);
      flight = shiftFlight(last, pose, targetX, cfg);
      if (!quietPlayback && phase === 'flight') audio.release(audioGear(cfg,last), Math.max(0.3, Math.sqrt(last.shot.speed / equipmentStats(cfg).speed)), last.verdict.perfect);
    }
    const formAge = frame.formAge ?? age;
    const pose = last ? flight.form : shootingForm(cfg, phase, formAge, x, 0, turn.aim, frame.sway, turn.wind, frame.charge, targetX);
    if (leaving) gear.spareArrow.visible = false;
    const shown = !leaving && poseShooter({ kind: frame.kind, yaw, human: actors.human, gear, pose, phase, age: formAge, clock, blend, flight, quiet, step: frame.opening });
    if (last?.verdict.fault) dropArrow(arrow,flight.form,Math.max(0,clock-flight.releasedAt));
    else if (last) advanceArrow(w, last, clock, age, cfg, quietPlayback);
    else {
      arrow.position.copy(shown.nock);
      arrow.quaternion.setFromUnitVectors(FORWARD, shown.dir);
    }
    for (const actor of actors.lineup) {
      const featured = actor.field === field && actor.lane === turn.slot;
      actor.g.visible = actor.online && (leaving || !featured) &&
        !closeUp && !hide && blend < 0.83;
      if (!actor.g.visible) continue;
      const motion = leaving ? {phase,progress:frame.progress} : motionFor(actor,room,now,frame.opening);
      if (leaving) {
        const laneX = atLane(w,actor.lane,actor.field,cfg.mode,formation.lanes,formation.common);
        const angle = cfg.mode === 'enteki' ? entekiYaw(laneX,entekiTargetX(actor.field,formation.lanes,!formation.common)) : 0;
        positionOnLine(actor,motion,laneX,0,angle);
      }
      poseOther(actor, now / 1000, motion);
    }
    otherFlight(w,room,turn,now,lastFrame,quietPlayback);
    const impact = inspect ? flight.rest?.tip ?? flight.shot.contact : null;
    const watch = !own && !last;
    w.compose({
      nocking: closeUp ? { kind: frame.kind, t: formAge } : null,
      dt, mode: cfg.mode, state: phase, age, procession: leaving ? frame : null, x, targetX, height: 0, viewX: x, width: viewport.w,
      screenHeight: viewport.h, flight, impact, spectator: wide ? 'whole' : watch ? 'focus' : null,
      slot: { x }, blend, quiet, aimAngle: viewport.zoom, tray: 0, equipment: cfg,
    });
    if (wide && !leaving) {
      const {follow,view} = frame.playback;
      const mode = cfg.mode;
      const lane = (i,f) => mode === 'enteki' && ['target','path'].includes(cameraMode)
        ? entekiTargetX(f,formation.lanes,!formation.common)
        : atLane(w,i,formation.common ? 0 : f,mode,formation.lanes,formation.common);
      const actor = { field, lane:turn.slot, livePhase:phase, handL:actors.human.handL, handR:actors.human.handR, g:actors.human.g };
      const full = { mode, teams:[{members:formation.line}] };
      const cameraMode = view === 2 ? 'wide' : frame.playback.camera;
      const picked = follow && actors.lineup.find(o=>o.online && o.field+'-'+o.wait.lane === follow);
      const selected = picked ? picked.field+'-'+picked.lane : field+'-'+turn.slot;
      const flights = phase === 'flight' ? [{field,lane:turn.slot,arrow}] : [];
      watchCamera(camera,full,[actor],[actor,...actors.lineup],now/1000,{...viewport,tray:0},lane,0,flights,false,
        {camera:cameraMode,selected});
    }
    windSock.rotation.y = turn.wind < 0 ? Math.PI : 0;
    windSock.children[1].rotation.y = Math.sin(now * 0.004) * Math.min(0.2, Math.abs(turn.wind) * 0.1);
    range.air(now / 1000, turn.wind, w.software || quiet || blend > 0.63 || hide, camera);
    actors.sync(camera);
    gear.sync();
    audio.ambience(turn.wind, phase, frame.kai);
    if (w.paintWorld(timestamp / 1000) !== false) {
      w.ink.draw(camera, phase, age, flight, impact);
      w.measureRate(timestamp);
    }
  }
  return { enter, leave, render };
}
