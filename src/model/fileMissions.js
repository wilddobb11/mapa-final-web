// The missions in the file (version 6). A mission names its map by its index in the file (null once the
// map is deleted) and its place by the place's own id, as scenes do.
import { isId } from './fileMaps.js';

const OPS = { min: 'min', equals: 'igual' };
const STATES = { pending: 'pendiente', done: 'cumplida', failed: 'fallida' };

const isObject = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);
const isText = (x) => typeof x === 'string';
const isName = (x) => isText(x) && x.trim() !== '';
const keyOf = (names, name) => Object.keys(names).find((key) => names[key] === name);

// Missions for the file; the map is referenced by index, participants by name.
export function serializeMissions(role) {
  const mapIndex = new Map(role.maps.map((m, i) => [m.id, i]));
  return role.missions.map((m) => ({
    nombre: m.name,
    descripcion: m.description,
    mapa: mapIndex.get(m.mapId) ?? null,
    lugar: m.placeId,
    nombreMapa: m.mapName,
    nombreLugar: m.placeName,
    requisitos: m.requirements.map((r) => ({ clave: r.key, condicion: OPS[r.op], valor: r.value })),
    estado: STATES[m.status],
    nota: m.note,
    participantes: [...m.participants],
  }));
}

// `maps` are those of the role, in file order. `fail` throws the file error.
export function parseMissions(list, maps, fail) {
  if (!Array.isArray(list)) fail('"misiones" debe ser una lista.');
  return list.map((m, i) => {
    const bad = () => fail(`La misión ${i + 1} no es válida.`);
    if (!isObject(m) || !isName(m.nombre) || !isId(m.lugar)) bad();
    if (![m.descripcion, m.nombreMapa, m.nombreLugar, m.nota].every(isText)) bad();
    if (m.mapa !== null && !(Number.isInteger(m.mapa) && maps[m.mapa])) bad();
    if (!Array.isArray(m.requisitos) || !Array.isArray(m.participantes) || !m.participantes.every(isText)) bad();
    const requirements = m.requisitos.map((r) => {
      const op = isObject(r) ? keyOf(OPS, r.condicion) : undefined;
      if (!op || !isName(r.clave) || !isName(r.valor)) bad();
      return { key: r.clave, op, value: r.valor };
    });
    const status = keyOf(STATES, m.estado) ?? bad();
    return {
      id: crypto.randomUUID(),
      name: m.nombre,
      description: m.descripcion,
      mapId: m.mapa === null ? '' : maps[m.mapa].id,
      placeId: m.lugar,
      mapName: m.nombreMapa,
      placeName: m.nombreLugar,
      requirements,
      status,
      note: m.nota,
      participants: [...m.participantes],
    };
  });
}
