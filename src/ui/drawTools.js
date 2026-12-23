// The drawing bar of the maps tab: what is drawn by hand on the working layer, by pointer and by keyboard.
// Coordinates: `screen` is in CSS pixels of the canvas, `world` in map units.
import { activeLayerOf, contentOf } from '../model/maps.js';
import { RoleError } from '../model/role.js';
import { addMark, drawingOf, eraseMarks, markFrom, setFill } from '../model/drawing.js';

const GRAB = 10; // pixels around the first point of a polygon
const KEY_STEP = 10; // pixels per arrow press; five times that with Shift
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const INK = '#808080'; // reads on the light and the dark map
const WIDTHS = [['fine', 'Fino', 3, 10], ['medium', 'Medio', 8, 25], ['thick', 'Grueso', 20, 60]]; // line width, eraser radius
const DRAGGED = ['brush', 'line', 'rect', 'circle', 'erase']; // drawn with the pointer held down
const TOOLS = {
  move: ['Mover', 'Arrastra para mover el mapa.'],
  brush: ['Pincel', 'Arrastra para dibujar, o usa las flechas e Intro en cada giro (dos veces para terminar).'],
  line: ['Línea', 'Arrastra, o marca los dos extremos con Intro. Esc cancela.'],
  rect: ['Rectángulo', 'Arrastra, o marca dos esquinas con Intro. Esc cancela.'],
  circle: ['Círculo', 'Arrastra desde el centro, o marca centro y borde con Intro. Esc cancela.'],
  polygon: ['Polígono', 'Pulsa para añadir puntos; pulsa el primero o Intro para cerrar. Esc cancela.'],
  erase: ['Goma', 'Arrastra para borrar, o usa las flechas e Intro en cada giro (dos veces para terminar).'],
};
const FREEHAND = ['brush', 'erase']; // keep every point they pass

function make(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

function button(label, onClick) {
  const b = make('button', { type: 'button', textContent: label });
  b.addEventListener('click', onClick);
  return b;
}

export function createDrawTools({ store, mapId, view, center, redraw, onChange, shown, focusMap, leave }) {
  let tool = 'brush';
  let draft = null; // points of what is being drawn, in map units
  let cursor = null; // where the keyboard points
  let drawing = false; // the pointer is down
  let context = '';
  let notice = '';

  const toWorld = ([x, y]) => {
    const v = view();
    return [Math.round((x - v.x) / v.scale), Math.round((y - v.y) / v.scale)];
  };
  const near = (a, b) => Math.hypot(a[0] - b[0], a[1] - b[1]) * view().scale <= GRAB;
  const layer = () => activeLayerOf(store.activeRole(), mapId());

  function changed(text = '') {
    notice = text;
    onChange();
    redraw();
  }

  function drop() {
    draft = null;
    cursor = null;
    drawing = false;
  }

  // True when the working layer can be drawn on; else says so.
  function ready() {
    if (shown()) return true;
    window.alert('La capa de trabajo está oculta. Muéstrala en «Capas» o elige otra.');
    return false;
  }

  function commit(fn) {
    try {
      store.commit(fn, { ifChanged: true });
    } catch (error) {
      if (!(error instanceof RoleError)) throw error;
      window.alert(error.message);
    }
  }

  const width = () => WIDTHS.find(([value]) => value === size.value);

  // Draws or erases what the tool makes of these points.
  function finish(points) {
    drop();
    const id = mapId();
    const layerId = layer().id;
    if (tool === 'erase') {
      commit((r) => eraseMarks(r, id, layerId, { r: width()[3], points }));
      return changed();
    }
    const mark = markFrom(tool, points, { color: color.value, width: width()[2], filled: filled.checked });
    if (!mark) return changed('La figura es demasiado pequeña.');
    commit((r) => addMark(r, id, layerId, mark));
    changed();
  }

  // Adds a point of a polygon, or closes it.
  function polygonPoint(point, byKey) {
    const points = draft ?? [];
    if (points.length >= 3 && (near(point, points[0]) || (byKey && near(point, points.at(-1))))) return finish(points);
    if (!points.length || !near(point, points.at(-1))) draft = [...points, point];
    changed();
  }

  function setTool(name) {
    if (name !== 'move' && !ready()) return;
    drop();
    tool = name;
    changed();
    focusMap();
  }

  const toolButtons = Object.entries(TOOLS).map(([name, [label]]) => {
    const b = button(label, () => setTool(name));
    b.dataset.tool = name;
    return b;
  });
  const color = make('input', { type: 'color', value: INK });
  const size = make('select', {}, ...WIDTHS.map(([value, label]) => make('option', { value, textContent: label })));
  size.value = 'medium';
  size.setAttribute('aria-label', 'Grosor');
  const filled = make('input', { type: 'checkbox' });
  for (const control of [color, size, filled]) control.addEventListener('change', () => changed());

  const background = make('input', { type: 'color' });
  const setBackground = (value) => {
    if (!ready()) return changed();
    const id = mapId();
    const layerId = layer().id;
    commit((r) => setFill(r, id, layerId, value));
    changed();
  };
  background.addEventListener('change', () => setBackground(background.value));
  const noBackground = button('Sin fondo', () => setBackground(null));
  const layers = make('select', {});
  layers.addEventListener('change', () => store.setMapView(mapId(), { activeLayerId: layers.value }));

  const field = (text, control) => make('label', { className: 'draw-field' }, text, control);
  const bar = make(
    'div',
    { className: 'map-toolbar draw-bar' },
    ...toolButtons,
    field('Color', color),
    size,
    field('Relleno', filled),
    field('Fondo', background),
    noBackground,
    field('Capa', layers),
    button('Listo', () => leave()),
  );

  return {
    bar,
    get tool() {
      return tool;
    },
    get hint() {
      if (notice) return notice;
      if (!mapId()) return '';
      return `Capa «${layer().name}». ${TOOLS[tool][1]}`;
    },

    // Shows which tool and layer are on.
    sync(key) {
      for (const b of toolButtons) b.setAttribute('aria-pressed', String(b.dataset.tool === tool));
      if (!mapId()) return;
      const role = store.activeRole();
      const active = layer();
      layers.replaceChildren(...contentOf(role, mapId()).layers.map((l) => make('option', { value: l.id, textContent: l.name })).reverse());
      layers.value = active.id;
      const fill = drawingOf(role, mapId(), active.id)?.fill ?? null;
      background.value = fill ?? '#ffffff';
      noBackground.setAttribute('aria-pressed', String(fill === null));
      // Another list, scene, map or layer: anything half done is dropped.
      if (key === context) return;
      context = key;
      drop();
      notice = '';
    },

    // Entering or leaving the mode keeps the tool, color, width and fill.
    reset() {
      notice = '';
      drop();
    },

    // True when the press draws; otherwise the map is panned or the click is for `click`.
    down(screen) {
      cursor = null;
      if (!DRAGGED.includes(tool) || !shown()) return false;
      drawing = true;
      notice = '';
      draft = [toWorld(screen)];
      redraw();
      return true;
    },

    move(screen) {
      if (!drawing) return;
      const point = toWorld(screen);
      draft = FREEHAND.includes(tool) ? [...draft, point] : [draft[0], point];
      redraw();
    },

    up() {
      if (drawing) finish(draft);
    },

    cancel() {
      if (drawing) drop();
      redraw();
    },

    // A press that did not move.
    click(screen) {
      if (tool !== 'polygon' || !ready()) return;
      cursor = null;
      polygonPoint(toWorld(screen), false);
    },

    // True when the key was used.
    key(e) {
      if (e.key === 'Escape') {
        if (!draft && !cursor) return false; // nothing in progress: the Esc leaves the mode
        drop();
        changed();
        return true;
      }
      if (tool === 'move') return false;
      const arrow = ARROWS[e.key];
      if (!arrow && e.key !== 'Enter') return false;
      if (!ready()) return true;
      cursor ??= draft?.at(-1) ?? toWorld(center());
      if (arrow) {
        const step = (KEY_STEP * (e.shiftKey ? 5 : 1)) / view().scale;
        cursor = [Math.round(cursor[0] + arrow[0] * step), Math.round(cursor[1] + arrow[1] * step)];
        redraw();
      } else if (tool === 'polygon') polygonPoint(cursor, true);
      else if (!draft) {
        draft = [cursor];
        changed();
      } else if (!FREEHAND.includes(tool)) finish([draft[0], cursor]);
      // Brush and eraser turn at each Enter; twice on one point ends them.
      else if (near(cursor, draft.at(-1))) finish(draft);
      else {
        draft = [...draft, cursor];
        changed();
      }
      return true;
    },

    // What is being drawn, over the board.
    draw(ctx, colors) {
      const v = view();
      const at = ([x, y]) => [x * v.scale + v.x, y * v.scale + v.y];
      const path = (points) => {
        ctx.beginPath();
        points.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...at(p)));
      };
      const points = draft && (cursor ? [...draft, cursor] : draft);
      ctx.save();
      if (points) {
        const [a, b] = [points[0], points.at(-1)];
        ctx.lineCap = ctx.lineJoin = 'round';
        if (FREEHAND.includes(tool)) {
          // The eraser shows the band it is going to rub out.
          ctx.strokeStyle = tool === 'erase' ? colors.selected : color.value;
          ctx.globalAlpha = tool === 'erase' ? 0.35 : 1;
          ctx.lineWidth = (tool === 'erase' ? width()[3] * 2 : width()[2]) * v.scale;
          path(points.length === 1 ? [a, a] : points);
          ctx.stroke();
        } else {
          ctx.strokeStyle = color.value;
          ctx.lineWidth = Math.max(1, width()[2] * v.scale);
          if (tool === 'rect') ctx.strokeRect(...at(a), (b[0] - a[0]) * v.scale, (b[1] - a[1]) * v.scale);
          else if (tool === 'circle') {
            ctx.beginPath();
            ctx.arc(...at(a), Math.hypot(b[0] - a[0], b[1] - a[1]) * v.scale, 0, Math.PI * 2);
            ctx.stroke();
          } else {
            path(points);
            ctx.stroke();
          }
          ctx.fillStyle = colors.selected;
          if (tool === 'polygon') for (const p of draft) ctx.fillRect(at(p)[0] - 4, at(p)[1] - 4, 8, 8);
        }
      }
      ctx.globalAlpha = 1;
      if (cursor) {
        const [x, y] = at(cursor);
        ctx.strokeStyle = colors.selected;
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 12, y);
        ctx.lineTo(x + 12, y);
        ctx.moveTo(x, y - 12);
        ctx.lineTo(x, y + 12);
        ctx.stroke();
      }
      ctx.restore();
    },
  };
}
