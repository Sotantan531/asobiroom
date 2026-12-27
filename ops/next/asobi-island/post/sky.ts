import * as T from 'three';
import type { Board } from '../view/board';
import { v, up, TAU, Finish as F, clamp } from '../world/mesh';
import { Kit, group, hoop, arc, letter, ivory, gold, teal, navy, red } from './sculpt';
import { type District, flight, centre, shadow, target, hz } from './flight.mjs';
import { counters } from './colours';
import { craft } from './craft';

type Run = ReturnType<typeof flight>;
type Ring = Run['route']['gates'][number];
// Distances in the logical chart are travelled by arclength along the spine.
// Camera and plane share a level frame so a gust never rolls the horizon.
const tracks = [
  [
    [-71, 12, -13],
    [-59, 12, 23],
    [-36, 13, 34],
    [0, 15, 37],
    [30, 13.8, 29],
    [54, 17.4, 6],
    [46, 25.9, -12],
    [29, 33.2, -19],
  ],
  [
    [66, 16, -6],
    [43, 21, -4],
    [19, 24, 4],
    [-19, 25, 5],
    [-43, 27.1, -7],
    [-48, 28.3, -33],
    [-36, 31, -52],
    [-14, 41, -57],
  ],
  [
    [-64, 23, 23],
    [-46, 30.4, -7],
    [-22, 36.3, -18],
    [5, 36.8, -20],
    [30, 36, -28],
    [39, 36, -47],
    [20, 41, -63],
    [-13, 47, -59],
    [-24, 44, -39],
  ],
] as const;

class Itinerary {
  private curve: T.CatmullRomCurve3;
  private ray = v();
  private side = v();
  private back = v();
  private basis = new T.Matrix4();
  slope = 0;
  constructor(
    id: District,
    private length: number,
  ) {
    this.curve = new T.CatmullRomCurve3(
      tracks[id].map(([x, y, z]) => v(x, y, z)),
      false,
      'centripetal',
    );
    this.curve.arcLengthDivisions = 310;
  }
  at(item: T.Object3D, s: number, x = 0, y = 0) {
    const u = clamp(s / this.length, 0, 1);
    this.curve.getPointAt(u, item.position);
    this.curve.getTangentAt(u, this.ray);
    this.slope = this.ray.y / Math.max(0.001, Math.hypot(this.ray.x, this.ray.z));
    this.ray.y = 0;
    this.ray.normalize();
    this.side.crossVectors(this.ray, up);
    item.position.addScaledVector(this.side, x);
    item.position.y += y;
    this.basis.makeBasis(this.side, up, this.back.copy(this.ray).negate());
    item.quaternion.setFromRotationMatrix(this.basis);
    return item;
  }
}

function hoopModel(kit: Kit) {
  const rim = group(kit.root, 'Delivery ring');
  kit.sculpt(
    rim,
    'Rope and chevrons',
    (c) => {
      hoop(c, v(), 1.07, 0.108, navy, 32);
      for (let i = 0; i < 10; i++) {
        const a = (i * TAU) / 10;
        arc(c, v(0, 0, 0.058), 1.092, a, a + TAU / 10, 0.091, i % 2 === 0 ? red : ivory, 5);
        if (i % 2 === 0) {
          const x = Math.cos(a + 0.314),
            y = Math.sin(a + 0.314);
          c.badge(v(x * 1.094, y * 1.094, 0.155), 0.061, 0.026, ivory, 4);
        }
      }
      for (const s of [-1, 1]) {
        c.sheet(
          v(1.11 * s, 0.274),
          v(1.066 * s, 0.059),
          v(1.46 * s, 0.061, 0.058),
          v(1.63 * s, 0.219, 0.155),
          red,
          F.Canvas,
        );
        c.sheet(
          v(1.06 * s, 0),
          v(1.05 * s, -0.155),
          v(1.36 * s, -0.187, 0.012),
          v(1.51 * s, -0.043, 0.123),
          gold,
          F.Canvas,
        );
      }
    },
    kit.foil,
  );
  const light = kit.own(new T.MeshBasicMaterial({ toneMapped: false, side: T.DoubleSide }));
  const glow = kit.sculpt(
    rim,
    'Next ring',
    (c) => {
      hoop(c, v(0, 0, 0.064), 0.977, 0.048, 0xffffff, 33);
      for (const s of [-1, 1]) c.badge(v(0, 1.271 * s, 0.041), 0.18, 0.052, 0xffffff, 4);
    },
    light,
  );
  const aim = group(rim, 'Wax seal');
  kit.sculpt(
    aim,
    'Perfect target',
    (c) => {
      hoop(c, v(), 0.452, 0.018, 0xffdc43, 26);
      letter(c, v(), 0.524, red);
    },
    kit.lamp,
  );
  return (
    course: Itinerary,
    mark: Ring | undefined,
    time: number,
    next: boolean,
    motion: boolean,
    quality: number,
  ) => {
    rim.visible = !!mark;
    if (!mark) return;
    const p = centre(mark, time);
    course.at(rim, mark.at, p.x, p.y);
    rim.scale.setScalar(mark.radius);
    aim.visible = glow.visible = next;
    if (next) light.color.setHex(quality <= 0.46 ? 0xffe146 : quality <= 1 ? 0x6dffba : 0xffecd6);
    aim.rotation.z = motion ? 0.081 * Math.sin(time * 2.06) : 0;
  };
}

function sparkle(kit: Kit) {
  const splash = group(kit.root, 'Seal imprint');
  kit.sculpt(
    splash,
    'Flying confetti',
    (c) => {
      for (let i = 0; i < 11; i++) {
        const a = (i * TAU) / 11;
        c.badge(
          v(Math.cos(a) * 1.09, Math.sin(a) * 1.09, 0.056 * Math.cos(5 * a)),
          0.096 + 0.043 * Math.sin(a * 9),
          0.034,
          i % 3 === 2 ? ivory : gold,
          4,
          a,
        );
      }
    },
    kit.lamp,
  );
  return (run: Run, course: Itinerary, motion: boolean) => {
    const last = run.last;
    const age = last ? (run.tick - last.tick) / hz : 2;
    splash.visible = !!last && last.value !== 'miss' && motion && age < 0.412;
    if (!splash.visible || !last) return;
    const gate = run.route.gates[last.id];
    const p = centre(gate, last.tick / hz);
    course.at(splash, last.at, p.x, p.y);
    splash.scale.setScalar(gate.radius * (0.63 + 2.03 * age));
    splash.rotateZ(age * 1.426);
  };
}

// The board owns terrain, weather and time-of-day lighting. This layer
// contains three ring batches, two planes, one camera and no render targets.
export class Sky {
  private readonly kit = new Kit();
  private readonly camera = new T.PerspectiveCamera(55, 1, 0.08, 520);
  private readonly plane: ReturnType<typeof craft>;
  private readonly echo?: ReturnType<typeof craft>;
  private readonly course: Itinerary;
  private readonly rings = [hoopModel(this.kit), hoopModel(this.kit), hoopModel(this.kit)];
  private readonly celebration = sparkle(this.kit);
  private readonly origin = new T.Object3D();
  private readonly bend = new T.Object3D();
  private readonly alignment = v();
  private readonly look = v();
  private readonly ray = v();
  private readonly side = v();
  private readonly bankLight = new T.DirectionalLight(0xfff4d0, 1.57);
  constructor(
    private board: Board,
    private route: Run['route'],
    private trace: number[] | null,
    private finish = 0,
  ) {
    this.course = new Itinerary(route.area, route.length);
    this.plane = craft(this.kit, this.kit.root, counters[route.area].cloth);
    if (trace) this.echo = craft(this.kit, this.kit.root, teal, true);
    this.kit.root.add(this.bankLight, this.bankLight.target);
    board.scene.add(this.kit.root);
  }
  paint(dt: number, run: Run, motion: boolean) {
    const { board, camera, route, course, plane, echo, trace, origin, ray, side } = this;
    const time = run.tick / hz;
    const { at, x, y, pitch, bank } = run;
    course.at(origin, at);
    const pitchHere = course.slope;
    ray.set(0, 0, -1).applyQuaternion(origin.quaternion);
    // Aim into a bend. The approaching ring should agree with the dial
    // even when the island turns sharply or the next marker is uphill.
    // Ease in over the first few metres so there is no cut on crossing.
    const gate = route.gates[run.gate];
    const next = gate ? gate.at - at : route.length - at;
    const approach = at - (route.gates[run.gate - 1]?.at ?? 0);
    const blend = run.gate ? T.MathUtils.smoothstep(approach, 0, 4.2) : 1;
    // Keep sight of the far side of each turn. A tangent-only heading on
    // crossing could put the next marker outside a narrow phone screen.
    const ahead = T.MathUtils.lerp(10.4, Math.max(10.4, next), blend);
    const lead = Math.min(route.length, at + ahead);
    const aim = this.alignment.subVectors(course.at(this.bend, lead).position, origin.position);
    const slope = aim.y / Math.max(0.001, Math.hypot(aim.x, aim.z));
    aim.y = 0;
    aim.normalize();
    if (lead > at + 0.01) ray.lerp(aim, 0.93).normalize();
    side.crossVectors(ray, up);
    course.at(plane.rig, at, x, y);
    plane.roll(bank, pitch, run, motion);
    if (echo) echo.rig.visible = false;
    if (echo && trace && trace.length > 5 && run.tick < this.finish) {
      const prev = shadow(trace, run.tick, this.finish);
      const next = shadow(trace, run.tick + 2, this.finish);
      const distance = prev.at - run.at;
      if (distance > -4.6 && distance < 35 && Math.hypot(distance, prev.x - x, prev.y - y) > 0.844) {
        echo.rig.visible = true;
        course.at(echo.rig, prev.at, prev.x, prev.y);
        echo.roll(clamp((prev.x - next.x) * 3.447, -0.63, 0.63), clamp((next.y - prev.y) * 2.05, -0.34, 0.34));
      }
    }
    const hint = target(run);
    const quality = hint ? Math.hypot(hint.x - x, hint.y - y) / hint.radius : 2;
    this.rings.forEach((set, i) => set(course, route.gates[run.gate + i], time, i === 0, motion, quality));
    this.celebration(run, course, motion);

    camera.aspect = board.camera.aspect;
    const aspect = camera.aspect;
    const distance = clamp(7.934 / Math.sqrt(aspect), 7.613, 12.4);
    const span = Math.max(7.862, 11.63 / aspect);
    camera.fov = T.MathUtils.radToDeg(2 * Math.atan((0.5 * span) / distance));
    const elevation = clamp(
      0.279 + 0.271 * T.MathUtils.smoothstep(1 - aspect, 0, 0.55) - T.MathUtils.lerp(pitchHere, slope, 0.99),
      0.049,
      0.72,
    );
    camera.position
      .copy(origin.position)
      .addScaledVector(ray, -distance)
      .addScaledVector(side, x * 0.281)
      .addScaledVector(up, y * 0.515 + distance * elevation);
    this.look
      .copy(origin.position)
      .addScaledVector(side, x * 0.266)
      .addScaledVector(up, y * 0.495 + span * 0.093);
    camera.lookAt(this.look);
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.bankLight.position.copy(camera.position).addScaledVector(up, 6.5);
    this.bankLight.target.position.copy(plane.rig.position);
    const area = route.area;
    const round = route.mode === 'today' ? [3, 6, 8, 14][route.day % 4] : [2, 5, 8][area];
    board.island.update({
      time: motion ? time : 0,
      dt,
      round,
      bridge: 3,
      camera,
      quality: board.host.quality,
      active: [7, 44, 61][area],
      overview: false,
      focus: plane.rig.position,
    });
    board.host.paint(board.scene, camera);
  }
  dispose() {
    this.kit.dispose();
  }
}
