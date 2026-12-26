import {
  Group,
  Mesh,
  MeshBasicMaterial,
  PlaneGeometry,
  Vector3,
  type Scene,
  type PerspectiveCamera,
} from 'three';
import type { CameraMode, Hero, Island, Motion } from '../contracts';
import { diceFor } from '../game/dice';
import { cap, seats } from '../game/random';
import { current, type Match, type Travel } from '../game/state';
import type { TrialRun } from '../game/trials';
import { createIsland } from '../world';
import type { Host } from './host';
import { DiceView } from './diceView';
import { heroSize, locate, rotateTo, smooth, yawTo } from './excursion';
import { composeCrew } from './compose';
import { glint } from './shine';
export interface ViewInfo {
  time: number;
  dt: number;
  elapsed: number;
  map?: boolean;
  board: Match;
  run?: TrialRun;
  aim?: number;
  override?: Motion;
}
type Viewport = { eye: Vector3; target: Vector3; fov: number };
type FX = (name: string, gain?: number) => void;
const temp = new Vector3();
const right = new Vector3(),
  forward = new Vector3();
const worldY = new Vector3(0, 1, 0);
const projection = (point: Vector3, camera: PerspectiveCamera) => {
  const p = temp.copy(point).project(camera);
  return { x: (p.x + 1) * 50, y: (1 - p.y) * 50, z: p.z };
};
const shadow = () => {
  const style = glint('shadow', 0x37161a);
  const plane = new Mesh(
    new PlaneGeometry(3.9, 2.56),
    new MeshBasicMaterial({
      map: style.material.map,
      transparent: true,
      opacity: 0.56,
      depthWrite: false,
      color: 0x271316,
    }),
  );
  style.material.dispose();
  plane.rotation.x = -Math.PI / 2;
  return plane;
};
function lerpCamera(start: Viewport, end: Viewport, t: number) {
  return {
    target: start.target.clone().lerp(end.target, t),
    eye: start.eye.clone().lerp(end.eye, t),
    fov: start.fov + (end.fov - start.fov) * t,
  };
}
export class Board {
  scene: Scene;
  island: Island;
  private cast: Hero[] = [];
  private peers: number[] = [];
  private shadows = seats.map(shadow);
  private crew = new Group();
  private ready = false;
  private focal = new Vector3();
  private key = '';
  private step = -1;
  private focus = 0;
  private useDice = false;
  private cameraSpeed = 8;
  private face = [0, 0, 0, 0];
  private viewTime = 0;
  private currentView: Viewport | null = null;
  freeCamera = false;
  frame = {
    spots: [] as ReturnType<typeof projection>[],
    pointer: { x: 50, y: 40, z: 0 },
    n: 0,
    visible: true,
  };
  constructor(
    public host: Host,
    public dice: DiceView,
    public sound: FX,
  ) {
    this.scene = host.scene();
    this.island = createIsland(this.scene);
    this.crew.name = 'Adventure party';
    this.crew.add(...this.shadows);
    this.scene.add(this.crew);
  }
  get camera() {
    return this.host.camera;
  }
  regroup(heroes: number[]) {
    this.cast = heroes.map((id) => this.host.heroes[id]);
    for (const hero of this.cast) {
      const o = hero.root;
      if (o.parent !== this.crew) {
        this.crew.add(o);
        o.visible = true;
        o.rotation.set(0, 0, 0);
        o.scale.setScalar(heroSize);
      }
    }
  }
  private moveCamera(view: Viewport, snap: boolean, dt: number) {
    const { camera } = this;
    if (this.freeCamera) return;
    const blend = snap || !this.ready || dt === 0 ? 1 : 1 - Math.exp(-dt * this.cameraSpeed);
    camera.position.lerp(view.eye, blend);
    this.focal.lerp(view.target, blend);
    camera.lookAt(this.focal);
    camera.fov += (view.fov - camera.fov) * blend;
    camera.updateProjectionMatrix();
    camera.updateMatrixWorld();
    this.ready = true;
    this.currentView = view;
  }
  cut() {
    this.ready = false;
    this.key = '';
    this.currentView = null;
  }
  backdrop(mode: 'map' | 'title' | 'photo', time: number, dt: number, round = 1) {
    const { camera } = this;
    this.useDice = false;
    this.crew.visible = false;
    const view =
      mode === 'photo'
        ? {
            eye: new Vector3(-15, 12, 182),
            target: new Vector3(0, -5, -5),
            fov: camera.aspect > 1 ? 31 : 59,
          }
        : this.island.view(0, mode, camera.aspect, time);
    this.moveCamera(view, this.key !== mode, dt);
    this.key = mode;
    this.island.update({
      active: -1,
      overview: true,
      round,
      bridge: 3,
      camera,
      quality: this.host.quality,
      dt,
      time,
    });
  }
  private follow(
    n: number,
    mode: CameraMode,
    time: number,
    motion: ReturnType<typeof locate> | null,
    move?: Travel,
  ) {
    const { camera, island } = this;
    let view = island.view(n, mode, camera.aspect, time);
    if (motion && move) {
      const a = island.view(move.from, mode, camera.aspect, time),
        b = island.view(move.to, mode, camera.aspect, time);
      view = lerpCamera(a, b, motion.t);
      const offset = motion.foot
        .clone()
        .sub(temp.lerpVectors(island.spots[move.from], island.spots[move.to], motion.t));
      offset.y += Math.min(4.9, motion.height * 0.61);
      view.target.add(offset);
      view.eye.add(offset);
      view.fov += 4 * Math.sin(motion.t * Math.PI);
    }
    return view;
  }
  private tour(elapsed: number, time: number) {
    const phase = cap(elapsed / 8, 0, 1),
      aspect = this.camera.aspect;
    const top = this.island.view(0, 'title', aspect, time);
    const end = this.island.view(0, 'turn', aspect, time);
    const goal = this.island.view(80, 'goal', aspect, time);
    if (phase < 0.47) return lerpCamera(top, goal, smooth(phase, 0.055, 0.43));
    if (phase < 0.77) return lerpCamera(goal, top, smooth(phase, 0.49, 0.755));
    return lerpCamera(top, end, smooth(phase, 0.77, 0.995));
  }
  update(info: ViewInfo) {
    const { time, elapsed, dt, board: s, run } = info;
    const { camera, island } = this;
    const stage = s.stage,
      term = stage.type,
      travel = term === 'travel',
      p = current(s);
    const over = !!info.map,
      tour = term === 'tour',
      goal = term === 'lock' || term === 'treasure';
    const event =
      term === 'notice' || term === 'pick' || term === 'trial' || term === 'shop' || term === 'branch';
    const roll = term === 'dice',
      turn = term === 'turn';
    const key = over ? 'map' : tour ? 'tour' : term + ':' + s.seq;
    const changed = this.key !== key;
    const moves = travel ? stage.moves : [];
    const playing = moves.find((m) => m.seat === p.id) ?? moves[0];
    const track = playing && locate(island.spots, playing, elapsed);
    const tile = term === 'notice' ? stage.n : p.pos;
    const n = over ? (info.aim ?? p.pos) : (track?.n ?? tile);
    const mode: CameraMode = over ? 'map' : goal ? 'goal' : event ? 'event' : roll ? 'roll' : 'turn';
    if (changed) {
      this.viewTime = 0;
      this.step = -1;
    }
    this.viewTime += dt;
    this.crew.visible = !over;
    let view = tour ? this.tour(elapsed, time) : this.follow(n, mode, time, track ?? null, playing);
    const framing = turn && !over ? composeCrew(view, s, island.spots, camera.aspect, this.peers) : 1;
    if (over) view = island.view(n, 'map', camera.aspect, time);
    if (term === 'treasure') {
      const f = smooth(elapsed, 0.1, 2.9);
      view.eye.lerp(view.target, 0.16 * f);
      view.target.y += 1.65 * f;
    }
    const snap =
      changed &&
      (over ||
        this.key === 'map' ||
        this.key === 'title' ||
        (this.focus !== s.active && (this.currentView?.target.distanceTo(view.target) ?? 0) > 19));
    this.cameraSpeed = travel ? 13 : roll ? 7 : tour ? 16 : 6.7;
    this.moveCamera(view, snap, dt);
    this.focus = s.active;
    this.key = key;
    const selected = over ? n : tour && elapsed < 6.3 ? -1 : n;
    const effect = event ? tile : playing?.from;
    island.update({
      active: selected,
      overview: over || (tour && elapsed < 6.3),
      round: s.round,
      bridge: s.bridge,
      camera,
      quality: this.host.quality,
      dt,
      time,
      event: effect,
      peers: turn && !over ? this.peers : undefined,
      focus: track?.foot,
      victoryTime: term === 'treasure' ? elapsed : undefined,
    });
    const frame = this.frame;
    frame.n = n;
    frame.visible = !tour && !over && !goal && !event;
    if (over) {
      this.useDice = false;
      frame.spots = island.spots.map((p) => projection(p, camera));
      return;
    }
    this.regroup(s.config.heroes);
    right.setFromMatrixColumn(camera.matrixWorld, 0);
    right.y = 0;
    right.normalize();
    forward.crossVectors(right, worldY);
    const focus = track ? playing.seat : p.id;
    for (const [i, hero] of this.cast.entries()) {
      const member = s.players[i],
        isYou = i === focus;
      const o = hero.root,
        shade = this.shadows[i];
      const moving = moves.find((m) => m.seat === i);
      const waitPending = s.pending.find((m) => m.seat === i);
      const tile = waitPending?.from ?? member.pos;
      const original = island.spots[tile],
        at = original.clone();
      const action = moving ? (moving === playing ? track : locate(island.spots, moving, elapsed)) : null;
      let facing = yawTo(at, camera.position),
        motion: Motion = 'idle',
        clock = time + i * 0.84,
        sz = 1,
        lift = 0;
      const same = s.players.filter(
        (z) => (s.pending.find((m) => m.seat === z.id)?.from ?? z.pos) === tile && z.id !== focus,
      );
      if (!isYou && same.length) {
        const index = same.findIndex((a) => a.id === i);
        if (tile === s.players[focus].pos && (!travel || track.t > 0.72)) {
          const group = (tile === 0 ? [-1, 1, 2] : [-1, 1, -2])[index] ?? 1;
          const d = travel ? smooth(track.t, 0.73, 0.99) : 1;
          at.addScaledVector(right, group * (tile === 0 ? 3.72 : 2.48) * d);
          at.addScaledVector(forward, (-0.64 - 1.46 * Math.abs(group)) * d);
          sz = tile === 0 ? 0.91 : 0.81;
        } else if (same.length > 1) {
          at.addScaledVector(right, (index - (same.length - 1) / 2) * 1.66);
          at.addScaledVector(forward, -0.12 - 0.46 * (index % 2));
          sz = 0.72;
        }
        facing = yawTo(at, camera.position) + 0.16 * Math.sign(right.dot(temp.subVectors(island.spots[n], at)));
        if ((turn || roll) && Math.abs(tile - n) < 3 && i !== p.id)
          motion = roll ? 'cheer' : member.hero === 1 ? 'idle' : 'happy';
      }
      if (action && moving) {
        at.copy(action.foot);
        sz = action.scale;
        lift = action.height;
        facing = rotateTo(action.dir, yawTo(at, camera.position), smooth(action.u, 0.86, 1));
        motion = action.action;
        clock = action.phase;
        if (isYou && this.step !== action.n) {
          if (this.step !== -1) this.sound('step', 0.8);
          this.step = action.n;
        }
      } else if (isYou) {
        if (turn) {
          motion = 'roll';
          facing += 0.27;
        }
        if (roll) {
          motion = elapsed < 0.5 ? 'punch' : elapsed > 1.35 ? 'happy' : 'surprise';
          clock = elapsed < 0.5 ? elapsed : elapsed - 0.5;
        }
        if (term === 'notice') {
          motion = stage.tone === 'bad' ? 'hit' : stage.tone === 'item' ? 'item' : 'cheer';
          clock = elapsed;
        }
        if (term === 'treasure') {
          motion = elapsed > 3.2 ? 'win' : 'open';
          clock = elapsed > 3.2 ? elapsed - 3.2 : elapsed;
        }
        if (term === 'pick' || term === 'branch') {
          motion = 'surprise';
          clock = elapsed;
        }
      }
      if (run && run.data.targets.includes(i)) {
        const a = run.actors[i];
        at.addScaledVector(right, a.lane * 1.9);
        lift = run.height(a) * 2.7;
        if (lift > 0.03) {
          motion = 'jump';
          clock = (run.ticks - a.jump) / 60;
        } else if (a.failed) motion = 'hit';
        else if (a.grade) motion = 'cheer';
        else if (run.rule.kind === 'tap' || run.rule.kind === 'cut') {
          motion = 'punch';
          clock = (run.ticks - a.last) / 60;
        } else if (run.rule.kind === 'cart') motion = 'ride';
        else if (run.rule.kind === 'swing') {
          motion = 'jump';
          clock = 0.2;
        } else motion = 'scared';
      }
      const dist = camera.position.distanceTo(at);
      o.visible = shade.visible = (isYou || dist < 45) && dist > 4;
      if (!o.visible) continue;
      shade.position.copy(at);
      shade.position.y += 0.05;
      shade.scale.setScalar(sz * cap(1 - lift * 0.12, 0.52, 1));
      shade.material.opacity = cap(0.64 - 0.088 * lift, 0, 0.64);
      o.position.copy(at);
      o.position.y += lift;
      this.face[i] = rotateTo(
        this.face[i],
        facing,
        !dt || snap ? 1 : 1 - Math.exp(-dt * (motion === 'run' ? 21 : 11)),
      );
      o.rotation.set(0, this.face[i], 0);
      // Keep the active explorer prominent when a wide shot frames a group.
      if (isYou && framing > 1) sz *= 1 + 0.33 * (framing - 1);
      o.scale.setScalar(heroSize * sz);
      hero.pose(info.override ?? motion, info.override ? time : clock);
      if (isYou) {
        const point = o.position.clone();
        point.y += 4.58 * sz;
        frame.pointer = projection(point, camera);
      }
    }
    this.useDice = (roll || turn) && !over;
    if (this.useDice) {
      const metals = diceFor(
        s.reroll ? 3 : s.order.indexOf(s.active),
        s.reroll ? 1 : s.round,
        s.mods.item ?? null,
        p.slow,
      );
      this.dice.update(metals, roll ? stage.toss : undefined, roll ? elapsed : time, camera.aspect, this.sound);
    }
  }
  paint() {
    this.host.paint(this.scene);
    if (this.useDice) this.dice.draw(this.host.renderer);
  }
  dispose() {
    this.island.dispose();
    this.shadows.forEach((s) => {
      s.material.dispose();
      s.geometry.dispose();
    });
    this.dice.dispose();
  }
}
