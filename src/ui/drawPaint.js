// Paints the drawing of one layer on a canvas of its own, over a transparent ground. It has the signature
// of `paintFog`, so both share one cache. The background color of a layer is not painted here.
import { markBounds, setTextMeasure } from '../model/drawing.js';

const paths = new WeakMap(); // mark, gap -> Path2D

function cached(key, build) {
  let path = paths.get(key);
  if (!path) {
    path = new Path2D();
    build(path);
    paths.set(key, path);
  }
  return path;
}

const fontOf = (size) => `${size}px system-ui, sans-serif`;

let ruler = null;
setTextMeasure((text, size) => {
  ruler ??= document.createElement('canvas').getContext('2d');
  ruler.font = fontOf(size);
  return ruler.measureText(text).width;
});

const trace = (path, points) => points.forEach(([x, y], i) => path[i ? 'lineTo' : 'moveTo'](x, y));

// A line of this width through the points; a single point is a dot.
function paintLine(ctx, key, points, width) {
  if (points.length === 1) {
    ctx.fill(cached(key, (path) => path.arc(...points[0], width / 2, 0, Math.PI * 2)));
    return;
  }
  ctx.lineWidth = width;
  ctx.stroke(cached(key, (path) => trace(path, points)));
}

function paintInk(ctx, mark) {
  ctx.fillStyle = ctx.strokeStyle = mark.color;
  if (mark.kind === 'stroke') return paintLine(ctx, mark, mark.points, mark.width);
  if (mark.kind === 'text') {
    ctx.font = fontOf(mark.size);
    ctx.textAlign = 'left';
    ctx.textBaseline = 'middle';
    return ctx.fillText(mark.text, mark.x, mark.y);
  }
  const { shape } = mark;
  const path = cached(mark, (p) => {
    if (shape.type === 'rect') p.rect(shape.x, shape.y, shape.w, shape.h);
    else if (shape.type === 'circle') p.arc(shape.x, shape.y, shape.r, 0, Math.PI * 2);
    else {
      trace(p, shape.points);
      p.closePath();
    }
  });
  if (mark.filled) ctx.fill(path);
  ctx.lineWidth = mark.width;
  ctx.stroke(path);
}

// The box of a mark on the map, with room for the letters that reach outside it.
function boxOf(mark) {
  const box = markBounds(mark);
  const room = mark.kind === 'text' ? mark.size / 2 : 0;
  return { x: box.x - room, y: box.y - room, w: box.w + 2 * room, h: box.h + 2 * room };
}

let spare = null; // where a mark with gaps is cut before it is used

// Draws the marks of a layer on its own canvas, starting at mark `from`.
export function paintDrawing(canvas, marks, view, size, unused, dpr = 1, from = 0) {
  const width = Math.round(size[0] * dpr);
  const height = Math.round(size[1] * dpr);
  const resize = (target) => {
    if (target.width !== width || target.height !== height) Object.assign(target, { width, height });
  };
  const place = (ctx, mark) => {
    ctx.setTransform(dpr * view.scale, 0, 0, dpr * view.scale, dpr * (view.x + (mark.dx ?? 0) * view.scale), dpr * (view.y + (mark.dy ?? 0) * view.scale));
    ctx.lineCap = ctx.lineJoin = 'round';
  };
  resize(canvas);
  const ctx = canvas.getContext('2d');
  ctx.setTransform(1, 0, 0, 1, 0, 0);
  if (!from) ctx.clearRect(0, 0, width, height);
  // The part of the map on screen.
  const area = { x: -view.x / view.scale, y: -view.y / view.scale, w: size[0] / view.scale, h: size[1] / view.scale };
  for (const mark of marks.slice(from)) {
    const box = boxOf(mark);
    if (box.x > area.x + area.w || box.x + box.w < area.x || box.y > area.y + area.h || box.y + box.h < area.y) continue;
    if (!mark.gaps) {
      place(ctx, mark);
      paintInk(ctx, mark);
      continue;
    }
    // Only the box of the mark is cleared, cut and copied.
    const left = Math.max(0, Math.floor((box.x * view.scale + view.x) * dpr) - 2);
    const top = Math.max(0, Math.floor((box.y * view.scale + view.y) * dpr) - 2);
    const right = Math.min(width, Math.ceil(((box.x + box.w) * view.scale + view.x) * dpr) + 2);
    const bottom = Math.min(height, Math.ceil(((box.y + box.h) * view.scale + view.y) * dpr) + 2);
    if (right <= left || bottom <= top) continue;
    spare ??= document.createElement('canvas');
    resize(spare);
    const cut = spare.getContext('2d');
    cut.setTransform(1, 0, 0, 1, 0, 0);
    cut.globalCompositeOperation = 'source-over';
    cut.clearRect(left, top, right - left, bottom - top);
    cut.save();
    cut.beginPath();
    cut.rect(left, top, right - left, bottom - top);
    cut.clip();
    place(cut, mark);
    paintInk(cut, mark);
    cut.globalCompositeOperation = 'destination-out';
    cut.fillStyle = cut.strokeStyle = '#000';
    for (const gap of mark.gaps) paintLine(cut, gap, gap.points, gap.r * 2);
    cut.restore();
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.drawImage(spare, left, top, right - left, bottom - top, left, top, right - left, bottom - top);
  }
}
