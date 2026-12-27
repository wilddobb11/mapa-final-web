// "Mis roles": a card for each role, to open, create, rename, duplicate, export, import and delete them.
// It covers the app, which keeps its size below (the maps are measured) and cannot be reached meanwhile.

import { openAccount } from './account.js';
import { limitText, megas } from '../cloud/limits.js';
import { byLastChange, countsText, modifiedText } from '../model/roleSummary.js';
import { openContextMenu } from './contextMenu.js';
import { ignoreSecondClick, make } from './dom.js';

const NEAR = 0.8; // of the space of the account, to warn
const MAX_NAME = 200; // as the server

// `files` saves and loads the .json; `onOpen()` runs after showing the active role and `onChange()` after
// an action, for it to be stored; `onEntrance()` goes to the entrance; `session` is the account, or null, and
// `logOut()` closes it. `cloud`, with an account: { sync, open(id), copyRoles(), removeAccount() }, whose cards include the roles
// not yet on this computer; `open` brings one, and answers false after saying why it could not. `behind` are the elements of the app.
export function mountHome(el, store, { files, behind, onOpen, onChange, onEntrance, session, logOut, cloud }) {
  const button = (label, run, props) => {
    const b = make('button', { type: 'button', textContent: label, ...props });
    b.addEventListener('click', run);
    return b;
  };
  const title = make('h1', { id: 'home-title', textContent: 'Mis roles', tabIndex: -1 });
  const list = make('ul', { className: 'role-cards' });
  const empty = make('p', { className: 'home-empty', textContent: 'Aún no tienes roles. Crea el primero o importa uno desde un archivo.', hidden: true });
  const where = make('p', { className: 'hint' });
  where.setAttribute('role', 'status');
  const account = button('', () => (session?.user() ? openAccount(session, { returnFocus: account, logOut, copyRoles: cloud?.copyRoles, removeAccount: cloud?.removeAccount }) : onEntrance()), { className: 'to-entrance' });
  function renderAccount() {
    account.textContent = session?.user() ? 'Mi cuenta' : 'Iniciar sesión';
    if (!cloud) return void (where.textContent = 'Tus roles se guardan en este equipo.');
    const { plan, used } = cloud.sync.account();
    const { kind, message } = cloud.sync.state();
    const full = plan && used >= plan.max_account_bytes * NEAR;
    const n = cloud.sync.cards().length;
    const parts = ['Tus roles se guardan en tu cuenta'];
    if (plan) parts.push(`${n} de ${plan.max_roles} roles`, `${megas(used)} de ${megas(plan.max_account_bytes)}${full ? ': queda poco espacio' : ''}`);
    if (['offline', 'signed-out'].includes(kind)) parts.push(message);
    const text = parts.join(' · ');
    if (where.textContent !== text) where.textContent = text;
    where.classList.toggle('warn', Boolean(full) || ['offline', 'signed-out'].includes(kind));
  }
  session?.subscribe(renderAccount);
  renderAccount();
  el.replaceChildren(
    make('div', { className: 'home-brand' }, make('span', { textContent: 'Mapa de relaciones' }), account),
    make(
      'div',
      { className: 'home-body' },
      make('div', { className: 'home-head' }, title, button('Importar…', () => fits() && files.load()), button('Crear rol', create, { className: 'main' })),
      where,
      empty,
      list,
    ),
  );

  const isOpen = () => !el.hidden;
  const cards = () => cloud?.sync.cards() ?? store.getState().roles;

  // Whether one more role fits in the account; says so when it does not.
  function fits() {
    const plan = cloud?.sync.account().plan;
    if (!plan || cards().length < plan.max_roles) return true;
    window.alert(limitText('limit_roles', plan));
    return false;
  }
  function validName(name) {
    if (!cloud || name.length <= MAX_NAME) return true;
    window.alert(`El nombre admite ${MAX_NAME} caracteres.`);
    return false;
  }
  // Runs something on a role, bringing it first if it is only in the cloud.
  async function withRole(id, run) {
    if (!cloud || (await cloud.open(id))) run(store.getState().roles.find((r) => r.id === id));
  }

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
    withRole(id, () => {
      store.setActive(id);
      hide();
    });
  }

  function create() {
    if (!fits()) return;
    const suggested = `Rol ${cards().length + 1}`;
    const name = window.prompt('Nombre del nuevo rol:', suggested);
    if (name === null || !validName(name.trim())) return;
    store.addRole(name.trim() || suggested);
    hide();
  }

  function rename(role) {
    const name = window.prompt('Nuevo nombre del rol:', role.name);
    if (name === null || !name.trim() || !validName(name.trim())) return;
    store.renameRole(role.id, name.trim());
    onChange();
  }

  async function remove(role) {
    if (!window.confirm(`¿Eliminar el rol «${role.name}» con todo lo que contiene? No se puede deshacer.`)) return;
    const index = [...list.children].findIndex((card) => card.dataset.id === role.id);
    if (cloud) {
      const { ok, message } = await cloud.sync.remove(role.id);
      if (!ok) return window.alert(message);
    } else store.deleteRole(role.id);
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
        { label: 'Cambiar nombre…', run: () => withRole(role.id, rename) },
        {
          label: 'Duplicar',
          run: () => {
            if (!fits()) return;
            withRole(role.id, () => {
              store.duplicateRole(role.id);
              onChange();
            });
          },
        },
        { label: 'Exportar…', run: () => withRole(role.id, () => files.save(role.id)) },
        { label: 'Eliminar…', run: () => remove(role) },
      ],
    });
  }

  // What a card of an account says about its place: only when it is not the usual one.
  function noteOf({ here, state }) {
    if (state) return state.message;
    return !here && cloud.sync.state().kind === 'offline' ? 'No está en este equipo: hace falta conexión' : '';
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
    const note = cloud ? noteOf(role) : store.isDirty(role.id) && 'Sin guardar en archivo';
    if (note) item.append(make('p', { className: 'role-unsaved', textContent: note }));
    item.dataset.id = role.id;
    return item;
  }

  // The cards are made again on each change; the focus goes back to the same button of the same role.
  function render() {
    if (!isOpen()) return;
    renderAccount();
    const focused = document.activeElement?.closest('.role-card')?.dataset.id;
    const which = document.activeElement?.classList.contains('role-more') ? '.role-more' : '.role-open';
    const now = Date.now();
    const roles = cards();
    list.replaceChildren(...byLastChange(roles).map((role) => card(role, now)));
    empty.hidden = roles.length > 0;
    if (focused) [...list.children].find((c) => c.dataset.id === focused)?.querySelector(which).focus();
  }

  if (cloud) cloud.sync.subscribe(render);
  else store.subscribe(render);
  return { show, hide, isOpen, focus: () => title.focus() };
}
