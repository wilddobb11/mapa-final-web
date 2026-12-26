// Search over characters (name, properties, attributes) and relations (type, value). Pure: it never changes a role.
import { MIN_VALUE, MAX_VALUE } from './role.js';
import { propertiesOf, withAttributes } from './attributes.js';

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

// The relation types used in the role, as written.
export function relationTypes(role) {
  const types = new Set();
  for (const key in role.relations) types.add(role.relations[key].t);
  return types;
}

// Word stems of the relation types used in the role.
export const typeWords = (role, types = relationTypes(role)) => new Set([...types].flatMap(stemsOf));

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

// Whether a relation type written in full finds its relations: "de", or "hijo de 5", would not.
export function findsType(type, types) {
  const { wanted, values, rest } = readQuery(parseQuery(type), types);
  return wanted.length > 0 && !values.length && !rest.length;
}

// Whether the words are the name and the value of a property of someone, both needed ("bando enemigo").
// Then no relation is meant, even when a word is also a relation type. Whole words only, and never when
// the other words (`rest`) are missing or in a character's name: "ana enemigos" asks for Ana's relations.
function namesProperty(role, words, rest) {
  if (!rest.length || role.characters.some(({ name }) => rest.every((w) => fold(name).includes(w)))) return false;
  return role.characters.some((character) =>
    propertiesOf(role, character).some((p) => {
      const [key, value] = [parseQuery(p.key), parseQuery(p.value)];
      return words.every((w) => key.includes(w) || value.includes(w)) && !words.every((w) => key.includes(w)) && !words.every((w) => value.includes(w));
    }),
  );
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
  // Also with a relation type: a name or a property may hold the same word ("enemigo").
  for (const id of matching(words)) ids.add(id);
  if (byType ? namesProperty(role, words, rest) : lone === null) return { ids, relations };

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
