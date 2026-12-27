// Autosave in IndexedDB. Stores: `roles` (one record per role, without its scenes), `scenes` (key
// [roleId, id]), `tables` (key [roleId, tableId], each relations table once), `contents` (key [roleId, id],
// each map content once), `images` (key [roleId, id]), `fogs` (key [roleId, id], the ids of its actions),
// `strokes` (key [roleId, id], one fog action each), `drawings` (key [roleId, id], a fill and the ids
// of its marks), `marks` (key [roleId, id], one mark each), `meta` (key 'state': role
// order, active role, unsaved ids, revision) and `backup` (raw copies of old or unreadable data).
// Saving a changed role writes its record plus only the scenes and tables that differ from what was last
// read or written, and only the map contents, images, fogs and actions not stored yet (none ever changes). Every failure resolves to a documented fallback; nothing here rejects.
import { ensureTimeline, showScene, stampOf } from './timeline.js';

const VERSION = 5;
const STATE_KEY = 'state';
const DATA_STORES = ['roles', 'scenes', 'tables', 'contents', 'images', 'fogs', 'strokes', 'drawings', 'marks', 'meta'];
// Stores of things that never change under an id, besides `roles`, `scenes` and `tables`.
const FIXED = ['contents', 'images', 'fogs', 'strokes', 'drawings', 'marks'];

const isObject = (x) => typeof x === 'object' && x !== null;
const isPlain = (x) => isObject(x) && !Array.isArray(x);
const isStrings = (x) => Array.isArray(x) && x.every((s) => typeof s === 'string');

function isStoredCharacter(c) {
  return (
    isPlain(c) &&
    typeof c.id === 'string' &&
    typeof c.name === 'string' &&
    typeof c.color === 'string' &&
    typeof c.visible === 'boolean' &&
    Array.isArray(c.properties)
  );
}

// Shape check of a role read from the browser storage.
export function isStoredRole(x) {
  return (
    isPlain(x) &&
    typeof x.id === 'string' &&
    typeof x.name === 'string' &&
    Array.isArray(x.characters) &&
    x.characters.every(isStoredCharacter) &&
    isPlain(x.relations) &&
    isPlain(x.positions)
  );
}

const revisionOf = (meta) => (Number.isInteger(meta?.revision) ? meta.revision : 0);

// The stored form of a role: the role record, and its scenes, tables, map contents, images and fog apart.
function splitRole(role) {
  const { relations, statuses, scenes, spots, groups, fog, secrets, images = {}, ...record } = role;
  record.sceneOrder = scenes.map((s) => s.id);
  const contents = new Map();
  const used = new Map();
  const fogs = new Map(); // fog id -> the ids of its actions
  const strokes = new Map();
  const drawings = new Map(); // drawing id -> its fill and the ids of its marks
  const marks = new Map();
  // A layer as it is stored: its drawing by id.
  const storedLayer = (layer) => {
    if (!layer.drawing) return layer;
    const { id, fill, marks: own } = layer.drawing;
    if (!drawings.has(id)) {
      drawings.set(id, { fill, marks: own.map((m) => m.id) });
      for (const mark of own) marks.set(mark.id, mark);
    }
    return { ...layer, drawing: id };
  };
  // The fog of a scene as ids.
  const fogIds = (fog) =>
    Object.fromEntries(
      Object.entries(fog).map(([mapId, layers]) => [
        mapId,
        Object.fromEntries(
          Object.entries(layers).map(([layerId, { id, ops }]) => {
            if (!fogs.has(id)) {
              fogs.set(id, ops.map((op) => op.id));
              for (const op of ops) strokes.set(op.id, op);
            }
            return [layerId, id];
          }),
        ),
      ]),
    );
  for (const scene of scenes) {
    for (const content of Object.values(scene.maps ?? {})) {
      if (!contents.has(content.id)) contents.set(content.id, { ...content, layers: content.layers.map(storedLayer) });
      for (const layer of content.layers) if (layer.imageId) used.set(layer.imageId, images[layer.imageId]);
    }
  }
  return {
    record,
    scenes: scenes.map(({ relations: table, maps = {}, fog = {}, ...scene }) => ({
      roleId: role.id,
      ...scene,
      fog: fogIds(fog),
      maps: Object.fromEntries(Object.entries(maps).map(([mapId, content]) => [mapId, content.id])),
    })),
    tables: new Map(scenes.map((s) => [s.tableId, s.relations])),
    contents,
    images: used,
    fogs,
    strokes,
    drawings,
    marks,
  };
}

const keyOf = (roleId, id) => JSON.stringify([roleId, id]);

// The role in memory from its records; null when a record is missing or has a broken shape.
// Scenes with the same tableId or content id get the same object. A background with no stored image is
// left out of its layer, and `lost` says so: everything else still loads.
function joinRole(record, sceneRecords, tableRecords, contentRecords, imageRecords, fogRecords, strokeRecords, drawingRecords, markRecords, lost) {
  if (!isPlain(record) || !isStrings(record.sceneOrder) || record.sceneOrder.length === 0) return null;
  const { sceneOrder, ...role } = record;
  role.scenes = [];
  role.images = {};
  const joined = new Map(); // content id -> content
  const fogs = new Map(); // fog id -> fog
  const actions = new Map(); // action id -> action
  const action = (id) => {
    if (!actions.has(id)) actions.set(id, strokeRecords.get(keyOf(role.id, id))?.op);
    return actions.get(id);
  };
  const fog = (id) => {
    if (!fogs.has(id)) {
      const ops = fogRecords.get(keyOf(role.id, id))?.ops?.map(action);
      fogs.set(id, ops?.every(isPlain) ? { id, ops } : null);
    }
    return fogs.get(id);
  };
  const drawings = new Map(); // drawing id -> drawing
  const marks = new Map(); // mark id -> mark
  const mark = (id) => {
    if (!marks.has(id)) marks.set(id, markRecords.get(keyOf(role.id, id))?.mark);
    return marks.get(id);
  };
  const drawing = (id) => {
    if (!drawings.has(id)) {
      const stored = drawingRecords.get(keyOf(role.id, id))?.drawing;
      const own = stored?.marks?.map(mark);
      drawings.set(id, own?.every(isPlain) ? { id, fill: stored.fill, marks: own } : null);
    }
    return drawings.get(id);
  };
  for (const id of sceneOrder) {
    const stored = sceneRecords.get(keyOf(role.id, id));
    const table = stored && tableRecords.get(keyOf(role.id, stored.tableId));
    if (!table || !isPlain(table.relations) || !isPlain(stored.statuses)) return null;
    const { roleId, ...scene } = stored;
    if (scene.maps) {
      const maps = {};
      for (const [mapId, contentId] of Object.entries(scene.maps)) {
        if (!joined.has(contentId)) {
          const content = contentRecords.get(keyOf(role.id, contentId))?.content;
          if (!isPlain(content) || !Array.isArray(content.layers)) return null;
          const drawn = content.layers.map((layer) => (layer.drawing ? { ...layer, drawing: drawing(layer.drawing) } : layer));
          if (drawn.some((layer) => layer.drawing === null)) return null;
          const layers = drawn.map((layer) => {
            if (!layer.imageId) return layer;
            const image = imageRecords.get(keyOf(role.id, layer.imageId))?.image;
            if (!isPlain(image)) {
              lost.value = true;
              return { ...layer, imageId: null };
            }
            role.images[layer.imageId] = image;
            return layer;
          });
          // Same id: the stored record stays as it is, and reads the same way next time.
          joined.set(contentId, { ...content, layers });
        }
        maps[mapId] = joined.get(contentId);
      }
      scene.maps = maps;
    }
    if (scene.fog) {
      const joinedFog = {};
      for (const [mapId, layers] of Object.entries(scene.fog)) {
        joinedFog[mapId] = {};
        for (const [layerId, fogId] of Object.entries(layers)) {
          if (!(joinedFog[mapId][layerId] = fog(fogId))) return null;
        }
      }
      scene.fog = joinedFog;
    }
    role.scenes.push({ ...scene, relations: table.relations });
  }
  if (!sceneOrder.includes(role.sceneId) || !Array.isArray(role.statusDefs)) return null;
  ensureTimeline(role); // records from before maps have none
  showScene(role, role.sceneId);
  return isStoredRole(role) ? role : null;
}

// Whether two stored values hold the same: plain objects, arrays and primitives, which is all the records
// hold. Compared piece by piece, because a whole role as one string may not fit in memory.
function sameData(a, b) {
  if (Object.is(a, b)) return true; // NaN included
  if (typeof a !== 'object' || typeof b !== 'object' || a === null || b === null) return false;
  const keys = Object.keys(a);
  return keys.length === Object.keys(b).length && keys.every((key) => Object.hasOwn(b, key) && sameData(a[key], b[key]));
}

// Runs inside the version change transaction, so it all happens or none of it does. The old role records
// are copied to `backup` as they were before being split, and that copy is never deleted.
function upgradeFromVersion1(tx) {
  const roles = tx.objectStore('roles');
  let records;
  roles.getAll().onsuccess = (e) => (records = e.target.result);
  tx.objectStore('meta').get(STATE_KEY).onsuccess = (e) => {
    const meta = e.target.result;
    if (records.length === 0 && meta === undefined) return;
    tx.objectStore('backup').add({ roles: records, meta }, Date.now());
    // A record with a broken shape is left as it is: load reports it and keeps another copy.
    for (const old of records.filter(isStoredRole)) {
      const { record, scenes, tables } = splitRole(ensureTimeline(structuredClone(old)));
      roles.put(record);
      for (const scene of scenes) tx.objectStore('scenes').put(scene);
      for (const [tableId, relations] of tables) tx.objectStore('tables').put({ roleId: old.id, tableId, relations });
    }
  };
}

// Opens (and upgrades) the database; resolves null when it cannot be used.
function openDatabase(name) {
  return new Promise((resolve) => {
    let settled = false;
    const done = (db) => {
      if (settled) return db?.close(); // answered already (another tab was in the way)
      settled = true;
      resolve(db);
    };
    try {
      const request = indexedDB.open(name, VERSION);
      request.onupgradeneeded = (event) => {
        const db = request.result;
        if (event.oldVersion < 1) {
          db.createObjectStore('roles', { keyPath: 'id' });
          db.createObjectStore('meta');
          db.createObjectStore('backup');
        }
        if (event.oldVersion < 2) {
          db.createObjectStore('scenes', { keyPath: ['roleId', 'id'] });
          db.createObjectStore('tables', { keyPath: ['roleId', 'tableId'] });
        }
        if (event.oldVersion < 3) {
          db.createObjectStore('contents', { keyPath: ['roleId', 'id'] });
          db.createObjectStore('images', { keyPath: ['roleId', 'id'] });
        }
        if (event.oldVersion < 4) {
          db.createObjectStore('fogs', { keyPath: ['roleId', 'id'] });
          db.createObjectStore('strokes', { keyPath: ['roleId', 'id'] });
        }
        db.createObjectStore('drawings', { keyPath: ['roleId', 'id'] });
        db.createObjectStore('marks', { keyPath: ['roleId', 'id'] });
        if (event.oldVersion === 1) upgradeFromVersion1(request.transaction);
      };
      request.onsuccess = () => done(request.result);
      request.onerror = () => done(null);
      request.onblocked = () => done(null);
    } catch {
      done(null);
    }
  });
}

// Runs `work(tx)` in a transaction; resolves to `done()` when it commits, or to `fallback` on any failure.
function run(db, stores, mode, work, done, fallback) {
  return new Promise((resolve) => {
    let tx;
    try {
      tx = db.transaction(stores, mode);
      tx.oncomplete = () => {
        try {
          resolve(done());
        } catch {
          resolve(fallback);
        }
      };
      tx.onerror = () => resolve(fallback);
      tx.onabort = () => resolve(fallback);
      work(tx);
    } catch {
      try {
        tx?.abort();
      } catch {
        // already finished
      }
      resolve(fallback);
    }
  });
}

// Returns null when IndexedDB is missing or cannot be opened.
export async function openStorage({ name = 'friends' } = {}) {
  if (typeof indexedDB === 'undefined') return null;
  const db = await openDatabase(name);
  if (!db) return null;
  db.onversionchange = () => db.close();

  // The revision this tab last read or wrote.
  let known = 0;
  // Per role, what its records hold: { scenes: id -> JSON, tables: id -> [table, stamp], and ids of the rest }.
  let written = new Map();

  const sceneKey = (scene) => JSON.stringify(scene);
  const recordsOf = (roleId) => IDBKeyRange.bound([roleId], [roleId, []]);

  // Puts the records of `role` that differ from what is stored and deletes the ones it no longer has. Returns what will be stored once the transaction commits.
  function writeRole(tx, role) {
    const { record, scenes, tables, contents, images, fogs, strokes, drawings, marks } = splitRole(role);
    const scenesStore = tx.objectStore('scenes');
    const tablesStore = tx.objectStore('tables');
    let before = written.get(role.id);
    if (!before) {
      scenesStore.delete(recordsOf(role.id));
      tablesStore.delete(recordsOf(role.id));
      for (const name of FIXED) tx.objectStore(name).delete(recordsOf(role.id));
      before = { scenes: new Map(), tables: new Map(), ...Object.fromEntries(FIXED.map((name) => [name, new Set()])) };
    }
    tx.objectStore('roles').put(record);
    const after = { scenes: new Map(), tables: new Map() };
    for (const [name, field, items] of [['contents', 'content', contents], ['images', 'image', images], ['fogs', 'ops', fogs], ['strokes', 'op', strokes], ['drawings', 'drawing', drawings], ['marks', 'mark', marks]]) {
      after[name] = new Set(items.keys());
      const store = tx.objectStore(name);
      for (const [id, value] of items) if (!before[name].has(id)) store.put({ roleId: role.id, id, [field]: value });
      for (const id of before[name]) if (!items.has(id)) store.delete([role.id, id]);
    }
    for (const scene of scenes) {
      const json = sceneKey(scene);
      if (before.scenes.get(scene.id) !== json) scenesStore.put(scene);
      after.scenes.set(scene.id, json);
    }
    for (const [tableId, relations] of tables) {
      const old = before.tables.get(tableId);
      const stamp = stampOf(relations);
      if (old?.[0] !== relations || old[1] !== stamp) tablesStore.put({ roleId: role.id, tableId, relations });
      after.tables.set(tableId, [relations, stamp]);
    }
    for (const id of before.scenes.keys()) if (!after.scenes.has(id)) scenesStore.delete([role.id, id]);
    for (const id of before.tables.keys()) if (!after.tables.has(id)) tablesStore.delete([role.id, id]);
    return after;
  }

  function remember(role) {
    const split = splitRole(role);
    const { scenes, tables } = split;
    written.set(role.id, {
      ...Object.fromEntries(FIXED.map((name) => [name, new Set(split[name].keys())])),
      scenes: new Map(scenes.map((s) => [s.id, sceneKey(s)])),
      tables: new Map([...tables].map(([id, table]) => [id, [table, stampOf(table)]])),
    });
  }

  // Reads everything. Status: "ok", "empty" or "unreadable"; damaged roles are left out and named.
  async function load() {
    let records;
    let scenes;
    let tables;
    let contents;
    let images;
    let fogs;
    let strokes;
    let drawings;
    let marks;
    let meta;
    const result = await run(
      db,
      DATA_STORES,
      'readonly',
      (tx) => {
        tx.objectStore('roles').getAll().onsuccess = (e) => (records = e.target.result);
        tx.objectStore('scenes').getAll().onsuccess = (e) => (scenes = e.target.result);
        tx.objectStore('tables').getAll().onsuccess = (e) => (tables = e.target.result);
        tx.objectStore('contents').getAll().onsuccess = (e) => (contents = e.target.result);
        tx.objectStore('images').getAll().onsuccess = (e) => (images = e.target.result);
        tx.objectStore('fogs').getAll().onsuccess = (e) => (fogs = e.target.result);
        tx.objectStore('strokes').getAll().onsuccess = (e) => (strokes = e.target.result);
        tx.objectStore('drawings').getAll().onsuccess = (e) => (drawings = e.target.result);
        tx.objectStore('marks').getAll().onsuccess = (e) => (marks = e.target.result);
        tx.objectStore('meta').get(STATE_KEY).onsuccess = (e) => (meta = e.target.result);
      },
      () => {
        known = revisionOf(meta);
        written = new Map();
        if (meta === undefined && records.length === 0) return { status: 'empty' };
        if (!isPlain(meta) || !isStrings(meta.order) || !isStrings(meta.dirty) || typeof meta.active !== 'string') {
          return { status: 'unreadable' };
        }
        const sceneRecords = new Map(scenes.map((s) => [JSON.stringify([s.roleId, s.id]), s]));
        const tableRecords = new Map(tables.map((t) => [JSON.stringify([t.roleId, t.tableId]), t]));
        const contentRecords = new Map(contents.map((c) => [keyOf(c.roleId, c.id), c]));
        const imageRecords = new Map(images.map((i) => [keyOf(i.roleId, i.id), i]));
        const fogRecords = new Map(fogs.map((x) => [keyOf(x.roleId, x.id), x]));
        const strokeRecords = new Map(strokes.map((x) => [keyOf(x.roleId, x.id), x]));
        const drawingRecords = new Map(drawings.map((x) => [keyOf(x.roleId, x.id), x]));
        const markRecords = new Map(marks.map((x) => [keyOf(x.roleId, x.id), x]));
        const lost = { value: false };
        const joined = records.map((r) => joinRole(r, sceneRecords, tableRecords, contentRecords, imageRecords, fogRecords, strokeRecords, drawingRecords, markRecords, lost));
        // A damaged role is left out and named; only with none left is the whole thing unreadable.
        const damaged = records.filter((_, i) => !joined[i]);
        const roles = joined.filter(Boolean);
        if (records.length && !roles.length) return { status: 'unreadable' };
        const byId = new Map(roles.map((r) => [r.id, r]));
        const skipped = new Set(damaged.map((r) => r.id));
        const ordered = meta.order.filter((id) => !skipped.has(id)).map((id) => byId.get(id));
        if (ordered.some((r) => !r) || byId.size !== roles.length || ordered.length !== byId.size) {
          return { status: 'unreadable' };
        }
        if (ordered.length === 0) return { status: 'empty' };
        const activeId = byId.has(meta.active) ? meta.active : ordered[0].id;
        ordered.forEach(remember);
        return {
          status: 'ok',
          roles: ordered,
          activeId,
          dirtyIds: meta.dirty.filter((id) => byId.has(id)),
          ...(lost.value && { lostImages: true }),
          ...(damaged.length && { damaged: damaged.map((r) => (typeof r.name === 'string' ? r.name : '')) }),
        };
      },
      { status: 'unreadable' },
    );
    return result;
  }

  // 'saved', 'conflict' (another tab wrote since this tab last read or wrote; nothing is written) or 'failed'.
  function save({ roles, activeId, dirtyIds, changedIds }) {
    let outcome = 'conflict';
    let next = known;
    const stored = new Map(); // applied to `written` only when the transaction commits
    return run(
      db,
      DATA_STORES,
      'readwrite',
      (tx) => {
        const rolesStore = tx.objectStore('roles');
        const metaStore = tx.objectStore('meta');
        metaStore.get(STATE_KEY).onsuccess = (e) => {
          if (revisionOf(e.target.result) !== known) return;
          rolesStore.getAllKeys().onsuccess = (k) => {
            const keep = new Set(roles.map((r) => r.id));
            for (const key of k.target.result) {
              if (keep.has(key)) continue;
              rolesStore.delete(key);
              tx.objectStore('scenes').delete(recordsOf(key));
              tx.objectStore('tables').delete(recordsOf(key));
              for (const name of FIXED) tx.objectStore(name).delete(recordsOf(key));
              stored.set(key, null);
            }
            const changed = new Set(changedIds);
            for (const role of roles) if (changed.has(role.id)) stored.set(role.id, writeRole(tx, role));
            next = known + 1;
            metaStore.put({ order: roles.map((r) => r.id), active: activeId, dirty: [...dirtyIds], revision: next }, STATE_KEY);
            outcome = 'saved';
          };
        };
      },
      () => {
        if (outcome === 'saved') {
          known = next;
          for (const [id, records] of stored) {
            if (records) written.set(id, records);
            else written.delete(id);
          }
        }
        return outcome;
      },
      'failed',
    );
  }

  // Copies the raw stored records under a new key; never overwrites an earlier backup. A damaged role stays
  // until the next write, so data equal to the newest copy is not copied again.
  function backupUnreadable() {
    const copy = {};
    return run(
      db,
      [...DATA_STORES, 'backup'],
      'readwrite',
      (tx) => {
        for (const name of DATA_STORES.filter((n) => n !== 'meta')) {
          tx.objectStore(name).getAll().onsuccess = (e) => (copy[name] = e.target.result);
        }
        tx.objectStore('meta').get(STATE_KEY).onsuccess = (e) => (copy.meta = e.target.result);
        tx.objectStore('backup').getAllKeys().onsuccess = (e) => {
          // The reads above are queued first, so their results are set once this one fires.
          let newest = -Infinity;
          for (const existing of e.target.result) if (typeof existing === 'number' && existing > newest) newest = existing;
          const add = () => tx.objectStore('backup').add(copy, Math.max(Date.now(), newest + 1));
          if (newest === -Infinity) return add();
          tx.objectStore('backup').get(newest).onsuccess = (last) => {
            if (!sameData(last.target.result, copy)) add();
          };
        };
      },
      () => 'kept',
      'failed',
    );
  }

  // Deletes every data record; `backup` is never touched. Used only to undo a failed
  // migration. Does nothing ('failed') when another tab wrote since this tab last read or wrote.
  function clear() {
    let outcome = 'failed';
    return run(
      db,
      DATA_STORES,
      'readwrite',
      (tx) => {
        tx.objectStore('meta').get(STATE_KEY).onsuccess = (e) => {
          if (revisionOf(e.target.result) !== known) return;
          for (const name of DATA_STORES) tx.objectStore(name).clear();
          outcome = 'cleared';
        };
      },
      () => {
        if (outcome === 'cleared') {
          known = 0;
          written = new Map();
        }
        return outcome;
      },
      'failed',
    );
  }

  function close() {
    try {
      db.close();
    } catch {
      // already closed
    }
  }

  // The names of the roles not sent yet as the database has them, which another tab may have left.
  function unsent() {
    let meta;
    let records;
    return run(
      db,
      ['roles', 'meta'],
      'readonly',
      (tx) => {
        tx.objectStore('roles').getAll().onsuccess = (e) => (records = e.target.result);
        tx.objectStore('meta').get(STATE_KEY).onsuccess = (e) => (meta = e.target.result);
      },
      () => records.filter((r) => meta?.dirty?.includes(r.id)).map((r) => r.name),
      [],
    );
  }

  // Removes the whole database, backups included: the copy of an account that logs out. Other tabs let go of
  // it by themselves. Resolves whether it is gone.
  function destroy() {
    close();
    return new Promise((resolve) => {
      const request = indexedDB.deleteDatabase(name);
      request.onsuccess = () => resolve(true);
      request.onerror = () => resolve(false);
      request.onblocked = () => resolve(false); // it goes when the last one closes
    });
  }

  return { load, save, clear, backupUnreadable, close, unsent, destroy };
}
