// Fog of war. Each layer of a map carries, per scene, the list of what was done to it: cover or reveal a
// shape. A layer's fog is never mutated, only replaced (with a new id), and each action is immutable, so
// scenes share them safely. No entry means uncovered.
import { currentScene, setBoard } from './timeline.js';
import { contentOf } from './maps.js';
import { contains, isCoordinate, isValidShape, placeAt } from '../map/geometry.js';
import { RoleError } from './role.js';

export const PIN_REVEAL = 100; // map units around a pin
const MAX_STROKE_POINTS = 2000;

// A fog action covers all, a brush stroke or a place shape (not a pin).
export function isFogShape(shape) {
  if (shape?.type === 'all') return true;
  if (shape?.type !== 'stroke') return shape?.type !== 'pin' && isValidShape(shape);
  const { r, points } = shape;
  return (
    isCoordinate(r) && r > 0 && Array.isArray(points) && points.length >= 1 && points.length <= MAX_STROKE_POINTS &&
    points.every((p) => Array.isArray(p) && p.length === 2 && p.every(isCoordinate))
  );
}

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

// Appends a cover or reveal action to a layer fog of the scene on screen.
export function addFog(role, mapId, layerId, cover, shape) {
  const ops = opsOf(role, mapId, layerId);
  if (!isFogShape(shape)) throw new RoleError('La forma de la niebla no es válida.');
  if (!cover && !ops.length) return; // nothing to reveal
  setFog(role, currentScene(role), mapId, layerId, [...ops, { id: crypto.randomUUID(), cover, shape }]);
}

// Fogs the whole layer, replacing its earlier actions.
export function coverAll(role, mapId, layerId) {
  const ops = opsOf(role, mapId, layerId);
  if (ops.length === 1 && ops[0].cover && ops[0].shape.type === 'all') return;
  setFog(role, currentScene(role), mapId, layerId, [{ id: crypto.randomUUID(), cover: true, shape: { type: 'all' } }]);
}

// Removes all the fog of a layer.
export function revealAll(role, mapId, layerId) {
  if (opsOf(role, mapId, layerId).length) setFog(role, currentScene(role), mapId, layerId, []);
}

// Whether a point is within r of the segment a-b.
export function nearSegment([px, py], [ax, ay], [bx, by], r) {
  const [dx, dy] = [bx - ax, by - ay];
  const length = dx * dx + dy * dy;
  const t = length ? Math.max(0, Math.min(1, ((px - ax) * dx + (py - ay) * dy) / length)) : 0;
  return Math.hypot(px - ax - t * dx, py - ay - t * dy) <= r;
}

// Whether a polygon painted on a canvas fills the point: by winding, so a loop over itself stays inside.
export function windsAround(points, [px, py]) {
  let turns = 0;
  for (let i = 0; i < points.length; i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[(i + 1) % points.length];
    if (ay <= py === by <= py) continue;
    if (ax + ((py - ay) / (by - ay)) * (bx - ax) > px) turns += by > ay ? 1 : -1;
  }
  return turns !== 0;
}

function inShape(shape, point) {
  if (shape.type === 'all') return true;
  if (shape.type === 'polygon') return windsAround(shape.points, point);
  if (shape.type !== 'stroke') return contains(shape, point);
  return shape.points.some((a, i) => nearSegment(point, a, shape.points[i + 1] ?? a, shape.r));
}

// The last action on a point decides.
export function isCovered(ops, point) {
  for (let i = ops.length - 1; i >= 0; i--) {
    const { shape, except, cover } = ops[i];
    if (inShape(shape, point) && !except?.some((other) => inShape(other, point))) return cover;
  }
  return false;
}

// The fog shape of a place; a pin reveals a small circle.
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
  // Whole map units: a map unit is one pixel of a background, and decimals only swell the files.
  // Equal neighbours go: a line of no length paints nothing, a single point paints its dab.
  const whole = kept.map(([x, y]) => [Math.round(x), Math.round(y)]);
  return { type: 'stroke', r, points: whole.filter(([x, y], i) => !i || x !== whole[i - 1][0] || y !== whole[i - 1][1]) };
}

// What a list of actions has actively revealed, as reveal actions. One covered again in part keeps those
// shapes as exceptions. What was simply never covered is not part of it, so applying a small patch of fog
// never uncovers the rest of a layer elsewhere.
function revealed(ops) {
  const reveals = [];
  const covered = []; // covered after the action being looked at
  for (let i = ops.length - 1; i >= 0; i--) {
    const op = ops[i];
    if (!op.cover) {
      reveals.push(covered.length ? { id: crypto.randomUUID(), cover: false, shape: op.shape, except: [...(op.except ?? []), ...covered] } : op);
    } else if (op.shape.type === 'all') break;
    else covered.push(op.shape);
  }
  return reveals.reverse();
}

const revealKey = (op) => JSON.stringify([op.shape, op.except ?? []]);

// Adds what was revealed here to the later scenes; nothing is ever covered. A layer with no fog here or
// there is left alone. Without `layerId`, every layer of the map. Returns how many scenes changed.
export function applyFog(role, { mapId, layerId }) {
  const source = currentScene(role);
  const layerIds = layerId ? [layerId] : contentOf(role, mapId).layers.map((l) => l.id);
  const reveals = new Map(layerIds.map((id) => [id, revealed(source.fog[mapId]?.[id]?.ops ?? [])]));
  const made = new Map(); // fog there + layer -> fog after, so scenes that shared one still do
  let changed = 0;
  for (const scene of role.scenes.slice(role.scenes.indexOf(source) + 1)) {
    let layers = null;
    for (const id of layerIds) {
      const there = scene.fog[mapId]?.[id];
      if (!there || !reveals.get(id).length || !scene.maps[mapId]?.layers.some((l) => l.id === id)) continue;
      const key = `${there.id}|${id}`;
      if (!made.has(key)) {
        // Already revealed there, with nothing covered since: adding it again would change nothing.
        const lastCover = there.ops.findLastIndex((op) => op.cover);
        const known = new Set(there.ops.slice(lastCover + 1).map(revealKey));
        const added = reveals.get(id).filter((op) => !known.has(revealKey(op)));
        made.set(key, added.length ? { id: crypto.randomUUID(), ops: [...there.ops, ...added] } : there);
      }
      if (made.get(key) !== there) (layers ??= { ...scene.fog[mapId] })[id] = made.get(key);
    }
    if (!layers) continue;
    setBoard(role, scene, { fog: { ...scene.fog, [mapId]: layers } });
    changed++;
  }
  return changed;
}

// The shape a tool makes from the points given to it, or null if they make none. `r` is the brush radius
// and `places` those of the working layer.
export function fogShape(tool, points, r, places) {
  if (tool === 'brush') return makeStroke(points, r);
  if (tool === 'place') {
    const place = placeAt(places, points[0]);
    return place ? shapeFromPlace(place.shape) : null;
  }
  let shape;
  if (tool === 'rect') {
    const [ax, ay] = points[0];
    const [bx, by] = points.at(-1);
    shape = { type: 'rect', x: Math.min(ax, bx), y: Math.min(ay, by), w: Math.abs(bx - ax), h: Math.abs(by - ay) };
  } else shape = { type: 'polygon', points };
  return isFogShape(shape) ? shape : null;
}
