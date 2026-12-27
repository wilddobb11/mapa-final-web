// Where characters stand on the maps, and what follows when a place moves.
import { describe, it, expect } from 'vitest';
import { createRole, addCharacter, removeCharacter, RoleError } from '../src/model/role.js';
import { newScene, showScene } from '../src/model/timeline.js';
import { createJournal, recordInto, revert } from '../src/model/journal.js';
import { addMap, contentOf, addLayer, deleteLayer, deleteMap, addPlace } from '../src/model/maps.js';
import {
  placeCharacter, unplaceCharacter, locationOf, zoneOccupants, createGroup, addToGroup,
  removeFromGroup, moveGroup, renameGroup, placedOn, pointIn, standingOn,
} from '../src/model/placement.js';
import { contains } from '../src/map/geometry.js';

function setup() {
  const role = createRole('R');
  const ana = addCharacter(role, { name: 'Ana' }).id;
  const beto = addCharacter(role, { name: 'Beto' }).id;
  const mapId = addMap(role, 'Ciudad').id;
  const layerId = contentOf(role, mapId).layers[0].id;
  const zone = addPlace(role, mapId, layerId, { name: 'Taberna', color: '#aa0000', shape: { type: 'rect', x: 0, y: 0, w: 100, h: 100 } });
  const put = (id, x, y) => placeCharacter(role, id, { mapId, layerId, x, y });
  return { role, ana, beto, mapId, layerId, zone, put };
}

describe('placing characters', () => {
  it('takes the next free cell of a zone, and keeps the point outside one', () => {
    const { role, ana, beto, put } = setup();
    put(ana, 80, 80);
    put(beto, 80, 80);
    expect(role.spots[ana]).toMatchObject({ x: 25, y: 25 });
    expect(role.spots[beto]).toMatchObject({ x: 75, y: 25 });
    put(ana, 500, 600);
    expect(role.spots[ana]).toMatchObject({ x: 500, y: 600 });
  });

  it('keeps the point when the zone is full', () => {
    const { role, ana, mapId, layerId, zone, put } = setup();
    for (let i = 0; i < 4; i++) put(addCharacter(role, { name: `P${i}` }).id, 50, 50);
    put(ana, 60, 60);
    expect(role.spots[ana]).toMatchObject({ x: 60, y: 60 });
    expect(zoneOccupants(role, mapId, layerId).get(zone.id)).toHaveLength(5);
  });

  it('knows where each one is, and can take them off', () => {
    const { role, ana, beto, mapId, layerId, put } = setup();
    put(ana, 10, 10);
    put(beto, 900, 900);
    expect(locationOf(role, ana)).toMatchObject({ mapId, layerId, place: { name: 'Taberna' } });
    expect(locationOf(role, beto).place).toBeNull();
    unplaceCharacter(role, ana);
    expect(locationOf(role, ana)).toBeNull();
  });

  it('refuses unknown characters, layers and points', () => {
    const { role, ana, mapId, put } = setup();
    expect(() => put('nobody', 0, 0)).toThrow(RoleError);
    expect(() => placeCharacter(role, ana, { mapId, layerId: 'nope', x: 0, y: 0 })).toThrow(RoleError);
    expect(() => put(ana, NaN, 0)).toThrow(RoleError);
  });

  it('belongs to the scene', () => {
    const { role, ana, put } = setup();
    put(ana, 500, 500);
    newScene(role);
    put(ana, 900, 900);
    showScene(role, role.scenes[0].id);
    expect(role.spots[ana]).toMatchObject({ x: 500, y: 500 });
  });
});

describe('groups', () => {
  it('stands for its members, one place per character', () => {
    const { role, ana, beto, layerId, put } = setup();
    put(ana, 500, 500);
    const group = createGroup(role, ' Guardias ', ana);
    put(beto, 700, 700);
    addToGroup(role, group.id, beto);
    expect(role.spots).toEqual({});
    expect(role.groups).toMatchObject([{ name: 'Guardias', x: 500, y: 500, members: [ana, beto] }]);
    moveGroup(role, group.id, { layerId, x: 800, y: 900 });
    renameGroup(role, group.id, 'Ronda');
    expect(role.groups[0]).toMatchObject({ name: 'Ronda', x: 800, y: 900 });
    removeFromGroup(role, group.id, beto);
    expect(role.spots[beto]).toMatchObject({ x: 850, y: 900 });
    put(ana, 1000, 1000);
    expect(role.groups).toEqual([]);
  });

  it('cannot start from a character that is nowhere', () => {
    const { role, ana } = setup();
    expect(() => createGroup(role, 'G', ana)).toThrow(RoleError);
  });
});

describe('deletions', () => {
  it('a deleted character leaves every scene, and undo brings it back', () => {
    const { role, ana, beto, put } = setup();
    put(ana, 500, 500);
    put(beto, 700, 700);
    createGroup(role, 'G', ana);
    newScene(role);
    const before = structuredClone(role);
    const journal = createJournal();
    recordInto(journal, () => removeCharacter(role, ana));
    expect(role.groups).toEqual([]);
    expect(role.scenes.every((s) => s.groups.length === 0 && s.spots[beto])).toBe(true);
    revert(role, journal.entries);
    expect(role).toEqual(before);
  });

  it('deleting a layer unplaces those on it in this scene only', () => {
    const { role, ana, mapId, layerId, put } = setup();
    put(ana, 500, 500);
    newScene(role);
    addLayer(role, mapId, 'Sótano');
    expect(placedOn(role, role.sceneId, mapId, layerId)).toBe(1);
    deleteLayer(role, mapId, layerId);
    expect(role.spots).toEqual({});
    expect(role.scenes[0].spots[ana]).toBeDefined();
  });

  it('deleting a map unplaces in every scene', () => {
    const { role, ana, mapId, put } = setup();
    put(ana, 500, 500);
    createGroup(role, 'G', ana);
    newScene(role);
    deleteMap(role, mapId);
    expect(role.scenes.every((s) => s.groups.length === 0 && Object.keys(s.spots).length === 0)).toBe(true);
  });
});

describe('zones with places inside', () => {
  it('a drop in the outer zone never lands in a place nested in it or on a pin', () => {
    const { role, ana, beto, mapId, layerId, put } = setup();
    const city = addPlace(role, mapId, layerId, { name: 'Ciudad', color: '#000000', shape: { type: 'rect', x: 0, y: 0, w: 1000, h: 1000 } });
    addPlace(role, mapId, layerId, { name: 'Pozo', color: '#000000', shape: { type: 'pin', x: 125, y: 25 } });
    put(ana, 500, 500);
    expect(locationOf(role, ana).place.id).toBe(city.id);
    const group = createGroup(role, 'G', ana);
    moveGroup(role, group.id, { layerId, x: 600, y: 600 });
    expect(locationOf(role, ana).place.id).toBe(city.id);
    put(beto, 500, 500);
    expect(locationOf(role, beto).place.id).toBe(city.id);
  });
});

describe('positions stay loadable', () => {
  it('refuses or limits points beyond the file limit', () => {
    const { role, ana, mapId, layerId, put } = setup();
    expect(() => put(ana, 2e6, 0)).toThrow(RoleError);
    put(ana, 1e6, 1e6);
    createGroup(role, 'G', ana);
    removeFromGroup(role, role.groups[0].id, ana);
    addPlace(role, mapId, layerId, { name: 'Borde', color: '#000000', shape: { type: 'rect', x: 999990, y: 0, w: 1000, h: 50 } });
    const beto = addCharacter(role, { name: 'Caro' }).id;
    put(beto, 999995, 25);
    for (const spot of Object.values(role.spots)) expect(Math.max(Math.abs(spot.x), Math.abs(spot.y))).toBeLessThanOrEqual(1e6);
  });
});

describe('narrow places and whole maps', () => {
  it('puts a character inside a place too thin for a grid cell', () => {
    const role = createRole('r');
    const mapId = addMap(role, 'Ciudad').id;
    const layerId = contentOf(role, mapId).layers[0].id;
    const shape = { type: 'polygon', points: [[0, 0], [400, 0], [400, 24], [24, 24], [24, 400], [0, 400]] };
    const place = addPlace(role, mapId, layerId, { name: 'Pasillo', color: '#000000', shape });
    const { x, y } = pointIn(role, { mapId, layerId, placeId: place.id });
    expect(contains(shape, [x, y])).toBe(true);
  });

  it('counts the characters that stand on a map in any scene, once each', () => {
    const role = createRole('r');
    const [a, b] = ['Ana', 'Beto'].map((name) => addCharacter(role, { name }).id);
    const mapId = addMap(role, 'Ciudad').id;
    const layerId = contentOf(role, mapId).layers[0].id;
    placeCharacter(role, a, { mapId, layerId, x: 0, y: 0 });
    newScene(role);
    createGroup(role, 'G', a);
    placeCharacter(role, b, { mapId, layerId, x: 90, y: 0 });
    expect(standingOn(role, mapId)).toBe(2);
    expect(standingOn(role, 'other')).toBe(0);
  });
});
