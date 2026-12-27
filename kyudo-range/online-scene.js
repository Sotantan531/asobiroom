import { arrowKind, prepTime, intervalMotion } from './interval.js?v=kyudo20261227';
import { nextPlan, readyPlan, fieldMove, turnAngle } from './online-interval.js?v=kyudo20261227';
import { positionOnLine, entekiYaw } from './footwork.js?v=kyudo20261227';
import { vec, smooth } from './engine.js?v=kyudo20261227';
import { TARGET, TARGETS, COLLEGE_PRESETS, flightAt, equipmentStats } from './flight.js?v=kyudo20261227';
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
    turn:turnAngle(last,cfg),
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
  reviewForm(cfg,outfit(person),{...frozen,kind:arrowKind(t.arrow-1,t.arrows),row:t.arrow-1,goal:t.arrows,priorTurn:t.plan?.priorTurn,kai:d.kai});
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
  const standOf = t => t.stand + '/' + (isEnteki(t.target) ? '' : t.gender);
  const contacts = new WeakMap();

  // Reuse the exact contact calculation for the featured shooter, the
  // other field and previously seen arrows restored by a spectator seek.
  // A near target can move when the number of archers in a line changes.
  function contact(w,last,x) {
    const old = contacts.get(last);
    if (old?.x === x) return old;
    const point = last.shot.contact;
    dir.set(point.vx,point.vy,point.vz).normalize();
    const p = vec(point.x+x-last.targetX,point.y,point.z);
    const tip = last.verdict.hit ? w.range.stick(p,dir,last.turn.target)
      : last.shot.ground ? p : w.range.backstop(p,dir);
    const rest = {x,tip};
    contacts.set(last,rest);
    return rest;
  }
  function targetAt(w,t) {
    const seat = formation.common ? 0 : t.seat;
    return isEnteki(t.target) ? entekiTargetX(seat,formation.lanes,!formation.common)
      : atLane(w,t.slot,seat,'shrine',formation.lanes,formation.common);
  }
  function fieldArrow(w,room,last,now) {
    const t = last.turn;
    const a = poolArrow(w.gear,t,formation.lanes);
    const age = (now-last.at)/1000;
    const x = targetAt(w,t);
    if (age >= last.shot.contactTime) {
      const {tip} = contact(w,last,x);
      if (!tip) { a.visible = false; return; }
      pos.copy(tip);
      const point = last.shot.contact;
      dir.set(point.vx,point.vy,point.vz).normalize();
    } else {
      const point = flightAt(last.shot,age);
      dir.set(point.vx,point.vy,point.vz).normalize();
      pos.set(point.x+x-last.targetX,point.y,point.z);
    }
    a.visible = true;
    a.otoya = arrowKind(t.arrow-1,t.arrows)==='otoya';
    w.gear.equip(a,room.players[t.seat].roster[t.lane]);
    a.position.copy(pos).addScaledVector(dir,-LENGTH);
    a.quaternion.setFromUnitVectors(FORWARD,dir);
  }

  function startTurn(w, room, turn, cfg, opening, now, releases, muted) {
    const { range, actors, gear, audio } = w;
    // A handoff can occur on the very frame the preceding shaft
    // arrived. Resolve its final contact before binding the next arrow.
    if(flight && !flight.rest && !flight.fault && previous!=null && now>=previous){
      const prior=room.lasts?.find(last=>last?.turn.id===current);
      if(prior && now>=prior.until)
        advanceArrow(w,prior,flight.releasedAt+flight.shot.contactTime+.001,0,
          equipment(room.players[prior.turn.seat].roster[prior.turn.lane],prior.turn.target),muted);
    }
    current = turn.id;
    flight = null;
    const far = isEnteki(turn.target);
    const common = far && room.options.lanes === 1 || turn.kind === 'enkin';
    field = common ? 0 : turn.seat;
    const line = room.players[turn.seat].roster.filter(p => far || p.gender === turn.gender);
    const otherGender = fieldTurn(room,1-turn.seat,now)?.gender ?? room.lasts?.[1-turn.seat]?.turn.gender ?? turn.gender;
    const opposite = room.players[1-turn.seat].roster.filter(p => far || p.gender === otherGender);
    const lanes = common ? 1 : Math.max(line.length,opposite.length);
    const fields = common ? 1 : 3;
    const x = atLane(w,turn.slot,field,cfg.mode,lanes,common);
    const targetX = far ? entekiTargetX(field,lanes,!common) : x;
    TARGET.x = targetX;
    const stands = [0,1].map(i=>{
      const t=turn.seat===i ? turn : fieldTurn(room,i,now) ?? room.lasts?.[i]?.turn;
      return t && standOf(t);
    });
    formation = { line:line.length >= opposite.length ? line : opposite, x, targetX,
      yaw:entekiYaw(x,targetX),fields,lanes,stands,common };
    gear.set(cfg);
    range.reset(turn.target);
    range.update(fields, common ? 0 : -1, 0, lanes);
    const person = line[turn.slot];
    actors.human.g.position.set(x, 0, 0);
    dress(actors.human, person, () => outfit(person));
    const round = room.round.kind === turn.kind && room.round.no === turn.no ? room.round : room.history.at(-1);
    // Clear unshot shafts left at the former camera's hand. Only rebuild
    // arrows known to this snapshot, never those from the viewer's future.
    gear.spareArrow.visible = false;
    for (const a of gear.arrowPool) a.visible = false;
    for (const a of gear.npcPool) a.visible = false;
    for (const last of releases.values()) {
      const t=last.turn;
      if (t.id !== current && t.kind === turn.kind && t.no === turn.no &&
          stands[t.seat] === standOf(t) && round.rows[t.seat][t.lane].length >= t.arrow &&
          now >= last.at + last.shot.contactTime*1000) fieldArrow(w,room,last,now);
    }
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
    gear.equip(arrow,cfg);
    arrow.otoya = arrowKind(turn.arrow - 1, round.arrows) === 'otoya';
    arrow.visible = true;
    if (opening != null) audio.step();
  }

  function motionFor(actor,room,now,opening) {
    const seat=actor.field,lane=actor.wait.lane;
    const t=fieldTurn(room,seat,now);
    const move=fieldMove(room,t,now);
    if(move)return {row:t.arrow-1,goal:t.arrows,kind:arrowKind(t.arrow-1,t.arrows),...move};
    const last=room.lasts?.[seat];
    const old=last?.turn;
    const since=last ? (now-last.at)/1000 : Infinity;
    if(old?.lane===lane && since>=0 && since<2.1) {
      const row=old.arrow-1,goal=old.arrows,kind=arrowKind(row,goal);
      if(last.verdict.fault)return {phase:'done',row,goal,kind:'empty'};
      return {row,goal,phase:since>1.05?'lower':'zanshin',since,progress:Math.max(0,(since-1.05)/1.05),
        turn:turnAngle(last,actor.person),shot:last.shot,kind};
    }
    if(t && t.lane===lane && (isEnteki(t.target)||t.gender===actor.person.gender)) {
      const row=t.arrow-1,goal=t.arrows,kind=arrowKind(row,goal);
      if(old?.id===t.id)return {phase:'done',row:row+1,goal,kind:'empty'};
      const time=Math.max(0,(now-t.at)/1000)+(t.overlap||0);
      if((t.began==null || t.began>now) && !t.skipped){
        if(t.plan && now/1000<t.plan.breath)return intervalMotion(t.plan,now/1000);
        if(!t.plan && time<prepTime(kind))return {phase:'prep',age:time,row,goal,kind};
      }
      const d=remoteDraw(t,equipment(actor.person,t.target),now);
      return {phase:d.phase==='prep'?'breathe':d.phase,age:d.age,sway:d.sway,row,goal,kind};
    }
    const row=room.round.rows[seat][lane].length,goal=room.round.arrows;
    const kind=arrowKind(row,goal);
    if(opening!=null && actor.field===field)return {phase:'enter',step:opening,row,goal,kind};
    if(row>=goal)return {phase:'done',kind:'empty',row,goal};
    if(t && (room.round.kind!==t.kind||room.round.no!==t.no||room.lines?.[seat] && room.lines[seat].stand!==t.stand))
      return {phase:'done',kind:'empty',row:t.arrows,goal:t.arrows};
    const plan=nextPlan(room,t,lane)||readyPlan(room,seat,lane,row);
    if(plan)return intervalMotion(plan,now/1000);
    return {phase:'waiting',row,goal,kind:row&&row%4===0?'empty':kind};
  }
  function otherFlight(w,room,turn,now,previous,muted) {
    if (formation.common || room.options.progress === 'alternate') return;
    const seat = 1-turn.seat, last = room.lasts?.[seat];
    if (!last || last.verdict.fault || last.until < now && previous>=last.until || last.at > now) return;
    const t = last.turn;
    if (t.kind!==turn.kind || t.no!==turn.no || standOf(t)!==formation.stands[seat]) return;
    if (!muted && previous != null && now > previous && now - previous < 550) {
      const cfg = audioGear(equipment(room.players[seat].roster[t.lane], t.target),last);
      const contact = last.at + 1000 * last.shot.contactTime;
      if (previous < last.at) w.audio.release(cfg, .75, false);
      if (previous < contact && now >= contact) w.audio.hit(cfg, last.verdict.hit);
    }
    fieldArrow(w,room,last,now);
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
        flight.rest = contact(w,last,shot.target.x);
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

  function render(room, turn, cfg, frame, now, timestamp, releases) {
    const w = world();
    const { actors, gear, viewport, camera, windSock, range, audio } = w;
    const { phase, age, last } = frame;
    w.sizeBuffers();
    const opposite = fieldTurn(room,1-turn.seat,now);
    const quietPlayback = frame.playback?.speed > 2;
    if (current !== turn.id || previous > now || opposite && formation.stands[opposite.seat] !== standOf(opposite)) {
      startTurn(w,room,turn,cfg,frame.opening,now,releases,quietPlayback);
    }
    const { x, targetX, yaw } = formation;
    const dt = previous == null ? 1 / 60 : Math.max(0, Math.min(0.25, (now - previous) / 1000));
    const lastFrame = previous;
    previous = now;
    const clock = Math.max(0, (now - turn.at) / 1000);
    const own = room.id === turn.controller;
    const wide = !!frame.playback && (frame.playback.view === 2 || frame.playback.camera !== 'auto' || !!frame.playback.follow);
    if (roof) roof.visible = !wide;
    const blend = !own ? 0 : phase === 'flight' && !last.early ? 1 : intoDraw(phase, age);
    const inspect = !wide && !last?.verdict.fault && phase === 'aftermath' &&
      (own ? frame.inspecting : age < (isEnteki(turn.target) ? 1.15 : 0.55));
    const hide = inspect || (!wide && phase === 'flight' && !last.early && clock - flight?.releasedAt > 0.1);
    const leaving = phase === 'exit';
    const moving = frame.lineMove;
    const closeUp = !wide && phase === 'prep' && frame.opening == null && !moving;
    actors.human.g.visible = gear.bow.visible = !hide && !leaving && !moving;
    if (last && !flight) {
      const d = sampleDraw(turn, cfg, last.at);
      const pose = shootingForm(cfg, d.phase, d.age, x, 0, turn.aim, d.sway, turn.wind, d.charge, targetX);
      flight = shiftFlight(last, pose, targetX, cfg);
      if (!quietPlayback && phase === 'flight') audio.release(audioGear(cfg,last), Math.max(0.3, Math.sqrt(last.shot.speed / equipmentStats(cfg).speed)), last.verdict.perfect);
    }
    const formAge = frame.formAge ?? age;
    const pose = last ? flight.form : shootingForm(cfg, phase, formAge, x, 0, turn.aim, frame.sway, turn.wind, frame.charge, targetX);
    if (leaving || moving) gear.spareArrow.visible = false;
    const shown = !leaving && !moving && poseShooter({ kind: frame.kind, row:turn.arrow-1,goal:turn.arrows,priorTurn:turn.plan?.priorTurn,yaw, human: actors.human, gear, pose, phase, age: formAge, clock, blend, flight, quiet, step: frame.opening });
    if (last?.verdict.fault) dropArrow(arrow,flight.form,Math.max(0,clock-flight.releasedAt));
    else if (last) advanceArrow(w, last, clock, age, cfg, quietPlayback);
    else if(moving)arrow.visible=false;
    else {
      arrow.visible=true;
      arrow.position.copy(shown.nock);
      arrow.quaternion.setFromUnitVectors(FORWARD, shown.dir);
    }
    for (const actor of actors.lineup) {
      const featured = actor.field === field && actor.lane === turn.slot;
      actor.g.visible = actor.online && (leaving || moving || !featured) &&
        !closeUp && !hide && blend < 0.83;
      if (!actor.g.visible) continue;
      const motion = leaving ? {phase,progress:frame.progress,row:turn.arrows,goal:turn.arrows,kind:'empty'} :
        motionFor(actor,room,now,frame.opening);
      const laneX = atLane(w,actor.lane,actor.field,cfg.mode,formation.lanes,formation.common);
      const angle = cfg.mode === 'enteki' ? entekiYaw(laneX,entekiTargetX(actor.field,formation.lanes,!formation.common)) : 0;
      positionOnLine(actor,motion,laneX,0,angle);
      poseOther(actor, now / 1000, motion);
    }
    otherFlight(w,room,turn,now,lastFrame,quietPlayback);
    const impact = inspect ? flight.rest?.tip ?? flight.shot.contact : null;
    const watch = !own && !last;
    w.compose({
      nocking: closeUp ? { kind: frame.kind, t: formAge } : null,
      dt, mode: cfg.mode, state: phase, age, procession: leaving ? frame : moving, x, targetX, height: 0, viewX: x, width: viewport.w,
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
      let selected = picked ? picked.field+'-'+picked.lane : field+'-'+turn.slot;
      let targetShot;
      if (cameraMode === 'target') {
        // The new team's turn can begin on the very contact tick. Keep
        // looking at the old target until a new release or change of stand.
        const seat = view === 0 || view === 1 ? view : turn.seat;
        const prior = room.lasts?.[seat], t = prior?.turn;
        if (t && !prior.verdict.fault && t.kind===turn.kind && t.no===turn.no &&
            standOf(t)===formation.stands[seat] && (!follow || follow===seat+'-'+t.lane)) {
          selected = (formation.common ? 0 : seat)+'-'+t.slot;
          if (now >= prior.at + prior.shot.contactTime*1000) {
            const x = targetAt(w,t);
            targetShot = { target:{...prior.shot.target,x}, ground:prior.shot.ground,
              contact:{...prior.shot.contact, x:prior.shot.contact.x + x - prior.targetX} };
          }
        }
      }
      const flights = phase === 'flight' ? [{field,lane:turn.slot,arrow}] : [];
      watchCamera(camera,full,[actor],[actor,...actors.lineup],now/1000,{...viewport,tray:0},lane,0,flights,false,
        {camera:cameraMode,selected,contact:targetShot});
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
