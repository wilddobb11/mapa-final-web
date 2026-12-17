import { describe, it, expect } from 'vitest';
import { FileFormatError, serializeRole, parseRole, parseRoleFile } from '../src/model/fileFormat.js';
import { createRole, addCharacter, updateCharacter, setRelation, getRelation } from '../src/model/role.js';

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
  it('writes the file format with zero/empty diagonals', () => {
    const data = serializeRole(sampleRole());
    expect(data.formato).toBe('matriz-relaciones');
    expect(data.version).toBe(1);
    expect(data.nombre).toBe('Mi rol');
    expect(data.personajes[0]).toMatchObject({ nombre: 'Ana', visible: true, propiedades: [{ clave: 'Edad', valor: '30' }] });
    expect(data.personajes[2].visible).toBe(false);
    expect(data.matriz).toEqual([
      [0, 8, 0],
      [8, 0, -3],
      [0, 0, 0],
    ]);
    expect(data.tipos[1]).toEqual(['amigos', '', 'rivales']);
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
  bad('unsupported version', (d) => (d.version = 2));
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

  it('rejects more than 300 characters', () => {
    const n = 301;
    const data = {
      formato: 'matriz-relaciones',
      version: 1,
      nombre: 'Grande',
      personajes: Array.from({ length: n }, (_, i) => ({ nombre: `P${i}`, color: '#000000', visible: true, propiedades: [] })),
      matriz: Array.from({ length: n }, () => Array(n).fill(0)),
      tipos: Array.from({ length: n }, () => Array(n).fill('')),
    };
    expect(() => parseRole(data)).toThrow(FileFormatError);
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
