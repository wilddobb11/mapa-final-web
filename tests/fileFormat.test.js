// The .json file: writing, reading every version, refusing damaged ones, and speed with a large list.
import { describe, it, expect, vi, afterEach } from 'vitest';
import { FileFormatError, serializeRole, parseRole, parseRoleFile } from '../src/model/fileFormat.js';
import { MIN_VALUE, MAX_VALUE, RoleError, createRole, addCharacter, updateCharacter, setRelation, getRelation, normalizeColor, setStatus, saveStatusDef } from '../src/model/role.js';
import { showScene, newScene, duplicateScene, renameScene } from '../src/model/timeline.js';
import { mulberry32, createDenseRole } from '../bench/generate.js';
import { cpuTime } from './cpuTime.js';

const SPEC_EXAMPLE = {
  formato: 'matriz-relaciones',
  version: 1,
  nombre: 'Ejemplo',
  personajes: [
    { nombre: 'Ana', color: '#e6261f', visible: true, propiedades: [{ clave: 'Edad', valor: '30' }] },
    { nombre: 'Beto', color: '#0a5cff', visible: true, propiedades: [] },
    { nombre: 'Caro', color: '#ffb400', visible: false, propiedades: [] },
  ],
  matriz: [
    [0, 8, 0],
    [8, 0, 5],
    [0, 5, 0],
  ],
  tipos: [
    ['', 'amigos', ''],
    ['amigos', '', 'socios'],
    ['', 'socios', ''],
  ],
  posiciones: [
    [-120, 40],
    [0, 0],
    [130, -20],
  ],
};

const clone = (o) => structuredClone(o);

function sampleRole() {
  const role = createRole('Mi rol');
  const ana = addCharacter(role, { name: 'Ana', properties: [{ key: 'Edad', value: '30' }] });
  const beto = addCharacter(role, { name: 'Beto' });
  const caro = addCharacter(role, { name: 'Caro' });
  updateCharacter(role, caro.id, { visible: false });
  setRelation(role, ana.id, beto.id, { value: 8, type: 'amigos' }, true);
  setRelation(role, beto.id, caro.id, { value: -3, type: 'rivales' });
  role.positions[ana.id] = [1, 2];
  role.positions[beto.id] = [3, 4];
  role.positions[caro.id] = [5, 6];
  return role;
}

describe('serializeRole', () => {
  it('writes version 8 with sparse relation tables', () => {
    const data = serializeRole(sampleRole());
    expect(data.formato).toBe('matriz-relaciones');
    expect(data.version).toBe(8);
    expect(data.nombre).toBe('Mi rol');
    expect(data.personajes[0]).toMatchObject({ nombre: 'Ana', visible: true, propiedades: [{ clave: 'Edad', valor: '30' }] });
    expect(data.personajes[2].visible).toBe(false);
    expect(data.tablas).toEqual([[[0, 1, 8, 'amigos'], [1, 0, 8, 'amigos'], [1, 2, -3, 'rivales']]]);
    expect(data.escenas).toEqual([{ nombre: 'Escena 1', etiqueta: '', tabla: 0, estados: {}, mapas: {}, ubicaciones: {}, grupos: [] }]);
    expect(data.escenaActual).toBe(0);
    expect(data.estados).toEqual([{ nombre: 'Muerto', color: '#777777', simbolo: '✝', muerto: true }]);
    expect(data.posiciones).toEqual([[1, 2], [3, 4], [5, 6]]);
  });

  it('does not mutate the role', () => {
    const role = sampleRole();
    const before = structuredClone(role);
    serializeRole(role);
    expect(role).toEqual(before);
  });
});

describe('parseRole', () => {
  it('round-trips', () => {
    const first = serializeRole(sampleRole());
    const second = serializeRole(parseRole(first));
    expect(second).toEqual(first);
  });

  it('assigns new ids', () => {
    const role = sampleRole();
    const parsed = parseRole(serializeRole(role));
    const oldIds = new Set(role.characters.map((c) => c.id));
    expect(parsed.id).not.toBe(role.id);
    expect(parsed.characters.every((c) => !oldIds.has(c.id))).toBe(true);
  });

  it('parses the spec example', () => {
    const role = parseRole(SPEC_EXAMPLE);
    const [ana, beto, caro] = role.characters;
    expect(role.name).toBe('Ejemplo');
    expect(getRelation(role, ana.id, beto.id).v).toBe(8);
    expect(getRelation(role, ana.id, beto.id).t).toBe('amigos');
    expect(getRelation(role, beto.id, caro.id)).toEqual({ v: 5, t: 'socios' });
    expect(caro.visible).toBe(false);
    expect(ana.properties).toEqual([{ key: 'Edad', value: '30' }]);
    expect(role.positions[ana.id]).toEqual([-120, 40]);
  });

  it('accepts a missing posiciones', () => {
    const data = clone(SPEC_EXAMPLE);
    delete data.posiciones;
    expect(parseRole(data).positions).toEqual({});
  });

  it('defaults visible to true and propiedades to empty', () => {
    const data = clone(SPEC_EXAMPLE);
    delete data.personajes[1].visible;
    delete data.personajes[1].propiedades;
    const beto = parseRole(data).characters[1];
    expect(beto.visible).toBe(true);
    expect(beto.properties).toEqual([]);
  });

  it('falls back to a default color when the color is invalid', () => {
    const data = clone(SPEC_EXAMPLE);
    data.personajes[0].color = 'rojo';
    const ana = parseRole(data).characters[0];
    expect(ana.color).toMatch(/^#[0-9a-f]{6}$/i);
  });

  it('normalizes valid 3-digit and uppercase colors', () => {
    const data = clone(SPEC_EXAMPLE);
    data.personajes[0].color = '#ABC';
    data.personajes[1].color = '#0A5CFF';
    const role = parseRole(data);
    expect(role.characters[0].color).toBe('#aabbcc');
    expect(role.characters[1].color).toBe('#0a5cff');
  });

  const bad = (label, mutate) =>
    it(`rejects ${label}`, () => {
      const data = clone(SPEC_EXAMPLE);
      mutate(data);
      expect(() => parseRole(data)).toThrow(FileFormatError);
    });

  for (const input of [null, undefined, 5, 'texto', [], true]) {
    it(`rejects non-object input ${JSON.stringify(input)}`, () => {
      expect(() => parseRole(input)).toThrow(FileFormatError);
    });
  }

  bad('wrong formato', (d) => (d.formato = 'otro'));
  bad('unsupported version', (d) => (d.version = 5));
  bad('missing nombre on a character', (d) => delete d.personajes[1].nombre);
  bad('non-string nombre on a character', (d) => (d.personajes[1].nombre = 7));
  bad('non-boolean visible', (d) => (d.personajes[1].visible = 'si'));
  bad('missing personajes', (d) => delete d.personajes);
  bad('matriz with wrong row count', (d) => d.matriz.pop());
  bad('matriz with wrong row length', (d) => d.matriz[0].pop());
  bad('missing matriz', (d) => delete d.matriz);
  bad('tipos with wrong row count', (d) => d.tipos.pop());
  bad('tipos with wrong row length', (d) => d.tipos[2].pop());
  bad('non-string tipo', (d) => (d.tipos[0][1] = 3));
  bad('non-integer value', (d) => (d.matriz[0][1] = 2.5));
  bad('non-number value', (d) => (d.matriz[0][1] = '8'));
  bad('value above range', (d) => (d.matriz[0][1] = 11));
  bad('value below range', (d) => (d.matriz[0][1] = -11));
  bad('bad posiciones length', (d) => d.posiciones.pop());
  bad('non-numeric posiciones', (d) => (d.posiciones[0] = ['a', 1]));
  bad('duplicate character names', (d) => (d.personajes[1].nombre = 'ana'));

  it('loads a file with 301 characters', () => {
    const role = createRole('Grande');
    for (let i = 0; i < 301; i++) addCharacter(role, { name: `P${i}` });
    const loaded = parseRole(serializeRole(role));
    expect(loaded.characters).toHaveLength(301);
  });

  it('gives Spanish messages', () => {
    expect(() => parseRole(null)).toThrow(/archivo/i);
  });
});

describe('partial positions', () => {
  function partial() {
    const role = sampleRole();
    delete role.positions[role.characters[2].id];
    return role;
  }

  it('writes null for characters without a position', () => {
    expect(serializeRole(partial()).posiciones).toEqual([[1, 2], [3, 4], null]);
  });

  it('writes an empty array when no character has a position', () => {
    const role = sampleRole();
    role.positions = {};
    expect(serializeRole(role).posiciones).toEqual([]);
  });

  it('accepts null entries and round-trips', () => {
    const data = serializeRole(partial());
    const role = parseRole(data);
    expect(Object.keys(role.positions)).toHaveLength(2);
    expect(serializeRole(role)).toEqual(data);
  });
});

describe('parseRoleFile', () => {
  it('parses text, with or without a BOM', () => {
    const text = JSON.stringify(SPEC_EXAMPLE);
    expect(parseRoleFile(text).name).toBe('Ejemplo');
    expect(parseRoleFile(`﻿${text}`).name).toBe('Ejemplo');
  });

  it('rejects non-JSON and foreign JSON with a Spanish FileFormatError', () => {
    expect(() => parseRoleFile('hola {')).toThrow(FileFormatError);
    expect(() => parseRoleFile('hola {')).toThrow(/JSON/);
    expect(() => parseRoleFile('{"a":1}')).toThrow(FileFormatError);
  });
});

describe('parseRole list name', () => {
  it('gives a blank list name a visible one', () => {
    expect(parseRole({ ...clone(SPEC_EXAMPLE), nombre: '  ' }).name).toBe('Sin nombre');
  });
});

// Verbatim copy of parseRole before the fast path: every pair goes through setRelation.
const isObjectRef = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);

function referenceParseProperties(raw, who) {
  if (raw === undefined) return [];
  if (!Array.isArray(raw)) throw new FileFormatError(`Las propiedades de "${who}" no son una lista.`);
  return raw.map((p) => {
    if (!isObjectRef(p) || typeof p.clave !== 'string' || typeof p.valor !== 'string') {
      throw new FileFormatError(`Una propiedad de "${who}" no tiene clave y valor de texto.`);
    }
    return { key: p.clave, value: p.valor };
  });
}

function referenceCheckSquare(matrix, n, label) {
  if (!Array.isArray(matrix) || matrix.length !== n || matrix.some((row) => !Array.isArray(row) || row.length !== n)) {
    throw new FileFormatError(`"${label}" debe ser una matriz de ${n}×${n}.`);
  }
}

function referenceParseRole(data) {
  if (!isObjectRef(data)) throw new FileFormatError('El archivo no tiene el formato esperado.');
  if (data.formato !== 'matriz-relaciones') throw new FileFormatError('El archivo no es un mapa de relaciones válido.');
  if (data.version !== 1) throw new FileFormatError(`Versión de archivo no soportada: ${data.version}.`);
  if (typeof data.nombre !== 'string') throw new FileFormatError('El archivo no tiene nombre.');
  if (!Array.isArray(data.personajes)) throw new FileFormatError('El archivo no tiene lista de personajes.');
  const n = data.personajes.length;
  referenceCheckSquare(data.matriz, n, 'matriz');
  referenceCheckSquare(data.tipos, n, 'tipos');

  const role = createRole(data.nombre.trim() ? data.nombre : 'Sin nombre');
  try {
    data.personajes.forEach((p, i) => {
      if (!isObjectRef(p) || typeof p.nombre !== 'string') {
        throw new FileFormatError(`El personaje ${i + 1} no tiene nombre.`);
      }
      if (p.visible !== undefined && typeof p.visible !== 'boolean') {
        throw new FileFormatError(`El campo "visible" de "${p.nombre}" debe ser verdadero o falso.`);
      }
      const color = normalizeColor(p.color) ?? undefined;
      const character = addCharacter(role, { name: p.nombre, color, properties: referenceParseProperties(p.propiedades, p.nombre) });
      character.visible = p.visible ?? true;
    });

    const ids = role.characters.map((c) => c.id);
    for (let i = 0; i < n; i++) {
      for (let j = 0; j < n; j++) {
        if (i === j) continue;
        const value = data.matriz[i][j];
        const type = data.tipos[i][j];
        if (!Number.isInteger(value) || value < MIN_VALUE || value > MAX_VALUE) {
          throw new FileFormatError(`El valor de la fila ${i + 1}, columna ${j + 1} debe ser un entero entre ${MIN_VALUE} y ${MAX_VALUE}.`);
        }
        if (typeof type !== 'string') {
          throw new FileFormatError(`El tipo de la fila ${i + 1}, columna ${j + 1} debe ser texto.`);
        }
        setRelation(role, ids[i], ids[j], { value, type });
      }
    }

    const pos = data.posiciones;
    if (pos !== undefined && !(Array.isArray(pos) && pos.length === 0)) {
      if (!Array.isArray(pos) || pos.length !== n) {
        throw new FileFormatError('"posiciones" debe tener una entrada por personaje.');
      }
      pos.forEach((xy, i) => {
        if (xy === null) return;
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

// Both parsers draw ids from the same deterministic sequence, so roles can be compared whole.
function withFixedIds(fn) {
  let counter = 0;
  const spy = vi.spyOn(crypto, 'randomUUID').mockImplementation(() => `id-${counter++}`);
  try {
    return fn();
  } finally {
    spy.mockRestore();
  }
}

function outcome(parse, data) {
  return withFixedIds(() => {
    try {
      return { role: parse(clone(data)) };
    } catch (error) {
      return { error: { name: error.name, message: error.message } };
    }
  });
}

function randomFileData(rand, { corrupt }) {
  const n = Math.floor(rand() * 12);
  const pick = (list) => list[Math.floor(rand() * list.length)];
  const personajes = Array.from({ length: n }, (_, i) => ({
    nombre: corrupt && rand() < 0.05 ? 'P0' : `P${i}`,
    color: pick(['#e6261f', '#abc', 'bad', undefined]),
    visible: pick([true, false, undefined]),
    propiedades: pick([[], [{ clave: 'a', valor: 'b' }], undefined]),
  }));
  const matriz = Array.from({ length: n }, () =>
    Array.from({ length: n }, () => {
      const r = rand();
      if (r < 0.4) return 0;
      if (r < 0.7) return 1 + Math.floor(rand() * 10);
      return -(1 + Math.floor(rand() * 10));
    }),
  );
  const tipos = Array.from({ length: n }, () => Array.from({ length: n }, () => pick(['', '', 'amigos', 'rivales'])));
  const data = { formato: 'matriz-relaciones', version: 1, nombre: pick(['Rol', '  ']), personajes, matriz, tipos };
  if (rand() < 0.5) data.posiciones = personajes.map(() => pick([null, [1, 2], [-3.5, 4]]));
  if (corrupt && n > 1) {
    const i = Math.floor(rand() * n);
    const j = Math.floor(rand() * n);
    const bad = pick([11, -11, 1.5, '3', null, NaN]);
    if (rand() < 0.5) matriz[i][j] = bad;
    else tipos[i][j] = pick([5, null, undefined]);
    if (rand() < 0.2) data.posiciones = [[1, 2]];
  }
  return data;
}

describe('parseRole against the per-pair reference', () => {
  afterEach(() => vi.restoreAllMocks());

  it('produces strictly equal roles for valid random files', () => {
    const rand = mulberry32(7);
    for (let k = 0; k < 300; k++) {
      const data = randomFileData(rand, { corrupt: false });
      const expected = outcome(referenceParseRole, data);
      expect(outcome(parseRole, data)).toStrictEqual(expected);
    }
  });

  it('throws the same errors for invalid random files', () => {
    const rand = mulberry32(11);
    for (let k = 0; k < 600; k++) {
      const data = randomFileData(rand, { corrupt: true });
      const expected = outcome(referenceParseRole, data);
      expect(outcome(parseRole, data)).toStrictEqual(expected);
    }
  });

  it('matches the reference on the spec example and on all-zero and fully negative matrices', () => {
    const zero = clone(SPEC_EXAMPLE);
    zero.matriz = zero.matriz.map((r) => r.map(() => 0));
    zero.tipos = zero.tipos.map((r) => r.map(() => ''));
    const negative = clone(SPEC_EXAMPLE);
    negative.matriz = negative.matriz.map((r, i) => r.map((_, j) => (i === j ? 0 : MIN_VALUE)));
    const typedZero = clone(SPEC_EXAMPLE);
    typedZero.matriz = typedZero.matriz.map((r) => r.map(() => 0));
    for (const data of [SPEC_EXAMPLE, zero, negative, typedZero]) {
      expect(outcome(parseRole, data)).toStrictEqual(outcome(referenceParseRole, data));
    }
  });

  it('ignores the diagonal even when it holds invalid values', () => {
    const data = clone(SPEC_EXAMPLE);
    data.matriz[1][1] = 99;
    data.tipos[2][2] = 5;
    expect(outcome(parseRole, data)).toStrictEqual(outcome(referenceParseRole, data));
    expect(outcome(parseRole, data).role).toBeDefined();
  });

  it('does no per-pair character lookup', () => {
    const data = serializeRole(createDenseRole(60));
    const searches = ['find', 'findIndex', 'indexOf', 'includes', 'some', 'filter'].map((name) => vi.spyOn(Array.prototype, name));
    parseRole(data);
    const calls = searches.map((s) => s.mock.calls.length);
    expect(calls[0]).toBeLessThan(60);
    expect(calls.reduce((a, b) => a + b), `calls: ${calls}`).toBeLessThan((60 * 59) / 10); // one per pair would be 3540
  });

  it('parses a dense 400-character file in well under the cubic time', () => {
    const text = JSON.stringify(serializeRole(createDenseRole(400)));
    const { result: role, ms: elapsed } = cpuTime(() => parseRoleFile(text));
    expect(role.characters).toHaveLength(400);
    expect(Object.keys(role.relations)).toHaveLength(400 * 399);
    expect(elapsed).toBeLessThan(1500);
  });
});

describe('timelines in files', () => {
  function timeline() {
    const role = sampleRole();
    const [ana, beto] = role.characters;
    const hurt = saveStatusDef(role, { name: 'Herido', color: '#f00', symbol: 'H' });
    duplicateScene(role, role.sceneId); // shares the table of scene 1
    setStatus(role, ana.id, hurt.id, true);
    setStatus(role, ana.id, 'muerto', true);
    newScene(role);
    setRelation(role, ana.id, beto.id, { value: -10, type: 'odio' });
    renameScene(role, role.sceneId, { name: 'Huida', label: 'Día 2' });
    showScene(role, role.scenes[1].id);
    return role;
  }

  it('round-trips scenes, statuses, sharing and the scene shown', () => {
    const role = timeline();
    const data = serializeRole(role);
    expect(data.tablas).toHaveLength(2);
    expect(data.escenas.map((e) => e.tabla)).toEqual([0, 0, 1]);
    const loaded = parseRoleFile(JSON.stringify(data));
    expect(serializeRole(loaded)).toEqual(data);
    expect(loaded.scenes[0].relations).toBe(loaded.scenes[1].relations);
    expect(loaded.scenes[0].tableId).toBe(loaded.scenes[1].tableId);
    expect(loaded.sceneId).toBe(loaded.scenes[1].id);
    expect(loaded.relations).toBe(loaded.scenes[1].relations);
    expect(loaded.statuses).toBe(loaded.scenes[1].statuses);
  });

  it('loads a version 1 file as one scene with its matrix', () => {
    const role = parseRole(SPEC_EXAMPLE);
    expect(role.scenes).toHaveLength(1);
    expect(Object.keys(role.scenes[0].relations)).toHaveLength(4);
    expect(role.relations).toBe(role.scenes[0].relations);
  });

  const damaged = {
    'missing tablas': (d) => delete d.tablas,
    'missing escenas': (d) => delete d.escenas,
    'empty escenas': (d) => (d.escenas = []),
    'table index out of range': (d) => (d.escenas[0].tabla = 2),
    'character index out of range in a table': (d) => (d.tablas[0][0][1] = 3),
    'a relation with oneself': (d) => (d.tablas[0][0][1] = 0),
    'value out of range': (d) => (d.tablas[0][0][2] = 11),
    'non-string type': (d) => (d.tablas[0][0][3] = 5),
    'status index out of range': (d) => (d.escenas[1].estados['0'] = [7]),
    'status on a missing character': (d) => (d.escenas[1].estados['9'] = [0]),
    'scene index out of range': (d) => (d.escenaActual = 3),
    'status without name': (d) => (d.estados[1].nombre = ' '),
    'non-string scene name': (d) => (d.escenas[0].nombre = 1),
  };
  for (const [label, damage] of Object.entries(damaged)) {
    it(`rejects ${label} with a Spanish FileFormatError`, () => {
      const data = serializeRole(timeline());
      damage(data);
      expect(() => parseRole(data)).toThrow(FileFormatError);
    });
  }
});
