// Missions in the .json file.
import { describe, it, expect } from 'vitest';
import { serializeRole, parseRole, FileFormatError } from '../src/model/fileFormat.js';
import { createRole, addCharacter } from '../src/model/role.js';
import { addMap, contentOf, addPlace, deleteMap } from '../src/model/maps.js';
import { placeCharacter } from '../src/model/placement.js';
import { addMission, closeMission, presentAt } from '../src/model/missions.js';

const shape = { type: 'rect', x: 0, y: 0, w: 100, h: 100 };

// A pending, a done and a failed mission, the last one on a map that is then deleted.
function roleWithMissions() {
  const role = createRole('R');
  const ana = addCharacter(role, { name: 'Ana', properties: [{ key: 'Fuerza', value: '3' }] }).id;
  const spot = (name) => {
    const mapId = addMap(role, name).id;
    const layerId = contentOf(role, mapId).layers[0].id;
    const placeId = addPlace(role, mapId, layerId, { name: `Plaza de ${name}`, color: '#aa0000', shape }).id;
    return { mapId, layerId, placeId };
  };
  const city = spot('Ciudad');
  const house = spot('Casa');
  placeCharacter(role, ana, { ...city, x: 10, y: 10 });
  const add = (name, at) => addMission(role, { name, description: `sobre ${name}`, ...at, requirements: [{ key: 'Fuerza', op: 'min', value: '2' }] });
  add('Uno', city);
  closeMission(role, add('Dos', city).id, 'done', 'bien');
  closeMission(role, add('Tres', house).id, 'failed', '');
  deleteMap(role, house.mapId);
  return role;
}

const roundTrip = (role) => parseRole(JSON.parse(JSON.stringify(serializeRole(role))));
const without = ({ id, mapId, ...rest }) => rest;

describe('missions in the file', () => {
  it('round-trips pending and closed missions, and one whose map is gone', () => {
    const role = roleWithMissions();
    const data = serializeRole(role);
    expect(data.version).toBe(8);
    expect(data.misiones.map((m) => [m.estado, m.mapa])).toEqual([['pendiente', 0], ['cumplida', 0], ['fallida', null]]);
    const loaded = roundTrip(role);
    expect(loaded.missions.map(without)).toEqual(role.missions.map(without));
    expect(loaded.missions[0].mapId).toBe(loaded.maps[0].id);
    expect(presentAt(loaded, loaded.missions[0])).toEqual([loaded.characters[0].id]);
    expect(serializeRole(loaded)).toEqual(data);
  });

  it('loads version 5 files with no missions', () => {
    const data = serializeRole(createRole('Viejo'));
    delete data.misiones;
    data.version = 5;
    expect(parseRole(data).missions).toEqual([]);
  });

  const broken = [
    ['a list that is not one', (d) => (d.misiones = {})],
    ['no name', (d) => (d.misiones[0].nombre = ' ')],
    ['a hostile place id', (d) => (d.misiones[0].lugar = '__proto__')],
    ['a map that does not exist', (d) => (d.misiones[0].mapa = 99)],
    ['an unknown state', (d) => (d.misiones[0].estado = 'otra')],
    ['an unknown condition', (d) => (d.misiones[0].requisitos[0].condicion = 'otra')],
    ['a participant that is not text', (d) => (d.misiones[1].participantes = [1])],
  ];
  it.each(broken)('refuses %s', (_, spoil) => {
    const data = JSON.parse(JSON.stringify(serializeRole(roleWithMissions())));
    spoil(data);
    expect(() => parseRole(data)).toThrow(FileFormatError);
  });
});
