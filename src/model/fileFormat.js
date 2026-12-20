import { MIN_VALUE, MAX_VALUE, RoleError, createRole, addCharacter, normalizeColor } from './role.js';

const FORMAT = 'matriz-relaciones';
const VERSION = 1;

export class FileFormatError extends Error {
  constructor(message) {
    super(message);
    this.name = 'FileFormatError';
  }
}

export function serializeRole(role) {
  const ids = role.characters.map((c) => c.id);
  const relation = (a, b) => role.relations[`${a}|${b}`] ?? { v: 0, t: '' };
  const cell = (pick) => ids.map((a) => ids.map((b) => (a === b ? pick({ v: 0, t: '' }) : pick(relation(a, b)))));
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
    })),
    matriz: cell((r) => r.v),
    tipos: cell((r) => r.t),
    posiciones: positions.some(Boolean) ? positions : [],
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

function checkSquare(matrix, n, label) {
  if (!Array.isArray(matrix) || matrix.length !== n || matrix.some((row) => !Array.isArray(row) || row.length !== n)) {
    throw new FileFormatError(`"${label}" debe ser una matriz de ${n}×${n}.`);
  }
}

export function parseRole(data) {
  if (!isObject(data)) throw new FileFormatError('El archivo no tiene el formato esperado.');
  if (data.formato !== FORMAT) throw new FileFormatError('El archivo no es un mapa de relaciones válido.');
  if (data.version !== VERSION) throw new FileFormatError(`Versión de archivo no soportada: ${data.version}.`);
  if (typeof data.nombre !== 'string') throw new FileFormatError('El archivo no tiene nombre.');
  if (!Array.isArray(data.personajes)) throw new FileFormatError('El archivo no tiene lista de personajes.');
  const n = data.personajes.length;
  checkSquare(data.matriz, n, 'matriz');
  checkSquare(data.tipos, n, 'tipos');

  const role = createRole(data.nombre.trim() ? data.nombre : 'Sin nombre');
  try {
    data.personajes.forEach((p, i) => {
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

    const ids = role.characters.map((c) => c.id);
    // Same checks as setRelation, without its per-pair character lookups (ids are unique, never equal on i !== j).
    // A 0 with no type is not stored, exactly as writeRelation leaves it out.
    for (let i = 0; i < n; i++) {
      const values = data.matriz[i];
      const types = data.tipos[i];
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const value = values[j];
        const type = types[j];
        if (!Number.isInteger(value) || value < MIN_VALUE || value > MAX_VALUE) {
          throw new FileFormatError(`El valor de la fila ${i + 1}, columna ${j + 1} debe ser un entero entre ${MIN_VALUE} y ${MAX_VALUE}.`);
        }
        if (typeof type !== 'string') {
          throw new FileFormatError(`El tipo de la fila ${i + 1}, columna ${j + 1} debe ser texto.`);
        }
        if (value !== 0 || type !== '') role.relations[`${ids[i]}|${ids[j]}`] = { v: value, t: type };
      }
    }

    const pos = data.posiciones;
    if (pos !== undefined && !(Array.isArray(pos) && pos.length === 0)) {
      if (!Array.isArray(pos) || pos.length !== n) {
        throw new FileFormatError('"posiciones" debe tener una entrada por personaje.');
      }
      pos.forEach((xy, i) => {
        if (xy === null) return; // hidden or new character, not placed on the map
        if (!Array.isArray(xy) || xy.length !== 2 || !xy.every(Number.isFinite)) {
          throw new FileFormatError(`La posición ${i + 1} debe ser un par de números.`);
        }
        role.positions[ids[i]] = [xy[0], xy[1]];
      });
    }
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
