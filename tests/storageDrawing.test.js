// Drawings in the autosave database.
import 'fake-indexeddb/auto';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { openStorage } from '../src/model/storage.js';
import { createRole } from '../src/model/role.js';
import { newScene } from '../src/model/timeline.js';
import { serializeRole } from '../src/model/fileFormat.js';
import { addMap, contentOf } from '../src/model/maps.js';
import { addMark, setFill } from '../src/model/drawing.js';

let counter = 0;
const opened = [];
const freshName = () => `friends-draw-${++counter}-${Math.random().toString(36).slice(2)}`;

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
const request = (r) => new Promise((resolve, reject) => ((r.onsuccess = () => resolve(r.result)), (r.onerror = () => reject(r.error))));
const line = (x) => ({ kind: 'stroke', color: '#112233', width: 8, points: [[x, 0]] });

function watchPuts() {
  const puts = {};
  const original = IDBObjectStore.prototype.put;
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (...args) {
    puts[this.name] = (puts[this.name] ?? 0) + 1;
    return original.apply(this, args);
  });
  return puts;
}

function drawnRole() {
  const role = createRole('D');
  const mapId = addMap(role, 'Ciudad').id;
  const layerId = contentOf(role, mapId).layers[0].id;
  setFill(role, mapId, layerId, '#aabbcc');
  addMark(role, mapId, layerId, line(0));
  newScene(role);
  addMark(role, mapId, layerId, line(9));
  return { role, mapId, layerId };
}
const drawings = (role) => role.scenes.map((s) => Object.values(s.maps)[0].layers[0].drawing);

describe('drawings in the autosave', () => {
  it('come back, sharing their marks between scenes', async () => {
    const name = freshName();
    const storage = await open(name);
    const { role } = drawnRole();
    const puts = watchPuts();
    expect(await storage.save(state([role]))).toBe('saved');
    expect([puts.drawings, puts.marks]).toEqual([2, 2]);
    vi.restoreAllMocks();
    const { roles } = await (await open(name)).load();
    expect(serializeRole(roles[0])).toEqual(serializeRole(role));
    const [first, second] = drawings(roles[0]);
    expect(second.marks[0]).toBe(first.marks[0]);
  });

  it('write only what one more stroke adds', async () => {
    const storage = await open(freshName());
    const { role, mapId, layerId } = drawnRole();
    await storage.save(state([role]));
    addMark(role, mapId, layerId, line(50));
    const puts = watchPuts();
    expect(await storage.save(state([role]))).toBe('saved');
    expect([puts.marks, puts.drawings, puts.contents]).toEqual([1, 1, 1]);
  });

  it('open a version 4 database and keep its lists', async () => {
    const name = freshName();
    const role = createRole('Old');
    const scene = role.scenes[0];
    const open4 = indexedDB.open(name, 4);
    open4.onupgradeneeded = () => {
      const db = open4.result;
      const { relations, statuses, scenes, spots, groups, fog, secrets, images, ...record } = role;
      db.createObjectStore('roles', { keyPath: 'id' }).put({ ...record, sceneOrder: [scene.id] });
      db.createObjectStore('meta').put({ order: [role.id], active: role.id, dirty: [], revision: 1 }, 'state');
      db.createObjectStore('backup');
      db.createObjectStore('scenes', { keyPath: ['roleId', 'id'] }).put({ roleId: role.id, id: scene.id, name: 'Escena 1', label: '', tableId: scene.tableId, statuses: {}, maps: {}, spots: {}, groups: [], fog: {}, secrets: {} });
      db.createObjectStore('tables', { keyPath: ['roleId', 'tableId'] }).put({ roleId: role.id, tableId: scene.tableId, relations: {} });
      for (const fixed of ['contents', 'images', 'fogs', 'strokes']) db.createObjectStore(fixed, { keyPath: ['roleId', 'id'] });
    };
    (await request(open4)).close();
    const storage = await open(name);
    const loaded = await storage.load();
    expect(loaded.status).toBe('ok');
    expect(loaded.roles[0].name).toBe('Old');
    expect(await storage.save(state(loaded.roles))).toBe('saved');
  });
});
