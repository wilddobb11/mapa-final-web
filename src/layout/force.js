// Automatic layout of the relation map (Fruchterman-Reingold; Barnes-Hut for large roles).
// No DOM; the same input and seed give the same positions.

// Nodes and weighted links of the visible characters. A link weighs the average of both
// directions, scaled to -1..1; pairs that average 0 give none.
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

// Small seeded random generator (keeps layouts repeatable).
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

const MAX_DEPTH = 40;

// Barnes-Hut quadtree in flat typed arrays, allocated once per layout (grown if needed) and reused.
function newTree(cells) {
  return {
    cells,
    count: 0,
    cx: new Float64Array(cells), // cell centre
    cy: new Float64Array(cells),
    half: new Float64Array(cells), // half of the cell side
    mass: new Float64Array(cells), // bodies inside
    mx: new Float64Array(cells), // sum of x, then centre of mass x after build
    my: new Float64Array(cells),
    body: new Int32Array(cells), // leaf: index of its first body; internal or empty: -1
    body2: new Int32Array(cells), // leaf holding coincident bodies: index of its second body
    child: new Int32Array(cells * 4).fill(-1),
  };
}

function growTree(t) {
  const cells = t.cells * 2;
  const grow = (a, Type) => {
    const b = new Type(a.length * 2);
    b.set(a);
    return b;
  };
  for (const key of ['cx', 'cy', 'half', 'mass', 'mx', 'my']) t[key] = grow(t[key], Float64Array);
  for (const key of ['body', 'body2', 'child']) t[key] = grow(t[key], Int32Array);
  t.cells = cells;
}

function addCell(t, cx, cy, half) {
  if (t.count === t.cells) growTree(t);
  const c = t.count++;
  t.cx[c] = cx;
  t.cy[c] = cy;
  t.half[c] = half;
  t.mass[c] = 0;
  t.mx[c] = 0;
  t.my[c] = 0;
  t.body[c] = -1;
  t.body2[c] = -1;
  t.child.fill(-1, c * 4, c * 4 + 4);
  return c;
}

// Barnes-Hut quadtree over the first n points, in typed arrays. Pass a previous tree to reuse its buffers.
// A leaf holds one body, or several coincident ones (closer than 1e-3, or at the depth cap).
export function buildQuadtree(x, y, n, tree = newTree(Math.max(16, 4 * n))) {
  const t = tree;
  t.count = 0;
  if (n === 0) return t;
  let minX = Infinity, maxX = -Infinity, minY = Infinity, maxY = -Infinity;
  for (let i = 0; i < n; i++) {
    if (x[i] < minX) minX = x[i];
    if (x[i] > maxX) maxX = x[i];
    if (y[i] < minY) minY = y[i];
    if (y[i] > maxY) maxY = y[i];
  }
  const half = Math.max(maxX - minX, maxY - minY) / 2 * 1.000001 + 1e-9;
  addCell(t, (minX + maxX) / 2, (minY + maxY) / 2, half);
  for (let b = 0; b < n; b++) {
    const bx = x[b];
    const by = y[b];
    let c = 0;
    for (let depth = 0; ; depth++) {
      if (t.mass[c] === 0) {
        t.body[c] = b;
        t.mass[c] = 1;
        t.mx[c] = bx;
        t.my[c] = by;
        break;
      }
      if (t.body[c] >= 0) {
        const r = t.body[c];
        const dx = bx - x[r];
        const dy = by - y[r];
        if (depth >= MAX_DEPTH || dx * dx + dy * dy < 1e-6) {
          if (t.mass[c] === 1) t.body2[c] = b;
          t.mass[c]++;
          t.mx[c] += bx;
          t.my[c] += by;
          break;
        }
        // Split: push the resident body one level down, then carry on with b.
        const q = (x[r] >= t.cx[c] ? 1 : 0) + (y[r] >= t.cy[c] ? 2 : 0);
        const h = t.half[c] / 2;
        const cc = addCell(t, t.cx[c] + (q & 1 ? h : -h), t.cy[c] + (q & 2 ? h : -h), h);
        t.body[cc] = r;
        t.body2[cc] = t.body2[c];
        t.mass[cc] = t.mass[c]; // a leaf of coincident bodies moves down whole
        t.mx[cc] = t.mx[c];
        t.my[cc] = t.my[c];
        t.child[c * 4 + q] = cc;
        t.body[c] = -1;
        t.body2[c] = -1;
      }
      t.mass[c]++;
      t.mx[c] += bx;
      t.my[c] += by;
      const q = (bx >= t.cx[c] ? 1 : 0) + (by >= t.cy[c] ? 2 : 0);
      let next = t.child[c * 4 + q];
      if (next < 0) {
        const h = t.half[c] / 2;
        next = addCell(t, t.cx[c] + (q & 1 ? h : -h), t.cy[c] + (q & 2 ? h : -h), h);
        t.child[c * 4 + q] = next;
      }
      c = next;
    }
  }
  for (let c = 0; c < t.count; c++) {
    t.mx[c] /= t.mass[c];
    t.my[c] /= t.mass[c];
  }
  return t;
}

const stack = new Int32Array(512);

// Repulsion on body i from every other body, written to out[0], out[1]. A cell far enough away
// (side / distance < theta, and not containing i) acts as one body at its centre of mass.
export function quadtreeForce(t, x, y, i, k2, theta, out) {
  let fx = 0;
  let fy = 0;
  const xi = x[i];
  const yi = y[i];
  let top = 0;
  stack[top++] = 0;
  while (top > 0) {
    const c = stack[--top];
    const r = t.body[c];
    if (r >= 0) {
      // Leaf: one body, or several coincident ones.
      let m = t.mass[c];
      let other = r;
      if (r === i) {
        m--;
        other = t.body2[c];
      } else {
        const ex = xi - x[r];
        const ey = yi - y[r];
        if (ex * ex + ey * ey < 1e-6) {
          m--; // i is one of the coincident bodies
        }
      }
      if (m <= 0) continue;
      let dx = xi - t.mx[c];
      let dy = yi - t.my[c];
      let d2 = dx * dx + dy * dy;
      if (d2 < 1e-6) {
        // Coincident: same deterministic direction as the exact loop, antisymmetric in (i, other).
        const lo = i < other ? i : other;
        const hi = i < other ? other : i;
        const a = (lo * 31 + hi * 17) * 0.618;
        const sign = i < other ? 1 : -1;
        dx = sign * Math.cos(a);
        dy = sign * Math.sin(a);
        d2 = 1;
      }
      const d = Math.sqrt(d2);
      const f = (m * k2) / d / d;
      fx += dx * f;
      fy += dy * f;
      continue;
    }
    const dx = xi - t.mx[c];
    const dy = yi - t.my[c];
    const d2 = dx * dx + dy * dy;
    const size = 2 * t.half[c];
    const inside = Math.abs(xi - t.cx[c]) <= t.half[c] && Math.abs(yi - t.cy[c]) <= t.half[c];
    if (!inside && size * size < theta * theta * d2) {
      const d = Math.sqrt(d2);
      const f = (t.mass[c] * k2) / d / d;
      fx += dx * f;
      fy += dy * f;
    } else {
      for (let q = 0; q < 4; q++) {
        const ch = t.child[c * 4 + q];
        if (ch >= 0) stack[top++] = ch;
      }
    }
  }
  out[0] = fx;
  out[1] = fy;
}

const forceOut = new Float64Array(2);

function applyBarnesHut(n, x, y, fx, fy, k2, theta, tree) {
  buildQuadtree(x, y, n, tree);
  for (let i = 0; i < n; i++) {
    quadtreeForce(tree, x, y, i, k2, theta, forceOut);
    fx[i] += forceOut[0];
    fy[i] += forceOut[1];
  }
}

// A resumable layout: step(maxMs) runs whole iterations until maxMs of wall time has passed (at least
// one per call) and returns true once all are done. result() may be called at any time: before the
// end it returns the current, unfinished positions.
export function createLayout(nodes, links, { seed = 1, iterations = 600, k = 130, exactBelow = 300, theta = 0.8 } = {}) {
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
  const tree = n > exactBelow ? newTree(Math.max(16, 4 * n)) : null;
  let it = 0;
  const total = n === 0 ? 0 : iterations;

  function iterate() {
    const maxStep = 1.5 * k * (1 - it / iterations) + 0.001;
    fx.fill(0);
    fy.fill(0);
    if (n <= exactBelow) applyRepulsion(n, x, y, fx, fy, k2);
    else applyBarnesHut(n, x, y, fx, fy, k2, theta, tree);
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

// Runs the whole layout in one go. Returns { characterId: [x, y] }.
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
