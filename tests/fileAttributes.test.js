// Attributes in the .json file, and damaged ones.
import { describe, it, expect } from 'vitest';
import { serializeRole, parseRole, FileFormatError } from '../src/model/fileFormat.js';
import { createRole, addCharacter } from '../src/model/role.js';
import { addAttribute, addCategory, assign, colorOf, propertiesOf, removeAttribute, setCategoryColored, setColorBy } from '../src/model/attributes.js';

// Two attributes; Ana has both, Luis one, Eva none. The maps are colored by the second one.
function roleWithAttributes() {
  const role = createRole('R');
  const [ana, luis] = ['Ana', 'Luis', 'Eva'].map((name) => addCharacter(role, { name, color: '#111111' }).id);
  const sex = addAttribute(role, 'sexo');
  const woman = addCategory(role, sex.id, 'Mujer', '#aa00aa');
  const country = addAttribute(role, 'nacionalidad');
  addCategory(role, country.id, 'Chileno', '#ff0000');
  const vene = addCategory(role, country.id, 'Venezolano', '#00ff00');
  assign(role, [ana], sex.id, woman.id);
  assign(role, [ana, luis], country.id, vene.id);
  setColorBy(role, country.id);
  return role;
}

const written = (role) => JSON.parse(JSON.stringify(serializeRole(role)));

describe('attributes in the file', () => {
  it('writes version 8, everything by index', () => {
    const data = written(roleWithAttributes());
    expect(data.version).toBe(8);
    expect(data.atributos).toEqual([
      { nombre: 'sexo', categorias: [{ nombre: 'Mujer', color: '#aa00aa' }] },
      { nombre: 'nacionalidad', categorias: [{ nombre: 'Chileno', color: '#ff0000' }, { nombre: 'Venezolano', color: '#00ff00' }] },
    ]);
    expect(data.personajes.map((p) => p.categorias)).toEqual([{ 0: 0, 1: 1 }, { 1: 1 }, undefined]);
    expect(data.colorearPor).toBe(1);
  });

  it('round-trips attributes, assignments and the coloring', () => {
    const role = roleWithAttributes();
    const loaded = parseRole(written(role));
    expect(written(loaded)).toEqual(written(role));
    expect(loaded.characters.map((c) => propertiesOf(loaded, c))).toEqual(role.characters.map((c) => propertiesOf(role, c)));
    expect(loaded.characters.map((c) => colorOf(loaded, c))).toEqual(['#00ff00', '#00ff00', null]);
  });

  it('keeps which categories do not color', () => {
    const role = roleWithAttributes();
    setCategoryColored(role, role.attributes[1].categories[1].id, false);
    const data = written(role);
    expect(data.atributos[1].categorias).toEqual([{ nombre: 'Chileno', color: '#ff0000' }, { nombre: 'Venezolano', color: '#00ff00', sinColorear: true }]);
    const loaded = parseRole(data);
    expect(written(loaded)).toEqual(data);
    expect(colorOf(loaded, loaded.characters[0])).toBeNull();
  });

  it('leaves the coloring out for the own color, also when the chosen attribute was deleted', () => {
    expect('colorearPor' in written(createRole('R'))).toBe(false);
    const role = roleWithAttributes();
    removeAttribute(role, role.colorBy);
    const data = written(role);
    expect('colorearPor' in data).toBe(false);
    const loaded = parseRole(data);
    expect(loaded.colorBy).toBeUndefined();
    expect(colorOf(loaded, loaded.characters[0])).toBe('#111111');
  });

  it.each([2, 3, 4, 5, 6, 7])('loads version %i files with no attributes', (version) => {
    const data = written(createRole('Viejo'));
    delete data.atributos;
    data.version = version;
    expect(parseRole(data).attributes).toEqual([]);
  });

  it('loads version 1 files with no attributes', () => {
    const data = { formato: 'matriz-relaciones', version: 1, nombre: 'V', personajes: [{ nombre: 'Ana' }], matriz: [[0]], tipos: [['']] };
    expect(parseRole(data).attributes).toEqual([]);
  });

  const broken = [
    ['no attributes', (d) => delete d.atributos],
    ['a list that is not one', (d) => (d.atributos = {})],
    ['an attribute that is not an object', (d) => (d.atributos[0] = null)],
    ['an attribute without a name', (d) => (d.atributos[0].nombre = ' ')],
    ['a repeated attribute', (d) => (d.atributos[0].nombre = 'NACIONALIDAD')],
    ['categories that are not a list', (d) => (d.atributos[0].categorias = 'x')],
    ['a category that is not an object', (d) => (d.atributos[0].categorias[0] = null)],
    ['a repeated category', (d) => (d.atributos[1].categorias[0].nombre = 'venezolano')],
    ['a bad color', (d) => (d.atributos[0].categorias[0].color = 'red')],
    ['an assignment that is not an object', (d) => (d.personajes[0].categorias = [0])],
    ['an unknown attribute index', (d) => (d.personajes[0].categorias = { 9: 0 })],
    ['a hostile attribute index', (d) => (d.personajes[0].categorias = JSON.parse('{"__proto__":0}'))],
    ['an unknown category index', (d) => (d.personajes[0].categorias = { 0: 9 })],
    ['a category index that is not a number', (d) => (d.personajes[0].categorias = { 0: '0' })],
    ['a wrong mark of no color', (d) => (d.atributos[1].categorias[0].sinColorear = 'si')],
    ['an unknown coloring', (d) => (d.colorearPor = 9)],
  ];
  it.each(broken)('refuses %s', (_, spoil) => {
    const data = written(roleWithAttributes());
    spoil(data);
    expect(() => parseRole(data)).toThrow(FileFormatError);
  });
});
