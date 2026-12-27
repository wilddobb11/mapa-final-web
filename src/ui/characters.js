// The list of characters at the left, with the field for a new one. A click opens the sheet (characterSheet.js).

import { RoleError, addCharacter, updateCharacter } from '../model/role.js';
import { colorOf } from '../model/attributes.js';
import { statusesOf, isDead, nameWithStatuses } from '../model/statusView.js';
import { statusBadges } from './statuses.js';
import { openContextMenu } from './contextMenu.js';
import { locationOf } from '../model/placement.js';
import { locateProblem } from './characterSheet.js';
import { removeFromMap } from './characterDialogs.js';
import { make } from './dom.js';

const DRAG_SLOP = 6; // pixels before a press on a row becomes a drag

// `maps` acts on physical maps: { canDrop(), drop(id, x, y), putIn(id, returnFocus), menuItems(id, returnFocus) }.
// `actions` is where the "+" button goes. Returns what gives the focus back to the list.
export function mountCharacters(el, store, { search, changes, onLocate, maps, sheet, actions }) {
  let adding = false; // the field for a new character was asked for
  let lastRoleId = store.getState().activeId;
  let message = '';

  const status = make('p', { className: 'status', role: 'alert' });
  const counter = make('p', { className: 'counter' });
  const list = make('ul', { className: 'character-list' });
  const nameInput = make('input', { type: 'text', placeholder: 'Nombre del personaje', maxLength: 100 });
  nameInput.setAttribute('aria-label', 'Nombre del nuevo personaje');
  const addButton = make('button', { type: 'button', textContent: 'Añadir' });
  const addRow = make('div', { className: 'add-row' }, nameInput, addButton);
  const addToggle = make('button', { type: 'button', className: 'icon', textContent: '+', title: 'Añadir personaje' });
  addToggle.setAttribute('aria-label', 'Añadir personaje');
  addToggle.addEventListener('click', () => showField(addRow.hidden));
  actions.append(addToggle);
  el.replaceChildren(status, addRow, counter, list);

  // An empty list always shows the field.
  function showField(on) {
    adding = on;
    render();
    if (addRow.hidden) addToggle.focus();
    else nameInput.focus();
  }

  function setMessage(text) {
    message = text;
    status.textContent = text;
  }

  // Run a role edit; show RoleError as a message, rethrow anything else.
  function run(fn) {
    try {
      store.commit(fn);
      setMessage('');
      return true;
    } catch (error) {
      if (!(error instanceof RoleError)) throw error;
      setMessage(error.message);
      render(); // the box that failed goes back
      return false;
    }
  }

  function addNew() {
    const name = nameInput.value;
    const was = adding;
    adding = true; // the field stays for the next one, also after the first of a list
    if (!run((role) => addCharacter(role, { name }))) return void (adding = was);
    nameInput.value = '';
    search.clear(); // a filter must not hide the character just added
  }
  addButton.addEventListener('click', addNew);
  nameInput.addEventListener('keydown', (e) => {
    if (e.isComposing) return; // Enter also ends IME composition
    if (e.key === 'Enter') addNew();
    else if (e.key === 'Escape') {
      e.preventDefault();
      showField(false);
    }
  });

  function locate(id) {
    setMessage(locateProblem(onLocate(id)));
  }

  let closeMenu = () => {};

  // Dragging a row onto a physical map. By touch only the color dot drags, so the list still scrolls.
  function dragFrom(row, swatch, id) {
    row.addEventListener('pointerdown', (down) => {
      if (down.button !== 0 || down.target.matches('input') || !maps.canDrop()) return;
      if (down.pointerType === 'touch' && down.target !== swatch) return;
      let ghost = null;
      const move = (e) => {
        if (e.pointerId !== down.pointerId) return;
        if (!ghost) {
          if (Math.hypot(e.clientX - down.clientX, e.clientY - down.clientY) < DRAG_SLOP) return;
          const name = store.activeRole().characters.find((c) => c.id === id)?.name;
          ghost = make('div', { className: 'drag-ghost', textContent: name });
          document.body.append(ghost);
          document.body.classList.add('dragging');
        }
        ghost.style.left = `${e.clientX + 12}px`;
        ghost.style.top = `${e.clientY + 12}px`;
      };
      const end = (e) => {
        if (e.pointerId !== down.pointerId) return;
        window.removeEventListener('pointermove', move);
        window.removeEventListener('pointerup', end);
        window.removeEventListener('pointercancel', end);
        if (!ghost) return;
        ghost.remove();
        document.body.classList.remove('dragging');
        // A drag is not a click on the row: the one the browser may send is swallowed.
        const swallow = (click) => click.stopPropagation();
        window.addEventListener('click', swallow, true);
        setTimeout(() => window.removeEventListener('click', swallow, true));
        if (e.type === 'pointerup') maps.drop(id, e.clientX, e.clientY);
      };
      window.addEventListener('pointermove', move);
      window.addEventListener('pointerup', end);
      window.addEventListener('pointercancel', end);
    });
  }

  // Rows are reused while the list of ids is unchanged, so focus and in-flight clicks survive edits.
  let rowRefs = new Map();
  function buildRow(c) {
    const check = make('input', { type: 'checkbox', className: 'eye', title: 'Mostrar en el mapa de relaciones' });
    check.addEventListener('click', (e) => e.stopPropagation());
    check.addEventListener('change', () => run((r) => updateCharacter(r, c.id, { visible: check.checked })));
    const swatch = make('span', { className: 'swatch' });
    // A button, so the sheet can be opened with the keyboard; its click bubbles to the row.
    const nameSpan = make('button', { type: 'button', className: 'name' });
    const badges = make('span', { className: 'row-badges' });
    const row = make('li', {}, swatch, nameSpan, badges, check);
    row.addEventListener('click', (e) => {
      setMessage('');
      sheet.show(c.id, { focus: e.detail === 0 }); // by keyboard, the focus goes along
    });
    // Right click, and the keyboard Menu key or Shift+F10 on the name.
    row.addEventListener('contextmenu', (e) => {
      e.preventDefault();
      closeMenu();
      const box = row.getBoundingClientRect();
      const fromPointer = e.clientX !== 0 || e.clientY !== 0;
      const role = store.activeRole();
      const items = [{ label: 'Localizar en el mapa', run: () => locate(c.id) }];
      items.push(...maps.menuItems(c.id, nameSpan));
      if (role.maps.length) items.push({ label: 'Poner en…', run: () => maps.putIn(c.id, nameSpan) });
      if (locationOf(role, c.id)) items.push({ label: 'Quitar del mapa', run: () => removeFromMap(store, c.id) });
      closeMenu = openContextMenu({
        x: fromPointer ? e.clientX : box.left,
        y: fromPointer ? e.clientY : box.bottom,
        items,
        returnFocus: nameSpan,
      });
    });
    dragFrom(row, swatch, c.id);
    rowRefs.set(c.id, { row, check, swatch, nameSpan, badges });
    return row;
  }

  // Rebuilds the rows only when the set or order of characters changes; otherwise updates them.
  function renderList(role) {
    const same =
      rowRefs.size === role.characters.length && role.characters.every((c, i) => list.children[i] === rowRefs.get(c.id)?.row);
    if (!same) {
      rowRefs = new Map();
      list.replaceChildren(...role.characters.map(buildRow));
    }
    const matches = search.ids();
    const changed = changes.of('list')?.characters;
    const selectedId = sheet.shownId();
    for (const c of role.characters) {
      const ref = rowRefs.get(c.id);
      ref.row.hidden = matches !== null && !matches.has(c.id);
      ref.check.checked = c.visible;
      ref.row.classList.toggle('off', !c.visible);
      ref.check.setAttribute('aria-label', `Mostrar ${c.name}`);
      const dead = isDead(role, c.id);
      const color = colorOf(role, c); // null without category in the attribute that colors the maps
      ref.swatch.style.background = dead ? '' : (color ?? ''); // gray from the style sheet
      ref.swatch.classList.toggle('dead', dead);
      ref.swatch.classList.toggle('none', !dead && !color);
      ref.nameSpan.textContent = c.name;
      const statuses = statusesOf(role, c.id);
      const isChanged = changed?.has(c.id) ?? false;
      if (statuses.length || isChanged) {
        ref.nameSpan.setAttribute('aria-label', `${nameWithStatuses(role, c)}${isChanged ? ', estados cambiados' : ''}`);
      } else ref.nameSpan.removeAttribute('aria-label');
      ref.badges.replaceChildren(statusBadges(statuses));
      if (c.id === selectedId) ref.nameSpan.setAttribute('aria-current', 'true');
      else ref.nameSpan.removeAttribute('aria-current');
      ref.row.className = c.id === selectedId ? 'selected' : '';
      ref.row.classList.toggle('changed', isChanged);
    }
  }

  function render() {
    const role = store.activeRole();
    if (role.id !== lastRoleId) {
      lastRoleId = role.id;
      adding = false;
      setMessage('');
    }
    const n = role.characters.length;
    const total = n === 1 ? '1 personaje' : `${n} personajes`;
    counter.textContent = search.ids() ? `${search.count()} de ${total}` : total;
    status.textContent = message;
    renderList(role);
    addRow.hidden = !adding && n > 0;
    addToggle.setAttribute('aria-expanded', String(!addRow.hidden));
  }

  store.subscribe(() => closeMenu()); // its character may be gone or changed
  store.subscribe(render);
  search.subscribe(render);
  changes.subscribe(render);
  sheet.subscribe(render);
  render();

  return {
    // The row of that character, or "+" when it is not there.
    focusRow(id) {
      const ref = rowRefs.get(id);
      (ref && !ref.row.hidden ? ref.nameSpan : addToggle).focus();
    },
  };
}
