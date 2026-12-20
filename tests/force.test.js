import { describe, it, expect, vi } from 'vitest';
import { createRole, addCharacter, setRelation, getRelation } from '../src/model/role.js';
import {
  buildLinks,
  computeLayout,
  computeLayoutAsync,
  createLayout,
  layoutIfUnplaced,
  layoutIfUnplacedAsync,
} from '../src/layout/force.js';

function roleWith(...names) {
  const role = createRole('Test');
  const chars = names.map((name) => addCharacter(role, { name }));
  return { role, chars };
}

function dist(pos, a, b) {
  return Math.hypot(pos[a][0] - pos[b][0], pos[a][1] - pos[b][1]);
}

function mean(values) {
  return values.reduce((s, v) => s + v, 0) / values.length;
}

function mulberry(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

function ids(n) {
  return Array.from({ length: n }, (_, i) => `n${i}`);
}

describe('buildLinks', () => {
  it('mutual 8/8 weighs more than one-way 8/0 (after normalization)', () => {
    const { role, chars } = roleWith('A', 'B', 'C');
    const [a, b, c] = chars;
    setRelation(role, a.id, b.id, { value: 8 }, true);
    setRelation(role, a.id, c.id, { value: 8 });
    const { links } = buildLinks(role);
    const ab = links.find((l) => [l.a, l.b].includes(a.id) && [l.a, l.b].includes(b.id));
    const ac = links.find((l) => [l.a, l.b].includes(a.id) && [l.a, l.b].includes(c.id));
    expect(ab.w).toBe(1);
    expect(ac.w).toBeCloseTo(0.5);
    expect(ab.w).toBeGreaterThan(ac.w);
  });

  it('omits hidden characters and their links', () => {
    const { role, chars } = roleWith('A', 'B', 'C');
    setRelation(role, chars[0].id, chars[1].id, { value: 5 }, true);
    setRelation(role, chars[0].id, chars[2].id, { value: 5 }, true);
    chars[2].visible = false;
    const { nodes, links } = buildLinks(role);
    expect(nodes.map((n) => n.id)).toEqual([chars[0].id, chars[1].id]);
    expect(links).toHaveLength(1);
  });

  it('omits zero-weight pairs and everything when the maximum is 0', () => {
    const { role, chars } = roleWith('A', 'B', 'C');
    setRelation(role, chars[0].id, chars[1].id, { value: 5 });
    setRelation(role, chars[1].id, chars[0].id, { value: -5 });
    expect(buildLinks(role).links).toEqual([]);
    expect(buildLinks(role).nodes).toHaveLength(3);
  });

  it('emits one link per unordered pair and keeps negative sign', () => {
    const { role, chars } = roleWith('A', 'B', 'C');
    setRelation(role, chars[0].id, chars[1].id, { value: 10 }, true);
    setRelation(role, chars[1].id, chars[2].id, { value: -5 }, true);
    const { links } = buildLinks(role);
    expect(links).toHaveLength(2);
    expect(links.find((l) => l.w < 0).w).toBeCloseTo(-0.5);
  });
});

describe('computeLayout', () => {
  it('returns {} for zero nodes', () => {
    expect(computeLayout([], [])).toEqual({});
  });

  it('returns finite coordinates for a single node', () => {
    const pos = computeLayout([{ id: 'a' }], []);
    expect(pos.a.every(Number.isFinite)).toBe(true);
  });

  it('returns finite coordinates when all weights are 0', () => {
    const nodes = ids(5).map((id) => ({ id }));
    const pos = computeLayout(nodes, []);
    for (const id of ids(5)) expect(pos[id].every(Number.isFinite)).toBe(true);
  });

  it('is deterministic per seed and differs across seeds', () => {
    const nodes = ids(6).map((id) => ({ id }));
    const links = [{ a: 'n0', b: 'n1', w: 1 }, { a: 'n2', b: 'n3', w: -1 }];
    const one = computeLayout(nodes, links, { seed: 7 });
    expect(computeLayout(nodes, links, { seed: 7 })).toEqual(one);
    expect(computeLayout(nodes, links, { seed: 8 })).not.toEqual(one);
  });

  it('keeps strongly linked triangles together', () => {
    const nodes = ids(6).map((id) => ({ id }));
    const links = [
      { a: 'n0', b: 'n1', w: 1 }, { a: 'n1', b: 'n2', w: 1 }, { a: 'n0', b: 'n2', w: 1 },
      { a: 'n3', b: 'n4', w: 1 }, { a: 'n4', b: 'n5', w: 1 }, { a: 'n3', b: 'n5', w: 1 },
      { a: 'n2', b: 'n3', w: 0.1 },
    ];
    const pos = computeLayout(nodes, links);
    const inside = [
      dist(pos, 'n0', 'n1'), dist(pos, 'n1', 'n2'), dist(pos, 'n0', 'n2'),
      dist(pos, 'n3', 'n4'), dist(pos, 'n4', 'n5'), dist(pos, 'n3', 'n5'),
    ];
    const between = [];
    for (const x of ['n0', 'n1', 'n2']) for (const y of ['n3', 'n4', 'n5']) between.push(dist(pos, x, y));
    expect(mean(inside)).toBeLessThan(mean(between) / 2);
  });

  it('places a negative link farther apart than an unrelated pair', () => {
    const nodes = ids(6).map((id) => ({ id }));
    const links = [
      { a: 'n0', b: 'n1', w: -1 },
      { a: 'n2', b: 'n3', w: 0.5 },
      { a: 'n3', b: 'n4', w: 0.5 },
      { a: 'n4', b: 'n5', w: 0.5 },
    ];
    const pos = computeLayout(nodes, links);
    // n0 and n1 are linked negatively; n0 and n5 are an unrelated pair.
    expect(dist(pos, 'n0', 'n1')).toBeGreaterThan(dist(pos, 'n0', 'n5'));
  });

  it('lays out 300 nodes with 1000 links in under 10 s', () => {
    const rand = mulberry(42);
    const nodes = ids(300).map((id) => ({ id }));
    const seen = new Set();
    const links = [];
    while (links.length < 1000) {
      const a = Math.floor(rand() * 300);
      const b = Math.floor(rand() * 300);
      if (a === b || seen.has(`${Math.min(a, b)}|${Math.max(a, b)}`)) continue;
      seen.add(`${Math.min(a, b)}|${Math.max(a, b)}`);
      links.push({ a: `n${a}`, b: `n${b}`, w: (rand() * 2 - 1) || 0.5 });
    }
    const start = performance.now();
    const pos = computeLayout(nodes, links);
    const elapsed = performance.now() - start;
    console.log(`300-node layout: ${Math.round(elapsed)} ms`);
    expect(elapsed).toBeLessThan(10000);
    expect(Object.values(pos).every((p) => p.every(Number.isFinite))).toBe(true);
  }, 30000);
});

describe('layoutIfUnplaced', () => {
  function role() {
    const r = createRole('r');
    addCharacter(r, { name: 'Ana' });
    addCharacter(r, { name: 'Beto' }).visible = false;
    return r;
  }

  it('places the visible characters of a role without positions', () => {
    const r = role();
    layoutIfUnplaced(r);
    expect(Object.keys(r.positions)).toEqual([r.characters[0].id]);
  });

  it('leaves existing positions alone', () => {
    const r = role();
    r.positions[r.characters[1].id] = [7, 8];
    layoutIfUnplaced(r);
    expect(r.positions).toEqual({ [r.characters[1].id]: [7, 8] });
  });
});

function ringFixture(n) {
  const nodes = ids(n).map((id) => ({ id }));
  const links = [];
  for (let i = 0; i < n; i++) {
    links.push({ a: `n${i}`, b: `n${(i + 1) % n}`, w: i % 5 === 0 ? -0.5 : 0.25 + (i % 4) * 0.25 });
  }
  for (let c = 0; c < 10; c++) {
    links.push({ a: `n${c}`, b: `n${(c * 7 + n / 2 + 3) % n | 0}`, w: c % 3 === 0 ? -1 : 0.75 });
  }
  return { nodes, links };
}

describe('golden: layouts up to 300 nodes are unchanged', () => {
  const round = (x) => Math.round(x * 1e6) / 1e6;
  const check = (n, seed, first, sumX, sumY) => {
    const { nodes, links } = ringFixture(n);
    const pos = computeLayout(nodes, links, { seed });
    const v = nodes.map((node) => pos[node.id]);
    expect(v.slice(0, 5).map((p) => p.map(round))).toEqual(first);
    expect(round(v.reduce((s, p) => s + p[0], 0))).toBe(sumX);
    expect(round(v.reduce((s, p) => s + p[1], 0))).toBe(sumY);
  };

  it('40 nodes, seed 1', () => {
    check(
      40,
      1,
      [[-661.370053, -1159.502591], [-247.735885, 135.882009], [-87.484732, -212.762549], [257.233536, -239.753219], [576.481625, -271.310194]],
      -2616.541936,
      -3328.620114
    );
  });

  it('300 nodes, seed 7', () => {
    check(
      300,
      7,
      [[6059.490922, 112.080112], [-1206.552459, 88.091443], [-1380.416283, -227.280613], [-1293.045361, -548.877053], [-1243.854534, -835.418857]],
      681.599621,
      5037.34828
    );
  });
});

// Verbatim copy of the all-pairs implementation that buildLinks replaced.
function referenceBuildLinks(role) {
  const visible = role.characters.filter((c) => c.visible);
  const nodes = visible.map((c) => ({ id: c.id }));
  const raw = [];
  let max = 0;
  for (let i = 0; i < visible.length; i++) {
    for (let j = i + 1; j < visible.length; j++) {
      const a = visible[i].id;
      const b = visible[j].id;
      const w = (getRelation(role, a, b).v + getRelation(role, b, a).v) / 2;
      if (w === 0) continue;
      raw.push({ a, b, w });
      max = Math.max(max, Math.abs(w));
    }
  }
  const links = max === 0 ? [] : raw.map((l) => ({ a: l.a, b: l.b, w: l.w / max }));
  return { nodes, links };
}

describe('buildLinks equals the old all-pairs implementation', () => {
  function randomRole(seed) {
    const rand = mulberry(seed);
    const role = createRole('R');
    const n = 5 + Math.floor(rand() * 40);
    const chars = Array.from({ length: n }, (_, i) => addCharacter(role, { name: `C${i}` }));
    for (const c of chars) if (rand() < 0.2) c.visible = false;
    const pick = () => chars[Math.floor(rand() * n)];
    const rel = (from, to, v) => {
      role.relations[`${from.id}|${to.id}`] = { v, t: '' };
    };
    const count = Math.floor(rand() * n * 2);
    for (let k = 0; k < count; k++) {
      const a = pick();
      const b = pick();
      if (a === b) continue;
      const v = Math.floor(rand() * 21) - 10;
      const kind = rand();
      if (kind < 0.3) rel(a, b, v);
      else if (kind < 0.6) { rel(a, b, v); rel(b, a, Math.floor(rand() * 21) - 10); }
      else if (kind < 0.8) { rel(a, b, 3); rel(b, a, -3); }
      else { rel(a, b, v); rel(b, a, v); }
    }
    // Relations whose other end no longer exists.
    role.relations[`${chars[0].id}|gone-id`] = { v: 7, t: '' };
    role.relations[`gone-id|${chars[1].id}`] = { v: -4, t: '' };
    return role;
  }

  it('matches nodes and links, including order, on 30 seeded roles', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const role = randomRole(seed);
      expect(buildLinks(role)).toStrictEqual(referenceBuildLinks(role));
    }
  });

  it('gives no links when every pair cancels or nothing is visible', () => {
    const { role, chars } = roleWith('A', 'B');
    role.relations[`${chars[0].id}|${chars[1].id}`] = { v: 3, t: '' };
    role.relations[`${chars[1].id}|${chars[0].id}`] = { v: -3, t: '' };
    expect(buildLinks(role).links).toEqual([]);
    chars.forEach((c) => { c.visible = false; });
    expect(buildLinks(role)).toStrictEqual(referenceBuildLinks(role));
  });
});

describe('createLayout', () => {
  it('step() always runs at least one iteration and finishes with progress 1', () => {
    const { nodes, links } = ringFixture(20);
    const layout = createLayout(nodes, links, { iterations: 10 });
    expect(layout.progress()).toBe(0);
    let calls = 0;
    let done = false;
    while (!done) {
      done = layout.step(0);
      calls++;
    }
    expect(calls).toBe(10);
    expect(layout.progress()).toBe(1);
    expect(layout.step(0)).toBe(true);
  });

  it('result() before completion returns the current positions without finishing', () => {
    const { nodes, links } = ringFixture(20);
    const layout = createLayout(nodes, links, { iterations: 10 });
    layout.step(0);
    const partial = layout.result();
    expect(Object.keys(partial)).toHaveLength(20);
    expect(layout.progress()).toBeLessThan(1);
  });

  it('handles zero nodes', () => {
    const layout = createLayout([], [], {});
    expect(layout.step(5)).toBe(true);
    expect(layout.progress()).toBe(1);
    expect(layout.result()).toEqual({});
  });

  it('matches the golden numbers through computeLayout', () => {
    const { nodes, links } = ringFixture(40);
    const pos = computeLayout(nodes, links, { seed: 1 });
    expect(Math.round(pos.n0[0] * 1e6) / 1e6).toBe(-661.370053);
  });
});

describe('computeLayoutAsync', () => {
  it('gives the same positions as computeLayout (40 and 400 nodes)', async () => {
    for (const [n, iterations] of [[40, 600], [400, 30]]) {
      const { nodes, links } = ringFixture(n);
      const sync = computeLayout(nodes, links, { seed: 3, iterations });
      const async_ = await computeLayoutAsync(nodes, links, { seed: 3, iterations }, { sliceMs: 1 });
      expect(async_).toStrictEqual(sync);
    }
  });

  it('reports increasing progress ending at 1, never NaN', async () => {
    const { nodes, links } = ringFixture(60);
    const seen = [];
    await computeLayoutAsync(nodes, links, { iterations: 30 }, { sliceMs: 0, onProgress: (f) => seen.push(f) });
    expect(seen.length).toBeGreaterThan(1);
    expect(seen.every((f) => Number.isFinite(f))).toBe(true);
    for (let i = 1; i < seen.length; i++) expect(seen[i]).toBeGreaterThan(seen[i - 1]);
    expect(seen.at(-1)).toBe(1);
  });

  it('abort rejects with AbortError and leaves the input untouched', async () => {
    const r = createRole('r');
    for (let i = 0; i < 60; i++) addCharacter(r, { name: `P${i}` });
    const { nodes, links } = buildLinks(r);
    const snapshot = JSON.stringify({ r, nodes, links });
    const controller = new AbortController();
    const promise = computeLayoutAsync(nodes, links, { iterations: 200 }, {
      sliceMs: 0,
      signal: controller.signal,
      onProgress: () => controller.abort(),
    });
    await expect(promise).rejects.toMatchObject({ name: 'AbortError' });
    expect(JSON.stringify({ r, nodes, links })).toBe(snapshot);
  });

  it('rejects before running any iteration when the signal is already aborted', async () => {
    const { nodes, links } = ringFixture(20);
    const onProgress = vi.fn();
    const controller = new AbortController();
    controller.abort();
    await expect(
      computeLayoutAsync(nodes, links, { iterations: 30 }, { signal: controller.signal, onProgress })
    ).rejects.toMatchObject({ name: 'AbortError' });
    expect(onProgress).not.toHaveBeenCalled();
  });
});

describe('layoutIfUnplacedAsync', () => {
  it('does nothing when positions exist', async () => {
    const r = createRole('r');
    const a = addCharacter(r, { name: 'Ana' });
    r.positions[a.id] = [7, 8];
    const onProgress = vi.fn();
    await layoutIfUnplacedAsync(r, { onProgress });
    expect(r.positions).toEqual({ [a.id]: [7, 8] });
    expect(onProgress).not.toHaveBeenCalled();
  });

  it('places a role without positions like layoutIfUnplaced', async () => {
    const make = () => {
      const r = createRole('r');
      addCharacter(r, { name: 'Ana' });
      addCharacter(r, { name: 'Beto' });
      return r;
    };
    const a = make();
    const b = make();
    b.characters.forEach((c, i) => (c.id = a.characters[i].id));
    layoutIfUnplaced(a);
    await layoutIfUnplacedAsync(b);
    expect(b.positions).toStrictEqual(a.positions);
  });
});
