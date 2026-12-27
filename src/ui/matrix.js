// The "Matriz" view: a grid of relations, drawn only where visible, with a cell editor beside it.

import { RoleError, MIN_VALUE, MAX_VALUE, setRelation, getRelation } from '../model/role.js';
import { visibleRange } from '../map/viewport.js';
import { statusesOf, isDead, nameWithStatuses } from '../model/statusView.js';
import { statusBadges } from './statuses.js';
import { make } from './dom.js';

const CELL_W = 60;
const CELL_H = 36;
const HEADER_W = 120;
const HEADER_H = 36;

function place(node, left, top, width, height) {
  node.style.left = `${left}px`;
  node.style.top = `${top}px`;
  node.style.width = `${width}px`;
  node.style.height = `${height}px`;
  return node;
}

function describe(relation) {
  return relation.t ? `${relation.v} (${relation.t})` : `${relation.v}`;
}

// How a non-zero value is colored: share of the positive or negative color in the cell background
// (percent), and whether it is strong enough to need the light text. The gap before 6 keeps the
// text readable in both themes.
export function valueShade(value) {
  const size = Math.abs(value);
  const strong = size >= 6;
  return { mix: strong ? 82 + 3 * (size - 6) : 10 + 9 * size, strong };
}

// Builds the view.
// `onEdit` runs when a relation is opened.
export function mountMatrix(el, store, { changes, onEdit }) {
  let open = null; // { roleId, sceneId, fromId, toId } while the editor is shown
  let lastRoleId = store.getState().activeId;

  const status = make('p', { className: 'status', role: 'alert' });
  const scroller = make('div', { className: 'matrix-scroll' });
  const sizer = make('div', { className: 'matrix-sizer' });
  const colLayer = make('div', { className: 'matrix-cols' });
  const corner = make('div', { className: 'matrix-corner' });
  const cornerWrap = make('div', { className: 'matrix-corner-wrap' }, corner);
  const body = make('div', { className: 'matrix-body' });
  const rowLayer = make('div', { className: 'matrix-rows' });
  const cellLayer = make('div', { className: 'matrix-cells' });
  colLayer.append(cornerWrap);
  body.append(rowLayer, cellLayer);
  sizer.append(colLayer, body);
  scroller.append(sizer);
  const editor = make('div', { className: 'matrix-editor' });
  const empty = make('p', { className: 'empty', textContent: 'Aún no hay personajes. Añádelos con «+», junto al buscador, para ver la matriz.' });
  el.replaceChildren(make('div', { className: 'matrix-main' }, status, empty, scroller), editor);
  place(corner, 0, 0, HEADER_W, HEADER_H);

  const find = (role, id) => role.characters.find((c) => c.id === id);

  function header(role, character, className, changed) {
    const hidden = !character.visible;
    const full = nameWithStatuses(role, character);
    const isChanged = changed?.characters.has(character.id) ?? false;
    const label = `${full}${hidden ? ' (oculto en el mapa)' : ''}${isChanged ? ', estados cambiados' : ''}`;
    const node = make('div', { className: `matrix-header ${className}${hidden ? ' dim' : ''}`, title: label });
    node.setAttribute('aria-label', label);
    node.classList.toggle('changed', isChanged);
    const statuses = statusesOf(role, character.id);
    if (statuses.length === 0) node.textContent = character.name;
    else {
      node.classList.add('with-status');
      node.classList.toggle('dead', isDead(role, character.id));
      node.append(make('span', { className: 'header-name', textContent: character.name }), statusBadges(statuses));
    }
    return node;
  }

  function cell(role, from, to, changed) {
    const node = make('div', { className: 'matrix-cell' });
    if (from.id === to.id) {
      node.classList.add('blocked');
      return node;
    }
    const rel = getRelation(role, from.id, to.id);
    node.dataset.from = from.id;
    node.dataset.to = to.id;
    node.tabIndex = 0;
    node.setAttribute('role', 'button');
    const hidden = !from.visible || !to.visible;
    if (hidden) node.classList.add('dim');
    node.title = `${nameWithStatuses(role, from)} → ${nameWithStatuses(role, to)}: ${rel.v === 0 && !rel.t ? 'sin relación' : describe(rel)}${hidden ? ' (oculto en el mapa)' : ''}`;
    const key = `${from.id}|${to.id}`;
    if (changed?.relations.has(key)) {
      node.classList.add('changed');
      node.title += ', cambió';
    } else if (changed?.removed.has(key)) {
      node.classList.add('changed', 'removed');
      node.title += ', relación quitada';
    }
    node.setAttribute('aria-label', node.title);
    if (rel.v === 0) {
      node.append(make('span', { className: 'none', textContent: '–' }));
    } else {
      const { mix, strong } = valueShade(rel.v);
      node.classList.add('value', rel.v > 0 ? 'positive' : 'negative');
      if (strong) node.classList.add('strong');
      node.style.setProperty('--mix', `${mix}%`);
      node.textContent = String(rel.v);
    }
    return node;
  }

  const cellAt = (fromId, toId) => cellLayer.querySelector(`[data-from="${fromId}"][data-to="${toId}"]`);

  // Recreates the visible cells and keeps the focus on its cell.
  function renderGrid() {
    // Cells are recreated below; a focused one must stay focused.
    const focused = cellLayer.contains(document.activeElement) ? document.activeElement.dataset : null;
    const role = store.activeRole();
    const chars = role.characters;
    const n = chars.length;
    const changed = changes.of('matrix');
    sizer.style.width = `${HEADER_W + n * CELL_W}px`;
    colLayer.style.width = `${HEADER_W + n * CELL_W}px`;
    colLayer.style.height = `${HEADER_H}px`;
    body.style.height = `${n * CELL_H}px`;
    const [c0, c1] = visibleRange(scroller.scrollLeft, Math.max(0, scroller.clientWidth - HEADER_W), CELL_W, n);
    const [r0, r1] = visibleRange(scroller.scrollTop, Math.max(0, scroller.clientHeight - HEADER_H), CELL_H, n);

    const colHeaders = [];
    for (let j = c0; j < c1; j++) {
      colHeaders.push(place(header(role, chars[j], 'col', changed), HEADER_W + j * CELL_W, 0, CELL_W, HEADER_H));
    }
    colLayer.replaceChildren(cornerWrap, ...colHeaders);

    const rowHeaders = [];
    const cells = [];
    for (let i = r0; i < r1; i++) {
      rowHeaders.push(place(header(role, chars[i], 'row', changed), 0, i * CELL_H, HEADER_W, CELL_H));
      for (let j = c0; j < c1; j++) {
        cells.push(place(cell(role, chars[i], chars[j], changed), HEADER_W + j * CELL_W, i * CELL_H, CELL_W, CELL_H));
      }
    }
    rowLayer.replaceChildren(...rowHeaders);
    cellLayer.replaceChildren(...cells);
    if (focused) cellAt(focused.from, focused.to)?.focus({ preventScroll: true });
  }

  let frame = 0;
  function scheduleGrid() {
    if (frame) return;
    frame = requestAnimationFrame(() => {
      frame = 0;
      renderGrid();
    });
  }
  scroller.addEventListener('scroll', scheduleGrid, { passive: true });
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(scheduleGrid).observe(scroller);

  // Editor: built once per opened pair, so typing is never interrupted by store notifications.
  let hint = null;
  let syncEditor = null; // brings the open editor up to date with the model
  let applyTyped = null; // saves what was typed in it and not saved yet; false if it was refused
  function closeEditor() {
    const was = open;
    const hadFocus = editor.contains(document.activeElement);
    open = null;
    hint = null;
    syncEditor = null;
    applyTyped = null;
    editor.replaceChildren();
    if (was && hadFocus) cellAt(was.fromId, was.toId)?.focus({ preventScroll: true });
  }

  function updateHint() {
    if (!open || !hint) return;
    const role = store.activeRole();
    const rev = getRelation(role, open.toId, open.fromId);
    const fwd = getRelation(role, open.fromId, open.toId);
    const differs = rev.v !== fwd.v || rev.t !== fwd.t;
    const to = find(role, open.toId);
    const from = find(role, open.fromId);
    hint.textContent = differs ? `Sentido contrario (${to.name} → ${from.name}): ${rev.v === 0 && !rev.t ? 'sin relación' : describe(rev)}` : '';
  }

  function openEditor(fromId, toId) {
    const role = store.activeRole();
    const from = find(role, fromId);
    const to = find(role, toId);
    if (!from || !to || fromId === toId) return;
    onEdit?.();
    open = { roleId: role.id, sceneId: role.sceneId, fromId, toId };
    const rel = getRelation(role, fromId, toId);
    const value = make('input', { type: 'number', min: MIN_VALUE, max: MAX_VALUE, step: 1, value: String(rel.v) });
    value.setAttribute('aria-label', 'Valor de la relación');
    const type = make('input', { type: 'text', value: rel.t, placeholder: 'Tipo de relación', maxLength: 100 });
    type.setAttribute('aria-label', 'Tipo de relación');
    const mutual = make('input', { type: 'checkbox', checked: true });
    const mutualLabel = make('label', { className: 'check-row' }, mutual, ' Igual en ambos sentidos');
    hint = make('p', { className: 'hint' });
    const title = make('h2');
    // Only what changed in the model is rewritten, so unsaved typing survives other edits.
    let shown = rel;
    syncEditor = () => {
      const now = store.activeRole();
      const text = `${find(now, fromId).name} → ${find(now, toId).name}`;
      if (title.textContent !== text) title.textContent = text;
      const next = getRelation(now, fromId, toId);
      if (next.v === shown.v && next.t === shown.t) return;
      shown = next;
      value.value = String(next.v);
      type.value = next.t;
    };

    const save = (val, typ) => {
      if (!open) return;
      const { fromId: a, toId: b } = open;
      try {
        store.commit((r) => setRelation(r, a, b, { value: val, type: typ }, mutual.checked), { ifChanged: true });
        status.textContent = '';
        closeEditor();
        return true;
      } catch (error) {
        if (!(error instanceof RoleError)) throw error;
        status.textContent = error.message;
        return false;
      }
    };
    // Untouched, it saves nothing: "Igual en ambos sentidos" must not rewrite the other direction.
    applyTyped = () => (value.valueAsNumber === shown.v && type.value === shown.t ? true : save(value.valueAsNumber, type.value));
    const saveButton = make('button', { type: 'button', textContent: 'Guardar' });
    saveButton.addEventListener('click', () => save(value.valueAsNumber, type.value));
    const removeButton = make('button', { type: 'button', className: 'danger', textContent: 'Quitar relación' });
    removeButton.addEventListener('click', () => save(0, ''));
    const cancelButton = make('button', { type: 'button', textContent: 'Cancelar' });
    cancelButton.addEventListener('click', () => {
      status.textContent = '';
      closeEditor();
    });
    editor.replaceChildren(
      title,
      hint,
      make('div', { className: 'edit-row' }, value, type),
      mutualLabel,
      make('div', { className: 'edit-row' }, saveButton, removeButton, cancelButton),
    );
    syncEditor();
    updateHint();
    status.textContent = '';
    value.focus();
    editor.scrollIntoView({ block: 'nearest' }); // its buttons can be below the fold
    // The editor takes room from the grid: the cell stays in sight.
    cellAt(fromId, toId)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }

  // Ctrl+S saves to file (topbar.js): what is typed here goes in first, and if it is refused nothing is saved.
  editor.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey || e.shiftKey || e.key.toLowerCase() !== 's' || !applyTyped) return;
    if (applyTyped()) return;
    e.preventDefault();
    e.stopPropagation();
  });

  cellLayer.addEventListener('keydown', (e) => {
    if ((e.key !== 'Enter' && e.key !== ' ') || !e.target.dataset.from) return;
    e.preventDefault();
    openEditor(e.target.dataset.from, e.target.dataset.to);
  });

  cellLayer.addEventListener('click', (e) => {
    const node = e.target.closest('.matrix-cell');
    if (!node || !node.dataset.from) return;
    openEditor(node.dataset.from, node.dataset.to);
  });

  function render() {
    const role = store.activeRole();
    if (role.id !== lastRoleId) {
      lastRoleId = role.id;
      status.textContent = '';
    }
    // Another scene is another relation: what was being typed must not be saved there.
    if (open && (open.roleId !== role.id || open.sceneId !== role.sceneId || !find(role, open.fromId) || !find(role, open.toId))) closeEditor();
    const none = role.characters.length === 0;
    empty.hidden = !none;
    scroller.hidden = none;
    renderGrid();
    syncEditor?.();
    updateHint();
  }

  store.subscribe(render);
  changes.subscribe(scheduleGrid);
  render();

  return {
    // Saves what was being typed and closes the editor; false, with the reason in sight, if it is refused.
    leave() {
      if (applyTyped && !applyTyped()) return false;
      closeEditor();
      return true;
    },
  };
}
