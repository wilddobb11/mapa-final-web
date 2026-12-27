// "Mis roles": a card for each role, to open, create, rename, duplicate, export, import and delete them.
// It covers the app, which keeps its size below (the maps are measured) and cannot be reached meanwhile.

import { openAccount } from './account.js';
import { byLastChange, countsText, modifiedText } from '../model/roleSummary.js';
import { openContextMenu } from './contextMenu.js';
import { ignoreSecondClick, make } from './dom.js';

// `files` saves and loads the .json; `onOpen()` runs after showing the active role and `onChange()` after
// an action, for it to be stored; `onEntrance()` goes to the entrance; `session` is the account, or null, and
// `logOut()` closes it. `behind` are the elements of the app.
export function mountHome(el, store, { files, behind, onOpen, onChange, onEntrance, session, logOut }) {
  const button = (label, run, props) => {
    const b = make('button', { type: 'button', textContent: label, ...props });
    b.addEventListener('click', run);
    return b;
  };
  const title = make('h1', { id: 'home-title', textContent: 'Mis roles', tabIndex: -1 });
  const list = make('ul', { className: 'role-cards' });
  const empty = make('p', { className: 'home-empty', textContent: 'Aún no tienes roles. Crea el primero o importa uno desde un archivo.', hidden: true });
  const where = make('p', { className: 'hint' });
  const account = button('', () => (session?.user() ? openAccount(session, { returnFocus: account, logOut }) : onEntrance()), { className: 'to-entrance' });
  function renderAccount() {
    const inside = Boolean(session?.user());
    account.textContent = inside ? 'Mi cuenta' : 'Iniciar sesión';
    where.textContent = inside
      ? 'Muy pronto tus roles se guardarán en tu cuenta. De momento se guardan solo en este equipo.'
      : 'Tus roles se guardan en este equipo.';
  }
  session?.subscribe(renderAccount);
  renderAccount();
  el.replaceChildren(
    make('div', { className: 'home-brand' }, make('span', { textContent: 'Mapa de relaciones' }), account),
    make(
      'div',
      { className: 'home-body' },
      make('div', { className: 'home-head' }, title, button('Importar…', () => files.load()), button('Crear rol', create, { className: 'main' })),
      where,
      empty,
      list,
    ),
  );

  const isOpen = () => !el.hidden;

  function show() {
    el.hidden = false;
    for (const other of behind) other.inert = true;
    document.body.classList.add('at-home');
    render();
    title.focus();
  }

  function hide() {
    el.hidden = true;
    for (const other of behind) other.inert = false;
    document.body.classList.remove('at-home');
    onOpen();
  }

  function open(id, e) {
    ignoreSecondClick(e);
    store.setActive(id);
    hide();
  }

  function create() {
    const suggested = `Rol ${store.getState().roles.length + 1}`;
    const name = window.prompt('Nombre del nuevo rol:', suggested);
    if (name === null) return;
    store.addRole(name.trim() || suggested);
    hide();
  }

  function rename(role) {
    const name = window.prompt('Nuevo nombre del rol:', role.name);
    if (name === null || !name.trim()) return;
    store.renameRole(role.id, name.trim());
    onChange();
  }

  function remove(role) {
    if (!window.confirm(`¿Eliminar el rol «${role.name}» con todo lo que contiene? No se puede deshacer.`)) return;
    const index = [...list.children].findIndex((card) => card.dataset.id === role.id);
    store.deleteRole(role.id);
    // To the card that takes its place, or to the last one.
    ((list.children[index] ?? list.lastElementChild)?.querySelector('.role-open') ?? title).focus();
    onChange();
  }

  function openMenu(role, more) {
    const { right, bottom } = more.getBoundingClientRect();
    openContextMenu({
      x: right - 170,
      y: bottom,
      returnFocus: more,
      items: [
        { label: 'Cambiar nombre…', run: () => rename(role) },
        {
          label: 'Duplicar',
          run: () => {
            store.duplicateRole(role.id);
            onChange();
          },
        },
        { label: 'Exportar…', run: () => files.save(role.id) },
        { label: 'Eliminar…', run: () => remove(role) },
      ],
    });
  }

  function card(role, now) {
    const more = button('⋯', () => openMenu(role, more), { className: 'icon role-more', title: `Opciones de ${role.name}` });
    more.setAttribute('aria-label', more.title);
    const item = make(
      'li',
      { className: 'role-card' },
      // Its area is the whole card (in the styles), under "⋯".
      make('h2', {}, button(role.name, (e) => open(role.id, e), { className: 'role-open', title: role.name })),
      more,
      make('p', { textContent: countsText(role) }),
      make('p', { textContent: modifiedText(role.modifiedAt, now) }),
    );
    if (store.isDirty(role.id)) item.append(make('p', { className: 'role-unsaved', textContent: 'Sin guardar en archivo' }));
    item.dataset.id = role.id;
    return item;
  }

  // The cards are made again on each change; the focus goes back to the same button of the same role.
  function render() {
    if (!isOpen()) return;
    const focused = document.activeElement?.closest('.role-card')?.dataset.id;
    const which = document.activeElement?.classList.contains('role-more') ? '.role-more' : '.role-open';
    const now = Date.now();
    const { roles } = store.getState();
    list.replaceChildren(...byLastChange(roles).map((role) => card(role, now)));
    empty.hidden = roles.length > 0;
    if (focused) [...list.children].find((c) => c.dataset.id === focused)?.querySelector(which).focus();
  }

  store.subscribe(render);
  return { show, hide, isOpen, focus: () => title.focus() };
}
