// The autosave database: saving, loading, damaged data and two tabs at once.
import 'fake-indexeddb/auto';
import { describe, it, expect, afterEach, vi } from 'vitest';
import { openStorage, isStoredRole } from '../src/model/storage.js';
import { createRole, addCharacter, setRelation } from '../src/model/role.js';
import { createStore } from '../src/model/store.js';
import { addAttribute, addCategory, assign, setCategoryColored, setColorBy } from '../src/model/attributes.js';

let counter = 0;
const opened = [];
const freshName = () => `friends-test-${++counter}-${Math.random().toString(36).slice(2)}`;

async function open(name) {
  const storage = await openStorage({ name });
  opened.push(storage);
  return storage;
}

afterEach(() => {
  vi.restoreAllMocks();
  while (opened.length) opened.pop()?.close();
});

function bigRole(name, size = 50) {
  const role = createRole(name);
  const list = [];
  for (let i = 0; i < size; i++) {
    list.push(addCharacter(role, { name: `P${i}`, properties: [{ key: 'n', value: String(i) }] }));
  }
  for (let i = 1; i < size; i++) {
    setRelation(role, list[0].id, list[i].id, { value: (i % 9) - 4, type: 'amigos' });
    role.positions[list[i].id] = [i, -i];
  }
  if (list[3]) list[3].visible = false;
  return role;
}

const state = (roles, extra = {}) => ({
  roles,
  activeId: roles[0].id,
  dirtyIds: [],
  changedIds: roles.map((r) => r.id),
  ...extra,
});

describe('storage', () => {
  it('load on a new database is empty', async () => {
    const storage = await open(freshName());
    expect(await storage.load()).toEqual({ status: 'empty' });
  });

  it('save then load round-trips roles, active role and dirty ids exactly (generated 50-character role with relations and positions)', async () => {
    const name = freshName();
    const roles = [bigRole('A'), bigRole('B'), createRole('C')];
    const a = await open(name);
    await a.load();
    expect(await a.save(state(roles, { activeId: roles[1].id, dirtyIds: [roles[2].id] }))).toBe('saved');
    const b = await open(name);
    const loaded = await b.load();
    expect(loaded).toEqual({ status: 'ok', roles, activeId: roles[1].id, dirtyIds: [roles[2].id] });
  });

  it('keeps attributes, assignments and the coloring', async () => {
    const name = freshName();
    const role = bigRole('A', 3);
    const { id } = addAttribute(role, 'bando');
    assign(role, [role.characters[1].id], id, addCategory(role, id, 'norte').id);
    setColorBy(role, id);
    setCategoryColored(role, role.attributes[0].categories[0].id, false);
    const a = await open(name);
    await a.load();
    expect(await a.save(state([role]))).toBe('saved');
    const [loaded] = (await (await open(name)).load()).roles;
    expect(loaded).toEqual(role);
    expect(loaded.colorBy).toBe(id);
    expect(loaded.uncolored).toEqual([role.attributes[0].categories[0].id]);
  });

  it('a list stored before attributes loads with none', async () => {
    const name = freshName();
    const role = bigRole('A', 3);
    delete role.attributes;
    const a = await open(name);
    await a.load();
    await a.save(state([role]));
    expect((await (await open(name)).load()).roles[0].attributes).toEqual([]);
  });

  it('save writes only changedIds', async () => {
    const name = freshName();
    const roles = [bigRole('A', 3), bigRole('B', 3)];
    const a = await open(name);
    await a.load();
    await a.save(state(roles));
    roles[0].name = 'changed in memory only';
    roles[1].name = 'B2';
    const put = vi.spyOn(IDBObjectStore.prototype, 'put');
    expect(await a.save(state(roles, { changedIds: [roles[1].id] }))).toBe('saved');
    expect(put.mock.calls.filter(([value]) => value && value.characters).length).toBe(1);
    put.mockRestore();
    const loaded = await (await open(name)).load();
    expect(loaded.roles.map((r) => r.name)).toEqual(['A', 'B2']);
  });

  it('a removed role is deleted from the store', async () => {
    const name = freshName();
    const roles = [bigRole('A', 2), bigRole('B', 2)];
    const a = await open(name);
    await a.load();
    await a.save(state(roles));
    expect(await a.save(state([roles[1]], { changedIds: [] }))).toBe('saved');
    const loaded = await (await open(name)).load();
    expect(loaded.roles.map((r) => r.id)).toEqual([roles[1].id]);
  });

  it("a second connection that saved first makes this save return 'conflict' and leaves the stored data as the other tab wrote it", async () => {
    const name = freshName();
    const a = await open(name);
    const b = await open(name);
    await a.load();
    await b.load();
    const mine = [createRole('mine')];
    const theirs = [createRole('theirs')];
    expect(await b.save(state(theirs))).toBe('saved');
    expect(await a.save(state(mine))).toBe('conflict');
    expect(await a.save(state(mine))).toBe('conflict');
    const loaded = await (await open(name)).load();
    expect(loaded.roles).toEqual(theirs);
    // after reloading, this tab may save again
    await a.load();
    expect(await a.save(state(mine))).toBe('saved');
  });

  it('a stored role with a broken shape makes load return unreadable, and backupUnreadable keeps a copy that a later save does not overwrite', async () => {
    const name = freshName();
    const a = await open(name);
    await a.load();
    const good = bigRole('good', 2);
    await a.save(state([good]));
    // Corrupt one record directly.
    const db = await new Promise((resolve, reject) => {
      const r = indexedDB.open(name);
      r.onsuccess = () => resolve(r.result);
      r.onerror = () => reject(r.error);
    });
    await new Promise((resolve, reject) => {
      const tx = db.transaction('roles', 'readwrite');
      tx.objectStore('roles').put({ id: good.id, name: 5 });
      tx.oncomplete = resolve;
      tx.onerror = () => reject(tx.error);
    });
    db.close();

    const b = await open(name);
    expect(await b.load()).toEqual({ status: 'unreadable' });
    expect(await b.backupUnreadable()).toBe('kept');
    expect(await b.backupUnreadable()).toBe('kept'); // the same data: not copied again
    const fresh = [createRole('fresh')];
    expect(await b.save(state(fresh))).toBe('saved');

    const check = await new Promise((resolve, reject) => {
      const r = indexedDB.open(name);
      r.onsuccess = () => {
        const d = r.result;
        const req = d.transaction('backup').objectStore('backup').getAll();
        req.onsuccess = () => {
          d.close();
          resolve(req.result);
        };
        req.onerror = () => reject(req.error);
      };
    });
    expect(check.length).toBe(1);
    expect(check[0].roles).toEqual([{ id: good.id, name: 5 }]);
    expect((await (await open(name)).load()).roles).toEqual(fresh);
  });

  it('copies again once the stored data has changed, keeping the earlier copy', async () => {
    const name = freshName();
    const a = await open(name);
    await a.load();
    await a.save(state([createRole('A')]));
    expect(await a.backupUnreadable()).toBe('kept');
    await a.save(state([createRole('B')]));
    expect(await a.backupUnreadable()).toBe('kept');
    expect(await a.backupUnreadable()).toBe('kept');
    const copies = await new Promise((resolve) => {
      const r = indexedDB.open(name);
      r.onsuccess = () => {
        const req = r.result.transaction('backup').objectStore('backup').getAll();
        req.onsuccess = () => (r.result.close(), resolve(req.result));
      };
    });
    expect(copies.map((c) => c.roles[0].name)).toEqual(['A', 'B']);
  });

  it('takes unchanged data holding a NaN as unchanged', async () => {
    const name = freshName();
    const a = await open(name);
    await a.load();
    const role = createRole('A');
    role.extra = NaN;
    await a.save(state([role]));
    expect(await a.backupUnreadable()).toBe('kept');
    expect(await a.backupUnreadable()).toBe('kept');
    const count = await new Promise((resolve) => {
      const r = indexedDB.open(name);
      r.onsuccess = () => {
        const req = r.result.transaction('backup').objectStore('backup').count();
        req.onsuccess = () => (r.result.close(), resolve(req.result));
      };
    });
    expect(count).toBe(1);
  });

  it('clear empties roles and meta but keeps backups', async () => {
    const name = freshName();
    const a = await open(name);
    await a.load();
    await a.save(state([createRole('A'), createRole('B')]));
    expect(await a.backupUnreadable()).toBe('kept');
    expect(await a.clear()).toBe('cleared');
    const counts = await new Promise((resolve) => {
      const r = indexedDB.open(name);
      r.onsuccess = () => {
        const d = r.result;
        const tx = d.transaction(['roles', 'meta', 'backup']);
        const out = {};
        for (const n of ['roles', 'meta', 'backup']) tx.objectStore(n).count().onsuccess = (e) => (out[n] = e.target.result);
        tx.oncomplete = () => (d.close(), resolve(out));
      };
    });
    expect(counts).toEqual({ roles: 0, meta: 0, backup: 1 });
  });

  it('clear then load is empty, and a following save works', async () => {
    const a = await open(freshName());
    await a.load();
    await a.save(state([createRole('A')]));
    expect(await a.clear()).toBe('cleared');
    expect(await a.load()).toEqual({ status: 'empty' });
    expect(await a.save(state([createRole('B')]))).toBe('saved');
  });

  it("clear does nothing and returns 'failed' when another tab wrote since this tab last read or wrote", async () => {
    const name = freshName();
    const a = await open(name);
    const b = await open(name);
    await a.load();
    await b.load();
    await a.save(state([createRole('A')]));
    expect(await b.clear()).toBe('failed');
    expect((await (await open(name)).load()).roles).toHaveLength(1);
  });

  it('clear failure resolves failed', async () => {
    const a = await open(freshName());
    await a.load();
    vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation(() => {
      throw new DOMException('closed', 'InvalidStateError');
    });
    expect(await a.clear()).toBe('failed');
  });

  it('openStorage returns null when indexedDB is undefined', async () => {
    const saved = globalThis.indexedDB;
    delete globalThis.indexedDB;
    try {
      expect(await openStorage({ name: freshName() })).toBe(null);
    } finally {
      globalThis.indexedDB = saved;
    }
  });

  it("returns 'failed' when a put throws (quota or aborted transaction) and changes nothing", async () => {
    const name = freshName();
    const a = await open(name);
    await a.load();
    const before = [createRole('before')];
    await a.save(state(before));
    vi.spyOn(IDBObjectStore.prototype, 'put').mockImplementation(() => {
      throw new DOMException('full', 'QuotaExceededError');
    });
    expect(await a.save(state([createRole('after')]))).toBe('failed');
    vi.restoreAllMocks();
    expect((await (await open(name)).load()).roles).toEqual(before);
    expect(await a.save(state(before, { changedIds: [] }))).toBe('saved');
  });

  it("returns 'failed' when the transaction cannot start, and load/backup fall back", async () => {
    const a = await open(freshName());
    vi.spyOn(IDBDatabase.prototype, 'transaction').mockImplementation(() => {
      throw new DOMException('closed', 'InvalidStateError');
    });
    expect(await a.save(state([createRole('x')]))).toBe('failed');
    expect(await a.load()).toEqual({ status: 'unreadable' });
    expect(await a.backupUnreadable()).toBe('failed');
  });

  it('returns null when opening fails', async () => {
    vi.spyOn(indexedDB, 'open').mockImplementation(() => {
      throw new Error('denied');
    });
    expect(await openStorage({ name: freshName() })).toBe(null);
  });
});

describe('isStoredRole', () => {
  const ok = () => bigRole('x', 2);
  it('accepts a normal role', () => expect(isStoredRole(ok())).toBe(true));
  it('rejects broken shapes', () => {
    const bad = [
      null,
      5,
      { ...ok(), id: 1 },
      { ...ok(), name: undefined },
      { ...ok(), characters: {} },
      { ...ok(), relations: [] },
      { ...ok(), positions: null },
      { ...ok(), characters: [{ id: 'a', name: 'n', color: '#fff', visible: 1, properties: [] }] },
      { ...ok(), characters: [{ id: 'a', name: 'n', color: '#fff', visible: true, properties: null }] },
      { ...ok(), characters: [null] },
    ];
    for (const x of bad) expect(isStoredRole(x)).toBe(false);
  });
});

describe('dates and duplicates', () => {
  it('keeps the date and the duplicate', async () => {
    const name = freshName();
    const store = createStore({ roles: [bigRole('A', 5)] }, { now: () => 7 });
    store.commit((role) => addCharacter(role, { name: 'Ana' }));
    const copy = store.duplicateRole(store.activeRole().id);
    expect(await (await open(name)).save(state(store.getState().roles))).toBe('saved');
    const loaded = await (await open(name)).load();
    expect(loaded.status).toBe('ok');
    expect(loaded.roles.map((r) => [r.name, r.modifiedAt, r.characters.length])).toEqual([['A', 7, 6], ['A (copia)', 7, 6]]);
    expect(loaded.roles[1]).toEqual(copy);
  });

  it('loads a role stored before there were dates', async () => {
    const name = freshName();
    await (await open(name)).save(state([bigRole('Antiguo', 3)]));
    const loaded = await (await open(name)).load();
    expect(loaded.status).toBe('ok');
    expect(loaded.roles[0].modifiedAt).toBeUndefined();
  });
});
