// Search over characters (name, properties, attributes) and relations (type, value). Pure: it never changes a role.
import { MIN_VALUE, MAX_VALUE } from './role.js';
import { categoriesOf, withAttributes } from './attributes.js';

const MIN_TYPE_WORD = 3; // "de", "en"... are not relation words
const CONNECTORS = ['de', 'del', 'con']; // "amigo de Ana"

const fold = (text) =>
  String(text ?? '')
    .toLowerCase()
    .normalize('NFD')
    .replace(/\p{M}/gu, '');

// Drops the plural and gender ending: amigos, amiga -> amig; rivales, rival -> rival.
function stem(word) {
  const singular = word.endsWith('s') ? word.slice(0, -1) : word;
  const root = singular.replace(/[aeo]$/, '');
  if (root.length >= MIN_TYPE_WORD) return root;
  return singular.length >= MIN_TYPE_WORD ? singular : word;
}

// The query as lowercase words without accents.
export function parseQuery(text) {
  return fold(text)
    .split(/[\s:]+/)
    .filter(Boolean);
}

// Every word must be in the name, or all in the name plus one single property.
export function matchCharacter(character, words) {
  const name = fold(character.name);
  if (words.every((w) => name.includes(w))) return true;
  return (character.properties ?? []).some((p) => {
    const text = `${name} ${fold(p.key)} ${fold(p.value)}`;
    return words.every((w) => text.includes(w));
  });
}

// The stems of a type's words, split on spaces and also on punctuation ("amigo/rival", "ex-pareja").
// Short words are kept as written: they never start a relation search, but are ignored within one.
const stemsOf = (type) =>
  [...parseQuery(type), ...fold(type).split(/[^\p{L}\p{N}]+/u)]
    .filter(Boolean)
    .map((w) => (w.length >= MIN_TYPE_WORD ? stem(w) : w));

// Word stems of the relation types used in the role.
export function typeWords(role) {
  const types = new Set();
  for (const key in role.relations) types.add(role.relations[key].t);
  return new Set([...types].flatMap(stemsOf));
}

const asValue = (word) => {
  if (!/^-?\d+$/.test(word)) return null;
  const n = Number(word);
  return n >= MIN_VALUE && n <= MAX_VALUE ? n : null;
};

// Splits the words into relation types, exact values (the number right after a type) and the rest.
function readQuery(words, types) {
  const wanted = [];
  const values = new Set();
  const rest = [];
  let afterType = false;
  const filler = (w) => CONNECTORS.includes(w) || (w.length < MIN_TYPE_WORD && types.has(w));
  for (const word of words) {
    const value = asValue(word);
    if (!filler(word) && word.length >= MIN_TYPE_WORD && types.has(stem(word))) {
      wanted.push(stem(word));
      afterType = true;
      continue;
    }
    if (afterType && value !== null) values.add(value);
    else rest.push(word);
    if (!filler(word)) afterType = false; // "hijo de 5"
  }
  return { wanted, values: [...values], rest: wanted.length ? rest.filter((w) => !filler(w)) : rest };
}

// For words that are also a relation type ("enemigo"): who is in a category with that name. `only` when the
// words name the attribute too ("bando enemigo"), so that no relation is meant.
function inCategory(role, words) {
  const ids = new Set();
  let only = false;
  for (const character of role.characters) {
    const properties = categoriesOf(role, character);
    if (!properties.length || !matchCharacter({ name: character.name, properties }, words)) continue;
    // Not by the name alone: that is no category.
    if (words.every((w) => fold(character.name).includes(w))) continue;
    ids.add(character.id);
    only ||= properties.some((p) => {
      const [key, value] = [fold(p.key), fold(p.value)];
      return words.every((w) => key.includes(w) || value.includes(w)) && !words.every((w) => value.includes(w));
    });
  }
  return { ids, only };
}

// null for an empty query; else the matching character ids and the matching "from|to" relation keys.
export function searchRole(role, text, types = typeWords(role)) {
  const words = parseQuery(text);
  if (words.length === 0) return null;
  const { wanted, values, rest } = readQuery(words, types);
  const relations = new Set();
  const ids = new Set();
  const byType = wanted.length > 0;
  const lone = !byType && words.length === 1 ? asValue(words[0]) : null;

  const matching = (list) => role.characters.filter((c) => matchCharacter(withAttributes(role, c), list)).map((c) => c.id);
  const whose = byType && rest.length > 0 ? new Set(matching(rest)) : null;
  if (!byType) {
    for (const id of matching(words)) ids.add(id);
    if (lone === null) return { ids, relations };
  } else {
    const members = inCategory(role, words);
    for (const id of members.ids) ids.add(id);
    if (members.only) return { ids, relations };
  }

  if (values.length > 1) return { ids, relations }; // one relation cannot have two values
  const value = byType ? (values[0] ?? null) : lone;
  const typeMatches = new Map(); // a role repeats few types over many relations
  const hasType = (type) => {
    let found = typeMatches.get(type);
    if (found === undefined) {
      const stems = stemsOf(type);
      typeMatches.set(type, (found = wanted.every((w) => stems.includes(w))));
    }
    return found;
  };

  for (const key in role.relations) {
    const { v, t } = role.relations[key];
    if (value !== null && v !== value) continue;
    if (byType && !hasType(t)) continue;
    const cut = key.indexOf('|');
    const from = key.slice(0, cut);
    const to = key.slice(cut + 1);
    if (whose && !whose.has(from) && !whose.has(to)) continue;
    relations.add(key);
    ids.add(from).add(to);
  }
  return { ids, relations };
}
