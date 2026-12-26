// What is drawn by hand on a layer: a background color and a list of marks. A drawing and its marks are
// never mutated, only replaced (with a new id), so scenes share them safely and each is stored once.
// A layer without `drawing` was never drawn on; one with an empty list was cleared on purpose.
import { contentOf, putLayer } from './maps.js';
import { makeStroke, nearSegment, windsAround } from './fog.js';
import { RoleError, normalizeColor } from './role.js';
import { MAX_COORDINATE, bounds, contains, isCoordinate, isValidShape } from '../map/geometry.js';

export const MAX_TEXT = 200;
const MAX_WIDTH = 1000;
const MAX_POINTS = 2000;

// How wide a text is, to pick and frame it. Without a screen it is a guess; the painter gives the real one.
let textWidth = (text, size) => text.length * size * 0.6;
// Returns a function that puts the previous one back.
export function setTextMeasure(measure) {
  const previous = textWidth;
  textWidth = measure;
  return () => (textWidth = previous);
}

const isSize = (n) => isCoordinate(n) && n > 0 && n <= MAX_WIDTH;
const isColor = (c) => typeof c === 'string' && /^#[0-9a-f]{6}$/.test(c);
const isPath = (points) =>
  Array.isArray(points) && points.length >= 1 && points.length <= MAX_POINTS &&
  points.every((p) => Array.isArray(p) && p.length === 2 && p.every(isCoordinate));
export const isGap = (gap) => isSize(gap?.r) && isPath(gap.points);

// Validates a drawn mark (stroke, line, shape or text), for edits and loaded files.
export function isMark(mark) {
  if (!isColor(mark?.color)) return false;
  if (!isCoordinate(mark.dx ?? 0) || !isCoordinate(mark.dy ?? 0)) return false;
  if (mark.gaps !== undefined && !(Array.isArray(mark.gaps) && mark.gaps.every(isGap))) return false;
  if (mark.kind === 'stroke') return isSize(mark.width) && isPath(mark.points);
  if (mark.kind === 'shape') {
    const { shape } = mark;
    return (
      isSize(mark.width) && typeof mark.filled === 'boolean' && shape?.type !== 'pin' && isValidShape(shape) &&
      (shape.type !== 'polygon' || shape.points.length <= MAX_POINTS)
    );
  }
  return (
    mark.kind === 'text' && isSize(mark.size) && isCoordinate(mark.x) && isCoordinate(mark.y) &&
    typeof mark.text === 'string' && mark.text.trim() !== '' && mark.text.length <= MAX_TEXT
  );
}

// The fields of a mark and no others, its geometry copied.
export function copyMark({ kind, color, width, points, filled, shape, size, x, y, text, dx, dy, gaps }) {
  const path = (list) => list.map(([px, py]) => [px, py]);
  const own =
    kind === 'stroke' ? { width, points: path(points) }
    : kind === 'shape' ? { width, filled, shape: copyShape(shape) }
    : { size, x, y, text };
  return { kind, color, ...own, ...((dx || dy) && { dx: dx ?? 0, dy: dy ?? 0 }), ...(gaps && { gaps: gaps.map((g) => ({ r: g.r, points: path(g.points) })) }) };
}

function copyShape({ type, x, y, w, h, r, points }) {
  if (type === 'polygon') return { type, points: points.map(([px, py]) => [px, py]) };
  return type === 'rect' ? { type, x, y, w, h } : { type, x, y, r };
}

function layerOf(role, mapId, layerId) {
  const layer = contentOf(role, mapId).layers.find((l) => l.id === layerId);
  if (!layer) throw new RoleError('La capa no existe.');
  return layer;
}

export const drawingOf = (role, mapId, layerId) => layerOf(role, mapId, layerId).drawing ?? null;

// Replaces the drawing of a layer in the scene on screen.
function change(role, mapId, layerId, patch) {
  const layer = layerOf(role, mapId, layerId);
  const drawing = { fill: null, marks: [], ...layer.drawing, ...patch, id: crypto.randomUUID() };
  putLayer(role, mapId, { ...layer, drawing });
}

const marksOf = (role, mapId, layerId) => drawingOf(role, mapId, layerId)?.marks ?? [];

function findMark(marks, id) {
  const mark = marks.find((m) => m.id === id);
  if (!mark) throw new RoleError('El trazo no existe.');
  return mark;
}

// Adds a mark to a layer of the scene on screen; brush points are thinned first.
export function addMark(role, mapId, layerId, fields) {
  const marks = marksOf(role, mapId, layerId);
  // A brush gives as many points as the pointer moved: thinned first, then checked.
  const long = fields.kind === 'stroke' && Array.isArray(fields.points) && fields.points.length > 0 && fields.points.every(Array.isArray) && isSize(fields.width);
  const given = long ? { ...fields, points: makeStroke(fields.points, fields.width / 2).points } : fields;
  if (!isMark(given)) throw new RoleError('El trazo no es válido.');
  let mark = copyMark(given);
  mark = { id: crypto.randomUUID(), ...mark };
  change(role, mapId, layerId, { marks: [...marks, mark] });
  return mark.id;
}

// Removes one mark from a layer.
export function removeMark(role, mapId, layerId, markId) {
  const marks = marksOf(role, mapId, layerId);
  const mark = findMark(marks, markId);
  change(role, mapId, layerId, { marks: marks.filter((m) => m !== mark) });
}

// Moves a mark. Marks are never edited in place: returns the id of the replacement (the same one if it did not move).
export function moveMark(role, mapId, layerId, markId, dx, dy) {
  const marks = marksOf(role, mapId, layerId);
  const mark = findMark(marks, markId);
  if (!Math.round(dx) && !Math.round(dy)) return mark.id;
  const moved = { ...mark, id: crypto.randomUUID(), dx: (mark.dx ?? 0) + Math.round(dx), dy: (mark.dy ?? 0) + Math.round(dy) };
  if (!isMark(moved)) throw new RoleError('El trazo quedaría fuera del mapa.');
  change(role, mapId, layerId, { marks: marks.map((m) => (m === mark ? moved : m)) });
  return moved.id;
}

// Background color of a layer drawing; null means none.
export function setFill(role, mapId, layerId, color) {
  const fill = color === null ? null : normalizeColor(color);
  if (color !== null && !fill) throw new RoleError('El color no es válido.');
  if (fill === (drawingOf(role, mapId, layerId)?.fill ?? null)) return;
  change(role, mapId, layerId, { fill });
}

// The box around the ink of a mark, without its offset.
function localBounds(mark) {
  if (mark.kind === 'text') return { x: mark.x, y: mark.y - mark.size / 2, w: textWidth(mark.text, mark.size), h: mark.size };
  const half = mark.width / 2;
  const box = mark.kind === 'shape' ? bounds(mark.shape) : bounds({ type: 'polygon', points: mark.points });
  return { x: box.x - half, y: box.y - half, w: box.w + mark.width, h: box.h + mark.width };
}

// Bounding box of a mark, its offset included.
export function markBounds(mark) {
  const { x, y, w, h } = localBounds(mark);
  return { x: x + (mark.dx ?? 0), y: y + (mark.dy ?? 0), w, h };
}

// Box around all the marks of a drawing, or null when it has none.
export function drawingBounds(drawing) {
  if (!drawing?.marks.length) return null;
  const boxes = drawing.marks.map(markBounds);
  const x = Math.min(...boxes.map((b) => b.x));
  const y = Math.min(...boxes.map((b) => b.y));
  return { x, y, w: Math.max(...boxes.map((b) => b.x + b.w)) - x, h: Math.max(...boxes.map((b) => b.y + b.h)) - y };
}

const nearPath = (point, points, reach) => points.some((a, i) => nearSegment(point, a, points[i + 1] ?? a, reach));
const within = (box, [x, y], reach) => x >= box.x - reach && x <= box.x + box.w + reach && y >= box.y - reach && y <= box.y + box.h + reach;

// Whether some ink of the mark lies within `reach` of the point, given in the mark's own coordinates.
function touches(mark, point, reach) {
  if (mark.kind === 'text') return within(localBounds(mark), point, reach);
  const near = mark.width / 2 + reach;
  if (mark.kind === 'stroke') return nearPath(point, mark.points, near);
  const { shape } = mark;
  // A filled shape is painted by winding, so one that crosses itself has ink in the middle.
  if (mark.filled && (shape.type === 'polygon' ? windsAround(shape.points, point) : contains(shape, point))) return true;
  if (shape.type === 'circle') return Math.abs(Math.hypot(point[0] - shape.x, point[1] - shape.y) - shape.r) <= near;
  const { x, y, w, h } = shape;
  const corners = shape.type === 'rect' ? [[x, y], [x + w, y], [x + w, y + h], [x, y + h]] : shape.points;
  return nearPath(point, [...corners, corners[0]], near);
}

const erased = (mark, point) => (mark.gaps ?? []).some((gap) => nearPath(point, gap.points, gap.r));
// Whether an eraser here would rub only what one earlier gap already took.
const spent = (mark, point, r) => (mark.gaps ?? []).some((gap) => gap.r >= r && nearPath(point, gap.points, gap.r - r));
const clamp = (n) => Math.min(MAX_COORDINATE, Math.max(-MAX_COORDINATE, n));

// The topmost mark with ink left at the point.
export function hitMark(marks, [x, y], tolerance) {
  const found = marks.findLast((mark) => {
    const point = [x - (mark.dx ?? 0), y - (mark.dy ?? 0)];
    return touches(mark, point, tolerance) && !erased(mark, point);
  });
  return found?.id ?? null;
}

// The parts of the eraser's path that pass by a box: each a list of consecutive points.
function runsNear(points, box, r) {
  if (points.length === 1) return within(box, points[0], r) ? [points] : [];
  const runs = [];
  let run = null;
  for (let i = 1; i < points.length; i++) {
    const [a, b] = [points[i - 1], points[i]];
    const passes =
      Math.max(a[0], b[0]) >= box.x - r && Math.min(a[0], b[0]) <= box.x + box.w + r &&
      Math.max(a[1], b[1]) >= box.y - r && Math.min(a[1], b[1]) <= box.y + box.h + r;
    if (!passes) run = null;
    else if (run) run.push(b);
    else runs.push((run = [a, b]));
  }
  return runs;
}

// Whether the eraser, passing along these points, meets ink that is still there.
function meets(mark, box, run, r) {
  return run.some((a, i) => {
    const b = run[i + 1] ?? a;
    const steps = Math.max(1, Math.ceil(Math.hypot(b[0] - a[0], b[1] - a[1]) / (r / 2)));
    for (let s = 0; s <= steps; s++) {
      const point = [a[0] + ((b[0] - a[0]) * s) / steps, a[1] + ((b[1] - a[1]) * s) / steps];
      if (within(box, point, r) && touches(mark, point, r) && !spent(mark, point, r)) return true;
    }
    return false;
  });
}

// Eraser stroke: touched marks get a gap, stored with the mark, rather than losing pixels.
export function eraseMarks(role, mapId, layerId, { r, points }) {
  const marks = marksOf(role, mapId, layerId);
  if (!marks.length) return;
  if (!isGap({ r, points: points.slice(0, 1) })) throw new RoleError('La goma no es válida.');
  const path = makeStroke(points, r).points;
  let changed = false;
  const after = marks.map((mark) => {
    const local = path.map(([x, y]) => [clamp(x - (mark.dx ?? 0)), clamp(y - (mark.dy ?? 0))]);
    const box = localBounds(mark);
    const runs = runsNear(local, box, r).filter((run) => meets(mark, box, run, r));
    if (!runs.length) return mark;
    changed = true;
    return { ...mark, id: crypto.randomUUID(), gaps: [...(mark.gaps ?? []), ...runs.map((run) => ({ r, points: run }))] };
  });
  if (changed) change(role, mapId, layerId, { marks: after });
}

// The mark a tool makes from the points given to it, or null if they make none.
export function markFrom(tool, points, { color, width, filled }) {
  const [first, last] = [points[0], points.at(-1)];
  const apart = first[0] !== last[0] || first[1] !== last[1];
  if (tool === 'brush') return { kind: 'stroke', color, width, points };
  if (tool === 'line') return apart ? { kind: 'stroke', color, width, points: [first, last] } : null;
  let shape;
  if (tool === 'rect') {
    shape = { type: 'rect', x: Math.min(first[0], last[0]), y: Math.min(first[1], last[1]), w: Math.abs(last[0] - first[0]), h: Math.abs(last[1] - first[1]) };
  } else if (tool === 'circle') shape = { type: 'circle', x: first[0], y: first[1], r: Math.hypot(last[0] - first[0], last[1] - first[1]) };
  else shape = { type: 'polygon', points };
  return isValidShape(shape) ? { kind: 'shape', color, width, filled, shape } : null;
}
