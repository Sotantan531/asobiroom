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
function shoal() {
  const b = new Batch(140);
  b.rod(v(0, -0.49), v(0, 0.34), 1.37, 0xffce74, Skin.Sand, 13, 0.88);
  b.rod(v(0, 0.33), v(0, 0.51), 0.82, 0xffedb3, Skin.Sand, 13, 0.51);
  palm(b, v(-0.21, 0.44, 0.066), 2.18, -0.242, 0.92, 0);
  palm(b, v(0.39, 0.28, -0.46), 1.58, 0.18, 0.82, 0);
  for (let j = 0; j < 8; j++) {
    const a = j * 2.399;
    const p = polar(a, 1.02 + b.random() * 0.57, -0.35);
    b.rock(
      p,
      0.23 + b.random() * 0.31,
      0.14 + b.random() * 0.67,
      0.33 + b.random() * 0.41,
      j % 2 ? 0x66535a : 0x987769,
      Skin.Crags,
      7,
    );
  }
  b.ring(v(0, -0.035), 1.18, 0.086, 0xdffefe, Skin.Melt, 18);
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
      side=length(instanceMatrix[0].xyz)>2.?0.:position.x/2.16;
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
      vec2 ripple=q*vec2(7.1,16.71)+vec2(.12*t,-1.31*t)+b*1.61+c;
      float glitter=mist(ripple);
      float white=smoothstep(.53,.94,glitter*.46+b*.24+c*.23+.08);
      float foam=smoothstep(.871,1.13,abs(side)+.33*(b-.47)+.17*(glitter-.5));
      float glint=smoothstep(.683,.766,crest*.72+glitter*.28);
      float line=1.-smoothstep(.005,.058,abs(c+glitter*.26-.654));
      float flicker=pow(white,4.)*line;
      vec3 color=mix(vec3(.001,.056,.196),vec3(.001,.507,.63),smoothstep(.22,.71,crest));
      color+=vec3(.006,.141,.167)*(line*.49+glitter*.67);
      color+=glint*vec3(1.38,1.34,1.36)+foam*(.53+white)*vec3(.64,.86,.9)+flicker*3.1;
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
  private islands;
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
    this.floor = new Copies(this, plateau(), 124, false);
    this.track = new Copies(this, tracks(), 124, false);
    this.surf = new Copies(this, bay(), 125, false);
    this.islands = new Copies(this, shoal(), 11, false);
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
      this.islands,
      this.goal,
      this.gap,
      this.ring,
      this.crates,
      this.danger,
      this.token,
    ])
      m.clear();
    // The mine ends above the reef. Slide the coast past the camera in
    // the same world coordinates as the racers' wake, including transitions.
    const coast = 2.13 + line(mean) - line(GLIDE);
    this.landscape.back.position.y = -4.26 * clamp((coast + 2) / 32);
    if (coast > -24) {
      this.surf.at(0, -2.56, Math.min(coast, 14) - 31.6, 17, 0, 0, 0, undefined, 1, 40);
      for (let j = 0; j < 18; j++) {
        const z = coast - (j * 6.54 + 3.62 + Math.sin(j * 2.71) * 1.31);
        if (z < -32 || z > 12) continue;
        const side = j % 2 ? 1 : -1;
        const x = side * (ids.length * 2.16 + 1.67 + 0.53 * Math.cos(j * 9.14));
        const k = 0.95 + 0.158 * Math.sin(5.63 * j);
        this.islands.at(x, -2.32, z, k, j * 1.16);
        for (let n = 0; n < 13; n++) {
          const a = t * 0.41 + n * 2.399,
            u = (t * 1.53 + n * 0.618) % 1;
          const r = k * (1.06 + 0.73 * u);
          this.spray.add(
            x + Math.sin(a) * r,
            -2.34 + u * (1 - u) * 0.84,
            z + Math.cos(a) * r,
            k * 0.54,
            0.19,
            0xe6fbff,
            0.91 * (1 - u),
            1,
            0,
          );
        }
      }
    }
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
      // Portrait can see farther behind the racers than the board view.
      // Continue all materials past the near edge at the same sample spacing.
      for (let j = this.camera.aspect < 1.2 ? -10 : -6; j <= 20; j++) {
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
      actor.position(x, y, z, p.finish ? 0 : Math.PI + yaw, car ? 1.04 : fly ? 1.205 : 1.11, fly ? -2.15 : 0);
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
        canopy.scale.setScalar(1.09);
        // A projected shadow and moving glints connect the glider to its lane.
        actor.shadow.visible = true;
        actor.shadow.material.opacity = 0.29;
        actor.shadow.scale.setScalar(1.62);
        for (let j = 0; j < 11; j++) {
          const u = (t * 1.57 + j * 0.618) % 1;
          const a = j * 3.71;
          this.spray.add(
            lx + Math.sin(a) * 1.92,
            -2.047,
            z + Math.cos(a) * 4.11 + u * 5.28,
            0.079 + 0.12 * u,
            0.163 + 0.14 * u,
            0xf6ffff,
            0.78 * Math.sin(Math.PI * u),
            3,
            a,
          );
        }
        canopy.rotation.set(p.turbo ? -0.315 : -0.139, yaw, -lean * 0.73);
        if (p.turbo) {
          const hue = p.linked ? 0xffe22a : 0x48efff;
          for (let j = 0; j < 18; j++) {
            const u = (t * 3.44 + j * 0.618033) % 1;
            const a = j * 2.4 + Math.sin(6 * t) * 0.24;
            this.spray.add(
              x + 0.43 * Math.cos(a) * (1 + u),
              y + 0.89 + 0.58 * Math.sin(a) - 0.53 * u,
              z + 0.32 + 3.64 * u,
              0.092,
              0.57,
              hue,
              1 - u,
              4,
              Math.cos(a) * 0.26,
            );
          }
          const jump = clamp((s.frame - p.punched) / 22);
          if (jump < 1)
            this.spray.add(x, y + 0.51, z + 0.33, 1.6 + 2.4 * jump, 1.6 + 2.4 * jump, hue, 1 - jump, 2);
        } else if (p.window && p.fuel) this.spray.add(x, y + 0.71, z + 0.34, 2, 1.84, 0xfff22f, 0.78, 2);
      }
      if (p.stun) this.spray.burst(v(x, y + 0.79, z), (s.frame - p.lastHit) / 60, 1);
      if (p.boost) this.spray.add(x, y + 0.081, z + 0.29, 1.71, 0.67, 0xffde26, 0.51, 2);
      actor.label(
        this.labels,
        fly ? 3.16 : 1.94,
        p.finish
          ? s.order.indexOf(i) + 1 + '位'
          : p.stun
            ? '！'
            : p.turbo && p.linked
              ? '加速！'
              : '★' + p.fuel,
      );
      const slot = this.slots.get(i);
      if (!slot) continue;
      const next = s.next(i);
      const distance = next ? next.d - p.d : END - p.d;
      const brake = next?.kind === 'curve',
        jump = next?.kind === 'barrel' || next?.kind === 'crevasse';
      const soon = distance < (car ? 14 : 6);
      const charge = fly && !p.turbo && p.window > 0 && !!p.fuel;
      const text = charge
        ? 'ジャンプ！'
        : brake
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
          .info(text, speed, charge ? 'gold' : brake && soon && p.speed > 15.7 ? 'alert' : soon ? 'gold' : '')
          .gauge(clamp(1 - distance / (car ? 27 : 13)), soon ? '#ffae09' : '#55dcff');
      }
    }
  }
}
