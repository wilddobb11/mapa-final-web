import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { saveAll, loadAll, backupUnreadable } from '../src/model/storage.js';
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
  loadAll(); // as at app start: this tab has seen the empty storage
});
afterEach(() => vi.unstubAllGlobals());

describe('saveAll / loadAll', () => {
  it('loads equal roles and keeps which one was active', () => {
    const roles = [sampleRole('A'), sampleRole('B'), createRole('C')];
    expect(saveAll(roles, roles[1].id)).toBe('saved');
    const loaded = loadAll();
    expect(loaded.roles.map(serializeRole)).toEqual(roles.map(serializeRole));
    expect(loaded.activeId).toBe(loaded.roles[1].id);
  });

  it('returns null when nothing is stored', () => {
    expect(loadAll()).toBe(null);
  });

  for (const raw of ['{not json', 'null', '5', '{}', '{"roles":[]}', '{"roles":[{"formato":"otro"}],"active":0}']) {
    it(`returns null on corrupt data ${raw}`, () => {
      storage.setItem(KEY, raw);
      expect(loadAll()).toBe(null);
    });
  }

  it('falls back to the first role when the active index is invalid', () => {
    storage.setItem(KEY, JSON.stringify({ active: 9, roles: [serializeRole(sampleRole('A'))] }));
    const loaded = loadAll();
    expect(loaded.activeId).toBe(loaded.roles[0].id);
  });

  it('does not crash when storage throws', () => {
    vi.stubGlobal('localStorage', { getItem: fail, setItem: fail });
    expect(loadAll()).toBe(null);
    expect(saveAll([createRole('A')], 'x')).toBe('failed');
  });

  it('does not crash when there is no storage at all', () => {
    vi.stubGlobal('localStorage', undefined);
    expect(loadAll()).toBe(null);
    expect(saveAll([createRole('A')], 'x')).toBe('failed');
  });

  it('keeps which roles have unsaved changes', () => {
    const roles = [createRole('A'), createRole('B'), createRole('C')];
    saveAll(roles, roles[0].id, (id) => id === roles[1].id);
    const loaded = loadAll();
    expect(loaded.dirtyIds).toEqual([loaded.roles[1].id]);
  });

  it('treats data without the unsaved list as clean', () => {
    storage.setItem(KEY, JSON.stringify({ active: 0, roles: [serializeRole(sampleRole('A'))] }));
    expect(loadAll().dirtyIds).toEqual([]);
  });
});

describe('another tab', () => {
  const other = JSON.stringify({ active: 0, roles: [serializeRole(createRole('Otra pestaña'))] });
  const roles = [createRole('A'), createRole('B')];

  it('is never overwritten after it changed the stored data, not even by switching role', () => {
    saveAll(roles, roles[0].id);
    storage.setItem(KEY, other);
    expect(saveAll(roles, roles[1].id)).toBe('conflict');
    expect(saveAll(roles, roles[1].id)).toBe('conflict');
    expect(storage.getItem(KEY)).toBe(other);
  });

  it('is detected when it wrote into empty storage', () => {
    storage.setItem(KEY, other);
    expect(saveAll(roles, roles[0].id)).toBe('conflict');
  });

  it('is not suspected for data this tab read or wrote itself', () => {
    storage.setItem(KEY, other);
    loadAll();
    expect(saveAll(roles, roles[0].id)).toBe('saved');
    expect(saveAll(roles, roles[1].id)).toBe('saved');
  });

  it('is not suspected when the stored data was removed', () => {
    saveAll(roles, roles[0].id);
    storage.data.clear();
    expect(saveAll(roles, roles[1].id)).toBe('saved');
  });
});

describe('backupUnreadable', () => {
  it('does nothing when nothing is stored', () => {
    expect(backupUnreadable()).toBe('none');
    expect(storage.data.size).toBe(0);
  });

  it('keeps the raw string under a second key, never replacing an older copy', () => {
    storage.setItem(KEY, 'first');
    expect(backupUnreadable()).toBe('kept');
    expect(backupUnreadable()).toBe('kept');
    storage.setItem(KEY, 'second');
    expect(backupUnreadable()).toBe('kept');
    expect([...storage.data.entries()]).toEqual([
      [KEY, 'second'],
      [`${KEY}:backup`, 'first'],
      [`${KEY}:backup-2`, 'second'],
    ]);
  });

  it('reports failure when the copy cannot be written or storage cannot be read', () => {
    vi.stubGlobal('localStorage', { getItem: (key) => (key === KEY ? 'x' : null), setItem: fail });
    expect(backupUnreadable()).toBe('failed');
    vi.stubGlobal('localStorage', { getItem: fail, setItem: fail });
    expect(backupUnreadable()).toBe('failed');
  });
});
