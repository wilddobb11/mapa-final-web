// Status symbols as they show in the page, and the dialog that edits the list of statuses of a role.
import { RoleError, saveStatusDef, isSameStatusDef, removeStatusDef } from '../model/role.js';
import { DEAD_ID } from '../model/timeline.js';

const NEW_COLOR = '#cc3333';

function make(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

// The symbols, each underlined in its color. Decorative: the names go in the accessible name of the owner.
export function statusBadges(statuses) {
  const box = make(
    'span',
    { className: 'badges' },
    ...statuses.map((s) => {
      const badge = make('span', { className: 'badge', textContent: s.symbol, title: s.name });
      badge.style.borderBottomColor = s.color;
      return badge;
    }),
  );
  box.setAttribute('aria-hidden', 'true');
  return box;
}

// Dialog to add, edit and delete status definitions.
export function openStatusDialog(store, opener) {
  if (document.querySelector('dialog[open]')) return;
  let editing = null; // id of the status in the form; null adds a new one

  const error = make('p', { className: 'status', role: 'alert' });
  const list = make('ul', { className: 'status-list' });
  const name = make('input', { type: 'text', maxLength: 40 });
  name.setAttribute('aria-label', 'Nombre del estado');
  name.placeholder = 'Nombre';
  const symbol = make('input', { type: 'text', maxLength: 8, className: 'symbol-input' });
  symbol.setAttribute('aria-label', 'Símbolo del estado (emoji o letra)');
  symbol.placeholder = 'Símbolo';
  const color = make('input', { type: 'color', value: NEW_COLOR });
  color.setAttribute('aria-label', 'Color del estado');
  const submit = make('button', { type: 'submit' });
  const cancel = make('button', { type: 'button', textContent: 'Cancelar edición' });
  const form = make('form', { className: 'status-form' }, name, symbol, color, submit, cancel);

  function fill(def) {
    editing = def?.id ?? null;
    name.value = def?.name ?? '';
    symbol.value = def?.symbol ?? '';
    color.value = def?.color ?? NEW_COLOR;
    submit.textContent = def ? 'Guardar cambios' : 'Añadir estado';
    cancel.hidden = !def;
    error.textContent = '';
  }

  function run(fn) {
    try {
      store.commit(fn);
      return true;
    } catch (failure) {
      if (!(failure instanceof RoleError)) throw failure;
      error.textContent = failure.message;
      return false;
    }
  }

  function row(def) {
    const text = make('span', { className: 'status-name', textContent: def.name });
    const item = make('li', {}, statusBadges([def]), text);
    if (def.id === DEAD_ID) {
      item.append(make('span', { className: 'hint', textContent: 'Fijo: el personaje se ve en gris.' }));
      return item;
    }
    const edit = make('button', { type: 'button', textContent: 'Editar' });
    edit.setAttribute('aria-label', `Editar ${def.name}`);
    edit.addEventListener('click', () => {
      fill(def);
      name.focus();
    });
    const remove = make('button', { type: 'button', className: 'danger', textContent: 'Borrar' });
    remove.setAttribute('aria-label', `Borrar ${def.name}`);
    remove.addEventListener('click', () => {
      if (!window.confirm(`¿Borrar el estado "${def.name}"? Se quitará de todas las escenas.`)) return;
      if (!run((r) => removeStatusDef(r, def.id))) return;
      if (editing === def.id) fill(null);
      render();
      name.focus(); // its row is gone
    });
    item.append(edit, remove);
    return item;
  }

  const render = () => list.replaceChildren(...store.activeRole().statusDefs.map(row));

  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const def = { ...(editing && { id: editing }), name: name.value, symbol: symbol.value, color: color.value };
    if (!isSameStatusDef(store.activeRole(), def) && !run((r) => saveStatusDef(r, def))) return;
    fill(null);
    render();
    name.focus();
  });
  cancel.addEventListener('click', () => {
    fill(null);
    name.focus();
  });

  const title = make('h2', { id: 'statuses-title', textContent: 'Estados' });
  const close = make('button', { type: 'button', textContent: 'Cerrar' });
  const dialog = make(
    'dialog',
    { className: 'statuses' },
    title,
    make('p', { className: 'hint', textContent: 'La lista vale para todas las escenas; quién tiene cada estado cambia de una a otra.' }),
    list,
    error,
    form,
    make('div', { className: 'tutorial-actions' }, close),
  );
  dialog.setAttribute('aria-labelledby', title.id);
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    dialog.remove();
    opener.focus();
  });
  document.body.append(dialog);
  fill(null);
  render();
  dialog.showModal();
  name.focus();
}
