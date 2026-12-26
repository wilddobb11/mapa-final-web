// The dialog of a group on a map: who is in it, taking them out, adding others, renaming and moving it.
import { addToGroup, removeFromGroup, renameGroup } from '../model/placement.js';
import { RoleError } from '../model/role.js';
import { openPutIn, reveal } from './characterDialogs.js';

function make(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

function button(label, onClick, title) {
  const b = make('button', { type: 'button', textContent: label });
  if (title) b.setAttribute('aria-label', title);
  b.addEventListener('click', onClick);
  return b;
}

// Dialog of a group on a map: rename, move, add and take out members.
export function openGroup(store, { groupId, centre, returnFocus }) {
  if (document.querySelector('dialog[open]')) return;
  const roleId = store.getState().activeId;
  const find = () => (store.activeRole().id === roleId ? store.activeRole().groups.find((g) => g.id === groupId) : undefined);
  if (!find()) return;

  function run(fn) {
    try {
      store.commit(fn, { ifChanged: true });
    } catch (error) {
      if (!(error instanceof RoleError)) throw error;
      window.alert(error.message);
    }
  }

  const title = make('h2', { id: 'group-dialog-title' });
  const list = make('ul', { className: 'layer-list' });
  const others = make('select', {});
  others.setAttribute('aria-label', 'Personaje que añadir');
  const add = button('Añadir…', () => {
    const id = others.value;
    const group = find();
    if (!id || !group) return;
    run((r) => addToGroup(r, groupId, id));
    reveal(store, group.mapId, group.layerId, id);
    others.focus();
  });
  const rename = button('Renombrar', () => {
    const group = find();
    if (!group) return;
    const name = window.prompt('Nuevo nombre del grupo:', group.name);
    if (name === null || !name.trim() || name.trim() === group.name) return;
    run((r) => renameGroup(r, groupId, name));
  });
  const move = button('Mover grupo…', () => {
    dialog.close();
    openPutIn(store, { groupId, centre, returnFocus });
  });
  const close = button('Cerrar', () => dialog.close());

  function render() {
    const group = find();
    if (!group) return dialog.close(); // left empty, undone or gone with its scene
    const { characters } = store.activeRole();
    const nameOf = (id) => characters.find((c) => c.id === id)?.name ?? '';
    title.textContent = `${group.name} (${group.members.length})`;
    const hadFocus = list.contains(document.activeElement);
    list.replaceChildren(
      ...group.members.map((id) =>
        make(
          'li',
          {},
          make('span', { textContent: nameOf(id) }),
          make('div', { className: 'layer-actions' }, button('Sacar del grupo', () => run((r) => removeFromGroup(r, groupId, id)), `Sacar del grupo: ${nameOf(id)}`)),
        ),
      ),
    );
    if (hadFocus) close.focus();
    const outside = characters.filter((c) => !group.members.includes(c.id));
    others.replaceChildren(...outside.map((c) => make('option', { value: c.id, textContent: c.name })));
    others.disabled = add.disabled = !outside.length;
  }

  const dialog = make(
    'dialog',
    { className: 'layers' },
    title,
    list,
    make('div', { className: 'options-row' }, others, add),
    make('div', { className: 'tutorial-actions' }, rename, move, close),
  );
  dialog.setAttribute('aria-labelledby', title.id);
  const unsubscribe = store.subscribe(render);
  dialog.addEventListener('close', () => {
    unsubscribe();
    dialog.remove();
    returnFocus?.focus();
  });
  document.body.append(dialog);
  render();
  dialog.showModal();
}
