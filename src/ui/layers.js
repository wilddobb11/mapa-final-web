// "Capas" dialog of a map. Layers are listed from top to bottom; what is in them belongs to the scene on
// screen, while showing, fading, hiding and the layer worked on are the same in every scene.
import { FADED_OPACITY, activeLayerOf, addImage, addLayer, contentOf, deleteLayer, moveLayer, renameLayer, setBackground } from '../model/maps.js';
import { placedOn } from '../model/placement.js';
import { RoleError } from '../model/role.js';
import { checkImageFile, readBackground } from './imageImport.js';
import { withLoading } from './loading.js';
import { applyToLater } from './applyDialog.js';

const STATES = { shown: 'Visible', faded: 'Atenuada', hidden: 'Oculta' };

function make(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

function button(label, key, onClick, title) {
  const b = make('button', { type: 'button', textContent: label });
  b.dataset.key = key; // so the focus survives a redraw
  if (title) b.setAttribute('aria-label', title);
  // Unavailable actions stay focusable, so the keyboard never loses its place.
  b.addEventListener('click', () => {
    if (b.getAttribute('aria-disabled') !== 'true') onClick();
  });
  return b;
}

const enabled = (b, on) => b.setAttribute('aria-disabled', String(!on));

export function openLayers(store, { mapId, opener, loading }) {
  if (document.querySelector('dialog[open]')) return;
  const roleId = store.getState().activeId;
  const list = make('ul', { className: 'layer-list' });
  const input = make('input', { type: 'file', accept: '.png,image/png', hidden: true });
  let imageFor = null; // the layer the file picker was opened for

  function run(fn) {
    try {
      store.commit(fn, { ifChanged: true });
    } catch (error) {
      if (!(error instanceof RoleError)) throw error;
      window.alert(error.message);
    }
  }

  input.addEventListener('change', async () => {
    const file = input.files[0];
    input.value = '';
    if (!file) return;
    const problem = checkImageFile(file);
    if (problem) return window.alert(problem);
    const layerId = imageFor;
    const { sceneId } = store.activeRole();
    let image;
    try {
      image = await withLoading(loading, { message: 'Preparando la imagen…', delay: 0 }, () => readBackground(file));
    } catch (error) {
      console.warn(error);
      return window.alert('No se ha podido leer la imagen.');
    }
    // Reading takes a while: nothing goes to another list or scene.
    const role = store.activeRole();
    if (store.getState().activeId !== roleId || role.sceneId !== sceneId || !role.maps.some((m) => m.id === mapId)) return;
    run((r) => setBackground(r, mapId, layerId, addImage(r, image)));
  });

  const add = button('Añadir capa', 'add', () => {
    const name = window.prompt('Nombre de la capa:', `Capa ${contentOf(store.activeRole(), mapId).layers.length + 1}`);
    if (name === null || !name.trim()) return;
    let layer;
    run((r) => (layer = addLayer(r, mapId, name)));
    if (layer) store.setMapView(mapId, { activeLayerId: layer.id });
  });

  function setState(layerId, state) {
    const view = store.activeRole().mapViews[mapId];
    const layers = { ...view?.layers };
    const opacity = { ...view?.opacity };
    if (state === 'hidden') layers[layerId] = 'hidden';
    else delete layers[layerId];
    if (state === 'faded') opacity[layerId] = FADED_OPACITY;
    else if (state === 'shown') delete opacity[layerId];
    store.setMapView(mapId, { layers, opacity });
  }

  function row(layer, index, count, activeId) {
    const key = (what) => `${what}:${layer.id}`;
    const radio = make('input', { type: 'radio', name: 'active-layer', checked: layer.id === activeId });
    radio.dataset.key = key('active');
    radio.addEventListener('change', () => store.setMapView(mapId, { activeLayerId: layer.id }));

    const state = make('select', {}, ...Object.entries(STATES).map(([value, label]) => make('option', { value, textContent: label })));
    const view = store.activeRole().mapViews[mapId];
    state.value = view?.layers?.[layer.id] ?? (view?.opacity?.[layer.id] < 1 ? 'faded' : 'shown');
    state.dataset.key = key('state');
    state.setAttribute('aria-label', `Cómo se ve la capa ${layer.name}`);
    state.addEventListener('change', () => setState(layer.id, state.value));

    const move = (delta) => run((r) => moveLayer(r, mapId, layer.id, index + delta));
    const up = button('Subir', key('up'), () => move(1), `Subir la capa ${layer.name}`);
    const down = button('Bajar', key('down'), () => move(-1), `Bajar la capa ${layer.name}`);
    enabled(up, index < count - 1);
    enabled(down, index > 0);

    const rename = button('Renombrar', key('rename'), () => {
      const name = window.prompt('Nuevo nombre de la capa:', layer.name);
      if (name === null || !name.trim() || name.trim() === layer.name) return;
      run((r) => renameLayer(r, mapId, layer.id, name));
    }, `Renombrar: capa ${layer.name}`);
    const apply = button('Aplicar a las siguientes', key('apply'), () => applyToLater(store, { mapId, layerId: layer.id }), `Aplicar a las siguientes: capa ${layer.name}`);
    const image = button(layer.imageId ? 'Cambiar fondo…' : 'Fondo…', key('image'), () => {
      imageFor = layer.id;
      input.click();
    }, `${layer.imageId ? 'Cambiar fondo…' : 'Fondo…'}: capa ${layer.name}`);
    const clear = button('Quitar fondo', key('clear'), () => run((r) => setBackground(r, mapId, layer.id, null)), `Quitar fondo: capa ${layer.name}`);
    enabled(clear, layer.imageId !== null);
    const remove = button('Borrar', key('delete'), () => {
      const role = store.activeRole();
      const placed = placedOn(role, role.sceneId, mapId, layer.id);
      const warning = placed === 0 ? '' : placed === 1 ? ' 1 personaje quedará sin colocar.' : ` ${placed} personajes quedarán sin colocar.`;
      if (window.confirm(`¿Borrar la capa "${layer.name}" en esta escena?${warning}`)) run((r) => deleteLayer(r, mapId, layer.id));
    }, `Borrar: capa ${layer.name}`);
    remove.className = 'danger';
    enabled(remove, count > 1);

    return make(
      'li',
      {},
      make('label', { className: 'check-row' }, radio, layer.name),
      make('div', { className: 'layer-actions' }, state, up, down, rename, image, clear, apply, remove),
    );
  }

  function render() {
    const role = store.activeRole();
    if (role.id !== roleId || !role.maps.some((m) => m.id === mapId)) return dialog.close();
    const focused = dialog.contains(document.activeElement) ? document.activeElement.dataset.key : null;
    const { layers } = contentOf(role, mapId);
    const activeId = activeLayerOf(role, mapId).id;
    list.replaceChildren(...layers.map((layer, i) => row(layer, i, layers.length, activeId)).reverse());
    if (focused) (dialog.querySelector(`[data-key="${focused}"]`) ?? add).focus();
  }

  const close = make('button', { type: 'button', textContent: 'Cerrar' });
  const title = make('h2', { id: 'layers-title', textContent: 'Capas' });
  const dialog = make(
    'dialog',
    { className: 'layers' },
    title,
    make('p', { className: 'hint', textContent: 'De arriba abajo. La capa marcada es en la que trabajas.' }),
    list,
    input,
    make('div', { className: 'tutorial-actions' }, add, close),
  );
  dialog.setAttribute('aria-labelledby', title.id);
  close.addEventListener('click', () => dialog.close());
  const unsubscribe = store.subscribe(() => render());
  dialog.addEventListener('close', () => {
    unsubscribe();
    dialog.remove();
    opener.focus();
  });
  document.body.append(dialog);
  render();
  dialog.showModal();
}
