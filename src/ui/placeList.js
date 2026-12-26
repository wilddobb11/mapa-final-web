// Dialogs about places: the name and color of one, and the list of those on a map.
import { activeLayerOf, contentOf, updatePlace } from '../model/maps.js';
import { parentOf } from '../map/geometry.js';
import { zoneOccupants } from '../model/placement.js';
import { openOccupants } from './characterDialogs.js';
import { removePlaceAsking } from './applyDialog.js';
import { openMissionEditor } from './missions.js';

function make(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

function button(label, onClick, title) {
  const b = make('button', { type: 'button', textContent: label, className: label === 'Borrar' ? 'danger' : '' });
  if (title) b.setAttribute('aria-label', title);
  b.addEventListener('click', onClick);
  return b;
}

function openDialog(title, ...children) {
  const heading = make('h2', { id: 'place-dialog-title', textContent: title });
  const dialog = make('dialog', { className: 'layers' }, heading, ...children);
  dialog.setAttribute('aria-labelledby', heading.id);
  dialog.addEventListener('close', () => dialog.remove());
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

// Asks the name and color of a place; resolves to them, or to null when cancelled.
export function askPlace(title, { name = '', color = '#a0522d', secret = false } = {}) {
  return new Promise((resolve) => {
    const nameInput = make('input', { type: 'text', value: name, maxLength: 100, required: true });
    const colorInput = make('input', { type: 'color', value: color });
    const secretInput = make('input', { type: 'checkbox', checked: secret });
    let result = null;
    const form = make(
      'form',
      {},
      make('div', { className: 'options-row' }, make('label', {}, 'Nombre ', nameInput), make('label', {}, 'Color ', colorInput)),
      make('label', { className: 'check-row' }, secretInput, 'Oculto para jugadores'),
      make('div', { className: 'tutorial-actions' }, button('Cancelar', () => dialog.close()), make('button', { type: 'submit', textContent: 'Aceptar' })),
    );
    const dialog = openDialog(title, form);
    form.addEventListener('submit', (e) => {
      e.preventDefault();
      if (!nameInput.value.trim()) return nameInput.focus();
      result = { name: nameInput.value, color: colorInput.value, secret: secretInput.checked };
      dialog.close();
    });
    dialog.addEventListener('close', () => resolve(result));
    nameInput.focus();
  });
}

export function confirmRemovePlace(store, mapId, layerId, place) {
  return removePlaceAsking(store, { mapId, layerId, placeId: place.id }, place.name);
}

export async function editPlace(store, mapId, layerId, place) {
  const fields = await askPlace('Editar lugar', place);
  if (!fields || (fields.name.trim() === place.name && fields.color === place.color && fields.secret === Boolean(place.secret))) return;
  store.commit((r) => updatePlace(r, mapId, layerId, place.id, fields), { ifChanged: true });
}

// The places of the map in the scene on screen, layer by layer. `onSelect` shows one on the map.
export function openPlaceList(store, { mapId, opener, centre, onSelect }) {
  if (document.querySelector('dialog[open]')) return;
  const list = make('ul', { className: 'layer-list' });
  const close = button('Cerrar', () => dialog.close());

  // Rows of the "Lugares" dialog: each place and who stands in it.
  function render() {
    const { layers } = contentOf(store.activeRole(), mapId);
    const rows = [...layers].reverse().flatMap((layer) => {
      const occupants = zoneOccupants(store.activeRole(), mapId, layer.id);
      return layer.places.map((place) => {
        const inside = occupants.get(place.id) ?? [];
        const parent = parentOf(layer.places, place);
        const where = parent ? `, en ${parent.name}` : '';
        // Editing opens its own dialog, so this one closes first.
        const act = (fn) => () => {
          dialog.close();
          fn();
        };
        return make(
          'li',
          {},
          make('span', { textContent: `${place.name} — ${layer.name}${where}` }),
          make(
            'div',
            { className: 'layer-actions' },
            ...(inside.length
              ? [button(`Personajes (${inside.length})`, act(() => openOccupants(store, { title: place.name, ids: inside, mapId, centre, returnFocus: opener })), `Personajes (${inside.length}) en ${place.name}`)]
              : []),
            button('Seleccionar', act(() => onSelect(layer.id, place.id)), `Seleccionar ${place.name}`),
            button('Editar', act(() => editPlace(store, mapId, layer.id, place)), `Editar ${place.name}`),
            button('Nueva misión', act(() => openMissionEditor(store, { mapId, placeId: place.id, returnFocus: opener })), `Nueva misión en ${place.name}`),
            button('Borrar', async () => {
              await confirmRemovePlace(store, mapId, layer.id, place);
              render();
              close.focus();
            }, `Borrar ${place.name}`),
          ),
        );
      });
    });
    list.replaceChildren(...(rows.length ? rows : [make('li', { textContent: `No hay lugares. La capa de trabajo es «${activeLayerOf(store.activeRole(), mapId).name}».` })]));
  }

  const dialog = openDialog('Lugares', list, make('div', { className: 'tutorial-actions' }, close));
  dialog.addEventListener('close', () => opener.focus());
  render();
}
