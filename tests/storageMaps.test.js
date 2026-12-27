// Maps, images and missions in the autosave database.
import 'fake-indexeddb/auto';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { openStorage } from '../src/model/storage.js';
import { createRole, addCharacter } from '../src/model/role.js';
import { newScene, renameScene } from '../src/model/timeline.js';
import { createJournal, recordInto, revert } from '../src/model/journal.js';
import { serializeRole } from '../src/model/fileFormat.js';
import { addMap, contentOf, addImage, setBackground, addPlace, setMapView } from '../src/model/maps.js';
import { placeCharacter } from '../src/model/placement.js';
import { addMission } from '../src/model/missions.js';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
let counter = 0;
const opened = [];
const freshName = () => `friends-maps-${++counter}-${Math.random().toString(36).slice(2)}`;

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

// Counts the writes to each object store.
function watchPuts() {
  const puts = {};
  const original = IDBObjectStore.prototype.put;
  vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(function (...args) {
    puts[this.name] = (puts[this.name] ?? 0) + 1;
    return original.apply(this, args);
  });
  return puts;
}

function mapRole() {
  const role = createRole('M');
  const ana = addCharacter(role, { name: 'Ana' }).id;
  const mapId = addMap(role, 'Ciudad').id;
  const layerId = contentOf(role, mapId).layers[0].id;
  setBackground(role, mapId, layerId, addImage(role, { dataUrl: PNG, width: 4, height: 2 }));
  placeCharacter(role, ana, { mapId, layerId, x: 5, y: 5 });
  setMapView(role, mapId, { showAll: true });
  newScene(role);
  addPlace(role, mapId, layerId, { name: 'Pozo', color: '#000000', shape: { type: 'pin', x: 1, y: 1 } });
  return { role, mapId, layerId };
}

describe('maps in the autosave', () => {
  it('restores a mission with its list', async () => {
    const name = freshName();
    const storage = await open(name);
    const { role, mapId, layerId } = mapRole();
    const placeId = contentOf(role, mapId).layers.find((l) => l.id === layerId).places[0].id;
    addMission(role, { name: 'Rescate', description: '', mapId, placeId, requirements: [] });
    expect(await storage.save(state([role]))).toBe('saved');
    expect((await storage.load()).roles[0].missions).toEqual(role.missions);
  });

  it('stores each image and content once and restores them', async () => {
    const name = freshName();
    const storage = await open(name);
    const { role, mapId } = mapRole();
    let puts = watchPuts();
    expect(await storage.save(state([role]))).toBe('saved');
    expect([puts.images, puts.contents, puts.scenes]).toEqual([1, 2, 2]);
    vi.restoreAllMocks();

    puts = watchPuts();
    renameScene(role, role.sceneId, { name: 'Noche' });
    await storage.save(state([role]));
    expect([puts.images, puts.contents, puts.scenes]).toEqual([undefined, undefined, 1]);
    vi.restoreAllMocks();

    const loaded = (await (await open(name)).load()).roles[0];
    expect(serializeRole(loaded)).toEqual(serializeRole(role));
    expect(loaded.scenes[0].maps[mapId].layers[0].imageId).toBe(loaded.scenes[1].maps[mapId].layers[0].imageId);
  });

  it('writes an image again when undo brings it back', async () => {
    const name = freshName();
    const storage = await open(name);
    const role = createRole('M');
    const mapId = addMap(role, 'Casa').id;
    const layerId = contentOf(role, mapId).layers[0].id;
    setBackground(role, mapId, layerId, addImage(role, { dataUrl: PNG, width: 4, height: 2 }));
    await storage.save(state([role]));
    const journal = createJournal();
    recordInto(journal, () => setBackground(role, mapId, layerId, null));
    await storage.save(state([role]));
    revert(role, journal.entries);
    await storage.save(state([role]));
    const loaded = (await (await open(name)).load()).roles[0];
    expect(serializeRole(loaded)).toEqual(serializeRole(role));
  });

  it('opens a version 2 database with no maps and leaves its records alone', async () => {
    const name = freshName();
    const role = createRole('Old');
    const scene = role.scenes[0];
    const record = { id: role.id, name: 'Old', characters: [], positions: {}, statusDefs: role.statusDefs, sceneId: scene.id, sceneOrder: [scene.id] };
    await new Promise((resolve, reject) => {
      const request = indexedDB.open(name, 2);
      request.onupgradeneeded = () => {
        const db = request.result;
        db.createObjectStore('roles', { keyPath: 'id' }).put(record);
        db.createObjectStore('meta').put({ order: [role.id], active: role.id, dirty: [], revision: 1 }, 'state');
        db.createObjectStore('backup');
        db.createObjectStore('scenes', { keyPath: ['roleId', 'id'] }).put({ roleId: role.id, id: scene.id, name: 'Escena 1', label: '', tableId: scene.tableId, statuses: {} });
        db.createObjectStore('tables', { keyPath: ['roleId', 'tableId'] }).put({ roleId: role.id, tableId: scene.tableId, relations: {} });
      };
      request.onsuccess = () => resolve(request.result.close());
      request.onerror = () => reject(request.error);
    });
    const puts = watchPuts();
    const loaded = await (await open(name)).load();
    expect(loaded.status).toBe('ok');
    expect([loaded.roles[0].maps, loaded.roles[0].spots, loaded.roles[0].groups]).toEqual([[], {}, []]);
    expect(puts).toEqual({});
  });
});

describe('a background that is no longer stored', () => {
  it('loads the list without it and says so, instead of refusing everything', async () => {
    const name = freshName();
    const storage = await open(name);
    const { role, mapId } = mapRole();
    await storage.save(state([role]));
    await new Promise((resolve, reject) => {
      const request = indexedDB.open(name);
      request.onerror = () => reject(request.error);
      request.onsuccess = () => {
        const db = request.result;
        const tx = db.transaction('images', 'readwrite');
        tx.objectStore('images').clear();
        tx.oncomplete = () => resolve(db.close());
      };
    });
    const loaded = await (await open(name)).load();
    expect(loaded.status).toBe('ok');
    expect(loaded.lostImages).toBe(true);
    const [first, second] = loaded.roles[0].scenes;
    expect(first.maps[mapId].layers[0].imageId).toBeNull();
    expect(second.maps[mapId].layers[0].imageId).toBeNull();
  });
});

describe('a view stored when a layer could be faded', () => {
  it('comes back with an opacity of 35 % instead', async () => {
    const name = freshName();
    const role = createRole('R');
    const map = addMap(role, 'Ciudad');
    const [layer] = contentOf(role, map.id).layers;
    role.mapViews = { [map.id]: { activeLayerId: null, layers: { [layer.id]: 'faded' }, hidden: [], showAll: false, always: [] } };
    await (await open(name)).save(state([role]));
    const [loaded] = (await (await open(name)).load()).roles;
    const view = loaded.mapViews[loaded.maps[0].id];
    expect([view.layers, view.opacity]).toEqual([{}, { [layer.id]: 0.35 }]);
  });
});
