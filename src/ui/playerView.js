// The bar of the player view: what the master may do while the players look. It names maps and layers,
// which are needed to choose, but no character, place or scene.
import { activeLayerOf, contentOf } from '../model/maps.js';

function make(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

function button(label, onClick, title) {
  const b = make('button', { type: 'button', textContent: label });
  if (title) {
    b.title = title;
    b.setAttribute('aria-label', title);
  }
  b.addEventListener('click', onClick);
  return b;
}

export function createPlayerBar(store, { mapId, showMap, zoom, fit, redraw, leave }) {
  const maps = make('select', {});
  maps.setAttribute('aria-label', 'Mapa activo');
  maps.addEventListener('change', () => showMap(maps.value));
  const layer = make('select', {});
  layer.setAttribute('aria-label', 'Capa de trabajo');
  layer.addEventListener('change', () => store.setMapView(mapId(), { activeLayerId: layer.value }));
  const visible = make('span', { className: 'player-layers' });
  let layerKey = ''; // the checkboxes are rebuilt only when the layers change, so a focused one stays
  const shownAs = new Map(); // layerId -> the state it last had while shown, to give it back

  const step = (by) => {
    const { scenes, sceneId } = store.activeRole();
    const scene = scenes[scenes.findIndex((s) => s.id === sceneId) + by];
    if (scene) store.showScene(scene.id);
  };
  // Unavailable actions stay focusable (aria-disabled): focus moving by itself to "Salir" would let a
  // repeated Enter show the players the master's map.
  const setEnabled = (b, on) => b.setAttribute('aria-disabled', String(!on));
  const previous = button('◀', () => step(-1), 'Escena anterior');
  const next = button('▶', () => step(1), 'Escena siguiente');
  const undo = button('Deshacer', () => store.undo());
  const redo = button('Rehacer', () => store.redo());
  const relations = make('input', { type: 'checkbox' });
  relations.addEventListener('change', redraw);
  const exit = button('Salir', leave, 'Salir de la vista de jugadores');

  const el = make(
    'div',
    { className: 'map-toolbar player-bar' },
    make('h1', { className: 'offscreen', textContent: 'Vista de jugadores' }),
    exit,
    maps,
    layer,
    visible,
    button('+', () => zoom(1.25), 'Acercar'),
    button('−', () => zoom(0.8), 'Alejar'),
    button('Ajustar', fit),
    previous,
    next,
    undo,
    redo,
    make('label', { className: 'check-row' }, relations, 'Mostrar relaciones a los jugadores'),
  );

  function setVisible(layerId, on) {
    const states = { ...store.activeRole().mapViews[mapId()]?.layers };
    if (on && shownAs.get(layerId)) states[layerId] = shownAs.get(layerId);
    else if (on) delete states[layerId];
    else states[layerId] = 'hidden';
    store.setMapView(mapId(), { layers: states });
  }

  return {
    el,
    // Off every time the view is entered, and never saved.
    reset: () => (relations.checked = false),
    get relations() {
      return relations.checked;
    },
    sync() {
      const role = store.activeRole();
      const id = mapId();
      if (!id) return;
      maps.replaceChildren(...role.maps.map((m) => make('option', { value: m.id, textContent: m.name })));
      maps.value = id;
      const { layers } = contentOf(role, id);
      const key = JSON.stringify([id, layers.map((l) => [l.id, l.name])]);
      if (key !== layerKey) {
        layerKey = key;
        layer.replaceChildren(...layers.map((l) => make('option', { value: l.id, textContent: l.name })).reverse());
        visible.replaceChildren(
          ...layers
            .map((l) => {
              const check = make('input', { type: 'checkbox' });
              check.dataset.layer = l.id;
              check.addEventListener('change', () => setVisible(l.id, check.checked));
              return make('label', { className: 'check-row' }, check, `Ver ${l.name}`);
            })
            .reverse(),
        );
      }
      layer.value = activeLayerOf(role, id).id;
      for (const check of visible.querySelectorAll('input')) {
        const state = role.mapViews[id]?.layers?.[check.dataset.layer];
        check.checked = state !== 'hidden';
        if (check.checked) shownAs.set(check.dataset.layer, state);
      }
      const at = role.scenes.findIndex((s) => s.id === role.sceneId);
      setEnabled(previous, at > 0);
      setEnabled(next, at < role.scenes.length - 1);
      setEnabled(undo, store.canUndo());
      setEnabled(redo, store.canRedo());
    },
  };
}
