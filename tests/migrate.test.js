// Moving the old localStorage data to IndexedDB.
import 'fake-indexeddb/auto';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { openStorage } from '../src/model/storage.js';
import { migrateLegacy } from '../src/model/migrate.js';
import { serializeRole } from '../src/model/fileFormat.js';
import { createRole, addCharacter, setRelation } from '../src/model/role.js';

let counter = 0;
const opened = [];
async function open() {
  const storage = await openStorage({ name: `friends-migrate-${++counter}-${Math.random().toString(36).slice(2)}` });
  opened.push(storage);
  return storage;
}
afterEach(() => {
  vi.unstubAllGlobals();
  while (opened.length) opened.pop()?.close();
});

function sampleRole(name) {
  const role = createRole(name);
  const ana = addCharacter(role, { name: 'Ana', properties: [{ key: 'Edad', value: '30' }] });
  const beto = addCharacter(role, { name: 'Beto' });
  setRelation(role, ana.id, beto.id, { value: -4, type: 'rivales' });
  role.positions[ana.id] = [1, 2];
  return role;
}

function legacyOf(...roles) {
  return { roles, activeId: roles[1]?.id ?? roles[0].id, dirtyIds: [roles[0].id] };
}

// A localStorage stand-in holding the old payload; it must still be intact afterwards.
function fakeLocalStorage(payload) {
  const data = new Map([['friends:roles', payload]]);
  const calls = [];
  vi.stubGlobal('localStorage', {
    getItem: (k) => data.get(k) ?? null,
    setItem: (k, v) => (calls.push(['set', k]), data.set(k, String(v))),
    removeItem: (k) => (calls.push(['remove', k]), data.delete(k)),
    clear: () => calls.push(['clear']),
  });
  return { data, calls };
}

describe('migrateLegacy', () => {
  it('migrates a legacy payload and reads back equal roles', async () => {
    const payload = '{"roles":[]}';
    const ls = fakeLocalStorage(payload);
    const storage = await open();
    expect((await storage.load()).status).toBe('empty');
    const legacy = legacyOf(sampleRole('A'), sampleRole('B'));
    expect(await migrateLegacy(storage, legacy)).toBe('migrated');
    const loaded = await storage.load();
    expect(loaded.status).toBe('ok');
    expect(loaded.roles.map(serializeRole)).toEqual(legacy.roles.map(serializeRole));
    expect(loaded.activeId).toBe(legacy.activeId);
    expect(loaded.dirtyIds).toEqual(legacy.dirtyIds);
    expect(ls.data.get('friends:roles')).toBe(payload);
    expect(ls.calls).toEqual([]);
  });

  it("when the read-back differs (simulated by a storage whose load drops a role) it returns 'failed'", async () => {
    const payload = '{"roles":[1]}';
    const ls = fakeLocalStorage(payload);
    const real = await open();
    const lossy = {
      save: real.save,
      load: async () => {
        const result = await real.load();
        return { ...result, roles: result.roles.slice(1) };
      },
    };
    await real.load();
    const legacy = legacyOf(sampleRole('A'), sampleRole('B'));
    expect(await migrateLegacy(lossy, legacy)).toBe('failed');
    expect(ls.data.get('friends:roles')).toBe(payload);
    expect(ls.calls).toEqual([]);
  });

  it("returns 'failed' when the save does not succeed", async () => {
    const storage = { save: async () => 'failed', load: vi.fn() };
    expect(await migrateLegacy(storage, legacyOf(sampleRole('A')))).toBe('failed');
    expect(storage.load).not.toHaveBeenCalled();
  });

  it("returns 'failed' when the read-back content differs", async () => {
    const real = await open();
    await real.load();
    const altered = {
      save: real.save,
      load: async () => {
        const result = await real.load();
        result.roles[0].name = 'other';
        return result;
      },
    };
    expect(await migrateLegacy(altered, legacyOf(sampleRole('A')))).toBe('failed');
  });

  // Opens a second handle on the same database name, as the next page start would.
  async function openSame(name) {
    const storage = await openStorage({ name });
    opened.push(storage);
    return storage;
  }
  const dbName = () => `friends-migrate-undo-${++counter}-${Math.random().toString(36).slice(2)}`;

  it('after a read-back mismatch the store is empty again and a second startup migrates from the legacy payload again', async () => {
    const payload = '{"roles":[1]}';
    const ls = fakeLocalStorage(payload);
    const name = dbName();
    const real = await openSame(name);
    await real.load();
    const lying = {
      save: real.save,
      clear: real.clear,
      load: async () => {
        const result = await real.load();
        result.roles[0].name = 'other';
        return result;
      },
    };
    const legacy = legacyOf(sampleRole('A'), sampleRole('B'));
    expect(await migrateLegacy(lying, legacy)).toBe('failed');
    expect(await real.load()).toEqual({ status: 'empty' });
    const next = await openSame(name); // next start
    expect((await next.load()).status).toBe('empty');
    expect(await migrateLegacy(next, legacy)).toBe('migrated');
    expect(ls.data.get('friends:roles')).toBe(payload);
    expect(ls.calls).toEqual([]);
  });

  it('a load() that throws after the save also ends with a cleared store', async () => {
    const name = dbName();
    const real = await openSame(name);
    await real.load();
    const throwing = {
      save: real.save,
      clear: real.clear,
      load: async () => {
        throw new Error('boom');
      },
    };
    expect(await migrateLegacy(throwing, legacyOf(sampleRole('A')))).toBe('failed');
    expect(await real.load()).toEqual({ status: 'empty' });
  });

  it('never throws even when clear itself throws', async () => {
    const storage = {
      save: async () => 'saved',
      load: async () => ({ status: 'unreadable' }),
      clear: async () => {
        throw new Error('no');
      },
    };
    expect(await migrateLegacy(storage, legacyOf(sampleRole('A')))).toBe('failed');
  });

  it('a conflicting save does not clear', async () => {
    const storage = { save: async () => 'conflict', load: vi.fn(), clear: vi.fn() };
    expect(await migrateLegacy(storage, legacyOf(sampleRole('A')))).toBe('failed');
    expect(storage.clear).not.toHaveBeenCalled();
  });

  it('a failed save does not clear', async () => {
    const storage = { save: async () => 'failed', load: vi.fn(), clear: vi.fn() };
    expect(await migrateLegacy(storage, legacyOf(sampleRole('A')))).toBe('failed');
    expect(storage.clear).not.toHaveBeenCalled();
  });
});
