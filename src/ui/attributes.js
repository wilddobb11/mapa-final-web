// The "Atributos" window: attributes, their colored categories, and who is in each category. Also the
// section of the character editor that chooses a category per attribute.
import { addAttribute, renameAttribute, removeAttribute, addCategory, updateCategory, removeCategory, assign, categoryCounts } from '../model/attributes.js';
import { RoleError } from '../model/role.js';
import { make, modal } from './dom.js';

const NO_CATEGORY = 'Sin categoría';
const NAME_LENGTH = 40;

const people = (n) => (n === 1 ? '1 personaje' : `${n} personajes`);

function button(label, onClick, title) {
  const b = make('button', { type: 'button', textContent: label });
  if (title) b.setAttribute('aria-label', title);
  b.addEventListener('click', onClick);
  return b;
}

// A small form with a name field that calls `onAdd(name)`. Enter adds too.
function addForm(label, onAdd) {
  const input = make('input', { type: 'text', maxLength: NAME_LENGTH });
  const submit = make('button', { type: 'submit', textContent: label });
  const form = make('form', { className: 'add-row' }, input, submit);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    onAdd(input.value);
  });
  return { form, input, submit };
}

// Checklist of all the characters for one category. Nothing changes until "Aceptar", which is one undo step.
function openMembers(store, attributeId, categoryId, opener) {
  const role = store.activeRole();
  const attribute = role.attributes.find((a) => a.id === attributeId);
  const category = attribute.categories.find((c) => c.id === categoryId);
  const categories = new Map(attribute.categories.map((c) => [c.id, c]));
  const rows = role.characters.map((character) => {
    const now = categories.get(character.categories?.[attributeId]);
    const was = now === category;
    const check = make('input', { type: 'checkbox', checked: was });
    check.dataset.name = character.name;
    const swatch = make('span', { className: 'swatch' });
    if (now) swatch.style.background = now.color;
    else swatch.classList.add('none');
    const current = make('span', { className: 'member-category' }, swatch, now?.name ?? NO_CATEGORY);
    return { id: character.id, check, was, node: make('li', {}, make('label', { className: 'check-row' }, check, make('span', { className: 'status-name', textContent: character.name }), current)) };
  });
  const form = make(
    'form',
    {},
    make('p', { className: 'hint', textContent: `Marca quién es «${category.name}». A la derecha, la categoría que cada uno tiene ahora en «${attribute.name}».` }),
    rows.length ? make('ul', { className: 'member-list' }, ...rows.map((r) => r.node)) : make('p', { className: 'empty', textContent: 'La lista no tiene personajes todavía.' }),
    make('div', { className: 'tutorial-actions' }, button('Cancelar', () => dialog.close()), make('button', { type: 'submit', textContent: 'Aceptar' })),
  );
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const changed = (on) => rows.filter((r) => r.was !== on && r.check.checked === on).map((r) => r.id);
    store.commit(
      (r) => {
        assign(r, changed(true), attributeId, categoryId);
        assign(r, changed(false), attributeId, null);
      },
      { ifChanged: true },
    );
    dialog.close();
  });
  const dialog = modal({ id: 'members-title', title: `Personajes: ${category.name}`, className: 'layers attributes', onClose: () => opener.focus() }, form);
  (rows[0]?.check ?? form.querySelector('button')).focus();
}

// Dialog to create, edit and delete attributes and categories.
export function openAttributesDialog(store, opener) {
  if (document.querySelector('dialog[open]')) return;
  const error = make('p', { className: 'status', role: 'alert' });
  const list = make('div', {});
  const attributeOf = (id) => store.activeRole().attributes.find((a) => a.id === id);

  // Runs an edit and shows the result; a refused one leaves a message and the fields as they were.
  function run(fn) {
    let done = true;
    error.textContent = '';
    try {
      store.commit(fn, { ifChanged: true });
    } catch (failure) {
      if (!(failure instanceof RoleError)) throw failure;
      error.textContent = failure.message;
      done = false;
    }
    render();
    return done;
  }

  // The rows are kept while there are the same attributes and categories, so an edit does not take the
  // focus away; `sync` puts in them what the list holds now.
  let shape = null;
  let syncs = [];
  const forms = new Map(); // attribute id -> its "add category" form

  function categoryRow(attributeId, categoryId) {
    const color = make('input', { type: 'color' });
    color.addEventListener('change', () => run((r) => updateCategory(r, attributeId, categoryId, { color: color.value })));
    const name = make('input', { type: 'text', maxLength: NAME_LENGTH });
    name.addEventListener('change', () => run((r) => updateCategory(r, attributeId, categoryId, { name: name.value })));
    const members = button('Personajes…', () => openMembers(store, attributeId, categoryId, members));
    const remove = button('Borrar', () => {
      const n = categoryCounts(store.activeRole(), attributeId).byId[categoryId];
      const loss = n ? ` ${people(n)} se ${n === 1 ? 'quedará' : 'quedarán'} sin categoría.` : '';
      if (!window.confirm(`¿Borrar la categoría "${name.value}"?${loss}`)) return;
      run((r) => removeCategory(r, attributeId, categoryId));
      forms.get(attributeId).input.focus(); // its row is gone
    });
    remove.className = 'danger';
    syncs.push(() => {
      const category = attributeOf(attributeId).categories.find((c) => c.id === categoryId);
      color.value = category.color;
      name.value = category.name;
      color.setAttribute('aria-label', `Color de ${category.name}`);
      name.setAttribute('aria-label', `Nombre de la categoría ${category.name}`);
      members.setAttribute('aria-label', `Personajes de ${category.name}`);
      remove.setAttribute('aria-label', `Borrar la categoría ${category.name}`);
    });
    return make('li', {}, color, name, members, remove);
  }

  function attributeSection({ id, categories }) {
    const name = make('input', { type: 'text', maxLength: NAME_LENGTH, className: 'attribute-name' });
    name.addEventListener('change', () => run((r) => renameAttribute(r, id, name.value)));
    const remove = button('Borrar atributo', () => {
      const { none } = categoryCounts(store.activeRole(), id);
      const n = store.activeRole().characters.length - none;
      const loss = n ? ` ${people(n)} ${n === 1 ? 'tiene' : 'tienen'} una categoría en él y la ${n === 1 ? 'perderá' : 'perderán'}.` : '';
      if (!window.confirm(`¿Borrar el atributo "${name.value}" con todas sus categorías?${loss}`)) return;
      run((r) => removeAttribute(r, id));
      adder.input.focus(); // its section is gone
    });
    remove.className = 'danger';
    const add = addForm('Añadir categoría', (value) => {
      if (!run((r) => addCategory(r, id, value))) return;
      const { input } = forms.get(id);
      input.value = '';
      input.focus(); // ready for the next one
    });
    add.input.placeholder = 'Nueva categoría';
    forms.set(id, add);
    const section = make(
      'section',
      { className: 'attribute' },
      make('div', { className: 'edit-row' }, name, remove),
      make('ul', { className: 'category-list' }, ...categories.map((c) => categoryRow(id, c.id))),
      add.form,
    );
    syncs.push(() => {
      const now = attributeOf(id).name;
      name.value = now;
      section.setAttribute('aria-label', now);
      name.setAttribute('aria-label', `Nombre del atributo ${now}`);
      remove.setAttribute('aria-label', `Borrar el atributo ${now}`);
      add.input.setAttribute('aria-label', `Nueva categoría de ${now}`);
      add.submit.setAttribute('aria-label', `Añadir categoría a ${now}`);
    });
    return section;
  }

  function render() {
    const { attributes } = store.activeRole();
    const now = JSON.stringify(attributes.map((a) => [a.id, a.categories.map((c) => c.id)]));
    if (now !== shape) {
      shape = now;
      syncs = [];
      const typed = new Map([...forms].map(([id, { input }]) => [id, input.value]));
      forms.clear();
      list.replaceChildren(...attributes.map(attributeSection));
      for (const [id, { input }] of forms) input.value = typed.get(id) ?? '';
    }
    for (const sync of syncs) sync();
  }

  const adder = addForm('Añadir atributo', (name) => {
    let added;
    if (!run((r) => (added = addAttribute(r, name)))) return;
    adder.input.value = '';
    forms.get(added.id).input.focus(); // what comes next: its categories
  });
  adder.input.placeholder = 'Nuevo atributo';
  adder.input.setAttribute('aria-label', 'Nombre del nuevo atributo');

  render();
  const dialog = modal(
    { id: 'attributes-title', title: 'Atributos', className: 'layers attributes', onClose: () => opener.focus() },
    make('p', { className: 'hint', textContent: 'Un atributo (por ejemplo, «bando») reparte a los personajes en categorías («Aliado», «Enemigo»), cada una con su color. Valen para todas las escenas.' }),
    adder.form,
    error,
    list,
    make('div', { className: 'tutorial-actions' }, button('Cerrar', () => dialog.close())),
  );
  adder.input.focus();
}

// The section "Atributos" of the character editor: one selector per attribute. `run` makes the edit and
// `sync(character)` shows its categories; the selectors are rebuilt only when the attributes change.
export function attributeFields(store, run) {
  const options = make('div', { className: 'attribute-options' });
  const edit = button('Editar atributos…', () => openAttributesDialog(store, edit));
  let shown = null;
  let selects = [];
  const sync = (character) => {
    const { attributes } = store.activeRole();
    if (attributes !== shown) {
      shown = attributes;
      selects = attributes.map((attribute) => {
        const select = make('select', {}, ...[{ id: '', name: NO_CATEGORY }, ...attribute.categories].map((c) => make('option', { value: c.id, textContent: c.name })));
        select.addEventListener('change', () => run((r) => assign(r, [character.id], attribute.id, select.value || null)));
        return { attribute, select };
      });
      options.replaceChildren(...selects.map(({ attribute, select }) => make('label', {}, make('span', { textContent: attribute.name }), select)));
    }
    for (const { attribute, select } of selects) select.value = character.categories?.[attribute.id] ?? '';
  };
  return { nodes: [make('h3', { textContent: 'Atributos' }), options, edit], sync };
}
