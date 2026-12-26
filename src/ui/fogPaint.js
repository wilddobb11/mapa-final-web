// Paints the fog of one layer on a canvas of its own: covered areas in `color`, the rest transparent.
// The path of each shape is built once, in map units, and kept.
import { bounds } from '../map/geometry.js';

const paths = new WeakMap(); // shape -> { path, box }

function prepared(shape) {
  let known = paths.get(shape);
  if (known) return known;
  const path = new Path2D();
  let box;
  if (shape.type === 'stroke') {
    const { r, points } = shape;
    if (points.length === 1) path.arc(...points[0], r, 0, Math.PI * 2);
    else points.forEach(([x, y], i) => path[i ? 'lineTo' : 'moveTo'](x, y));
    // A stroke with no points (a damaged autosave) has nothing to paint.
    const line = points.length ? bounds({ type: 'polygon', points }) : { x: Infinity, y: Infinity, w: 0, h: 0 };
    box = { x: line.x - r, y: line.y - r, w: line.w + 2 * r, h: line.h + 2 * r };
  } else {
    if (shape.type === 'rect') path.rect(shape.x, shape.y, shape.w, shape.h);
    else if (shape.type === 'circle') path.arc(shape.x, shape.y, shape.r, 0, Math.PI * 2);
    else {
      shape.points.forEach(([x, y], i) => path[i ? 'lineTo' : 'moveTo'](x, y));
      path.closePath();
    }
    box = bounds(shape);
  }
  paths.set(shape, (known = { path, box }));
  return known;
}

// Draws one shape with the current fill, stroke and composite operation.
function paintShape(ctx, shape, area) {
  if (shape.type === 'all') return ctx.fillRect(area.x, area.y, area.w, area.h);
  const { path, box } = prepared(shape);
  if (box.x > area.x + area.w || box.x + box.w < area.x || box.y > area.y + area.h || box.y + box.h < area.y) return;
  if (shape.type === 'stroke' && shape.points.length > 1) {
    ctx.lineWidth = shape.r * 2;
    ctx.stroke(path);
  } else ctx.fill(path);
}

let spare = null; // for actions with exceptions, cut out apart before they are used

// `view` is { x, y, scale } and `size` the canvas in CSS pixels; the canvas is resized to them. With
// `from`, the canvas already holds the actions before that one, painted with the same view.
export function paintFog(canvas, ops, view, size, color, dpr = 1, from = 0) {
  const width = Math.round(size[0] * dpr);
  const height = Math.round(size[1] * dpr);
  const prepare = (target) => {
    if (target.width !== width || target.height !== height) Object.assign(target, { width, height });
    const ctx = target.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = 'source-over';
    if (!(from && target === canvas)) ctx.clearRect(0, 0, width, height);
    ctx.setTransform(dpr * view.scale, 0, 0, dpr * view.scale, dpr * view.x, dpr * view.y);
    ctx.fillStyle = ctx.strokeStyle = color;
    ctx.lineCap = ctx.lineJoin = 'round';
    return ctx;
  };
  // The part of the map on screen.
  const area = { x: -view.x / view.scale, y: -view.y / view.scale, w: size[0] / view.scale, h: size[1] / view.scale };
  const ctx = prepare(canvas);
  for (const { cover, shape, except } of ops.slice(from)) {
    const operation = cover ? 'source-over' : 'destination-out';
    if (!except) {
      ctx.globalCompositeOperation = operation;
      paintShape(ctx, shape, area);
      continue;
    }
    spare ??= document.createElement('canvas');
    const cut = prepare(spare);
    paintShape(cut, shape, area);
    cut.globalCompositeOperation = 'destination-out';
    for (const other of except) paintShape(cut, other, area);
    ctx.save();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.globalCompositeOperation = operation;
    ctx.drawImage(spare, 0, 0);
    ctx.restore();
  }
}

const MARGIN = 256; // CSS pixels painted beyond each side, so panning only moves what is painted

// Keeps the painted fog of each layer: moving the view reuses it, and new actions are painted over it.
export function createFogCache(paint = paintFog) {
  const layers = new Map(); // key -> what is painted
  return {
    // The canvas with the fog of `ops` and where to draw it, in CSS pixels.
    mask(key, ops, view, size, color, dpr = 1) {
      let known = layers.get(key);
      const moved = known && [view.x - known.view.x, view.y - known.view.y];
      const usable =
        known && known.view.scale === view.scale && known.dpr === dpr && known.color === color &&
        known.size[0] === size[0] && known.size[1] === size[1] && moved.every((d) => Math.abs(d) <= MARGIN) &&
        known.ops.every((op, i) => op === ops[i]);
      if (!usable) {
        known = { canvas: known?.canvas ?? document.createElement('canvas'), view: { ...view }, size: [...size], color, dpr, ops: [] };
        layers.set(key, known);
      }
      if (!usable || ops.length > known.ops.length) {
        const wide = [size[0] + 2 * MARGIN, size[1] + 2 * MARGIN];
        const at = { x: known.view.x + MARGIN, y: known.view.y + MARGIN, scale: view.scale };
        paint(known.canvas, ops, at, wide, color, dpr, known.ops.length);
        known.ops = ops;
      }
      return {
        canvas: known.canvas,
        x: view.x - known.view.x - MARGIN,
        y: view.y - known.view.y - MARGIN,
        width: size[0] + 2 * MARGIN,
        height: size[1] + 2 * MARGIN,
      };
    },
    clear: () => layers.clear(),
  };
}
