// Scenes in the autosave database: only what changed is written.
import 'fake-indexeddb/auto';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { openStorage } from '../src/model/storage.js';
import { createRole, addCharacter, removeCharacter, setRelation, setStatus } from '../src/model/role.js';
import { newScene, showScene, deleteScene, renameScene } from '../src/model/timeline.js';
import { createJournal, recordInto, revert } from '../src/model/journal.js';
import { serializeRole } from '../src/model/fileFormat.js';

let counter = 0;
const opened = [];
const freshName = () => `friends-scenes-${++counter}-${Math.random().toString(36).slice(2)}`;

async function open(name) {
  const storage = await openStorage({ name });
  if (storage) opened.push(storage);
  return storage;
}
afterEach(() => {
  vi.restoreAllMocks();
  while (opened.length) opened.pop()?.close();
});

// Scene 1 and 2 share a table; scene 3 has its own.
function timelineRole() {
  const role = createRole('T');
  const ana = addCharacter(role, { name: 'Ana' });
  const beto = addCharacter(role, { name: 'Beto' });
  setRelation(role, ana.id, beto.id, { value: 1, type: 'a' });
  newScene(role);
  setStatus(role, ana.id, 'muerto', true);
  newScene(role);
  setRelation(role, ana.id, beto.id, { value: 3, type: 'a' });
  return { role, ana, beto };
}

const state = (roles, changedIds = roles.map((r) => r.id)) => ({
  roles,
  activeId: roles[0]?.id ?? '',
  dirtyIds: [],
  changedIds,
});

function raw(name, version) {
  return new Promise((resolve, reject) => {
    const request = indexedDB.open(name, version);
    request.onsuccess = () => resolve(request.result);
    request.onerror = () => reject(request.error);
  });
}
async function records(name, store) {
  const db = await raw(name);
  const all = await new Promise((resolve) => {
    db.transaction(store).objectStore(store).getAll().onsuccess = (e) => resolve(e.target.result);
  });
  db.close();
  return all;
}

async function reload(name) {
  return (await open(name)).load();
}

// Records written by one save, as [store, record].
function spyPuts() {
  const puts = [];
  const original = IDBObjectStore.prototype.put;
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (value, key) {
    puts.push([this.name, value]);
    return original.call(this, value, key);
  });
  return puts;
}

async function saved(role) {
  const name = freshName();
  const storage = await open(name);
  await storage.load();
  expect(await storage.save(state([role]))).toBe('saved');
  return { name, storage };
}

describe('storage per scene', () => {
  it('round-trips scenes, statuses and the shared table', async () => {
    const { role } = timelineRole();
    showScene(role, role.scenes[1].id);
    const { name } = await saved(role);
    const [loaded] = (await reload(name)).roles;
    expect(loaded).toEqual(role);
    expect(loaded.scenes[0].relations).toBe(loaded.scenes[1].relations);
    expect(loaded.relations).toBe(loaded.scenes[1].relations);
    expect(await records(name, 'tables')).toHaveLength(2);
    expect(await records(name, 'scenes')).toHaveLength(3);
    const [record] = await records(name, 'roles');
    expect(record.relations).toBeUndefined();
    expect(record.scenes).toBeUndefined();
  });

  it('editing one scene writes the role, that scene and its table only', async () => {
    const { role, ana, beto } = timelineRole();
    const { name, storage } = await saved(role);
    showScene(role, role.scenes[0].id);
    setRelation(role, beto.id, ana.id, { value: 5, type: '' });
    const puts = spyPuts();
    expect(await storage.save(state([role]))).toBe('saved');
    expect(puts.filter(([s]) => s === 'scenes').map(([, r]) => r.id)).toEqual([role.scenes[0].id]);
    expect(puts.filter(([s]) => s === 'tables').map(([, r]) => r.tableId)).toEqual([role.scenes[0].tableId]);
    expect((await reload(name)).roles[0]).toEqual(role);
  });

  it('renaming a scene or changing a status writes that scene and no table', async () => {
    const { role, beto } = timelineRole();
    const { name, storage } = await saved(role);
    renameScene(role, role.scenes[1].id, { name: 'Huida', label: '' });
    setStatus(role, beto.id, 'muerto', true); // scene 3 is shown
    const puts = spyPuts();
    await storage.save(state([role]));
    expect(puts.filter(([s]) => s === 'scenes').map(([, r]) => r.id)).toEqual([role.scenes[1].id, role.scenes[2].id]);
    expect(puts.filter(([s]) => s === 'tables')).toEqual([]);
    expect((await reload(name)).roles[0]).toEqual(role);
  });

  it('every way of changing a table reaches storage: edit, undo, remove a character, undo', async () => {
    const { role, ana, beto } = timelineRole();
    const { name, storage } = await saved(role);
    const check = async () => {
      expect(await storage.save(state([role]))).toBe('saved');
      expect(serializeRole((await reload(name)).roles[0])).toEqual(serializeRole(role));
      await storage.load(); // reload() used another connection; nothing else wrote
    };
    for (const change of [
      () => setRelation(role, ana.id, beto.id, { value: 7, type: '' }),
      () => removeCharacter(role, beto.id),
    ]) {
      const journal = createJournal();
      recordInto(journal, change);
      await check();
      revert(role, journal.entries);
      await check();
    }
  });

  it('a later save after loading writes only what changed', async () => {
    const { role } = timelineRole();
    const { name } = await saved(role);
    const storage = await open(name);
    const [loaded] = (await storage.load()).roles;
    const puts = spyPuts();
    await storage.save(state([loaded]));
    expect(puts.map(([s]) => s)).toEqual(['roles', 'meta']);
  });

  it('deleting a scene or a role removes its records', async () => {
    const { role } = timelineRole();
    const other = createRole('O');
    const name = freshName();
    const storage = await open(name);
    await storage.load();
    await storage.save(state([role, other]));
    deleteScene(role, role.scenes[2].id);
    await storage.save(state([role, other]));
    expect((await records(name, 'scenes')).filter((s) => s.roleId === role.id)).toHaveLength(2);
    expect((await records(name, 'tables')).filter((t) => t.roleId === role.id)).toHaveLength(1);
    await storage.save(state([other], []));
    expect((await records(name, 'scenes')).every((s) => s.roleId === other.id)).toBe(true);
    expect((await records(name, 'tables')).every((t) => t.roleId === other.id)).toBe(true);
  });

  it('loads the healthy lists when one is damaged, and names it', async () => {
    const roles = ['Uno', 'Dos', 'Tres'].map(createRole);
    const name = `damaged-${crypto.randomUUID()}`;
    const first = await open(name);
    await first.save({ roles, activeId: roles[1].id, dirtyIds: [roles[1].id, roles[2].id], changedIds: roles.map((r) => r.id) });
    first.close();
    const db = await raw(name);
    await new Promise((resolve) => {
      const tx = db.transaction('scenes', 'readwrite');
      tx.objectStore('scenes').delete([roles[1].id, roles[1].scenes[0].id]);
      tx.oncomplete = resolve;
    });
    db.close();
    const storage = await open(name);
    const loaded = await storage.load();
    expect(loaded.status).toBe('ok');
    expect(loaded.roles.map((r) => r.name)).toEqual(['Uno', 'Tres']);
    expect(loaded.damaged).toEqual(['Dos']);
    expect([loaded.activeId, loaded.dirtyIds]).toEqual([roles[0].id, [roles[2].id]]);
    expect(await storage.backupUnreadable()).toBe('kept');
  });

  it('a missing scene record makes load unreadable and the backup keeps scenes and tables', async () => {
    const { role } = timelineRole();
    const { name } = await saved(role);
    const db = await raw(name);
    await new Promise((resolve) => {
      const tx = db.transaction('scenes', 'readwrite');
      tx.objectStore('scenes').delete([role.id, role.scenes[0].id]);
      tx.oncomplete = resolve;
    });
    db.close();
    const storage = await open(name);
    expect(await storage.load()).toEqual({ status: 'unreadable' });
    expect(await storage.backupUnreadable()).toBe('kept');
    const [backup] = await records(name, 'backup');
    expect(backup.scenes).toHaveLength(2);
    expect(backup.tables).toHaveLength(2);
  });
});

describe('upgrade from the version 1 database', () => {
  // A role as the app stored it before timelines.
  const oldRole = () => ({
    id: 'r1',
    name: 'Viejo',
    characters: ['a', 'b'].map((id) => ({ id, name: id, color: '#ff0000', visible: true, properties: [] })),
    relations: { 'a|b': { v: -4, t: 'rivales' } },
    positions: { a: [1, 2] },
  });
  const meta = { order: ['r1'], active: 'r1', dirty: ['r1'], revision: 7 };

  async function oldDatabase() {
    const name = freshName();
    const db = await new Promise((resolve) => {
      const request = indexedDB.open(name, 1);
      request.onupgradeneeded = () => {
        request.result.createObjectStore('roles', { keyPath: 'id' });
        request.result.createObjectStore('meta');
        request.result.createObjectStore('backup');
      };
      request.onsuccess = () => resolve(request.result);
    });
    await new Promise((resolve) => {
      const tx = db.transaction(['roles', 'meta'], 'readwrite');
      tx.objectStore('roles').put(oldRole());
      tx.objectStore('meta').put(meta, 'state');
      tx.oncomplete = resolve;
    });
    db.close();
    return name;
  }

  it('turns each role into a one-scene timeline and keeps the old records in backup', async () => {
    const name = await oldDatabase();
    const storage = await open(name);
    const loaded = await storage.load();
    expect(loaded).toMatchObject({ status: 'ok', activeId: 'r1', dirtyIds: ['r1'] });
    const [role] = loaded.roles;
    expect(role.scenes).toHaveLength(1);
    expect(role.relations).toEqual(oldRole().relations);
    expect(role.positions).toEqual(oldRole().positions);
    expect(await records(name, 'backup')).toEqual([{ roles: [oldRole()], meta }]);
    expect(await storage.save(state([role]))).toBe('saved');
    expect(await records(name, 'backup')).toHaveLength(1);
  });

  it('a failing upgrade leaves the version 1 data as it was', async () => {
    const name = await oldDatabase();
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect(await openStorage({ name })).toBe(null);
    vi.restoreAllMocks();
    const db = await raw(name);
    expect(db.version).toBe(1);
    db.close();
    expect(await records(name, 'roles')).toEqual([oldRole()]);
  });
});
