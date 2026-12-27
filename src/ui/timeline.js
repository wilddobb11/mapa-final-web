// The bar under the app that moves along the scenes, and the dialog with the scene list and its actions.
import { newScene, duplicateScene, renameScene, moveScene, deleteScene, currentScene } from '../model/timeline.js';
import { stepScene, sceneCaption } from '../model/sceneNav.js';
import { RoleError } from '../model/role.js';
import { make } from './dom.js';

function button(label, onClick, title) {
  const b = make('button', { type: 'button', textContent: label });
  if (title) {
    b.title = title;
    b.setAttribute('aria-label', title);
  }
  // Unavailable actions stay focusable (aria-disabled), so the keyboard never loses its place.
  b.addEventListener('click', () => {
    if (b.getAttribute('aria-disabled') !== 'true') onClick();
  });
  return b;
}

const setEnabled = (b, on) => b.setAttribute('aria-disabled', String(!on));

// The "Escenas" dialog: add, copy, rename, move and delete.
function openSceneList(store, opener) {
  if (document.querySelector('dialog[open]')) return;
  const list = make('ol', { className: 'scene-list' });
  const current = () => currentScene(store.activeRole());
  const position = () => store.activeRole().scenes.indexOf(current());

  function rename() {
    const { id, name, label } = current();
    const newName = window.prompt('Nombre de la escena:', name);
    if (newName === null || !newName.trim()) return;
    const newLabel = window.prompt('Etiqueta de la escena (por ejemplo «Día 1, mañana»):', label);
    if (newLabel === null) return;
    if (newName.trim() === name && newLabel.trim() === label) return; // no empty undo step
    store.commit((r) => renameScene(r, id, { name: newName, label: newLabel }));
  }

  // An account has a maximum of scenes.
  function add(fn) {
    try {
      store.commit(fn);
    } catch (error) {
      if (!(error instanceof RoleError)) throw error;
      window.alert(error.message);
    }
  }

  const move = (delta) => store.commit((r) => moveScene(r, r.sceneId, position() + delta));

  const upButton = button('Subir', () => move(-1));
  const downButton = button('Bajar', () => move(1));
  const deleteButton = button('Borrar', () => {
    const { id, name } = current();
    if (window.confirm(`¿Borrar la escena "${name}"?`)) store.commit((r) => deleteScene(r, id));
  });
  deleteButton.className = 'danger';
  const actions = make(
    'div',
    { className: 'scene-actions' },
    button('Nueva', () => add((r) => newScene(r))),
    button('Duplicar', () => add((r) => duplicateScene(r, r.sceneId))),
    button('Renombrar', rename),
    upButton,
    downButton,
    deleteButton,
  );

  // Rows are reused by scene id, so a focused one keeps the focus.
  let rows = new Map();
  function render() {
    const role = store.activeRole();
    const focused = list.contains(document.activeElement) ? document.activeElement.dataset.id : null;
    const next = new Map();
    const items = role.scenes.map((scene) => {
      let row = rows.get(scene.id);
      if (!row) {
        const choose = button('', () => store.showScene(scene.id));
        choose.dataset.id = scene.id;
        row = make('li', {}, choose);
      }
      next.set(scene.id, row);
      const choose = row.firstChild;
      choose.textContent = scene.label ? `${scene.name} · ${scene.label}` : scene.name;
      if (scene.id === role.sceneId) choose.setAttribute('aria-current', 'true');
      else choose.removeAttribute('aria-current');
      return row;
    });
    rows = next;
    if (items.length !== list.children.length || items.some((row, i) => list.children[i] !== row)) list.replaceChildren(...items);
    if (focused) rows.get(focused)?.firstChild.focus();
    setEnabled(upButton, position() > 0);
    setEnabled(downButton, position() < role.scenes.length - 1);
    setEnabled(deleteButton, role.scenes.length > 1);
    list.querySelector('[aria-current]')?.scrollIntoView({ block: 'nearest' });
  }

  const title = make('h2', { id: 'scenes-title', textContent: 'Escenas' });
  const close = make('button', { type: 'button', textContent: 'Cerrar' });
  const dialog = make(
    'dialog',
    { className: 'scenes' },
    title,
    make('p', { className: 'hint', textContent: 'Elige una escena de la lista; los botones actúan sobre ella.' }),
    actions,
    list,
    make('div', { className: 'tutorial-actions' }, close),
  );
  dialog.setAttribute('aria-labelledby', title.id);
  close.addEventListener('click', () => dialog.close());
  const unsubscribe = store.subscribe(render);
  dialog.addEventListener('close', () => {
    unsubscribe();
    dialog.remove();
    opener.focus();
  });
  document.body.append(dialog);
  dialog.showModal();
  render();
  list.querySelector('[aria-current]').focus();
}

// The scene bar at the bottom.
export function mountTimeline(el, store, { changes }) {
  const previous = button('◀', () => store.showScene(stepScene(store.activeRole(), -1)), 'Escena anterior');
  const next = button('▶', () => store.showScene(stepScene(store.activeRole(), 1)), 'Escena siguiente');
  const slider = make('input', { type: 'range', min: '1', step: '1' });
  slider.setAttribute('aria-label', 'Escena');
  slider.addEventListener('input', () => store.showScene(store.activeRole().scenes[slider.valueAsNumber - 1].id));
  const caption = make('p', { className: 'timeline-name' });
  caption.setAttribute('role', 'status');
  const changesButton = button('Ver cambios', () => {
    changes.set(!changes.isOn());
    changesButton.setAttribute('aria-pressed', String(changes.isOn()));
  });
  changesButton.setAttribute('aria-pressed', 'false');
  changesButton.title = 'Resaltar lo que cambió respecto a la escena anterior';
  const scenesButton = button('Escenas', () => openSceneList(store, scenesButton));
  el.replaceChildren(previous, next, slider, caption, changesButton, scenesButton);

  function render() {
    const role = store.activeRole();
    const index = role.scenes.indexOf(currentScene(role));
    const text = sceneCaption(role);
    slider.max = String(role.scenes.length);
    slider.value = String(index + 1);
    slider.setAttribute('aria-valuetext', text);
    if (caption.textContent !== text) caption.textContent = text;
    caption.title = text;
    setEnabled(previous, index > 0);
    setEnabled(next, index < role.scenes.length - 1);
  }

  store.subscribe(render);
  render();
}
