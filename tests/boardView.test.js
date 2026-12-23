import { describe, it, expect } from 'vitest';
import { createRole, addCharacter, updateCharacter, setStatus } from '../src/model/role.js';
import { placeCharacter, placeInto, locationOf, createGroup, addToGroup } from '../src/model/placement.js';
import { addMap, contentOf, addLayer, addPlace, setMapView } from '../src/model/maps.js';
import { buildBoard, matchSequence } from '../src/model/boardView.js';

function setup() {
  const role = createRole('R');
  const mapId = addMap(role, 'Ciudad').id;
  const [streets] = contentOf(role, mapId).layers;
  const cellar = addLayer(role, mapId, 'Sótano');
  addPlace(role, mapId, streets.id, { name: 'Pozo', color: '#000000', shape: { type: 'pin', x: 1, y: 1 } });
  return { role, mapId, streets, cellar };
}

describe('buildBoard', () => {
  it('lists the layers in order with their places, opaque by default', () => {
    const { role, mapId } = setup();
    const board = buildBoard(role, mapId);
    expect(board.layers.map((l) => [l.name, l.opacity, l.places.length])).toEqual([['Capa 1', 1, 1], ['Sótano', 1, 0]]);
    expect([board.nodes, board.counters, board.groups, board.edges]).toEqual([[], [], [], []]);
  });

  it('leaves hidden layers out and fades the faded ones', () => {
    const { role, mapId, streets, cellar } = setup();
    setMapView(role, mapId, { layers: { [streets.id]: 'hidden', [cellar.id]: 'faded' } });
    expect(buildBoard(role, mapId).layers.map((l) => [l.name, l.opacity])).toEqual([['Sótano', 0.35]]);
  });

  it('is empty for a map that does not exist', () => {
    const { role } = setup();
    expect(buildBoard(role, 'nope').layers).toEqual([]);
    expect(buildBoard(role, null).layers).toEqual([]);
  });
});

describe('characters on a map', () => {
  function crowd(count) {
    const { role, mapId, streets, cellar } = setup();
    const room = addPlace(role, mapId, streets.id, { name: 'Sala', color: '#000000', shape: { type: 'rect', x: 100, y: 100, w: 100, h: 100 } });
    const ids = Array.from({ length: count }, (_, i) => addCharacter(role, { name: `P${i}` }).id);
    for (const id of ids) placeCharacter(role, id, { mapId, layerId: streets.id, x: 150, y: 150 });
    return { role, mapId, streets, cellar, room, ids };
  }

  it('draws each one with name, color, position and layer', () => {
    const { role, mapId, streets, ids } = crowd(1);
    const [node] = buildBoard(role, mapId).nodes;
    expect(node).toEqual({ id: ids[0], name: 'P0', color: role.characters[0].color, x: 125, y: 125, r: 20, layerId: streets.id, opacity: 1 });
  });

  it('replaces the circles of a zone with a counter only when they do not fit', () => {
    expect(buildBoard(crowd(4).role, crowd(4).mapId).counters).toEqual([]);
    const { role, mapId, room, ids } = crowd(5);
    const board = buildBoard(role, mapId);
    expect(board.nodes).toEqual([]);
    expect(board.counters).toEqual([{ placeId: room.id, layerId: expect.any(String), name: 'Sala', x: 150, y: 150, ids, opacity: 1 }]);
  });

  it('leaves out hidden characters and layers, but not those unchecked in the list', () => {
    const { role, mapId, streets, ids } = crowd(2);
    updateCharacter(role, ids[0], { visible: false });
    setMapView(role, mapId, { hidden: [ids[1]] });
    expect(buildBoard(role, mapId).nodes.map((n) => n.id)).toEqual([ids[0]]);
    setMapView(role, mapId, { layers: { [streets.id]: 'hidden' } });
    expect(buildBoard(role, mapId).nodes).toEqual([]);
  });

  it('carries the statuses of the scene', () => {
    const { role, mapId, ids } = crowd(1);
    const dead = role.statusDefs.find((d) => d.id === 'dead') ?? role.statusDefs[0];
    setStatus(role, ids[0], dead.id, true);
    expect(buildBoard(role, mapId).nodes[0].statuses.map((s) => s.id)).toEqual([dead.id]);
  });
});

describe('placeInto', () => {
  it('puts a character inside the chosen place, not in one nested at its centre', () => {
    const { role, mapId, streets } = setup();
    const add = (name, shape) => addPlace(role, mapId, streets.id, { name, color: '#000000', shape });
    const hall = add('Salón', { type: 'rect', x: 0, y: 0, w: 600, h: 600 });
    add('Mesa', { type: 'rect', x: 250, y: 250, w: 100, h: 100 });
    const well = add('Brocal', { type: 'pin', x: 900, y: 900 });
    const id = addCharacter(role, { name: 'Ana' }).id;
    for (const place of [hall, well]) {
      placeInto(role, id, { mapId, layerId: streets.id, placeId: place.id });
      expect(locationOf(role, id).place.name).toBe(place.name);
    }
    placeInto(role, id, { mapId, layerId: streets.id, placeId: null, x: 2000, y: 2000 });
    expect(locationOf(role, id)).toEqual({ mapId, layerId: streets.id, place: null });
  });
});

describe('matchSequence', () => {
  it('goes by map, then layer, then the order of the list, group members included', () => {
    const { role, mapId, streets, cellar } = setup();
    const home = addMap(role, 'Casa').id;
    const [floor] = contentOf(role, home).layers;
    const [a, b, c, d] = ['A', 'B', 'C', 'D'].map((name) => addCharacter(role, { name }).id);
    addCharacter(role, { name: 'Sin colocar' });
    placeCharacter(role, a, { mapId: home, layerId: floor.id, x: 0, y: 0 });
    placeCharacter(role, b, { mapId, layerId: cellar.id, x: 0, y: 0 });
    placeCharacter(role, d, { mapId, layerId: streets.id, x: 0, y: 0 });
    const group = createGroup(role, 'G', d);
    addToGroup(role, group.id, c);
    expect(matchSequence(role)).toEqual([
      { id: c, mapId, layerId: streets.id },
      { id: d, mapId, layerId: streets.id },
      { id: b, mapId, layerId: cellar.id },
      { id: a, mapId: home, layerId: floor.id },
    ]);
  });
});
