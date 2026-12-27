// Fog and what is hidden from players in the .json file, and damaged ones.
import { describe, it, expect } from 'vitest';
import { serializeRole, parseRole, FileFormatError } from '../src/model/fileFormat.js';
import { createRole, addCharacter, saveStatusDef, removeStatusDef, setStatus, removeCharacter } from '../src/model/role.js';
import { newScene, showScene } from '../src/model/timeline.js';
import { addMap, contentOf, addLayer, addPlace, deleteLayer } from '../src/model/maps.js';
import { setSecret, isSecret } from '../src/model/placement.js';
import { addFog, applyFog, coverAll } from '../src/model/fog.js';

const rect = (x, y, w, h) => ({ type: 'rect', x, y, w, h });

// Two scenes with fog that shares its first actions, one of them with an exception; marks of every kind.
function roleWithFog() {
  const role = createRole('R');
  const ana = addCharacter(role, { name: 'Ana' }).id;
  const beto = addCharacter(role, { name: 'Beto' }).id;
  const spy = saveStatusDef(role, { name: 'Espía', color: '#000000', symbol: 'E' }).id;
  const mapId = addMap(role, 'Ciudad').id;
  const layerId = contentOf(role, mapId).layers[0].id;
  addPlace(role, mapId, layerId, { name: 'Cripta', color: '#000000', shape: rect(0, 0, 10, 10), secret: true });
  coverAll(role, mapId, layerId);
  const first = role.sceneId;
  newScene(role);
  showScene(role, first);
  addFog(role, mapId, layerId, false, { type: 'stroke', r: 25, points: [[0, 0], [100, 0]] });
  addFog(role, mapId, layerId, true, rect(0, 0, 10, 10));
  applyFog(role, { mapId, layerId });
  setStatus(role, ana, spy, true);
  setSecret(role, ana, true);
  setSecret(role, ana, true, spy);
  setSecret(role, beto, true, spy);
  return { role, ana, beto, spy, mapId, layerId };
}
const reload = (role) => parseRole(JSON.parse(JSON.stringify(serializeRole(role))));

describe('fog and marks in the file', () => {
  it('writes version 8, each action once', () => {
    const data = serializeRole(roleWithFog().role);
    expect(data.version).toBe(8);
    expect(data.trazos).toHaveLength(4); // cover all, the stroke, its cover, and the reveal applied with the exception
    expect(data.nieblas).toHaveLength(2);
  });

  it('round-trips fog, exceptions and marks', () => {
    const { role } = roleWithFog();
    const loaded = reload(role);
    expect(serializeRole(loaded)).toEqual(serializeRole(role));
    const [ana] = loaded.characters.map((c) => c.id);
    expect(isSecret(loaded, ana)).toBe(true);
    const mapId = loaded.maps[0].id;
    expect(contentOf(loaded, mapId).layers[0].places[0].secret).toBe(true);
    const [first, second] = loaded.scenes.map((s) => Object.values(s.fog[mapId])[0].ops);
    expect(second[0]).toBe(first[0]);
    expect(second.at(-1).except).toEqual([rect(0, 0, 10, 10)]);
  });

  it('drops the marks of a deleted character and survives a deleted status or layer', () => {
    const { role, ana, spy, mapId } = roleWithFog();
    const extra = addLayer(role, mapId, 'Sótano').id;
    coverAll(role, mapId, extra);
    deleteLayer(role, mapId, extra);
    removeStatusDef(role, spy);
    removeCharacter(role, ana);
    expect(role.secrets[ana]).toBeUndefined();
    expect(() => reload(role)).not.toThrow();
  });

  it('loads version 3 files with no fog and no marks', () => {
    const data = serializeRole(roleWithFog().role);
    data.version = 3;
    delete data.trazos;
    delete data.nieblas;
    for (const scene of data.escenas) {
      delete scene.niebla;
      delete scene.secretos;
    }
    const loaded = parseRole(data);
    expect(loaded.scenes.map((s) => [s.fog, s.secrets])).toEqual([[{}, {}], [{}, {}]]);
  });

  const bad = (name, spoil) =>
    it(`refuses ${name}`, () => {
      const data = serializeRole(roleWithFog().role);
      spoil(data);
      expect(() => parseRole(data)).toThrow(FileFormatError);
    });
  bad('a shape that is not one', (d) => (d.trazos[0].forma = { type: 'pin', x: 0, y: 0 }));
  bad('a coordinate beyond any map', (d) => (d.trazos[1].forma.points[0] = [1e12, 0]));
  bad('a stroke with too many points', (d) => (d.trazos[1].forma.points = Array(2001).fill([0, 0])));
  bad('a stroke with no size', (d) => (d.trazos[1].forma.r = 0));
  bad('a broken exception', (d) => (d.trazos.at(-1).salvo = [{ type: 'rect' }]));
  bad('an action that does not exist', (d) => d.nieblas[0].push(99));
  bad('a fog that does not exist', (d) => (d.escenas[0].niebla[0][Object.keys(d.escenas[0].niebla[0])[0]] = 99));
  bad('marks of nobody', (d) => (d.escenas[0].secretos = { 9: { propio: true } }));
});

describe('the fog of a deleted layer', () => {
  it('stays with its scene through a save and a load, so the layer never comes back uncovered', () => {
    const role = createRole('R');
    const mapId = addMap(role, 'Ciudad').id;
    const upper = addLayer(role, mapId, 'Arriba').id;
    coverAll(role, mapId, upper);
    deleteLayer(role, mapId, upper);
    const loaded = reload(role);
    const [map] = loaded.maps;
    expect(contentOf(loaded, map.id).layers.map((l) => l.id)).not.toContain(upper);
    expect(loaded.fog[map.id][upper].ops.map((op) => [op.cover, op.shape.type])).toEqual([[true, 'all']]);
  });
});
