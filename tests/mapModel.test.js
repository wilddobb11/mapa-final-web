// What the relation map draws: nodes, colors and lines.
import { describe, it, expect, vi } from 'vitest';
import { buildModel, createModelTracker, NODE_RADIUS } from '../src/ui/map.js';
import { createRole, addCharacter, setRelation, setPositions, getRelation, setPosition, updateCharacter, removeCharacter } from '../src/model/role.js';
import { addAttribute, addCategory, assign, setColorBy } from '../src/model/attributes.js';
import { setStatus } from '../src/model/role.js';
import { createStore } from '../src/model/store.js';
import { createDenseRole } from '../bench/generate.js';

describe('buildModel node size', () => {
  it('gives every node the same radius, whatever its number of relations', () => {
    const role = createRole('r');
    const ids = [];
    for (let i = 0; i < 12; i++) ids.push(addCharacter(role, { name: `P${i}` }).id);
    // P0 relates to everyone, P1 also to P2, the rest to nobody else.
    for (let i = 1; i < ids.length; i++) setRelation(role, ids[0], ids[i], { value: 1 });
    setRelation(role, ids[1], ids[2], { value: -1 });
    setPositions(role, Object.fromEntries(ids.map((id, i) => [id, [i * 10, i * 5]])));
    const { nodes, edges } = buildModel(role);
    expect(nodes).toHaveLength(12);
    expect(edges.length).toBeGreaterThan(5);
    for (const n of nodes) expect(n.r).toBe(NODE_RADIUS);
    expect(NODE_RADIUS).toBe(20);
  });
});

describe('buildModel colors', () => {
  it('gives the own color by default, then the category color, null without one, and keeps the dead', () => {
    const role = createRole('r');
    const [ana, luis, eva] = ['Ana', 'Luis', 'Eva'].map((name) => addCharacter(role, { name, color: '#111111' }).id);
    setPositions(role, { [ana]: [0, 0], [luis]: [1, 1], [eva]: [2, 2] });
    const { id } = addAttribute(role, 'bando');
    assign(role, [ana, eva], id, addCategory(role, id, 'norte', '#ff0000').id);
    setStatus(role, eva, 'muerto', true);
    const colors = () => buildModel(role).nodes.map((n) => [n.color, Boolean(n.dead)]);
    expect(colors()).toEqual([['#111111', false], ['#111111', false], ['#111111', true]]);
    setColorBy(role, id);
    expect(colors()).toEqual([['#ff0000', false], [null, false], ['#ff0000', true]]);
  });

  it('the tracker rebuilds when the coloring changes', () => {
    const store = createStore();
    let id;
    store.commit((role) => {
      setPositions(role, { [addCharacter(role, { name: 'Ana', color: '#111111' }).id]: [0, 0] });
      ({ id } = addAttribute(role, 'bando'));
    });
    const tracker = createModelTracker(store);
    store.setColorBy(id);
    expect(tracker.update()).toBe(true);
    expect(tracker.model.nodes[0].color).toBeNull();
  });
});

const MAX_LABEL = 100;

// Verbatim copy of the buildModel that walked every relation key with split.
function referenceBuildModel(role) {
  const nodes = role.characters
    .filter((c) => Object.hasOwn(role.positions, c.id))
    .map((c) => {
      const [x, y] = role.positions[c.id];
      const name = c.name.length > MAX_LABEL ? `${c.name.slice(0, MAX_LABEL - 1)}…` : c.name;
      return { id: c.id, name, color: c.color, x, y, r: NODE_RADIUS };
    });
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges = [];
  const seen = new Set();
  for (const key of Object.keys(role.relations)) {
    const [from, to] = key.split('|');
    const a = byId.get(from);
    const b = byId.get(to);
    if (!a || !b || a === b || seen.has(`${to}|${from}`)) continue;
    seen.add(key);
    const ab = getRelation(role, from, to);
    const ba = getRelation(role, to, from);
    if (ab.v === 0 && ba.v === 0) continue;
    edges.push({ a, b, ab, ba, w: (ab.v + ba.v) / 2 });
  }
  return { nodes, byId, edges };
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

describe('buildModel equals the old split-based implementation', () => {
  function randomRole(seed) {
    const rand = mulberry(seed);
    const role = createRole('R');
    const n = Math.floor(rand() * 40);
    const chars = Array.from({ length: n }, (_, i) =>
      addCharacter(role, { name: i === 0 ? 'x'.repeat(150) : `C${i}` }),
    );
    for (const c of chars) if (rand() < 0.2) c.visible = false;
    for (const c of chars) if (rand() < 0.8) role.positions[c.id] = [rand() * 500 - 250, rand() * 500 - 250];
    const rel = (from, to, v, t = '') => {
      role.relations[`${from.id}|${to.id}`] = { v, t };
    };
    const pick = () => chars[Math.floor(rand() * n)];
    const count = n === 0 ? 0 : Math.floor(rand() * n * 3);
    for (let k = 0; k < count; k++) {
      const a = pick();
      const b = pick();
      const v = Math.floor(rand() * 21) - 10;
      const kind = rand();
      if (kind < 0.3) rel(a, b, v, 'one way');
      else if (kind < 0.6) { rel(a, b, v); rel(b, a, Math.floor(rand() * 21) - 10, 'back'); }
      else if (kind < 0.8) { rel(a, b, 3); rel(b, a, -3); }
      else if (kind < 0.9) { rel(a, b, 0); rel(b, a, 0, 'zero'); }
      else rel(a, a, 5); // self relation
    }
    if (n > 1) {
      role.relations[`${chars[0].id}|gone-id`] = { v: 7, t: '' };
      role.relations[`gone-id|${chars[1].id}`] = { v: -4, t: '' };
    }
    return role;
  }

  it('matches nodes, edges and their order on 60 seeded roles (including empty ones)', () => {
    for (let seed = 1; seed <= 60; seed++) {
      const role = randomRole(seed);
      expect(buildModel(role), `seed ${seed}`).toStrictEqual(referenceBuildModel(role));
    }
  });

  it('keeps the relation objects and the zero default of a missing direction', () => {
    const role = createRole('R');
    const a = addCharacter(role, { name: 'A' });
    const b = addCharacter(role, { name: 'B' });
    setPositions(role, { [a.id]: [0, 0], [b.id]: [10, 10] });
    setRelation(role, b.id, a.id, { value: -2, text: 'x' });
    const [edge] = buildModel(role).edges;
    expect(edge.a.id).toBe(b.id);
    expect(edge.ab).toBe(role.relations[`${b.id}|${a.id}`]);
    expect(edge.ba).toStrictEqual({ v: 0, t: '' });
    expect(edge.w).toBe(-1);
  });

  it('does not split the relation keys of a dense role', () => {
    const role = createDenseRole(400); // 159,600 relation keys
    setPositions(role, Object.fromEntries(role.characters.map((c, i) => [c.id, [i, i * 2]])));
    const split = vi.spyOn(String.prototype, 'split');
    try {
      const model = buildModel(role);
      expect(model.edges).toHaveLength((400 * 399) / 2);
      expect(split.mock.calls.length).toBeLessThan(1000);
    } finally {
      split.mockRestore();
    }
  });
});

describe('createModelTracker', () => {
  function track() {
    const store = createStore();
    const chars = [];
    store.commit((r) => {
      for (const name of ['A', 'B', 'C']) chars.push(addCharacter(r, { name }));
      setPositions(r, Object.fromEntries(chars.map((c, i) => [c.id, [i * 10, 0]])));
    });
    const build = vi.fn(buildModel);
    const tracker = createModelTracker(store, build);
    build.mockClear();
    return { store, chars, build, tracker };
  }

  it('builds once at creation and reuses the model while nothing changed', () => {
    const store = createStore();
    const build = vi.fn(buildModel);
    const tracker = createModelTracker(store, build);
    expect(build).toHaveBeenCalledTimes(1);
    const model = tracker.model;
    expect(tracker.update()).toBe(false);
    expect(tracker.model).toBe(model);
    expect(build).toHaveBeenCalledTimes(1);
  });

  it('does not rebuild on markSaved, but does on every kind of change', () => {
    const { store, chars, build, tracker } = track();
    const id = store.getState().activeId;
    store.markSaved(id);
    expect(tracker.update()).toBe(false);
    expect(build).not.toHaveBeenCalled();

    const changes = [
      () => store.commit((r) => updateCharacter(r, chars[0].id, { visible: false })), // hide
      () => store.commit((r) => updateCharacter(r, chars[0].id, { visible: true })), // show
      () => store.commit((r) => setRelation(r, chars[0].id, chars[1].id, { value: 3 })), // edit
      () => store.undo(),
      () => store.commit((r) => updateCharacter(r, chars[2].id, { name: 'Renamed' })),
      () => store.commit((r) => setPosition(r, chars[1].id, [99, 99])),
      () => store.commit((r) => removeCharacter(r, chars[0].id)),
      () => store.renameRole(id, 'Other name'),
    ];
    for (const change of changes) {
      build.mockClear();
      change();
      expect(tracker.update()).toBe(true);
      expect(build).toHaveBeenCalledTimes(1);
      expect(tracker.model).toStrictEqual(referenceBuildModel(store.activeRole()));
    }
  });

  it('rebuilds when another role becomes active, and for a new one', () => {
    const { store, build, tracker } = track();
    const first = store.getState().activeId;
    store.addRole('Second');
    expect(tracker.update()).toBe(true);
    store.setActive(first);
    expect(tracker.update()).toBe(true);
    expect(build).toHaveBeenCalledTimes(2);
    expect(tracker.model.nodes).toHaveLength(3);
  });

  it('shows the undone state, not a stale model', () => {
    const { store, chars, tracker } = track();
    store.commit((r) => setPosition(r, chars[0].id, [500, 500]));
    tracker.update();
    expect(tracker.model.byId.get(chars[0].id).x).toBe(500);
    store.undo();
    tracker.update();
    expect(tracker.model.byId.get(chars[0].id).x).toBe(0);
  });
});
