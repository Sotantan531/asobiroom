// Incremental A*. Reuse all large buffers across route jobs. Epoch stamps
// avoid clearing thousands of costs or parents for a short local detour.
export function searcher(graph) {
  const { points, count, links, degree, blocked } = graph;
  const open = new Uint32Array(count), closed = new Uint32Array(count);
  const parent = new Int32Array(count), g = new Float64Array(count);
  let heap = new Int32Array(512), priority = new Float64Array(512);
  let length = 0, epoch = 0, target, cost, weight, best, min, done, revision;
  function push(n, p) {
    if (heap.length === length) {
      const next = new Int32Array(length * 2), values = new Float64Array(length * 2);
      next.set(heap);
      values.set(priority);
      heap = next;
      priority = values;
    }
    let i = length++;
    while (i > 0) {
      const k = (i - 1) >>> 1;
      if (priority[k] <= p) break;
      priority[i] = priority[k];
      heap[i] = heap[k];
      i = k;
    }
    heap[i] = n;
    priority[i] = p;
  }
  function pop() {
    const first = heap[0], last = heap[--length], p = priority[length];
    let i = 0;
    while (2 * i + 1 < length) {
      let j = 2 * i + 1;
      if (j + 1 < length && priority[j + 1] < priority[j]) j++;
      if (priority[j] >= p) break;
      priority[i] = priority[j];
      heap[i] = heap[j];
      i = j;
    }
    heap[i] = last;
    priority[i] = p;
    return first;
  }
  function estimate(p) {
    const dx = Math.abs(p.x - target.x), dz = Math.abs(p.z - target.z);
    const d = Math.max(dx, dz) + 0.4142135623730951 * Math.min(dx, dz);
    return Math.sqrt(d * d + (target.y - p.y) ** 2);
  }
  function begin(start, goal, fee = null, bias = 1) {
    length = 0;
    epoch++;
    cost = fee;
    weight = bias;
    revision = graph.revision;
    target = points[goal];
    min = Infinity;
    best = -1;
    done = start < 0 || goal < 0 || Boolean(blocked[goal]);
    if (done) return;
    g[start] = 0;
    parent[start] = -1;
    open[start] = epoch;
    push(start, 0);
  }
  function advance(budget) {
    if (done) return true;
    if (revision !== graph.revision) {
      best = -1;
      done = true;
      return true;
    }
    while (length && budget-- > 0) {
      const id = pop();
      if (closed[id] === epoch) continue;
      closed[id] = epoch;
      const p = points[id], h = estimate(p);
      if (h < min) {
        best = id;
        min = h;
      }
      if (p === target) {
        done = true;
        return true;
      }
      const end = id * 8 + degree[id];
      for (let j = id * 8; j < end; j++) {
        const to = links[j];
        if (closed[to] === epoch || blocked[to]) continue;
        const q = points[to];
        const step = Math.sqrt((p.x - q.x)**2 + (p.y - q.y)**2 + (p.z - q.z)**2);
        let value = g[id] + step;
        if (open[to] === epoch && g[to] <= value) continue;
        if (cost) value += step * cost(q);
        if (!Number.isFinite(value) || (open[to] === epoch && g[to] <= value)) continue;
        open[to] = epoch;
        parent[to] = id;
        g[to] = value;
        push(to, value + estimate(q) * weight);
      }
    }
    done = length === 0;
    return done;
  }
  function route(partial = false) {
    const path = [];
    if (!partial && points[best] !== target) return path;
    for (let id = best; id >= 0; id = parent[id]) path.push(points[id]);
    return path.reverse();
  }
  function path(start, goal, fee, bias) {
    begin(start, goal, fee, bias);
    advance(Infinity);
    return route();
  }
  return { begin, advance, route, path };
}
