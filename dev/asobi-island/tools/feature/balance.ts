import { Raft } from '../../src/mini/feature/sim/raft';
import { idle } from '../../src/mini/feature/sim/base';

const runs = Number(process.argv[2] || 100);
for (let level = 0; level < 4; level++) {
  const counts = [0, 0, 0, 0],
    times = [],
    kos = [];
  let duration = 0,
    timeout = 0,
    first = 0,
    hit = 0,
    inactiveWins = 0,
    still = 0;
  for (let seed = 1; seed <= runs; seed++) {
    for (const inactive of [false, true]) {
      const s = new Raft(seed);
      const controllers = inactive ? [idle] : [];
      while (!s.done) s.tick(controllers, level);
      if (inactive) {
        inactiveWins += +(s.order[0] === 0);
        still += s.people[0].lost || s.time;
        continue;
      }
      duration += s.time;
      times.push(s.time);
      const earliest = Math.min(...s.people.map((p) => p.lost || s.time));
      kos.push(earliest);
      first += earliest;
      timeout += +(s.time >= s.duration);
      counts[s.order[0]]++;
      hit += s.people.reduce((n, p) => n + p.strikes, 0);
    }
  }
  const avg = (d: number) => Math.round((d / runs) * 100) / 100;
  const quartiles = (a: number[]) =>
    [0.1, 0.5, 0.9].map((p) => +a.sort((x, y) => x - y)[Math.floor(p * a.length)].toFixed(2));
  console.log({
    level,
    counts,
    duration: avg(duration),
    finish: quartiles(times),
    timeout,
    first: avg(first),
    kos: quartiles(kos),
    hits: avg(hit),
    inactiveWins,
    still: avg(still),
  });
}
