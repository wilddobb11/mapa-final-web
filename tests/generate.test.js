// The generated lists that tests and benchmarks use.
import { describe, it, expect } from 'vitest';
import { createDenseRole, createSparseRole, createCampaign, createMapCampaign } from '../bench/generate.js';
import { serializeRole, parseRole } from '../src/model/fileFormat.js';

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

describe('createCampaign', () => {
  it('builds scenes that each have their own table with one change', () => {
    const role = createCampaign(10, 3, 5);
    expect(role.characters).toHaveLength(10);
    expect(role.scenes).toHaveLength(5);
    expect(new Set(role.scenes.map((s) => s.tableId)).size).toBe(5);
    for (let i = 1; i < 5; i++) expect(role.scenes[i].relations).not.toEqual(role.scenes[i - 1].relations);
    expect(role.relations).toBe(role.scenes.find((s) => s.id === role.sceneId).relations);
  });

  it('relates every pair when perCharacter covers everyone else', () => {
    const role = createCampaign(10, 9, 2);
    expect(Object.keys(role.scenes[0].relations)).toHaveLength(90);
  });
});

describe('map campaign generator', () => {
  it('places everyone on maps with images, changing something every scene', () => {
    const role = createMapCampaign(20, 4, { imageBytes: 3000 });
    expect(role.maps).toHaveLength(3);
    expect(role.scenes).toHaveLength(4);
    expect(Object.keys(role.images)).toHaveLength(9);
    for (const scene of role.scenes) expect(Object.keys(scene.spots)).toHaveLength(20);
    const places = Object.values(role.scenes[0].maps).flatMap((c) => c.layers.flatMap((l) => l.places));
    expect(places).toHaveLength(90);
    expect(new Set(role.scenes.map((s) => s.maps[role.maps[0].id].id)).size).toBe(4);
    expect(serializeRole(parseRole(serializeRole(role)))).toEqual(serializeRole(role));
  });
});
