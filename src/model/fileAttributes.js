// The attributes in the file (version 8). An attribute and a category are named by their index in the
// file: "categorias" of a character is { attribute index: category index }, and "colorearPor" the index of
// the attribute that colors the maps, absent for the own color. A category with
// "sinColorear": true gives no color.
import { addAttribute, addCategory, assign, isColored, setCategoryColored, setColorBy } from './attributes.js';
import { normalizeColor } from './role.js';

const isObject = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);
const isIndex = (x, list) => Number.isInteger(x) && x >= 0 && x < list.length;

// `fields` go in the file; `character(c)` gives those of one character, none when it has no category.
export function serializeAttributes(role) {
  const chosen = role.attributes.findIndex((a) => a.id === role.colorBy);
  return {
    fields: {
      atributos: role.attributes.map((a) => ({
        nombre: a.name,
        categorias: a.categories.map((c) => ({ nombre: c.name, color: c.color, ...(!isColored(role, c.id) && { sinColorear: true }) })),
      })),
      ...(chosen >= 0 && { colorearPor: chosen }),
    },
    character(character) {
      const entries = role.attributes.flatMap((a, i) => {
        const index = a.categories.findIndex((c) => c.id === character.categories?.[a.id]);
        return index >= 0 ? [[i, index]] : [];
      });
      return entries.length ? { categorias: Object.fromEntries(entries) } : {};
    },
  };
}

// Fills the attributes of a role whose characters are loaded, in file order. `fail` throws the file error;
// empty and repeated names throw RoleError, as when editing.
export function parseAttributes(role, data, fail) {
  if (!Array.isArray(data.atributos)) fail('"atributos" debe ser una lista.');
  data.atributos.forEach((a, i) => {
    if (!isObject(a) || !Array.isArray(a.categorias)) fail(`El atributo ${i + 1} no es válido.`);
    const { id, name } = addAttribute(role, a.nombre);
    a.categorias.forEach((c, j) => {
      if (!isObject(c) || !normalizeColor(c.color) || ![undefined, true, false].includes(c.sinColorear)) fail(`La categoría ${j + 1} de "${name}" no es válida.`);
      const category = addCategory(role, id, c.nombre, c.color);
      if (c.sinColorear) setCategoryColored(role, category.id, false);
    });
  });
  const members = new Map(); // category id -> [attribute id, ids of its characters]
  data.personajes.forEach((p, i) => {
    const bad = () => fail(`Las categorías de "${p.nombre}" no son válidas.`);
    if (p.categorias === undefined) return;
    if (!isObject(p.categorias)) bad();
    for (const [key, index] of Object.entries(p.categorias)) {
      const attribute = /^\d+$/.test(key) ? role.attributes[key] : undefined;
      if (!attribute || !isIndex(index, attribute.categories)) bad();
      const { id } = attribute.categories[index];
      if (!members.has(id)) members.set(id, [attribute.id, []]);
      members.get(id)[1].push(role.characters[i].id);
    }
  });
  for (const [categoryId, [attributeId, ids]] of members) assign(role, ids, attributeId, categoryId);
  if (data.colorearPor === undefined) return;
  if (!isIndex(data.colorearPor, role.attributes)) fail('El atributo de "colorearPor" no existe.');
  setColorBy(role, role.attributes[data.colorearPor].id);
}
