// What the search box suggests; every suggestion finds something.
import { describe, it, expect } from 'vitest';
import { addAttribute, addCategory, assign } from '../src/model/attributes.js';
import { addCharacter, createRole } from '../src/model/role.js';
import { searchRole } from '../src/model/search.js';
import { MAX_SHOWN, suggest, suggestionIndex } from '../src/model/suggestions.js';
import { cpuTime } from './cpuTime.js';

const prop = (key, value) => ({ key, value });

// Properties, one attribute ("bando") and three relation types.
function sample() {
  const role = createRole('R');
  const add = (name, ...properties) => addCharacter(role, { name, properties }).id;
  const ana = add('Ana', prop('Facción', 'Rebeldes'), prop('edad', '30'));
  const luis = add('Luis', prop('faccion', 'rebeldes'), prop('edad', '4'));
  const eva = add('Eva', prop('facción', 'Aliados'), prop('', 'zurda'), prop('nota', ''));
  const { id } = addAttribute(role, 'bando');
  assign(role, [ana, luis], id, addCategory(role, id, 'Norte').id);
  assign(role, [eva], id, addCategory(role, id, 'Aliado').id);
  addCategory(role, id, 'Vacía');
  role.relations = { [`${ana}|${luis}`]: { v: 5, t: 'aliados' }, [`${luis}|${eva}`]: { v: 1, t: 'ex' }, [`${eva}|${ana}`]: { v: 0, t: 'Amigo de Ana' }, [`${eva}|${luis}`]: { v: 3, t: '' } };
  return { role, id, ana, luis, eva };
}

// "title: label (count), ..." for each group.
const shown = (role, text) =>
  suggest(suggestionIndex(role), text).map(({ title, items, more }) => `${title}: ${items.map((i) => (i.count ? `${i.label} (${i.count})` : i.label)).join(', ')}${more ? ` +${more}` : ''}`);

describe('suggest', () => {
  it('an empty box shows what the list has', () => {
    const { role } = sample();
    expect(shown(role, '  ')).toEqual(['Atributos: bando', 'Propiedades: edad, Facción, nota', 'Relaciones: aliados, Amigo de Ana']);
  });

  it('leaves out the groups with nothing, and everything in an empty list', () => {
    const role = createRole('R');
    expect(shown(role, '')).toEqual([]);
    addCharacter(role, { name: 'Ana', properties: [prop('edad', '3')] });
    addAttribute(role, 'sin nadie');
    expect(shown(role, '')).toEqual(['Propiedades: edad']);
  });

  it('a chosen property or attribute lists its values, with how many have each', () => {
    const { role } = sample();
    expect(shown(role, 'faccion')).toEqual(['Facción: Aliados (1), Rebeldes (2)']);
    expect(shown(role, 'Bando ')).toEqual(['bando: Norte (2), Aliado (1)']); // in the order of the attribute
    expect(shown(role, 'edad')).toEqual(['edad: 4 (1), 30 (1)']);
    expect(shown(role, 'nota')).toEqual([]);
  });

  it('typing narrows names of properties, values, relation types and characters', () => {
    const { role } = sample();
    expect(shown(role, 'ALI')).toEqual(['Valores: bando: Aliado (1), Facción: Aliados (1)', 'Relaciones: aliados']);
    expect(shown(role, 'facc')).toEqual(['Propiedades: Facción']);
    expect(shown(role, 'facc reb')).toEqual(['Valores: Facción: Rebeldes (2)']);
    expect(shown(role, 'ana')).toEqual(['Relaciones: Amigo de Ana', 'Personajes: Ana']);
    expect(shown(role, 'zur')).toEqual(['Valores: zurda (1)']);
    expect(shown(role, 'xyz')).toEqual([]);
  });

  it('gives the text to write, and says which ones go on to their values', () => {
    const { role } = sample();
    const items = (text) => suggest(suggestionIndex(role), text).flatMap((g) => g.items.map((i) => [i.text, i.opens]));
    expect(items('')).toEqual([['bando', true], ['edad', true], ['Facción', true], ['nota', false], ['aliados', false], ['Amigo de Ana', false]]);
    expect(items('bando')).toEqual([['bando Norte', false], ['bando Aliado', false]]);
  });

  it('an attribute and a property with the same name are offered once, with the values of both', () => {
    const { role } = sample();
    addCharacter(role, { name: 'Zoe', properties: [prop('Bando', 'sur'), prop('BANDO', 'norte')] });
    expect(shown(role, '')[0]).toBe('Atributos: bando');
    expect(shown(role, '')[1]).not.toMatch(/bando/i);
    expect(shown(role, 'bando')).toEqual(['bando: Norte (3), Aliado (1), sur (1)']);
  });

  it('a character counts once for a value repeated in it', () => {
    const role = createRole('R');
    addCharacter(role, { name: 'Ana', properties: [prop('arma', 'arco'), prop('Arma', 'Arco')] });
    expect(shown(role, 'arma')).toEqual(['arma: arco (1)']);
  });

  it('shows a limited number of each group and says how many are left', () => {
    const role = createRole('R');
    for (let i = 0; i < MAX_SHOWN + 7; i++) addCharacter(role, { name: `P${i}`, properties: [prop('n', `v${i}`)] });
    const [group] = suggest(suggestionIndex(role), 'n');
    expect([group.items.length, group.more]).toEqual([MAX_SHOWN, 7]);
  });

  it('is fast on 2500 characters with thousands of values', () => {
    const role = createRole('R');
    for (let i = 0; i < 2500; i++) addCharacter(role, { name: `P${i}`, properties: Array.from({ length: 5 }, (_, k) => prop(`k${k}`, `valor ${i} ${k}`)) });
    const { result: index, ms: building } = cpuTime(() => suggestionIndex(role));
    expect(building).toBeLessThan(1000);
    expect(cpuTime(() => suggest(index, 'valor 12')).ms).toBeLessThan(200);
  });
});

describe('every suggestion finds something', () => {
  const check = (role, texts) => {
    const index = suggestionIndex(role);
    let n = 0;
    for (const text of texts) {
      for (const { title, items } of suggest(index, text)) {
        for (const item of items) {
          expect(item.text).not.toMatch(/[\r\n]/); // the box would drop it and join the words
          const found = searchRole(role, item.text);
          expect(found?.ids.size, `${title}: "${item.text}" after "${text}"`).toBeGreaterThanOrEqual(Math.max(1, item.count ?? 0));
          n++;
        }
      }
    }
    return n;
  };

  it('in the sample', () => {
    const { role } = sample();
    expect(check(role, ['', 'faccion', 'bando', 'edad', 'nota', 'a', 'e', 'ali'])).toBeGreaterThan(20);
  });

  it('with words shared by names, properties, values and relation types, and odd characters', () => {
    const words = ['aliado', 'aliados', 'Rey', '5', '-3', '100', 'de', 'ex', 'ex-pareja', 'amigo/rival', 'Ñu', 'ÁRBOL', ':', 'a:b', 'alto\nrubio', 'uno\r\n dos', '__proto__', 'constructor', 'hijo de 5', '5 amigos', 'amigos 5', '  ', ''];
    let seed = 7;
    const pick = () => words[(seed = (seed * 1103515245 + 12345) % 2147483648) % words.length];
    let n = 0;
    for (let round = 0; round < 60; round++) {
      const role = createRole('R');
      const ids = Array.from({ length: 6 }, (_, i) => addCharacter(role, { name: `${pick()} ${pick()} ${i}`, properties: [prop(pick(), pick()), prop(pick(), `${pick()} ${pick()}`)] }).id);
      const { id } = addAttribute(role, `${pick()} x`);
      assign(role, ids.slice(0, 2), id, addCategory(role, id, `${pick()} y`).id);
      for (let i = 0; i < 5; i++) role.relations[`${ids[i]}|${ids[i + 1]}`] = { v: (i * 3) % 7, t: `${pick()} ${pick()}`.trim() };
      n += check(role, ['', ...words]);
    }
    expect(n).toBeGreaterThan(3000);
  });
});
