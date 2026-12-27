// "Mapas y capas": the panel at the right of the map. Maps in their order; layers from top to bottom.
// What is in a layer and their order belong to the scene on screen; showing, opacity and the layer worked
// on are the same in every scene. 'dropdown' lies over the map; 'fixed' has its own column.
import { MIN_OPACITY, activeLayerOf, addImage, addLayer, contentOf, deleteLayer, moveLayer, moveMap, renameLayer, setBackground } from '../model/maps.js';
import { placedOn } from '../model/placement.js';
import { RoleError } from '../model/role.js';
import { getLayersPanel } from '../model/settings.js';
import { checkImageFile, readBackground } from './imageImport.js';
import { withLoading } from './loading.js';
import { applyToLater } from './applyDialog.js';
import { openContextMenu } from './contextMenu.js';
import { make } from './dom.js';

// `key` finds the control again after a redraw; `name` is what it is called when its text does not say it.
function button(text, key, onClick, name) {
  const b = make('button', { type: 'button', textContent: text });
  b.dataset.key = key;
  if (name) {
    b.setAttribute('aria-label', name);
    b.title = name;
  }
  // Unavailable actions stay focusable, so the keyboard never loses its place.
  b.addEventListener('click', () => {
    if (b.getAttribute('aria-disabled') !== 'true') onClick(b);
  });
  return b;
}

const enabled = (b, on) => b.setAttribute('aria-disabled', String(!on));

const DRAG_SLOP = 5; // pixels a press on a name may wander and still be a click
const SCROLL_EDGE = 40; // pixels from the top or bottom of the panel where a drag scrolls it
const SCROLL_STEP = 12;

// `onShow` runs before it opens and `onMode(mode)` when "Fijar" is pressed.
// `mapId` is the map on screen, `showMap` puts another there, and the map actions are those of the "Mapas" menu.
// `images`: { maxBytes, fit } of an account, for the backgrounds chosen; a guest has none.
export function createLayersPanel(store, { loading, images, mapId, showMap, newMap, renameMap, deleteMap, onToggle, onShow, onMode, home }) {
  let mode = getLayersPanel();
  let open = mode === 'fixed';
  let players = false;
  let covered = false; // the character sheet is in its place
  let opener = null; // gets the focus back when the dropdown closes
  let roleId = null;
  let shownMap = null; // the map on screen at the last redraw: its layers are opened when it changes
  const expanded = new Set(); // ids of the maps whose layers are listed
  let built = ''; // what the rows were made from: they are only remade when it changes
  let closeMenu = null;
  let imageFor = null; // { mapId, layerId } the file picker was opened for

  function run(fn) {
    try {
      store.commit(fn, { ifChanged: true });
    } catch (error) {
      if (!(error instanceof RoleError)) throw error;
      window.alert(error.message);
    }
  }

  const input = make('input', { type: 'file', accept: '.png,image/png', hidden: true });
  input.addEventListener('change', async () => {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    const problem = checkImageFile(file, images?.maxBytes);
    if (problem) return window.alert(problem);
    const to = imageFor;
    const { id, sceneId } = store.activeRole();
    let image;
    try {
      image = await withLoading(loading, { message: 'Preparando la imagen…', delay: 0 }, async () => {
        const read = await readBackground(file);
        return images ? images.fit(read) : read;
      });
    } catch (error) {
      console.warn(error);
      return window.alert('No se ha podido leer la imagen.');
    }
    // Reading takes a while: nothing goes to another list or scene.
    const role = store.activeRole();
    if (role.id !== id || role.sceneId !== sceneId || !role.maps.some((m) => m.id === to.mapId)) return;
    run((r) => setBackground(r, to.mapId, to.layerId, addImage(r, image)));
  });

  const setView = (id, key, layerId, value) => {
    const values = { ...store.activeRole().mapViews[id]?.[key] };
    if (value === undefined) delete values[layerId];
    else values[layerId] = value;
    store.setMapView(id, { [key]: values });
  };

  const layerOf = (id, layerId) => contentOf(store.activeRole(), id).layers.find((l) => l.id === layerId);

  function addTo(id) {
    const name = window.prompt('Nombre de la capa:', `Capa ${contentOf(store.activeRole(), id).layers.length + 1}`);
    if (name === null || !name.trim()) return;
    let layer;
    run((r) => (layer = addLayer(r, id, name)));
    if (layer) store.setMapView(id, { activeLayerId: layer.id });
  }

  function renameOne(id, layerId) {
    const layer = layerOf(id, layerId);
    const name = window.prompt('Nuevo nombre de la capa:', layer.name);
    if (name === null || !name.trim() || name.trim() === layer.name) return;
    run((r) => renameLayer(r, id, layerId, name));
  }

  function deleteOne(id, layerId) {
    const role = store.activeRole();
    const placed = placedOn(role, role.sceneId, id, layerId);
    const warning = placed === 0 ? '' : placed === 1 ? ' 1 personaje quedará sin colocar.' : ` ${placed} personajes quedarán sin colocar.`;
    if (window.confirm(`¿Borrar la capa "${layerOf(id, layerId).name}" en esta escena?${warning}`)) run((r) => deleteLayer(r, id, layerId));
  }

  function menuAt(from, items) {
    const box = from.getBoundingClientRect();
    closeMenu = openContextMenu({ x: box.left, y: box.bottom + 2, items, returnFocus: from });
  }

  function layerMenu(from, id, layerId) {
    const { layers } = contentOf(store.activeRole(), id);
    const { imageId } = layerOf(id, layerId);
    menuAt(from, [
      { label: 'Renombrar…', run: () => renameOne(id, layerId) },
      {
        label: imageId ? 'Cambiar fondo…' : 'Poner fondo…',
        run: () => {
          imageFor = { mapId: id, layerId };
          input.click();
        },
      },
      { label: 'Quitar fondo', disabled: !imageId, run: () => run((r) => setBackground(r, id, layerId, null)) },
      { label: 'Aplicar a las siguientes', run: () => applyToLater(store, { mapId: id, layerId }) },
      { label: 'Borrar', disabled: layers.length === 1, run: () => deleteOne(id, layerId) },
    ]);
  }

  function layerRow(map, layer) {
    const key = (what) => `${what}:${layer.id}`;
    const radio = make('input', { type: 'radio', name: 'active-layer', id: `layer-${map.id}-${layer.id}` });
    radio.dataset.key = key('active');
    radio.addEventListener('change', () => {
      if (mapId() !== map.id) showMap(map.id);
      store.setMapView(map.id, { activeLayerId: layer.id });
    });
    const eye = button('👁', key('eye'), () => {
      const hidden = store.activeRole().mapViews[map.id]?.layers?.[layer.id] === 'hidden';
      setView(map.id, 'layers', layer.id, hidden ? undefined : 'hidden');
    }, `Ver capa ${layer.name}`);
    const more = button('⋯', key('more'), (b) => layerMenu(b, map.id, layer.id), `Más acciones: capa ${layer.name}`);

    const move = (by) => {
      const at = contentOf(store.activeRole(), map.id).layers.findIndex((l) => l.id === layer.id);
      run((r) => moveLayer(r, map.id, layer.id, at + by));
    };
    const up = button('▲', key('up'), () => move(1), `Subir la capa ${layer.name}`);
    const down = button('▼', key('down'), () => move(-1), `Bajar la capa ${layer.name}`);
    const slider = make('input', { type: 'range', min: MIN_OPACITY * 100, max: 100, step: 1 });
    slider.dataset.key = key('opacity');
    slider.setAttribute('aria-label', `Opacidad de la capa ${layer.name}`);
    const percent = make('span', { className: 'percent' });
    slider.addEventListener('input', () => setView(map.id, 'opacity', layer.id, slider.value === '100' ? undefined : slider.value / 100));

    const row = make(
      'li',
      { className: 'layer-row' },
      make('div', {}, radio, make('label', { htmlFor: radio.id, textContent: layer.name }), eye, more),
      make('div', {}, up, down, slider, percent),
    );
    row.dataset.map = map.id;
    row.dataset.layer = layer.id;
    return row;
  }

  function mapItem(map) {
    const key = (what) => `${what}:${map.id}`;
    const toggle = button(expanded.has(map.id) ? '▾' : '▸', key('toggle'), () => {
      if (!expanded.delete(map.id)) expanded.add(map.id);
      update();
    }, `Capas del mapa ${map.name}`);
    toggle.setAttribute('aria-expanded', String(expanded.has(map.id)));
    const pick = button(map.name, key('pick'), () => {
      expanded.add(map.id);
      showMap(map.id);
    });
    pick.className = 'pick';
    const move = (by) => run((r) => moveMap(r, map.id, r.maps.findIndex((m) => m.id === map.id) + by));
    const up = button('▲', key('up'), () => move(-1), `Subir el mapa ${map.name}`);
    const down = button('▼', key('down'), () => move(1), `Bajar el mapa ${map.name}`);
    const more = button('⋯', key('more'), (b) => menuAt(b, [
      { label: 'Renombrar…', run: () => renameMap(map.id) },
      { label: 'Borrar', run: () => deleteMap(map.id) },
    ]), `Más acciones: mapa ${map.name}`);

    const item = make('li', {}, make('div', { className: 'map-row' }, toggle, pick, up, down, more));
    item.dataset.map = map.id;
    if (expanded.has(map.id)) {
      const layers = contentOf(store.activeRole(), map.id).layers.map((layer) => layerRow(map, layer)).reverse();
      item.append(make('ul', {}, ...layers), button('Añadir capa', key('add'), () => addTo(map.id)));
    }
    return item;
  }

  const title = make('h2', { id: 'layers-panel-title', textContent: 'Mapas y capas' });
  const pin = button('', 'pin', () => onMode(mode === 'fixed' ? 'dropdown' : 'fixed'));
  const close = button('×', 'close', () => hide(), 'Cerrar el panel');
  const list = make('ul', { className: 'map-list' });
  const add = button('Nuevo mapa', 'new-map', () => newMap());
  const el = make('aside', { className: 'layers-panel' }, make('div', { className: 'panel-head' }, title, pin, close), list, add, input);
  el.setAttribute('aria-labelledby', title.id);
  el.tabIndex = -1; // a click on it keeps the focus inside
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || mode !== 'dropdown') return;
    e.preventDefault(); // the drawing mode behind stays
    e.stopPropagation();
    hide();
  });
  // Esc from elsewhere, once nothing else has used it (on the window: after the map's own handlers).
  window.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape' || e.defaultPrevented || e.repeat || mode !== 'dropdown' || !el.offsetParent) return;
    if (document.querySelector('dialog[open]') || el.closest('[inert]') || e.target.closest?.('input, textarea, select')) return;
    hide();
  });

  const find = (key) => el.querySelector(`[data-key="${key}"]`);

  // Dragging a name with the mouse: a layer among those of its map, a map among the maps. The keyboard
  // and touch use ▲ ▼. `drag` is { item, x, y, moved, over, after }.
  let drag = null;

  function mark(over, after) {
    drag.over?.classList.remove('drop-before', 'drop-after');
    drag.over = over;
    drag.after = after;
    over?.classList.add(after ? 'drop-after' : 'drop-before');
  }

  function endDrag() {
    if (!drag) return;
    mark(null);
    drag.item.classList.remove('dragged');
    drag = null;
    window.removeEventListener('pointermove', onDragMove);
    window.removeEventListener('pointerup', onDrop);
    window.removeEventListener('pointercancel', endDrag);
    window.removeEventListener('keydown', onDragKey, true);
  }

  // The click that follows a drag must not choose the layer or show the map. After Esc the button is
  // still down, so it waits for the release (`held`).
  function swallowClick({ held = false } = {}) {
    const stop = (e) => {
      e.preventDefault();
      e.stopPropagation();
    };
    const done = () => setTimeout(() => window.removeEventListener('click', stop, true));
    window.addEventListener('click', stop, true);
    if (held) window.addEventListener('pointerup', done, { once: true, capture: true });
    else done();
  }

  function onDragMove(e) {
    if (!(e.buttons & 1)) return endDrag(); // released where no event reached
    // Near the top or bottom of a long panel, it scrolls.
    const { top, bottom } = el.getBoundingClientRect();
    if (e.clientY < top + SCROLL_EDGE) el.scrollTop -= SCROLL_STEP;
    else if (e.clientY > bottom - SCROLL_EDGE) el.scrollTop += SCROLL_STEP;
    if (!drag.moved && Math.hypot(e.clientX - drag.x, e.clientY - drag.y) < DRAG_SLOP) return;
    drag.moved = true;
    drag.item.classList.add('dragged');
    const list_ = drag.item.parentElement;
    const over = [...list_.children].find((c) => c !== drag.item && c.contains(document.elementFromPoint(e.clientX, e.clientY)));
    if (!over) return mark(null);
    const box = over.getBoundingClientRect();
    mark(over, e.clientY > box.top + box.height / 2);
  }

  function onDrop() {
    const { item, over, after, moved } = drag;
    endDrag();
    if (!moved) return;
    swallowClick();
    if (!over) return;
    const others = [...item.parentElement.children].filter((c) => c !== item);
    const place = others.indexOf(over) + (after ? 1 : 0); // from the top of the list
    const { map, layer } = item.dataset;
    // Layers are listed from the top one down, the reverse of how they are kept.
    if (layer) run((r) => moveLayer(r, map, layer, others.length - place));
    else run((r) => moveMap(r, map, place));
  }

  // Before the panel's own Esc, so that it gives up the drag and not the panel.
  function onDragKey(e) {
    if (e.key !== 'Escape' || !drag.moved) return;
    e.preventDefault();
    e.stopPropagation();
    swallowClick({ held: true });
    endDrag();
  }

  list.addEventListener('pointerdown', (e) => {
    if (drag || e.button !== 0 || e.pointerType !== 'mouse') return;
    const name = e.target.closest('.layer-row label, .map-row .pick');
    if (!name) return;
    e.preventDefault(); // no text selection while dragging
    drag = { item: name.closest('.layer-row') ?? name.closest('li'), x: e.clientX, y: e.clientY, moved: false, over: null };
    window.addEventListener('pointermove', onDragMove);
    window.addEventListener('pointerup', onDrop);
    window.addEventListener('pointercancel', endDrag);
    window.addEventListener('keydown', onDragKey, true);
  });

  // The values of the rows, without remaking them: a slider being dragged stays under the pointer.
  function sync() {
    const role = store.activeRole();
    for (const item of list.children) {
      const id = item.dataset.map;
      const current = id === mapId();
      item.classList.toggle('current', current);
      item.querySelector('.pick').setAttribute('aria-current', String(current));
      const at = role.maps.findIndex((m) => m.id === id);
      enabled(item.querySelector(`[data-key="up:${id}"]`), at > 0);
      enabled(item.querySelector(`[data-key="down:${id}"]`), at < role.maps.length - 1);
    }
    for (const row of list.querySelectorAll('.layer-row')) {
      const { map, layer } = row.dataset;
      const { layers } = contentOf(role, map);
      const view = role.mapViews[map];
      const at = layers.findIndex((l) => l.id === layer);
      const visible = view?.layers?.[layer] !== 'hidden';
      const percent = Math.round((view?.opacity?.[layer] ?? 1) * 100);
      // Only one radio of the group can be checked: the one of the map on screen.
      row.querySelector('input[type=radio]').checked = map === mapId() && activeLayerOf(role, map).id === layer;
      row.querySelector(`[data-key="eye:${layer}"]`).setAttribute('aria-pressed', String(visible));
      row.classList.toggle('hidden-layer', !visible);
      enabled(row.querySelector(`[data-key="up:${layer}"]`), at < layers.length - 1);
      enabled(row.querySelector(`[data-key="down:${layer}"]`), at > 0);
      const slider = row.querySelector('input[type=range]');
      if (Number(slider.value) !== percent) slider.value = percent;
      slider.setAttribute('aria-valuetext', `${percent} %`);
      row.querySelector('.percent').textContent = `${percent} %`;
    }
  }

  function update() {
    const role = store.activeRole();
    if (role.id !== roleId) {
      roleId = role.id;
      shownMap = null;
      expanded.clear();
    }
    if (mapId() !== shownMap) {
      shownMap = mapId();
      if (shownMap) expanded.add(shownMap);
    }
    el.hidden = !open || players || covered;
    el.classList.toggle('dropdown', mode === 'dropdown');
    el.parentElement?.classList.toggle('panel-over', !el.hidden && mode === 'dropdown');
    pin.textContent = mode === 'fixed' ? 'Soltar' : 'Fijar';
    close.hidden = mode === 'fixed';
    if (el.hidden) {
      endDrag();
      closeMenu?.();
      return;
    }
    const shape = JSON.stringify([
      role.id,
      role.maps.map((m) => [m.id, m.name, expanded.has(m.id) && contentOf(role, m.id).layers.map((l) => [l.id, l.name])]),
    ]);
    if (shape !== built) {
      built = shape;
      closeMenu?.(); // it may be about a row that is gone
      endDrag();
      const focused = list.contains(document.activeElement) ? document.activeElement.dataset.key : null;
      list.replaceChildren(...role.maps.map(mapItem));
      sync();
      if (focused) (find(focused) ?? add).focus();
    } else sync();
  }

  function show({ from = document.activeElement, focus = false } = {}) {
    onShow();
    if (!open) opener = from;
    open = true;
    if (focus && mapId()) expanded.add(mapId()); // to reach the layer worked on
    update();
    onToggle();
    if (focus) (list.querySelector('input[type=radio]:checked') ?? add).focus();
  }

  function hide() {
    const focused = el.contains(document.activeElement);
    open = false;
    update();
    onToggle();
    if (focused) (opener?.isConnected ? opener : home())?.focus();
  }

  function setMode(next, { keepOpen = false } = {}) {
    mode = next;
    if (!keepOpen) open = mode === 'fixed';
    else if (covered && mode === 'dropdown') open = false; // under the sheet: it must not come up later
    update();
    onToggle();
  }

  return {
    el,
    update,
    show,
    setMode,
    toggle: (from) => (open && !covered ? hide() : show({ from, focus: mode === 'dropdown' })),
    isOpen: () => open && !covered,
    // Closes the dropdown; false when there was none open.
    dismiss() {
      if (!open || covered || mode !== 'dropdown') return false;
      hide();
      return true;
    },
    // The character sheet comes over it, or goes.
    setCovered(on) {
      if (on && mode === 'dropdown' && open) hide();
      covered = on;
      update();
      onToggle();
    },
    // Never up for the players.
    setPlayers(on) {
      players = on;
      update();
    },
  };
}
