// Reading the data that the first versions kept in localStorage.
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { readLegacy, backupLegacyUnreadable } from '../src/model/legacyStorage.js';
import { serializeRole } from '../src/model/fileFormat.js';
import { createRole, addCharacter, setRelation } from '../src/model/role.js';

const KEY = 'friends:roles';

function memoryStorage() {
  const data = new Map();
  return {
    data,
    getItem: (key) => data.get(key) ?? null,
    setItem: (key, value) => data.set(key, String(value)),
  };
}

const fail = () => {
  throw new Error('blocked');
};

function sampleRole(name) {
  const role = createRole(name);
  const ana = addCharacter(role, { name: 'Ana', properties: [{ key: 'Edad', value: '30' }] });
  const beto = addCharacter(role, { name: 'Beto' });
  beto.visible = false;
  setRelation(role, ana.id, beto.id, { value: -4, type: 'rivales' });
  role.positions[ana.id] = [1, 2];
  return role;
}

let storage;
beforeEach(() => {
  storage = memoryStorage();
  vi.stubGlobal('localStorage', storage);
});
afterEach(() => vi.unstubAllGlobals());

describe('readLegacy', () => {
  function store(roles, active = 0, dirty) {
    storage.setItem(KEY, JSON.stringify({ active, dirty, roles: roles.map(serializeRole) }));
  }

  it('loads equal roles and keeps which one was active', () => {
    const roles = [sampleRole('A'), sampleRole('B'), createRole('C')];
    store(roles, 1);
    const loaded = readLegacy();
    expect(loaded.roles.map(serializeRole)).toEqual(roles.map(serializeRole));
    expect(loaded.activeId).toBe(loaded.roles[1].id);
  });

  it('returns null when nothing is stored', () => {
    expect(readLegacy()).toBe(null);
  });

  for (const raw of ['{not json', 'null', '5', '{}', '{"roles":[]}', '{"roles":[{"formato":"otro"}],"active":0}']) {
    it(`returns null on corrupt data ${raw}`, () => {
      storage.setItem(KEY, raw);
      expect(readLegacy()).toBe(null);
    });
  }

  it('falls back to the first role when the active index is invalid', () => {
    store([sampleRole('A')], 9);
    const loaded = readLegacy();
    expect(loaded.activeId).toBe(loaded.roles[0].id);
  });

  it('does not crash when storage throws', () => {
    vi.stubGlobal('localStorage', { getItem: fail, setItem: fail });
    expect(readLegacy()).toBe(null);
  });

  it('does not crash when there is no storage at all', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(readLegacy()).toBe(null);
  });

  it('keeps which roles have unsaved changes', () => {
    store([createRole('A'), createRole('B'), createRole('C')], 0, [1]);
    const loaded = readLegacy();
    expect(loaded.dirtyIds).toEqual([loaded.roles[1].id]);
  });

  it('treats data without the unsaved list as clean', () => {
    store([sampleRole('A')]);
    expect(readLegacy().dirtyIds).toEqual([]);
  });
});

describe('backupLegacyUnreadable', () => {
  it('does nothing when nothing is stored', () => {
    expect(backupLegacyUnreadable()).toBe('none');
    expect(storage.data.size).toBe(0);
  });

  it('keeps the raw string under a second key, never replacing an older copy', () => {
    storage.setItem(KEY, 'first');
    expect(backupLegacyUnreadable()).toBe('kept');
    expect(backupLegacyUnreadable()).toBe('kept');
    storage.setItem(KEY, 'second');
    expect(backupLegacyUnreadable()).toBe('kept');
    expect([...storage.data.entries()]).toEqual([
      [KEY, 'second'],
      [`${KEY}:backup`, 'first'],
      [`${KEY}:backup-2`, 'second'],
    ]);
  });

  it('reports failure when the copy cannot be written or storage cannot be read', () => {
    vi.stubGlobal('localStorage', { getItem: (key) => (key === KEY ? 'x' : null), setItem: fail });
    expect(backupLegacyUnreadable()).toBe('failed');
    vi.stubGlobal('localStorage', { getItem: fail, setItem: fail });
    expect(backupLegacyUnreadable()).toBe('failed');
  });
});
