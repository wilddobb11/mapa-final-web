// What the players see of a map, and undo in their view.
import { describe, it, expect } from 'vitest';
import { createRole, addCharacter, setStatus, setRelation } from '../src/model/role.js';
import { placeCharacter, createGroup, addToGroup, setSecret } from '../src/model/placement.js';
import { addMap, contentOf, addLayer, addPlace, updatePlace, setMapView } from '../src/model/maps.js';
import { addFog, coverAll } from '../src/model/fog.js';
import { buildBoard, boardEdges, exportArea } from '../src/model/boardView.js';
import { addMark, setFill } from '../src/model/drawing.js';
import { DEAD_ID } from '../src/model/timeline.js';

const rect = (x, y, w = 100, h = 100) => ({ type: 'rect', x, y, w, h });

// A map with two layers and a room of 100 x 100 at (100, 100), which holds four.
function setup() {
  const role = createRole('R');
  const mapId = addMap(role, 'M').id;
  const [lower] = contentOf(role, mapId).layers;
  const upper = addLayer(role, mapId, 'Arriba');
  const room = addPlace(role, mapId, lower.id, { name: 'Sala', color: '#000000', shape: rect(100, 100) });
  const put = (name, x, y, layerId = lower.id) => {
    const id = addCharacter(role, { name }).id;
    placeCharacter(role, id, { mapId, layerId, x, y });
    return id;
  };
  return { role, mapId, lower, upper, room, put };
}
const players = (role, mapId) => buildBoard(role, mapId, { players: true });
const names = (board) => board.nodes.map((n) => n.name);

describe('what players see of a board', () => {
  it('leaves out who stands under the fog of their layer or of one above', () => {
    const { role, mapId, lower, upper, put } = setup();
    put('Visto', 500, 500);
    put('Cubierto', 600, 500);
    put('BajoTecho', 700, 500);
    put('Arriba', 900, 500, upper.id);
    addFog(role, mapId, lower.id, true, rect(550, 450));
    addFog(role, mapId, upper.id, true, rect(650, 450));
    addFog(role, mapId, lower.id, true, rect(850, 450)); // under the upper one: it does not reach up
    expect(names(players(role, mapId))).toEqual(['Visto', 'Arriba']);
    expect(names(buildBoard(role, mapId))).toEqual(['Visto', 'Cubierto', 'BajoTecho', 'Arriba']);
  });

  it('lets a hidden layer put no fog', () => {
    const { role, mapId, upper, put } = setup();
    put('Visto', 500, 500);
    coverAll(role, mapId, upper.id);
    expect(names(players(role, mapId))).toEqual([]);
    setMapView(role, mapId, { layers: { [upper.id]: 'hidden' } });
    expect(names(players(role, mapId))).toEqual(['Visto']);
  });

  it('leaves out hidden characters, marked or hidden on the map', () => {
    const { role, mapId, put } = setup();
    put('Visto', 500, 500);
    const secret = put('Secreto', 600, 500);
    const off = put('Fuera', 700, 500);
    setSecret(role, secret, true);
    setMapView(role, mapId, { hidden: [off] });
    expect(names(players(role, mapId))).toEqual(['Visto']);
    expect(buildBoard(role, mapId).nodes.map((n) => [n.name, n.secret])).toEqual([['Visto', undefined], ['Secreto', true]]);
  });

  it('reads a hidden "Muerto" as alive', () => {
    const { role, mapId, put } = setup();
    const id = put('Ana', 500, 500);
    setStatus(role, id, DEAD_ID, true);
    setSecret(role, id, true, DEAD_ID);
    const [seen] = players(role, mapId).nodes;
    expect([seen.statuses, seen.dead]).toEqual([undefined, undefined]);
    const [own] = buildBoard(role, mapId).nodes;
    expect([own.dead, own.statuses[0].secret]).toEqual([true, true]);
  });

  it('does not list a hidden place, but keeps who is in it', () => {
    const { role, mapId, lower, room, put } = setup();
    put('Ana', 150, 150);
    updatePlace(role, mapId, lower.id, room.id, { secret: true });
    const board = players(role, mapId);
    expect(board.layers[0].places).toEqual([]);
    expect(names(board)).toEqual(['Ana']);
  });

  it('decides a counter by all, counts the seen and needs its own point uncovered', () => {
    const { role, mapId, lower, room, put } = setup();
    const ids = Array.from({ length: 5 }, (_, i) => put(`P${i}`, 120, 180));
    setSecret(role, ids[0], true);
    const [counter] = players(role, mapId).counters;
    expect([counter.label, counter.ids.length]).toEqual(['Sala (4)', 4]);
    updatePlace(role, mapId, lower.id, room.id, { secret: true });
    expect(players(role, mapId).counters.map((c) => [c.label, c.name])).toEqual([['(4)', '']]);
    addFog(role, mapId, lower.id, true, rect(140, 140, 20, 20)); // the centre only
    expect(players(role, mapId).counters).toEqual([]);
  });

  it('counts in a group only those seen and says nothing of the others', () => {
    const { role, mapId, lower, put } = setup();
    const a = put('A', 500, 500);
    const b = put('B', 520, 500);
    const c = put('C', 540, 500);
    const group = createGroup(role, 'Guardias', a);
    addToGroup(role, group.id, b);
    addToGroup(role, group.id, c);
    setSecret(role, b, true);
    setMapView(role, mapId, { hidden: [c] });
    expect(players(role, mapId).groups.map((g) => [g.label, g.ids])).toEqual([['Guardias (1)', [a]]]);
    addFog(role, mapId, lower.id, true, rect(450, 450));
    expect(players(role, mapId).groups).toEqual([]);
  });

  it('draws no line to someone unseen', () => {
    const { role, mapId, put } = setup();
    const a = put('A', 500, 500);
    const b = put('B', 600, 500);
    setRelation(role, a, b, { value: 5, type: 'amigos' });
    expect(boardEdges(role, players(role, mapId).nodes, { showAll: true })).toHaveLength(1);
    setSecret(role, b, true);
    expect(boardEdges(role, players(role, mapId).nodes, { showAll: true })).toEqual([]);
  });
});

describe('drawings on a board', () => {
  const wall = { kind: 'stroke', color: '#ff0000', width: 10, points: [[1000, 1000], [1200, 1000]] };

  it('layers carry their drawing', () => {
    const { role, mapId, lower, upper } = setup();
    addMark(role, mapId, lower.id, wall);
    setFill(role, mapId, lower.id, '#00ff00');
    const [first, second] = buildBoard(role, mapId).layers;
    expect(first.drawing.fill).toBe('#00ff00');
    expect(first.drawing.marks).toHaveLength(1);
    expect(second).not.toHaveProperty('drawing');
    expect(second.id).toBe(upper.id);
  });

  it('players get the drawing of visible layers only', () => {
    const { role, mapId, lower, upper } = setup();
    addMark(role, mapId, lower.id, wall);
    addMark(role, mapId, upper.id, wall);
    setMapView(role, mapId, { layers: { [upper.id]: 'hidden' } });
    const { layers } = players(role, mapId);
    expect(layers.map((l) => l.id)).toEqual([lower.id]);
    expect(layers[0].drawing.marks).toHaveLength(1);
  });

  it('the export area includes the drawing', () => {
    const { role, mapId, lower } = setup();
    addMark(role, mapId, lower.id, wall);
    const area = exportArea(buildBoard(role, mapId), []);
    expect(area.x + area.width).toBeGreaterThanOrEqual(1205);
    expect(area.y + area.height).toBeGreaterThanOrEqual(1005);
  });

  it('a board with only a drawing is not empty', () => {
    const role = createRole('R');
    const mapId = addMap(role, 'M').id;
    expect(exportArea(buildBoard(role, mapId), [])).toBeNull();
    addMark(role, mapId, contentOf(role, mapId).layers[0].id, wall);
    expect(exportArea(buildBoard(role, mapId), [])).not.toBeNull();
  });
});
