// The store: edits, undo, lists, and what counts as unsaved.
import { describe, it, expect, vi } from 'vitest';
import { createStore } from '../src/model/store.js';
import { addCharacter, createRole, setRelation, setPosition, setPositions } from '../src/model/role.js';
import { newScene, deleteScene } from '../src/model/timeline.js';
import { addMap, addPlace, contentOf, updatePlace } from '../src/model/maps.js';
import { coverAll, revealAll } from '../src/model/fog.js';
import { serializeRole } from '../src/model/fileFormat.js';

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

  it('undo keeps the current role name', () => {
    const store = createStore();
    const role = store.activeRole();
    store.commit((r) => addCharacter(r, { name: 'Ana' }));
    store.renameRole(role.id, 'Nuevo');
    expect(store.undo()).toBe(true);
    expect(role.name).toBe('Nuevo');
    expect(role.characters).toHaveLength(0);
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

describe('unsaved state per role', () => {
  const add = (store, name) => store.commit((r) => addCharacter(r, { name }));

  it('new and restored roles start clean', () => {
    const store = createStore();
    expect(store.isDirty()).toBe(false);
    store.addRole('B');
    expect(store.isDirty()).toBe(false);
    expect(createStore(store.getState()).isDirty()).toBe(false);
  });

  it('commit marks only the active role, before notifying', () => {
    const store = createStore();
    const first = store.activeRole();
    const second = store.addRole('B');
    const seen = [];
    store.subscribe(() => seen.push(store.isDirty()));
    add(store, 'Ana');
    expect(seen).toEqual([true]);
    expect(store.isDirty(second.id)).toBe(true);
    expect(store.isDirty(first.id)).toBe(false);
  });

  it('saving one role does not hide the unsaved edits of another', () => {
    const store = createStore();
    const first = store.activeRole();
    add(store, 'Ana');
    const second = store.addRole('B');
    add(store, 'Beto');
    store.markSaved(second.id);
    expect(store.isDirty()).toBe(true);
    store.markSaved(first.id);
    expect(store.isDirty()).toBe(false);
  });

  it('undo and rename mark the role again', () => {
    const store = createStore();
    const id = store.activeRole().id;
    add(store, 'Ana');
    store.markSaved(id);
    store.undo();
    expect(store.isDirty(id)).toBe(true);
    store.markSaved(id);
    store.renameRole(id, 'Otro');
    expect(store.isDirty(id)).toBe(true);
  });

  it('a failed commit or an empty undo marks nothing', () => {
    const store = createStore();
    expect(() => store.commit(() => {
      throw new Error('boom');
    })).toThrow();
    store.undo();
    expect(store.isDirty()).toBe(false);
  });

  it('deleted roles are forgotten', () => {
    const store = createStore();
    add(store, 'Ana');
    store.deleteRole(store.activeRole().id);
    expect(store.isDirty()).toBe(false);
  });

  it('addLoadedRole adds the role as active, clean, with no undo history', () => {
    const store = createStore();
    add(store, 'Ana');
    const role = createRole('Rol 1');
    const listener = vi.fn();
    store.subscribe(listener);
    store.addLoadedRole(role);
    expect(store.activeRole()).toBe(role);
    expect(store.getState().roles).toHaveLength(2);
    expect(store.canUndo()).toBe(false);
    expect(store.isDirty(role.id)).toBe(false);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('unsaved state across reloads', () => {
  it('restores the unsaved roles, ignoring unknown ids', () => {
    const roles = [createRole('A'), createRole('B')];
    const store = createStore({ roles, activeId: roles[0].id, dirtyIds: [roles[1].id, 'nope'] });
    expect(store.isDirty(roles[0].id)).toBe(false);
    expect(store.isDirty(roles[1].id)).toBe(true);
    store.markSaved(roles[1].id);
    expect(store.isDirty()).toBe(false);
  });

  it('markSaved notifies only when something changes', () => {
    const store = createStore();
    store.commit(() => {});
    const listener = vi.fn();
    store.subscribe(listener);
    store.markSaved(store.activeRole().id);
    store.markSaved(store.activeRole().id);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('store journal', () => {
  it('commit and undo do not clone the role for relation and position edits', () => {
    const store = createStore();
    let a;
    let b;
    store.commit((r) => {
      a = addCharacter(r, { name: 'A' }).id;
      b = addCharacter(r, { name: 'B' }).id;
    });
    const spy = vi.spyOn(globalThis, 'structuredClone');
    try {
      store.commit((r) => {
        setRelation(r, a, b, { value: 3, type: 'x' }, true);
        setPosition(r, a, [1, 2]);
        setPositions(r, { [a]: [3, 4] });
      });
      store.undo();
      expect(spy).not.toHaveBeenCalled();
    } finally {
      spy.mockRestore();
    }
    expect(store.activeRole().relations).toEqual({});
    expect(store.activeRole().positions).toEqual({});
  });

  it('rolls back partial edits with the journal and keeps the role identity', () => {
    const store = createStore();
    let a;
    let b;
    store.commit((r) => {
      a = addCharacter(r, { name: 'A' }).id;
      b = addCharacter(r, { name: 'B' }).id;
    });
    const role = store.activeRole();
    expect(() =>
      store.commit((r) => {
        setRelation(r, a, b, { value: 4, type: '' });
        setPosition(r, a, [9, 9]);
        addCharacter(r, { name: 'C' });
        throw new Error('boom');
      }),
    ).toThrow('boom');
    expect(store.activeRole()).toBe(role);
    expect(role.relations).toEqual({});
    expect(role.positions).toEqual({});
    expect(role.characters.map((c) => c.name)).toEqual(['A', 'B']);
  });

  it('undo does not touch the role name', () => {
    const store = createStore();
    const role = store.activeRole();
    store.commit((r) => addCharacter(r, { name: 'Ana' }));
    store.commit((r) => addCharacter(r, { name: 'Beto' }));
    store.renameRole(role.id, 'Nuevo');
    store.undo();
    expect(role.name).toBe('Nuevo');
    expect(role.characters.map((c) => c.name)).toEqual(['Ana']);
  });

  it('an empty commit still records a step, marks dirty and notifies', () => {
    const store = createStore();
    const listener = vi.fn();
    store.subscribe(listener);
    store.commit(() => {});
    expect(store.canUndo()).toBe(true);
    expect(store.isDirty()).toBe(true);
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('store undo limits and listeners', () => {
  it('keeps only the last 60 steps', () => {
    const store = createStore();
    for (let i = 0; i < 61; i++) store.commit((r) => addCharacter(r, { name: `P${i}` }));
    let steps = 0;
    while (store.undo()) steps++;
    expect(steps).toBe(60);
    expect(store.activeRole().characters).toHaveLength(1);
  });

  it('undoes relations and positions', () => {
    const store = createStore();
    let a;
    let b;
    store.commit((r) => {
      a = addCharacter(r, { name: 'A' }).id;
      b = addCharacter(r, { name: 'B' }).id;
    });
    store.commit((r) => {
      setRelation(r, a, b, { value: 5, type: 'x' });
      setPosition(r, a, [1, 2]);
    });
    store.undo();
    expect(store.activeRole().relations).toEqual({});
    expect(store.activeRole().positions).toEqual({});
  });

  it('tolerates a listener that unsubscribes while being notified', () => {
    const store = createStore();
    let other = 0;
    const off = store.subscribe(() => off());
    store.subscribe(() => other++);
    store.addRole('x');
    store.addRole('y');
    expect(other).toBe(2);
  });

  it('revisionOf increases on commit, undo and rename and starts at 0', () => {
    const a = createRole('A');
    const store = createStore({ roles: [a], activeId: a.id });
    expect(store.revisionOf(a.id)).toBe(0);
    store.commit((role) => addCharacter(role, { name: 'Ana' }));
    expect(store.revisionOf(a.id)).toBe(1);
    store.undo();
    expect(store.revisionOf(a.id)).toBe(2);
    store.renameRole(a.id, 'B');
    expect(store.revisionOf(a.id)).toBe(3);
    const added = store.addRole('C');
    expect(store.revisionOf(added.id)).toBe(1);
    expect(store.revisionOf(a.id)).toBe(3); // other roles keep their counter
    expect(store.revisionOf('missing')).toBe(0);
  });

  it('a commit that throws does not change the revision', () => {
    const store = createStore();
    const id = store.activeRole().id;
    expect(() => store.commit(() => { throw new Error('x'); })).toThrow();
    expect(store.revisionOf(id)).toBe(0);
  });
});

describe('store with scenes', () => {
  function setup() {
    const store = createStore();
    store.commit((r) => addCharacter(r, { name: 'Ana' }));
    store.commit((r) => addCharacter(r, { name: 'Beto' }));
    const [a, b] = store.activeRole().characters.map((c) => c.id);
    const relate = (value) => store.commit((r) => setRelation(r, a, b, { value, type: '' }));
    const values = () => store.activeRole().scenes.map((s) => s.relations[`${a}|${b}`]?.v ?? 0);
    return { store, role: store.activeRole(), relate, values };
  }

  it('undo after switching scenes shows the edited scene and reverts it there', () => {
    const { store, role, relate, values } = setup();
    const first = role.sceneId;
    relate(1);
    store.commit((r) => newScene(r));
    const second = role.sceneId;
    relate(2);
    store.showScene(first);
    expect(store.undo()).toBe(true);
    expect(role.sceneId).toBe(second);
    expect(values()).toEqual([1, 1]);
  });

  it('undo brings back a deleted scene, then reverts the edit made in it', () => {
    const { store, role, relate, values } = setup();
    relate(1);
    store.commit((r) => newScene(r));
    const second = role.sceneId;
    relate(2);
    store.showScene(role.scenes[0].id);
    store.commit((r) => deleteScene(r, second));
    store.undo();
    expect(values()).toEqual([1, 2]);
    store.undo();
    expect(values()).toEqual([1, 1]);
    expect(role.sceneId).toBe(second);
  });

  it.each([0, 1, 2])('undo brings back the scene deleted while on screen (position %i)', (index) => {
    const { store, role, relate, values } = setup();
    relate(1);
    store.commit((r) => newScene(r));
    relate(2);
    store.commit((r) => newScene(r));
    relate(3);
    const ids = role.scenes.map((s) => s.id);
    store.showScene(ids[index]);
    store.commit((r) => deleteScene(r, ids[index]));
    expect(store.undo()).toBe(true);
    expect(role.scenes.map((s) => s.id)).toEqual(ids);
    expect(role.sceneId).toBe(ids[index]);
    expect(values()).toEqual([1, 2, 3]);
    // The history is still in step: the older edits undo too.
    while (store.canUndo()) store.undo();
    expect(role.scenes).toHaveLength(1);
  });

  it('showScene notifies and counts as a change to autosave, but is not an edit', () => {
    const { store, role } = setup();
    store.commit((r) => newScene(r));
    store.markSaved(role.id);
    const listener = vi.fn();
    store.subscribe(listener);
    const revision = store.revisionOf(role.id);
    const canUndo = store.canUndo();
    store.showScene(role.scenes[0].id);
    expect(role.sceneId).toBe(role.scenes[0].id);
    expect(listener).toHaveBeenCalledTimes(1);
    expect(store.revisionOf(role.id)).toBeGreaterThan(revision);
    expect(store.isDirty(role.id)).toBe(false);
    expect(store.canUndo()).toBe(canUndo);
    store.showScene(role.scenes[0].id);
    store.showScene('nada');
    expect(listener).toHaveBeenCalledTimes(1);
  });
});

describe('maps in the store', () => {
  it('undoes a map in every scene, but not view settings', async () => {
    const { addMap } = await import('../src/model/maps.js');
    const store = createStore();
    store.commit((r) => addMap(r, 'A'));
    const mapId = store.activeRole().maps[0].id;
    store.markSaved(store.activeRole().id);
    const revision = store.revisionOf(store.activeRole().id);
    store.setMapView(mapId, { showAll: true });
    expect(store.isDirty()).toBe(true);
    expect(store.revisionOf(store.activeRole().id)).toBe(revision + 1);
    store.undo();
    expect(store.activeRole().maps).toEqual([]);
    expect(store.activeRole().scenes.every((s) => Object.keys(s.maps).length === 0)).toBe(true);
    expect(store.canUndo()).toBe(false);
  });
});

describe('saving a matrix cell without changing it', () => {
  it('adds no undo step', async () => {
    const { createRole, addCharacter, setRelation } = await import('../src/model/role.js');
    const role = createRole('r');
    const [a, b] = ['Ana', 'Beto'].map((name) => addCharacter(role, { name }).id);
    setRelation(role, a, b, { value: 4, type: 'amigos' });
    const store = createStore({ roles: [role], activeId: role.id });
    store.commit((r) => setRelation(r, a, b, { value: 4, type: 'amigos' }), { ifChanged: true });
    store.commit((r) => setRelation(r, b, a, { value: 0, type: '' }), { ifChanged: true });
    expect([store.canUndo(), store.isDirty()]).toEqual([false, false]);
  });
});

describe('undo restricted to what is done from now on', () => {
  const rename = (store, name) => store.commit((r) => addCharacter(r, { name }));
  const names = (store) => store.activeRole().characters.map((c) => c.name);

  it('stops where the restriction began and gives the history back when lifted', () => {
    const store = createStore();
    rename(store, 'antes');
    store.restrictUndo(true);
    expect([store.canUndo(), store.undo()]).toEqual([false, false]);
    rename(store, 'después');
    expect(store.canUndo()).toBe(true);
    store.undo();
    expect([store.canUndo(), store.undo()]).toEqual([false, false]);
    expect(names(store)).toEqual(['antes']);
    store.restrictUndo(false);
    store.undo();
    expect(names(store)).toEqual([]);
  });

  it('never reaches an earlier step, however many were made meanwhile', () => {
    const store = createStore();
    rename(store, 'antes');
    store.restrictUndo(true);
    for (let i = 0; i < 70; i++) rename(store, `n${i}`);
    for (let i = 0; i < 100; i++) store.undo();
    expect(names(store)).toContain('antes');
    expect(store.canUndo()).toBe(false);
  });

  it('stays on when the list changes', () => {
    const store = createStore();
    const first = store.activeRole().id;
    store.restrictUndo(true);
    rename(store, 'a');
    store.addRole('Otra');
    store.setActive(first);
    expect(store.canUndo()).toBe(false);
  });
});

describe('duplicating a role', () => {
  it('puts the copy after the original, with a name of its own, and leaves the open role as it was', () => {
    const store = createStore();
    const original = store.activeRole();
    store.renameRole(original.id, 'A');
    store.addRole('B');
    store.setActive(original.id);
    store.commit((role) => addCharacter(role, { name: 'Ana' }));
    const copy = store.duplicateRole(original.id);
    expect(copy.name).toBe('A (copia)');
    expect(store.duplicateRole(original.id).name).toBe('A (copia 2)');
    expect(copy.id).not.toBe(original.id);
    expect(copy.characters.map((c) => c.name)).toEqual(['Ana']);
    expect(store.getState().roles.map((r) => r.name)).toEqual(['A', 'A (copia 2)', 'A (copia)', 'B']);
    expect(store.getState().activeId).toBe(original.id);
    expect(store.canUndo()).toBe(true);
    expect(store.isDirty(copy.id)).toBe(true);
    expect(store.duplicateRole('nope')).toBeUndefined();
  });

  it('editing the copy leaves the original as it was', () => {
    const store = createStore();
    const original = store.activeRole();
    let ids;
    store.commit((role) => {
      const [a, b] = ['Ana', 'Beto'].map((name) => addCharacter(role, { name }).id);
      setRelation(role, a, b, { value: 3, type: 'amigos' });
      const mapId = addMap(role, 'Ciudad').id;
      const layerId = contentOf(role, mapId).layers[0].id;
      const placeId = addPlace(role, mapId, layerId, { name: 'Plaza', shape: { type: 'circle', x: 0, y: 0, r: 5 } }).id;
      coverAll(role, mapId, layerId);
      newScene(role); // shares the table, the map and the fog
      ids = { a, b, mapId, layerId, placeId };
    });
    const before = JSON.stringify(serializeRole(original));
    const copy = store.duplicateRole(original.id);
    expect(JSON.stringify({ ...serializeRole(copy), nombre: original.name })).toBe(before);
    store.setActive(copy.id);
    store.commit((role) => {
      setRelation(role, ids.a, ids.b, { value: -5, type: 'rivales' });
      updatePlace(role, ids.mapId, ids.layerId, ids.placeId, { name: 'Puerto' });
      revealAll(role, ids.mapId, ids.layerId);
    });
    expect(JSON.stringify(serializeRole(original))).toBe(before);
    expect(JSON.stringify(serializeRole(copy))).toContain('Puerto');
  });
});

describe('the date of the last change', () => {
  it('is set by whatever changes a role', () => {
    let time = 1;
    const store = createStore(undefined, { now: () => time });
    const changes = {
      addRole: () => store.addRole('B'),
      addLoadedRole: () => store.addLoadedRole(createRole('C')),
      commit: () => store.commit((role) => addCharacter(role, { name: 'Ana' })),
      undo: () => store.undo(),
      redo: () => store.redo(),
      renameRole: () => store.renameRole(store.activeRole().id, 'D'),
      duplicateRole: () => store.setActive(store.duplicateRole(store.activeRole().id).id),
    };
    for (const [name, change] of Object.entries(changes)) {
      time++;
      change();
      expect(store.activeRole().modifiedAt, name).toBe(time);
    }
  });

  it('does not move by looking: another scene, another role, an edit that does nothing', () => {
    let time = 1;
    const store = createStore(undefined, { now: () => time });
    store.commit((role) => newScene(role));
    const role = store.activeRole();
    const other = store.addRole('B');
    time = 9;
    store.setActive(role.id);
    store.showScene(role.scenes[0].id);
    store.commit(() => {}, { ifChanged: true });
    expect([role.modifiedAt, other.modifiedAt]).toEqual([1, 1]);
  });
});
