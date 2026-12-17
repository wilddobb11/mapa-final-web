import { describe, it, expect } from 'vitest';
import { createRole, addCharacter, setRelation } from '../src/model/role.js';
import { buildLinks, computeLayout, layoutIfUnplaced } from '../src/layout/force.js';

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
