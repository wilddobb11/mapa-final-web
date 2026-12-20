import { describe, it, expect } from 'vitest';
import { createDenseRole, createSparseRole } from '../bench/generate.js';

const keysOf = (role) => Object.keys(role.relations);

describe('test-role generators', () => {
  it('dense role has every ordered pair', () => {
    const role = createDenseRole(20);
    expect(role.characters).toHaveLength(20);
    expect(keysOf(role)).toHaveLength(380);
    expect(Object.values(role.relations).some((r) => r.v < 0)).toBe(true);
    expect(Object.values(role.relations).every((r) => r.v !== 0)).toBe(true);
    expect(role.positions).toEqual({});
  });

  it('sparse role has about perCharacter outgoing relations each', () => {
    const role = createSparseRole(200, 5);
    expect(role.characters).toHaveLength(200);
    const count = keysOf(role).length;
    expect(count).toBeGreaterThanOrEqual(800);
    expect(count).toBeLessThanOrEqual(1000);
  });

  it('is deterministic', () => {
    expect(keysOf(createDenseRole(10)).map((k) => k.split('|').map((id) => id.length))).toEqual(
      keysOf(createDenseRole(10)).map((k) => k.split('|').map((id) => id.length)),
    );
    const a = createSparseRole(50, 3);
    const b = createSparseRole(50, 3);
    // Ids are random UUIDs, so compare by character index.
    const idx = (role) => new Map(role.characters.map((c, i) => [c.id, i]));
    const shape = (role) => {
      const m = idx(role);
      return keysOf(role).map((k) => k.split('|').map((id) => m.get(id)).join('>'));
    };
    expect(shape(a)).toEqual(shape(b));
    const dense = (role) => {
      const m = idx(role);
      return keysOf(role).map((k) => `${k.split('|').map((id) => m.get(id)).join('>')}:${role.relations[k].v}`);
    };
    expect(dense(createDenseRole(10))).toEqual(dense(createDenseRole(10)));
  });

  it('never relates a character to itself', () => {
    for (const role of [createDenseRole(15), createSparseRole(60, 4)]) {
      for (const key of keysOf(role)) {
        const [a, b] = key.split('|');
        expect(a).not.toBe(b);
      }
    }
  });
});
