// What the search box offers: what a list has (attributes, property names, relation types) and, as
// something is typed, the values, types and characters that go with it. Pure: it never changes a role.
import { categoriesOf } from './attributes.js';
import { findsType, parseQuery, relationTypes, typeWords } from './search.js';

export const MAX_SHOWN = 50; // of each group

const compare = new Intl.Collator('es', { numeric: true }).compare;
// On one line, as the search box writes it.
const oneLine = (text) => text.trim().replace(/\s+/g, ' ');
const byLabel = (a, b) => compare(a.label, b.label);

// Everything that can be offered, ready to be looked up: compute it once per role revision. Names that the
// search reads as the same ("Facción", "faccion") are one, shown as first written.
export function suggestionIndex(role) {
  const keys = new Map(); // name as words -> { label, words, attribute, values }
  const keyOf = (label, attribute = false) => {
    const words = parseQuery(label);
    const id = words.join(' ');
    if (!keys.has(id)) keys.set(id, { label: oneLine(label), words, attribute, values: new Map() });
    return keys.get(id);
  };
  const valueOf = (key, label) => {
    const words = parseQuery(label);
    const id = words.join(' ');
    if (!key.values.has(id)) key.values.set(id, { label: oneLine(label), words, characters: new Set() });
    return key.values.get(id);
  };

  // The categories first, in the order of the attribute; the ones with nobody are dropped below.
  for (const { name, categories } of role.attributes) {
    const key = keyOf(name, true);
    for (const category of categories) valueOf(key, category.name);
  }
  for (const character of role.characters) {
    for (const { key, value } of [...categoriesOf(role, character), ...character.properties]) valueOf(keyOf(key), value).characters.add(character.id);
  }

  const names = [];
  for (const { label, words, attribute, values } of keys.values()) {
    const used = [...values.values()].filter((v) => v.characters.size);
    if (!used.length) continue;
    const items = used
      .filter((v) => v.words.length)
      .map((v) => ({ label: v.label, text: `${label} ${v.label}`.trim(), count: v.characters.size, words: v.words }));
    names.push({ label, words, attribute, values: attribute ? items : items.sort(byLabel) });
  }

  const types = new Map(); // as words, so that "Amigos" and "amigos" are one
  const used = relationTypes(role);
  const known = typeWords(role, used);
  for (const type of used) {
    const words = parseQuery(type);
    if (findsType(type, known) && !types.has(words.join(' '))) types.set(words.join(' '), { label: oneLine(type), words });
  }

  return {
    attributes: names.filter((k) => k.attribute),
    properties: names.filter((k) => !k.attribute).sort(byLabel),
    types: [...types.values()].sort(byLabel),
    characters: role.characters.map(({ name }) => ({ label: oneLine(name), words: parseQuery(name) })).filter((c) => c.words.length),
  };
}

const has = (words, word) => words.some((w) => w.includes(word));
const all = (typed, words) => typed.every((word) => has(words, word));

// Groups of suggestions for a text, none empty: { title, items, more }, with how many did not fit in `more`.
// An item is { label, text, count, opens }: `text` goes in the box, `count` is how many characters have
// that value, and `opens` says that its values come next.
export function suggest(index, text) {
  const typed = parseQuery(text);
  const groups = [];
  const add = (title, list, toItem) => {
    if (list.length) groups.push({ title, items: list.slice(0, MAX_SHOWN).map(toItem), more: Math.max(0, list.length - MAX_SHOWN) });
  };
  const name = ({ label, values }) => ({ label, text: label, opens: values.length > 0 });
  const plain = ({ label }) => ({ label, text: label, opens: false });
  const value = ({ label, text, count }) => ({ label, text, count, opens: false });

  const named = (list) => list.filter((k) => k.words.length); // a property may have no name
  if (!typed.length) {
    add('Atributos', named(index.attributes), name);
    add('Propiedades', named(index.properties), name);
    add('Relaciones', index.types, plain);
    return groups;
  }

  const keys = [...index.attributes, ...index.properties];
  const chosen = keys.find((k) => k.words.join(' ') === typed.join(' '));
  if (chosen) add(chosen.label, chosen.values, value);
  const others = keys.filter((k) => k !== chosen);
  add('Atributos', others.filter((k) => k.attribute && all(typed, k.words)), name);
  add('Propiedades', others.filter((k) => !k.attribute && k.words.length && all(typed, k.words)), name);
  // At least one word is in the value itself: the name alone would bring all of them.
  const values = others.flatMap((k) =>
    k.values
      .filter((v) => all(typed, [...k.words, ...v.words]) && typed.some((word) => has(v.words, word)))
      .map((v) => ({ ...v, label: k.label ? `${k.label}: ${v.label}` : v.label })),
  );
  add('Valores', values, value);
  add('Relaciones', index.types.filter((t) => all(typed, t.words)), plain);
  add('Personajes', index.characters.filter((c) => all(typed, c.words)), plain);
  return groups;
}
