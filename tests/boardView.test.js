import { describe, it, expect } from 'vitest';
import { createRole } from '../src/model/role.js';
import { addMap, contentOf, addLayer, addPlace, setMapView } from '../src/model/maps.js';
import { buildBoard } from '../src/model/boardView.js';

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
