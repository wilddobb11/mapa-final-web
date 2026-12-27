// Missions: requirements, who meets them, closing, reopening and their marks.
import { describe, it, expect } from 'vitest';
import { createRole, addCharacter, removeCharacter, RoleError } from '../src/model/role.js';
import { newScene, showScene, deleteScene } from '../src/model/timeline.js';
import { createStore } from '../src/model/store.js';
import { createJournal, recordInto, revert } from '../src/model/journal.js';
import { addMap, contentOf, addLayer, addPlace, updatePlace, removePlace, renameMap, deleteMap, setMapView } from '../src/model/maps.js';
import { placeCharacter, createGroup } from '../src/model/placement.js';
import {
  addMission, updateMission, deleteMission, closeMission, setMissionNote, reopenMission, missionSite, presentAt, meets, propertyKeys, isKnownKey,
} from '../src/model/missions.js';
import { addAttribute, addCategory, assign, removeAttribute, withAttributes } from '../src/model/attributes.js';

const rect = { type: 'rect', x: 0, y: 0, w: 200, h: 200 };

// "Bodega" with a pin inside it; Ana in the zone, Beto on the pin, Caro outside.
function setup() {
  const role = createRole('R');
  const add = (name, properties = []) => addCharacter(role, { name, properties });
  const ana = add('Ana', [{ key: 'Fuerza', value: '4' }]);
  const beto = add('Beto', [{ key: 'fuerza', value: '2' }]);
  const caro = add('Caro');
  const mapId = addMap(role, 'Ciudad').id;
  const layerId = contentOf(role, mapId).layers[0].id;
  const zone = addPlace(role, mapId, layerId, { name: 'Bodega', color: '#aa0000', shape: rect });
  addPlace(role, mapId, layerId, { name: 'Barril', color: '#aa0000', shape: { type: 'pin', x: 100, y: 100 } });
  const put = (c, x, y, layer = layerId) => placeCharacter(role, c.id, { mapId, layerId: layer, x, y });
  put(ana, 25, 25);
  put(beto, 100, 100);
  put(caro, 900, 900);
  const fields = { name: 'Rescate', description: '', mapId, placeId: zone.id, requirements: [] };
  return { role, ana, beto, caro, mapId, layerId, zone, fields, put };
}

const withProps = (...list) => ({ properties: list.map(([key, value]) => ({ key, value })) });
const min = (value) => ({ key: 'Fuerza', op: 'min', value });

describe('requirements', () => {
  it('reads names and text ignoring case and spaces', () => {
    const { ana, beto } = setup();
    expect(meets(ana, { key: 'FUERZA ', op: 'min', value: '3' })).toBe(true);
    expect(meets(beto, min('3'))).toBe(false);
    expect(meets(withProps(['Tribu', 'fianna ']), { key: 'tribu', op: 'equals', value: 'Fianna' })).toBe(true);
    expect(meets(withProps(), min('1'))).toBe(false);
  });

  it('reads numbers, not text, and any repetition that meets counts', () => {
    expect(meets(withProps(['Fuerza', ' 4,5 ']), min('4'))).toBe(true);
    expect(meets(withProps(['Fuerza', 'alto']), min('4'))).toBe(false);
    expect(meets(withProps(['Fuerza', '']), min('-1'))).toBe(false);
    expect(meets(withProps(['Fuerza', '1'], ['Fuerza', '5']), min('4'))).toBe(true);
  });

  it('reads a dot before three digits as a thousands separator', () => {
    const has = (value, wanted) => meets(withProps(['Fuerza', value]), min(wanted));
    expect(has('500', '1.000')).toBe(false);
    expect(has('2', '1.000')).toBe(false);
    expect(has('1.500', '100')).toBe(true);
    expect(has('1.500,5', '1')).toBe(true);
    expect(has('1.000.000', '999999')).toBe(true);
    expect(has('1.5', '2')).toBe(false); // any other dot is still a decimal mark
    expect(has('0.125', '1')).toBe(false);
  });

  it('compares two numbers by value for "igual a"', () => {
    const equals = (value, wanted) => meets(withProps(['Fuerza', value]), { key: 'Fuerza', op: 'equals', value: wanted });
    expect(equals('1,5', '1.5')).toBe(true);
    expect(equals('1000', '1.000')).toBe(true);
    expect(equals('1', '1.000')).toBe(false);
    expect(equals('alto', 'Alto ')).toBe(true);
    expect(equals('alto', 'bajo')).toBe(false);
    // Too long to hold as a number: told apart as text.
    expect(equals('12345678901234567890', '12345678901234567891')).toBe(false);
  });

  it('lists the property names of the list once', () => {
    expect(propertyKeys(setup().role)).toEqual(['Fuerza']);
  });
});

describe('missions', () => {
  it('keeps what was asked, trimmed, with the names of its place and map', () => {
    const { role, fields } = setup();
    const mission = addMission(role, { ...fields, name: ' Rescate ', requirements: [{ key: ' Fuerza ', op: 'min', value: ' 3 ' }] });
    expect(mission).toMatchObject({
      name: 'Rescate', mapName: 'Ciudad', placeName: 'Bodega', status: 'pending', note: '', participants: [],
      requirements: [{ key: 'Fuerza', op: 'min', value: '3' }],
    });
    expect(role.missions).toEqual([mission]);
  });

  it('refuses a mission without a name, a place or a usable requirement', () => {
    const { role, fields } = setup();
    const refuse = (patch, message) => expect(() => addMission(role, { ...fields, ...patch })).toThrow(new RoleError(message));
    refuse({ name: '  ' }, 'El nombre de la misión no puede estar vacío.');
    refuse({ placeId: 'nada' }, 'Elige un lugar para la misión.');
    refuse({ requirements: [{ key: '', op: 'min', value: '1' }] }, 'Cada requisito necesita una propiedad y un valor.');
    refuse({ requirements: [{ key: 'Fuerza', op: 'equals', value: ' ' }] }, 'Cada requisito necesita una propiedad y un valor.');
    refuse({ requirements: [min('mucha')] }, '«al menos» necesita un número.');
    expect(() => deleteMission(role, 'nada')).toThrow('La misión no existe.');
    expect(role.missions).toEqual([]);
  });

  it('reads everyone inside the shape, nested places included', () => {
    const { role, ana, beto, fields } = setup();
    expect(presentAt(role, addMission(role, fields))).toEqual([ana.id, beto.id]);
  });

  it('counts group members and hidden characters, not those on another layer', () => {
    const { role, ana, beto, caro, mapId, fields, put } = setup();
    createGroup(role, 'G', ana.id);
    setMapView(role, mapId, { hidden: [beto.id] });
    put(caro, 50, 50, addLayer(role, mapId, 'Sótano').id);
    expect(presentAt(role, addMission(role, fields))).toEqual([ana.id, beto.id]);
  });

  it('closes keeping the names, and reopens keeping the note', () => {
    const { role, ana, fields } = setup();
    const { id } = addMission(role, fields);
    closeMission(role, id, 'done', ' bien ');
    removeCharacter(role, ana.id);
    expect(role.missions[0]).toMatchObject({ status: 'done', note: 'bien', participants: ['Ana', 'Beto'] });
    reopenMission(role, id);
    expect(role.missions[0]).toMatchObject({ status: 'pending', note: 'bien', participants: [] });
  });

  it('stays when its place or map is gone, and reads nobody', () => {
    const { role, mapId, layerId, zone, fields } = setup();
    const mission = addMission(role, fields);
    removePlace(role, mapId, layerId, zone.id);
    expect(missionSite(role, mission)).toEqual({ present: false, mapName: 'Ciudad', placeName: 'Bodega', layerId: null });
    expect(presentAt(role, mission)).toEqual([]);
    updateMission(role, mission.id, { ...fields, name: 'Otro nombre' });
    expect(role.missions[0].name).toBe('Otro nombre');
    deleteMap(role, mapId);
    expect(missionSite(role, role.missions[0])).toMatchObject({ present: false, mapName: 'Ciudad', placeName: 'Bodega' });
  });

  it('shows the latest name any scene has for a place gone from this one', () => {
    const { role, mapId, layerId, zone, fields } = setup();
    const mission = addMission(role, fields);
    const first = role.sceneId;
    updatePlace(role, mapId, layerId, zone.id, { name: 'Cava' });
    expect(missionSite(role, mission)).toEqual({ present: true, mapName: 'Ciudad', placeName: 'Cava', layerId });
    newScene(role);
    removePlace(role, mapId, layerId, zone.id);
    expect(missionSite(role, mission).placeName).toBe('Cava');
    showScene(role, first);
    expect(missionSite(role, mission).present).toBe(true);
  });

  it('is undone edit by edit', () => {
    const { role, fields } = setup();
    const undoable = (fn) => {
      const before = structuredClone(role.missions);
      const journal = createJournal();
      recordInto(journal, fn);
      expect(role.missions).not.toEqual(before);
      const after = role.missions;
      revert(role, journal.entries);
      expect(role.missions).toEqual(before);
      role.missions = after;
    };
    undoable(() => addMission(role, fields));
    const { id } = role.missions[0];
    undoable(() => updateMission(role, id, { ...fields, name: 'B' }));
    undoable(() => closeMission(role, id, 'failed', ''));
    undoable(() => reopenMission(role, id));
    undoable(() => deleteMission(role, id));
  });

  it('records nothing for an update that changes nothing', () => {
    const { role, fields } = setup();
    const { id } = addMission(role, fields);
    const journal = createJournal();
    recordInto(journal, () => updateMission(role, id, fields));
    expect(journal.entries).toEqual([]);
  });
});

// Edits made through the store, as the app makes them.
describe('names of a place or map that is gone', () => {
  function stored() {
    const { role, mapId, layerId, zone, fields } = setup();
    addMission(role, fields);
    const store = createStore({ roles: [role], activeId: role.id });
    const site = () => missionSite(store.activeRole(), store.activeRole().missions[0]);
    return { store, mapId, layerId, zone, site };
  }

  it('are the last they had, in a list with one scene', () => {
    const { store, mapId, layerId, zone, site } = stored();
    store.commit((r) => updatePlace(r, mapId, layerId, zone.id, { name: 'Almacén' }));
    store.commit((r) => renameMap(r, mapId, 'Villa'));
    store.commit((r) => removePlace(r, mapId, layerId, zone.id));
    expect(site()).toMatchObject({ present: false, mapName: 'Villa', placeName: 'Almacén' });
    store.commit((r) => deleteMap(r, mapId));
    expect(site()).toMatchObject({ mapName: 'Villa', placeName: 'Almacén' });
    store.undo();
    store.undo();
    expect(site()).toMatchObject({ present: true, mapName: 'Villa', placeName: 'Almacén' });
  });

  it('are kept when the last scene that had the place is deleted', () => {
    const { store, mapId, layerId, zone, site } = stored();
    const first = store.activeRole().sceneId;
    store.commit((r) => newScene(r));
    store.commit((r) => updatePlace(r, mapId, layerId, zone.id, { name: 'Cava' }));
    const second = store.activeRole().sceneId;
    store.showScene(first);
    store.commit((r) => removePlace(r, mapId, layerId, zone.id));
    store.commit((r) => deleteScene(r, second));
    expect(site()).toMatchObject({ present: false, placeName: 'Cava' });
  });

  it('adds no undo step to an edit that changes nothing', () => {
    const { store, mapId } = stored();
    store.commit((r) => renameMap(r, mapId, 'Ciudad'), { ifChanged: true });
    expect(store.canUndo()).toBe(false);
  });
});

describe('setMissionNote', () => {
  it('keeps the note, trimmed, and leaves the mission pending', () => {
    const { role, fields } = setup();
    const { id } = addMission(role, fields);
    setMissionNote(role, id, '  a medias ');
    expect(role.missions[0]).toMatchObject({ note: 'a medias', status: 'pending', participants: [] });
  });

  it('changes nothing when the note is the same', () => {
    const { role, fields } = setup();
    const { id } = addMission(role, fields);
    const before = role.missions;
    setMissionNote(role, id, ' ');
    expect(role.missions).toBe(before);
  });
});

describe('attributes in the requirements', () => {
  it('are read as properties, together with the free ones', () => {
    const { role, ana, beto } = setup();
    const { id } = addAttribute(role, 'Nacionalidad');
    assign(role, [ana.id], id, addCategory(role, id, 'Chileno').id);
    const wants = (c, key, op, value) => meets(withAttributes(role, c), { key, op, value });
    expect(wants(ana, 'nacionalidad', 'equals', 'chileno')).toBe(true);
    expect(wants(ana, 'nacionalidad', 'equals', 'venezolano')).toBe(false);
    expect(wants(beto, 'nacionalidad', 'equals', 'chileno')).toBe(false);
    expect(wants(ana, 'fuerza', 'min', '4')).toBe(true);
    expect(ana.properties).toHaveLength(1);
  });

  it('a category that is a number works with "al menos"', () => {
    const { role, ana } = setup();
    const { id } = addAttribute(role, 'rango');
    assign(role, [ana.id], id, addCategory(role, id, '3').id);
    expect(meets(withAttributes(role, ana), { key: 'rango', op: 'min', value: '2' })).toBe(true);
  });

  it('a closed mission stays as it was when its attribute is deleted; only the name is known to be gone', () => {
    const { role, ana, fields } = setup();
    const { id } = addAttribute(role, 'bando');
    assign(role, [ana.id], id, addCategory(role, id, 'norte').id);
    const mission = addMission(role, { ...fields, requirements: [{ key: 'Bando', op: 'equals', value: 'norte' }] });
    closeMission(role, mission.id, 'done', 'bien');
    const closed = structuredClone(role.missions[0]);
    expect([isKnownKey(role, 'BANDO '), isKnownKey(role, 'fuerza')]).toEqual([true, true]);
    removeAttribute(role, id);
    expect(role.missions[0]).toEqual(closed);
    expect(isKnownKey(role, 'Bando')).toBe(false);
  });

  it('are offered as names even with nobody in them, once each', () => {
    const { role } = setup();
    addAttribute(role, 'bando');
    addAttribute(role, 'FUERZA');
    expect(propertyKeys(role)).toEqual(['bando', 'FUERZA']);
  });
});
