// Drawing, selecting and reshaping places on the map canvas, by pointer and by keyboard. Work happens on
// the active layer. Coordinates: `screen` is in CSS pixels of the canvas, `world` in map units.
import { CELL, contains, handles, isValidShape, moveShape, placeAt, resizeShape, PIN_RADIUS } from '../map/geometry.js';
import { activeLayerOf, addPlace, updatePlace } from '../model/maps.js';
import { RoleError } from '../model/role.js';
import { askPlace, confirmRemovePlace, editPlace } from './placeList.js';

const GRAB = 10; // pixels around a handle or the first point of a polygon
const KEY_STEP = 10; // pixels per arrow press; five times that with Shift
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const TOOLS = {
  select: ['Seleccionar', 'Pulsa un lugar para seleccionarlo. Seleccionado: arrástralo o usa las flechas; Espacio elige un punto para cambiar la forma.'],
  polygon: ['Polígono', 'Pulsa para añadir puntos; pulsa el primero o Intro para cerrar. Esc cancela.'],
  rect: ['Rectángulo', 'Arrastra, o marca dos esquinas con Intro. Esc cancela.'],
  circle: ['Círculo', 'Arrastra desde el centro, o marca centro y borde con Intro. Esc cancela.'],
  pin: ['Chincheta', 'Pulsa donde está el sitio, o usa las flechas e Intro. Esc cancela.'],
};

const rectFrom = ([ax, ay], [bx, by]) => ({ type: 'rect', x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(bx - ax), h: Math.abs(by - ay) });
const circleFrom = ([x, y], [bx, by]) => ({ type: 'circle', x, y, r: Math.hypot(bx - x, by - y) });
const fromDrag = { rect: rectFrom, circle: circleFrom };

// Drawing, selecting, moving and reshaping places, by pointer and keyboard.
export function createPlaceTools({ store, mapId, view, center, redraw, onChange, shown }) {
  let tool = 'select';
  let draft = null; // points of the shape being drawn
  let cursor = null; // where the keyboard points
  let selectedId = null;
  let handle = null; // handle moved by the arrows; null moves the whole place
  let drag = null; // { kind: 'move' | 'handle' | 'draw' | 'point', from, shape, original }
  let nudge = null; // { place, shape } being moved by a held arrow; one undo step, made on release
  let context = '';
  let notice = '';

  const toWorld = ([x, y]) => {
    const v = view();
    return [(x - v.x) / v.scale, (y - v.y) / v.scale];
  };
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) * view().scale <= GRAB;
  const layer = () => activeLayerOf(store.activeRole(), mapId());
  const selected = () => (selectedId ? (layer().places.find((p) => p.id === selectedId) ?? null) : null);

  function changed(text = '') {
    notice = text;
    onChange();
    redraw();
  }

  function commit(fn) {
    try {
      store.commit(fn, { ifChanged: true });
      return true;
    } catch (error) {
      if (!(error instanceof RoleError)) throw error;
      window.alert(error.message);
      return false;
    }
  }

  function flush() {
    if (!nudge) return;
    const { place, shape } = nudge;
    nudge = null;
    reshape(place, shape);
  }

  function setTool(name) {
    flush();
    tool = name;
    draft = null;
    drag = null;
    cursor = null;
    if (name !== 'select') selectedId = null;
    changed();
  }

  async function finish(shape) {
    draft = null;
    drag = null;
    if (!isValidShape(shape)) return changed('La forma es demasiado pequeña.');
    changed();
    const before = context;
    const fields = await askPlace('Nuevo lugar');
    if (!fields || context !== before) return changed();
    let place;
    const id = mapId();
    const layerId = layer().id;
    commit((r) => (place = addPlace(r, id, layerId, { ...fields, shape })));
    tool = 'select';
    selectedId = place?.id ?? null;
    changed();
  }

  // Adds a point of a polygon, or closes it.
  function polygonPoint(point, byKey) {
    const points = draft ?? [];
    const closes = points.length >= 3 && (near(point, points[0]) || (byKey && near(point, points.at(-1))));
    if (closes) return finish({ type: 'polygon', points });
    if (!points.length || !near(point, points.at(-1))) draft = [...points, point];
    changed();
  }

  function reshape(place, shape) {
    if (JSON.stringify(shape) === JSON.stringify(place.shape)) return changed();
    const layerId = layer().id;
    commit((r) => updatePlace(r, mapId(), layerId, place.id, { shape }));
  }

  return {
    buttons: Object.entries(TOOLS).map(([name, [label]]) => ({ name, label, use: () => setTool(name) })),
    get tool() {
      return tool;
    },
    get hint() {
      return notice || (tool === 'select' && !selectedId ? '' : TOOLS[tool][1]);
    },
    selected: () => (mapId() ? selected() : null),
    // A shape is being drawn, or a place dragged.
    get busy() {
      return Boolean(draft || drag);
    },

    // Another list, scene, map or layer: anything half done is dropped.
    sync(key) {
      if (key === context) return;
      context = key;
      draft = null;
      drag = null;
      nudge = null;
      cursor = null;
      selectedId = null;
      handle = null;
      notice = '';
    },

    // The working layer was hidden: nothing is drawn or selected on it.
    hide() {
      if (tool === 'select' && !selectedId) return;
      tool = 'select';
      draft = null;
      drag = null;
      nudge = null;
      cursor = null;
      selectedId = null;
      notice = '';
    },

    select(id) {
      tool = 'select';
      selectedId = id;
      handle = null;
      changed();
    },

    edit: () => editPlace(store, mapId(), layer().id, selected()),
    remove() {
      const place = selected();
      if (place) confirmRemovePlace(store, mapId(), layer().id, place);
    },

    // True when the press is for the tools; otherwise the map is panned.
    down(screen) {
      const point = toWorld(screen);
      cursor = null;
      flush();
      // On release: a dialog opened while the button is down loses the focus of its first field.
      if (tool === 'pin' || tool === 'polygon') {
        drag = { kind: 'point', from: point };
        return true;
      }
      if (tool !== 'select') {
        drag = { kind: 'draw', from: point, shape: null };
        return true;
      }
      const place = selected();
      if (!place) return false;
      const index = handles(place.shape).findIndex((h) => near(h, point));
      // Only the selected place is dragged, so panning over a big zone never moves it by accident.
      if (index < 0 && !contains(place.shape, point)) return false;
      drag = { kind: index < 0 ? 'move' : 'handle', index, from: point, shape: place.shape, original: place };
      return true;
    },

    move(screen) {
      if (!drag || drag.kind === 'point') return;
      const [x, y] = toWorld(screen);
      if (drag.kind === 'draw') drag.shape = fromDrag[tool](drag.from, [x, y]);
      else if (drag.kind === 'handle') drag.shape = resizeShape(drag.original.shape, drag.index, [x, y]);
      else drag.shape = moveShape(drag.original.shape, x - drag.from[0], y - drag.from[1]);
      redraw();
    },

    up() {
      if (!drag) return;
      const { kind, from, shape, original } = drag;
      drag = null;
      if (kind === 'point') {
        if (tool === 'pin') finish({ type: 'pin', x: from[0], y: from[1] });
        else polygonPoint(from, false);
      } else if (kind !== 'draw') reshape(original, shape);
      else if (shape) finish(shape);
    },

    cancel() {
      drag = null;
      redraw();
    },

    // A click that did not pan: selects the innermost place there.
    click(screen) {
      selectedId = shown() ? (placeAt(layer().places, toWorld(screen))?.id ?? null) : null;
      handle = null;
      changed();
    },

    // True when the key was used.
    key(e) {
      const arrow = ARROWS[e.key];
      const step = (KEY_STEP * (e.shiftKey ? 5 : 1)) / view().scale;
      if (e.key === 'Escape') {
        if (draft) draft = null;
        else if (tool !== 'select') tool = 'select';
        else if (selectedId) selectedId = null;
        else return false;
        cursor = null;
        changed();
        return true;
      }
      if (tool !== 'select') {
        if (!arrow && e.key !== 'Enter') return false;
        cursor ??= draft?.at(-1) ?? toWorld(center());
        if (arrow) cursor = [cursor[0] + arrow[0] * step, cursor[1] + arrow[1] * step];
        else if (tool === 'pin') finish({ type: 'pin', x: cursor[0], y: cursor[1] });
        else if (tool === 'polygon') polygonPoint(cursor, true);
        else if (draft) finish(fromDrag[tool](draft[0], cursor));
        else draft = [cursor];
        // finish and polygonPoint report themselves, with their message if the shape was refused.
        if (!arrow && (tool === 'pin' || tool === 'polygon' || !draft)) return true;
        changed();
        return true;
      }
      if (!arrow) flush();
      const place = selected();
      if (!place) return false;
      const shape = nudge?.shape ?? place.shape;
      const points = handles(shape);
      if (e.key === ' ') {
        handle = handle === null ? (points.length ? 0 : null) : handle + 1 < points.length ? handle + 1 : null;
        changed(handle === null ? 'Las flechas mueven el lugar.' : `Las flechas mueven el punto ${handle + 1} de ${points.length}.`);
        return true;
      }
      if (e.key === 'Delete') {
        this.remove();
        return true;
      }
      if (!arrow) return false;
      const [dx, dy] = [arrow[0] * step, arrow[1] * step];
      const at = handle === null ? null : points[handle];
      nudge = { place, shape: at ? resizeShape(shape, handle, [at[0] + dx, at[1] + dy]) : moveShape(shape, dx, dy) };
      redraw();
      return true;
    },

    // The end of a held arrow: on its release, or when the canvas loses the focus.
    flush,

    // The shape to draw for a place while it is being dragged.
    shapeOf: (place) => (drag?.original?.id === place.id ? drag.shape : nudge?.place.id === place.id ? nudge.shape : place.shape),

    draw(ctx, colors) {
      const v = view();
      const at = ([x, y]) => [x * v.scale + v.x, y * v.scale + v.y];
      ctx.strokeStyle = colors.selected;
      ctx.fillStyle = colors.selected;
      ctx.lineWidth = 2;
      const outline = (shape) => {
        ctx.setLineDash([6, 4]);
        ctx.beginPath();
        if (shape.type === 'polygon') {
          shape.points.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...at(p)));
          ctx.closePath();
        } else if (shape.type === 'rect') {
          ctx.rect(...at([shape.x, shape.y]), shape.w * v.scale, shape.h * v.scale);
        } else {
          ctx.arc(...at([shape.x, shape.y]), (shape.type === 'circle' ? shape.r : PIN_RADIUS) * v.scale, 0, Math.PI * 2);
        }
        ctx.stroke();
        ctx.setLineDash([]);
      };
      const dot = (p, size) => ctx.fillRect(at(p)[0] - size / 2, at(p)[1] - size / 2, size, size);
      const place = mapId() && selected();
      if (place) {
        const shape = this.shapeOf(place);
        outline(shape);
        handles(shape).forEach((p, i) => dot(p, i === handle ? 14 : 8));
      }
      if (drag?.kind === 'draw' && drag.shape) outline(drag.shape);
      if (draft) {
        const end = cursor ?? draft.at(-1);
        if (tool === 'polygon') {
          ctx.beginPath();
          [...draft, end].forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...at(p)));
          ctx.stroke();
        } else if (cursor) {
          outline(fromDrag[tool](draft[0], cursor));
        }
        draft.forEach((p) => dot(p, 8));
      }
      if (cursor) {
        const [x, y] = at(cursor);
        ctx.beginPath();
        ctx.moveTo(x - CELL / 4, y);
        ctx.lineTo(x + CELL / 4, y);
        ctx.moveTo(x, y - CELL / 4);
        ctx.lineTo(x, y + CELL / 4);
        ctx.stroke();
      }
    },
  };
}
