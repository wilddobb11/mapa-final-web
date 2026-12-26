// Attributes of a list ("bando") and their colored categories ("Aliado"), which character is in
// which category, and what the rest of the app reads from that: a character's color and properties.
// `role.attributes` is [{ id, name, categories: [{ id, name, color }] }] and `character.categories` is
// { attributeId: categoryId }; both are replaced on change, never mutated. `role.colorBy` is the attribute
// that colors the maps, absent for each character's own color, and `role.uncolored` the ids of the categories
// that give no color, absent when all do. It may keep ids of deleted ones, which a deletion undone needs.

import { note } from './journal.js';
import { DEFAULT_COLORS, RoleError, normalizeColor, updateCharacter } from './role.js';

// The default colors in an order that keeps similar ones apart: a few categories must be told at a glance.
const CATEGORY_COLORS = DEFAULT_COLORS.map((_, i) => DEFAULT_COLORS[(i * 3) % DEFAULT_COLORS.length]);

function findAttribute(role, id) {
  const attribute = role.attributes.find((a) => a.id === id);
  if (!attribute) throw new RoleError('El atributo no existe.');
  return attribute;
}

function findCategory(attribute, id) {
  const category = attribute.categories.find((c) => c.id === id);
  if (!category) throw new RoleError('La categoría no existe.');
  return category;
}

// The trimmed name, not empty and not used by another one of the list (ignoring case).
function validName(list, name, ignoreId, messages) {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  if (!trimmed) throw new RoleError(messages.empty);
  const key = trimmed.toLowerCase();
  if (list.some((x) => x.id !== ignoreId && x.name.toLowerCase() === key)) throw new RoleError(messages.repeated);
  return trimmed;
}

const attributeName = (role, name, ignoreId) =>
  validName(role.attributes, name, ignoreId, {
    empty: 'El nombre del atributo no puede estar vacío.',
    repeated: 'Ya existe un atributo con ese nombre.',
  });

const categoryName = (attribute, name, ignoreId) =>
  validName(attribute.categories, name, ignoreId, {
    empty: 'El nombre de la categoría no puede estar vacío.',
    repeated: `Ya existe una categoría con ese nombre en «${attribute.name}».`,
  });

function setAttributes(role, attributes) {
  note({ k: 'attributes', prev: role.attributes });
  role.attributes = attributes;
}

function replaceAttribute(role, attribute, patch) {
  setAttributes(role, role.attributes.map((a) => (a === attribute ? { ...attribute, ...patch } : a)));
}

export function addAttribute(role, name) {
  const attribute = { id: crypto.randomUUID(), name: attributeName(role, name), categories: [] };
  setAttributes(role, [...role.attributes, attribute]);
  return attribute;
}

export function renameAttribute(role, id, name) {
  const attribute = findAttribute(role, id);
  const valid = attributeName(role, name, id);
  if (valid !== attribute.name) replaceAttribute(role, attribute, { name: valid });
}

// Takes one attribute away from the characters that `test(categoryId)` matches.
function unassign(role, attributeId, test) {
  for (const { id, categories } of role.characters) {
    if (!categories?.[attributeId] || !test(categories[attributeId])) continue;
    const { [attributeId]: gone, ...rest } = categories;
    updateCharacter(role, id, { categories: rest });
  }
}

// Deletes an attribute. `role.colorBy` may keep naming it, which reads as the own color, so undoing the
// deletion also gives the coloring back.
export function removeAttribute(role, id) {
  const attribute = findAttribute(role, id);
  unassign(role, id, () => true);
  setAttributes(role, role.attributes.filter((a) => a !== attribute));
}

// Without a valid color it gets a default one, not used yet in the attribute while there are any left.
export function addCategory(role, attributeId, name, color) {
  const attribute = findAttribute(role, attributeId);
  const { categories } = attribute;
  const free = CATEGORY_COLORS.find((c) => !categories.some((x) => x.color === c));
  const category = {
    id: crypto.randomUUID(),
    name: categoryName(attribute, name),
    color: normalizeColor(color) ?? free ?? CATEGORY_COLORS[categories.length % CATEGORY_COLORS.length],
  };
  replaceAttribute(role, attribute, { categories: [...categories, category] });
  return category;
}

// Name, color or both; a color that is not valid leaves the one it had.
export function updateCategory(role, attributeId, categoryId, patch) {
  const attribute = findAttribute(role, attributeId);
  const old = findCategory(attribute, categoryId);
  const name = 'name' in patch ? categoryName(attribute, patch.name, categoryId) : old.name;
  const color = normalizeColor(patch.color) ?? old.color;
  if (name === old.name && color === old.color) return;
  replaceAttribute(role, attribute, { categories: attribute.categories.map((c) => (c === old ? { ...c, name, color } : c)) });
}

export function removeCategory(role, attributeId, categoryId) {
  const attribute = findAttribute(role, attributeId);
  const category = findCategory(attribute, categoryId);
  unassign(role, attributeId, (id) => id === categoryId);
  replaceAttribute(role, attribute, { categories: attribute.categories.filter((c) => c !== category) });
}

// Puts the characters in a category, or in none with null.
export function assign(role, characterIds, attributeId, categoryId) {
  const attribute = findAttribute(role, attributeId);
  if (categoryId !== null) findCategory(attribute, categoryId);
  const byId = new Map(role.characters.map((c) => [c.id, c]));
  for (const id of characterIds) {
    const character = byId.get(id);
    if (!character) throw new RoleError('El personaje no existe.');
    if ((character.categories?.[attributeId] ?? null) === categoryId) continue;
    const { [attributeId]: old, ...rest } = character.categories ?? {};
    updateCharacter(role, id, { categories: categoryId === null ? rest : { ...rest, [attributeId]: categoryId } });
  }
}

// How many characters each category has, and how many have none.
export function categoryCounts(role, attributeId) {
  const byId = Object.fromEntries(findAttribute(role, attributeId).categories.map((c) => [c.id, 0]));
  let none = 0;
  for (const { categories } of role.characters) {
    const id = categories?.[attributeId];
    if (id in byId) byId[id]++;
    else none++;
  }
  return { byId, none };
}

const categoryOf = (attribute, character) => attribute.categories.find((c) => c.id === character.categories?.[attribute.id]);

// The attribute that colors the maps; undefined for the own color.
export const colorAttribute = (role) => role.attributes.find((a) => a.id === role.colorBy);

export const isColored = (role, categoryId) => !role.uncolored?.includes(categoryId);

// The color to paint a character with; null when the chosen attribute has no category for it, or one that is
// not colored.
export function colorOf(role, character) {
  const attribute = colorAttribute(role);
  if (!attribute) return character.color;
  const category = categoryOf(attribute, character);
  return category && isColored(role, category.id) ? category.color : null;
}

// The categories of a character in the form of properties: { key: attribute name, value: category name }.
export function categoriesOf(role, character) {
  return role.attributes.flatMap((attribute) => {
    const category = categoryOf(attribute, character);
    return category ? [{ key: attribute.name, value: category.name }] : [];
  });
}

// The free properties, then the categories.
export const propertiesOf = (role, character) => [...character.properties, ...categoriesOf(role, character)];

// The character as the search and the missions read it: with its attributes among its properties.
export const withAttributes = (role, character) =>
  role.attributes.length ? { ...character, properties: propertiesOf(role, character) } : character;

// Chooses the attribute that colors the maps, or the own color with null. A view setting, like how a map is
// looked at: undo does not reach it.
export function setColorBy(role, attributeId) {
  if (attributeId === null) delete role.colorBy;
  else role.colorBy = findAttribute(role, attributeId).id;
}

// Whether a category gives its color; without it, its characters look like those with no category. Also a
// view setting.
export function setCategoryColored(role, categoryId, colored) {
  if (!role.attributes.some((a) => a.categories.some((c) => c.id === categoryId))) throw new RoleError('La categoría no existe.');
  const others = (role.uncolored ?? []).filter((id) => id !== categoryId);
  if (!colored) role.uncolored = [...others, categoryId];
  else if (others.length) role.uncolored = others;
  else delete role.uncolored;
}
