import { Volcanic, Rings, type MiniContext, clamp } from './base';
import { Batch, Copies, Skin, brass, copper, v, polar, tau, pick, slate, at, belt, emberBall } from './models';
import { Shower, FIELD, DASH, healing, CORE } from '../sim/meteor';
import { shards } from '../../feature/stage/lava';

function caldera() {
  const b = new Batch(1829),
    r = FIELD + 0.34;
  b.rod(v(0, -5), v(0, -0.087), r * 0.91, 0x413542, Skin.Crags, 28, r);
  for (let j = 0; j < 31; j++) {
    const a = (tau * j) / 31;
    b.rock(polar(a, r - 0.34, -3.61), 0.84, 3.12 + b.random() * 0.42, 0.78, pick(b, slate), Skin.Crags, 6);
    if (j % 3 === 0) shards(b, polar(a, r + 0.38, -1.11), 0.56, 4);
  }
  const colors = [0x927169, 0xaa7962, 0x8c756f, 0xae817c, 0x988284];
  const steps = [1.04, 2.06, 3.02, 4.17, 5.37];
  b.rod(v(0, -0.1), v(), steps[0], 0xb68765, Skin.Stone, 14);
  for (let j = 1; j < steps.length; j++) {
    const n = j * 6 + 11,
      phase = j * 0.316;
    for (let i = 0; i < n; i++) {
      const a = (tau * i) / n + phase,
        u = a + tau / n;
      const radius = steps[j] - 0.011;
      const p = [
        polar(a + 0.004, steps[j - 1] + 0.012),
        polar(u - 0.004, steps[j - 1] + 0.012),
        polar(u - 0.003, radius),
        polar(a + 0.003, radius),
      ];
      const tint = pick(b, colors);
      b.quad(p[0], p[1], p[2], p[3], tint, Skin.Stone, 0.88, 1.16);
      for (let k = 0; k < 4; k++)
        b.quad(
          p[k],
          p[(k + 1) % 4],
          at(p[(k + 1) % 4], 0, -0.1, 0),
          at(p[k], 0, -0.1, 0),
          tint,
          Skin.Crags,
          0.76,
          0.28,
        );
    }
  }
  for (let j = 0; j < 19; j++) {
    const a = (j * tau) / 19;
    b.tri(
      polar(a - 0.079, 1.22, 0.007),
      polar(a + 0.079, 1.22, 0.007),
      polar(a, 1.96, 0.007),
      0xeacb81,
      Skin.Grit,
      0.91,
      0.73,
    );
    b.box(polar(a, 4.97, 0.012), 0.35, 0.02, 0.33, copper, Skin.Steel, 0, a);
  }
  belt(b, v(), 1.04, 0.007, brass, 0.034);
  belt(b, v(), 4.82, 0.007, brass, 0.031);
  belt(b, v(), 5.1, 0.007, brass, 0.044);
  b.seal(v(0, 0.012), 0.93, 6, v(1, 0, 0), v(0, 0, -1));
  b.ring(v(0, -0.19), r + 0.025, 0.07, 0xff4704, Skin.Melt, 60);
  return b;
}

export class ShowerView extends Volcanic<Shower> {
  private rocks;
  private marks;
  private readonly faces = [v(), v(), v(), v()];
  private readonly stone = this.material.clone();
  private springs;
  constructor(ctx: MiniContext) {
    super(ctx, 'rim', 9, true);
    this.rocks = new Copies(this, emberBall(), 28);
    this.marks = new Rings(this, 28);
    // Fade only an intervening meteor, using the character positions in view
    // space. Screen-space dithering keeps the instanced rocks depth sorted and
    // avoids stacking dozens of translucent pieces over a player's face.
    this.rocks.mesh.material = this.stone;
    this.stone.customProgramCacheKey = () => 'volcano-falling-rock-v1';
    this.stone.onBeforeCompile = (shader, render) => {
      this.material.onBeforeCompile(shader, render);
      shader.uniforms.faceCenters = { value: this.faces };
      shader.fragmentShader =
        'uniform vec3 faceCenters[4];\n' +
        shader.fragmentShader.replace(
          '#include <clipping_planes_fragment>',
          `
         #include <clipping_planes_fragment>
         vec3 rayPoint = vViewPosition;
         float cover = 1.0;
         for(int j=0;j<4;j++){
           vec3 actor=faceCenters[j];
           if(actor.z<=rayPoint.z)continue;
           vec2 gap=actor.xy-rayPoint.xy*(actor.z/rayPoint.z);
           float dist=length(gap*vec2(1.,.78));
           cover=min(cover,.076+.924*smoothstep(.526,.815,dist));
         }
         if(cover<.999){
           float stipple=fract(52.982*fract(dot(gl_FragCoord.xy,vec2(.0671,.005838))));
           if(stipple>cover)discard;
         }
        `,
        );
    };
    const spring = new Batch();
    spring.rod(v(0, 0.05), v(0, 0.13), 0.52, 0x1567dd, Skin.Steel, 15);
    spring.ring(v(0, 0.14), 0.47, 0.044, 0x55ffef, Skin.Melt, 20);
    spring.box(v(0, 0.15), 0.68, 0.064, 0.21, 0xeeffff, Skin.Melt, 0.021);
    spring.box(v(0, 0.153), 0.21, 0.064, 0.68, 0xeeffff, Skin.Melt, 0.021);
    this.springs = new Copies(this, spring, 4, false);
    caldera().mesh(this.root, this.material);
    this.landscape.floor.position.y = -1.33;
  }
  protected present(s: Shower) {
    const t = s.time;
    const crowded = this.panels.length > 1 && this.camera.aspect > 1.24;
    this.cameraTo(
      v(0.32 * Math.sin(t * 0.39), 9.7, 12.9),
      v(0, 0.56, crowded ? 1.11 : 0.44),
      13.82,
      crowded ? 11.86 : 10.82,
      t,
    );
    this.stone.map = this.material.map;
    for (const [i, f] of this.faces.entries()) {
      const p = s.people[i];
      if (!s.enabled[i] || p.lost) f.set(0, 0, -1);
      else f.set(p.x, 1.22, p.z).applyMatrix4(this.camera.matrixWorldInverse).negate();
    }
    this.rocks.clear();
    this.marks.clear();
    this.springs.clear();
    let open = false;
    for (const b of s.rocks) {
      const left = (b.impact - s.frame) / 60,
        progress = clamp((s.frame - b.drop) / (b.impact - b.drop));
      const cool = healing(b, s.frame);
      if (cool) {
        open = true;
        this.marks.add(b.x, 0.084, b.z, CORE, cool, 0x00c8fd, 1);
        this.springs.at(b.x, 0.059 + 0.057 * Math.sin(5 * t), b.z, 1, 0, 0.19);
        this.spray.add(b.x, 0.47, b.z, 2.26, 2.26, 0x22ebff, 0.48);
        for (let j = 0; j < 7; j++) {
          const u = (t * 1.49 + j / 7) % 1;
          this.spray.add(
            b.x + 0.56 * Math.cos(6 * u + j),
            0.2 + u,
            b.z + 0.56 * Math.sin(6 * u + j),
            0.12,
            0.27,
            0x82ffff,
            1 - u,
            3,
          );
        }
      } else if (left > 0) {
        const high = 0.27 + 5.74 * (1 - progress * progress);
        const x = b.x + (1 - progress) * b.vx,
          z = b.z + (1 - progress) * b.vz;
        const r = b.radius * 0.36;
        this.rocks.at(x, high, z, r, t * 3 + b.id, t * 2.17, b.id);
        this.marks.add(
          b.x,
          0.063,
          b.z,
          b.radius,
          1 - progress,
          left < 0.28 ? 0xff5507 : 0xed080a,
          0.82 + 0.17 * Math.cos(t * 14),
        );
        const size = left < 0.32 ? 1.36 : 1;
        this.spray.add(x, high, z, r * 3.8, r * 3.96, 0xff4302, 0.57 * size);
        for (let k = 0; k < 18; k++) {
          const u = (t * 2.27 + k * 0.618) % 1;
          this.spray.add(
            x + 0.32 * Math.cos(k * 4.62) + b.vx * u * 0.24,
            high + u * 2.71,
            z + 0.31 * Math.sin(k) + b.vz * u * 0.24,
            0.24 * (1 - u),
            0.57 * (1 - u),
            k % 3 ? 0xffcd0b : 0xff4d03,
            1 - u,
            4,
          );
        }
      } else if (left > -0.61) {
        const u = -left / 0.61;
        this.marks.add(b.x, 0.045, b.z, b.radius * (0.6 + 0.58 * u), 0, 0xee420b, 1 - u);
        for (let j = 0; j < 24; j++) {
          const a = (tau * j) / 24,
            r = b.radius * u * (0.65 + (j % 4) * 0.23);
          const x = b.x + Math.sin(a) * r,
            z = b.z + Math.cos(a) * r,
            y = 0.11 + u * (1 - u) * (2 + (j % 4) * 1.81);
          const size = 0.13 + (j % 4) * 0.092;
          this.spray.add(x, y, z, size, size * 1.39, j % 3 ? 0xffab07 : 0x553239, 1 - u, 4, t * 2.69);
        }
      }
    }
    for (const i of s.active) {
      const p = s.people[i],
        a = this.actors[i],
        age = (s.frame - p.lost) / 60;
      if (p.lost && age > 0.76) a.hide();
      else {
        a.position(p.x, p.lost ? -1.77 * age : 0.026, p.z, p.yaw, 0.97);
        a.setAction(
          p.lost ? 'fall' : p.stun ? 'hit' : p.dash ? 'punch' : p.speed > 0.63 ? 'run' : 'idle',
          t,
          1,
          p.dash ? 0.22 - p.dash / 60 : p.speed > 0.63 && !p.stun && !p.lost ? p.stride / 3.91 : undefined,
        );
        if (!p.lost)
          a.label(
            this.labels,
            1.91,
            p.stun ? '−1' : s.frame - p.healed < 34 ? '回復 +1' : s.frame - p.last < 18 ? 'ギリギリ！' : '',
          );
        if (p.shield && !p.lost) {
          this.spray.add(p.x, 0.79, p.z, 2.33, 2.22, 0xffd472, 0.54 + 0.31 * Math.cos(t * 18), 2);
        }
        this.sprint(p, 0, t, i);
      }
      const panel = this.slots.get(i);
      if (!panel) continue;
      if (p.lost) panel.info('観戦中', s.order.indexOf(i) + 1 + '位', 'lost').gauge();
      else
        panel
          .info(
            '♥'.repeat(p.hp),
            p.hp < 3 && open && !p.cool ? '青へダッシュ' : 'ダッシュ',
            p.stun ? 'alert' : !p.cool ? 'nice' : '',
          )
          .gauge(1 - p.cool / DASH, '#5df7ee');
    }
    this.burst(s);
  }
}
