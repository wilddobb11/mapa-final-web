// The drawing tools of the maps tab, with their bar and toolbox: what is drawn by hand on the working layer, by pointer and by keyboard.
// Coordinates: `screen` is in CSS pixels of the canvas, `world` in map units.
import { activeLayerOf, contentOf } from '../model/maps.js';
import { RoleError } from '../model/role.js';
import { MAX_TEXT, addMark, drawingOf, eraseMarks, hitMark, markBounds, markFrom, moveMark, removeMark, setFill } from '../model/drawing.js';
import { paintDrawing } from './drawPaint.js';
import { createToolbox } from './drawToolbox.js';
import { ARROWS, make } from './dom.js';

const GRAB = 10; // pixels around the first point of a polygon, or around a mark to pick it
const KEY_STEP = 10; // pixels per arrow press; five times that with Shift
const INK = '#808080'; // reads on the light and the dark map
const SAMPLE_MS = 900; // how long the sample of a size stays after the slider moves
const GRID = 50; // map units between the lines of the guide grid
const GRID_MIN = 6; // closer than this on screen, the grid is not drawn
const DRAGGED = ['brush', 'line', 'rect', 'circle', 'erase']; // drawn with the pointer held down
const TOOLS = {
  move: ['Mover', 'Arrastra para mover el mapa.'],
  select: ['Seleccionar', 'Elige un trazo (clic o Intro) y muévelo arrastrando o con las flechas. Supr borra, Esc suelta.'],
  brush: ['Pincel', 'Arrastra para dibujar, o usa las flechas e Intro en cada giro (dos veces para terminar).'],
  line: ['Línea', 'Arrastra, o marca los dos extremos con Intro. Esc cancela.'],
  rect: ['Rectángulo', 'Arrastra, o marca dos esquinas con Intro. Esc cancela.'],
  circle: ['Círculo', 'Arrastra desde el centro, o marca centro y borde con Intro. Esc cancela.'],
  polygon: ['Polígono', 'Pulsa para añadir puntos; pulsa el primero o Intro para cerrar. Esc cancela.'],
  text: ['Texto', 'Pulsa donde va el texto, o usa las flechas e Intro.'],
  erase: ['Goma', 'Arrastra para borrar, o usa las flechas e Intro en cada giro (dos veces para terminar).'],
};
const FREEHAND = ['brush', 'erase']; // keep every point they pass

function button(label, onClick) {
  const b = make('button', { type: 'button', textContent: label });
  b.addEventListener('click', onClick);
  return b;
}

// The "Dibujar" mode: its bar and toolbox, pointer and keyboard handling over the map.
export function createDrawTools({ store, mapId, view, center, redraw, onChange, shown, focusMap }) {
  let tool = 'brush';
  let draft = null; // points of what is being drawn, in map units
  let cursor = null; // where the keyboard points
  let drawing = false; // the pointer is down
  let selected = null; // id of the mark picked with "Seleccionar"
  let shift = null; // { dx, dy } of the selected mark while it is dragged, or moved by a held arrow
  let context = '';
  let notice = '';
  let sample = 0; // the timer of the sample of the size, while it shows
  let sheet = null; // where the mark being moved is painted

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
    selected = null;
    shift = null;
  }

  const marks = () => drawingOf(store.activeRole(), mapId(), layer().id)?.marks ?? [];
  const picked = () => (selected && mapId() ? marks().find((m) => m.id === selected) : undefined);
  const pick = (point) => hitMark(marks(), point, GRAB / view().scale);
  const shifted = (mark) => ({ ...mark, dx: (mark.dx ?? 0) + (shift?.dx ?? 0), dy: (mark.dy ?? 0) + (shift?.dy ?? 0) });

  // True when the working layer can be drawn on; else says so.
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

  const size = () => toolbox.sizeOf(tool);

  function endSample() {
    clearTimeout(sample);
    sample = 0;
  }

  // Shows how thick the tool is, for a moment.
  function showSample() {
    endSample();
    sample = setTimeout(() => {
      sample = 0;
      redraw();
    }, SAMPLE_MS);
    redraw();
  }

  // Makes the move of the selected mark, one undo step.
  function flush() {
    if (!shift || drawing) return;
    const { dx, dy } = shift;
    shift = null;
    const mark = picked();
    if (!mark) return;
    const id = mapId();
    const layerId = layer().id;
    let moved = mark.id;
    commit((r) => (moved = moveMark(r, id, layerId, mark.id, dx, dy)));
    selected = moved;
    changed();
  }

  function removeSelected() {
    shift = null;
    const mark = picked();
    if (!mark) return;
    const id = mapId();
    const layerId = layer().id;
    selected = null;
    commit((r) => removeMark(r, id, layerId, mark.id));
    changed();
    focusMap();
  }

  function addText(point) {
    drop();
    const text = window.prompt('Texto:')?.trim();
    if (!text) return changed();
    if (text.length > MAX_TEXT) {
      window.alert(`El texto admite como máximo ${MAX_TEXT} caracteres.`);
      return changed();
    }
    const id = mapId();
    const layerId = layer().id;
    commit((r) => addMark(r, id, layerId, { kind: 'text', color: toolbox.color, size: size(), x: point[0], y: point[1], text }));
    changed();
    focusMap();
  }

  // Draws or erases what the tool makes of these points.
  function finish(points) {
    drop();
    const id = mapId();
    const layerId = layer().id;
    if (tool === 'erase') {
      commit((r) => eraseMarks(r, id, layerId, { r: size(), points }));
      return changed();
    }
    const mark = markFrom(tool, points, { color: toolbox.color, width: size(), filled: filled.checked });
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
    endSample();
    tool = name;
    changed();
    focusMap();
  }

  const toolbox = createToolbox(Object.entries(TOOLS).map(([name, [label]]) => [name, label]), {
    ink: INK,
    onTool: setTool,
    onColor: () => changed(),
    onSize: showSample,
  });
  const filled = make('input', { type: 'checkbox' });
  const grid = make('input', { type: 'checkbox' });
  for (const control of [filled, grid]) control.addEventListener('change', () => changed());
  // Shown by the maps tab floating over the map: in the bar it would wrap it and move the map.
  const removeButton = button('Borrar trazo', () => removeSelected());
  removeButton.className = 'danger';
  removeButton.hidden = true;

  const background = make('input', { type: 'color' });
  const setBackground = (value) => {
    if (!ready()) return changed();
    const id = mapId();
    const layerId = layer().id;
    commit((r) => setFill(r, id, layerId, value));
    changed();
  };
  background.addEventListener('change', () => setBackground(background.value));
  // Pressed again, it gives the layer the color in the swatch: picking the color already there tells nothing.
  const noBackground = button('Sin fondo', () => setBackground(noBackground.getAttribute('aria-pressed') === 'true' ? background.value : null));
  const layers = make('select', {});
  layers.addEventListener('change', () => store.setMapView(mapId(), { activeLayerId: layers.value }));

  const field = (text, control) => make('label', { className: 'draw-field' }, text, control);
  const bar = make(
    'div',
    { className: 'mode-bar draw-bar', hidden: true },
    field('Capa', layers),
    field('Fondo', background),
    noBackground,
    field('Relleno', filled),
    field('Cuadrícula', grid),
  );

  return {
    bar,
    toolbox: toolbox.el,
    removeButton,
    get tool() {
      return tool;
    },
    flush,

    // The marks of a layer to paint under what is being dragged, which `draw` paints.
    marksOf(board) {
      const all = board.drawing.marks;
      return shift && board.id === layer().id ? all.filter((m) => m.id !== selected) : all;
    },

    get hint() {
      if (notice) return notice;
      if (!mapId()) return '';
      return `Capa «${layer().name}». ${TOOLS[tool][1]}`;
    },

    // Shows which tool and layer are on.
    sync(key) {
      toolbox.sync(tool);
      removeButton.hidden = !picked();
      if (!mapId()) return;
      // Nothing stays selected or half done on a layer that was hidden.
      if (!shown()) {
        drop();
        removeButton.hidden = true;
      }
      const role = store.activeRole();
      const active = layer();
      layers.replaceChildren(...contentOf(role, mapId()).layers.map((l) => make('option', { value: l.id, textContent: l.name })).reverse());
      layers.value = active.id;
      const fill = drawingOf(role, mapId(), active.id)?.fill ?? null;
      background.value = fill ?? '#ffffff';
      noBackground.setAttribute('aria-pressed', String(fill === null));
      // Another list, scene, map or layer: anything half done is dropped. So is a selection whose mark is gone.
      if (key === context) {
        if (selected && !picked()) {
          selected = null;
          shift = null;
          removeButton.hidden = true;
        }
        return;
      }
      context = key;
      drop();
      removeButton.hidden = true;
      notice = '';
    },

    // Entering or leaving the mode keeps the tool, color, sizes and fill.
    reset() {
      notice = '';
      endSample();
      drop();
    },

    // True when the press draws; otherwise the map is panned or the click is for `click`.
    down(screen) {
      flush();
      endSample();
      cursor = null;
      if (tool === 'select') {
        const found = shown() ? pick(toWorld(screen)) : null;
        if (!found) return false;
        selected = found;
        drawing = true;
        draft = [toWorld(screen)];
        notice = '';
        changed();
        return true;
      }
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
      if (tool === 'select') {
        shift = { dx: point[0] - draft[0][0], dy: point[1] - draft[0][1] };
        return redraw();
      }
      draft = FREEHAND.includes(tool) ? [...draft, point] : [draft[0], point];
      redraw();
    },

    up() {
      if (!drawing) return;
      if (tool !== 'select') return finish(draft);
      drawing = false;
      draft = null;
      flush();
    },

    cancel() {
      if (drawing) drop();
      changed();
    },

    // A press that did not move.
    click(screen) {
      // Only a press that found no mark gets here with "Seleccionar": it lets go.
      if (tool === 'select') {
        drop();
        return changed();
      }
      if ((tool !== 'polygon' && tool !== 'text') || !ready()) return;
      cursor = null;
      if (tool === 'text') return addText(toWorld(screen));
      polygonPoint(toWorld(screen), false);
    },

    // True when the key was used.
    key(e) {
      if (e.key === 'Escape') {
        if (!draft && !cursor && !selected) return false; // nothing in progress: the Esc leaves the mode
        flush();
        drop();
        changed();
        return true;
      }
      if (tool === 'move') return false;
      const arrow = ARROWS[e.key];
      if (e.key === 'Delete' && picked()) {
        removeSelected();
        return true;
      }
      if (!arrow && e.key !== 'Enter') return false;
      if (!ready()) return true;
      // A held Enter never picks, writes or lets go again.
      if (e.key === 'Enter' && e.repeat && (tool === 'select' || tool === 'text')) return true;
      const step = (KEY_STEP * (e.shiftKey ? 5 : 1)) / view().scale;
      if (tool === 'select' && picked()) {
        if (arrow) {
          shift = { dx: (shift?.dx ?? 0) + Math.round(arrow[0] * step), dy: (shift?.dy ?? 0) + Math.round(arrow[1] * step) };
          redraw();
        } else {
          flush();
          drop();
          changed();
        }
        return true;
      }
      cursor ??= draft?.at(-1) ?? toWorld(center());
      if (arrow) {
        cursor = [Math.round(cursor[0] + arrow[0] * step), Math.round(cursor[1] + arrow[1] * step)];
        redraw();
      } else if (tool === 'select') {
        selected = pick(cursor);
        if (selected) cursor = null;
        changed(selected ? '' : 'Ahí no hay ningún trazo.');
      } else if (tool === 'text') addText(cursor);
      else if (tool === 'polygon') polygonPoint(cursor, true);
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
      const step = GRID * v.scale;
      if (grid.checked && step >= GRID_MIN) {
        const { clientWidth: w, clientHeight: h } = ctx.canvas;
        ctx.strokeStyle = INK;
        ctx.globalAlpha = 0.35;
        ctx.lineWidth = 1;
        ctx.beginPath();
        for (let x = ((v.x % step) + step) % step; x < w; x += step) {
          ctx.moveTo(x, 0);
          ctx.lineTo(x, h);
        }
        for (let y = ((v.y % step) + step) % step; y < h; y += step) {
          ctx.moveTo(0, y);
          ctx.lineTo(w, y);
        }
        ctx.stroke();
        ctx.globalAlpha = 1;
      }
      const mark = picked();
      if (mark) {
        const moved = shifted(mark);
        if (shift) {
          const { clientWidth: w, clientHeight: h } = ctx.canvas;
          sheet ??= document.createElement('canvas');
          paintDrawing(sheet, [moved], v, [w, h], '', ctx.canvas.width / w);
          ctx.drawImage(sheet, 0, 0, w, h);
        }
        const box = markBounds(moved);
        ctx.strokeStyle = colors.selected;
        ctx.lineWidth = 2;
        ctx.setLineDash([6, 4]);
        ctx.strokeRect(...at([box.x, box.y]), box.w * v.scale, box.h * v.scale);
        ctx.setLineDash([]);
      }
      if (points && tool !== 'select') {
        const [a, b] = [points[0], points.at(-1)];
        ctx.lineCap = ctx.lineJoin = 'round';
        if (FREEHAND.includes(tool)) {
          // The eraser shows the band it is going to rub out.
          ctx.strokeStyle = tool === 'erase' ? colors.selected : toolbox.color;
          ctx.globalAlpha = tool === 'erase' ? 0.35 : 1;
          ctx.lineWidth = (tool === 'erase' ? size() * 2 : size()) * v.scale;
          path(points.length === 1 ? [a, a] : points);
          ctx.stroke();
        } else {
          ctx.strokeStyle = toolbox.color;
          ctx.lineWidth = Math.max(1, size() * v.scale);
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
      if (sample) {
        const [x, y] = center();
        if (tool === 'text') {
          ctx.fillStyle = toolbox.color;
          ctx.font = `${size() * v.scale}px system-ui, sans-serif`;
          ctx.textAlign = 'center';
          ctx.textBaseline = 'middle';
          ctx.fillText('Aa', x, y);
        } else {
          ctx.beginPath();
          ctx.arc(x, y, (tool === 'erase' ? size() : size() / 2) * v.scale, 0, Math.PI * 2);
          ctx.fillStyle = tool === 'erase' ? colors.selected : toolbox.color;
          ctx.globalAlpha = tool === 'erase' ? 0.35 : 1;
          ctx.fill();
          ctx.globalAlpha = 1;
          ctx.strokeStyle = colors.selected; // seen on any background, whatever the color
          ctx.lineWidth = 1;
          ctx.stroke();
        }
      }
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
