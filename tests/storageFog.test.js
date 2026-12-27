// Fog and what is hidden from players in the autosave database.
import 'fake-indexeddb/auto';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { openStorage } from '../src/model/storage.js';
import { createRole, addCharacter } from '../src/model/role.js';
import { newScene, showScene } from '../src/model/timeline.js';
import { serializeRole } from '../src/model/fileFormat.js';
import { addMap, contentOf, deleteMap } from '../src/model/maps.js';
import { setSecret } from '../src/model/placement.js';
import { addFog, coverAll } from '../src/model/fog.js';

let counter = 0;
const opened = [];
const freshName = () => `friends-fog-${++counter}-${Math.random().toString(36).slice(2)}`;

async function open(name) {
  const storage = await openStorage({ name });
  if (storage) opened.push(storage);
  return storage;
}
afterEach(() => {
  vi.restoreAllMocks();
  while (opened.length) opened.pop()?.close();
});

const state = (roles) => ({ roles, activeId: roles[0].id, dirtyIds: [], changedIds: roles.map((r) => r.id) });
const rect = (x) => ({ type: 'rect', x, y: 0, w: 10, h: 10 });

function watchPuts() {
  const puts = {};
  const original = IDBObjectStore.prototype.put;
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (...args) {
    puts[this.name] = (puts[this.name] ?? 0) + 1;
    return original.apply(this, args);
  });
  return puts;
}

const request = (r) => new Promise((resolve, reject) => ((r.onsuccess = () => resolve(r.result)), (r.onerror = () => reject(r.error))));

async function inDatabase(name, stores, work) {
  const db = await request(indexedDB.open(name));
  const tx = db.transaction(stores, 'readwrite');
  const done = new Promise((resolve) => (tx.oncomplete = resolve));
  const result = work(tx);
  await done;
  db.close();
  return result;
}

function fogRole() {
  const role = createRole('F');
  const ana = addCharacter(role, { name: 'Ana' }).id;
  const mapId = addMap(role, 'Ciudad').id;
  const layerId = contentOf(role, mapId).layers[0].id;
  coverAll(role, mapId, layerId);
  setSecret(role, ana, true);
  newScene(role);
  addFog(role, mapId, layerId, false, rect(0));
  return { role, mapId, layerId };
}

describe('fog in the autosave', () => {
  it('comes back with the marks, sharing its actions between scenes', async () => {
    const name = freshName();
    const storage = await open(name);
    const { role, mapId, layerId } = fogRole();
    let puts = watchPuts();
    expect(await storage.save(state([role]))).toBe('saved');
    expect([puts.fogs, puts.strokes]).toEqual([2, 2]);
    vi.restoreAllMocks();
    const { roles } = await (await open(name)).load();
    expect(serializeRole(roles[0])).toEqual(serializeRole(role));
    const [first, second] = roles[0].scenes.map((s) => s.fog[mapId][layerId].ops);
    expect(second[0]).toBe(first[0]);
    expect(roles[0].fog).toBe(roles[0].scenes[1].fog);
  });

  it('writes only the new action of a changed fog', async () => {
    const storage = await open(freshName());
    const { role, mapId, layerId } = fogRole();
    await storage.save(state([role]));
    addFog(role, mapId, layerId, false, rect(20));
    const puts = watchPuts();
    await storage.save(state([role]));
    expect([puts.fogs, puts.strokes]).toEqual([1, 1]);
  });

  it('leaves no records of fog that is gone', async () => {
    const name = freshName();
    const storage = await open(name);
    const { role, mapId } = fogRole();
    await storage.save(state([role]));
    deleteMap(role, mapId);
    await storage.save(state([role]));
    const counts = await inDatabase(name, ['fogs', 'strokes'], (tx) => [tx.objectStore('fogs').count(), tx.objectStore('strokes').count()]);
    expect(counts.map((c) => c.result)).toEqual([0, 0]);
  });

  it('reads as unreadable when an action is missing, and keeps a copy', async () => {
    const name = freshName();
    const storage = await open(name);
    await storage.save(state([fogRole().role]));
    await inDatabase(name, ['strokes'], (tx) => tx.objectStore('strokes').clear());
    const again = await open(name);
    expect((await again.load()).status).toBe('unreadable');
    expect(await again.backupUnreadable()).toBe('kept');
    const [copy] = await inDatabase(name, ['backup'], (tx) => tx.objectStore('backup').getAll()).then(async (r) => r.result);
    expect(copy.fogs).toHaveLength(2);
  });

  it('loads and saves a version 3 database', async () => {
    const name = freshName();
    const role = createRole('Old');
    const scene = role.scenes[0];
    const open3 = indexedDB.open(name, 3);
    open3.onupgradeneeded = () => {
      const db = open3.result;
      const { relations, statuses, scenes, spots, groups, fog, secrets, images, ...record } = role;
      db.createObjectStore('roles', { keyPath: 'id' }).put({ ...record, sceneOrder: [scene.id] });
      db.createObjectStore('meta').put({ order: [role.id], active: role.id, dirty: [], revision: 1 }, 'state');
      db.createObjectStore('backup');
      db.createObjectStore('scenes', { keyPath: ['roleId', 'id'] }).put({ roleId: role.id, id: scene.id, name: 'Escena 1', label: '', tableId: scene.tableId, statuses: {}, maps: {}, spots: {}, groups: [] });
      db.createObjectStore('tables', { keyPath: ['roleId', 'tableId'] }).put({ roleId: role.id, tableId: scene.tableId, relations: {} });
      db.createObjectStore('contents', { keyPath: ['roleId', 'id'] });
      db.createObjectStore('images', { keyPath: ['roleId', 'id'] });
    };
    (await request(open3)).close();
    const storage = await open(name);
    const loaded = await storage.load();
    expect(loaded.status).toBe('ok');
    expect([loaded.roles[0].fog, loaded.roles[0].secrets]).toEqual([{}, {}]);
    expect(await storage.save(state(loaded.roles))).toBe('saved');
  });
});
