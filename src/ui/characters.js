// The "Personajes" panel: the character list and the editor of the selected one.

import { RoleError, addCharacter, updateCharacter, removeCharacter, normalizeColor, setStatus } from '../model/role.js';
import { colorOf } from '../model/attributes.js';
import { statusesOf, isDead, nameWithStatuses } from '../model/statusView.js';
import { isSecret, setSecret } from '../model/placement.js';
import { statusBadges, openStatusDialog } from './statuses.js';
import { attributeFields } from './attributes.js';
import { openContextMenu } from './contextMenu.js';
import { locationOf } from '../model/placement.js';
import { removeFromMap } from './characterDialogs.js';
import { make } from './dom.js';

const DRAG_SLOP = 6; // pixels before a press on a row becomes a drag

const LOCATE_PROBLEMS = {
  nowhere: 'Ese personaje no está colocado en ningún mapa.', // on the maps tab
  hidden: 'Ese personaje está oculto: marca su casilla y pulsa «Generar mapa».',
  unplaced: 'Ese personaje aún no está en el mapa: pulsa «Generar mapa».',
};

// `maps` acts on physical maps: { canDrop(), drop(id, x, y), putIn(id, returnFocus), menuItems(id, returnFocus) }.
export function mountCharacters(el, store, { search, changes, onLocate, maps }) {
  let selectedId = null;
  let lastRoleId = store.getState().activeId;
  let message = '';

  const status = make('p', { className: 'status', role: 'alert' });
  const counter = make('p', { className: 'counter' });
  const list = make('ul', { className: 'character-list' });
  const editor = make('div', { className: 'editor' });
  const nameInput = make('input', { type: 'text', placeholder: 'Nombre del personaje', maxLength: 100 });
  nameInput.setAttribute('aria-label', 'Nombre del nuevo personaje');
  const addButton = make('button', { type: 'button', textContent: 'Añadir personaje' });
  const addRow = make('div', { className: 'add-row' }, nameInput, addButton);
  el.replaceChildren(status, counter, addRow, list, editor);

  function setMessage(text) {
    message = text;
    status.textContent = text;
  }

  let forceSync = false;

  // Run a role edit; show RoleError as a message, rethrow anything else.
  function run(fn) {
    try {
      store.commit(fn);
      setMessage('');
      return true;
    } catch (error) {
      if (!(error instanceof RoleError)) throw error;
      setMessage(error.message);
      forceSync = true; // revert the field that failed, even though it has focus
      render();
      forceSync = false;
      return false;
    }
  }

  function selected() {
    return store.activeRole().characters.find((c) => c.id === selectedId);
  }

  function addNew() {
    const name = nameInput.value;
    if (!run((role) => addCharacter(role, { name }))) return;
    nameInput.value = '';
    search.clear(); // a filter must not hide the character just added
  }
  addButton.addEventListener('click', addNew);
  nameInput.addEventListener('keydown', (e) => {
    if (e.key === 'Enter' && !e.isComposing) addNew(); // Enter also ends IME composition
  });

  function locate(id) {
    setMessage(LOCATE_PROBLEMS[onLocate(id)] ?? '');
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
    const check = make('input', { type: 'checkbox' });
    check.addEventListener('click', (e) => e.stopPropagation());
    check.addEventListener('change', () => run((r) => updateCharacter(r, c.id, { visible: check.checked })));
    const swatch = make('span', { className: 'swatch' });
    // A button, so the editor can be opened with the keyboard; its click bubbles to the row.
    const nameSpan = make('button', { type: 'button', className: 'name' });
    const badges = make('span', { className: 'row-badges' });
    const row = make('li', {}, check, swatch, nameSpan, badges);
    row.addEventListener('click', () => {
      selectedId = c.id;
      setMessage('');
      render();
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
    for (const c of role.characters) {
      const ref = rowRefs.get(c.id);
      ref.row.hidden = matches !== null && !matches.has(c.id);
      ref.check.checked = c.visible;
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

  function propertyRow(character, index) {
    const cur = () => store.activeRole().characters.find((c) => c.id === character.id);
    const prop = character.properties[index];
    const key = make('input', { type: 'text', value: prop.key ?? '', placeholder: 'Clave' });
    const value = make('input', { type: 'text', value: prop.value ?? '', placeholder: 'Valor' });
    key.setAttribute('aria-label', 'Clave de la propiedad');
    value.setAttribute('aria-label', 'Valor de la propiedad');
    const save = () => {
      const now = cur()?.properties[index];
      if (key.value === (now?.key ?? '') && value.value === (now?.value ?? '')) return;
      run((r) => {
        const props = r.characters.find((c) => c.id === character.id).properties.map((p) => ({ ...p }));
        props[index] = { key: key.value, value: value.value };
        updateCharacter(r, character.id, { properties: props });
      });
    };
    key.addEventListener('change', save);
    value.addEventListener('change', save);
    const remove = make('button', { type: 'button', textContent: 'Quitar' });
    remove.addEventListener('click', () => {
      run((r) => updateCharacter(r, character.id, { properties: r.characters.find((c) => c.id === character.id).properties.filter((_, i) => i !== index) }));
      editorRefs?.addProp.focus(); // the row that held the focus is gone
    });
    return { node: make('div', { className: 'prop-row' }, key, value, remove), refs: { key, value } };
  }

  // The statuses of the character in the scene on screen. The checkboxes are rebuilt only when the
  // list of statuses changes, so a focused one keeps the focus.
  function statusSection() {
    const options = make('div', { className: 'status-options' });
    const edit = make('button', { type: 'button', textContent: 'Editar estados…' });
    edit.addEventListener('click', () => openStatusDialog(store, edit));
    let defs = null;
    let checks = [];
    // "Oculto para jugadores", of the character and of each status it has.
    const hidden = make('input', { type: 'checkbox' });
    const own = make('label', { className: 'check-row' }, hidden, 'Oculto para jugadores');
    let characterId = null;
    hidden.addEventListener('change', () => run((r) => setSecret(r, characterId, hidden.checked)));
    const sync = (character) => {
      const role = store.activeRole();
      characterId = character.id;
      hidden.checked = isSecret(role, character.id);
      if (role.statusDefs !== defs) {
        defs = role.statusDefs;
        checks = defs.map((def) => {
          const check = make('input', { type: 'checkbox' });
          check.addEventListener('change', () => run((r) => setStatus(r, character.id, def.id, check.checked)));
          const secret = make('input', { type: 'checkbox' });
          secret.setAttribute('aria-label', `Oculto para jugadores: ${def.name}`);
          secret.addEventListener('change', () => run((r) => setSecret(r, character.id, secret.checked, def.id)));
          return { def, check, secret, secretLabel: make('label', { className: 'check-row secret-status' }, secret, 'Oculto') };
        });
        options.replaceChildren(
          ...checks.flatMap(({ def, check, secretLabel }) => [make('label', { className: 'check-row' }, check, statusBadges([def]), ` ${def.name}`), secretLabel]),
        );
      }
      for (const { def, check, secret, secretLabel } of checks) {
        check.checked = role.statuses[character.id]?.includes(def.id) ?? false;
        secret.checked = isSecret(role, character.id, def.id);
        secretLabel.hidden = !check.checked;
      }
    };
    return { nodes: [own, make('h3', { textContent: 'Estados en esta escena' }), options, edit], sync };
  }

  // Where the character stands on the physical maps in this scene; nothing while there are no maps.
  function locationText(role, id) {
    if (!role.maps.length) return '';
    const at = locationOf(role, id);
    const map = at && role.maps.find((m) => m.id === at.mapId);
    return `Ubicación: ${at ? (at.place ? `${at.place.name} (${map.name})` : map.name) : 'sin colocar'}`;
  }

  let editorKey = null;
  let editorRefs = null;
  function renderEditor(character) {
    if (!character) {
      editorKey = null;
      editor.replaceChildren();
      return;
    }
    const key = `${character.id}:${character.properties.length}`;
    if (key === editorKey) {
      // Same structure: sync values in place so focus is never lost.
      const { name, color, props, statuses, attributes, location } = editorRefs;
      statuses.sync(character);
      attributes.sync(character);
      location.textContent = locationText(store.activeRole(), character.id);
      if (name.value !== character.name && (forceSync || document.activeElement !== name)) name.value = character.name;
      color.value = normalizeColor(character.color) ?? '#888888';
      character.properties.forEach((p, i) => {
        if (forceSync || document.activeElement !== props[i].key) props[i].key.value = p.key ?? '';
        if (forceSync || document.activeElement !== props[i].value) props[i].value.value = p.value ?? '';
      });
      return;
    }
    editorKey = key;
    const name = make('input', { type: 'text', value: character.name, maxLength: 100 });
    name.setAttribute('aria-label', 'Nombre');
    name.addEventListener('change', () => run((r) => updateCharacter(r, character.id, { name: name.value })));
    const color = make('input', { type: 'color', value: normalizeColor(character.color) ?? '#888888' });
    color.setAttribute('aria-label', 'Color');
    color.addEventListener('change', () => run((r) => updateCharacter(r, character.id, { color: color.value })));
    const addProp = make('button', { type: 'button', textContent: 'Añadir propiedad' });
    addProp.addEventListener('click', () => {
      if (run((r) => updateCharacter(r, character.id, { properties: [...r.characters.find((c) => c.id === character.id).properties, { key: '', value: '' }] }))) {
        editorRefs.props.at(-1)?.key.focus();
      }
    });
    const locateButton = make('button', { type: 'button', textContent: 'Localizar' });
    locateButton.title = 'Localizar en el mapa';
    locateButton.addEventListener('click', () => locate(character.id));
    const del = make('button', { type: 'button', className: 'danger', textContent: 'Borrar personaje' });
    del.addEventListener('click', () => {
      if (!window.confirm(`¿Borrar a "${store.activeRole().characters.find((c) => c.id === character.id)?.name}"?`)) return;
      run((r) => removeCharacter(r, character.id));
      nameInput.focus(); // the editor that held the focus is gone
    });
    const rows = character.properties.map((_, i) => propertyRow(character, i));
    const statuses = statusSection();
    statuses.sync(character);
    const attributes = attributeFields(store, run);
    attributes.sync(character);
    const location = make('p', { className: 'hint', textContent: locationText(store.activeRole(), character.id) });
    editorRefs = { name, color, statuses, attributes, location, addProp, props: rows.map((r) => r.refs) };
    editor.replaceChildren(
      make('h2', { textContent: 'Editar personaje' }),
      make('div', { className: 'edit-row' }, name, color),
      location,
      ...statuses.nodes,
      ...attributes.nodes,
      make('h3', { textContent: 'Propiedades' }),
      ...rows.map((r) => r.node),
      make('div', { className: 'editor-actions' }, addProp, locateButton, del),
    );
  }

  function render() {
    const role = store.activeRole();
    if (role.id !== lastRoleId) {
      lastRoleId = role.id;
      selectedId = null;
      setMessage('');
    }
    if (selectedId && !role.characters.some((c) => c.id === selectedId)) selectedId = null;
    const n = role.characters.length;
    const total = n === 1 ? '1 personaje' : `${n} personajes`;
    counter.textContent = search.ids() ? `${search.count()} de ${total}` : total;
    status.textContent = message;
    renderList(role);
    renderEditor(selected());
  }

  store.subscribe(() => closeMenu()); // its character may be gone or changed
  store.subscribe(render);
  search.subscribe(render);
  changes.subscribe(render);
  render();
}
