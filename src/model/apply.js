// "Aplicar a las escenas siguientes": what applying the map on screen to the later scenes would change,
// and doing it. A plan is a list of changes; only those passed to applyChanges are made, so whoever asks
// the user decides. Characters and groups are never moved.
import { setContent } from './maps.js';
import { placedOn } from './placement.js';
import { currentScene, unplaceWhere } from './timeline.js';

const EMPTY = { id: null, layers: [], deleted: [] };

const later = (role) => role.scenes.slice(role.scenes.indexOf(currentScene(role)) + 1);

const sameShape = (a, b) => Object.keys(a).length === Object.keys(b).length && Object.keys(a).every((k) => JSON.stringify(a[k]) === JSON.stringify(b[k]));
const samePlace = (a, b) => a.name === b.name && a.color === b.color && sameShape(a.shape, b.shape);
const sameLayer = (a, b) => a.name === b.name && a.imageId === b.imageId;

// Marks and drawings are compared by what they show, never by id. No offset is an offset of 0.
const sameMark = (a, b) => {
  if (a === b) return true;
  const keys = new Set([...Object.keys(a), ...Object.keys(b)]);
  keys.delete('id');
  const value = (mark, key) => (key === 'shape' ? mark.shape : JSON.stringify(mark[key] ?? (key === 'dx' || key === 'dy' ? 0 : null)));
  return [...keys].every((k) => (k === 'shape' ? a.shape && b.shape && sameShape(a.shape, b.shape) : value(a, k) === value(b, k)));
};
// Nothing to see: never drawn, or cleared.
const blank = (drawing) => !drawing || (drawing.fill === null && !drawing.marks.length);
const sameDrawing = (a, b) => {
  if (blank(a) || blank(b)) return blank(a) && blank(b);
  if (a.id === b.id) return true;
  return a.fill === b.fill && a.marks.length === b.marks.length && a.marks.every((mark, i) => sameMark(mark, b.marks[i]));
};

// `target` is { mapId } for the whole map, with layerId for one layer, with placeId too for one place.
export function planApply(role, { mapId, layerId, placeId }) {
  const source = currentScene(role).maps[mapId];
  const layers = layerId ? source.layers.filter((l) => l.id === layerId) : source.layers;
  const changes = [];
  for (const scene of later(role)) {
    const content = scene.maps[mapId] ?? EMPTY;
    const change = (element, item, layer, kind, placed = 0) =>
      changes.push({ sceneId: scene.id, element, id: item.id, layerId: layer, name: item.name, kind, ask: kind !== 'add', placed });
    const missing = (element, item, layer) => change(element, item, layer, content.deleted.includes(item.id) ? 'restore' : 'add');

    for (const layer of layers) {
      const there = content.layers.find((l) => l.id === layer.id);
      const places = placeId ? layer.places.filter((p) => p.id === placeId) : layer.places;
      if (!there) {
        missing('layer', layer, layer.id);
        // A whole layer brings its places; a single place is added to the layer just created.
        if (placeId) for (const place of places) missing('place', place, layer.id);
        continue;
      }
      if (!placeId && !sameLayer(layer, there)) change('layer', layer, layer.id, 'overwrite');
      // One change for the whole drawing. A scene that never had one gets it unasked; a cleared one is asked about.
      if (!placeId && !sameDrawing(layer.drawing, there.drawing)) {
        change('drawing', layer, layer.id, !there.drawing ? 'add' : blank(layer.drawing) ? 'delete' : 'overwrite');
      }
      for (const place of places) {
        const old = there.places.find((p) => p.id === place.id);
        if (!old) missing('place', place, layer.id);
        else if (!samePlace(place, old)) change('place', place, layer.id, 'overwrite');
      }
      if (placeId) continue;
      for (const old of there.places) {
        if (!layer.places.some((p) => p.id === old.id)) change('place', old, layer.id, 'delete');
      }
    }
    if (layerId) continue;
    for (const extra of content.layers) {
      if (!source.layers.some((l) => l.id === extra.id)) change('layer', extra, extra.id, 'delete', placedOn(role, scene.id, mapId, extra.id));
    }
  }
  return changes;
}

// For "Borrar también en las escenas siguientes": call it before the place is removed from this one.
export function planPlaceDeletion(role, { mapId, layerId, placeId }) {
  const place = currentScene(role).maps[mapId].layers.find((l) => l.id === layerId).places.find((p) => p.id === placeId);
  return later(role).flatMap((scene) => {
    const old = scene.maps[mapId]?.layers.find((l) => l.id === layerId)?.places.find((p) => p.id === placeId);
    if (!old) return [];
    return [{ sceneId: scene.id, element: 'place', id: placeId, layerId, name: old.name, kind: 'delete', ask: !samePlace(place, old), placed: 0 }];
  });
}

// A missing layer goes after the nearest layer below it that the scene has.
function insertLayer(layers, layer, order) {
  const below = order.slice(0, order.findIndex((l) => l.id === layer.id)).map((l) => l.id);
  const at = layers.findLastIndex((l) => below.includes(l.id)) + 1;
  return layers.toSpliced(at, 0, layer);
}

// The content of one map of one scene with its changes made. `source` is that map in the scene on screen.
function changed(content, source, changes, onlyPlace) {
  let { layers } = content;
  const deleted = new Set(content.deleted);
  const editPlaces = (layerId, edit) => (layers = layers.map((l) => (l.id === layerId ? { ...l, places: edit(l.places) } : l)));
  for (const { element, id, layerId, kind } of changes) {
    const layer = source.layers.find((l) => l.id === layerId);
    if (element === 'drawing') {
      // Removing one leaves it cleared, so that a later apply asks before drawing again.
      const drawing = layer.drawing ?? { id: crypto.randomUUID(), fill: null, marks: [] };
      layers = layers.map((l) => (l.id === id ? { ...l, drawing } : l));
    } else if (element === 'layer') {
      if (kind === 'delete') {
        if (layers.length === 1) continue; // a map always has a layer
        layers = layers.filter((l) => l.id !== id);
        deleted.add(id);
        continue;
      }
      deleted.delete(id);
      if (kind === 'overwrite') layers = layers.map((l) => (l.id === id ? { ...l, name: layer.name, imageId: layer.imageId } : l));
      else if (onlyPlace) layers = insertLayer(layers, { id, name: layer.name, imageId: null, places: [] }, source.layers);
      else {
        for (const place of layer.places) deleted.delete(place.id);
        layers = insertLayer(layers, layer, source.layers);
      }
    } else if (kind === 'delete') {
      editPlaces(layerId, (places) => places.filter((p) => p.id !== id));
      deleted.add(id);
    } else {
      if (!layers.some((l) => l.id === layerId)) continue; // its layer was not wanted
      const place = layer.places.find((p) => p.id === id);
      deleted.delete(id);
      editPlaces(layerId, (places) => (places.some((p) => p.id === id) ? places.map((p) => (p.id === id ? place : p)) : [...places, place]));
    }
  }
  return { id: crypto.randomUUID(), layers, deleted: [...deleted] };
}

// Writes the chosen changes of a place, layer or map into the later scenes, as one edit.
export function applyChanges(role, { mapId, placeId }, changes) {
  // A deletion may run after the place is gone from the scene on screen: it needs nothing from there.
  const source = currentScene(role).maps[mapId];
  const byScene = Map.groupBy(changes, (c) => c.sceneId);
  const made = new Map(); // scenes that shared a content and get the same changes keep sharing one
  for (const scene of later(role)) {
    const own = byScene.get(scene.id);
    if (!own) continue;
    const old = scene.maps[mapId] ?? EMPTY;
    const key = `${old.id}|${own.map((c) => `${c.element}:${c.kind}:${c.id}`).join()}`;
    if (!made.has(key)) made.set(key, changed(old, source, own, Boolean(placeId)));
    const next = made.get(key);
    const gone = old.layers.filter((l) => !next.layers.some((n) => n.id === l.id)).map((l) => l.id);
    setContent(role, scene.id, mapId, next);
    if (gone.length) unplaceWhere(role, scene, (at) => at.mapId === mapId && gone.includes(at.layerId));
  }
}

// The changes to make: those that need no question and those accepted. `answer(change)` gives
// { choice: 'yes' | 'no' | 'cancel', rest }; `rest` repeats it for the same kind only, never for a change
// that leaves characters unplaced: that one is always asked. Null if cancelled.
export async function decide(changes, answer) {
  const accepted = [];
  const forKind = new Map();
  const refused = new Set(); // "scene|layer" not recovered: nothing to ask about its places
  for (const change of changes) {
    const at = `${change.sceneId}|${change.layerId}`;
    if (change.element === 'place' && refused.has(at)) continue;
    // "The rest" said of places and layers never decides about drawings, nor the other way round.
    const kind = change.element === 'drawing' ? `drawing:${change.kind}` : change.kind;
    let choice = !change.ask ? 'yes' : change.placed ? undefined : forKind.get(kind);
    if (!choice) {
      const given = await answer(change);
      if (given.choice === 'cancel') return null;
      choice = given.choice;
      if (given.rest) forKind.set(kind, choice);
    }
    if (choice === 'yes') accepted.push(change);
    else if (change.element === 'layer' && change.kind === 'restore') refused.add(at);
  }
  return accepted;
}
