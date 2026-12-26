// The screen of "Aplicar a las escenas siguientes": one question per conflict, then a single change.
import { applyChanges, decide, planApply, planPlaceDeletion } from '../model/apply.js';
import { removePlace } from '../model/maps.js';

function make(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

function button(label, onClick) {
  const b = make('button', { type: 'button', textContent: label, className: label === 'Borrar' ? 'danger' : '' });
  b.addEventListener('click', onClick);
  return b;
}

// A modal question; resolves with what `close` was given, or `cancelled` (Escape).
function ask(title, build, cancelled) {
  return new Promise((resolve) => {
    const heading = make('h2', { id: 'apply-title', textContent: title });
    let result = cancelled;
    const dialog = make('dialog', { className: 'layers' }, heading);
    dialog.setAttribute('aria-labelledby', heading.id);
    dialog.append(
      ...build((value) => {
        result = value;
        dialog.close();
      }),
    );
    dialog.addEventListener('close', () => {
      dialog.remove();
      resolve(result);
    });
    document.body.append(dialog);
    dialog.showModal();
  });
}

const WHAT = { overwrite: 'es distinto', restore: 'se había borrado', delete: 'solo está en esa escena' };
const YES = { overwrite: 'Sobrescribir', restore: 'Recuperar', delete: 'Borrar' };

function sentence(store, change, deletingPlace) {
  const scene = store.activeRole().scenes.find((s) => s.id === change.sceneId);
  const layer = change.element === 'layer';
  if (change.element === 'drawing') return `En «${scene.name}», el dibujo de la capa «${change.name}» ${WHAT[change.kind]}.`;
  let what = WHAT[change.kind];
  if (layer) what = what.replace('distinto', 'distinta').replace('borrado', 'borrada');
  if (deletingPlace) what = 'es distinto del que borras';
  const placed = change.placed === 1 ? ' 1 personaje quedará sin colocar si la borras.' : change.placed > 1 ? ` ${change.placed} personajes quedarán sin colocar si la borras.` : '';
  return `En «${scene.name}», ${layer ? 'la capa' : 'el lugar'} «${change.name}» ${what}.${placed}`;
}

// Returns the function that asks what to do where a later scene differs.
const question = (store, deletingPlace) => (change) =>
  ask(
    deletingPlace ? 'Borrar también en las escenas siguientes' : 'Aplicar a las escenas siguientes',
    (close) => {
      const rest = make('input', { type: 'checkbox' });
      const answer = (choice) => () => close({ choice, rest: rest.checked });
      const keep = button('Dejar como está', answer('no'));
      // The safe answer takes the focus.
      queueMicrotask(() => keep.focus());
      return [
        make('p', { textContent: sentence(store, change, deletingPlace) }),
        make('label', { className: 'check-row' }, rest, 'Hacer lo mismo con las demás'),
        make('div', { className: 'tutorial-actions' }, button('Cancelar', () => close({ choice: 'cancel' })), keep, button(YES[change.kind], answer('yes'))),
      ];
    },
    { choice: 'cancel' },
  );

// `target`: { mapId }, with layerId for one layer, with placeId too for one place.
export async function applyToLater(store, target) {
  const plan = planApply(store.activeRole(), target);
  if (!plan.length) return window.alert('Las escenas siguientes ya están así.');
  const accepted = await decide(plan, question(store));
  if (!accepted?.length) return;
  store.commit((r) => applyChanges(r, target, accepted));
  // Nothing was asked, so this is the only sign that something happened.
  if (accepted.every((change) => !change.ask)) window.alert('Aplicado a las escenas siguientes.');
}

// Removes a place from the scene on screen, offering to remove it from the later ones too.
export async function removePlaceAsking(store, target, name) {
  const { mapId, layerId, placeId } = target;
  const title = `¿Borrar el lugar "${name}" en esta escena?`;
  const plan = planPlaceDeletion(store.activeRole(), target);
  if (!plan.length) {
    if (window.confirm(title)) store.commit((r) => removePlace(r, mapId, layerId, placeId));
    return;
  }
  const chosen = await ask(
    title,
    (close) => {
      const also = make('input', { type: 'checkbox' });
      const cancel = button('Cancelar', () => close(null));
      queueMicrotask(() => cancel.focus());
      return [
        make('label', { className: 'check-row' }, also, 'Borrar también en las escenas siguientes'),
        make('div', { className: 'tutorial-actions' }, cancel, button('Borrar', () => close({ also: also.checked }))),
      ];
    },
    null,
  );
  if (!chosen) return;
  const accepted = chosen.also ? await decide(plan, question(store, true)) : [];
  if (!accepted) return;
  store.commit((r) => {
    removePlace(r, mapId, layerId, placeId);
    applyChanges(r, target, accepted);
  });
}
