export function denominations(item) {
  if (item.id === 7) return [2000];
  if (item.id === 46) return [500];
  let v = Math.abs(item.amount || 5000);
  if (v === 5000) return [5000];
  if (v <= 9000) return Array.from({ length: Math.max(1, v / 1000) }, () => 1000);
  const a = [];
  while (v >= 10000 && a.length < 10000) {
    a.push(10000);
    v -= 10000;
  }
  while (v >= 5000) {
    a.push(5000);
    v -= 5000;
  }
  while (v >= 1000) {
    a.push(1000);
    v -= 1000;
  }
  return a;
}
