// The box over the maps that chooses what colors the characters: their own color or an attribute, whose
// categories it lists with how many are in each and a box to tick: unticked, it gives no color. There is one per map tab, folded or not together.
import { categoryCounts, colorAttribute, isColored } from '../model/attributes.js';
import { getColorBoxFolded, setColorBoxFolded } from '../model/settings.js';
import { openAttributesDialog } from './attributes.js';
import { make } from './dom.js';

let folded = null; // shared by the boxes; read from the settings by the first one
const boxes = new Set();

// `toggle(colored)` is missing for those without category, who have no color to take away.
function categoryRow({ id, name, color }, count, colored, toggle) {
  const swatch = make('span', { className: 'swatch' });
  if (colored) swatch.style.background = color;
  else swatch.classList.add('none');
  const parts = [swatch, make('span', { className: 'color-name', textContent: name }), make('span', { className: 'color-count', textContent: count })];
  if (!toggle) return make('li', {}, make('div', {}, ...parts));
  const tick = make('input', { type: 'checkbox', value: id, checked: colored });
  tick.addEventListener('change', () => toggle(tick.checked));
  return make('li', {}, make('label', {}, tick, ...parts));
}

// The element of a new box, which follows the store by itself.
export function createColorBox(store) {
  folded ??= getColorBoxFolded();
  const select = make('select', {});
  select.addEventListener('change', () => store.setColorBy(select.value || null));
  const list = make('ul', {});
  const edit = make('button', { type: 'button', textContent: 'Editar atributos…' });
  edit.addEventListener('click', () => openAttributesDialog(store, edit));
  const body = make('div', { className: 'color-body' }, make('label', {}, 'Colorear por', select), list, edit);
  const fold = make('button', { type: 'button', className: 'color-fold', textContent: 'Colores' });
  fold.addEventListener('click', () => {
    folded = !folded;
    setColorBoxFolded(folded);
    for (const sync of boxes) sync();
  });
  const el = make('div', { className: 'color-box' }, fold, body);

  let shown = null; // the role and revision in the box
  function sync() {
    body.hidden = folded;
    fold.setAttribute('aria-expanded', String(!folded));
    const role = store.activeRole();
    const now = `${role.id} ${store.revisionOf(role.id)}`;
    if (now === shown) return;
    shown = now;
    select.replaceChildren(...[{ id: '', name: 'Color propio' }, ...role.attributes].map((a) => make('option', { value: a.id, textContent: a.name })));
    const attribute = colorAttribute(role);
    select.value = attribute?.id ?? '';
    list.hidden = !attribute;
    if (!attribute) return list.replaceChildren();
    const { byId, none } = categoryCounts(role, attribute.id);
    const focused = list.contains(document.activeElement) ? document.activeElement.value : null;
    list.replaceChildren(
      ...attribute.categories.map((c) => categoryRow(c, byId[c.id], isColored(role, c.id), (on) => store.setCategoryColored(c.id, on))),
      categoryRow({ name: 'Sin categoría' }, none, false),
    );
    if (focused) [...list.querySelectorAll('input')].find((i) => i.value === focused)?.focus();
  }
  boxes.add(sync);
  store.subscribe(sync);
  sync();
  return el;
}
