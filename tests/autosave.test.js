// When the autosave writes and what: only changes, at each tick, and what happens when a write fails.
import 'fake-indexeddb/auto';
import { describe, it, expect, beforeEach, afterEach, vi } from 'vitest';
import { createAutosave } from '../src/model/autosave.js';
import { createStore } from '../src/model/store.js';
import { openStorage } from '../src/model/storage.js';
import { createRole, addCharacter } from '../src/model/role.js';

const MIN = 60000;
let intervalMs;
let onProblem;
const autosaves = [];

beforeEach(() => {
  vi.useFakeTimers();
  intervalMs = MIN;
  onProblem = vi.fn();
});
afterEach(() => {
  while (autosaves.length) autosaves.pop().stop();
  vi.useRealTimers();
});

function twoRoleStore() {
  const a = createRole('A');
  const b = createRole('B');
  return { a, b, store: createStore({ roles: [a, b], activeId: a.id }) };
}

function fakeStorage(results = []) {
  const calls = [];
  return {
    calls,
    save: vi.fn(async (state) => {
      calls.push({ ...state, changedIds: [...state.changedIds] });
      return results.length ? results.shift() : 'saved';
    }),
  };
}

function start(store, storage, options = {}) {
  const autosave = createAutosave(store, storage, { getIntervalMs: () => intervalMs, onProblem, ...options });
  autosaves.push(autosave);
  return autosave;
}

let editCount = 0;
const edit = (store, name = `P${++editCount}`) => store.commit((role) => addCharacter(role, { name }));

describe('createAutosave', () => {
  it('a tick with no changes writes nothing once the roles are stored', async () => {
    const { store } = twoRoleStore();
    const storage = fakeStorage();
    start(store, storage, { alreadyStored: true });
    await vi.advanceTimersByTimeAsync(MIN * 3);
    expect(storage.save).not.toHaveBeenCalled();
  });

  it('the first tick writes ALL roles when nothing was ever stored, later ticks only changes', async () => {
    const { a, b, store } = twoRoleStore();
    const storage = fakeStorage();
    start(store, storage);
    await vi.advanceTimersByTimeAsync(MIN);
    expect(storage.calls).toHaveLength(1);
    expect(storage.calls[0].changedIds.sort()).toEqual([a.id, b.id].sort());
    expect(storage.calls[0].activeId).toBe(a.id);
    await vi.advanceTimersByTimeAsync(MIN);
    expect(storage.calls).toHaveLength(1); // nothing changed since
    edit(store);
    await vi.advanceTimersByTimeAsync(MIN);
    expect(storage.calls).toHaveLength(2);
    expect(storage.calls[1].changedIds).toEqual([a.id]);
  });

  it('several commits inside one interval produce one save, at the tick', async () => {
    const { store } = twoRoleStore();
    const storage = fakeStorage();
    start(store, storage, { alreadyStored: true });
    edit(store, 'a');
    edit(store, 'b');
    edit(store, 'c');
    await vi.advanceTimersByTimeAsync(MIN - 1);
    expect(storage.save).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(storage.save).toHaveBeenCalledTimes(1);
  });

  it('only roles whose revision changed are written', async () => {
    const { a, b, store } = twoRoleStore();
    const storage = fakeStorage();
    start(store, storage, { alreadyStored: true });
    store.setActive(b.id);
    edit(store);
    await vi.advanceTimersByTimeAsync(MIN);
    expect(storage.calls[0].changedIds).toEqual([b.id]);
    expect(storage.calls[0].roles.map((r) => r.id)).toEqual([a.id, b.id]);
    expect(storage.calls[0].dirtyIds).toEqual([b.id]);
  });

  it('a deleted role is written (the removal reaches storage) even if no other role changed', async () => {
    const { a, b, store } = twoRoleStore();
    const storage = fakeStorage();
    start(store, storage, { alreadyStored: true });
    store.deleteRole(b.id);
    await vi.advanceTimersByTimeAsync(MIN);
    expect(storage.calls).toHaveLength(1);
    expect(storage.calls[0].roles.map((r) => r.id)).toEqual([a.id]);
    expect(storage.calls[0].changedIds).toEqual([]);
  });

  it('edits made while a save runs stay pending for the next tick', async () => {
    const { a, store } = twoRoleStore();
    let release;
    const storage = {
      calls: [],
      save: vi.fn((state) => {
        storage.calls.push([...state.changedIds]);
        if (storage.calls.length > 1) return Promise.resolve('saved');
        return new Promise((resolve) => (release = () => resolve('saved')));
      }),
    };
    start(store, storage, { alreadyStored: true });
    edit(store, 'first');
    await vi.advanceTimersByTimeAsync(MIN);
    expect(storage.save).toHaveBeenCalledTimes(1);
    edit(store, 'during'); // while the save is running
    release();
    await vi.advanceTimersByTimeAsync(0);
    await vi.advanceTimersByTimeAsync(MIN);
    expect(storage.calls).toEqual([[a.id], [a.id]]);
  });

  it('a tick while the previous save is still running waits for it (no parallel saves)', async () => {
    const { store } = twoRoleStore();
    let running = 0;
    let maxRunning = 0;
    const releases = [];
    const storage = {
      save: vi.fn(() => {
        running++;
        maxRunning = Math.max(maxRunning, running);
        return new Promise((resolve) =>
          releases.push(() => {
            running--;
            resolve('saved');
          }),
        );
      }),
    };
    start(store, storage, { alreadyStored: true });
    edit(store, '1');
    await vi.advanceTimersByTimeAsync(MIN);
    expect(storage.save).toHaveBeenCalledTimes(1);
    edit(store, '2');
    await vi.advanceTimersByTimeAsync(MIN); // second tick, first save still pending
    expect(storage.save).toHaveBeenCalledTimes(1);
    releases.shift()();
    await vi.advanceTimersByTimeAsync(0);
    expect(storage.save).toHaveBeenCalledTimes(2);
    releases.shift()();
    await vi.advanceTimersByTimeAsync(0);
    expect(maxRunning).toBe(1);
  });

  it('the interval is read again after each tick', async () => {
    const { store } = twoRoleStore();
    const storage = fakeStorage();
    start(store, storage, { alreadyStored: true });
    edit(store);
    await vi.advanceTimersByTimeAsync(MIN);
    expect(storage.save).toHaveBeenCalledTimes(1);
    intervalMs = 5 * MIN;
    edit(store);
    await vi.advanceTimersByTimeAsync(MIN); // the already scheduled tick still uses the old interval
    expect(storage.save).toHaveBeenCalledTimes(2);
    edit(store);
    await vi.advanceTimersByTimeAsync(5 * MIN - 1);
    expect(storage.save).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(1);
    expect(storage.save).toHaveBeenCalledTimes(3);
  });

  it('reschedule restarts the countdown with the new interval', async () => {
    const { store } = twoRoleStore();
    const storage = fakeStorage();
    const autosave = start(store, storage, { alreadyStored: true });
    edit(store);
    await vi.advanceTimersByTimeAsync(MIN - 10);
    intervalMs = 2 * MIN;
    autosave.reschedule();
    await vi.advanceTimersByTimeAsync(2 * MIN - 1);
    expect(storage.save).not.toHaveBeenCalled();
    await vi.advanceTimersByTimeAsync(1);
    expect(storage.save).toHaveBeenCalledTimes(1);
  });

  it('with getIntervalMs returning 0 nothing is written however many changes happen, and after reschedule() with a real interval the accumulated changes are written at the next tick', async () => {
    const { a, b, store } = twoRoleStore();
    const storage = fakeStorage();
    intervalMs = 0;
    const autosave = start(store, storage, { alreadyStored: true });
    edit(store);
    store.setActive(b.id);
    edit(store);
    await vi.advanceTimersByTimeAsync(10 * MIN);
    expect(storage.save).not.toHaveBeenCalled();
    expect(vi.getTimerCount()).toBe(0);
    intervalMs = MIN;
    autosave.reschedule();
    await vi.advanceTimersByTimeAsync(MIN);
    expect(storage.calls).toHaveLength(1);
    expect(storage.calls[0].changedIds.sort()).toEqual([a.id, b.id].sort());
  });

  it('a conflict is reported once and later changes are not written', async () => {
    const { store } = twoRoleStore();
    const storage = fakeStorage(['conflict']);
    start(store, storage, { alreadyStored: true });
    edit(store);
    await vi.advanceTimersByTimeAsync(MIN);
    expect(onProblem).toHaveBeenCalledTimes(1);
    expect(onProblem).toHaveBeenCalledWith('conflict');
    edit(store);
    await vi.advanceTimersByTimeAsync(5 * MIN);
    expect(storage.save).toHaveBeenCalledTimes(1);
    expect(onProblem).toHaveBeenCalledTimes(1);
  });

  it('a failed save is reported once and retried at the next tick', async () => {
    const { store } = twoRoleStore();
    const storage = fakeStorage(['failed', 'failed', 'saved']);
    start(store, storage, { alreadyStored: true });
    edit(store);
    await vi.advanceTimersByTimeAsync(MIN);
    await vi.advanceTimersByTimeAsync(MIN);
    expect(onProblem).toHaveBeenCalledTimes(1);
    expect(onProblem).toHaveBeenCalledWith('failed');
    expect(storage.save).toHaveBeenCalledTimes(2);
    await vi.advanceTimersByTimeAsync(MIN);
    expect(storage.save).toHaveBeenCalledTimes(3);
    expect(onProblem).toHaveBeenCalledTimes(1);
  });

  it('opening another role alone writes nothing: it goes with the next change', async () => {
    const { b, store } = twoRoleStore();
    const storage = fakeStorage();
    start(store, storage, { alreadyStored: true });
    store.setActive(b.id);
    await vi.advanceTimersByTimeAsync(MIN);
    expect(storage.calls).toHaveLength(0);
    edit(store);
    await vi.advanceTimersByTimeAsync(MIN);
    expect(storage.calls).toHaveLength(1);
    expect(storage.calls[0].activeId).toBe(b.id);
    expect(storage.calls[0].changedIds).toEqual([b.id]);
  });

  it('stop() ends the ticks and registers no pagehide or visibilitychange handlers', async () => {
    const added = [];
    const target = { addEventListener: (type) => added.push(type) };
    vi.stubGlobal('window', target);
    vi.stubGlobal('document', target);
    const { store } = twoRoleStore();
    const storage = fakeStorage();
    const autosave = start(store, storage, { alreadyStored: true });
    autosave.stop();
    edit(store);
    await vi.advanceTimersByTimeAsync(5 * MIN);
    expect(storage.save).not.toHaveBeenCalled();
    expect(added.filter((t) => t === 'pagehide' || t === 'visibilitychange')).toEqual([]);
    vi.unstubAllGlobals();
  });

  it('works end to end with IndexedDB: a tick writes the roles and a second tab then sees a conflict', async () => {
    // fake-indexeddb schedules with setImmediate, so only the timeout functions are faked here.
    vi.useRealTimers();
    vi.useFakeTimers({ toFake: ['setTimeout', 'clearTimeout'] });
    const name = `friends-autosave-${Math.random().toString(36).slice(2)}`;
    const first = await openStorage({ name });
    const second = await openStorage({ name });
    await first.load();
    await second.load();
    const { store } = twoRoleStore();
    start(store, first);
    vi.advanceTimersByTime(MIN);
    for (let i = 0; i < 20; i++) await new Promise((resolve) => setImmediate(resolve));
    expect((await second.save({ roles: [], activeId: 'x', dirtyIds: [], changedIds: [] }))).toBe('conflict');
    const reloaded = await openStorage({ name });
    const loaded = await reloaded.load();
    expect(loaded.status).toBe('ok');
    expect(loaded.roles).toHaveLength(2);
    first.close();
    second.close();
    reloaded.close();
  });

  it('a role added while a save is in flight is not in that save and is written by the next tick', async () => {
    const { store } = twoRoleStore();
    let release;
    const gate = new Promise((resolve) => { release = resolve; });
    const orders = [];
    const storage = {
      save: vi.fn(async (state) => {
        await gate;
        orders.push({ ids: state.roles.map((r) => r.id), changedIds: [...state.changedIds] });
        return 'saved';
      }),
    };
    start(store, storage);
    await vi.advanceTimersByTimeAsync(MIN); // first save starts and waits on the gate
    const late = createRole('Late');
    store.addLoadedRole(late);
    release();
    await vi.advanceTimersByTimeAsync(0);
    expect(orders[0].ids).not.toContain(late.id);
    await vi.advanceTimersByTimeAsync(MIN);
    expect(orders[1].ids).toContain(late.id);
    expect(orders[1].changedIds).toContain(late.id);
  });
});

describe('saveNow, after the list was saved to a file', () => {
  it('writes the changes still waiting and that the list is saved', async () => {
    const { a, store } = twoRoleStore();
    const storage = fakeStorage();
    const autosave = start(store, storage, { alreadyStored: true });
    edit(store);
    store.markSaved(a.id);
    autosave.saveNow();
    await vi.advanceTimersByTimeAsync(0);
    expect(storage.calls).toHaveLength(1);
    expect(storage.calls[0].dirtyIds).toEqual([]);
  });

  it('writes the cleared mark even when everything else was already stored', async () => {
    const { a, store } = twoRoleStore();
    const storage = fakeStorage();
    const autosave = start(store, storage, { alreadyStored: true });
    edit(store);
    await vi.advanceTimersByTimeAsync(MIN);
    store.markSaved(a.id);
    autosave.saveNow();
    await vi.advanceTimersByTimeAsync(0);
    expect(storage.calls).toHaveLength(2);
    expect(storage.calls[1]).toMatchObject({ dirtyIds: [], changedIds: [] });
  });

  it('writes nothing with autosave turned off', async () => {
    const { a, store } = twoRoleStore();
    const storage = fakeStorage();
    intervalMs = 0;
    const autosave = start(store, storage, { alreadyStored: true });
    edit(store);
    store.markSaved(a.id);
    autosave.saveNow();
    await vi.advanceTimersByTimeAsync(MIN);
    expect(storage.save).not.toHaveBeenCalled();
  });
});
