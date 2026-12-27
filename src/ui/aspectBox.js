// "Aspecto", over the maps: how they look. It chooses what colors the characters (their own color or an
// attribute, whose categories it lists with how many are in each and a box to tick: unticked, it gives no
// color) and whether far lines fade. There is one in each of the two map views, open or closed together.
import { categoryCounts, colorAttribute, isColored } from '../model/attributes.js';
import { getAspectOpen, setAspectOpen } from '../model/settings.js';
import { openAttributesDialog } from './attributes.js';
import { make } from './dom.js';

let open = null; // shared by the boxes; read from the settings by the first one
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

// A new box, which follows the store by itself, and its button. `fade` is the control of the far lines.
export function createAspectBox(store, fade) {
  open ??= getAspectOpen();
  let offered = true;
  const select = make('select', {});
  select.addEventListener('change', () => store.setColorBy(select.value || null));
  const list = make('ul', {});
  const edit = make('button', { type: 'button', textContent: 'Editar atributos…' });
  edit.addEventListener('click', () => openAttributesDialog(store, edit));
  const el = make('div', { className: 'aspect-box' }, make('label', { className: 'aspect-color' }, 'Colorear por', select), list, edit, fade);
  const button = make('button', { type: 'button', className: 'aspect-button' });
  function setOpen(on) {
    open = on;
    setAspectOpen(on);
    for (const sync of boxes) sync();
  }
  button.addEventListener('click', () => setOpen(!open));
  el.addEventListener('keydown', (e) => {
    if (e.key !== 'Escape') return;
    e.preventDefault();
    e.stopPropagation();
    setOpen(false);
    button.focus();
  });

  let shown = null; // the role and revision in the box
  function sync() {
    el.hidden = !open || !offered;
    button.hidden = !offered;
    button.setAttribute('aria-expanded', String(open));
    const role = store.activeRole();
    const now = `${role.id} ${store.revisionOf(role.id)}`;
    if (now === shown) return;
    shown = now;
    select.replaceChildren(...[{ id: '', name: 'Color propio' }, ...role.attributes].map((a) => make('option', { value: a.id, textContent: a.name })));
    const attribute = colorAttribute(role);
    select.value = attribute?.id ?? '';
    button.textContent = attribute ? `Aspecto: ${attribute.name}` : 'Aspecto';
    button.title = button.textContent;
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
  return {
    button,
    el,
    // Not offered with the fog or drawing tools.
    offer(on) {
      offered = on;
      sync();
    },
  };
}
