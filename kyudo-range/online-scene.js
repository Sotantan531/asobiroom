import { arrowKind } from './yatsugae.js?v=kyudo20261227';
import { positionOnLine } from './footwork.js?v=kyudo20261227';
import { vec, smooth } from './engine.js?v=kyudo20261227';
import { TARGET, TSUNOMI, COLLEGE_PRESETS, flightAt, equipmentStats } from './flight.js?v=kyudo20261227';
import { dress, poseOther } from './archers.js?v=kyudo20261227';
import { FORWARD, LENGTH } from './gear.js?v=kyudo20261227';
import { shootingForm } from './form.js?v=kyudo20261227';
import { intoDraw } from './lens.js?v=kyudo20261227';
import { poseShooter } from './shooter.js?v=kyudo20261227';
import { sampleDraw, isEnteki } from './online-rules.js?v=kyudo20261227';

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

export function onlineScene(world) {
  const quiet = matchMedia('(prefers-reduced-motion: reduce)').matches;
  let current, previous, flight, arrow, formation, hidden, field;
  const dir = vec();
  const pos = vec();

  function enter(target) {
    const { scene, range, gear, boardStations, windSock } = world();
    const far = isEnteki(target);
    windSock.visible = !far;
    range.switchTo(far ? 'enteki' : 'shrine');
    current = previous = formation = null;
    hidden = [...boardStations.map((station) => station.g), ...scene.children.filter((o) => o.userData.boardBatch)]
      .filter((o) => o.visible);
    for (const object of hidden) object.visible = false;
    gear.spareArrow.visible = false;
    for (const a of [...gear.arrowPool, ...gear.npcPool]) a.visible = false;
  }

  function leave() {
    const { gear } = world();
    gear.spareArrow.visible = false;
    for (const a of [...gear.arrowPool, ...gear.npcPool]) a.visible = false;
    for (const object of hidden || []) object.visible = true;
    current = previous = formation = hidden = arrow = flight = null;
  }

  function startTurn(w, room, turn, cfg, opening) {
    const { range, actors, gear, laneX, audio } = w;
    current = turn.id;
    flight = null;
    // The outdoor field has one firing position and one butt. Bring forward
    // only the scheduled archer, even when the roster contains six people.
    const far = isEnteki(turn.target);
    const common = far || turn.kind === 'enkin';
    field = common ? 0 : turn.seat;
    const line = room.players[turn.seat].roster.filter((p) => p.gender === turn.gender);
    const opposite = room.players[1 - turn.seat].roster.filter((p) => p.gender === turn.gender);
    const dual = !common && opposite.length === line.length;
    const lanes = line.length;
    const fields = dual ? 3 : 1 << field;
    const x = laneX(turn.slot, field, cfg.mode, lanes);
    TARGET.x = x;
    const key = [turn.kind, turn.no, turn.gender, lanes, far ? turn.id : 0].join('/');
    if (formation?.key !== key) {
      gear.spareArrow.visible = false;
      for (const a of [...gear.arrowPool, ...gear.npcPool]) a.visible = false;
    }
    formation = { x, fields, lanes, key };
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
      actor.online = actor.field < 2 && !!(fields & (1 << actor.field)) && actor.lane < lanes && (!far || actor.lane === turn.slot);
      if (!actor.online) continue;
      actor.g.position.set(laneX(actor.lane, actor.field, cfg.mode, lanes), 0, 0);
      actor.g.rotation.y = 0;
      const other = roster[actor.lane];
      dress(actor, other, () => outfit(other));
      const lane = room.players[seat].roster.indexOf(other);
      actor.wait = { phase: 'waiting', kind: arrowKind(round.rows[seat][lane].length, round.arrows) };
    }
    arrow = (turn.seat ? gear.npcPool : gear.arrowPool)[(turn.arrow - 1) * lanes + turn.slot];
    arrow.otoya = arrowKind(turn.arrow - 1, round.arrows) === 'otoya';
    arrow.visible = true;
    if (opening != null) audio.step();
  }

  function advanceArrow(w, last, clock, age, cfg) {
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
        if (age < 0.5) w.audio.hit(cfg, hit);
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
    if (current !== turn.id) startTurn(w, room, turn, cfg, frame.opening);
    const { x } = formation;
    const dt = previous == null ? 1 / 60 : Math.max(0, Math.min(0.25, (now - previous) / 1000));
    previous = now;
    const clock = Math.max(0, (now - turn.at) / 1000);
    const own = room.seat === turn.seat;
    const blend = !own ? 0 : phase === 'flight' && !last.early ? 1 : intoDraw(phase, age);
    const inspect = phase === 'aftermath' && age < (isEnteki(turn.target) ? 1.15 : 0.55);
    const hide = inspect || (phase === 'flight' && !last.early && clock - flight?.releasedAt > 0.1);
    const leaving = phase === 'exit';
    const closeUp = phase === 'prep' && frame.opening == null;
    actors.human.g.visible = gear.bow.visible = !hide && !leaving;
    if (last && !flight) {
      const d = sampleDraw(turn, cfg, last.at);
      const pose = shootingForm(cfg, d.phase, d.age, x, 0, turn.aim, d.sway, turn.wind, d.charge);
      flight = shiftFlight(last, pose, x, cfg);
      if (phase === 'flight') audio.release(cfg, Math.max(0.3, Math.sqrt(last.shot.speed / equipmentStats(cfg).speed)), last.verdict.perfect);
    }
    const formAge = frame.formAge ?? age;
    const pose = last ? flight.form : shootingForm(cfg, phase, formAge, x, 0, turn.aim, frame.sway, turn.wind, frame.charge);
    if (leaving) gear.spareArrow.visible = false;
    const shown = !leaving && poseShooter({ kind: frame.kind, human: actors.human, gear, pose, phase, age: formAge, clock, blend, flight, quiet, step: frame.opening });
    if (last) advanceArrow(w, last, clock, age, cfg);
    else {
      arrow.position.copy(shown.nock);
      arrow.quaternion.setFromUnitVectors(FORWARD, shown.dir);
    }
    for (const actor of actors.lineup) {
      const featured = actor.field === field && actor.lane === turn.slot;
      actor.g.visible = actor.online && (leaving || !featured) &&
        !closeUp && !hide && blend < 0.83;
      if (!actor.g.visible) continue;
      const motion = leaving ? { phase, progress: frame.progress } :
        frame.opening != null ? { ...actor.wait, phase: 'enter', step: frame.opening } : actor.wait;
      if (leaving) positionOnLine(actor, motion, w.laneX(actor.lane, actor.field, cfg.mode, formation.lanes), 0);
      poseOther(actor, now / 1000, motion);
    }
    const impact = inspect ? flight.rest?.tip ?? flight.shot.contact : null;
    const watch = !own && !last;
    w.compose({
      nocking: closeUp ? { kind: frame.kind, t: formAge } : null,
      dt, mode: cfg.mode, state: phase, age, procession: leaving ? frame : null, x, height: 0, viewX: x, width: viewport.w,
      screenHeight: viewport.h, flight, impact, spectator: watch ? 'focus' : null,
      slot: { x }, blend, quiet, aimAngle: viewport.zoom, tray: 0, equipment: cfg,
    });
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
