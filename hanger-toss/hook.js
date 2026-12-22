// All distances and angles are in metres and radians. Distinguish a
// single brush from a supported return or a stable rest. Work entirely
// in the simulation clock, including when the frame rate drops.
export function hookTests(CANNON, ROD, HOOK, hookPoints) {
  // Measure the finite rod segment relative to the hook center in world coordinates.
  // Unlike a plane intersection, this remains valid even when the hanger twists
  // sideways, swings through horizontal, or the rod is nearly parallel to its face.
  // The opening is the chord joining the two physical tips of the C-shaped hook.
  const mouthA = hookPoints[0],
    mouthB = hookPoints[hookPoints.length - 1];
  const gapX = mouthB[0] - mouthA[0],
    gapY = mouthB[1] - mouthA[1],
    gapLength = Math.hypot(gapX, gapY);
  const v = new CANNON.Vec3(),
    w = new CANNON.Vec3(),
    axisTemp = new CANNON.Vec3();
  const localHook = new CANNON.Vec3(HOOK.x, HOOK.y, 0),
    unitX = new CANNON.Vec3(1, 0, 0),
    upAxis = new CANNON.Vec3(0, 1, 0);
  const wire = hookPoints.map((p) => new CANNON.Vec3(...p));
  function hookState(body) {
    const center = body.pointToWorldFrame(localHook, v);
    const closestX = Math.max(ROD.x - ROD.half, Math.min(ROD.x + ROD.half, center.x));
    const dist = Math.hypot(center.x - closestX, center.y - ROD.y, center.z - ROD.z);
    const base = body.pointToLocalFrame(axisTemp.set(closestX, ROD.y, ROD.z), w);
    const axis = body.vectorToLocalFrame(unitX, axisTemp);
    const offset =
      Math.abs(axis.z) > 0.18
        ? Math.max(ROD.x - ROD.half - closestX, Math.min(ROD.x + ROD.half - closestX, -base.z / axis.z))
        : 0;
    const x = base.x + axis.x * offset,
      y = base.y + axis.y * offset,
      z = base.z + axis.z * offset;
    const depth = (gapX * (y - mouthA[1]) - gapY * (x - mouthA[0])) / gapLength;
    const radial = Math.hypot(x - HOOK.x, y - HOOK.y);
    const deep = depth > 0.01 && radial <= HOOK.r - HOOK.wire - ROD.r + 0.016 && Math.abs(z) < 0.035;
    return {
      dx: center.x - closestX,
      dy: center.y - ROD.y,
      dz: center.z - ROD.z,
      dist,
      deep,
      depth,
      radial,
      axisZ: Math.abs(axis.z),
      rodX: closestX + offset,
    };
  }
  // Detect the actual change from continuous rotation to a pendulum return.
  // No forecast world, no full-swing wait, no blanket exclusion at the rod ends.
  const HANG_ENTRY = HOOK.r - HOOK.wire - ROD.r + 0.012,
    HANG_CONTACT_GRACE = 0.2;
  // A detached hook is a miss only when its entire metal hook has fallen
  // clearly below the bottom of the bar, not merely when contact is lost.
  const HANG_DROP_MARGIN = 0.025;
  function hookHighestY(body) {
    const up = body.vectorToLocalFrame(upAxis, axisTemp);
    let high = 0.085 * up.y; // base of the metal neck
    for (const p of hookPoints) high = Math.max(high, up.x * p[0] + up.y * p[1] + up.z * p[2]);
    return body.position.y + high + HOOK.wire;
  }
  function hookClearlyBelowRod(body) {
    return hookHighestY(body) < ROD.y - ROD.r - HANG_DROP_MARGIN;
  }
  // Physical hook geometry supplements transient solver contacts.
  function hookGeometry(body, g) {
    let barGap = Infinity,
      postGap = Infinity;
    for (const local of wire) {
      const p = body.pointToWorldFrame(local, v);
      const x = Math.max(ROD.x - ROD.half, Math.min(ROD.x + ROD.half, p.x));
      barGap = Math.min(barGap, Math.hypot(p.x - x, p.y - ROD.y, p.z - ROD.z));
      for (const end of [ROD.x - ROD.half, ROD.x + ROD.half]) {
        const y = Math.max(ROD.y - 0.3, Math.min(ROD.y, p.y));
        postGap = Math.min(postGap, Math.hypot(p.x - end, p.y - y, p.z - ROD.z));
      }
    }
    const nearBar = barGap <= ROD.r + HOOK.wire + 0.014,
      nearPost = postGap <= 0.019 + HOOK.wire + 0.014;
    const below = body.position.y < ROD.y - 0.045,
      enclosed = g.dist <= HOOK.r + 0.023 && g.depth > -0.012;
    return {
      nearBar,
      nearPost,
      below,
      enclosed,
      geometric: below && ((nearBar && enclosed) || (nearPost && g.dist < 0.12)),
    };
  }
  const RETURN_VERIFY = 0.45,
    REST_VERIFY = 0.32,
    SWING_HALVES = 1,
    SWING_GAP = 0.24,
    REST_POS = 0.023,
    REST_ANGLE = 0.17;
  function swingPhase(b, g, dt, evidence) {
    const body = b.body,
      p = body.position,
      v = body.velocity,
      av = body.angularVelocity,
      q = body.quaternion;
    const down = ROD.y - p.y,
      z = p.z - ROD.z,
      r2 = down * down + z * z,
      theta = Math.atan2(z, down),
      rate = r2 > 0.002 ? (down * v.z + z * v.y) / r2 : 0;
    const t =
      b.swing ||
      (b.swing = { dir: 0, peak: null, anchor: null, halves: 0, secure: 0, bad: 0, rest: 0, restAnchor: null, restGap: 0 });
    const seated = evidence.seated && !b.hitFloor,
      holding = evidence.holding && !b.hitFloor;
    const speed = Math.hypot(v.x - ROD.vx, v.y, v.z),
      spin = Math.hypot(av.x, av.y, av.z);
    const plausibleRest = holding && speed < 0.35 && spin < 2.8;
    if (plausibleRest) {
      t.restGap = 0;
      if (!t.restAnchor) t.restAnchor = { x: p.x - ROD.x, y: p.y, z: p.z, qx: q.x, qy: q.y, qz: q.z, qw: q.w };
      const r = t.restAnchor,
        travel = Math.hypot(p.x - ROD.x - r.x, p.y - r.y, p.z - r.z),
        dot = Math.abs(q.x * r.qx + q.y * r.qy + q.z * r.qz + q.w * r.qw),
        angle = 2 * Math.acos(Math.min(1, dot));
      if (travel > REST_POS || angle > REST_ANGLE) {
        t.rest = 0;
        t.restAnchor = null;
      } else t.rest += dt;
    } else {
      t.restGap += dt;
      if (speed >= 0.35 || spin >= 2.8 || t.restGap > 0.1) {
        t.rest = 0;
        t.restAnchor = null;
      }
    }
    if (holding && t.rest >= REST_VERIFY) return true;
    function resetSwing() {
      t.dir = 0;
      t.peak = null;
      t.anchor = null;
      t.halves = 0;
      t.secure = 0;
    }
    if (Math.abs(theta) > 1.75 || r2 < 0.002) {
      resetSwing();
      t.bad = 0;
      return false;
    }
    t.bad = seated ? 0 : t.bad + dt;
    if (t.bad > SWING_GAP) {
      resetSwing();
      return false;
    }
    // A fast pass over the bar can look like a catch. Require the bar to
    // stay inside the hook through a real turn, then check support again.
    // Time spent spinning over the top or outside the hook never counts.
    t.secure = g.deep && !b.hitFloor ? t.secure + dt : 0;
    if (!t.dir) {
      if (seated && Math.abs(rate) > 0.16) {
        t.dir = Math.sign(rate);
        t.peak = { theta, age: b.age };
      }
      return false;
    }
    if (t.dir * (theta - t.peak.theta) > 0) t.peak = { theta, age: b.age };
    const reversed = t.dir * rate < -0.12 && t.dir * (t.peak.theta - theta) > 0.012;
    if (reversed && seated) {
      const turn = { ...t.peak, dir: t.dir };
      if (t.anchor) {
        const duration = turn.age - t.anchor.age,
          amplitude = Math.abs(turn.theta - t.anchor.theta);
        if (turn.dir !== t.anchor.dir && duration >= 0.09 && duration <= 2.5 && amplitude >= 0.028) t.halves++;
        else t.halves = 0;
      }
      t.anchor = turn;
      t.dir = -t.dir;
      t.peak = { theta, age: b.age };
    }
    // A full half-swing still confirms a sideways catch at the very end
    // of the rod, where a deep section through the hook is intermittent.
    return (
      seated && holding && evidence.supportRecent &&
      (t.halves >= SWING_HALVES || (t.anchor !== null && t.secure >= RETURN_VERIFY))
    );
  }

  function catchProgress(b) {
    const t = b.swing;
    if (!t) return 0;
    return Math.min(1, Math.max(t.rest / REST_VERIFY, Math.min(0.9, t.secure / RETURN_VERIFY), t.anchor ? 0.5 : 0));
  }

  return {
    hookState,
    hookClearlyBelowRod,
    hookGeometry,
    swingPhase,
    catchProgress,
    RETURN_VERIFY,
    HANG_CONTACT_GRACE,
    HANG_ENTRY,
    SWING_HALVES,
    REST_VERIFY,
  };
}
