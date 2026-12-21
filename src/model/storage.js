// Autosave in IndexedDB. Stores: `roles` (one record per role, in-memory form), `meta` (key 'state':
// role order, active role, unsaved ids, revision) and `backup` (raw copies of unreadable data).
// Every failure resolves to a documented fallback; nothing here rejects.

const VERSION = 1;
const STATE_KEY = 'state';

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

function openDatabase(name) {
  return new Promise((resolve) => {
    try {
      const request = indexedDB.open(name, VERSION);
      request.onupgradeneeded = () => {
        const db = request.result;
        db.createObjectStore('roles', { keyPath: 'id' });
        db.createObjectStore('meta');
        db.createObjectStore('backup');
      };
      request.onsuccess = () => resolve(request.result);
      request.onerror = () => resolve(null);
      request.onblocked = () => resolve(null);
    } catch {
      resolve(null);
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

  async function load() {
    let roles;
    let meta;
    const result = await run(
      db,
      ['roles', 'meta'],
      'readonly',
      (tx) => {
        tx.objectStore('roles').getAll().onsuccess = (e) => (roles = e.target.result);
        tx.objectStore('meta').get(STATE_KEY).onsuccess = (e) => (meta = e.target.result);
      },
      () => {
        known = revisionOf(meta);
        if (meta === undefined && roles.length === 0) return { status: 'empty' };
        if (
          !isPlain(meta) ||
          !isStrings(meta.order) ||
          !isStrings(meta.dirty) ||
          typeof meta.active !== 'string' ||
          !roles.every(isStoredRole)
        ) {
          return { status: 'unreadable' };
        }
        const byId = new Map(roles.map((r) => [r.id, r]));
        const ordered = meta.order.map((id) => byId.get(id));
        if (ordered.some((r) => !r) || byId.size !== roles.length || ordered.length !== byId.size) {
          return { status: 'unreadable' };
        }
        if (ordered.length === 0) return { status: 'empty' };
        const activeId = byId.has(meta.active) ? meta.active : ordered[0].id;
        return { status: 'ok', roles: ordered, activeId, dirtyIds: meta.dirty.filter((id) => byId.has(id)) };
      },
      { status: 'unreadable' },
    );
    return result;
  }

  // 'saved', 'conflict' (another tab wrote since this tab last read or wrote; nothing is written) or 'failed'.
  function save({ roles, activeId, dirtyIds, changedIds }) {
    let outcome = 'conflict';
    let next = known;
    return run(
      db,
      ['roles', 'meta'],
      'readwrite',
      (tx) => {
        const rolesStore = tx.objectStore('roles');
        const metaStore = tx.objectStore('meta');
        metaStore.get(STATE_KEY).onsuccess = (e) => {
          if (revisionOf(e.target.result) !== known) return;
          rolesStore.getAllKeys().onsuccess = (k) => {
            const keep = new Set(roles.map((r) => r.id));
            for (const key of k.target.result) if (!keep.has(key)) rolesStore.delete(key);
            const changed = new Set(changedIds);
            for (const role of roles) if (changed.has(role.id)) rolesStore.put(role);
            next = known + 1;
            metaStore.put({ order: roles.map((r) => r.id), active: activeId, dirty: [...dirtyIds], revision: next }, STATE_KEY);
            outcome = 'saved';
          };
        };
      },
      () => {
        if (outcome === 'saved') known = next;
        return outcome;
      },
      'failed',
    );
  }

  // Copies the raw stored records under a new key; never overwrites an earlier backup.
  function backupUnreadable() {
    let roles;
    let meta;
    let keys;
    return run(
      db,
      ['roles', 'meta', 'backup'],
      'readwrite',
      (tx) => {
        tx.objectStore('roles').getAll().onsuccess = (e) => (roles = e.target.result);
        tx.objectStore('meta').get(STATE_KEY).onsuccess = (e) => (meta = e.target.result);
        tx.objectStore('backup').getAllKeys().onsuccess = (e) => {
          keys = e.target.result;
          // The reads above are queued first, so their results are set once this one fires.
          let key = Date.now();
          for (const existing of keys) if (typeof existing === 'number' && existing >= key) key = existing + 1;
          tx.objectStore('backup').add({ roles, meta }, key);
        };
      },
      () => 'kept',
      'failed',
    );
  }

  // Deletes every record of `roles` and `meta`; `backup` is never touched. Used only to undo a failed
  // migration. Does nothing ('failed') when another tab wrote since this tab last read or wrote.
  function clear() {
    let outcome = 'failed';
    return run(
      db,
      ['roles', 'meta'],
      'readwrite',
      (tx) => {
        tx.objectStore('meta').get(STATE_KEY).onsuccess = (e) => {
          if (revisionOf(e.target.result) !== known) return;
          tx.objectStore('roles').clear();
          tx.objectStore('meta').clear();
          outcome = 'cleared';
        };
      },
      () => {
        if (outcome === 'cleared') known = 0;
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

  return { load, save, clear, backupUnreadable, close };
}
