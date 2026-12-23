// Putting characters on maps without dragging, and the lists of those hidden on a map or gathered in a zone.
import { contentOf, setMapView } from '../model/maps.js';
import { locationOf, moveGroup, placeInto, pointIn, unplaceCharacter } from '../model/placement.js';
import { placeAt } from '../map/geometry.js';
import { RoleError } from '../model/role.js';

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

function openDialog(title, returnFocus, ...children) {
  const heading = make('h2', { id: 'character-dialog-title', textContent: title });
  const dialog = make('dialog', { className: 'layers' }, heading, ...children);
  dialog.setAttribute('aria-labelledby', heading.id);
  dialog.addEventListener('close', () => {
    dialog.remove();
    returnFocus?.focus();
  });
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

const nameOf = (role, id) => role.characters.find((c) => c.id === id)?.name ?? '';

// Runs an edit that places a character; true when it was done.
function commit(store, fn) {
  try {
    store.commit(fn, { ifChanged: true });
    return true;
  } catch (error) {
    if (!(error instanceof RoleError)) throw error;
    window.alert(error.message);
    return false;
  }
}

// A character just placed must be seen: its layer and itself stop being hidden on that map.
export function reveal(store, mapId, layerId, id) {
  const view = store.activeRole().mapViews[mapId];
  if (!view) return;
  const patch = {};
  if (view.hidden?.includes(id)) patch.hidden = view.hidden.filter((h) => h !== id);
  if (view.layers?.[layerId] === 'hidden') {
    patch.layers = { ...view.layers };
    delete patch.layers[layerId];
  }
  if (Object.keys(patch).length) store.setMapView(mapId, patch);
}

// Where a group stands, as locationOf gives it for a character.
function groupLocation(role, group) {
  const { layers } = contentOf(role, group.mapId);
  const layer = layers.find((l) => l.id === group.layerId);
  return { mapId: group.mapId, layerId: group.layerId, place: placeAt(layer.places, [group.x, group.y]) };
}

// "Poner en…": map, layer and place, for a character or for a whole group, which stays on its map.
// `centre(mapId)` is the point used when no place is chosen.
export function openPutIn(store, { id, groupId, mapId, centre, returnFocus }) {
  if (document.querySelector('dialog[open]')) return;
  const role = store.activeRole();
  if (!role.maps.length) return;
  const group = groupId && role.groups.find((g) => g.id === groupId);
  if (groupId && !group) return;
  const at = group ? groupLocation(role, group) : locationOf(role, id);
  const mapSelect = make('select', {}, ...role.maps.map((m) => make('option', { value: m.id, textContent: m.name })));
  mapSelect.value = at?.mapId ?? mapId ?? role.maps[0].id;
  mapSelect.disabled = Boolean(group);
  const layerSelect = make('select', {});
  const placeSelect = make('select', {});

  const layers = () => contentOf(store.activeRole(), mapSelect.value).layers;
  function fillPlaces() {
    const { places } = layers().find((l) => l.id === layerSelect.value);
    placeSelect.replaceChildren(
      make('option', { value: '', textContent: 'En el centro del mapa' }),
      ...places.map((p) => make('option', { value: p.id, textContent: p.name })),
    );
    placeSelect.value = at?.layerId === layerSelect.value ? (at.place?.id ?? '') : (places[0]?.id ?? '');
  }
  function fillLayers() {
    layerSelect.replaceChildren(...layers().map((l) => make('option', { value: l.id, textContent: l.name })).reverse());
    const chosen = at?.mapId === mapSelect.value ? at.layerId : role.mapViews[mapSelect.value]?.activeLayerId;
    layerSelect.value = layers().some((l) => l.id === chosen) ? chosen : layers()[0].id;
    fillPlaces();
  }
  mapSelect.addEventListener('change', fillLayers);
  layerSelect.addEventListener('change', fillPlaces);
  fillLayers();

  const form = make(
    'form',
    {},
    make('div', { className: 'options-row' }, make('label', {}, 'Mapa ', mapSelect), make('label', {}, 'Capa ', layerSelect), make('label', {}, 'Lugar ', placeSelect)),
    make('div', { className: 'tutorial-actions' }, button('Cancelar', () => dialog.close()), make('button', { type: 'submit', textContent: 'Aceptar' })),
  );
  const dialog = openDialog(group ? `Mover «${group.name}» a…` : `Poner a ${nameOf(role, id)} en…`, returnFocus, form);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const [x, y] = centre(mapSelect.value);
    const target = { mapId: mapSelect.value, layerId: layerSelect.value, placeId: placeSelect.value || null, x, y };
    if (group) commit(store, (r) => moveGroup(r, groupId, { layerId: target.layerId, ...pointIn(r, target) }));
    else if (commit(store, (r) => placeInto(r, id, target))) reveal(store, target.mapId, target.layerId, id);
    dialog.close();
  });
  (group ? layerSelect : mapSelect).focus();
}

export function removeFromMap(store, id) {
  commit(store, (r) => unplaceCharacter(r, id));
}

// Which characters a map shows. The boxes of the character list do not affect physical maps.
export function openHidden(store, { mapId, returnFocus }) {
  if (document.querySelector('dialog[open]')) return;
  const role = store.activeRole();
  const hidden = new Set(role.mapViews[mapId]?.hidden ?? []);
  const rows = role.characters.map((c) => {
    const check = make('input', { type: 'checkbox', checked: !hidden.has(c.id) });
    check.addEventListener('change', () => {
      if (check.checked) hidden.delete(c.id);
      else hidden.add(c.id);
      store.setMapView(mapId, { hidden: [...hidden] });
    });
    return make('li', {}, make('label', { className: 'check-row' }, check, c.name));
  });
  const list = make('ul', { className: 'layer-list' }, ...(rows.length ? rows : [make('li', { textContent: 'No hay personajes.' })]));
  const dialog = openDialog(
    'Personajes visibles en este mapa',
    returnFocus,
    make('p', { className: 'hint', textContent: 'Las casillas desmarcadas no se ven en este mapa, en ninguna escena.' }),
    list,
    make('div', { className: 'tutorial-actions' }, button('Cerrar', () => dialog.close())),
  );
}

// The characters of a zone, with what can be done with each.
export function openOccupants(store, { title, ids, mapId, centre, returnFocus }) {
  if (document.querySelector('dialog[open]')) return;
  const role = store.activeRole();
  const rows = ids.map((id) => {
    const name = nameOf(role, id);
    // Each action closes this list first, as it was made for the positions on screen.
    const act = (fn) => () => {
      dialog.close();
      fn();
    };
    return make(
      'li',
      {},
      make('span', { textContent: name }),
      make(
        'div',
        { className: 'layer-actions' },
        button('Poner en…', act(() => openPutIn(store, { id, mapId, centre, returnFocus })), `Poner en…: ${name}`),
        button('Quitar del mapa', act(() => removeFromMap(store, id)), `Quitar del mapa: ${name}`),
      ),
    );
  });
  const dialog = openDialog(
    `${title} (${ids.length})`,
    returnFocus,
    make('ul', { className: 'layer-list' }, ...rows),
    make('div', { className: 'tutorial-actions' }, button('Cerrar', () => dialog.close())),
  );
}
