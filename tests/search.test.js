// What the search matches, words and speed included.
import { describe, it, expect } from 'vitest';
import { createRole, addCharacter, setRelation } from '../src/model/role.js';
import { parseQuery, matchCharacter, typeWords, searchRole } from '../src/model/search.js';
import { addAttribute, addCategory, assign } from '../src/model/attributes.js';
import { cpuTime } from './cpuTime.js';

const person = (name, properties = []) => ({ name, properties });
const prop = (key, value) => ({ key, value });

// Ana: amigos (5) with Bea both ways; sees Carl as enemy (-3, one way); Bea and Dan are "rivales" (-5).
function sample() {
  const role = createRole('test');
  const ids = {};
  for (const [name, properties] of [
    ['Ana', [prop('magia', 'fuego')]],
    ['Bea', []],
    ['Carl', [prop('edad', '5')]],
    ['Dan', []],
  ]) {
    ids[name] = addCharacter(role, { name, properties }).id;
  }
  const relate = (a, b, value, type, mutual) => setRelation(role, ids[a], ids[b], { value, type }, mutual);
  relate('Ana', 'Bea', 5, 'amigas', true);
  relate('Ana', 'Carl', -3, 'enemigos', false);
  relate('Bea', 'Dan', -5, 'rivales', true);
  relate('Carl', 'Dan', 7, 'amigos', true);
  return { role, ids };
}

function run(text) {
  const { role, ids } = sample();
  const result = searchRole(role, text);
  if (!result) return null;
  const names = Object.fromEntries(Object.entries(ids).map(([name, id]) => [id, name]));
  return {
    names: [...result.ids].map((id) => names[id]).sort(),
    relations: [...result.relations].map((key) => key.split('|').map((id) => names[id]).join('>')).sort(),
  };
}

describe('parseQuery', () => {
  it('lowercases, drops accents and splits on spaces and colons', () => {
    expect(parseQuery('  Edad: 30 ')).toEqual(['edad', '30']);
    expect(parseQuery('ÁNGEL')).toEqual(['angel']);
    expect(parseQuery(' : ')).toEqual([]);
  });
});

describe('matchCharacter', () => {
  const ana = person('Ana', [prop('edad', '30'), prop('magia', 'Fuego')]);

  it('matches the name, a key, a value, or key and value of one property', () => {
    for (const text of ['ana', 'magia', 'fuego', 'edad 30', 'edad: 30', 'Ana edad 30']) {
      expect(matchCharacter(ana, parseQuery(text)), text).toBe(true);
    }
  });

  it('does not join two different properties', () => {
    for (const text of ['edad fuego', 'magia 30', 'luis']) {
      expect(matchCharacter(ana, parseQuery(text)), text).toBe(false);
    }
  });

  it('copes with no properties and with empty keys or values', () => {
    expect(matchCharacter(person('Ana'), ['ana'])).toBe(true);
    expect(matchCharacter(person('Ana'), ['magia'])).toBe(false);
    expect(matchCharacter(person('Ana', [{ key: '', value: 'x' }, {}]), ['x'])).toBe(true);
  });

  it('is fast on 2500 characters with 5 properties each', () => {
    const many = Array.from({ length: 2500 }, (_, i) => person(`P${i}`, Array.from({ length: 5 }, (_, j) => prop(`k${j}`, `v${i}`))));
    const { ms } = cpuTime(() => many.forEach((c) => matchCharacter(c, ['k4', 'v2499'])));
    expect(ms).toBeLessThan(20 * 3); // 20 ms budget, slack for a slower machine
  });
});

describe('typeWords', () => {
  it('collects the stems of every word of the types, short ones as written', () => {
    const { role, ids } = sample();
    setRelation(role, ids.Dan, ids.Ana, { value: 1, type: 'en deuda' });
    expect([...typeWords(role)].sort()).toEqual(['amig', 'deud', 'en', 'enemig', 'rival']);
  });
});

describe('searchRole', () => {
  it('is null for an empty query', () => {
    expect(run('')).toBeNull();
    expect(run(' : ')).toBeNull();
  });

  it('finds characters and no relations for plain words', () => {
    expect(run('magia')).toEqual({ names: ['Ana'], relations: [] });
  });

  it('finds relations by type, ignoring gender and number', () => {
    const expected = { names: ['Ana', 'Bea', 'Carl', 'Dan'], relations: ['Ana>Bea', 'Bea>Ana', 'Carl>Dan', 'Dan>Carl'] };
    expect(run('amigos')).toEqual(expected);
    expect(run('Amiga')).toEqual(expected);
    expect(run('rival').relations).toEqual(['Bea>Dan', 'Dan>Bea']);
  });

  it('takes the number after a type as the exact value', () => {
    expect(run('amigos 5')).toEqual({ names: ['Ana', 'Bea'], relations: ['Ana>Bea', 'Bea>Ana'] });
    expect(run('enemigos -3')).toEqual({ names: ['Ana', 'Carl'], relations: ['Ana>Carl'] });
    expect(run('amigos 4')).toEqual({ names: [], relations: [] });
    expect(run('amigos 5 7')).toEqual({ names: [], relations: [] });
  });

  it('uses the other words to say whose relations', () => {
    expect(run('Ana enemigos')).toEqual({ names: ['Ana', 'Carl'], relations: ['Ana>Carl'] });
    expect(run('Carl enemigos')).toEqual({ names: ['Ana', 'Carl'], relations: ['Ana>Carl'] });
    expect(run('magia amigos')).toEqual({ names: ['Ana', 'Bea'], relations: ['Ana>Bea', 'Bea>Ana'] });
    expect(run('Dan enemigos')).toEqual({ names: [], relations: [] });
    // A number that is not right after a type belongs to the other words.
    expect(run('edad 5 amigos')).toEqual({ names: ['Carl', 'Dan'], relations: ['Carl>Dan', 'Dan>Carl'] });
  });

  it('treats a lone number as both a value and a text', () => {
    expect(run('-3')).toEqual({ names: ['Ana', 'Carl'], relations: ['Ana>Carl'] });
    // Carl has "edad 5"; Ana and Bea are related with 5.
    expect(run('5')).toEqual({ names: ['Ana', 'Bea', 'Carl'], relations: ['Ana>Bea', 'Bea>Ana'] });
  });

  it('finds a relation with a type and value 0', () => {
    const { role, ids } = sample();
    setRelation(role, ids.Dan, ids.Ana, { value: 0, type: 'vecinos' });
    expect([...searchRole(role, 'vecinos').relations]).toEqual([`${ids.Dan}|${ids.Ana}`]);
  });
});

describe('relation types with short words, short roots and punctuation', () => {
  function found(type, query) {
    const role = createRole('t');
    const a = addCharacter(role, { name: 'Ana' }).id;
    const b = addCharacter(role, { name: 'Brom' }).id;
    setRelation(role, a, b, { value: 3, type });
    return searchRole(role, query).relations.size === 1;
  }

  it('finds a type by its own text, short words included', () => {
    for (const [type, query] of [
      ['hijo de', 'hijo de'],
      ['hijo de', 'Ana hijo de'],
      ['compañeros de trabajo', 'compañeros de trabajo'],
      ['amigos', 'amigo de Ana'],
      ['en deuda', 'en deuda'],
    ]) {
      expect(found(type, query), `${type} / ${query}`).toBe(true);
    }
  });

  it('ignores plural endings on three-letter words', () => {
    for (const [type, query] of [['tío', 'tíos'], ['tíos', 'tío'], ['tía', 'tías']]) {
      expect(found(type, query), `${type} / ${query}`).toBe(true);
    }
  });

  it('splits types on punctuation, and still matches the whole token', () => {
    for (const [type, query] of [
      ['amigos, socios', 'amigos'],
      ['amigo/rival', 'rivales'],
      ['(amigos)', 'amigo'],
      ['ex-pareja', 'pareja'],
      ['ex-pareja', 'ex-pareja'],
    ]) {
      expect(found(type, query), `${type} / ${query}`).toBe(true);
    }
  });
});

describe('connectors in relation queries', () => {
  const role = createRole('t');
  const [a, b, c] = ['Ana', 'Brom', 'Cai'].map((name) => addCharacter(role, { name }).id);
  setRelation(role, a, b, { value: 5, type: 'amigos' });
  setRelation(role, a, c, { value: 5, type: 'hijo de' });
  setRelation(role, b, c, { value: 2, type: 'casada con' });
  setRelation(role, c, b, { value: 1, type: 'amigo del alma' });

  it('are ignored even when a type contains them', () => {
    expect([...searchRole(role, 'amigos con Ana').relations]).toEqual([`${a}|${b}`]);
    expect([...searchRole(role, 'hijo del Ana').relations]).toEqual([`${a}|${c}`]);
    expect(searchRole(role, 'con').relations.size).toBe(0);
  });

  it('do not separate a type from its value', () => {
    expect([...searchRole(role, 'hijo de 5').relations]).toEqual([`${a}|${c}`]);
  });
});

describe('attributes', () => {
  // Ana is "Chileno", "sur"; Bea is "Venezolano"; Carl has none.
  function withAttributes() {
    const { role, ids } = sample();
    const country = addAttribute(role, 'Nacionalidad').id;
    const side = addAttribute(role, 'bando').id;
    assign(role, [ids.Ana], country, addCategory(role, country, 'Chileno').id);
    assign(role, [ids.Bea], country, addCategory(role, country, 'Venezolano').id);
    assign(role, [ids.Ana], side, addCategory(role, side, 'súr').id);
    return (text) => Object.keys(ids).filter((name) => searchRole(role, text).ids.has(ids[name]));
  }

  it('are found by category, by attribute and by both, like a property', () => {
    const find = withAttributes();
    expect(find('chileno')).toEqual(['Ana']);
    expect(find('nacionalidad chileno')).toEqual(['Ana']);
    expect(find('nacionalidad: venez')).toEqual(['Bea']);
    expect(find('nacionalidad')).toEqual(['Ana', 'Bea']);
    expect(find('ana sur')).toEqual(['Ana']);
    expect(find('magia fuego')).toEqual(['Ana']); // free properties still count
  });

  it('two different attributes are not joined, nor an attribute with another category', () => {
    const find = withAttributes();
    expect(find('chileno sur')).toEqual([]);
    expect(find('bando chileno')).toEqual([]);
  });

  // "enemigos" is also a relation type: Ana sees Carl as one. Dan is in the category "Enemigo".
  it('a category named like a relation type is found too', () => {
    const { role, ids } = sample();
    const { id } = addAttribute(role, 'bando');
    assign(role, [ids.Dan], id, addCategory(role, id, 'Enemigo').id);
    assign(role, [ids.Ana], id, addCategory(role, id, 'Aliado').id);
    const find = (text) => {
      const { ids: found, relations } = searchRole(role, text);
      return [Object.keys(ids).filter((name) => found.has(ids[name])).join(), relations.size];
    };
    expect(find('enemigo')).toEqual(['Ana,Carl,Dan', 1]); // the relation and the category
    expect(find('bando enemigo')).toEqual(['Dan', 0]); // naming the attribute asks for the category only
    expect(find('ana enemigos')).toEqual(['Ana,Carl', 1]);
    expect(find('dan enemigo')).toEqual(['Dan', 0]);
    expect(find('enemigos -3')).toEqual(['Ana,Carl', 1]);
  });

  it('a free property, or a name, with the same word as a relation type is found too', () => {
    const { role, ids } = sample();
    ids.Eva = addCharacter(role, { name: 'Eva', properties: [prop('trato', 'enemigo'), prop('enemigos', 'muchos')] }).id;
    ids.Rey = addCharacter(role, { name: 'Rey Enemigo' }).id;
    const find = (text) => {
      const { ids: found, relations } = searchRole(role, text);
      return [Object.keys(ids).filter((name) => found.has(ids[name])).join(), relations.size];
    };
    expect(find('enemigo')).toEqual(['Ana,Carl,Eva,Rey', 1]);
    expect(find('enemigos')).toEqual(['Ana,Carl,Eva', 1]); // a property name alone does not hide the relations
    expect(find('trato: enemigo')).toEqual(['Eva', 0]);
    expect(find('rey enemigo')).toEqual(['Rey', 0]);
    expect(find('ana enemigos')).toEqual(['Ana,Carl', 1]);
  });

  it('a property of someone else never hides the relations asked for by name or by value', () => {
    const { role, ids } = sample();
    addCharacter(role, { name: 'Zoe', properties: [prop('mejor enemigo', 'Mariana'), prop('enemigos', 'Ana'), prop('enemigos', '-3'), prop('enemigo', '-35')] });
    for (const text of ['ana enemigo', 'ana enemigos', 'enemigos -3']) {
      const { ids: found, relations } = searchRole(role, text);
      expect([found.has(ids.Ana), found.has(ids.Carl), relations.size], text).toEqual([true, true, 1]);
    }
  });

  it('also say whose relation is wanted', () => {
    expect(withAttributes()('enemigo chileno')).toEqual(['Ana', 'Carl']);
  });
});
