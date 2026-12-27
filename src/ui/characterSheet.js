// The sheet of a character, at the right: name, color, place, statuses, attributes and properties. It lies
// over the map or, fixed, has a column of its own; the layers panel shares that choice.
import { RoleError, updateCharacter, removeCharacter, normalizeColor, setStatus } from '../model/role.js';
import { isSecret, setSecret, locationOf } from '../model/placement.js';
import { getLayersPanel } from '../model/settings.js';
import { statusBadges, openStatusDialog } from './statuses.js';
import { attributeFields } from './attributes.js';
import { make } from './dom.js';

const GAP = 8; // pixels between the sheet and the edge of the map

const LOCATE_PROBLEMS = {
  nowhere: 'Ese personaje no está colocado en ningún mapa.', // on "Mapas"
  hidden: 'Ese personaje está oculto: marca su ojo en la lista y pulsa «Generar mapa».',
  unplaced: 'Ese personaje aún no está en el mapa: pulsa «Generar mapa».',
};

// What to tell when a character cannot be located; empty when it was.
export const locateProblem = (result) => LOCATE_PROBLEMS[result] ?? '';

// `onLocate(id)` shows the character on the map, `onMode(mode)` runs when "Fijar" is pressed ('dropdown' or
// 'fixed') and `giveFocus(id)` takes the focus when the sheet closes with it.
export function mountSheet(el, store, { onLocate, onMode, giveFocus }) {
  let id = null; // the character shown
  let mode = getLayersPanel();
  let forceSync = false;
  let refused = false; // the last click or key left a value that was not taken
  let fieldsKey = null;
  let fields = null;
  const listeners = new Set();

  const title = make('h2', { id: 'sheet-title', textContent: 'Personaje' });
  const pin = make('button', { type: 'button' });
  pin.addEventListener('click', () => onMode(mode === 'fixed' ? 'dropdown' : 'fixed'));
  const closeButton = make('button', { type: 'button', className: 'icon', textContent: '×', title: 'Cerrar la ficha' });
  closeButton.setAttribute('aria-label', closeButton.title);
  closeButton.addEventListener('click', () => close());
  const status = make('p', { className: 'status', role: 'alert' });
  const body = make('div', {});
  el.replaceChildren(make('div', { className: 'panel-head' }, title, pin, closeButton), status, body);
  el.setAttribute('aria-labelledby', title.id);
  el.tabIndex = -1; // a click on it keeps the focus inside

  const setMessage = (text) => (status.textContent = text);

  // Run a role edit; show RoleError as a message, rethrow anything else.
  function run(fn) {
    try {
      store.commit(fn);
      setMessage('');
      return true;
    } catch (error) {
      if (!(error instanceof RoleError)) throw error;
      setMessage(error.message);
      refused = true;
      forceSync = true; // revert the field that failed, even though it has focus
      render();
      forceSync = false;
      return false;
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
      fields?.addProp.focus(); // the row that held the focus is gone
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
    return { own, nodes: [make('h3', { textContent: 'Estados en esta escena' }), options, edit], sync };
  }

  // Where the character stands on the physical maps in this scene; nothing while there are no maps.
  function locationText(role, id) {
    if (!role.maps.length) return '';
    const at = locationOf(role, id);
    const map = at && role.maps.find((m) => m.id === at.mapId);
    return `Ubicación: ${at ? (at.place ? `${at.place.name} (${map.name})` : map.name) : 'sin colocar'}`;
  }

  // Builds the fields of a character; while it is the same one with the same properties, only their values change.
  function renderFields(character) {
    const key = `${character.id}:${character.properties.length}`;
    if (key === fieldsKey) {
      // Same structure: sync values in place so focus is never lost.
      const { name, color, props, statuses, attributes, location } = fields;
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
    fieldsKey = key;
    const name = make('input', { type: 'text', value: character.name, maxLength: 100 });
    name.setAttribute('aria-label', 'Nombre');
    name.addEventListener('change', () => run((r) => updateCharacter(r, character.id, { name: name.value })));
    const color = make('input', { type: 'color', value: normalizeColor(character.color) ?? '#888888' });
    color.setAttribute('aria-label', 'Color');
    color.addEventListener('change', () => run((r) => updateCharacter(r, character.id, { color: color.value })));
    const addProp = make('button', { type: 'button', textContent: 'Añadir propiedad' });
    addProp.addEventListener('click', () => {
      if (run((r) => updateCharacter(r, character.id, { properties: [...r.characters.find((c) => c.id === character.id).properties, { key: '', value: '' }] }))) {
        fields.props.at(-1)?.key.focus();
      }
    });
    const locateButton = make('button', { type: 'button', textContent: 'Localizar' });
    locateButton.title = 'Localizar en el mapa';
    locateButton.addEventListener('click', () => setMessage(locateProblem(onLocate(character.id))));
    const del = make('button', { type: 'button', className: 'danger', textContent: 'Borrar personaje' });
    del.addEventListener('click', () => {
      if (!window.confirm(`¿Borrar a "${store.activeRole().characters.find((c) => c.id === character.id)?.name}"?`)) return;
      run((r) => removeCharacter(r, character.id)); // the sheet closes by itself
    });
    const rows = character.properties.map((_, i) => propertyRow(character, i));
    const statuses = statusSection();
    statuses.sync(character);
    const attributes = attributeFields(store, run);
    attributes.sync(character);
    const location = make('p', { className: 'hint', textContent: locationText(store.activeRole(), character.id) });
    fields = { name, color, statuses, attributes, location, addProp, props: rows.map((r) => r.refs) };
    body.replaceChildren(
      make('div', { className: 'edit-row' }, name, color),
      make('div', { className: 'sheet-place' }, location, locateButton),
      ...statuses.nodes,
      ...attributes.nodes,
      make('h3', { textContent: 'Propiedades' }),
      ...rows.map((r) => r.node),
      addProp,
      make('h3', { textContent: 'Jugadores' }),
      statuses.own,
      make('div', { className: 'editor-actions' }, del),
    );
  }

  function render() {
    const character = id && store.activeRole().characters.find((c) => c.id === id);
    if (id && !character) return set(null); // deleted, undone, or another list
    el.hidden = !character;
    el.classList.toggle('over', mode === 'dropdown');
    el.parentElement.classList.toggle('sheet-open', Boolean(character));
    el.parentElement.classList.toggle('sheet-over', Boolean(character) && mode === 'dropdown');
    pin.textContent = mode === 'fixed' ? 'Soltar' : 'Fijar';
    if (character) renderFields(character);
  }

  function set(next) {
    const was = id;
    const focused = el.contains(document.activeElement);
    id = next;
    if (!next) fieldsKey = fields = null;
    setMessage('');
    render();
    listeners.forEach((listener) => listener());
    if (!next && was && focused) giveFocus(was);
  }

  // A field applies what was typed when it loses the focus: here, before it goes away.
  // False when it was refused, also if the click that leaves the field did it just before.
  function applyTyped() {
    if (body.contains(document.activeElement)) document.activeElement.blur();
    return !refused;
  }
  for (const gesture of ['pointerdown', 'keydown']) window.addEventListener(gesture, () => (refused = false), true);

  function close() {
    if (!id) return;
    const focused = el.contains(document.activeElement);
    const field = document.activeElement;
    // Refused (a repeated name): it stays, with the reason in sight.
    if (!applyTyped()) return void (body.contains(field) && field.focus());
    if (focused) el.focus();
    set(null);
  }

  // Closes it if it lies over the map; false when there was nothing to close.
  function dismiss() {
    if (el.hidden || mode !== 'dropdown' || !el.offsetParent) return false;
    close();
    return true;
  }

  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.isComposing || mode !== 'dropdown') return;
    e.preventDefault(); // the drawing mode behind stays
    e.stopPropagation();
    dismiss();
  });
  // Esc from elsewhere, once nothing else has used it (on the window: after the map's own handlers).
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || e.repeat) return;
    if (document.querySelector('dialog[open]') || e.target.closest?.('input, textarea, select')) return;
    if (dismiss()) e.preventDefault();
  });

  store.subscribe(render);
  render();

  return {
    show(next, { focus = false } = {}) {
      if (next !== id) {
        if (!applyTyped()) return; // it stays, with the reason in sight
        set(next);
      }
      // On narrow windows it is under the map.
      const { top } = el.getBoundingClientRect();
      if (top < 0 || top > window.innerHeight * 0.7) el.scrollIntoView({ block: 'start' });
      if (focus) fields?.name.focus();
    },
    // The character chosen on the map: shown only if the sheet is already open.
    follow(next) {
      if (id && next && next !== id) this.show(next);
    },
    close,
    dismiss,
    shownId: () => id,
    // Pixels of the map it hides, at its right.
    covered: () => (el.hidden || getComputedStyle(el).position !== 'absolute' ? 0 : el.offsetWidth + GAP),
    setMode(next) {
      mode = next;
      render();
      listeners.forEach((listener) => listener());
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
