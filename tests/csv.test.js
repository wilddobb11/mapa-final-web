// Reading and writing CSV: quotes, separators, repeated names and attributes.
import { describe, it, expect } from 'vitest';
import { createRole, addCharacter } from '../src/model/role.js';
import { CsvError, parseCsv, exportCharactersToCsv, importCharactersFromCsv, previewCsvImport, decodeCsv, formatImportSummary } from '../src/model/csv.js';
import { addAttribute, addCategory, assign, propertiesOf } from '../src/model/attributes.js';
import { createStore } from '../src/model/store.js';

describe('parseCsv', () => {
  it('parses a semicolon file with BOM and accented names', () => {
    const text = '﻿nombre;edad\r\nÁngel;30\r\nMaría José;25\r\n';
    expect(parseCsv(text)).toEqual([
      ['nombre', 'edad'],
      ['Ángel', '30'],
      ['María José', '25'],
    ]);
  });

  it('keeps a quoted field with the separator as one field', () => {
    expect(parseCsv('nombre,edad\n"Ruiz, Ana",30')).toEqual([
      ['nombre', 'edad'],
      ['Ruiz, Ana', '30'],
    ]);
  });

  it('handles doubled quotes and line breaks inside quotes', () => {
    expect(parseCsv('a,b\n"di ""hola""","l1\nl2"')).toEqual([
      ['a', 'b'],
      ['di "hola"', 'l1\nl2'],
    ]);
  });

  it('ignores blank lines and tolerates \\n', () => {
    expect(parseCsv('a,b\n\n1,2\n\n')).toEqual([
      ['a', 'b'],
      ['1', '2'],
    ]);
  });

  it('picks the separator that appears more in the header', () => {
    expect(parseCsv('a;b;c\n1,5;2;3')).toEqual([
      ['a', 'b', 'c'],
      ['1,5', '2', '3'],
    ]);
  });

  it('keeps a quote inside an unquoted field as text', () => {
    expect(parseCsv('a;b\nAna;12" de alto\nBeto;x')).toEqual([
      ['a', 'b'],
      ['Ana', '12" de alto'],
      ['Beto', 'x'],
    ]);
  });

  it('rejects a quoted field that is never closed instead of swallowing the rows', () => {
    const role = createRole('r');
    expect(() => importCharactersFromCsv(role, 'nombre;edad\n"Ana;30\nBeto;40')).toThrow(CsvError);
    expect(role.characters).toHaveLength(0);
  });
});

describe('importCharactersFromCsv', () => {
  it('imports names, valid colors and properties; empty cells make no property', () => {
    const role = createRole('r');
    const res = importCharactersFromCsv(
      role,
      'nombre,color,edad,ciudad\nAna,#aabbcc,30,\nBeto,#abc,,Lima\nCarla,rojo,22,Quito',
    );
    expect(res).toEqual({ added: 3, skipped: [] });
    const [ana, beto, carla] = role.characters;
    expect(ana.color).toBe('#aabbcc');
    expect(ana.properties).toEqual([{ key: 'edad', value: '30' }]);
    expect(beto.color).toBe('#aabbcc');
    expect(beto.properties).toEqual([{ key: 'ciudad', value: 'Lima' }]);
    expect(carla.color).toMatch(/^#[0-9a-fA-F]{6}$/);
    expect(carla.properties).toEqual([
      { key: 'edad', value: '22' },
      { key: 'ciudad', value: 'Quito' },
    ]);
  });

  it('matches the nombre header case-insensitively, also after a BOM', () => {
    const role = createRole('r');
    const res = importCharactersFromCsv(role, '﻿  NOMBRE ;edad\nAna;3');
    expect(res.added).toBe(1);
    expect(role.characters[0].name).toBe('Ana');
  });

  it('skips existing, repeated and empty names with Spanish reasons', () => {
    const role = createRole('r');
    addCharacter(role, { name: 'Ana' });
    const res = importCharactersFromCsv(role, 'nombre,edad\nana,1\nBeto,2\nbeto,3\n  ,4\nCarla,5');
    expect(res.added).toBe(2);
    expect(role.characters.map((c) => c.name)).toEqual(['Ana', 'Beto', 'Carla']);
    expect(res.skipped).toHaveLength(3);
    expect(res.skipped[0]).toEqual({ name: 'ana', reason: 'Ya existe en el rol.' });
    expect(res.skipped[1]).toEqual({ name: 'beto', reason: 'Repetido en el archivo.' });
    expect(res.skipped[2]).toEqual({ name: '', reason: 'Nombre vacío.' });
  });

  it('ignores rows with all cells empty and pads short rows', () => {
    const role = createRole('r');
    const res = importCharactersFromCsv(role, 'nombre;a;b\n;;\nAna\nBeto;x');
    expect(res).toEqual({ added: 2, skipped: [] });
    expect(role.characters[1].properties).toEqual([{ key: 'a', value: 'x' }]);
  });

  it('returns added 0 for a header-only file', () => {
    const role = createRole('r');
    expect(importCharactersFromCsv(role, 'nombre,color\n')).toEqual({ added: 0, skipped: [] });
  });

  it('throws CsvError without nombre header and leaves the role unchanged', () => {
    const role = createRole('r');
    addCharacter(role, { name: 'Ana' });
    expect(() => importCharactersFromCsv(role, 'name,edad\nBeto,3')).toThrow(CsvError);
    expect(role.characters).toHaveLength(1);
  });

  it('throws CsvError on an empty file', () => {
    const role = createRole('r');
    expect(() => importCharactersFromCsv(role, '')).toThrow(CsvError);
    expect(() => importCharactersFromCsv(role, '﻿\n\n')).toThrow(/vacío/);
  });

  it('imports a file that brings the role past 300 characters', () => {
    const role = createRole('r');
    for (let i = 0; i < 299; i++) addCharacter(role, { name: `P${i}` });
    const rows = Array.from({ length: 301 }, (_, i) => `Nuevo${i}`).join('\n');
    const result = importCharactersFromCsv(role, `nombre\n${rows}`);
    expect(result.added).toBe(301);
    expect(role.characters).toHaveLength(600);
  });

  it('stores HTML names verbatim', () => {
    const role = createRole('r');
    importCharactersFromCsv(role, 'nombre\n<b>x</b>');
    expect(role.characters[0].name).toBe('<b>x</b>');
  });

  it('imports an Excel-style personajes.csv (semicolons, BOM, CRLF, accents)', () => {
    const text =
      '﻿nombre;color;edad;ocupación\r\n' +
      'José Núñez;#e76f51;34;Panadero\r\n' +
      '"Ruiz; Ana";;28;"Profesora de ""arte"""\r\n' +
      ';;;\r\n';
    const role = createRole('r');
    const res = importCharactersFromCsv(role, text);
    expect(res).toEqual({ added: 2, skipped: [] });
    expect(role.characters[0]).toMatchObject({ name: 'José Núñez', color: '#e76f51' });
    expect(role.characters[1].name).toBe('Ruiz; Ana');
    expect(role.characters[1].properties).toEqual([
      { key: 'edad', value: '28' },
      { key: 'ocupación', value: 'Profesora de "arte"' },
    ]);
  });
});

describe('previewCsvImport', () => {
  it('returns the summary of importCharactersFromCsv and leaves the role untouched', () => {
    const role = createRole('R');
    addCharacter(role, { name: 'Ana' });
    const before = structuredClone(role);
    const text = 'nombre,edad\nana,1\nBeto,2\nbeto,3\n  ,4\nCarla,5';
    const expected = importCharactersFromCsv(structuredClone(role), text);
    expect(previewCsvImport(role, text)).toEqual(expected);
    expect(role).toEqual(before);
  });

  it('throws the same errors as the import', () => {
    const role = createRole('R');
    expect(() => previewCsvImport(role, '')).toThrow(CsvError);
    expect(() => previewCsvImport(role, 'x,y\n1,2')).toThrow(CsvError);
  });
});

describe('decodeCsv', () => {
  it('decodes UTF-8 and drops the BOM', () => {
    expect(decodeCsv(new TextEncoder().encode('﻿nombre\nÁngel'))).toBe('nombre\nÁngel');
  });

  it('falls back to Windows-1252', () => {
    // "José;Núñez €" as written by Excel on Spanish Windows.
    const bytes = new Uint8Array([0x4a, 0x6f, 0x73, 0xe9, 0x3b, 0x4e, 0xfa, 0xf1, 0x65, 0x7a, 0x20, 0x80]);
    expect(decodeCsv(bytes)).toBe('José;Núñez €');
  });
});

describe('formatImportSummary', () => {
  it('reports how many were added', () => {
    expect(formatImportSummary({ added: 3, skipped: [] })).toBe('Personajes añadidos: 3.');
  });

  it('lists skipped rows with their reason', () => {
    const skipped = [{ name: 'Ana', reason: 'Ya existe en el rol.' }, { name: '', reason: 'Nombre vacío.' }];
    expect(formatImportSummary({ added: 0, skipped })).toBe(
      'Personajes añadidos: 0.\nFilas omitidas: 2.\n- Ana: Ya existe en el rol.\n- (sin nombre): Nombre vacío.',
    );
  });

  it('cuts a long list', () => {
    const skipped = Array.from({ length: 25 }, (_, i) => ({ name: `P${i}`, reason: 'x' }));
    const lines = formatImportSummary({ added: 0, skipped }).split('\n');
    expect(lines).toHaveLength(23);
    expect(lines.at(-1)).toBe('… y 5 más.');
  });
});

describe('exportCharactersToCsv', () => {
  it('writes nombre, color and one column per property key, with semicolons', () => {
    const role = createRole('R');
    addCharacter(role, { name: 'Ana', color: '#ff0000', properties: [{ key: 'edad', value: '30' }] });
    addCharacter(role, { name: 'Ruiz; Luis', color: '#00ff00', properties: [{ key: 'clan', value: 'a "b"' }] });
    expect(exportCharactersToCsv(role)).toBe('nombre;color;edad;clan\r\nAna;#ff0000;30;\r\n"Ruiz; Luis";#00ff00;;"a ""b"""\r\n');
  });

  it('marks cells that start like a formula so spreadsheets do not run them', () => {
    const role = createRole('R');
    addCharacter(role, { name: '=SUM(A1)', color: '#0000ff', properties: [{ key: 'nota', value: '@x' }] });
    expect(exportCharactersToCsv(role)).toBe("nombre;color;nota\r\n'=SUM(A1);#0000ff;'@x\r\n");
  });

  it('is read back by the importer: same names, colors and properties', () => {
    const role = createRole('R');
    addCharacter(role, { name: 'Ana', color: '#ff0000', properties: [{ key: 'edad', value: '30' }] });
    addCharacter(role, { name: 'María; José', properties: [{ key: 'nota', value: 'línea 1\nlínea 2' }] });
    const copy = createRole('Copia');
    importCharactersFromCsv(copy, exportCharactersToCsv(role));
    expect(copy.characters.map((c) => [c.name, c.color, c.properties])).toEqual(role.characters.map((c) => [c.name, c.color, c.properties]));
  });
});

describe('two properties with the same name', () => {
  it('both survive an export and an import', async () => {
    const { createRole, addCharacter } = await import('../src/model/role.js');
    const { exportCharactersToCsv, importCharactersFromCsv } = await import('../src/model/csv.js');
    const properties = [{ key: 'Alias', value: 'Sombra' }, { key: 'Clase', value: 'Espía' }, { key: 'Alias', value: 'Cuervo' }];
    const role = createRole('r');
    addCharacter(role, { name: 'Nyx', properties });
    addCharacter(role, { name: 'Vex', properties: [{ key: 'Alias', value: 'Oro' }] });
    const copy = createRole('copia');
    importCharactersFromCsv(copy, exportCharactersToCsv(role));
    expect(copy.characters.map((c) => c.properties.filter((p) => p.key === 'Alias').map((p) => p.value))).toEqual([['Sombra', 'Cuervo'], ['Oro']]);
  });
});

describe('line ends and separators', () => {
  const rows = [['nombre', 'a'], ['Ana', '1'], ['Luis', '2']];

  it('reads every kind of line end, with or without one at the end', () => {
    for (const nl of ['\n', '\r\n', '\r']) {
      const text = rows.map((r) => r.join(';')).join(nl);
      expect(parseCsv(text), JSON.stringify(nl)).toEqual(rows);
      expect(parseCsv(text + nl), JSON.stringify(nl)).toEqual(rows);
    }
  });

  it('keeps a last row that has one cell or ends empty', () => {
    expect(parseCsv('nombre\nAna')).toEqual([['nombre'], ['Ana']]);
    expect(parseCsv('a,b\n1,')).toEqual([['a', 'b'], ['1', '']]);
  });

  it('takes the separator from the first line only', () => {
    expect(parseCsv('a;b\r1,2,3,4;5')).toEqual([['a', 'b'], ['1,2,3,4', '5']]);
  });
});

describe('a CSV written by the app, read back', () => {
  it('gives the same names and properties, with nothing added for those that look like formulas', () => {
    const role = createRole('R');
    const names = ['-5', '=1+1', '@Juan', '+34', "'=ya", "'comillas'", 'Ana'];
    for (const name of names) addCharacter(role, { name, color: '#336699', properties: [{ key: '+clave', value: '=valor' }] });
    const csv = exportCharactersToCsv(role);
    expect(importCharactersFromCsv(role, csv).added).toBe(0);
    const other = createRole('S');
    importCharactersFromCsv(other, csv);
    expect(other.characters.map((c) => c.name)).toEqual(names);
    expect(other.characters[0].properties).toEqual([{ key: '+clave', value: '=valor' }]);
  });
});

describe('attributes in a CSV', () => {
  function withCountry(role = createRole('R')) {
    const { id } = addAttribute(role, 'Nacionalidad');
    const chile = addCategory(role, id, 'Chileno', '#ff0000');
    return { role, id, chile };
  }
  const all = (role) => role.characters.map((c) => [c.name, propertiesOf(role, c).map((p) => `${p.key}=${p.value}`)]);

  it('a column named like an attribute assigns, and creates the categories that are missing', () => {
    const { role, id, chile } = withCountry();
    importCharactersFromCsv(role, 'nombre;NACIONALIDAD;edad\nAna;chileno;30\nBeto;Peruano;\nCarla;;5\nDan;PERUANO;');
    expect(role.attributes[0].categories.map((c) => c.name)).toEqual(['Chileno', 'Peruano']);
    expect(role.characters[0].categories).toEqual({ [id]: chile.id });
    expect(all(role)).toEqual([
      ['Ana', ['edad=30', 'Nacionalidad=Chileno']],
      ['Beto', ['Nacionalidad=Peruano']],
      ['Carla', ['edad=5']],
      ['Dan', ['Nacionalidad=Peruano']],
    ]);
  });

  it('only the first such column assigns; later ones stay free properties', () => {
    const { role } = withCountry();
    importCharactersFromCsv(role, 'nombre;nacionalidad;nacionalidad\nAna;Chileno;de adopción');
    expect(all(role)).toEqual([['Ana', ['nacionalidad=de adopción', 'Nacionalidad=Chileno']]]);
  });

  it('other columns, and any column of a list without attributes, stay free properties', () => {
    const role = createRole('R');
    importCharactersFromCsv(role, 'nombre;nacionalidad\nAna;Chileno');
    expect(role.characters[0].properties).toEqual([{ key: 'nacionalidad', value: 'Chileno' }]);
    expect(role.attributes).toEqual([]);
  });

  it('a skipped row creates no category', () => {
    const { role } = withCountry();
    addCharacter(role, { name: 'Ana' });
    importCharactersFromCsv(role, 'nombre;nacionalidad\nana;Peruano\n;Boliviano');
    expect(role.attributes[0].categories).toHaveLength(1);
  });

  it('writes one column per attribute, even an empty one, before those of the properties', () => {
    const { role, id, chile } = withCountry();
    addAttribute(role, 'bando');
    const ana = addCharacter(role, { name: 'Ana', color: '#ff0000', properties: [{ key: 'edad', value: '30' }] });
    addCharacter(role, { name: 'Beto', color: '#00ff00' });
    assign(role, [ana.id], id, chile.id);
    expect(exportCharactersToCsv(role)).toBe('nombre;color;Nacionalidad;bando;edad\r\nAna;#ff0000;Chileno;;30\r\nBeto;#00ff00;;;\r\n');
  });

  it('gives back the same data, also with free properties named like an attribute, and odd names', () => {
    const build = (role) => {
      const ids = ['Nacionalidad', 'color', 'nombre', '=suma', 'a;"b"'].map((name) => addAttribute(role, name).id);
      return ids;
    };
    const role = createRole('R');
    const ids = build(role);
    const add = (name, ...properties) => addCharacter(role, { name, color: '#123456', properties: properties.map(([key, value]) => ({ key, value })) }).id;
    const ana = add('Ana', ['nacionalidad', 'de adopción'], ['Nacionalidad', 'otra']);
    add('Beto', ['Nacionalidad', 'solo libre']);
    ids.forEach((id, i) => assign(role, [ana], id, addCategory(role, id, ['Chileno', 'rojo', 'x', '-5', "'ya"][i]).id));
    const copy = createRole('S');
    build(copy);
    importCharactersFromCsv(copy, exportCharactersToCsv(role));
    expect(all(copy).map(([name, list]) => [name, list.sort()])).toEqual(all(role).map(([name, list]) => [name, list.sort()]));
    expect(copy.characters.map((c) => c.color)).toEqual(['#123456', '#123456']);
  });

  it('the preview changes nothing, and the import is one undo step', () => {
    const store = createStore();
    store.commit((r) => void withCountry(r));
    const role = store.activeRole();
    const before = structuredClone(role);
    const text = 'nombre;nacionalidad\nAna;Peruano\nBeto;Chileno';
    expect(previewCsvImport(role, text)).toEqual({ added: 2, skipped: [] });
    expect(role).toEqual(before);
    store.commit((r) => importCharactersFromCsv(r, text));
    expect(role.attributes[0].categories).toHaveLength(2);
    store.undo();
    expect(role).toEqual({ ...before, modifiedAt: role.modifiedAt }); // undoing is a change too
  });
});
