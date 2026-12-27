// The fog tools of the "Mapas" view, with their toolbox and bar: covering and uncovering the working layer, by pointer and by keyboard.
// Coordinates: `screen` is in CSS pixels of the canvas, `world` in map units.
import { activeLayerOf } from '../model/maps.js';
import { RoleError } from '../model/role.js';
import { addFog, applyFog, coverAll, fogOf, fogShape, revealAll } from '../model/fog.js';
import { openContextMenu } from './contextMenu.js';
import { iconButton } from './drawToolbox.js';
import { ARROWS, make } from './dom.js';

const GRAB = 10; // pixels around the first point of a polygon
const KEY_STEP = 10; // pixels per arrow press; five times that with Shift
const SIZES = [['25', 'Pequeño'], ['60', 'Mediano'], ['150', 'Grande']]; // brush radius in map units
const TOOLS = {
  move: ['Mover', 'Arrastra para mover el mapa.'],
  brush: ['Pincel', 'Arrastra para pintar, o usa las flechas e Intro en cada giro (dos veces para terminar).'],
  rect: ['Rectángulo', 'Arrastra, o marca dos esquinas con Intro. Esc cancela.'],
  polygon: ['Polígono', 'Pulsa para añadir puntos; pulsa el primero o Intro para cerrar. Esc cancela.'],
  place: ['Lugar', 'Pulsa un lugar, o usa las flechas e Intro. Esc cancela.'],
};

function button(label, onClick) {
  const b = make('button', { type: 'button', textContent: label });
  b.addEventListener('click', onClick);
  return b;
}

// `players()` is true in the player view, where "Lugar" only reaches places they can see.
export function createFogTools({ store, mapId, view, center, redraw, onChange, shown, players = () => false, focusMap }) {
  let tool = 'move';
  let cover = false;
  let draft = null; // points of the shape being drawn, in map units
  let cursor = null; // where the keyboard points
  let drawing = false; // the pointer is down with the brush or the rectangle
  let context = '';
  let notice = '';

  const toWorld = ([x, y]) => {
    const v = view();
    return [(x - v.x) / v.scale, (y - v.y) / v.scale];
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

  // True when the working layer can be worked on; else says so.
  function ready() {
    if (shown()) return true;
    window.alert('La capa de trabajo está oculta. Muéstrala en «Mapas» › «Capas» o elige otra.');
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

  // Covers or uncovers what the tool made of these points.
  function finish(points) {
    drop();
    const { id: layerId, places } = layer();
    const seen = players() ? places.filter((p) => !p.secret) : places;
    const shape = fogShape(tool, points, Number(size.value), seen);
    if (!shape) return changed(tool === 'place' ? 'Ahí no hay ningún lugar.' : 'La forma es demasiado pequeña.');
    if (!cover && !fogOf(store.activeRole(), mapId(), layerId)) return changed('Esa capa no tiene niebla. Pulsa «Cubrir todo» primero.');
    const id = mapId();
    commit((r) => addFog(r, id, layerId, cover, shape));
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

  const toolButtons = Object.entries(TOOLS).map(([name, [label]]) => iconButton(name, label, () => setTool(name)));
  const modes = [[false, 'Destapar'], [true, 'Cubrir']].map(([value, label]) => {
    const b = button(label, () => {
      cover = value;
      changed();
    });
    b.dataset.cover = String(value);
    return b;
  });
  const size = make('select', {}, ...SIZES.map(([value, label]) => make('option', { value, textContent: label })));
  size.value = '60';
  size.setAttribute('aria-label', 'Tamaño del pincel');

  const whole = (label, fn) => {
    const b = button(label, () => {
      if (!ready()) return;
      drop();
      const id = mapId();
      const layerId = layer().id;
      commit((r) => fn(r, id, layerId));
      changed();
    });
    b.className = 'fog-whole';
    return b;
  };
  function apply(oneLayer) {
    const id = mapId();
    const target = { mapId: id, layerId: oneLayer ? layer().id : undefined };
    let count = 0;
    commit((r) => (count = applyFog(r, target)));
    changed(count ? 'Niebla aplicada a las escenas siguientes.' : 'No había nada que destapar en las siguientes.');
  }
  const applyButton = button('Aplicar a las siguientes ▾', () => {
    const box = applyButton.getBoundingClientRect();
    openContextMenu({
      x: box.left,
      y: box.bottom + 2,
      items: [{ label: 'La niebla de esta capa', run: () => apply(true) }, { label: 'La niebla de todo el mapa', run: () => apply(false) }],
      returnFocus: applyButton,
    });
  });
  applyButton.className = 'fog-apply'; // not offered in the player view
  applyButton.setAttribute('aria-label', 'Aplicar a las siguientes (niebla)');
  applyButton.setAttribute('aria-haspopup', 'menu');
  const toolbox = make('div', { className: 'toolbox fog-tools', hidden: true }, ...modes, ...toolButtons, size);
  const bar = make('div', { className: 'mode-bar fog-bar', hidden: true }, whole('Cubrir todo', coverAll), whole('Destapar todo', revealAll), applyButton);

  return {
    bar,
    toolbox,
    get tool() {
      return tool;
    },
    get hint() {
      if (notice) return notice;
      if (!mapId()) return '';
      return `Capa «${layer().name}». ${TOOLS[tool][1]}`;
    },

    // Shows which mode and tool are on.
    sync(key) {
      for (const b of toolButtons) b.setAttribute('aria-pressed', String(b.dataset.tool === tool));
      for (const b of modes) b.setAttribute('aria-pressed', String(b.dataset.cover === String(cover)));
      size.disabled = tool !== 'brush';
      // Another list, scene, map or layer: anything half done is dropped.
      if (key === context) return;
      context = key;
      drop();
      notice = '';
    },

    reset() {
      tool = 'move';
      cover = false;
      notice = '';
      drop();
    },

    // True when the press is for the tools; otherwise the map is panned.
    down(screen) {
      cursor = null;
      if ((tool !== 'brush' && tool !== 'rect') || !shown()) return false;
      drawing = true;
      draft = [toWorld(screen)];
      redraw();
      return true;
    },

    move(screen) {
      if (!drawing) return;
      const point = toWorld(screen);
      draft = tool === 'rect' ? [draft[0], point] : [...draft, point];
      redraw();
    },

    up() {
      if (drawing) finish(draft);
    },

    cancel() {
      if (drawing) drop();
      redraw();
    },

    // A click that did not pan.
    click(screen) {
      if ((tool !== 'polygon' && tool !== 'place') || !ready()) return;
      cursor = null;
      if (tool === 'place') finish([toWorld(screen)]);
      else polygonPoint(toWorld(screen), false);
    },

    // True when the key was used.
    key(e) {
      if (tool === 'move') return false;
      if (e.key === 'Escape') {
        if (e.repeat) return true; // held down, it does one thing
        if (draft) drop();
        else tool = 'move';
        cursor = null;
        changed();
        return true;
      }
      const arrow = ARROWS[e.key];
      if (!arrow && e.key !== 'Enter') return false;
      if (!ready()) return true;
      cursor ??= draft?.at(-1) ?? toWorld(center());
      if (arrow) {
        const step = (KEY_STEP * (e.shiftKey ? 5 : 1)) / view().scale;
        cursor = [cursor[0] + arrow[0] * step, cursor[1] + arrow[1] * step];
        redraw();
      } else if (tool === 'place') finish([cursor]);
      else if (tool === 'polygon') polygonPoint(cursor, true);
      else if (!draft) {
        draft = [cursor];
        changed();
      } else if (tool === 'rect') finish([draft[0], cursor]);
      // The brush turns at each Enter; twice on one point ends the stroke.
      else if (near(cursor, draft.at(-1))) finish(draft);
      else {
        draft = [...draft, cursor];
        changed();
      }
      return true;
    },

    // What is being drawn, over the fog.
    draw(ctx, colors) {
      const v = view();
      const at = ([x, y]) => [x * v.scale + v.x, y * v.scale + v.y];
      ctx.strokeStyle = ctx.fillStyle = colors.selected;
      const path = (points) => {
        ctx.beginPath();
        points.forEach((p, i) => ctx[i ? 'lineTo' : 'moveTo'](...at(p)));
      };
      const points = draft && (cursor && tool !== 'place' ? [...draft, cursor] : draft);
      if (points) {
        ctx.save();
        if (tool === 'brush') {
          ctx.globalAlpha = 0.35;
          ctx.lineCap = ctx.lineJoin = 'round';
          ctx.lineWidth = Number(size.value) * 2 * v.scale;
          path(points.length === 1 ? [points[0], points[0]] : points);
          ctx.stroke();
        } else {
          ctx.lineWidth = 2;
          ctx.setLineDash([6, 4]);
          if (tool === 'rect') {
            const [a, b] = [at(points[0]), at(points.at(-1))];
            ctx.strokeRect(a[0], a[1], b[0] - a[0], b[1] - a[1]);
          } else {
            path(points);
            ctx.stroke();
            for (const p of draft) ctx.fillRect(at(p)[0] - 4, at(p)[1] - 4, 8, 8);
          }
        }
        ctx.restore();
      }
      if (cursor) {
        const [x, y] = at(cursor);
        ctx.lineWidth = 2;
        ctx.beginPath();
        ctx.moveTo(x - 12, y);
        ctx.lineTo(x + 12, y);
        ctx.moveTo(x, y - 12);
        ctx.lineTo(x, y + 12);
        ctx.stroke();
      }
    },
  };
}
