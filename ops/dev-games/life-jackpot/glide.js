// One pointer sample can cross the entire keyboard. Strike each key at
// most once in each direction and leave space for its attack. Only the
// current stroke has pending work, even on a very slow frame.
export function strum(from, to) {
  const dx = Math.sign(to - from);
  return Array.from({ length: Math.abs(to - from) }, (_, i) => from + dx * (i + 1));
}
export function glide(clock, strike) {
  const now = clock.performance.now;
  const queue = [];
  const gap = 36;
  let key = -1,
    direction = 0,
    timer = 0,
    last = -Infinity;
  function next() {
    timer = 0;
    if (!queue.length) return;
    const delay = last + gap - now();
    if (delay > 0.9) {
      timer = clock.setTimeout(next, delay);
      return;
    }
    strike(queue.shift());
    last = now();
    if (queue.length) timer = clock.setTimeout(next, gap);
  }
  function clear() {
    clock.clearTimeout(timer);
    timer = direction = queue.length = 0;
    key = -1;
    last = -Infinity;
  }
  function move(i) {
    if (key === i) return;
    if (key < 0) queue.push(i);
    else {
      const dx = Math.sign(i - key);
      if (direction && direction !== dx) queue.length = 0;
      direction = dx;
      queue.push(...strum(key, i));
    }
    key = i;
    if (!timer) next();
  }
  return {
    clear,
    move,
    get pending() {
      return queue.length > 0;
    },
    get key() {
      return key;
    },
  };
}
