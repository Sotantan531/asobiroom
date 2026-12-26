import * as T from 'three';
import type { MiniContext, Motion } from '../../../contracts';
import { Clay, Finish as F, PI, TAU, v, offset, radial, type Point } from '../../../world/mesh';
import { blade, vine } from '../../../world/forest';
import { brazier, gem, gilt, plinth } from '../../../world/relics';
import { bunting, lash } from '../../../world/bridge';
import { stream } from '../../../world/effects';
import { seats, slots, timeLeft } from '../rules/base';
import { Fireflies, Capture, Canopy, canopyTop, vineGap } from '../rules/expedition';
import { color } from './overlay';
import { Repeater } from './repeat';
import { SetScene } from './set';
import { Grove, tuft, hibiscus, cobble } from './grove';
import { hoop, idol, wood, hemp } from './props';

const yawTo = (x: number, z: number) => Math.atan2(x, z);
function coverFloor(d: Clay, p: Point, r: number, c = gilt) {
  d.at(new T.Matrix4().makeRotationX(-PI * 0.5).setPosition(p), () => d.badge(v(), r, 0.057, c));
}
function firefly(d: Clay) {
  d.oval(v(0, 0.025), 0.192, 0.185, 0.256, 0x382a51, F.Marble, 11, 6);
  d.oval(v(0, 0.029, -0.192), 0.198, 0.18, 0.211, 0xffb400, F.Marble);
  d.oval(v(0, 0.063, 0.244), 0.196, 0.2, 0.185, 0x1d1834, F.Marble);
  for (const k of [-1, 1]) {
    d.oval(v(0.107 * k, 0.147, 0.365), 0.068, 0.071, 0.044, 0xffffe8, F.Gilt);
    d.oval(v(0.118 * k, 0.146, 0.394), 0.027, 0.057, 0.031, 0x180d1a);
    const q = v(0.173 * k, 0.293, 0.351);
    d.post(v(0.09 * k, 0.15, 0.222), q, 0.012, 0x201737, F.Plain, 5);
    d.oval(q, 0.029, 0.032, 0.036, 0xffb522);
  }
}
function wing(d: Clay, s: number, h: number, c: number) {
  const a = v(0.416 * s, 0.048 * h, 0.145);
  d.oval(a, 0.441, 0.044, 0.206, c, F.Marble, 14, 5);
  d.oval(offset(a, -0.091 * s, 0.054, -0.293), 0.331, 0.049, 0.178, c, F.Marble, 12, 4);
  for (const j of [-1, 0, 1])
    d.post(v(), v(s * (0.73 - 0.137 * Math.abs(j)), 0.081 * h, 0.14 * j + 0.12), 0.012, 0xf5ffff, F.Gilt, 5);
  d.oval(offset(a, 0.14 * s, 0.056), 0.108, 0.016, 0.139, 0xffe49d, F.Gilt, 9, 3);
}
export class FireflyView extends SetScene<Fireflies> {
  private readonly insects: Repeater;
  private readonly novas: Repeater;
  private readonly wings: Repeater;
  private readonly halos: T.Sprite[] = [];
  private readonly shadows: Repeater;
  private readonly mounts: T.Group[] = [];
  private readonly sails: T.Mesh[][] = [];
  private readonly wake: T.Group[] = [];
  private readonly aim: T.Mesh[] = [];
  private readonly lines: Repeater;
  private readonly beacons: T.Mesh[] = [];
  constructor(ctx: MiniContext) {
    super(ctx, 60, 15);
    const grove = new Grove(this.ws, 60),
      d = grove.art;
    grove.canopy(-11.91, -0.5, 9.82);
    grove.banks(-11, 7, 8.32, () => -0.6);
    this.ctx.scene.background = new T.Color(0x111547);
    this.ctx.scene.fog = new T.FogExp2(0x2e226a, 0.028);
    this.sun.color.setHex(0xc0e5ff);
    this.sun.intensity = 1.736;
    this.hemi.color.setHex(0xcfa3ff);
    this.hemi.groundColor.setHex(0x4da0eb);
    this.hemi.intensity = 1.051;
    this.rim.color.setHex(0x5be8fa);
    this.rim.intensity = 1.48;
    const lake = new T.Mesh(
      new T.PlaneGeometry(81, 112, 76, 88).rotateX(-PI * 0.5),
      new T.ShaderMaterial({
        uniforms: { tick: this.ws.clock, noise: { value: this.ws.noise } },
        vertexShader: `
      varying vec2 p;uniform float tick;
      void main(){
        p=position.xz;
        vec3 q=position;q.y+=.019*sin(3.2*p.x+tick*1.4)*cos(2.2*p.y+tick);
        gl_Position=projectionMatrix*modelViewMatrix*vec4(q,1.);
      }`,
        fragmentShader: `
      varying vec2 p;uniform sampler2D noise;uniform float tick;
      void main(){
        vec2 uv=p*.043;
        vec4 water=texture2D(noise,uv+vec2(.011,.027)*tick);
        vec4 shade=texture2D(noise,p*vec2(.063,.086)-vec2(.021,-.014)*tick);
        float f=water.b*.42+shade.a*.53;
        vec3 c=mix(vec3(.002,.011,.095),vec3(.025,.212,.36),smoothstep(.27,.73,f));
        c+=vec3(.125,.33,.51)*smoothstep(.59,.842,.54*water.g+.42*shade.a);
        c+=vec3(.074,.023,.107)*smoothstep(.37,.78,shade.g);
        float glow=exp(-.46*abs(p.x+1.4+.7*water.r));
        c+=glow*vec3(.15,.21,.23)*smoothstep(.21,.83,water.r);
        gl_FragColor=vec4(c,1.);
        #include <tonemapping_fragment>
        #include <colorspace_fragment>
      }`,
      }),
    );
    lake.position.y = -0.773;
    this.root.add(lake);
    for (let j = 0; j < 51; j++) {
      const a = (j * TAU) / 51;
      const p = v(8.67 * Math.sin(a), -1.12, 5.452 * Math.cos(a));
      cobble(d, p, grove.rng.between(0.76, 1.34), 0x324557);
      if (j % 3 === 0) {
        const col = j % 2 ? 0x1ac5ff : 0xd04df8;
        gem(grove.gold, offset(p, 0, 0.54), 0.917, col, 0.217, a);
        this.ws.sprite(this.root, offset(p, 0, 1.06), col, 2.137, 0.61);
      } else {
        tuft(grove.green, grove.rng, offset(p, 0, 0.421), 0.72);
        if (j % 5 === 0) hibiscus(grove.green, offset(p, 0, 1.106), 1.122, 0xff6ec7, a);
      }
    }
    for (const side of [-1, 1]) {
      const p = v(6.45 * side, -0.347, -5.29);
      idol(d, p, 1.56);
      tuft(grove.green, grove.rng, offset(p, 0.62 * side, 0.3, 0.576), 1.21);
      for (const q of [-1, 1])
        this.ws.sprite(this.root, offset(p, q * 0.433, 1.651, 0.941), 0x79fef6, 0.49, 0.74);
    }
    stream(this.ws, 'Glow-worm flight', {
      count: 137,
      center: v(0, 0.833, -0.64),
      spread: v(9.511, 1.17, 6.375),
      velocity: v(0.03, 0.09, 0.17),
      vary: v(0.211, 0.14, 0.052),
      radius: [0.032, 0.105],
      seconds: [2.06, 5.09],
      color: 0x3bffef,
      end: 0xfff02a,
      additive: true,
      alpha: 0.97,
    });
    this.insects = new Repeater(this.root, this.prop('Firefly bodies', firefly, this.ws.unlit), 9);
    this.wings = new Repeater(
      this.root,
      this.prop('Glass wings', (a) => wing(a, 1, 1, 0x8efeff), this.ws.unlit),
      18,
    );
    this.novas = new Repeater(
      this.root,
      this.prop(
        'Slow star',
        (a) => {
          hoop(a, v(), 0.74, 0.045, 0xffcf39);
          for (let k = 0; k < 5; k++) {
            const t = k * PI * 0.4;
            a.beam(radial(v(), t, 0.81), radial(v(), t, 1.012), 0.064, 0.059, 0xffed85, F.Gilt, 0.011);
          }
          coverFloor(a, v(), 0.53, 0xffaf14);
        },
        this.ws.unlit,
      ),
      4,
    );
    this.shadows = new Repeater(
      this.root,
      this.prop('Light on the water', (a) => hoop(a, v(), 0.578, 0.021, 0x2b9a9f), this.ws.unlit),
      9,
    );
    this.lines = new Repeater(
      this.root,
      this.prop(
        'Constellation line',
        (a) => {
          for (let n = 0; n < 7; n++)
            a.post(v(0, 0, n / 7), v(0, 0, (n + 0.58) / 7), 0.018, 0x2de0eb, F.Plain, 5);
        },
        this.ws.unlit,
      ),
      9,
    );
    for (let n = 0; n < 9; n++) this.halos.push(this.ws.sprite(this.root, v(), 0xffec46, 2.16, 0.74));
    for (const i of seats) {
      const mount = this.ws.add('Firefly ride');
      this.mounts.push(mount);
      this.prop(
        'Flying shell',
        (a) => {
          a.oval(v(), 0.535, 0.31, 0.716, color[i], F.Marble, 14, 8);
          a.oval(v(0, -0.071, 0.559), 0.333, 0.292, 0.243, 0xffaf18, F.Gilt);
          for (const k of [-1, 1]) {
            a.oval(v(0.212 * k, 0.048, 0.692), 0.112, 0.127, 0.079, 0xfff7eb);
            a.oval(v(0.188 * k, 0.055, 0.741), 0.063, 0.088, 0.062, 0x0e1424);
          }
          a.oval(v(0, -0.041, -0.426), 0.316, 0.251, 0.349, 0xffd007, F.Marble);
        },
        this.ws.gloss,
        mount,
      );
      this.sails.push(
        [-1, 1].map((k) => this.prop('Wing', (a) => wing(a, k, 1, 0xb5f4ff), this.ws.unlit, mount)),
      );
      const wake = this.ws.add('Firefly trail');
      this.wake.push(wake);
      stream(
        this.ws,
        'Firefly sparks',
        {
          count: 28,
          center: v(0, -0.127, -0.062),
          spread: v(0.15, 0.189, 0.16),
          velocity: v(0, -0.189, -2.58),
          vary: v(0.137, 0.321, 0.64),
          seconds: 0.523,
          radius: [0.048, 0.113],
          color: 0xffe518,
          end: color[i],
          additive: true,
        },
        wake,
      );
      this.aim.push(
        this.prop('Next firefly', (a) => hoop(a, v(), 0.623 + 0.09 * i, 0.044, color[i]), this.ws.unlit),
      );
      this.beacons.push(
        this.prop(
          'Glide bearing',
          (a) => {
            for (const side of [-1, 1])
              a.beam(v(0.183 * side, 0, 0.91), v(0, 0, 1.195), 0.097, 0.094, 0xffed67, F.Gilt, 0.034);
          },
          this.ws.unlit,
        ),
      );
    }
    grove.seal();
  }
  protected draw(s: Fireflies) {
    this.frame(v(0, 0.793, 0.08), 20.43, 42.33, 0, 27.43);
    const t = s.time,
      trail = s.trail;
    const focus = s.people[this.focus];
    for (const lamp of this.halos) lamp.visible = false;
    for (let j = 0; j < trail.length; j++) {
      const point = trail[j],
        p = v(point.x, 0.983 + 0.11 * Math.sin(3.41 * t + j), point.z);
      const active = j === focus.next,
        big = s.bright(j);
      if (big) {
        this.novas.model.position.set(p.x, 0.487, p.z);
        this.novas.model.rotation.y = 0.686 * s.time;
        this.novas.add();
      }
      const light = this.halos[j];
      light.visible = true;
      light.position.copy(p);
      light.position.y += 0.124;
      light.scale.setScalar((active ? 3.42 : 2.004) + 0.241 * Math.sin(t * 4.937 + j));
      this.insects.model.position.copy(p);
      this.insects.model.scale.setScalar(big ? 1.3 : 1);
      this.insects.model.rotation.y = Math.sin(j + 2.14 * t) * 0.21;
      this.insects.add();
      this.shadows.model.position.set(p.x, -0.741, p.z);
      this.shadows.add();
      for (const side of [-1, 1]) {
        const wing = this.wings.model;
        wing.position.copy(p);
        wing.rotation.set(0, side < 0 ? PI : 0, 0.529 + 0.452 * Math.sin(t * 33 + j));
        wing.scale.set(0.588, 0.556, 0.618);
        this.wings.add();
      }
      if (j > 0) {
        const q = trail[j - 1],
          path = this.lines.model;
        path.position.set(q.x, 0.61, q.z);
        path.rotation.y = yawTo(p.x - q.x, p.z - q.z);
        path.scale.z = Math.hypot(p.x - q.x, p.z - q.z);
        this.lines.add();
      }
      if (active)
        this.ui.caption(
          'goal',
          offset(p, 0, 1.307),
          big ? 'ブレーキ ＋15' : '次の星',
          big ? 'good' : 'glow',
          'raise',
        );
    }
    this.lines.finish();
    this.novas.finish();
    this.insects.finish();
    this.wings.finish();
    this.shadows.finish();
    for (const i of seats) {
      const p = s.people[i],
        body = this.mounts[i],
        ring = this.aim[i],
        tail = this.wake[i],
        pointer = this.beacons[i];
      const star = trail[p.next],
        guiding = !!star && this.local.includes(i);
      body.visible = s.mask[i];
      ring.visible = pointer.visible = s.mask[i] && guiding;
      tail.visible = s.mask[i] && p.boost;
      if (!s.mask[i]) continue;
      const y = 0.523 + 0.065 * Math.cos(6.16 * t + i);
      body.position.set(p.x, y, p.z);
      body.rotation.set(0.093, p.face, -p.bank * 0.42, 'YXZ');
      tail.position.copy(body.position);
      tail.rotation.y = p.face;
      this.sails[i].forEach((wing, k) => {
        wing.position.set((k ? 1 : -1) * 0.291, 0.111, -0.132);
        wing.rotation.z = (k ? 1 : -1) * (0.491 + 0.421 * Math.sin(t * 25.66 + i));
      });
      if (guiding) {
        ring.position.set(star.x, 0.576 + i * 0.021, star.z);
        ring.scale.setScalar(1 + 0.085 * Math.cos(s.time * 6));
        pointer.position.set(p.x, 0.59, p.z);
        pointer.rotation.y = yawTo(star.x - p.x, star.z - p.z);
      }
      const motion: Motion = p.done ? 'cheer' : p.hit && s.frame - p.hit < 18 ? 'hit' : 'ride';
      const hero = this.actor(
        i,
        v(p.x, y + 0.196, p.z),
        p.face,
        motion,
        0.66,
        null,
        undefined,
        p.landed && s.frame - p.landed < 35 ? '＋15' : p.done ? '完成' : p.next + ' 個',
      );
      hero.rotation.z = -p.bank * 0.48;
    }
    this.ui.ribbon(
      !focus.done && s.bright(focus.next) ? 'ブレーキで ＋15点' : '星座 ' + (s.turn + 1) + ' / 3',
      focus.done ? '完成！' : timeLeft(600 - s.beat) + ' 秒',
      focus.next / trail.length,
    );
  }
}

export class CaptureView extends SetScene<Capture> {
  private readonly bases: T.Group[] = [];
  private readonly pass: T.Mesh;
  private readonly landing: T.Mesh;
  private readonly circles: T.Mesh[] = [];
  private readonly shields: T.Mesh[] = [];
  private readonly strikes: T.Mesh[] = [];
  private readonly flag: T.Group;
  private readonly guide: T.Mesh;
  private readonly halo: T.Sprite;
  constructor(ctx: MiniContext) {
    super(ctx, 61, 15);
    const g = new Grove(this.ws, 61),
      d = g.art;
    g.canopy(-13, -1.26, 8.16);
    g.river(0, -0.23, 44, 38, -1.086, true);
    g.banks(-10, 7, 8.704);
    g.court(0, 0, 15.201, 8.98, 0.016, false, 1.932);
    g.gate(v(0.02, -0.27, -6.82), 1.133);
    for (const k of [-1, 1]) {
      g.waterfall(v(4.61 * k, -0.937, -7.97), 3.57, 7.31);
      g.rail(v(7.532 * k, 0, -4.25), v(7.532 * k, 0, 4.225), 6, 0.91, true);
      for (let n = -1; n <= 1; n++) {
        const p = v(k * 8.25, -0.763, 3.811 * n);
        plinth(d, p, 1.566, 1.233, 1.593);
        if (!n) brazier(this.ws, this.root, d, g.fire, offset(p, 0, 1.211), 1.027);
        else {
          idol(d, offset(p, 0, 1.216), 1.397);
          g.bloom(offset(p, 0.525 * k, 1.214, 0.417), 1.21);
        }
      }
      for (let z = 0; z < 6; z++)
        d.block(v(0, 0.027, k * (1.633 + 0.46 * z)), 0.067, 0.036, 0.251, 0x896338, F.Granite, 0.021);
    }
    d.body(
      v(),
      [
        [0, 1.164],
        [0.061, 1.17],
        [0.084, 1.121],
      ],
      0x74523a,
      F.Granite,
      24,
    );
    coverFloor(d, v(0, 0.109), 0.776, 0xffd635);
    hoop(d, v(0, 0.082), 1.138, 0.091, gilt);
    this.pass = this.prop(
      'Passing line',
      (a) => {
        for (let k = 0; k < 15; k++)
          a.beam(v(0, 0, k / 15), v(0, 0, (k + 0.63) / 15), 0.086, 0.039, 0xffffff, F.Gilt, 0.009);
      },
      this.ws.unlit.clone(),
    );
    this.landing = this.prop(
      'Flag landing shadow',
      (a) => {
        hoop(a, v(), 0.79, 0.058, 0xffdc35);
        coverFloor(a, v(), 0.493, 0xffe141);
      },
      this.ws.unlit,
    );
    this.flag = this.ws.add('Sun standard');
    this.prop(
      'Gilded flagstaff',
      (a) => {
        a.post(v(), v(0, 2.71), 0.049, wood, F.Timber, 7);
        a.oval(v(0, 2.731), 0.133, 0.133, 0.132, gilt, F.Gilt);
        const at = (u: number, q: number) =>
          v(
            0.02 + 1.073 * u,
            2.587 - 0.697 * q - 0.073 * Math.sin(PI * u),
            0.062 * Math.sin(7.7 * u) + 0.013 * q,
          );
        for (let j = 0; j < 10; j++) {
          const x = j / 10,
            x1 = (j + 1) / 10;
          a.sheet(at(x, 1), at(x1, 1), at(x1, 0), at(x, 0), 0xffbf11, F.Canvas);
          a.sheet(at(x, 0), at(x1, 0), at(x1, 1), at(x, 1), 0xd98411, F.Canvas);
        }
        a.badge(v(0.556, 2.182, 0.096), 0.305, 0.092, 0xf34427);
        for (const y of [1.924, 2.611]) lash(a, v(0, y), 0.053, 3, 0.024, hemp);
      },
      this.ws.gloss,
      this.flag,
    );
    this.halo = this.ws.sprite(this.flag, v(0.481, 2.283, 0.117), 0xffd41e, 2.413, 0.466);
    stream(
      this.ws,
      'Banner sparkle',
      {
        count: 22,
        center: v(0.6, 2.03),
        spread: v(0.511, 0.365, 0.04),
        velocity: v(0.202, 0.46, 0.03),
        radius: [0.028, 0.112],
        color: 0xfff79f,
        end: 0xf7e54c,
        seconds: 0.632,
        additive: true,
      },
      this.flag,
    );
    this.guide = this.prop(
      'Home signal',
      (a) => {
        for (let j = 0; j < 3; j++)
          for (const side of [-1, 1]) {
            const p = v(0, 0.101, 1.052 + j * 0.352);
            a.beam(offset(p, 0.29 * side, 0, -0.209), p, 0.078, 0.103, 0xffff8e, F.Gilt, 0.029);
          }
      },
      this.ws.unlit,
    );
    for (const i of seats) {
      const base = this.ws.add('Flag camp');
      this.bases.push(base);
      this.prop(
        'Rally point',
        (a) => {
          a.body(
            v(),
            [
              [0.02, 1.262],
              [0.057, 1.255],
            ],
            color[i],
            F.Marble,
            26,
          );
          hoop(a, v(0, 0.067), 1.221, 0.058, 0xfff4d7);
          coverFloor(a, v(0, 0.076), 0.651, 0xfffada);
          for (let j = 0; j < 10; j++)
            a.oval(radial(v(), (j * TAU) / 10, 0.947, 0.086), 0.069, 0.038, 0.063, gilt, F.Gilt, 7, 3);
        },
        this.ws.gloss,
        base,
      );
      this.circles.push(this.prop('Ranger halo', (a) => hoop(a, v(), 0.52, 0.044, color[i]), this.ws.unlit));
      this.shields.push(
        this.prop(
          'Possession',
          (a) => {
            hoop(a, v(), 0.638, 0.036, 0xffdc34);
            hoop(a, v(0, 0.222), 0.635, 0.021, 0xfffe93);
          },
          this.ws.unlit,
        ),
      );
      this.strikes.push(
        this.prop(
          'Flag reach',
          (a) => {
            const path = slots(15, (j) => radial(v(), (j / 14 - 0.5) * PI * 1.54, 1.326, 0.207));
            a.pipe(
              path,
              slots(15, (j) => 0.074 * Math.sin((PI * j) / 14) + 0.005),
              0xffefd2,
              F.Gilt,
              6,
            );
          },
          this.ws.unlit,
        ),
      );
    }
    g.seal();
  }
  protected draw(s: Capture) {
    this.frame(v(0, 0.471, 0.021), 20.17, 43.81, 0, 27.61);
    const owner = s.people[s.owner],
      focus = s.people[this.focus],
      target = s.flag;
    this.flag.visible = s.returnAt <= s.frame;
    const t = s.time;
    const shot = s.toss,
      seat = shot?.thrower ?? s.owner;
    // Upon a steal, pass the flag to the hand facing the carrier's base.
    // This also keeps it visible when several explorers crowd the centre.
    const hand = owner && s.homes[seat].x < 0 ? -1 : 1;
    this.flag.position.set(
      target.x + (owner ? 0.462 * hand : 0),
      shot ? shot.y - 0.41 : owner ? 0.199 : 0.097,
      target.z + (owner ? 0.274 : 0),
    );
    this.flag.scale.setScalar(shot ? 0.717 : 1);
    this.flag.scale.x *= hand;
    if (owner) this.flag.scale.y = 0.875;
    this.landing.visible = !!shot;
    this.pass.visible = seat >= 0;
    const blocked = owner && s.blocked(s.owner);
    if (seat >= 0) {
      const dest = s.homes[seat];
      this.pass.position.set(target.x, 0.195, target.z);
      this.pass.rotation.y = yawTo(dest.x - target.x, dest.z - target.z);
      this.pass.scale.z = Math.max(0.01, Math.hypot(dest.x - target.x, dest.z - target.z));
      (this.pass.material as T.MeshBasicMaterial).color.setHex(shot ? 0xffe44c : blocked ? 0xff3c3c : 0x1aff8d);
      if (shot) this.landing.position.set(shot.x, 0.143, shot.z);
      else if (owner && !owner.ready && this.local.includes(seat))
        this.ui.caption(
          'pass',
          v(dest.x, 0.637, dest.z),
          blocked ? '相手がいる！' : '投げよう！',
          blocked ? 'danger' : 'good',
          'raise',
        );
    }
    this.flag.rotation.z = (owner ? -0.231 * hand : 0) + 0.093 * Math.sin(4.7 * t);
    this.flag.rotation.y = shot ? (s.frame - shot.at) * 0.13 : 0.271 * Math.sin(3.38 * t);
    this.flag.rotation.x = shot ? 0.581 : 0;
    this.halo.scale.setScalar(2.311 + 0.393 * Math.sin(7.45 * t));
    this.guide.visible = !!owner && this.local.includes(s.owner);
    if (this.guide.visible) {
      const home = s.homes[s.owner];
      this.guide.position.set(target.x, 0.056, target.z);
      this.guide.rotation.y = yawTo(home.x - target.x, home.z - target.z);
    }
    for (const i of seats) {
      const p = s.people[i],
        home = s.homes[i],
        g = this.bases[i],
        q = this.circles[i],
        shield = this.shields[i],
        reach = this.strikes[i];
      g.visible = q.visible = s.mask[i];
      shield.visible = s.mask[i] && !!p.shield;
      reach.visible = s.mask[i] && !!p.reach;
      if (!s.mask[i]) continue;
      g.position.set(home.x, 0, home.z);
      q.position.set(p.x, 0.176, p.z);
      shield.position.set(p.x, 0.241, p.z);
      reach.position.set(p.x, 0.37, p.z);
      shield.rotation.y = t * 5.333;
      reach.rotation.y = p.face + 1.94 * (p.reach / 7 - 0.54);
      reach.scale.setScalar(1.04 - p.reach * 0.029);
      const motion: Motion = p.stun
        ? 'hit'
        : p.reach || (p.pass && s.frame - p.pass < 18)
          ? 'punch'
          : p.last && s.frame - p.last < 33
            ? 'cheer'
            : Math.hypot(p.vx, p.vz) > 0.132
              ? 'run'
              : 'idle';
      const body = this.actor(
        i,
        v(p.x, 0.149, p.z),
        p.face,
        motion,
        0.818,
        0.157,
        undefined,
        p.intercept && s.frame - p.intercept < 30
          ? 'カット ＋4'
          : p.last && s.frame - p.last < 32
            ? '旗 ＋30'
            : (i === s.owner ? '旗 ' : '') + s.scores[i] + '点',
      );
      if (p.dash) body.rotation.x = 0.28;
    }
    this.ui.ribbon(
      !this.flag.visible
        ? '次の旗が出現！'
        : shot
          ? shot.thrower === this.focus
            ? 'いけ！'
            : '旗を横取り！'
          : s.owner === this.focus
            ? owner.ready
              ? '自分の陣地へ！'
              : blocked
                ? '赤い線に注意！'
                : '緑なら投げよう！'
            : s.owner < 0
              ? '中央で旗を奪おう'
              : owner.shield
                ? s.owner + 1 + 'P を追いかけよう'
                : s.owner + 1 + 'P から奪おう',
      shot
        ? '送球中！'
        : s.owner === this.focus
          ? '旗 30点'
          : owner?.shield
            ? '無敵 ' + timeLeft(owner.shield) + ' 秒'
            : focus.cool
              ? '回復中'
              : 'ダッシュ可',
      owner?.shield ? owner.shield / owner.guard : 1 - focus.cool / 92,
    );
  }
}

function briar(d: Clay) {
  const red = 0xff3417;
  d.pipe(
    slots(15, (k) => v(0.31 * Math.sin((TAU * k) / 14), 0.344 * Math.cos((TAU * k) / 14), 0.026)),
    0.136,
    red,
    F.Marble,
    8,
  );
  for (let k = 0; k < 8; k++) {
    const a = (k * TAU) / 8,
      p = (r: number) => v(Math.sin(a) * r, Math.cos(a) * r, 0.073);
    d.post(p(0.274), p(0.592), 0.123, 0xffb119, F.Gilt, 7, 0.007);
  }
  d.oval(v(0, 0, 0.104), 0.31, 0.309, 0.215, 0x9e000c, F.Marble);
  for (const side of [-1, 1])
    d.beam(
      v(side * 0.139, -0.148, 0.311),
      v(-side * 0.139, 0.148, 0.311),
      0.068,
      0.071,
      0xffffdd,
      F.Plain,
      0.021,
    );
}
function fruit(d: Clay) {
  d.oval(v(), 0.312, 0.352, 0.311, 0xfda508, F.Marble);
  d.oval(v(0.016, 0.078, 0.224), 0.246, 0.218, 0.136, 0xffb600, F.Marble);
  d.badge(v(0, 0.032, 0.361), 0.172, 0.049, 0xfff964);
  d.post(v(0, 0.241), v(0.113, 0.567), 0.044, 0x834c21, F.Bark);
  blade(d, v(0.076, 0.413), 1.32, 0.482, 0.149, 0.231, 0.141, 0x65cd19, 5);
  blade(d, v(0.062, 0.484), -1.24, 0.458, 0.155, 0.122, 0.169, 0x0c9e27, 5);
}
export class CanopyView extends SetScene<Canopy> {
  private readonly ropes: T.Group[] = [];
  private readonly runners: T.Mesh[] = [];
  private readonly meters: T.Mesh[] = [];
  private readonly stamina: T.Mesh[] = [];
  private readonly briars: Repeater;
  private readonly nectar: Repeater;
  private readonly flowers: Repeater;
  private readonly glints: T.Sprite[] = [];
  private readonly haze: T.Group;
  private readonly top: T.Group[] = [];
  constructor(ctx: MiniContext) {
    super(ctx, 63, 16);
    const g = new Grove(this.ws, 63),
      d = g.art,
      r = g.rng;
    g.canopy(-22, -0.92, 27, 0, 34);
    g.river(0, -3, 57, 76, -1.35, true);
    g.waterfall(v(-2.34, -1.15, -16.47), 7.11, 39.11, true);
    g.waterfall(v(8.462, -1.15, -22.71), 9.7, 37.11);
    for (let j = 0; j < 7; j++) {
      const x = (j - 3) * 5.122,
        z = -8.51 + r.between(-1.47, 1.209);
      const spine = slots(12, (k) =>
        v(x + 0.44 * Math.sin(0.82 * k + j), -1.31 + 5.235 * k, z + 0.683 * Math.cos(0.72 * k)),
      );
      d.pipe(
        spine,
        slots(12, (k) => 1.767 - k * 0.059),
        r.pick([0x704224, 0x5e3624, 0x402729]),
        F.Bark,
        9,
      );
      for (let h = 3; h < 52; h += 3.422) {
        const from = v(x, h, z),
          end = v(x + 0.942 * r.between(-2.79, 2.54), h + 1.345, z + 2.41);
        d.pipe([from, offset(from, 0.72, 0.31, 1.65), end], [0.441, 0.328, 0.196], wood, F.Bark, 7);
        g.green.oval(end, 2.381, 0.611, 1.68, r.pick([0x1a6a21, 0x226d30, 0x20602b, 0x24782b]), F.Moss, 7, 4);
        tuft(g.green, r, offset(end, 0, 0.45), 1.38, 6);
        const trail = slots(7, (k) =>
          offset(end, 0.231 * Math.sin(0.82 * k), -0.468 * k, 0.111 * Math.cos(0.944 * k)),
        );
        if (j % 2 === 0) vine(g.green, trail, 0.246);
      }
    }
    this.haze = this.ws.add('High forest atmosphere');
    stream(
      this.ws,
      'Clouds below the canopy',
      {
        count: 61,
        center: v(0, -1.77, -10.82),
        spread: v(19.8, 6.19, 4.31),
        velocity: v(0.28, 0.22, 0.21),
        vary: v(0.41, 0.362, 0.303),
        seconds: [4.6, 8.11],
        radius: [2.61, 6.23],
        color: 0xc1fdfe,
        end: 0xd0ffff,
        alpha: 0.21,
        growth: 1.42,
        smoke: true,
      },
      this.haze,
    );
    stream(
      this.ws,
      'Rising pollen',
      {
        count: 81,
        center: v(0, -1.13, -1.32),
        spread: v(10.097, 4.831, 1.661),
        velocity: v(0.168, 0.434, 0.11),
        vary: v(0.216, 0.326, 0.144),
        seconds: [3.76, 6.31],
        radius: [0.032, 0.084],
        color: 0xfbf99f,
        end: 0xfff7bb,
        alpha: 0.89,
        additive: true,
      },
      this.haze,
    );
    for (const side of [-1, 1]) {
      const line = slots(12, (j) => v(10.221 * side + 0.722 * Math.sin(0.81 * j), j * 5 - 2, -1.712));
      d.pipe(line, 1.27, wood, F.Bark, 11);
      for (let j = 0; j < 13; j++) {
        const p = v(9.693 * side, 4.28 * j - 0.92, -0.557);
        g.bloom(p, 0.96);
        hibiscus(g.green, offset(p, -side * 0.247, 0.984, 0.127), 1.332, 0xff362a, side * 0.296);
      }
    }
    this.briars = new Repeater(this.root, this.prop('Scarlet burr', briar, this.ws.gloss), 48);
    this.flowers = new Repeater(
      this.root,
      this.prop(
        'Resting flowers',
        (a) => {
          a.pipe(
            slots(14, (k) => v((k / 13 - 0.5) * 3.458, -0.051 + 0.132 * Math.cos(k * 1.031), 0)),
            0.048,
            0x49dc99,
            F.Cord,
            7,
          );
          for (let j = -1; j <= 1; j++) {
            const pt = v(j * vineGap, 0, 0.091);
            hibiscus(a, pt, 1.476, 0xff6bcc);
            for (let k = 0; k < 2; k++)
              a.oval(offset(pt, k ? 0.376 : -0.376, -0.133), 0.193, 0.067, 0.036, 0x8dff4e, F.Leaf, 8, 4);
          }
        },
        this.ws.gloss,
      ),
      16,
    );
    this.nectar = new Repeater(this.root, this.prop('Golden stamina fruit', fruit, this.ws.gloss), 16);
    for (let j = 0; j < 16; j++) this.glints.push(this.ws.sprite(this.root, v(), 0xffc30a, 1.56, 0.636));
    for (const i of seats) {
      const frame = this.ws.add('Climbing vines');
      this.ropes.push(frame);
      this.prop(
        'Lianas',
        (a) => {
          for (const col of [-1, 0, 1]) {
            const x = col * vineGap;
            const path = slots(106, (k) => v(x + 0.044 * Math.sin(k * 2.864), -0.421 + 0.491 * k, -0.184));
            a.pipe(path, 0.086, 0x4c981d, F.Cord, 7);
            for (let k = 1; k < 102; k += 3) {
              const p = path[k];
              blade(a, p, k % 2 ? 1.51 : -1.44, 0.359, 0.111, 0.131, 0.28, k % 2 ? 0x82b913 : 0x88c61c, 4);
              if (k % 9 === 1) lash(a, p, 0.091, 2, 0.019, hemp);
            }
          }
          for (const y of [0, canopyTop]) {
            const p = v(0, y - 0.21, -0.11);
            a.block(p, 4.02, 0.273, 1.93, wood, F.Plank, 0.086);
            a.block(offset(p, 0, 0.157), 3.94, 0.113, 1.82, color[i], F.Marble, 0.074);
            for (const x of [-1.82, 1.82]) {
              a.post(offset(p, x, 0, -0.32), offset(p, x, 1.644, -0.32), 0.103, wood, F.Timber, 8);
              a.oval(offset(p, x, 1.687, -0.32), 0.159, 0.161, 0.156, gilt, F.Gilt);
            }
          }
        },
        this.ws.matte,
        frame,
      );
      const finish = this.ws.add('Canopy finish', v(0, canopyTop + 0.711, -0.558), frame);
      this.prop(
        'Woven finish',
        (a) => {
          bunting(a, v(-1.84, 0.59), v(1.84, 0.59), 0.51, 11, [color[i], 0xffffff, gilt]);
          a.badge(v(0, 1.167), 0.55, 0.123, gilt);
        },
        this.ws.gloss,
        finish,
      );
      this.top.push(finish);
      this.runners.push(
        this.prop(
          'Climber sash',
          (a) => {
            a.block(v(), 1.26, 0.242, 0.066, color[i], F.Marble, 0.077);
            a.block(v(0, 0, 0.033), 1.093, 0.125, 0.052, 0x152540, F.Marble, 0.032);
          },
          this.ws.gloss,
        ),
      );
      this.stamina.push(
        this.prop(
          'Energy',
          (a) => a.block(v(0.518), 1.037, 0.081, 0.046, 0xaff719, F.Marble, 0.023),
          this.ws.unlit,
        ),
      );
      this.meters.push(
        this.prop(
          'Handhold',
          (a) => {
            a.post(v(-0.307, 0), v(0.311, 0), 0.042, hemp, F.Timber, 7);
            for (const k of [-1, 1]) a.oval(v(k * 0.293, 0), 0.071, 0.079, 0.074, color[i], F.Marble, 8, 4);
          },
          this.ws.gloss,
        ),
      );
    }
    g.seal();
  }
  protected draw(s: Canopy) {
    const watch = this.local.filter((i) => s.mask[i] && !s.people[i].finished);
    const candidates = watch.length ? watch : s.active;
    const progress = candidates.reduce((sum, i) => sum + s.people[i].y, 0) / candidates.length;
    const party = s.active.length;
    const middle = progress + 2.044;
    const width = party === 4 ? 19.26 : party === 3 ? 16.721 : 14.79;
    this.frame(v(0, middle, -0.132), width, 4.221, 0, 25.59);
    this.haze.position.y = middle;
    let glints = 0;
    for (const glint of this.glints) glint.visible = false;
    for (const i of seats) {
      const p = s.people[i],
        frame = this.ropes[i],
        sash = this.runners[i],
        fuel = this.stamina[i],
        bar = this.meters[i];
      frame.visible = sash.visible = fuel.visible = bar.visible = s.mask[i];
      if (!s.mask[i]) continue;
      // Scroll each vine past its racer as on four moving climbing walls. All
      // obstacle distances are relative to that racer's actual metre reading.
      const x = this.lane(i, 4.367),
        y = progress + Math.tanh((p.y - progress) * 0.241) * 1.287;
      frame.position.set(x, y - p.y, 0);
      const t = p.changing ? (s.frame - p.changing) / 13 : 0;
      const z = 0.173 + 0.537 * Math.sin(PI * t),
        swing = 0.068 * Math.cos(4.71 * p.steps);
      const q = v(x + p.x, y, z);
      const pose: Motion = p.finished
        ? 'cheer'
        : p.stun
          ? 'hit'
          : p.winded
            ? 'tired'
            : p.changing
              ? 'jump'
              : p.pace > 0.17
                ? 'run'
                : 'ride';
      const hero = this.actor(
        i,
        q,
        p.finished ? 0 : PI - 0.129 + swing,
        pose,
        0.932,
        null,
        p.steps * 0.57,
        p.finished
          ? '到着！'
          : p.winded
            ? '休憩'
            : p.stun
              ? '！'
              : p.charge
                ? 'ひと休み'
                : s.near(i) >= 0
                  ? '手を離す'
                  : p.surge
                    ? '加速！'
                    : s.order.indexOf(i) + 1 + '位',
      );
      hero.rotation.z = swing;
      bar.visible = !p.finished && !p.changing && !p.stun;
      bar.position.copy(q);
      bar.position.add(v(0, 0.806 + swing, -0.203));
      sash.position.copy(q);
      sash.position.add(v(0, -0.146, 0.391));
      fuel.position.copy(sash.position).add(v(-0.518, 0, 0.059));
      fuel.scale.x = Math.max(0.019, p.stamina);
      for (const [k, h] of s.flowers.entries()) {
        const height = y + h - p.y;
        if (p.bloom & (1 << k) || height < middle - 7 || height > middle + 7) continue;
        this.flowers.model.position.set(x, height, 0.035);
        this.flowers.model.scale.y = 1 + 0.124 * Math.sin(3.6 * s.time);
        this.flowers.add();
      }
      for (let j = p.next; j < s.branches.length; j++) {
        const b = s.branches[j],
          height = y + b.height - p.y;
        if (height > middle + 6.3) break;
        this.briars.model.position.set(x + (b.thorns - 1) * vineGap, height, 0.087);
        this.briars.model.rotation.z = 0.181 * Math.sin(5.53 * s.time + j);
        this.briars.add();
        if (b.nectar >= 0) {
          const q = this.nectar.model.position;
          q.set(x + (b.nectar - 1) * vineGap, height, 0.116);
          this.nectar.model.rotation.y = 0.399 * Math.sin(4.621 * s.time);
          this.nectar.add();
          const lamp = this.glints[glints++];
          lamp.visible = true;
          lamp.position.copy(q);
        }
      }
    }
    this.briars.finish();
    this.flowers.finish();
    this.nectar.finish();
    const p = s.people[this.focus];
    this.ui.ribbon(
      p.finished
        ? 'てっぺん！'
        : p.winded
          ? 'ひと休み'
          : s.near(this.focus) >= 0
            ? '花で手を離そう！'
            : p.surge
              ? 'ぐんぐん登ろう！'
              : p.stamina < 0.22
                ? '手を離そう'
                : '体力',
      Math.round(p.stamina * 100) + '%　' + Math.floor(p.y) + ' m',
      p.stamina,
    );
  }
}
