// The list of an account: it can be empty, "unsaved" means not in the cloud yet, and that mark is stored
// together with the change.
import 'fake-indexeddb/auto';
import { describe, it, expect, vi } from 'vitest';
import { createStore } from '../src/model/store.js';
import { createAutosave } from '../src/model/autosave.js';
import { openStorage } from '../src/model/storage.js';
import { addCharacter, createRole } from '../src/model/role.js';

const accountStore = (initial) => createStore(initial, { account: true });
const fromCloud = (name, revision = 1) => Object.assign(createRole(name), { cloudRevision: revision, modifiedAt: 50 });
let edits = 0;
const edit = (store) => store.commit((r) => addCharacter(r, { name: `P${++edits}` }));

describe('the store of an account', () => {
  it('starts and ends empty, with a blank role on screen that is not of the list', () => {
    const store = accountStore({ roles: [] });
    expect(store.getState().roles).toEqual([]);
    expect(store.activeRole().scenes).toHaveLength(1);
    const role = store.addRole('Uno');
    expect(store.activeRole()).toBe(role);
    store.deleteRole(role.id);
    expect(store.getState().roles).toEqual([]);
    expect(store.activeRole().characters).toEqual([]);
    expect(store.isDirty()).toBe(false);
  });

  it('marks as not sent all that is new', () => {
    const store = accountStore({ roles: [] });
    const made = store.addRole('Uno');
    const loaded = store.addLoadedRole(createRole('Dos'));
    expect([made, loaded].map((r) => store.isDirty(r.id))).toEqual([true, true]);
  });

  it('a role that comes from the cloud is added or replaced without being a change', () => {
    const store = accountStore({ roles: [] });
    const role = fromCloud('Uno');
    store.fromCloud(role);
    expect(store.getState().roles).toEqual([role]);
    expect(store.isDirty()).toBe(false);
    expect(role.modifiedAt).toBe(50);
    store.setActive(role.id);
    edit(store);
    const newer = Object.assign(fromCloud('Uno bis', 2), { id: role.id });
    const seen = [];
    store.subscribe(() => seen.push(store.getState().activeId));
    const revision = store.revisionOf(role.id);
    store.fromCloud(newer);
    expect(store.activeRole()).toBe(newer);
    expect(store.canUndo()).toBe(false);
    expect(store.isDirty()).toBe(false);
    expect(store.revisionOf(role.id)).toBeGreaterThan(revision); // so that it is stored
    expect(seen[0]).not.toBe(role.id); // the views leave the old one first
    expect(seen.at(-1)).toBe(role.id);
  });

  it('sent: keeps the revision, and the mark if it changed meanwhile', () => {
    const store = accountStore({ roles: [fromCloud('Uno')] });
    const [{ id }] = store.getState().roles;
    edit(store);
    const revision = store.revisionOf(id);
    edit(store);
    store.sent(id, { revision, cloudRevision: 2 });
    expect(store.activeRole().cloudRevision).toBe(2);
    expect(store.isDirty(id)).toBe(true);
    store.sent(id, { revision: store.revisionOf(id), cloudRevision: 3 });
    expect(store.isDirty(id)).toBe(false);
    expect(store.undo()).toBe(true);
    expect(store.activeRole().cloudRevision).toBe(3);
  });

  it('a copy is a role of its own, not yet in the cloud', () => {
    const store = accountStore({ roles: [fromCloud('Uno')] });
    const copy = store.duplicateRole(store.getState().activeId);
    expect(copy.cloudRevision).toBeUndefined();
    expect(store.isDirty(copy.id)).toBe(true);
  });
});

describe('the database of an account', () => {
  const timers = { setTimeout: () => 0, clearTimeout: () => {} };
  const autosaveOf = (store, storage, alreadyStored = false) => createAutosave(store, storage, { getIntervalMs: () => 1000, onProblem: vi.fn(), alreadyStored, timers });

  it('keeps the revision, the date and the mark of not sent, together', async () => {
    let storage = await openStorage({ name: 'account-a' });
    expect((await storage.load()).status).toBe('empty');
    const store = accountStore({ roles: [fromCloud('Uno', 4)] });
    const autosave = autosaveOf(store, storage);
    edit(store);
    expect(autosave.pending()).toBe(true);
    expect(await autosave.flush()).toBe('saved');
    expect(autosave.pending()).toBe(false);
    storage.close();
    storage = await openStorage({ name: 'account-a' });
    const loaded = await storage.load();
    expect(loaded.roles[0]).toMatchObject({ cloudRevision: 4 });
    expect(loaded.dirtyIds).toEqual([loaded.roles[0].id]);
    storage.close();
  });

  it('tells what another tab left without sending', async () => {
    const mine = await openStorage({ name: 'account-tabs' });
    await mine.load();
    const theirs = await openStorage({ name: 'account-tabs' });
    await theirs.load();
    const role = fromCloud('De otra pestaña');
    await theirs.save({ roles: [role], activeId: role.id, dirtyIds: [role.id], changedIds: [role.id] });
    expect(await mine.unsent()).toEqual(['De otra pestaña']);
    await theirs.save({ roles: [role], activeId: role.id, dirtyIds: [], changedIds: [role.id] });
    expect(await mine.unsent()).toEqual([]);
    mine.close();
    theirs.close();
  });

  it('flush says when it could not be written', async () => {
    const store = accountStore({ roles: [fromCloud('Uno')] });
    const answers = ['failed', 'conflict'];
    const autosave = autosaveOf(store, { save: async () => answers.shift() });
    expect(await autosave.flush()).toBe('failed');
    expect(autosave.pending()).toBe(true);
    expect(await autosave.flush()).toBe('conflict');
    expect(await autosave.flush()).toBe('conflict'); // stopped: another tab has it
  });

  it('can be emptied down to no roles, and removed whole without touching the others', async () => {
    const guest = await openStorage({ name: 'guest-x' });
    await guest.save({ roles: [createRole('Mío')], activeId: '', dirtyIds: [], changedIds: [] });
    let storage = await openStorage({ name: 'account-b' });
    const store = accountStore({ roles: [fromCloud('Uno')] });
    const autosave = autosaveOf(store, storage);
    await autosave.flush();
    store.deleteRole(store.getState().roles[0].id);
    expect(await autosave.flush()).toBe('saved');
    expect((await storage.load()).status).toBe('empty');
    store.addRole('Dos');
    await autosave.flush();
    await storage.destroy();
    storage = await openStorage({ name: 'account-b' });
    expect((await storage.load()).status).toBe('empty');
    storage.close();
    expect((await indexedDB.databases()).map((d) => d.name)).toContain('guest-x');
    guest.close();
  });
});
