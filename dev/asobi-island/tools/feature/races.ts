import { Boulder } from '../../src/mini/feature/sim/boulder';
import { Cart } from '../../src/mini/feature/sim/cart';
import { idle } from '../../src/mini/feature/sim/base';

for (const C of [Boulder, Cart]) {
  const runs = Number(process.argv[2] || 100);
  console.log(C.name);
  for (let level = 0; level < 4; level++) {
    const counts = [0, 0, 0, 0],
      times = [],
      durations = [],
      distances = [];
    let duration = 0,
      all = 0,
      none = 0,
      faults = 0,
      ties = 0,
      inactiveWins = 0,
      still = 0,
      tokens = 0,
      overlaps = 0,
      nears = 0,
      finishers = 0,
      strongest = 0,
      last = 0;
    for (let seed = 1; seed <= runs; seed++) {
      for (const inactive of [false, true]) {
        const s = new C(seed);
        const controllers = inactive ? [idle] : [];
        while (!s.done) {
          s.tick(controllers, level);
          if (!inactive && s.frame % 6 === 0) {
            for (let i = 0; i < 4; i++)
              for (let j = i + 1; j < 4; j++) {
                const p = s.people[i],
                  q = s.people[j];
                if (p.out || q.out || p.finished || q.finished || p.stun || q.stun) continue;
                const dist = Math.hypot(p.x - q.x, p.distance - q.distance, p.height - q.height);
                nears++;
                if (dist < (s instanceof Cart ? 1.4 : 0.75)) overlaps++;
              }
          }
        }
        if (inactive) {
          inactiveWins += +(s.order[0] === 0);
          still += s.people[0].distance;
          last += s.order.indexOf(0) + 1;
          continue;
        }
        duration += s.time;
        times.push(s.time);
        const n = s.people.filter((p) => p.finished).length;
        if (n === 4) all++;
        if (!n) none++;
        finishers += n;
        counts[s.order[0]]++;
        faults += s.people.reduce((n, p) => n + p.faults, 0);
        tokens += s.people.reduce((n, p) => n + p.tokens, 0);
        if (s.scores[s.order[0]] === s.scores[s.order[1]]) ties++;
        strongest += s.scores[s.order[0]];
        for (const p of s.people) if (p.finished) durations.push(p.finished);
        for (const p of s.people) distances.push(p.distance);
      }
    }
    const avg = (d: number) => Math.round((d / runs) * 100) / 100;
    const q = (a: number[]) =>
      [0.1, 0.5, 0.9].map((p) => +(a.sort((x, y) => x - y)[Math.floor(p * a.length)] || 0).toFixed(2));
    console.log(
      JSON.stringify({
        level,
        counts,
        duration: avg(duration),
        time: q(times),
        dist: q(distances),
        win: avg(strongest),
        finish: q(durations),
        all,
        none,
        faults: avg(faults / 4),
        tokens: avg(tokens / 4),
        inactiveWins,
        inactiveDist: avg(still),
        inactivePlace: avg(last),
        ties,
        overlaps,
        nears,
        finishers,
      }),
    );
  }
}
