// Attributes with colored categories: names, assigning, coloring and undo.
import { describe, it, expect } from 'vitest';
import { createStore } from '../src/model/store.js';
import { RoleError, createRole, addCharacter, removeCharacter } from '../src/model/role.js';
import {
  addAttribute, renameAttribute, removeAttribute, addCategory, updateCategory, removeCategory,
  assign, categoryCounts, colorOf, isColored, propertiesOf,
} from '../src/model/attributes.js';

// Ana and Luis, and "nacionalidad" with two categories; only Ana has one.
function build(role) {
  const ana = addCharacter(role, { name: 'Ana', color: '#111111', properties: [{ key: 'Fuerza', value: '3' }] });
  const luis = addCharacter(role, { name: 'Luis', color: '#222222' });
  const attribute = addAttribute(role, ' nacionalidad ');
  const chile = addCategory(role, attribute.id, ' Chileno ', '#F00');
  const vene = addCategory(role, attribute.id, 'Venezolano', '#00ff00');
  assign(role, [ana.id], attribute.id, chile.id);
  return { ana, luis, attribute, chile, vene };
}

function roleWithAttribute() {
  const role = createRole('R');
  return { role, ...build(role) };
}

function storeWithAttribute() {
  const store = createStore();
  let made;
  store.commit((role) => (made = build(role)));
  return { store, role: store.activeRole(), ...made };
}

const data = (role) => structuredClone({ attributes: role.attributes, characters: role.characters });

describe('attributes and categories', () => {
  it('a new role has none', () => {
    expect(createRole('R').attributes).toEqual([]);
  });

  it('trims names and normalizes colors', () => {
    const { role, attribute, chile } = roleWithAttribute();
    expect(role.attributes[0].name).toBe('nacionalidad');
    expect(role.attributes[0].id).toBe(attribute.id);
    expect(role.attributes[0].categories[0]).toEqual({ id: chile.id, name: 'Chileno', color: '#ff0000' });
  });

  it('refuses empty and repeated names, ignoring case', () => {
    const { role, attribute, vene } = roleWithAttribute();
    const other = addAttribute(role, 'sexo');
    const before = data(role);
    for (const edit of [
      () => addAttribute(role, '  '),
      () => addAttribute(role, 'NACIONALIDAD'),
      () => renameAttribute(role, other.id, 'Nacionalidad'),
      () => renameAttribute(role, other.id, ''),
      () => addCategory(role, attribute.id, ''),
      () => addCategory(role, attribute.id, 'chileno'),
      () => updateCategory(role, attribute.id, vene.id, { name: 'CHILENO' }),
    ]) expect(edit).toThrow(RoleError);
    expect(data(role)).toEqual(before);
  });

  it('allows the same category name in two attributes, and a change of case of its own name', () => {
    const { role, attribute, chile } = roleWithAttribute();
    const other = addAttribute(role, 'origen');
    addCategory(role, other.id, 'Chileno');
    renameAttribute(role, attribute.id, 'Nacionalidad');
    updateCategory(role, attribute.id, chile.id, { name: 'CHILENO' });
    expect(role.attributes[0].name).toBe('Nacionalidad');
    expect(role.attributes[0].categories[0].name).toBe('CHILENO');
  });

  it('gives new categories different default colors', () => {
    const role = createRole('R');
    const { id } = addAttribute(role, 'bando');
    const first = addCategory(role, id, 'a');
    addCategory(role, id, 'b');
    addCategory(role, id, 'c');
    removeCategory(role, id, first.id);
    addCategory(role, id, 'd');
    const colors = role.attributes[0].categories.map((c) => c.color);
    expect(new Set(colors).size).toBe(3);
    for (const color of colors) expect(color).toMatch(/^#[0-9a-f]{6}$/);
    // More categories than default colors still get one.
    for (let i = 0; i < 20; i++) expect(addCategory(role, id, `x${i}`).color).toMatch(/^#[0-9a-f]{6}$/);
  });

  it('the first default colors are far apart, not neighbors of the default set', () => {
    const role = createRole('R');
    const { id } = addAttribute(role, 'bando');
    const colors = ['a', 'b', 'c'].map((name) => addCategory(role, id, name).color);
    expect(colors).toEqual(['#e76f51', '#2a9d8f', '#d66ba0']);
  });

  it('recolors without touching the name, and keeps the color when the new one is not valid', () => {
    const { role, attribute, chile } = roleWithAttribute();
    updateCategory(role, attribute.id, chile.id, { color: '#0000FF' });
    expect(role.attributes[0].categories[0]).toEqual({ id: chile.id, name: 'Chileno', color: '#0000ff' });
    updateCategory(role, attribute.id, chile.id, { color: 'azul' });
    expect(role.attributes[0].categories[0].color).toBe('#0000ff');
  });

  it('refuses what does not exist', () => {
    const { role, ana, attribute } = roleWithAttribute();
    for (const edit of [
      () => renameAttribute(role, 'no', 'x'),
      () => removeAttribute(role, 'no'),
      () => addCategory(role, 'no', 'x'),
      () => updateCategory(role, attribute.id, 'no', { name: 'x' }),
      () => removeCategory(role, attribute.id, 'no'),
      () => assign(role, [ana.id], attribute.id, 'no'),
      () => assign(role, [ana.id], 'no', null),
      () => assign(role, ['no'], attribute.id, null),
    ]) expect(edit).toThrow(RoleError);
  });
});

describe('assignment', () => {
  it('gives a character one category per attribute, and takes it away', () => {
    const { role, ana, attribute, vene } = roleWithAttribute();
    assign(role, [ana.id], attribute.id, vene.id);
    expect(ana.categories).toEqual({ [attribute.id]: vene.id });
    assign(role, [ana.id], attribute.id, null);
    expect(ana.categories).toEqual({});
  });

  it('counts the characters of each category', () => {
    const { role, attribute, chile, vene } = roleWithAttribute();
    expect(categoryCounts(role, attribute.id)).toEqual({ byId: { [chile.id]: 1, [vene.id]: 0 }, none: 1 });
  });

  it('removing a category or an attribute leaves the characters without it', () => {
    const { role, ana, luis, attribute, chile, vene } = roleWithAttribute();
    assign(role, [luis.id], attribute.id, vene.id);
    removeCategory(role, attribute.id, chile.id);
    expect(ana.categories).toEqual({});
    expect(luis.categories).toEqual({ [attribute.id]: vene.id });
    removeAttribute(role, attribute.id);
    expect(role.attributes).toEqual([]);
    expect(luis.categories).toEqual({});
  });
});

describe('derived values', () => {
  it('colorOf: own color by default, then the category color, null without one', () => {
    const { store, role, ana, luis, attribute } = storeWithAttribute();
    expect([colorOf(role, ana), colorOf(role, luis)]).toEqual(['#111111', '#222222']);
    store.setColorBy(attribute.id);
    expect([colorOf(role, ana), colorOf(role, luis)]).toEqual(['#ff0000', null]);
    store.setColorBy(null);
    expect(colorOf(role, ana)).toBe('#111111');
  });

  it('colorOf goes back to the own color when the chosen attribute is deleted, and undo brings it back', () => {
    const { store, role, attribute } = storeWithAttribute();
    const ana = () => role.characters[0];
    store.setColorBy(attribute.id);
    store.commit((r) => removeAttribute(r, attribute.id));
    expect(colorOf(role, ana())).toBe('#111111');
    store.undo();
    expect(colorOf(role, ana())).toBe('#ff0000');
  });

  it('propertiesOf gives the free properties, then the assigned categories', () => {
    const { role, ana, luis } = roleWithAttribute();
    expect(propertiesOf(role, ana)).toEqual([{ key: 'Fuerza', value: '3' }, { key: 'nacionalidad', value: 'Chileno' }]);
    expect(propertiesOf(role, luis)).toEqual([]);
    expect(ana.properties).toEqual([{ key: 'Fuerza', value: '3' }]);
  });
});

describe('undo', () => {
  const edits = [
    ['adding an attribute', (r) => addAttribute(r, 'sexo')],
    ['renaming an attribute', (r, m) => renameAttribute(r, m.attribute.id, 'país')],
    ['removing an attribute', (r, m) => removeAttribute(r, m.attribute.id)],
    ['adding a category', (r, m) => addCategory(r, m.attribute.id, 'Peruano')],
    ['changing a category', (r, m) => updateCategory(r, m.attribute.id, m.chile.id, { name: 'Norte', color: '#123456' })],
    ['removing a category', (r, m) => removeCategory(r, m.attribute.id, m.chile.id)],
    ['assigning', (r, m) => assign(r, [m.ana.id, m.luis.id], m.attribute.id, m.vene.id)],
    ['removing a character with a category', (r, m) => removeCharacter(r, m.ana.id)],
  ];
  it.each(edits)('undoes and redoes %s', (_, edit) => {
    const made = storeWithAttribute();
    const { store, role } = made;
    const before = data(role);
    store.commit((r) => edit(r, made));
    const after = data(role);
    expect(after).not.toEqual(before);
    store.undo();
    expect(data(role)).toEqual(before);
    store.redo();
    expect(data(role)).toEqual(after);
  });

  it('a bulk assignment of thousands is one step', () => {
    const store = createStore();
    let attribute;
    let category;
    store.commit((r) => {
      for (let i = 0; i < 3000; i++) addCharacter(r, { name: `P${i}` });
      attribute = addAttribute(r, 'bando');
      category = addCategory(r, attribute.id, 'norte');
    });
    const role = store.activeRole();
    store.commit((r) => assign(r, r.characters.map((c) => c.id), attribute.id, category.id));
    expect(categoryCounts(role, attribute.id).none).toBe(0);
    store.undo();
    expect(categoryCounts(role, attribute.id).none).toBe(3000);
  });

  it('an edit that changes nothing is not a step', () => {
    const { store, role, ana, attribute, chile } = storeWithAttribute();
    const revision = store.revisionOf(role.id);
    for (const edit of [
      (r) => renameAttribute(r, attribute.id, 'nacionalidad'),
      (r) => updateCategory(r, attribute.id, chile.id, { name: 'Chileno', color: '#ff0000' }),
      (r) => assign(r, [ana.id], attribute.id, chile.id),
    ]) store.commit(edit, { ifChanged: true });
    expect(store.revisionOf(role.id)).toBe(revision);
  });
});

describe('setCategoryColored', () => {
  it('leaves the characters of a category without color, and gives it back; they stay in it', () => {
    const { store, role, ana, attribute, chile } = storeWithAttribute();
    store.setColorBy(attribute.id);
    store.setCategoryColored(chile.id, false);
    store.setCategoryColored(chile.id, false);
    expect([colorOf(role, ana), isColored(role, chile.id)]).toEqual([null, false]);
    expect(propertiesOf(role, ana)).toContainEqual({ key: 'nacionalidad', value: 'Chileno' });
    store.setColorBy(null);
    expect(colorOf(role, ana)).toBe('#111111'); // the own color is not affected
    store.setColorBy(attribute.id);
    store.setCategoryColored(chile.id, true);
    expect([colorOf(role, ana), isColored(role, chile.id)]).toEqual(['#ff0000', true]);
    expect('uncolored' in role).toBe(false);
  });

  it('is a view setting: the list is unsaved, but undo does not reach it', () => {
    const { store, role, chile } = storeWithAttribute();
    store.markSaved(role.id);
    store.setCategoryColored(chile.id, false);
    expect(store.isDirty(role.id)).toBe(true);
    store.undo();
    store.redo();
    expect(isColored(role, chile.id)).toBe(false);
  });

  it('refuses a category that does not exist', () => {
    const { store } = storeWithAttribute();
    expect(() => store.setCategoryColored('no', false)).toThrow(RoleError);
  });
});

describe('setColorBy', () => {
  it('is a view setting: no undo step, but the list is unsaved and its revision goes up', () => {
    const { store, role, attribute } = storeWithAttribute();
    store.undo();
    store.redo();
    store.markSaved(role.id);
    const revision = store.revisionOf(role.id);
    let calls = 0;
    store.subscribe(() => calls++);
    store.setColorBy(attribute.id);
    expect(role.colorBy).toBe(attribute.id);
    expect(store.isDirty(role.id)).toBe(true);
    expect(store.revisionOf(role.id)).toBe(revision + 1);
    expect(calls).toBe(1);
    store.undo(); // the step before, not the choice
    expect(role.characters).toEqual([]);
    expect(store.canUndo()).toBe(false);
  });

  it('refuses an attribute that does not exist', () => {
    const { store, role } = storeWithAttribute();
    expect(() => store.setColorBy('no')).toThrow(RoleError);
    expect(role.colorBy).toBeUndefined();
  });
});
