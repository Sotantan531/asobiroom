// This recorder only observes completed Cannon steps. It never changes a
// body's mass, velocity or rotation. One sample per four solver steps, plus
// the exact nearest approach and final step. Keep only the last six throws.
const stride = 9;
const hz = 120;
const capacity = hz * 6 + 2;
const clamp = (x, low, high) => Math.max(low, Math.min(x, high));

function capture(data, at, body, rod, age) {
  const { position: p, quaternion: q } = body;
  data[at++] = age;
  data[at++] = p.x;
  data[at++] = p.y;
  data[at++] = p.z;
  data[at++] = q.x;
  data[at++] = q.y;
  data[at++] = q.z;
  data[at++] = q.w;
  data[at] = rod.x;
}

export class Throw {
  constructor(sim, b) {
    this.level = sim.level;
    this.target = sim.target;
    this.rod = { ...sim.ROD };
    this.heading = b.heading.slice();
    this.angle = (Math.atan2(-b.heading[0], b.heading[1]) * 180) / Math.PI;
    this.power = b.power;
    this.shot = b.shot;
    this.data = new Float32Array(capacity * stride);
    this.count = 0;
    this.focus = new Float64Array(stride);
    this.closest = null;
    this.steps = 0;
    this.add(b, sim.ROD, true);
  }
  add(b, rod, final = false) {
    if (this.count < capacity && b.closest && b.closest !== this.closest) {
      this.closest = b.closest;
      this.time = b.age;
      capture(this.focus, 0, b.body, rod, b.age);
    }
    if (this.steps++ % 4 !== 0 && !final) return;
    if (this.count >= capacity) return;
    capture(this.data, this.count * stride, b.body, rod, b.age);
    this.count++;
    this.duration = b.age;
  }
  finish(b, rod, type) {
    this.add(b, rod, true);
    this.type = type;
    this.success = type === 'clear' || type === 'rack';
    this.obstacle = b.obstacle;
  }
  get end() {
    return Math.min(this.duration, this.time + 0.48);
  }
  sample(seconds) {
    const t = clamp(seconds, 0, this.duration);
    if (this.closest && Math.abs(t - this.time) < 0.00001) return this.focus;
    const data = this.data;
    const i = Math.min(Math.floor(t * hz), this.count - 1) * stride;
    const j = Math.min(i + stride, (this.count - 1) * stride);
    const k = clamp((t - data[i]) / (data[j] - data[i] || 1), 0, 1);
    const v = new Float64Array(stride);
    v[0] = t;
    for (const n of [1, 2, 3, 8]) v[n] = data[i + n] + k * (data[j + n] - data[i + n]);
    // Quaternions q and -q encode the same pose. Interpolate on the short arc.
    const s =
      data[i + 4] * data[j + 4] +
        data[i + 5] * data[j + 5] +
        data[i + 6] * data[j + 6] +
        data[i + 7] * data[j + 7] <
      0
        ? -1
        : 1;
    for (let n = 4; n <= 7; n++) v[n] = data[i + n] + k * (s * data[j + n] - data[i + n]);
    const norm = Math.hypot(v[4], v[5], v[6], v[7]) || 1;
    for (let n = 4; n <= 7; n++) v[n] /= norm;
    return v;
  }
}

export function recorder(sim) {
  const running = new Map(),
    history = [];
  function reset(keep) {
    running.clear();
    if (!keep) history.length = 0;
  }
  function event(type, b) {
    if (type === 'launch') {
      running.set(b, new Throw(sim, b));
      return;
    }
    const film = running.get(b);
    if (!film) return;
    if (type === 'hook') film.catchAt ??= b.age;
    if (type === 'miss' || type === 'detach' || type === 'rack' || type === 'clear') {
      film.finish(b, sim.ROD, type);
      if (film.count > 1 && film.closest) {
        history.unshift(film);
        if (history.length > 6) history.pop();
      }
      running.delete(b);
      if (film.success) running.clear();
      return film;
    }
  }
  function sample() {
    for (const [b, film] of running) {
      if (sim.active.includes(b)) film.add(b, sim.ROD);
      else running.delete(b);
    }
  }
  return { reset, event, sample, history };
}

export function tip({ type, success, closest: g, obstacle }) {
  const cm = (n) => Math.max(1, Math.round(Math.abs(n) * 100)) + 'cm';
  if (success) return type === 'rack' ? 'ラックに成功！ 次の高さへ。' : '成功！ 回転と高さがそろいました。';
  if (type === 'detach') return '掛かったあとに落下。強さを少し変えてみよう。';
  if (obstacle && g.dist > 0.16) return '壁か障害物に接触。全体表示で軌道を確認。';
  if (g.dist < 0.1) return 'あと少し！ 強さを少し変えて回転を合わせよう。';
  const v = Math.max(Math.abs(g.dx), Math.abs(g.dy), Math.abs(g.dz));
  if (v === Math.abs(g.dx))
    return (g.dx > 0 ? '左' : '右') + 'に' + cm(g.dx) + '外れた。少し' + (g.dx > 0 ? '右' : '左') + 'へ。';
  if (v === Math.abs(g.dy)) return cm(g.dy) + (g.dy > 0 ? '高く通過。少し弱めよう。' : '低く通過。少し強めよう。');
  return g.dz < 0 ? 'バーの手前' + cm(g.dz) + '。もう少し強く。' : 'バーの奥に' + cm(g.dz) + '。少し弱く。';
}
