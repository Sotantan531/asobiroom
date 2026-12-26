import * as T from 'three';
import type { MiniContext, MiniSim } from '../../../contracts';
import { Cart, DERAIL, LIMIT, SPLITS, trackX, trackY } from '../sim/cart';
import { seats, clamp, smooth } from '../sim/base';
import { Stage } from './common';
import { v } from './mesh';
import { Horizon } from './weather';
import { Wagon } from './wagon';
import { RailLine } from './rail';
import { Caldera } from './lava';
import { Mine } from './mine';
import { Prompt } from './prompt';

export class CartView extends Stage {
  private readonly rails: RailLine;
  private readonly wagons: Wagon[];
  private readonly sky: Horizon;
  private readonly caldera: Caldera;
  private readonly mine: Mine;
  private readonly prompts: Prompt[];
  private readonly eye = v();
  private readonly target = v();
  private lastFrame = -1;
  private tracking = -1;
  private lastWarn = seats.map(() => -1);
  private rumble = 0;
  private bank = 0;
  private space = 0;
  constructor(ctx: MiniContext) {
    super(ctx, 9.87);
    ctx.scene.background = new T.Color(0xed9379);
    ctx.scene.fog = new T.Fog(0xf1988c, 12.5, 149);
    this.hemi.color.setHex(0xb6c7ff);
    this.hemi.groundColor.setHex(0xff5b0a);
    this.hemi.intensity = 1.76;
    this.sunDirection.set(-6.25, 9.93, 5.72);
    this.sun.color.setHex(0xffeccc);
    this.sun.intensity = 2.58;
    const rim = new T.DirectionalLight(0xff9442, 2.03);
    rim.position.set(6.23, 3.74, -6.4);
    this.root.add(rim);
    this.sky = new Horizon(this, true);
    this.rails = new RailLine(this);
    this.caldera = new Caldera(this);
    this.mine = new Mine(this);
    this.wagons = seats.map((i) => new Wagon(this, i));
    this.prompts = this.labels.local.map((seat) => new Prompt(this.labels, 4, seat));
  }
  private chase(s: Cart, focus: number, dt: number) {
    const p = s.people[focus],
      t = s.time,
      d = p.distance,
      x = p.x;
    const reset = this.lastFrame < 0 || t < this.lastFrame || dt > 0.2 || focus !== this.tracking;
    const blend = reset ? 1 : Math.min(1, dt * 8.76);
    const branch = p.lane;
    const heading = (trackX(d + 4, branch) - trackX(d - 4, branch)) / 8;
    const norm = 1 / Math.hypot(1, heading);
    // Pull out just far enough to read adjacent rivals on the same bridge.
    let pack = 1 - smooth((t - 0.87) / 1.68);
    for (const j of seats) {
      const q = s.people[j];
      if (j === focus || q.out || q.finished) continue;
      const back = d - q.distance;
      const lateral = Math.abs(trackX(d, q.lane) - trackX(d, branch));
      const room = smooth((4.94 - Math.abs(back)) / 2.77) * smooth((8.56 - lateral) / 2.41);
      if (room > pack) pack = room;
    }
    this.space += (pack - this.space) * (reset ? 1 : Math.min(1, dt * 4.53));
    const start = this.space;
    const velocity = clamp(p.speed / 29);
    const lateral = -Math.tanh(branch * 1.36) * (2.41 - 0.32 * velocity) * (1 - 0.89 * start);
    const lag = (4.68 + start * 1.97 - 0.26 * velocity) * norm;
    const h = trackY(d);
    const shake = this.reduced ? 0 : this.rumble;
    const lift = p.height + Math.sin((p.stun / DERAIL) * Math.PI) * 2.42;
    const up = h + 2.98 + start * 0.55 + lift * 0.78;
    const ahead = trackX(d + 7, branch);
    const was = trackX(d - 5, branch);
    const local = SPLITS.some((s) => d > s.start && d < s.end) ? Math.sign(p.lane) : 0;
    const focusX = x - (x - trackX(d, local)) * 0.72 * start;
    const y = up + Math.sin(74 * t) * shake * 0.074;
    const pos = v(focusX - lag * heading + lateral * norm, y, d * -1 + lag + lateral * heading * norm);
    const next = v(
      focusX + (ahead - trackX(d, branch)) * 0.63 + lateral * 0.56,
      h + 1.34 + (trackY(d + 6) - h) * 0.34 + lift * 0.58,
      -d - 3.51,
    );
    // Follow the rails continuously in distance, damping only lateral and
    // vertical camera motion. This holds the wheelbase still at high speed.
    this.eye.lerp(pos, blend);
    this.target.lerp(next, blend);
    this.eye.z = pos.z;
    this.target.z = next.z;
    // Reduce the shoulder offset near a narrow portal, especially while the
    // player jumps over the broken rail immediately after its exit.
    for (const split of SPLITS) {
      if (d <= split.start || d >= split.end) continue;
      const flat = smooth((d - split.start - 14) / 12) * smooth((split.end - d - 8) / 14);
      const center = trackX(-this.eye.z, Math.sign(branch));
      this.eye.x += flat * (clamp(this.eye.x, center - 1.87, center + 1.87) - this.eye.x);
    }
    const turn = (ahead + was - 2 * trackX(d, branch)) * 0.047;
    this.bank += blend * (clamp(turn, -0.052, 0.052) - this.bank);
    const half = 0.467 + 0.041 * start + velocity * 0.022 + (!this.reduced && p.boost ? 0.025 : 0);
    const fov = (2 * Math.atan(Math.tan(half) * Math.max(1, 1.52 / this.camera.aspect)) * 180) / Math.PI;
    this.see(this.eye, this.target, fov, -this.bank + 0.011 * shake * Math.sin(t * 65.4));
    this.tracking = focus;
    this.lastFrame = t;
  }
  update(raw: MiniSim, dt: number) {
    const s = raw as Cart,
      t = s.time,
      player = s.people[this.focus];
    const racing = (i: number) => !s.people[i].finished && s.enabled[i];
    const follow =
      player.finished && t - player.finished > 0.82
        ? (this.labels.local.find(racing) ?? s.order.find(racing) ?? this.focus)
        : this.focus;
    const p = s.people[follow],
      d = p.distance;
    this.rumble = Math.max(0, this.rumble - dt * 3.6);
    this.chase(s, follow, dt);
    this.light(p.x, trackY(d), -d - 1.36);
    this.sky.update(t);
    this.rails.update(s, d);
    this.caldera.update(d, t);
    this.mine.update(d, t);
    for (const wagon of this.wagons) wagon.update(s, follow, d, dt);
    for (const prompt of this.prompts) {
      const id = prompt.seat,
        q = s.people[id],
        gate = s.gates[q.gate];
      const rank = s.order.indexOf(id) + 1;
      this.labels.rank(id, q.finished ? rank + '位' : Math.round(q.speed * 3.6) + ' km/h');
      if (q.finished || q.stun) {
        prompt.status(
          q.finished ? 'ゴール！' : '復帰中',
          q.finished ? q.finished.toFixed(2) + ' 秒' : q.stun.toFixed(1) + ' 秒',
        );
        continue;
      }
      if (q.scrape && q.boost) {
        prompt.status('ジャスト！', '加速');
        continue;
      }
      if (!gate || gate.d - q.distance > 45) {
        prompt.status(rank + '位', '残り ' + Math.ceil(s.length - q.distance) + ' m');
        continue;
      }
      const current = s.frame - q.lastTurn >= 9 ? q.lane : q.turnFrom;
      const cue = prompt.cart(gate, q.distance, q.speed, current + 1.5, q.speed > LIMIT / 3.6);
      if (cue && this.lastWarn[id] !== q.gate) {
        this.sound('warn', t, 0.62);
        this.lastWarn[id] = q.gate;
      }
    }
    const nextGate = s.gates[p.gate];
    const approach = SPLITS.find((split) => d >= split.start - 30 && d < split.start - 9);
    const brake = nextGate && nextGate.kind === 'curve' && nextGate.d - d < 36;
    const hint = player.finished
      ? 'ゴール！'
      : player.stun
        ? '脱線！　復帰中'
        : brake
          ? '狙え！ 68〜' + LIMIT + ' km/h'
          : approach
            ? '分岐するよ！'
            : '';
    this.labels.alert(
      this.prompts.length > 1 ? '' : hint,
      player.stun ? 1 - player.stun / 1.3 : brake ? (nextGate.d - d) / 36 : 1,
      !!player.stun || !!(brake && p.speed > LIMIT / 3.6),
    );
    for (const e of s.effects) {
      const age = t - e.time;
      if (age > 0.73 || Math.abs(e.z - d) > 22) continue;
      const point = v(e.x, trackY(e.z) + e.y, -e.z);
      if (e.kind === 'derail' || e.kind === 'finish') {
        point.y += 0.84;
        this.spray.burst(point, age, 1.78);
        if (e.kind === 'derail' && e.player === follow && age < 0.054) this.rumble = 1;
      }
      if (e.kind === 'land' || e.kind === 'boost') this.spray.burst(point, age, 1.02);
      if (e.kind === 'recover') {
        point.y += 1.12;
        this.spray.burst(point, age, 1.24);
      }
    }
    this.finish(s);
  }
}
