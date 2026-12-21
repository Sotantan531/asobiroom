// A read-only explanation of growthTable. Multiple prizes can keep a
// temporary bonus alive longer. They never stack with one another.
import { labels, STAGES } from './catalog.js';
export function boostsAt(index, route, awards, log) {
  return labels.map((_, i) => {
    const path = !!route[i];
    const prizes = [];
    let left = 0,
      fresh = false;
    for (const prize of awards) {
      if (prize.until < index || !prize.ids.includes(i)) continue;
      const from = prize.until - 3;
      const entry = log[from];
      const turns = Math.min(STAGES.length - index, prize.until - index + 1, 3);
      const kind = entry?.exam?.pass ? '合格' : entry?.battle?.win ? '大会' : '報酬';
      const name = entry?.exam?.title || entry?.battle?.title || kind;
      prizes.push({ kind, name, age: entry?.age, turns });
      left = Math.max(left, turns);
      if (from === index - 1) fresh = true;
    }
    return { id: i, path, prizes, left, fresh, level: Number(path) + Number(left > 0) };
  });
}
export function boostName(lane) {
  const latest = lane.prizes.at(-1);
  if (!latest) return lane.path ? '進路' : '基本';
  return lane.path ? '進路＋' + latest.kind : latest.kind + '・' + lane.left + '回';
}
export function boostDetails(lane, routeName) {
  const details = lane.path && routeName ? [{ source: '進路　' + routeName }] : [];
  for (const p of lane.prizes) {
    const source = (p.age != null ? p.age + '歳 ' : '') + p.name;
    details.push({ source, turns: p.turns });
  }
  return details;
}
export function labelFor(lane) {
  return (
    labels[lane.id] +
    '　' +
    (lane.level ? lane.level + '段階強化、' : '') +
    (lane.left && !lane.path ? lane.prizes.at(-1).kind : boostName(lane)) +
    (lane.left ? '、報酬は今回を含め' + lane.left + '回' : '')
  );
}
// Integer counts per 1,000 outcomes. Freeze is a separate conditional
// draw, never pooled with the normal or FEVER columns shown here.
export function chances(weights) {
  const high = weights.slice(14).reduce((a, b) => a + b, 0);
  const gold = weights.slice(9, 14).reduce((a, b) => a + b, 0);
  return { gold, high, all: gold + high };
}
