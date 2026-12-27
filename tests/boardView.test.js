// What a physical map draws: layers, places, characters, counters of full zones, groups and lines, and the area to export.
import { describe, it, expect } from 'vitest';
import { createRole, addCharacter, updateCharacter, setStatus, setRelation } from '../src/model/role.js';
import { placeCharacter, placeInto, locationOf, createGroup, addToGroup, removeFromGroup } from '../src/model/placement.js';
import { addMap, contentOf, addLayer, addPlace, setMapView } from '../src/model/maps.js';
import { buildBoard, boardEdges, boardScale, exportArea, matchSequence, missionMarks, markCentre, MARK_RADIUS } from '../src/model/boardView.js';
import { addMission, closeMission } from '../src/model/missions.js';
import { addAttribute, addCategory, assign, setColorBy } from '../src/model/attributes.js';
import { newScene } from '../src/model/timeline.js';
import { removePlace } from '../src/model/maps.js';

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

  it('leaves hidden layers out and draws each with its opacity', () => {
    const { role, mapId, streets, cellar } = setup();
    setMapView(role, mapId, { layers: { [streets.id]: 'hidden' }, opacity: { [cellar.id]: 0.35 } });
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

  it('colors by the chosen attribute, for players too; null without category', () => {
    const { role, mapId, ids } = crowd(3);
    const { id } = addAttribute(role, 'bando');
    assign(role, [ids[0], ids[2]], id, addCategory(role, id, 'norte', '#ff0000').id);
    setStatus(role, ids[2], 'muerto', true);
    const own = role.characters.map((c) => c.color);
    const colors = (options) => buildBoard(role, mapId, options).nodes.map((n) => n.color);
    expect(colors()).toEqual(own);
    setColorBy(role, id);
    expect(colors()).toEqual(['#ff0000', null, '#ff0000']);
    expect(colors({ players: true })).toEqual(['#ff0000', null, '#ff0000']);
    expect(buildBoard(role, mapId).nodes[2].dead).toBe(true);
  });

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
    expect(board.counters).toEqual([{ placeId: room.id, layerId: expect.any(String), name: 'Sala', label: 'Sala (5)', x: 150, y: 150, ids, opacity: 1 }]);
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

function cast() {
  const { role, mapId, streets } = setup();
  const [a, b, c, d] = ['A', 'B', 'C', 'D'].map((name) => addCharacter(role, { name }).id);
  for (const [i, id] of [a, b, c, d].entries()) placeCharacter(role, id, { mapId, layerId: streets.id, x: i * 200, y: 0 });
  for (const [from, to] of [[a, b], [b, c], [c, d]]) setRelation(role, from, to, { value: 3, type: '' });
  return { role, mapId, streets, a, b, c, d };
}

describe('boardScale', () => {
  // Two pairs far from each other, each on its own layer, all related.
  const far = () => {
    const { role, mapId, streets, cellar } = setup();
    const spots = [[streets, 0], [streets, 50], [cellar, 5000], [cellar, 5050]];
    const ids = spots.map(([layer, x], i) => {
      const { id } = addCharacter(role, { name: `P${i}` });
      placeCharacter(role, id, { mapId, layerId: layer.id, x, y: 0 });
      return id;
    });
    ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => setRelation(role, a, b, { value: 10, type: '' })));
    return { role, mapId, cellar };
  };
  const scale = (role, mapId) => boardScale(role, buildBoard(role, mapId).nodes);

  it('counts every line between the drawn characters, shown or not', () => {
    const { role, mapId } = far();
    expect(boardEdges(role, buildBoard(role, mapId).nodes, {})).toEqual([]);
    expect(scale(role, mapId)).toEqual({ near: 50, far: 5050 });
  });

  it('leaves out the characters of a hidden layer', () => {
    const { role, mapId, cellar } = far();
    setMapView(role, mapId, { layers: { [cellar.id]: 'hidden' } });
    expect(scale(role, mapId)).toEqual({ near: 50, far: 50 });
  });

  it('is null without lines', () => {
    const { role, mapId } = setup();
    expect(scale(role, mapId)).toBe(null);
  });
});

describe('boardEdges', () => {
  const pairs = (role, mapId, options) =>
    boardEdges(role, buildBoard(role, mapId).nodes, options).map((e) => [e.a.name, e.b.name].sort().join(''));

  it('draws no line until something asks for it', () => {
    const { role, mapId } = cast();
    expect(pairs(role, mapId, {})).toEqual([]);
  });

  it('draws the lines of the selected character only, or of those marked to show always', () => {
    const { role, mapId, a, b } = cast();
    expect(pairs(role, mapId, { selectedId: b, always: [a], showAll: true })).toEqual(['AB', 'BC']);
    expect(pairs(role, mapId, { always: [a] })).toEqual(['AB']);
    expect(pairs(role, mapId, { showAll: true })).toEqual(['AB', 'BC', 'CD']);
  });

  it('has none for a character inside a group', () => {
    const { role, mapId, a } = cast();
    createGroup(role, 'G', a);
    expect(pairs(role, mapId, { showAll: true })).toEqual(['BC', 'CD']);
  });
});

describe('groups on a map', () => {
  it('stand for their members, leaving out the hidden ones', () => {
    const { role, mapId, streets, a, b, c } = cast();
    const group = createGroup(role, 'Guardias', a);
    addToGroup(role, group.id, b);
    addToGroup(role, group.id, c);
    setMapView(role, mapId, { hidden: [c] });
    const board = buildBoard(role, mapId);
    expect(board.groups).toEqual([{ id: group.id, name: 'Guardias', x: 0, y: 0, layerId: streets.id, opacity: 1, ids: [a, b], label: 'Guardias (2, 1 oculto)' }]);
    expect(board.nodes.map((n) => n.name)).toEqual(['D']);
    setMapView(role, mapId, { hidden: [a, b, c] });
    expect(buildBoard(role, mapId).groups).toEqual([]);
  });

  it('leaves those taken out side by side, not on one point', () => {
    const { role, a, b, c } = cast();
    const group = createGroup(role, 'G', a);
    addToGroup(role, group.id, b);
    addToGroup(role, group.id, c);
    removeFromGroup(role, group.id, b);
    removeFromGroup(role, group.id, c);
    expect(Math.hypot(role.spots[b].x - role.spots[c].x, role.spots[b].y - role.spots[c].y)).toBeGreaterThanOrEqual(40);
  });
});

describe('exportArea', () => {
  it('takes more places than a call takes arguments', () => {
    const places = Array.from({ length: 200000 }, (_, i) => ({ shape: { type: 'rect', x: i, y: 0, w: 1, h: 1 } }));
    const board = { layers: [{ places }], nodes: [], counters: [], groups: [] };
    expect(exportArea(board, {}).width).toBeGreaterThan(200000);
  });

  it('covers backgrounds, places and characters, with a margin', () => {
    const board = {
      layers: [{ imageId: 'i', places: [{ shape: { type: 'rect', x: 500, y: 100, w: 100, h: 50 } }] }],
      nodes: [{ x: -100, y: 0, r: 20 }],
      counters: [],
      groups: [{ x: 0, y: 900 }],
    };
    expect(exportArea(board, { i: { width: 400, height: 300 } })).toEqual({ x: -160, y: -60, width: 800, height: 1046 });
  });

  it('is nothing for an empty map', () => {
    expect(exportArea({ layers: [{ imageId: null, places: [] }], nodes: [], counters: [], groups: [] }, {})).toBeNull();
  });
});

describe('a full zone that holds a group', () => {
  it('shows a counter for those that no longer fit', async () => {
    const { createRole, addCharacter } = await import('../src/model/role.js');
    const { addMap, contentOf, addPlace } = await import('../src/model/maps.js');
    const { placeCharacter, createGroup } = await import('../src/model/placement.js');
    const role = createRole('r');
    const [a, b, c, d, e] = ['A', 'B', 'C', 'D', 'E'].map((name) => addCharacter(role, { name }).id);
    const mapId = addMap(role, 'Ciudad').id;
    const layerId = contentOf(role, mapId).layers[0].id;
    addPlace(role, mapId, layerId, { name: 'Sala', color: '#000000', shape: { type: 'rect', x: 0, y: 0, w: 100, h: 100 } });
    for (const id of [a, b]) placeCharacter(role, id, { mapId, layerId, x: 10, y: 10 });
    createGroup(role, 'G', a);
    for (const id of [c, d, e]) placeCharacter(role, id, { mapId, layerId, x: 10, y: 10 });
    const board = buildBoard(role, mapId);
    expect(board.counters.map((x) => x.ids.length)).toEqual([4]);
  });
});

describe('exportArea with long names', () => {
  it('holds the name of a place and of a counter whole', () => {
    const board = {
      layers: [{ imageId: null, places: [{ shape: { type: 'pin', x: 0, y: 0 }, half: 200 }] }],
      nodes: [],
      counters: [{ x: 0, y: 500, half: 300 }],
      groups: [],
    };
    const area = exportArea(board, {});
    expect([area.x, area.width]).toEqual([-340, 680]);
  });
});

describe('counts with hidden characters', () => {
  it('say how many are hidden, on the group and on the counter', async () => {
    const { createRole, addCharacter } = await import('../src/model/role.js');
    const { addMap, contentOf, addPlace, setMapView } = await import('../src/model/maps.js');
    const { placeCharacter, createGroup, addToGroup } = await import('../src/model/placement.js');
    const role = createRole('r');
    const ids = ['A', 'B', 'C', 'D', 'E', 'F', 'G', 'H', 'I'].map((name) => addCharacter(role, { name }).id);
    const mapId = addMap(role, 'Ciudad').id;
    const layerId = contentOf(role, mapId).layers[0].id;
    addPlace(role, mapId, layerId, { name: 'Sala', color: '#000000', shape: { type: 'rect', x: 0, y: 0, w: 100, h: 100 } });
    for (const id of ids.slice(0, 6)) placeCharacter(role, id, { mapId, layerId, x: 10, y: 10 });
    for (const id of ids.slice(6)) placeCharacter(role, id, { mapId, layerId, x: 900, y: 900 });
    const group = createGroup(role, 'Guardias', ids[6]);
    addToGroup(role, group.id, ids[7]);
    addToGroup(role, group.id, ids[8]);
    setMapView(role, mapId, { hidden: [ids[0], ids[6]] });
    const board = buildBoard(role, mapId);
    expect(board.counters.map((c) => c.label)).toEqual(['Sala (5, 1 oculto)']);
    expect(board.groups.map((g) => g.label)).toEqual(['Guardias (2, 1 oculto)']);
  });
});

describe('names of places and groups standing in a zone', () => {
  it('centres the room for a long place name on the place', () => {
    const board = { layers: [{ imageId: null, places: [{ shape: { type: 'rect', x: 500, y: 100, w: 100, h: 50 }, half: 200 }] }], nodes: [], counters: [], groups: [] };
    expect(exportArea(board, {})).toEqual({ x: 310, y: 60, width: 480, height: 130 });
  });

  // A room with two cells and two characters in it, plus a group of one wherever it is put.
  const room = (groupX) => {
    const { role, mapId, streets } = setup();
    const place = addPlace(role, mapId, streets.id, { name: 'Celda', color: '#000000', shape: { type: 'rect', x: 0, y: 0, w: 110, h: 60 } });
    const [a, b, c] = ['A', 'B', 'C'].map((name) => addCharacter(role, { name }).id);
    for (const id of [a, b]) placeInto(role, id, { mapId, layerId: streets.id, placeId: place.id, x: 0, y: 0 });
    placeCharacter(role, c, { mapId, layerId: streets.id, x: groupX, y: 30 });
    createGroup(role, 'G', c);
    return buildBoard(role, mapId);
  };

  it('counts the group as taking one of the cells, only when it stands there', () => {
    expect(room(55).counters.map((x) => x.ids.length)).toEqual([2]);
    expect(room(900).counters).toEqual([]);
  });
});

describe('missionMarks', () => {
  function pending() {
    const role = createRole('R');
    const mapId = addMap(role, 'Ciudad').id;
    const layerId = contentOf(role, mapId).layers[0].id;
    const add = (name, shape) => addPlace(role, mapId, layerId, { name, color: '#000000', shape }).id;
    const zone = add('Bodega', { type: 'rect', x: 0, y: 0, w: 200, h: 100 });
    const pin = add('Pozo', { type: 'pin', x: 500, y: 500 });
    const mission = (name, placeId) => addMission(role, { name, description: '', mapId, placeId, requirements: [] }).id;
    return { role, mapId, layerId, zone, pin, mission };
  }

  it('marks each place with pending missions once, at its top right corner', () => {
    const { role, mapId, layerId, zone, pin, mission } = pending();
    const [a, b, c] = [mission('A', zone), mission('B', zone), mission('C', pin)];
    expect(missionMarks(role, mapId)).toEqual([
      { placeId: zone, layerId, ids: [a, b], x: 200, y: 0, opacity: 1 },
      { placeId: pin, layerId, ids: [c], x: 500, y: 500, opacity: 1 },
    ]);
  });

  it('marks nothing closed, on a hidden layer or gone from the scene, and fades with its layer', () => {
    const { role, mapId, layerId, zone, pin, mission } = pending();
    closeMission(role, mission('A', zone), 'done', '');
    expect(missionMarks(role, mapId)).toEqual([]);
    mission('B', pin);
    setMapView(role, mapId, { opacity: { [layerId]: 0.35 } });
    expect(missionMarks(role, mapId)[0].opacity).toBe(0.35);
    setMapView(role, mapId, { layers: { [layerId]: 'hidden' } });
    expect(missionMarks(role, mapId)).toEqual([]);
    setMapView(role, mapId, { layers: {} });
    newScene(role);
    removePlace(role, mapId, layerId, pin);
    expect(missionMarks(role, mapId)).toEqual([]);
  });
});

describe('markCentre', () => {
  // The corner of a place is a handle grabbed within 10 px; a pin holds a node of radius 20 world units.
  it.each([0.02, 0.14, 0.55, 1, 1.5, 8])('leaves the corner handle and whoever stands on a pin free at scale %f', (scale) => {
    const view = { x: 7, y: -3, scale };
    const [x, y] = markCentre({ x: 100, y: 200 }, view);
    const clear = Math.hypot(x - (100 * scale + 7), y - (200 * scale - 3)) - MARK_RADIUS;
    expect(clear).toBeGreaterThan(10);
    expect(clear).toBeGreaterThanOrEqual(20 * scale);
  });
});
