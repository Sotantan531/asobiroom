import assert from 'node:assert/strict';
import { DT, LEVELS, DASH, PLAYER, STATUE, REACH, distance, horizontal } from '../../../sector-11/sim/tuning.js';
import { createSpace } from '../../../sector-11/sim/space.js';
import { connects, heightAt } from '../../../sector-11/sim/terrain.js';
import { clearGesture, separated } from '../../../sector-11/sim/bodies.js';
import { doorShape, gateShape, grilleShapes, alignGrille } from '../../../sector-11/sim/shapes.js';
import { createVision } from '../../../sector-11/sim/vision.js';

// This monitor is outside the actual controller and stateless as far as the
// game is concerned. The strict pass independently rechecks the last frozen
// silhouette against the final camera, door and gate positions for a tick.
export function monitor(map, sim, geometry, strict = false, aspect = 16/9) {
  const s = sim.state;
  const doors = s.doors.map(q => doorShape(q));
  const gates = s.gates.map(q => gateShape(q));
  const bars = s.gates.map(grilleShapes);
  const world = createSpace(map, [...doors, ...gates, ...bars.flat()]);
  const view = strict ? createVision(world, geometry) : null;
  const prior = s.hunters.map(h => ({ ...h }));
  const player = { ...s.player };
  const stats = {
    freeze: 0, visible: 0, reverseGaze: 0, closest: Infinity, closeTicks: 0,
    roles: new Set(), phases: new Set(), poses: new Set(), materials: new Set(), hunterRooms: new Set(),
    travel: [0,0,0], distance: 0, overStride: 0, jumps: [], targetSwitches: 0,
    sameRoomTicks: 0, threeRoomsTicks: 0, verticalTicks: 0, opposingTicks: 0,
    packTicks: 0, fileTicks: 0, longestPack: 0, longestFile: 0, nearestPair: Infinity,
    playerStairs: 0, hunterStairs: 0, seenFromAbove: 0, seenFromBelow: 0, oldImageChecks: 0,
    allAtExit: 0, longestWait: 0, longestJam: 0,
    trainTicks: 0, longestTrain: 0, fileSegments: [],
  };
  const stamp = h => [s.tick, h.id, h.x, h.y, h.z, h.room].join(',');
  const chest = a => ({x:a.x, y:a.y+1.25, z:a.z});
  const exit = s.sites.find(q=>q.type==='exit');
  let pack = 0, file = 0, jam = 0, train = 0;
  const wait = [0,0,0];
  function inspectStep(a, b, profile) {
    const from = world.surfaces[a.floor], to = world.surfaces[b.floor];
    const height = heightAt(to, b.x, b.z, profile.r);
    if (Math.abs(height - b.y) > 1e-5 || !Number.isFinite(height) ||
        !connects(from, to, a.y, b.y, horizontal(a, b)))
      assert.fail('discontinuous ground ' + stamp(a) + ' -> ' + stamp(b));
    if (to.kind !== 'floor' && from.id !== to.id)
      stats[profile === PLAYER ? 'playerStairs' : 'hunterStairs']++;
    if (strict && horizontal(a,b) > 0 && world.hit(chest(a),chest(b),true))
      assert.fail('crossed solid ' + stamp(a) + ' -> ' + stamp(b));
  }
  // Quantify clustering with positions, independently of the chosen roles.
  // A file means all three are close in height, no more than 10 m apart,
  // and the third lies within 70 cm of the line through the farthest two.
  // Separate a geometric alignment from tailing one another. In a
  // corner or on stairs, counting three stopped bodies as a queue gives
  // the wrong explanation for a long file. Require every heading to
  // follow the file's long axis within 40 degrees, in the same direction.
  function procession(span) {
    const [a,b,c] = s.hunters;
    const [u,v] = horizontal(a,b) === span ? [a,b] : horizontal(b,c) === span ? [b,c] : [c,a];
    const sign = (u.x-prior[u.id].x)*(v.x-u.x)+(u.z-prior[u.id].z)*(v.z-u.z) > 0 ? 1 : -1;
    return s.hunters.every((h,i) => {
      const before=prior[i], d=horizontal(h,before);
      if (d <= 0.2 * DT || h.frozen) return false;
      return sign*((h.x-before.x)*(v.x-u.x)+(h.z-before.z)*(v.z-u.z)) >
        d*span*Math.cos(40*Math.PI/180);
    });
  }
  function spread(p) {
    const [a,b,c] = s.hunters;
    if (a.room === b.room && a.room === c.room) stats.sameRoomTicks++;
    if (a.room !== b.room && a.room !== c.room && b.room !== c.room) stats.threeRoomsTicks++;
    const dy = Math.max(a.y,b.y,c.y) - Math.min(a.y,b.y,c.y);
    if (dy >= 3) stats.verticalTicks++;
    const ab = horizontal(a,b), bc = horizontal(b,c), ca = horizontal(c,a);
    const span = Math.max(ab,bc,ca);
    const area2 = Math.abs((b.x-a.x)*(c.z-a.z) - (b.z-a.z)*(c.x-a.x));
    if (dy < 1.5 && span <= 4) {
      stats.packTicks++;
      stats.longestPack = Math.max(stats.longestPack, ++pack);
    } else pack = 0;
    if (dy < 1.5 && span <= 10 && area2 < 0.7*span) {
      stats.fileTicks++;
      stats.longestFile = Math.max(stats.longestFile, ++file);
      if (file===1) stats.fileSegments.push({tick:s.tick, ticks:0, fixed:0, moving:0, rooms:new Set()});
      const segment=stats.fileSegments.at(-1);
      segment.ticks++;
      for (const h of s.hunters) segment.rooms.add(h.room);
      if (s.hunters.some(h=>h.frozen)) segment.fixed++;
      if (procession(span)) {
        segment.moving++;
        stats.trainTicks++;
        stats.longestTrain = Math.max(stats.longestTrain, ++train);
      } else train=0;
    } else train = file = 0;
    if (s.escape && s.hunters.every(h=>distance(h,exit)<3.5)) stats.allAtExit++;
    for(let i=0;i<3;i++) {
      const h=s.hunters[i];
      if(h.mode==='hunt' && !h.frozen && h.speed<.02) {
        stats.longestWait=Math.max(stats.longestWait,++wait[i]);
      } else wait[i]=0;
    }
    if (wait.every(t=>t>0)) stats.longestJam=Math.max(stats.longestJam,++jam);
    else jam=0;
    // Require two *unobstructed* directions at least 120 degrees apart.
    for (let i=0;i<2;i++) for (let j=i+1;j<3;j++) {
      const u = s.hunters[i], v = s.hunters[j];
      if (distance(u,p)>10 || distance(v,p)>10 ||
          Math.abs(u.y-p.y)>1.5 || Math.abs(v.y-p.y)>1.5) continue;
      const dot = (u.x-p.x)*(v.x-p.x) + (u.z-p.z)*(v.z-p.z);
      if (dot <= -0.5*horizontal(u,p)*horizontal(v,p) &&
          !world.hit(chest(p),chest(u)) && !world.hit(chest(p),chest(v))) {
        stats.opposingTicks++;
        return;
      }
    }
  }
  function check() {
    assert.equal(s.hunters.length, 3);
    s.doors.forEach((d,i) => doorShape(d,d.angle,doors[i]));
    s.gates.forEach((g,i) => {
      const o = gateShape(g,g.progress,gates[i]);
      alignGrille(bars[i],o);
    });
    const p = s.player;
    inspectStep(player,p,PLAYER);
    spread(p);
    if (world.collision(p.x, p.y, p.z, PLAYER)) assert.fail('player collision ' + stamp(p));
    assert(horizontal(p, player) <= DASH * DT + 1e-5, 'player tick displacement ' + stamp(p));
    stats.distance += horizontal(p, player);
    stats.materials.add(p.material);
    if (s.outcome === 'caught') {
      assert(s.hunters.includes(s.killer), 'capture needs a real, present statue');
      assert(distance(p, s.killer) < REACH.attack, 'capture outside attack range');
      if (s.killer.frozen) assert(distance(p, s.killer) < REACH.contact, 'frozen attack');
      assert(!world.hit(chest(s.killer),chest(p),true),'capture through gate or wall');
    }
    if (!s.outcome) assert.equal(new Set(s.hunters.map(h=>h.role)).size,3,'duplicate roles');
    if (view) view.setCamera(sim.camera(aspect),aspect);
    for (let i = 0; i < 3; i++) {
      const h = s.hunters[i], before = prior[i], moved = distance(h, before), gap = distance(h,p);
      inspectStep(before,h,STATUE);
      if (h.frozen && !before.frozen) stats.freeze++;
      if (h.visible) stats.visible++;
      stats.closest = Math.min(stats.closest, gap);
      if (gap < 5) stats.closeTicks++;
      stats.roles.add(h.role);
      stats.phases.add(h.mode);
      stats.poses.add(h.pose);
      stats.hunterRooms.add(h.room);
      stats.travel[i] += moved;
      if (s.tick > 1 && before.role !== h.role) stats.targetSwitches++;
      if (moved > LEVELS[s.level].far * DT + 1e-5) {
        stats.overStride++;
        if (stats.jumps.length < 5) stats.jumps.push([stamp(h), moved, before.y]);
      }
      const changed = moved || h.yaw !== before.yaw || h.pose !== before.pose || h.expression !== before.expression;
      if (view && changed && !before.visible) stats.oldImageChecks++;
      if (before.visible || (changed && view?.visible(before))) {
        if (!before.visible) stats.reverseGaze++;
        assert.equal(moved, 0, 'moved under observation ' + stamp(h));
        assert.equal(h.yaw, before.yaw);
        assert.equal(h.pose, before.pose);
        assert.equal(h.expression, before.expression);
      }
      if (h.visible) {
        assert(h.frozen);
        assert.equal(h.speed,0);
        if (p.y-h.y >= 3) stats.seenFromAbove++;
        if (h.y-p.y >= 3) stats.seenFromBelow++;
      } else if (!s.outcome && view?.visible(h)) assert.fail('passed first visibility ' + stamp(h));
      if (world.collision(h.x, h.y, h.z, STATUE) || !clearGesture(world,h))
        assert.fail('statue collision ' + stamp(h));
      for (let j = 0; j < i; j++) {
        stats.nearestPair = Math.min(stats.nearestPair,distance(s.hunters[j],h));
        if (!separated(s.hunters[j], h)) assert.fail('body overlap ' + stamp(h));
      }
      Object.assign(before, h);
    }
    Object.assign(player, p);
  }
  function summary() {
    const seconds = n => Number((n*DT).toFixed(2));
    return {
      nearestPair: Number(stats.nearestPair.toFixed(4)), changes: stats.targetSwitches,
      sameRoom: seconds(stats.sameRoomTicks), threeRooms: seconds(stats.threeRoomsTicks),
      vertical: seconds(stats.verticalTicks), opposing: seconds(stats.opposingTicks),
      pack: seconds(stats.packTicks), longestPack: seconds(stats.longestPack),
      file: seconds(stats.fileTicks), longestFile: seconds(stats.longestFile),
      movingFile: seconds(stats.trainTicks), longestMovingFile: seconds(stats.longestTrain),
      playerStairs: stats.playerStairs, hunterStairs: stats.hunterStairs,
      allAtExit: seconds(stats.allAtExit), longestWait: seconds(stats.longestWait), longestJam: seconds(stats.longestJam),
      seenFromAbove: stats.seenFromAbove, seenFromBelow: stats.seenFromBelow, oldImageChecks: stats.oldImageChecks,
    };
  }
  return { check, stats, summary };
}
