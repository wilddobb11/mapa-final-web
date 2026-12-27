// The ".json" file of one role: writing it (serializeRole) and reading it with full validation
// (parseRole), format versions 1 to 8. Keys in the file are in Spanish. Maps, fog, drawings,
// missions and attributes have their own file*.js modules.

import { MIN_VALUE, MAX_VALUE, RoleError, createRole, addCharacter, normalizeColor } from './role.js';
import { DEAD_ID, makeScene, showScene } from './timeline.js';
import { serializeMaps, parseMaps } from './fileMaps.js';
import { serializeFog, parseFog } from './fileFog.js';
import { serializeDrawings, parseDrawings } from './fileDrawing.js';
import { serializeMissions, parseMissions } from './fileMissions.js';
import { serializeAttributes, parseAttributes } from './fileAttributes.js';

const FORMAT = 'matriz-relaciones';
// Version 8 adds attributes; 7 gives each map layer an opacity, in place of "faded"; 6 adds missions; versions 1 (one matrix), 2 (timeline), 3 (maps), 4 (fog) and 5 (drawings) load too.
export const VERSION = 8;

// A file that cannot be loaded; its message is shown to the user.
export class FileFormatError extends Error {
  constructor(message) {
    super(message);
    this.name = 'FileFormatError';
  }
}

// Relations are written sparse, and a table shared by several scenes is written once.
// Characters, tables and statuses are referred to by their index in the file.
// `imageData(id, image)` is how an image is written; the cloud keeps them apart.
export function serializeRole(role, imageData) {
  const ids = role.characters.map((c) => c.id);
  const characterIndex = new Map(ids.map((id, i) => [id, i]));
  const statusIndex = new Map(role.statusDefs.map((d, i) => [d.id, i]));
  const tableIndex = new Map();
  const tables = [];
  const drawings = serializeDrawings();
  const maps = serializeMaps(role, characterIndex, drawings, imageData);
  const fog = serializeFog(role, characterIndex, statusIndex);
  const attributes = serializeAttributes(role);
  const scenes = role.scenes.map((scene) => {
    let index = tableIndex.get(scene.tableId);
    if (index === undefined) {
      index = tables.length;
      tableIndex.set(scene.tableId, index);
      tables.push(
        Object.entries(scene.relations).map(([key, { v, t }]) => {
          const [a, b] = key.split('|');
          return [characterIndex.get(a), characterIndex.get(b), v, t];
        }),
      );
    }
    const statuses = {};
    for (const [id, list] of Object.entries(scene.statuses)) {
      statuses[characterIndex.get(id)] = list.map((status) => statusIndex.get(status));
    }
    return { nombre: scene.name, etiqueta: scene.label, tabla: index, estados: statuses, ...maps.scene(scene), ...fog.scene(scene) };
  });
  const positions = ids.map((id) => (role.positions[id] ? [...role.positions[id]] : null));
  return {
    formato: FORMAT,
    version: VERSION,
    nombre: role.name,
    personajes: role.characters.map((c) => ({
      nombre: c.name,
      color: c.color,
      visible: c.visible,
      propiedades: c.properties.map((p) => ({ clave: p.key, valor: p.value })),
      ...attributes.character(c),
    })),
    ...attributes.fields,
    posiciones: positions.some(Boolean) ? positions : [],
    estados: role.statusDefs.map((d) => ({
      nombre: d.name,
      color: d.color,
      simbolo: d.symbol,
      ...(d.id === DEAD_ID ? { muerto: true } : {}),
    })),
    tablas: tables,
    ...maps.fields(),
    ...fog.fields(),
    ...drawings.fields(),
    misiones: serializeMissions(role),
    escenas: scenes,
    escenaActual: role.scenes.findIndex((s) => s.id === role.sceneId),
  };
}

const isObject = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);

function parseProperties(raw, who) {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) throw new FileFormatError(`Las propiedades de "${who}" no son una lista.`);
  return raw.map((p) => {
    if (!isObject(p) || typeof p.clave !== 'string' || typeof p.valor !== 'string') {
      throw new FileFormatError(`Una propiedad de "${who}" no tiene clave y valor de texto.`);
    }
    return { key: p.clave, value: p.valor };
  });
}

function isValue(value) {
  return Number.isInteger(value) && value >= MIN_VALUE && value <= MAX_VALUE;
}

const isIndex = (x, length) => Number.isInteger(x) && x >= 0 && x < length;

function fail(message) {
  throw new FileFormatError(message);
}

function parseCharacters(role, list) {
  list.forEach((p, i) => {
    if (!isObject(p) || typeof p.nombre !== 'string') {
      throw new FileFormatError(`El personaje ${i + 1} no tiene nombre.`);
    }
    if (p.visible !== undefined && typeof p.visible !== 'boolean') {
      throw new FileFormatError(`El campo "visible" de "${p.nombre}" debe ser verdadero o falso.`);
    }
    const color = normalizeColor(p.color) ?? undefined;
    const character = addCharacter(role, { name: p.nombre, color, properties: parseProperties(p.propiedades, p.nombre) });
    character.visible = p.visible ?? true;
  });
}

function parsePositions(role, pos, ids) {
  if (pos === undefined || (Array.isArray(pos) && pos.length === 0)) return;
  if (!Array.isArray(pos) || pos.length !== ids.length) fail('"posiciones" debe tener una entrada por personaje.');
  pos.forEach((xy, i) => {
    if (xy === null) return; // hidden or new character, not placed on the map
    if (!Array.isArray(xy) || xy.length !== 2 || !xy.every(Number.isFinite)) {
      fail(`La posición ${i + 1} debe ser un par de números.`);
    }
    role.positions[ids[i]] = [xy[0], xy[1]];
  });
}

// Version 1: the single matrix becomes the relations of the first scene.
function parseMatrix(role, data, ids) {
  // Same checks as setRelation, without its per-pair character lookups (ids are unique, never equal on i !== j).
  // A 0 with no type is not stored, exactly as writeRelation leaves it out.
  const n = ids.length;
  for (let i = 0; i < n; i++) {
    const values = data.matriz[i];
    const types = data.tipos[i];
    for (let j = 0; j < n; j++) {
      if (i === j) continue;
      const value = values[j];
      const type = types[j];
      if (!isValue(value)) {
        fail(`El valor de la fila ${i + 1}, columna ${j + 1} debe ser un entero entre ${MIN_VALUE} y ${MAX_VALUE}.`);
      }
      if (typeof type !== 'string') fail(`El tipo de la fila ${i + 1}, columna ${j + 1} debe ser texto.`);
      if (value !== 0 || type !== '') role.relations[`${ids[i]}|${ids[j]}`] = { v: value, t: type };
    }
  }
}

// Fills role.statusDefs and returns the ids in file order.
function parseStatusDefs(role, list = []) {
  if (!Array.isArray(list)) fail('"estados" debe ser una lista.');
  const dead = role.statusDefs[0];
  const defs = [];
  const ids = list.map((d, i) => {
    if (!isObject(d) || typeof d.nombre !== 'string' || typeof d.simbolo !== 'string' || !d.nombre.trim() || !d.simbolo.trim()) {
      fail(`El estado ${i + 1} no tiene nombre y símbolo.`);
    }
    const isDead = d.muerto === true && !defs.some((x) => x.id === DEAD_ID);
    const def = {
      id: isDead ? DEAD_ID : crypto.randomUUID(),
      name: isDead ? dead.name : d.nombre.trim(),
      color: normalizeColor(d.color) ?? dead.color,
      symbol: d.simbolo.trim(),
    };
    defs.push(def);
    return def.id;
  });
  role.statusDefs = defs.some((d) => d.id === DEAD_ID) ? defs : [dead, ...defs];
  return ids;
}

function parseTable(table, t, ids) {
  if (!Array.isArray(table)) fail(`La tabla ${t + 1} no es una lista.`);
  const relations = {};
  for (const entry of table) {
    const [a, b, value, type] = Array.isArray(entry) && entry.length === 4 ? entry : [];
    if (!isIndex(a, ids.length) || !isIndex(b, ids.length) || a === b || !isValue(value) || typeof type !== 'string') {
      fail(`La tabla ${t + 1} tiene una relación no válida.`);
    }
    if (value !== 0 || type !== '') relations[`${ids[a]}|${ids[b]}`] = { v: value, t: type };
  }
  return relations;
}

function parseSceneStatuses(raw = {}, s, ids, statusIds) {
  const bad = () => fail(`La escena ${s + 1} tiene estados no válidos.`);
  if (!isObject(raw)) bad();
  const statuses = {};
  for (const [key, list] of Object.entries(raw)) {
    const id = /^\d+$/.test(key) ? ids[key] : undefined;
    if (id === undefined || !Array.isArray(list) || !list.every((i) => isIndex(i, statusIds.length))) bad();
    if (list.length > 0) statuses[id] = [...new Set(list.map((i) => statusIds[i]))];
  }
  return statuses;
}

// Reads status definitions, shared relation tables and scenes.
function parseTimeline(role, data, ids) {
  const statusIds = parseStatusDefs(role, data.estados);
  if (!Array.isArray(data.tablas)) fail('El archivo no tiene las tablas de relaciones.');
  const tables = data.tablas.map((table, t) => ({ id: crypto.randomUUID(), relations: parseTable(table, t, ids) }));
  if (!Array.isArray(data.escenas) || data.escenas.length === 0) fail('El archivo no tiene escenas.');
  const drawingOfLayer = data.version >= 5 ? parseDrawings(data, fail) : null;
  const sceneMaps = data.version >= 3 ? parseMaps(role, data, ids, fail, drawingOfLayer) : null;
  const sceneFog = data.version >= 4 ? parseFog(role, data, ids, statusIds, fail) : null;
  role.scenes = data.escenas.map((e, s) => {
    if (!isObject(e) || typeof e.nombre !== 'string' || !isIndex(e.tabla, tables.length)) {
      fail(`La escena ${s + 1} no es válida.`);
    }
    const table = tables[e.tabla];
    const label = typeof e.etiqueta === 'string' ? e.etiqueta : '';
    const statuses = parseSceneStatuses(e.estados, s, ids, statusIds);
    const board = sceneMaps?.(e, s);
    const name = e.nombre.trim() || `Escena ${s + 1}`;
    const hidden = sceneFog?.(e, s);
    return makeScene(name, label, table.id, table.relations, statuses, board?.maps, board?.spots, board?.groups, hidden?.fog, hidden?.secrets);
  });
  const shown = data.escenaActual ?? 0;
  if (!isIndex(shown, role.scenes.length)) fail('La escena actual no existe.');
  showScene(role, role.scenes[shown].id);
}

function checkSquare(matrix, n, label) {
  if (!Array.isArray(matrix) || matrix.length !== n || matrix.some((row) => !Array.isArray(row) || row.length !== n)) {
    throw new FileFormatError(`"${label}" debe ser una matriz de ${n}×${n}.`);
  }
}

// Parsed JSON to a new role. Nothing in the file is trusted.
export function parseRole(data) {
  if (!isObject(data)) throw new FileFormatError('El archivo no tiene el formato esperado.');
  if (data.formato !== FORMAT) throw new FileFormatError('El archivo no es un mapa de relaciones válido.');
  const { version } = data;
  if (![1, 2, 3, 4, 5, 6, 7, VERSION].includes(version)) throw new FileFormatError(`Versión de archivo no soportada: ${version}.`);
  if (typeof data.nombre !== 'string') throw new FileFormatError('El archivo no tiene nombre.');
  if (!Array.isArray(data.personajes)) throw new FileFormatError('El archivo no tiene lista de personajes.');
  if (version === 1) {
    checkSquare(data.matriz, data.personajes.length, 'matriz');
    checkSquare(data.tipos, data.personajes.length, 'tipos');
  }

  const role = createRole(data.nombre.trim() ? data.nombre : 'Sin nombre');
  try {
    parseCharacters(role, data.personajes);
    const ids = role.characters.map((c) => c.id);
    if (version === 1) parseMatrix(role, data, ids);
    else parseTimeline(role, data, ids);
    parsePositions(role, data.posiciones, ids);
    if (version >= 6) role.missions = parseMissions(data.misiones, role.maps, fail);
    if (version >= 8) parseAttributes(role, data, fail);
  } catch (error) {
    if (error instanceof RoleError) throw new FileFormatError(error.message);
    throw error;
  }
  return role;
}

// Parses the text of a saved file.
export function parseRoleFile(text) {
  let data;
  try {
    data = JSON.parse(text.replace(/^\uFEFF/, ''));
  } catch {
    throw new FileFormatError('El archivo no es un JSON válido.');
  }
  return parseRole(data);
}
