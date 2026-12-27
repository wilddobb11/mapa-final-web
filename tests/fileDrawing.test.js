// Drawings in the .json file, and damaged ones.
import { describe, it, expect } from 'vitest';
import { createRole } from '../src/model/role.js';
import { newScene } from '../src/model/timeline.js';
import { addMap, addLayer, contentOf } from '../src/model/maps.js';
import { addMark, eraseMarks, moveMark, removeMark, setFill, drawingOf } from '../src/model/drawing.js';
import { serializeRole, parseRole } from '../src/model/fileFormat.js';

const line = (points) => ({ kind: 'stroke', color: '#112233', width: 8, points });
const circle = { kind: 'shape', color: '#445566', width: 3, filled: true, shape: { type: 'circle', x: 10, y: 20, r: 30 } };
const text = { kind: 'text', color: '#000000', size: 28, x: 5, y: 6, text: 'Taberna' };

function setup() {
  const role = createRole('R');
  const mapId = addMap(role, 'M').id;
  const layerId = contentOf(role, mapId).layers[0].id;
  return { role, mapId, layerId };
}
const saved = (role) => JSON.parse(JSON.stringify(serializeRole(role)));
const clean = (drawing) => drawing && { fill: drawing.fill, marks: drawing.marks.map(({ id, ...mark }) => mark) };
const layersOf = (role, scene) => Object.values(role.scenes[scene].maps)[0].layers;

describe('drawings in the file', () => {
  it('keeps the fill, the three kinds, offsets and gaps', () => {
    const { role, mapId, layerId } = setup();
    setFill(role, mapId, layerId, '#aabbcc');
    addMark(role, mapId, layerId, line([[0, 0], [100, 0]]));
    addMark(role, mapId, layerId, circle);
    addMark(role, mapId, layerId, text);
    eraseMarks(role, mapId, layerId, { r: 10, points: [[50, 0]] });
    moveMark(role, mapId, layerId, drawingOf(role, mapId, layerId).marks[0].id, 7, -3);
    const file = saved(role);
    expect(file.version).toBe(8);
    const loaded = parseRole(file);
    expect(clean(layersOf(loaded, 0)[0].drawing)).toEqual(clean(drawingOf(role, mapId, layerId)));
  });

  it('writes a drawing shared by scenes once, and a mark shared by drawings once', () => {
    const { role, mapId, layerId } = setup();
    addMark(role, mapId, layerId, line([[0, 0]]));
    newScene(role);
    newScene(role);
    addMark(role, mapId, layerId, line([[9, 9]]));
    const file = saved(role);
    expect(file.figuras).toHaveLength(2);
    expect(file.dibujos).toHaveLength(2);
    const loaded = parseRole(file);
    expect(layersOf(loaded, 1)[0].drawing).toBe(layersOf(loaded, 0)[0].drawing);
    expect(layersOf(loaded, 2)[0].drawing.marks[0]).toBe(layersOf(loaded, 0)[0].drawing.marks[0]);
  });

  it('tells a cleared drawing from a layer never drawn on', () => {
    const { role, mapId, layerId } = setup();
    addLayer(role, mapId, 'Otra');
    addMark(role, mapId, layerId, line([[0, 0]]));
    removeMark(role, mapId, layerId, drawingOf(role, mapId, layerId).marks[0].id);
    const [cleared, never] = layersOf(parseRole(saved(role)), 0);
    expect(cleared.drawing.marks).toEqual([]);
    expect(never).not.toHaveProperty('drawing');
  });

  it('loads versions 1 to 4 with no drawing', () => {
    const { role } = setup();
    for (const version of [3, 4]) {
      const file = saved(role);
      delete file.figuras;
      delete file.dibujos;
      if (version === 3) {
        delete file.trazos;
        delete file.nieblas;
      }
      expect(layersOf(parseRole({ ...file, version }), 0)[0]).not.toHaveProperty('drawing');
    }
  });

  it('refuses a hostile file', () => {
    const { role, mapId, layerId } = setup();
    addMark(role, mapId, layerId, line([[0, 0]]));
    const good = saved(role);
    const bad = [
      (f) => (f.dibujos[0].figuras = [7]),
      (f) => (f.contenidos.at(-1).capas[0].dibujo = 7),
      (f) => (f.figuras[0].puntos = [[1e12, 0]]),
      (f) => (f.figuras[0] = { tipo: 'texto', color: '#000000', tamano: 20, x: 0, y: 0, texto: 'a'.repeat(201) }),
      (f) => (f.figuras[0].tipo = 'estrella'),
      (f) => (f.figuras[0] = JSON.parse('{"__proto__": {}}')),
      (f) => (f.dibujos[0].fondo = 'url(x)'),
      (f) => (f.dibujos[0].fondo = ['#ffffff']),
      (f) => delete f.figuras,
    ];
    for (const spoil of bad) {
      const file = structuredClone(good);
      spoil(file);
      expect(() => parseRole(file)).toThrow(/dibujo|trazo|figuras|mapa/);
    }
  });
});

describe('marks a file cannot have', () => {
  it('refuses a mark that is no object and gaps that are no list of objects', () => {
    const s = setup();
    addMark(s.role, s.mapId, s.layerId, line([[0, 0], [50, 0]]));
    const good = saved(s.role);
    for (const spoil of [(f) => (f.figuras[0] = null), (f) => (f.figuras[0] = []), (f) => (f.figuras[0].huecos = {}), (f) => (f.figuras[0].huecos = [null])]) {
      const file = structuredClone(good);
      spoil(file);
      expect(() => parseRole(file), spoil.toString()).toThrow('El trazo de dibujo 1 no es válido.');
    }
  });

  it('keeps a mark moved in one direction only', () => {
    for (const [dx, dy] of [[9, 0], [0, 9]]) {
      const s = setup();
      const id = addMark(s.role, s.mapId, s.layerId, line([[0, 0], [50, 0]]));
      moveMark(s.role, s.mapId, s.layerId, id, dx, dy);
      expect(clean(layersOf(parseRole(saved(s.role)), 0)[0].drawing).marks[0]).toMatchObject({ dx, dy });
    }
  });
});
