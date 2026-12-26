import * as T from 'three';
import { noise } from '../../feature/stage/weather';
import { Volcanic, paint, type MiniContext, clamp } from './base';
import { Escape, segment, path, RAIL, GLIDE, END, gust } from '../sim/escape';
import { Batch, Copies, Skin, v, axisZ, tau, iron, brass, copper, bronze, medallion, polar } from './models';
import { wagon } from './rollingStock';
import { barrel, palm, pennants } from '../../feature/stage/island';

function plateau() {
  const b = new Batch(156);
  b.box(v(0, -0.62), 4.19, 1.17, 1.616, 0x765457, Skin.Crags, 0.104);
  for (let j = -1; j <= 1; j++)
    b.box(v(j * 1.38, -0.09), 1.368, 0.214, 1.578, j ? 0x9e6b57 : 0x9e795d, Skin.Stone, 0.044);
  for (const side of [-1, 1]) b.box(v(side * 2.01, 0.062), 0.119, 0.114, 1.622, brass, Skin.Steel, 0.021);
  return b;
}
function tracks() {
  const b = new Batch();
  for (const side of [-1, 1]) {
    b.box(v(side * 0.678, -0.406), 0.39, 0.44, 1.68, 0x833616, Skin.Wood, 0.04);
    b.box(v(0, -0.17, 0.36 * side), 2.57, 0.166, 0.36, 0xb8622d, Skin.Deck, 0.039);
    b.box(v(0.73 * side, -0.054), 0.145, 0.141, 1.691, iron, Skin.Steel, 0.025);
    b.box(v(0.73 * side, 0.013), 0.178, 0.038, 1.691, 0xe6c496, Skin.Steel, 0.012);
    for (const d of [-1, 1])
      b.rod(v(side * 0.94, -0.11, d * 0.36), v(side * 0.94, 0.037, d * 0.36), 0.084, copper, Skin.Steel, 6);
  }
  return b;
}
function chute(tint: number) {
  const b = new Batch();
  const pt = (k: number, h: number) => {
    const a = (k * tau) / 12;
    const r = 1.31 * Math.sin(h * Math.PI * 0.5);
    return polar(a, r, 2.46 + 0.896 * Math.cos(h * Math.PI * 0.5));
  };
  for (let k = 0; k < 12; k++) {
    for (let j = 0; j < 5; j++) {
      const h = j / 5,
        a = pt(k, h),
        c = pt(k + 1, h);
      const p = pt(k, h + 0.2),
        q = pt(k + 1, h + 0.2);
      b.quad(a, c, q, p, k % 2 ? tint : 0xfffbe1, Skin.Cloth, 1.41, 1);
      b.rod(a, p, 0.016, brass, Skin.Grit, 4);
    }
    const bottom = pt(k, 1);
    b.rod(bottom, pt(k + 1, 1), 0.031, 0xffd762, Skin.Rope, 5);
    b.rod(
      bottom,
      v(0.36 * Math.sign(bottom.x), 0.83, 0.24 * Math.sign(bottom.z)),
      0.017,
      0xfff8e7,
      Skin.Rope,
      4,
    );
  }
  b.ball(v(0, 3.11), 0.11, 0.08, 0.11, brass, Skin.Steel, 7, 4);
  return b;
}
function hoop() {
  const b = new Batch();
  b.ring(v(), 1.41, 0.109, brass, Skin.Steel, 25, axisZ, 7);
  b.ring(v(), 1.31, 0.042, 0xffe62f, Skin.Melt, 24, axisZ, 5);
  for (let j = 0; j < 10; j++) {
    const a = (j * tau) / 10;
    b.ball(
      v(Math.sin(a) * 1.41, Math.cos(a) * 1.41),
      0.157,
      0.147,
      0.143,
      j % 2 ? 0xf82818 : 0xfff5a9,
      Skin.Grit,
      6,
      4,
    );
  }
  return b;
}

// Sample the wave field in race space so neighboring sections share a crest.
// The four sections advance independently as each racer's speed changes.
function bay() {
  const b = new Batch();
  b.grid(9, 4, 0xffffff, Skin.Grit, (u, w) => v((u - 0.5) * 4.324, 0, (w - 0.5) * 1.605));
  return b;
}
function water(time: T.IUniform<number>, distance: T.IUniform<number>) {
  return new T.ShaderMaterial({
    side: T.DoubleSide,
    uniforms: { t: time, d: distance },
    vertexShader: `
    uniform float t,d;
    varying vec2 p;
    varying float side;
    void main(){
      vec4 pos=modelMatrix*instanceMatrix*vec4(position,1.);
      p=vec2(pos.x,pos.z-d);
      side=position.x/2.16;
      pos.y+=.097*sin(3.83*p.y+1.2*sin(1.6*p.x)+t*3.1)+.052*cos(2.1*p.x+1.7*p.y-t*3.7);
      gl_Position=projectionMatrix*viewMatrix*pos;
    }`,
    fragmentShader: `
    uniform float t;
    varying vec2 p;
    varying float side;
    ${noise}
    void main(){
      vec2 q=p*vec2(.71,1.21);
      float a=octave(q*.61+vec2(.11*t, .32*t));
      float b=mist(q*vec2(2.04,4.93)+a*3.-t*.71);
      float c=mist(q*vec2(3.16,8.43)+vec2(t,-t)+b*.76);
      float crest=a*.48+b*.28+c*.24;
      float foam=smoothstep(.72,1.18,abs(side)+.42*(b-.4));
      float glint=smoothstep(.668,.798,crest);
      vec3 color=mix(vec3(.001,.078,.211),vec3(.003,.713,.775),smoothstep(.19,.68,crest));
      color+=glint*vec3(1.25,1.16,1.24)+foam*vec3(.62,.83,.89);
      gl_FragColor=vec4(color,1.);
      #include <tonemapping_fragment>
      #include <colorspace_fragment>
    }`,
  });
}
function finish() {
  const b = new Batch();
  b.box(v(0, -0.62, -2.19), 4.33, 1.23, 8.67, 0xffd888, Skin.Sand, 0.193);
  for (const side of [-1, 1]) b.rod(v(1.93 * side, 0), v(1.93 * side, 3.43), 0.091, copper, Skin.Steel, 8);
  for (let j = 0; j < 13; j++)
    for (let k = 0; k < 2; k++) {
      b.box(
        v((j - 6) * 0.3, 2.84 + 0.297 * k),
        0.304,
        0.297,
        0.086,
        (j + k) % 2 ? 0x242439 : 0xffffff,
        Skin.Grit,
      );
    }
  pennants(b, v(-1.92, 2.66), v(1.92, 2.66), 0.139, 8, [0xffab02, 0xff6619], 0.32);
  palm(b, v(1.3, 0, -4.4), 4.3, 0.16, 0.64, 0.36);
  return b;
}
const line = (d: number) =>
  0.8 * Math.min(d, RAIL) + 0.548 * clamp(d - RAIL, 0, GLIDE - RAIL) + 0.718 * Math.max(0, d - GLIDE);

export class EscapeView extends Volcanic<Escape> {
  private floor;
  private track;
  private surf;
  private readonly tide = { value: 0 };
  private readonly distance = { value: 0 };
  private goal;
  private gap;
  private cart;
  private sky;
  private token;
  private ring;
  private crates;
  private danger;
  constructor(ctx: MiniContext) {
    super(ctx, 'rim', 15, true, 3.38);
    this.floor = new Copies(this, plateau(), 99, false);
    this.track = new Copies(this, tracks(), 99, false);
    this.surf = new Copies(this, bay(), 99, false);
    this.surf.mesh.material = water(this.tide, this.distance);
    this.goal = new Copies(this, finish(), 4, false);
    this.cart = this.actors.map((_a, i) => wagon(paint[i]).mesh(this.root, this.material));
    this.sky = this.actors.map((_a, i) => chute(paint[i]).mesh(this.root, this.material));
    const slit = new Batch();
    slit.box(v(0, 0.048), 4.11, 0.063, 1.13, 0xff5207, Skin.Melt, 0.032);
    for (const side of [-1, 1])
      slit.box(v(0, 0.087, side * 0.49), 4.13, 0.051, 0.14, 0xffc01d, Skin.Melt, 0.024);
    this.gap = new Copies(this, slit, 14, false);
    const coin = new Batch();
    medallion(coin, v(), 0.374);
    this.token = new Copies(this, coin, 16, false);
    this.ring = new Copies(this, hoop(), 19, false);
    const c = new Batch();
    barrel(c, v(), 0.9);
    this.crates = new Copies(this, c, 16);
    const chevron = new Batch();
    chevron.box(v(0, 1.273), 1.4, 0.97, 0.11, 0xbc1216, Skin.Grit, 0.047);
    chevron.rod(v(0, -0.4), v(0, 1.04), 0.071, bronze, Skin.Steel, 6);
    for (const side of [-1, 1])
      chevron.beam(v(-0.41, 1.27 + side * 0.34, 0.087), v(0.41, 1.27, 0.087), 0.14, 0.092, 0xffec51, Skin.Melt);
    this.danger = new Copies(this, chevron, 12, false);
  }
  protected present(s: Escape) {
    const ids = s.active.slice().sort(),
      t = s.time;
    const mean = ids.reduce((sum, i) => sum + s.people[i].d / ids.length, 0);
    this.tide.value = t;
    this.distance.value = line(mean);
    const spacing = 4.32;
    this.cameraTo(
      v(0, 7.89, 14.53),
      v(0, 1.09, 1.91),
      ids.length * 5.45 + 1.94,
      Math.max(9.33, ids.length * 3.06),
      t,
    );
    this.light(0, 1.79, 0.1);
    for (const m of [
      this.floor,
      this.track,
      this.surf,
      this.goal,
      this.gap,
      this.ring,
      this.crates,
      this.danger,
      this.token,
    ])
      m.clear();
    for (const [i, model] of this.cart.entries()) {
      const p = s.people[i],
        actor = this.actors[i],
        canopy = this.sky[i];
      model.visible = canopy.visible = false;
      if (!s.enabled[i]) continue;
      const lx = spacing * (ids.indexOf(i) - (ids.length - 1) * 0.5);
      const mode = segment(p.d),
        car = mode === 1,
        fly = mode === 2 && !p.finish;
      const lane = (d: number) => lx + path(d, s.course);
      const z = 2.13 + clamp((mean - p.d) * 0.069, -1.27, 1.14),
        origin = line(p.d);
      const Z = (d: number) => z + origin - line(d);
      for (let j = -3; j <= 19; j++) {
        const center = (Math.round(origin / 1.6) + j) * 1.6;
        const zz = z + origin - center;
        const h = center - line(RAIL),
          d =
            center >= line(GLIDE)
              ? GLIDE + (center - line(GLIDE)) / 0.718
              : h < 0
                ? center / 0.8
                : RAIL + h / 0.548;
        if (d >= END - 2.15) continue;
        if (d < RAIL) this.floor.at(lx, 0, zz);
        else if (d < GLIDE) {
          const a = Math.atan2(lane(d - 1.46) - lane(d + 1.46), 1.6);
          this.track.at(lane(d), 0, zz, 1, a);
        } else this.surf.at(lx, -2.19, zz);
      }
      const end = Z(END);
      if (end > -26) this.goal.at(lx, 0, end);
      for (const event of s.course) {
        const zz = Z(event.d);
        if (zz < -24 || zz > z + 1) continue;
        const x = lane(event.d);
        if (event.kind === 'crevasse') {
          this.gap.at(x, 0, zz);
          for (let j = 0; j < 12; j++) {
            const k = (t * 1.73 + j * 0.618) % 1;
            this.spray.add(x - 1.82 + j * 0.33, 0.09 + k * 0.61, zz, 0.15, 0.38, 0xffc60b, 1 - k, 4);
          }
        } else if (event.kind === 'star' && event.d > p.d) this.token.at(x + event.x, 0.79, zz, 1, t * 3);
        else if (event.kind === 'hoop' && event.d > p.d) this.ring.at(x + event.x, 1.97, zz);
        else if (event.kind === 'barrel' && event.d > p.d) {
          for (const j of [-0.58, 0, 0.58]) this.crates.at(x + j, 0.076, zz, 0.87);
        } else if (event.kind === 'curve')
          this.danger.at(x + 1.26 * Math.sign(event.x), 0.45, zz, 1, event.x > 0 ? Math.PI : 0);
      }
      const x = lane(p.d) + p.x;
      const yaw = car ? Math.atan2(lane(p.d - 1) - lane(p.d + 1), 1.096) : -p.vx * 0.047;
      const altitude = fly ? clamp((END - p.d) / 10) * (0.94 + 0.19 * Math.cos(t * 3.22)) : 0;
      const y = (car ? 0.46 : 0.079) + p.h + altitude;
      const lean = fly ? p.vx * 0.035 : 0;
      actor.position(x, y, z, p.finish ? 0 : Math.PI + yaw, car ? 1.04 : 1.11, fly ? -2.15 : 0);
      actor.model.rotation.z = lean;
      actor.shadow.visible = !fly;
      actor.setAction(
        p.finish ? 'cheer' : p.stun ? 'hit' : car ? 'ride' : fly || p.h ? 'jump' : 'run',
        t,
        1,
        car ? t : fly ? 0.198 : p.h ? (s.frame - p.jump) / 60 : p.d / 4.81,
      );
      if (car) {
        model.visible = true;
        model.position.set(x, 0.04 + p.h, z);
        model.rotation.set(0, yaw, 0);
        if (p.braking || p.boost)
          for (let j = 0; j < 12; j++) {
            const u = (t * 5 + j * 0.618) % 1;
            this.spray.add(
              x + (j % 2 ? 1 : -1) * 0.73,
              0.12 + 0.43 * u,
              z + 0.41 + 1.56 * u,
              0.098,
              0.27,
              0xffcf09,
              1 - u,
              4,
              j % 2 ? 0.81 : -0.81,
            );
          }
      }
      if (fly) {
        canopy.visible = true;
        canopy.position.set(x, y, z);
        canopy.rotation.set(-0.139, yaw, -lean * 0.73);
      }
      if (p.stun) this.spray.burst(v(x, y + 0.79, z), (s.frame - p.lastHit) / 60, 1);
      if (p.boost) this.spray.add(x, y + 0.081, z + 0.29, 1.71, 0.67, 0xffde26, 0.51, 2);
      actor.label(
        this.labels,
        fly ? 3.18 : 1.94,
        p.finish ? s.order.indexOf(i) + 1 + '位' : p.stun ? '！' : '',
      );
      const slot = this.slots.get(i);
      if (!slot) continue;
      const next = s.next(i);
      const distance = next ? next.d - p.d : END - p.d;
      const brake = next?.kind === 'curve',
        jump = next?.kind === 'barrel' || next?.kind === 'crevasse';
      const soon = distance < (car ? 14 : 6);
      const text = brake
        ? 'ブレーキ'
        : jump
          ? 'ジャンプ'
          : next
            ? next.x > p.x
              ? '右へ →'
              : '← 左へ'
            : 'ゴール';
      if (p.finish) slot.info('ゴール！', (p.finish / 60).toFixed(2) + '秒', 'gold').gauge();
      else {
        const speed = car
          ? Math.round(p.speed * 3.6) + 'km/h'
          : fly
            ? gust(p.d) > 0
              ? '風 →'
              : '風 ←'
            : '火口';
        slot
          .info(text, speed, brake && soon && p.speed > 15.7 ? 'alert' : soon ? 'gold' : '')
          .gauge(clamp(1 - distance / (car ? 27 : 13)), soon ? '#ffae09' : '#55dcff');
      }
    }
  }
}
