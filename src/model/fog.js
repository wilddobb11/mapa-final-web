// Fog of war. Each layer of a map carries, per scene, the list of what was done to it: cover or reveal a
// shape. A layer's fog is never mutated, only replaced (with a new id), and each action is immutable, so
// scenes share them safely. No entry means uncovered.
import { currentScene, setBoard } from './timeline.js';
import { contentOf } from './maps.js';
import { contains } from '../map/geometry.js';

export const PIN_REVEAL = 100; // map units around a pin
const MAX_STROKE_POINTS = 2000;

export const fogOf = (role, mapId, layerId) => currentScene(role).fog[mapId]?.[layerId] ?? null;

// Gives a layer of a scene these actions; none removes its fog.
function setFog(role, scene, mapId, layerId, ops) {
  const layers = { ...scene.fog[mapId] };
  if (ops.length) layers[layerId] = { id: crypto.randomUUID(), ops };
  else delete layers[layerId];
  const fog = { ...scene.fog, [mapId]: layers };
  if (!Object.keys(layers).length) delete fog[mapId];
  setBoard(role, scene, { fog });
}

function opsOf(role, mapId, layerId) {
  contentOf(role, mapId); // the map must exist
  return fogOf(role, mapId, layerId)?.ops ?? [];
}

export function addFog(role, mapId, layerId, cover, shape) {
  const ops = opsOf(role, mapId, layerId);
  if (!cover && !ops.length) return; // nothing to reveal
  setFog(role, currentScene(role), mapId, layerId, [...ops, { id: crypto.randomUUID(), cover, shape }]);
}

export function coverAll(role, mapId, layerId) {
  const ops = opsOf(role, mapId, layerId);
  if (ops.length === 1 && ops[0].cover && ops[0].shape.type === 'all') return;
  setFog(role, currentScene(role), mapId, layerId, [{ id: crypto.randomUUID(), cover: true, shape: { type: 'all' } }]);
}

export function revealAll(role, mapId, layerId) {
  if (opsOf(role, mapId, layerId).length) setFog(role, currentScene(role), mapId, layerId, []);
}

function nearSegment([px, py], [ax, ay], [bx, by], r) {
  const [dx, dy] = [bx - ax, by - ay];
  const length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy) <= r;
}

function inShape(shape, point) {
  if (shape.type === 'all') return true;
  if (shape.type !== 'stroke') return contains(shape, point);
  return shape.points.some((a, i) => nearSegment(point, a, shape.points[i + 1] ?? a, shape.r));
}

// The last action on a point decides. A `like` action uncovers what its own list leaves uncovered.
export function isCovered(ops, point) {
  for (let i = ops.length - 1; i >= 0; i--) {
    const op = ops[i];
    if (op.like) {
      if (!isCovered(op.like, point)) return false;
    } else if (inShape(op.shape, point)) return op.cover;
  }
  return false;
}

export const shapeFromPlace = (shape) =>
  shape.type === 'pin' ? { type: 'circle', x: shape.x, y: shape.y, r: PIN_REVEAL } : structuredClone(shape);

// A brush stroke through these points, without those too close together to matter.
export function makeStroke(points, r) {
  let kept = [points[0]];
  for (let i = 1; i < points.length; i++) {
    const [x, y] = points[i];
    const [lx, ly] = kept.at(-1);
    if (i === points.length - 1 || Math.hypot(x - lx, y - ly) >= r / 4) kept.push(points[i]);
  }
  if (kept.length > MAX_STROKE_POINTS) {
    const step = (kept.length - 1) / (MAX_STROKE_POINTS - 1);
    kept = Array.from({ length: MAX_STROKE_POINTS }, (_, i) => kept[Math.round(i * step)]);
  }
  return { type: 'stroke', r, points: kept.map(([x, y]) => [x, y]) };
}
