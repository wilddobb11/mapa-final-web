export function buildLinks(role) {
  const visible = role.characters.filter((c) => c.visible);
  const nodes = visible.map((c) => ({ id: c.id }));
  const count = visible.length;
  const index = new Map(visible.map((c, i) => [c.id, i]));
  // One pass over the relations: sum both directions of each visible pair under a numeric key.
  const sums = new Map();
  for (const key of Object.keys(role.relations)) {
    const cut = key.indexOf('|');
    const i = index.get(key.slice(0, cut));
    const j = index.get(key.slice(cut + 1));
    if (i === undefined || j === undefined || i === j) continue;
    const pair = i < j ? i * count + j : j * count + i;
    sums.set(pair, (sums.get(pair) ?? 0) + role.relations[key].v);
  }
  // Sorted keys give the same order as the old double loop: by index of `a`, then of `b`.
  const raw = [];
  let max = 0;
  for (const pair of Float64Array.from(sums.keys()).sort()) {
    const w = sums.get(pair) / 2;
    if (w === 0) continue;
    raw.push({ a: visible[Math.floor(pair / count)].id, b: visible[pair % count].id, w });
    max = Math.max(max, Math.abs(w));
  }
  const links = max === 0 ? [] : raw.map((l) => ({ a: l.a, b: l.b, w: l.w / max }));
  return { nodes, links };
}

function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Pairwise repulsion between all nodes, accumulated into fx/fy. Kept separate so it can be swapped
// for a faster approximation without touching the rest of the iteration.
function applyRepulsion(n, x, y, fx, fy, k2) {
  for (let i = 0; i < n; i++) {
    for (let j = i + 1; j < n; j++) {
      let dx = x[i] - x[j];
      let dy = y[i] - y[j];
      let d2 = dx * dx + dy * dy;
      if (d2 < 1e-6) {
        // Coincident points: deterministic separation.
        const a = (i * 31 + j * 17) * 0.618;
        dx = Math.cos(a);
        dy = Math.sin(a);
        d2 = 1;
      }
      const d = Math.sqrt(d2);
      const f = k2 / d / d; // repulsion k^2/d, divided by d to scale the (dx, dy) vector
      fx[i] += dx * f;
      fy[i] += dy * f;
      fx[j] -= dx * f;
      fy[j] -= dy * f;
    }
  }
}

// A resumable layout: step(maxMs) runs whole iterations until maxMs of wall time has passed (at least
// one per call) and returns true once all are done. result() may be called at any time: before the
// end it returns the current, unfinished positions.
export function createLayout(nodes, links, { seed = 1, iterations = 600, k = 130 } = {}) {
  const n = nodes.length;
  const index = new Map(nodes.map((node, i) => [node.id, i]));
  const rand = mulberry32(seed);
  const x = new Float64Array(n);
  const y = new Float64Array(n);
  const radius = k * Math.max(1, Math.sqrt(n) / 2);
  const phase = n === 0 ? 0 : rand() * Math.PI * 2;
  for (let i = 0; i < n; i++) {
    const angle = phase + (i / n) * Math.PI * 2;
    x[i] = Math.cos(angle) * radius + (rand() - 0.5) * k * 0.5;
    y[i] = Math.sin(angle) * radius + (rand() - 0.5) * k * 0.5;
  }
  const edges = [];
  for (const l of links) {
    const i = index.get(l.a);
    const j = index.get(l.b);
    if (i !== undefined && j !== undefined && i !== j && l.w) edges.push([i, j, l.w]);
  }

  const k2 = k * k;
  const fx = new Float64Array(n);
  const fy = new Float64Array(n);
  let it = 0;
  const total = n === 0 ? 0 : iterations;

  function iterate() {
    const maxStep = 1.5 * k * (1 - it / iterations) + 0.001;
    fx.fill(0);
    fy.fill(0);
    applyRepulsion(n, x, y, fx, fy, k2);
    for (const [i, j, w] of edges) {
      let dx = x[i] - x[j];
      let dy = y[i] - y[j];
      let d = Math.hypot(dx, dy);
      if (d < 1e-3) {
        dx = 1;
        dy = 0;
        d = 1;
      }
      // Positive: attraction w*d^2/k*1.2 (toward each other). Negative: extra repulsion |w|*k^2/d*2.5.
      const mag = w > 0 ? -(w * d * d / k) * 1.2 : (-w * k2 / d) * 2.5;
      const ux = dx / d;
      const uy = dy / d;
      fx[i] += ux * mag;
      fy[i] += uy * mag;
      fx[j] -= ux * mag;
      fy[j] -= uy * mag;
    }
    for (let i = 0; i < n; i++) {
      fx[i] -= 0.08 * x[i];
      fy[i] -= 0.08 * y[i];
      const len = Math.hypot(fx[i], fy[i]);
      if (len > 0) {
        const step = Math.min(len, maxStep) / len;
        x[i] += fx[i] * step;
        y[i] += fy[i] * step;
      }
    }
    it++;
  }

  return {
    step(maxMs) {
      if (it >= total) return true;
      const start = performance.now();
      do {
        iterate();
      } while (it < total && performance.now() - start < maxMs);
      return it >= total;
    },
    progress() {
      return total === 0 ? 1 : it / total;
    },
    result() {
      const out = {};
      nodes.forEach((node, i) => {
        out[node.id] = [Number.isFinite(x[i]) ? x[i] : 0, Number.isFinite(y[i]) ? y[i] : 0];
      });
      return out;
    },
  };
}

export function computeLayout(nodes, links, options) {
  const layout = createLayout(nodes, links, options);
  while (!layout.step(Infinity));
  return layout.result();
}

const abortError = () => new DOMException('Aborted', 'AbortError');

// Same result as computeLayout, but in slices that yield to the event loop. Never mutates its inputs.
export async function computeLayoutAsync(nodes, links, options, { onProgress, signal, sliceMs = 12 } = {}) {
  if (signal?.aborted) throw abortError();
  const layout = createLayout(nodes, links, options);
  let done = false;
  while (!done) {
    done = layout.step(sliceMs);
    onProgress?.(layout.progress());
    await new Promise((resolve) => setTimeout(resolve, 0));
    if (signal?.aborted) throw abortError();
  }
  return layout.result();
}

// Gives a role that has no positions at all (a file saved without them) its map layout.
export function layoutIfUnplaced(role) {
  if (Object.keys(role.positions).length > 0) return;
  const { nodes, links } = buildLinks(role);
  role.positions = computeLayout(nodes, links);
}

// As layoutIfUnplaced, without blocking the window; assigns role.positions only when finished.
export async function layoutIfUnplacedAsync(role, { signal, onProgress } = {}) {
  if (Object.keys(role.positions).length > 0) return;
  const { nodes, links } = buildLinks(role);
  role.positions = await computeLayoutAsync(nodes, links, undefined, { signal, onProgress });
}
