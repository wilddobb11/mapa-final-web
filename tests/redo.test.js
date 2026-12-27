// Redo, also across scenes and in the player view.
import { describe, it, expect } from 'vitest';
import { createStore } from '../src/model/store.js';
import { addCharacter, removeCharacter, updateCharacter, setRelation, setStatus, setPosition } from '../src/model/role.js';
import { newScene, deleteScene, DEAD_ID } from '../src/model/timeline.js';

import { addMap, moveMap } from '../src/model/maps.js';

const names = (store) => store.activeRole().characters.map((c) => c.name);
const add = (store, name) => store.commit((r) => addCharacter(r, { name }));

// All of the open role but the date of its last change, which undo and redo move forward.
const content = (store) => structuredClone({ ...store.activeRole(), modifiedAt: null });

// Commits an edit, then undoes and redoes it twice: the state must match each time.
function thereAndBack(store, edit) {
  const before = content(store);
  store.commit(edit);
  const after = content(store);
  for (let i = 0; i < 2; i++) {
    expect(store.undo()).toBe(true);
    expect(content(store)).toEqual(before);
    expect(store.redo()).toBe(true);
    expect(content(store)).toEqual(after);
  }
}

describe('redo', () => {
  it('moves a map there and back again', () => {
    const store = createStore();
    store.commit((r) => addMap(r, 'Ciudad'));
    store.commit((r) => addMap(r, 'Cueva'));
    thereAndBack(store, (r) => moveMap(r, r.maps[1].id, 0));
  });

  it('has nothing to give back at the start or after a plain edit', () => {
    const store = createStore();
    expect([store.canRedo(), store.redo()]).toEqual([false, false]);
    add(store, 'Ana');
    expect(store.canRedo()).toBe(false);
  });

  it('gives back what was undone, in order', () => {
    const store = createStore();
    add(store, 'Ana');
    add(store, 'Beto');
    store.undo();
    store.undo();
    store.redo();
    expect(names(store)).toEqual(['Ana']);
    expect(store.canRedo()).toBe(true);
    store.redo();
    expect(names(store)).toEqual(['Ana', 'Beto']);
    expect(store.canRedo()).toBe(false);
  });

  it('removes a character again with its relations, status and position', () => {
    const store = createStore();
    add(store, 'Ana');
    add(store, 'Beto');
    const [a, b] = store.activeRole().characters;
    store.commit((r) => {
      setRelation(r, a.id, b.id, { value: 3, type: 'x' }, true);
      setStatus(r, b.id, DEAD_ID, true);
      setPosition(r, b.id, [1, 2]);
    });
    thereAndBack(store, (r) => removeCharacter(r, b.id));
  });

  it('gives back an added and a changed character', () => {
    const store = createStore();
    thereAndBack(store, (r) => addCharacter(r, { name: 'Ana' }));
    const [a] = store.activeRole().characters;
    thereAndBack(store, (r) => updateCharacter(r, a.id, { name: 'Zoe', visible: false }));
  });

  it('goes to the new scene again, and leaves a deleted one', () => {
    const store = createStore();
    const first = store.activeRole().sceneId;
    store.commit((r) => newScene(r));
    const second = store.activeRole().sceneId;
    store.undo();
    expect(store.activeRole().sceneId).toBe(first);
    store.redo();
    expect(store.activeRole().sceneId).toBe(second);
    store.commit((r) => deleteScene(r, second));
    store.undo();
    expect(store.activeRole().sceneId).toBe(second);
    store.redo();
    expect(store.activeRole().scenes.map((s) => s.id)).toEqual([first]);
    expect(store.activeRole().sceneId).toBe(first);
  });

  it('returns to the scene of the edit', () => {
    const store = createStore();
    add(store, 'Ana');
    add(store, 'Beto');
    const [a, b] = store.activeRole().characters;
    const first = store.activeRole().sceneId;
    store.commit((r) => newScene(r));
    const second = store.activeRole().sceneId;
    store.commit((r) => setRelation(r, a.id, b.id, { value: 5 }));
    store.undo();
    store.showScene(first);
    store.redo();
    expect(store.activeRole().sceneId).toBe(second);
    expect(store.activeRole().relations[`${a.id}|${b.id}`].v).toBe(5);
  });

  it('is emptied by a new edit, but not by one that changes nothing', () => {
    const store = createStore();
    add(store, 'Ana');
    store.undo();
    store.commit(() => {}, { ifChanged: true });
    expect(store.canRedo()).toBe(true);
    add(store, 'Beto');
    expect([store.canRedo(), store.redo()]).toEqual([false, false]);
  });

  it('is emptied by changing or deleting the list in use', () => {
    const store = createStore();
    const first = store.activeRole().id;
    add(store, 'Ana');
    store.undo();
    store.addRole('Otra');
    expect(store.canRedo()).toBe(false);
    add(store, 'Beto');
    store.undo();
    store.setActive(first);
    expect(store.canRedo()).toBe(false);
    add(store, 'Caro');
    store.undo();
    store.deleteRole(first);
    expect(store.canRedo()).toBe(false);
  });

  it('marks the list as changed and notifies', () => {
    const store = createStore();
    add(store, 'Ana');
    store.undo();
    const { id } = store.activeRole();
    store.markSaved(id);
    const revision = store.revisionOf(id);
    let calls = 0;
    store.subscribe(() => calls++);
    store.redo();
    expect([store.isDirty(id), store.revisionOf(id) > revision, calls]).toEqual([true, true, 1]);
  });

  it('under the restriction reaches only what was undone since it began', () => {
    const store = createStore();
    add(store, 'antes');
    add(store, 'deshecho antes');
    store.undo();
    store.restrictUndo(true);
    expect([store.canRedo(), store.redo()]).toEqual([false, false]);
    expect(store.undo()).toBe(false);
    add(store, 'dentro');
    store.undo();
    expect(store.redo()).toBe(true);
    expect(names(store)).toEqual(['antes', 'dentro']);
    expect(store.canRedo()).toBe(false);
    expect(store.undo()).toBe(true);
    expect([store.undo(), names(store)]).toEqual([false, ['antes']]);
    store.restrictUndo(false);
    expect(store.redo()).toBe(true);
    expect(names(store)).toEqual(['antes', 'dentro']);
  });
});
