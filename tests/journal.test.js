// Undoing each kind of edit of a list.
import { describe, it, expect } from 'vitest';
import { createJournal, recordInto, note, revert } from '../src/model/journal.js';
import {
  createRole,
  addCharacter,
  updateCharacter,
  removeCharacter,
  setRelation,
  setPositions,
  setPosition,
} from '../src/model/role.js';

function roleWith(...names) {
  const role = createRole('Test');
  const chars = names.map((name) => addCharacter(role, { name }));
  return { role, chars };
}

function journaled(role, fn) {
  const journal = createJournal();
  recordInto(journal, () => fn(role));
  return journal;
}

function mulberry32(seed) {
  let a = seed;
  return () => {
    a = (a + 0x6d2b79f5) | 0;
    let t = Math.imul(a ^ (a >>> 15), 1 | a);
    t = (t + Math.imul(t ^ (t >>> 7), 61 | t)) ^ t;
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

describe('journal', () => {
  it('reverts a relation set, changed and cleared', () => {
    const { role, chars } = roleWith('A', 'B', 'C');
    const [a, b, c] = chars;
    setRelation(role, a.id, b.id, { value: 3, type: 'x' });

    const before1 = structuredClone(role);
    const set = journaled(role, (r) => setRelation(r, a.id, c.id, { value: 5, type: 'y' }));
    revert(role, set.entries);
    expect(role).toEqual(before1);

    const before2 = structuredClone(role);
    const changed = journaled(role, (r) => setRelation(r, a.id, b.id, { value: -2, type: 'z' }));
    revert(role, changed.entries);
    expect(role).toEqual(before2);

    const before3 = structuredClone(role);
    const cleared = journaled(role, (r) => setRelation(r, a.id, b.id, { value: 0, type: '' }));
    expect(role.relations[`${a.id}|${b.id}`]).toBeUndefined();
    revert(role, cleared.entries);
    expect(role).toEqual(before3);

    const before4 = structuredClone(role);
    const mutual = journaled(role, (r) => setRelation(r, b.id, c.id, { value: 4, type: 'm' }, true));
    expect(mutual.entries).toHaveLength(2);
    revert(role, mutual.entries);
    expect(role).toEqual(before4);
  });

  it('reverts an added character', () => {
    const { role } = roleWith('A');
    const before = structuredClone(role);
    const j = journaled(role, (r) => addCharacter(r, { name: 'B' }));
    expect(role.characters).toHaveLength(2);
    revert(role, j.entries);
    expect(role).toEqual(before);
  });

  it('reverts a character update (name, color, visible, properties)', () => {
    const { role, chars } = roleWith('A');
    const before = structuredClone(role);
    const j = journaled(role, (r) =>
      updateCharacter(r, chars[0].id, {
        name: 'Z',
        color: '#112233',
        visible: false,
        properties: [{ k: 'a', v: 'b' }],
      }),
    );
    expect(role.characters[0].name).toBe('Z');
    revert(role, j.entries);
    expect(role).toEqual(before);
  });

  it('reverts the removal of a character with relations in both directions and a map position', () => {
    const { role, chars } = roleWith('A', 'B', 'C', 'D');
    const [a, b, c, d] = chars;
    setRelation(role, a.id, b.id, { value: 2, type: 'p' });
    setRelation(role, c.id, b.id, { value: -4, type: 'q' });
    setRelation(role, a.id, d.id, { value: 7, type: '' });
    setPosition(role, b.id, [10, 20]);
    setPosition(role, a.id, [1, 2]);
    const before = structuredClone(role);
    const j = journaled(role, (r) => removeCharacter(r, b.id));
    expect(role.characters.map((x) => x.id)).toEqual([a.id, c.id, d.id]);
    revert(role, j.entries);
    expect(role).toEqual(before);
    expect(role.characters[1].id).toBe(b.id);
    expect(role.positions[b.id]).toEqual([10, 20]);
  });

  it('reverts setPositions and setPosition in a mixed sequence', () => {
    const { role, chars } = roleWith('A', 'B');
    setPosition(role, chars[0].id, [5, 5]);
    const before = structuredClone(role);
    const j = journaled(role, (r) => {
      setPosition(r, chars[1].id, [1, 1]);
      setPositions(r, { [chars[0].id]: [9, 9] });
      setPosition(r, chars[0].id, [3, 3]);
    });
    expect(role.positions).toEqual({ [chars[0].id]: [3, 3] });
    revert(role, j.entries);
    expect(role).toEqual(before);
  });

  it('note outside a journal does nothing', () => {
    const { role, chars } = roleWith('A', 'B');
    expect(() => note({ k: 'add', id: 'x' })).not.toThrow();
    const j = createJournal();
    setRelation(role, chars[0].id, chars[1].id, { value: 1, type: '' });
    expect(j.entries).toHaveLength(0);
  });

  it('recordInto restores the previous journal when fn throws', () => {
    const outer = createJournal();
    const inner = createJournal();
    recordInto(outer, () => {
      expect(() =>
        recordInto(inner, () => {
          note({ k: 'add', id: 'in' });
          throw new Error('boom');
        }),
      ).toThrow('boom');
      note({ k: 'add', id: 'out' });
    });
    expect(inner.entries.map((e) => e.id)).toEqual(['in']);
    expect(outer.entries.map((e) => e.id)).toEqual(['out']);
    note({ k: 'add', id: 'after' });
    expect(outer.entries).toHaveLength(1);
  });

  it('randomised: 200 seeded random operations, each its own journal; reverting them newest first reproduces every earlier snapshot', () => {
    const rand = mulberry32(12345);
    const pick = (arr) => arr[Math.floor(rand() * arr.length)];
    const role = createRole('Rand');
    for (let i = 0; i < 4; i++) addCharacter(role, { name: `init${i}` });
    const steps = [];
    let counter = 0;
    for (let i = 0; i < 200; i++) {
      const snapshot = structuredClone(role);
      const journal = createJournal();
      const ids = role.characters.map((c) => c.id);
      const op = Math.floor(rand() * 6);
      recordInto(journal, () => {
        if (op === 0 || ids.length < 2) addCharacter(role, { name: `n${counter++}` });
        else if (op === 1) {
          updateCharacter(role, pick(ids), {
            name: `u${counter++}`,
            visible: rand() < 0.5,
            properties: [{ k: 'k', v: String(counter) }],
          });
        } else if (op === 2) removeCharacter(role, pick(ids));
        else if (op === 3) {
          const from = pick(ids);
          const to = pick(ids.filter((x) => x !== from));
          setRelation(role, from, to, { value: Math.floor(rand() * 21) - 10, type: rand() < 0.5 ? '' : 't' }, rand() < 0.5);
        } else if (op === 4) setPosition(role, pick(ids), [rand(), rand()]);
        else {
          const next = {};
          for (const id of ids) if (rand() < 0.6) next[id] = [rand(), rand()];
          setPositions(role, next);
        }
      });
      steps.push({ snapshot, journal });
    }
    for (let i = steps.length - 1; i >= 0; i--) {
      revert(role, steps[i].journal.entries);
      expect(role).toEqual(steps[i].snapshot);
    }
  });

  it("an entry's size does not depend on the role", () => {
    const role = createRole('Big');
    for (let i = 0; i < 2000; i++) addCharacter(role, { name: `c${i}` });
    const ids = role.characters.map((c) => c.id);
    for (let i = 0; i < 20000; i++) {
      role.relations[`${ids[i % 2000]}|${ids[(i * 7 + 1) % 2000]}`] = { v: 1, t: '' };
    }
    const j = journaled(role, (r) => setRelation(r, ids[0], ids[1], { value: 9, type: 'k' }));
    expect(j.entries).toHaveLength(1);
  });
});
