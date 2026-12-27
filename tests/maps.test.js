// Maps and layers of a list, shared between scenes.
import { describe, it, expect } from 'vitest';
import { createRole, RoleError } from '../src/model/role.js';
import { newScene, showScene, renameScene } from '../src/model/timeline.js';
import { createJournal, recordInto, revert } from '../src/model/journal.js';
import {
  addMap, renameMap, moveMap, deleteMap, contentOf, addLayer, renameLayer, moveLayer, deleteLayer,
  addImage, setBackground, addPlace, updatePlace, removePlace, setMapView, activeLayerOf,
} from '../src/model/maps.js';

const zone = { type: 'rect', x: 0, y: 0, w: 100, h: 100 };
const tavern = { name: 'Taberna', color: '#aa0000', shape: zone };

function setup() {
  const role = createRole('R');
  const map = addMap(role, 'Ciudad');
  return { role, map, layer: contentOf(role, map.id).layers[0] };
}

const journalled = (role, fn) => {
  const journal = createJournal();
  recordInto(journal, () => fn(role));
  return () => revert(role, journal.entries);
};

describe('maps of a role', () => {
  it('a new role has none', () => {
    const role = createRole('R');
    expect([role.maps, role.images, role.mapViews, role.spots, role.groups]).toEqual([[], {}, {}, {}, []]);
  });

  it('adds a map to every scene with one layer', () => {
    const role = createRole('R');
    newScene(role);
    const map = addMap(role, ' Ciudad ');
    expect(role.maps).toEqual([{ id: map.id, name: 'Ciudad' }]);
    expect(contentOf(role, map.id).layers).toMatchObject([{ name: 'Capa 1', imageId: null, places: [] }]);
    expect(role.scenes[0].maps[map.id]).toBe(role.scenes[1].maps[map.id]);
  });

  it('renames and deletes a map in every scene', () => {
    const { role, map } = setup();
    newScene(role);
    renameMap(role, map.id, 'Casa');
    expect(role.maps[0].name).toBe('Casa');
    deleteMap(role, map.id);
    expect(role.maps).toEqual([]);
    expect(role.scenes.map((s) => s.maps)).toEqual([{}, {}]);
  });

  it('refuses empty names, bad shapes and unknown ids', () => {
    const { role, map, layer } = setup();
    expect(() => addMap(role, '  ')).toThrow(RoleError);
    expect(() => renameLayer(role, map.id, layer.id, '')).toThrow(RoleError);
    expect(() => addPlace(role, map.id, layer.id, { ...tavern, name: ' ' })).toThrow(RoleError);
    expect(() => addPlace(role, map.id, layer.id, { ...tavern, shape: { type: 'circle', x: 0, y: 0, r: 0 } })).toThrow(RoleError);
    expect(() => addPlace(role, map.id, 'nope', tavern)).toThrow(RoleError);
    expect(() => contentOf(role, 'nope')).toThrow(RoleError);
    expect(() => setBackground(role, map.id, layer.id, 'nope')).toThrow(RoleError);
  });
});

describe('layers and places', () => {
  it('a change belongs only to the scene on screen', () => {
    const { role, map, layer } = setup();
    newScene(role);
    const shared = contentOf(role, map.id);
    const pub = addPlace(role, map.id, layer.id, tavern);
    expect(role.scenes[0].maps[map.id]).toBe(shared);
    expect(shared.layers[0].places).toEqual([]);
    expect(contentOf(role, map.id).id).not.toBe(shared.id);
    expect(contentOf(role, map.id).layers[0].places).toEqual([{ ...tavern, id: pub.id }]);
  });

  it('remembers what was deleted', () => {
    const { role, map, layer } = setup();
    const pub = addPlace(role, map.id, layer.id, tavern);
    removePlace(role, map.id, layer.id, pub.id);
    expect(contentOf(role, map.id).deleted).toContain(pub.id);
    const cellar = addLayer(role, map.id, 'Sótano');
    deleteLayer(role, map.id, cellar.id);
    expect(contentOf(role, map.id).deleted).toContain(cellar.id);
  });

  it('keeps at least one layer and can reorder them', () => {
    const { role, map, layer } = setup();
    expect(() => deleteLayer(role, map.id, layer.id)).toThrow('No se puede borrar la única capa del mapa.');
    const cellar = addLayer(role, map.id, 'Sótano');
    moveLayer(role, map.id, cellar.id, 0);
    expect(contentOf(role, map.id).layers.map((l) => l.name)).toEqual(['Sótano', 'Capa 1']);
  });

  it('updates a place and sets a background', () => {
    const { role, map, layer } = setup();
    const pub = addPlace(role, map.id, layer.id, tavern);
    updatePlace(role, map.id, layer.id, pub.id, { name: 'Posada', color: '#00F' });
    expect(contentOf(role, map.id).layers[0].places[0]).toMatchObject({ name: 'Posada', color: '#0000ff', shape: zone });
    const image = addImage(role, { dataUrl: 'data:image/png;base64,AAAA', width: 4, height: 2 });
    setBackground(role, map.id, layer.id, image);
    expect(contentOf(role, map.id).layers[0].imageId).toBe(image);
    setBackground(role, map.id, layer.id, null);
    expect(contentOf(role, map.id).layers[0].imageId).toBeNull();
    expect(role.images[image]).toBeDefined();
  });

  it('is undone exactly, also across a rename of the scene', () => {
    const { role, map, layer } = setup();
    newScene(role);
    showScene(role, role.scenes[0].id);
    const before = structuredClone(role);
    const undoPlace = journalled(role, () => addPlace(role, map.id, layer.id, tavern));
    const undoRename = journalled(role, () => renameScene(role, role.sceneId, { name: 'Noche' }));
    const undoLayer = journalled(role, () => addLayer(role, map.id, 'Sótano'));
    const undoMap = journalled(role, () => deleteMap(role, map.id));
    undoMap();
    undoLayer();
    undoRename();
    undoPlace();
    expect(role).toEqual(before);
  });

  it('keeps view settings apart from edits', () => {
    const { role, map } = setup();
    setMapView(role, map.id, { showAll: true });
    expect(role.mapViews[map.id]).toEqual({ activeLayerId: null, layers: {}, opacity: {}, hidden: [], showAll: true, always: [] });
  });
});

describe('background budget and active layer', () => {
  it('refuses a background that takes the list over 300 MB, changing nothing', () => {
    const { role, map, layer } = setup();
    const big = () => addImage(role, { dataUrl: `data:image/png;base64,${'A'.repeat(160 * 1024 * 1024)}`, width: 1, height: 1 });
    const cellar = addLayer(role, map.id, 'Sótano');
    const first = big();
    setBackground(role, map.id, layer.id, first);
    const second = big();
    const undo = createJournal();
    expect(() => recordInto(undo, () => setBackground(role, map.id, cellar.id, second))).toThrow('Los fondos de la lista superan los 300 MB.');
    revert(role, undo.entries);
    expect(contentOf(role, map.id).layers[1].imageId).toBeNull();
    setBackground(role, map.id, layer.id, second); // replacing frees the old one
    expect(contentOf(role, map.id).layers[0].imageId).toBe(second);
  });

  it('works on the first layer until another one is chosen', () => {
    const { role, map, layer } = setup();
    const cellar = addLayer(role, map.id, 'Sótano');
    expect(activeLayerOf(role, map.id).id).toBe(layer.id);
    setMapView(role, map.id, { activeLayerId: cellar.id });
    expect(activeLayerOf(role, map.id).id).toBe(cellar.id);
    deleteLayer(role, map.id, cellar.id);
    expect(activeLayerOf(role, map.id).id).toBe(layer.id);
  });
});

describe('edits that change nothing', () => {
  it('add no undo step, and a color that is not one keeps the old', async () => {
    const { createStore } = await import('../src/model/store.js');
    const placement = await import('../src/model/placement.js');
    const model = await import('../src/model/maps.js');
    const role = createRole('r');
    const ana = (await import('../src/model/role.js')).addCharacter(role, { name: 'Ana' }).id;
    const mapId = model.addMap(role, 'Ciudad').id;
    const layerId = model.contentOf(role, mapId).layers[0].id;
    const shape = { type: 'pin', x: 1, y: 1 };
    const place = model.addPlace(role, mapId, layerId, { name: 'Pozo', color: '#aa0000', shape });
    placement.placeCharacter(role, ana, { mapId, layerId, x: 500, y: 500 });
    const group = placement.createGroup(role, 'G', ana);
    const store = createStore({ roles: [role], activeId: role.id });

    store.commit((r) => model.renameMap(r, mapId, 'Ciudad'), { ifChanged: true });
    store.commit((r) => model.renameLayer(r, mapId, layerId, 'Capa 1'), { ifChanged: true });
    store.commit((r) => model.moveLayer(r, mapId, layerId, 0), { ifChanged: true });
    store.commit((r) => model.setBackground(r, mapId, layerId, null), { ifChanged: true });
    store.commit((r) => model.updatePlace(r, mapId, layerId, place.id, { name: 'Pozo', color: 'no', shape }), { ifChanged: true });
    store.commit((r) => placement.moveGroup(r, group.id, { layerId, x: 500, y: 500 }), { ifChanged: true });
    store.commit((r) => placement.renameGroup(r, group.id, 'G'), { ifChanged: true });
    expect(store.canUndo()).toBe(false);
    expect(model.contentOf(store.activeRole(), mapId).layers[0].places[0].color).toBe('#aa0000');
  });
});

describe('order of the maps', () => {
  const names = (role) => role.maps.map((m) => m.name);

  it('moves a map within the list, and undo brings the order back', () => {
    const { role, map } = setup();
    addMap(role, 'Cueva');
    addMap(role, 'Torre');
    const undo = journalled(role, (r) => moveMap(r, map.id, 2));
    expect(names(role)).toEqual(['Cueva', 'Torre', 'Ciudad']);
    undo();
    expect(names(role)).toEqual(['Ciudad', 'Cueva', 'Torre']);
  });

  it('keeps the position inside the list and refuses an unknown map', () => {
    const { role, map } = setup();
    addMap(role, 'Cueva');
    moveMap(role, map.id, 99);
    expect(names(role)).toEqual(['Cueva', 'Ciudad']);
    moveMap(role, map.id, -5);
    expect(names(role)).toEqual(['Ciudad', 'Cueva']);
    expect(() => moveMap(role, 'nope', 0)).toThrow(RoleError);
  });

  it('adds no undo step when the map stays where it was', () => {
    const { role, map } = setup();
    const journal = createJournal();
    recordInto(journal, () => moveMap(role, map.id, 0));
    expect(journal.entries).toHaveLength(0);
  });
});
