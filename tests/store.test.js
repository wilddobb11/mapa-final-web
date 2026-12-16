import { describe, it, expect, vi } from 'vitest';
import { createStore } from '../src/model/store.js';
import { addCharacter } from '../src/model/role.js';

describe('createStore', () => {
  it('starts with one empty role "Rol 1" active', () => {
    const store = createStore();
    const { roles, activeId } = store.getState();
    expect(roles).toHaveLength(1);
    expect(roles[0].name).toBe('Rol 1');
    expect(activeId).toBe(roles[0].id);
    expect(store.activeRole()).toBe(roles[0]);
    expect(store.canUndo()).toBe(false);
  });

  it('accepts an initial state', () => {
    const a = createStore().activeRole();
    const store = createStore({ roles: [a], activeId: a.id });
    expect(store.activeRole()).toBe(a);
  });

  it('commit runs fn on the active role and notifies once', () => {
    const store = createStore();
    const listener = vi.fn();
    store.subscribe(listener);
    store.commit((role) => addCharacter(role, { name: 'Ana' }));
    expect(store.activeRole().characters).toHaveLength(1);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.canUndo()).toBe(true);
  });

  it('commit restores, keeps no history, does not notify and rethrows when fn throws', () => {
    const store = createStore();
    store.commit((role) => addCharacter(role, { name: 'Ana' }));
    const listener = vi.fn();
    store.subscribe(listener);
    const role = store.activeRole();
    expect(() =>
      store.commit((r) => {
        addCharacter(r, { name: 'Beto' });
        throw new Error('boom');
      }),
    ).toThrow('boom');
    expect(store.activeRole()).toBe(role);
    expect(role.characters.map((c) => c.name)).toEqual(['Ana']);
    expect(listener).not.toHaveBeenCalled();
    store.undo();
    expect(role.characters).toHaveLength(0);
    expect(store.canUndo()).toBe(false);
  });

  it('undo restores the previous state, keeps identity, returns boolean and notifies once', () => {
    const store = createStore();
    const role = store.activeRole();
    store.commit((r) => addCharacter(r, { name: 'Ana' }));
    store.commit((r) => addCharacter(r, { name: 'Beto' }));
    const listener = vi.fn();
    store.subscribe(listener);
    expect(store.undo()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.activeRole()).toBe(role);
    expect(role.characters.map((c) => c.name)).toEqual(['Ana']);
    expect(store.undo()).toBe(true);
    expect(role.characters).toHaveLength(0);
    expect(store.undo()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(2);
  });

  it('addRole creates, activates and returns a role, clearing undo history', () => {
    const store = createStore();
    store.commit((r) => addCharacter(r, { name: 'Ana' }));
    const role = store.addRole('Trabajo');
    expect(role.name).toBe('Trabajo');
    expect(store.activeRole()).toBe(role);
    expect(store.getState().roles).toHaveLength(2);
    expect(store.canUndo()).toBe(false);
  });

  it('setActive switches roles and clears history; unknown id is ignored', () => {
    const store = createStore();
    const first = store.activeRole();
    store.addRole('B');
    store.commit((r) => addCharacter(r, { name: 'Ana' }));
    const listener = vi.fn();
    store.subscribe(listener);
    store.setActive(first.id);
    expect(store.activeRole()).toBe(first);
    expect(store.canUndo()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);
    store.setActive('nope');
    expect(store.activeRole()).toBe(first);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('renameRole renames without history and notifies', () => {
    const store = createStore();
    const listener = vi.fn();
    store.subscribe(listener);
    store.renameRole(store.activeRole().id, 'Nuevo');
    expect(store.activeRole().name).toBe('Nuevo');
    expect(store.canUndo()).toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);
  });

  it('deleteRole of the active role activates another', () => {
    const store = createStore();
    const first = store.activeRole();
    const second = store.addRole('B');
    store.deleteRole(second.id);
    expect(store.getState().roles).toEqual([first]);
    expect(store.activeRole()).toBe(first);
    expect(store.canUndo()).toBe(false);
  });

  it('deleteRole of an inactive role keeps the active one', () => {
    const store = createStore();
    const first = store.activeRole();
    const second = store.addRole('B');
    store.deleteRole(first.id);
    expect(store.activeRole()).toBe(second);
    expect(store.getState().roles).toEqual([second]);
  });

  it('deleting the last role leaves one fresh empty "Rol 1"', () => {
    const store = createStore();
    const only = store.activeRole();
    store.commit((r) => addCharacter(r, { name: 'Ana' }));
    store.deleteRole(only.id);
    const { roles, activeId } = store.getState();
    expect(roles).toHaveLength(1);
    expect(roles[0].id).not.toBe(only.id);
    expect(roles[0].name).toBe('Rol 1');
    expect(roles[0].characters).toEqual([]);
    expect(activeId).toBe(roles[0].id);
  });

  it('unsubscribe stops notifications', () => {
    const store = createStore();
    const listener = vi.fn();
    const off = store.subscribe(listener);
    store.commit(() => {});
    off();
    store.commit(() => {});
    expect(listener).toHaveBeenCalledTimes(1);
  });
});
