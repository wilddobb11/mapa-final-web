// What is different from the scene before.
import { describe, expect, it } from 'vitest';
import { createRole, addCharacter, setRelation, setStatus, updateCharacter } from '../src/model/role.js';
import { newScene, showScene, moveScene, DEAD_ID } from '../src/model/timeline.js';
import { sceneChanges } from '../src/model/changes.js';
import { createStore } from '../src/model/store.js';
import { addMap, contentOf, addLayer } from '../src/model/maps.js';
import { placeCharacter, unplaceCharacter, createGroup, addToGroup, moveGroup } from '../src/model/placement.js';
import { changedPairs, unlinedChanges } from '../src/ui/map.js';
import { createChangeView } from '../src/ui/changeView.js';
import { getChangeViews, setChangeView, setAutosaveMinutes, getAutosaveMinutes } from '../src/model/settings.js';

function setup() {
  const role = createRole('r');
  const [a, b, c] = ['Ana', 'Beto', 'Caro'].map((name) => addCharacter(role, { name }).id);
  setRelation(role, a, b, { value: 5, type: 'amigos' });
  setRelation(role, b, c, { value: -2, type: 'rivales' });
  return { role, a, b, c };
}

const lists = (changes) => ({
  relations: [...changes.relations].sort(),
  removed: [...changes.removed].sort(),
  characters: [...changes.characters].sort(),
});
const NOTHING = { relations: [], removed: [], characters: [] };

describe('sceneChanges', () => {
  it('is empty on the first scene and on an untouched copy', () => {
    const { role } = setup();
    expect(lists(sceneChanges(role))).toEqual(NOTHING);
    newScene(role);
    expect(lists(sceneChanges(role))).toEqual(NOTHING);
  });

  it('finds a changed value, a changed type, an added and a removed relation', () => {
    const { role, a, b, c } = setup();
    newScene(role);
    setRelation(role, a, b, { value: 6, type: 'amigos' });
    setRelation(role, b, c, { value: -2, type: 'enemigos' });
    setRelation(role, c, a, { value: 1 });
    expect(lists(sceneChanges(role))).toEqual({ ...NOTHING, relations: [`${a}|${b}`, `${b}|${c}`, `${c}|${a}`].sort() });
    setRelation(role, a, b, { value: 0 });
    expect(lists(sceneChanges(role)).removed).toEqual([`${a}|${b}`]);
  });

  it('finds characters whose statuses were added or removed, whatever the order', () => {
    const { role, a, b, c } = setup();
    setStatus(role, a, DEAD_ID, true);
    setStatus(role, c, DEAD_ID, true);
    newScene(role);
    setStatus(role, a, DEAD_ID, false);
    setStatus(role, b, DEAD_ID, true);
    setStatus(role, c, DEAD_ID, false);
    setStatus(role, c, DEAD_ID, true);
    expect(lists(sceneChanges(role)).characters).toEqual([a, b].sort());
  });

  it('compares with the previous scene in the current order', () => {
    const { role, a, b } = setup();
    const first = role.sceneId;
    const second = newScene(role).id;
    setRelation(role, a, b, { value: 9, type: 'amigos' });
    moveScene(role, second, 0);
    expect(lists(sceneChanges(role))).toEqual(NOTHING);
    showScene(role, first);
    expect(lists(sceneChanges(role)).relations).toEqual([`${a}|${b}`]);
  });
});

function memoryStorage() {
  const data = new Map();
  return { getItem: (k) => data.get(k) ?? null, setItem: (k, v) => data.set(k, v) };
}

describe('"Ver cambios" settings', () => {
  it('highlights every view until one is switched off, keeping other settings', () => {
    const storage = memoryStorage();
    expect(getChangeViews(storage)).toEqual({ matrix: true, map: true, list: true, places: true });
    setAutosaveMinutes(5, storage);
    expect(setChangeView('map', false, storage)).toBe(true);
    expect(getChangeViews(storage)).toEqual({ matrix: true, map: false, list: true, places: true });
    expect(getAutosaveMinutes(storage)).toBe(5);
    expect(setChangeView('other', false, storage)).toBe(false);
  });
});

describe('createChangeView', () => {
  it('gives changes only while on and only to the chosen views, and follows edits', () => {
    const { role, a, b } = setup();
    newScene(role);
    const store = createStore({ roles: [role], activeId: role.id });
    const views = { matrix: true, map: false, list: true, places: true };
    const changes = createChangeView(store, () => views);
    let calls = 0;
    changes.subscribe(() => calls++);
    expect(changes.of('matrix')).toBeNull();
    changes.set(true);
    expect(calls).toBe(1);
    expect(changes.of('map')).toBeNull();
    expect([...changes.of('matrix').relations]).toEqual([]);
    store.commit((r) => setRelation(r, a, b, { value: 1 }));
    expect([...changes.of('matrix').relations]).toEqual([`${a}|${b}`]);
    store.commit((r) => updateCharacter(r, a, { name: 'Ann' }));
    expect([...changes.of('list').relations]).toEqual([`${a}|${b}`]);
  });
});

describe('unlinedChanges', () => {
  it('tells apart a changed pair without a line from a removed one', () => {
    const relations = { 'a|b': { v: 0, t: 'conocidos' }, 'c|a': { v: 3, t: '' } };
    const pairs = changedPairs({ relations: new Set(['a|b', 'c|a']), removed: new Set(['b|c']) });
    const edges = [{ a: { id: 'a' }, b: { id: 'c' } }];
    expect(unlinedChanges(relations, pairs, edges)).toEqual({ bare: [['a', 'b']], gone: [['b', 'c']] });
  });
});

describe('who moved on the physical maps', () => {
  function placed() {
    const { role, a, b, c } = setup();
    const mapId = addMap(role, 'Ciudad').id;
    const layerId = contentOf(role, mapId).layers[0].id;
    for (const [i, id] of [a, b, c].entries()) placeCharacter(role, id, { mapId, layerId, x: i * 200, y: 0 });
    return { role, a, b, c, mapId, layerId };
  }

  it('is nobody on the first scene or on an untouched copy', () => {
    const { role } = placed();
    expect([...sceneChanges(role).moved]).toEqual([]);
    newScene(role);
    expect([...sceneChanges(role).moved]).toEqual([]);
  });

  it('counts a new position, a new layer and leaving the map', () => {
    const { role, a, b, c, mapId, layerId } = placed();
    newScene(role);
    const cellar = addLayer(role, mapId, 'Sótano');
    placeCharacter(role, a, { mapId, layerId, x: 900, y: 0 });
    placeCharacter(role, b, { mapId, layerId: cellar.id, x: 200, y: 0 });
    unplaceCharacter(role, c);
    expect([...sceneChanges(role).moved].sort()).toEqual([a, b, c].sort());
  });

  it('counts joining a group and being moved with it', () => {
    const { role, a, b, layerId } = placed();
    const group = createGroup(role, 'G', a);
    newScene(role);
    addToGroup(role, group.id, b);
    expect([...sceneChanges(role).moved]).toEqual([b]);
    newScene(role);
    moveGroup(role, group.id, { layerId, x: 700, y: 700 });
    expect([...sceneChanges(role).moved].sort()).toEqual([a, b].sort());
  });
});
