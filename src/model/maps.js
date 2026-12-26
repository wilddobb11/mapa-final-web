// Physical maps. The list of maps is common to the role; what is in a map belongs to each scene.
// A scene's content of a map is never mutated, only replaced (with a new id), so scenes share it safely.
import { RoleError, normalizeColor } from './role.js';
import { currentScene, setBoard, unplaceWhere } from './timeline.js';
import { note } from './journal.js';
import { isValidShape } from '../map/geometry.js';

const DEFAULT_COLOR = '#777777';
// A layer's opacity goes from here to 1; hiding it is something else. A layer of an older build that was
// "Atenuada" is read at FADED_OPACITY.
export const MIN_OPACITY = 0.1;
export const FADED_OPACITY = 0.35;
// All the backgrounds a list saves. Beyond this the file could pass the browser's limit for one text.
const IMAGE_BUDGET = 300 * 1024 * 1024;
const emptyView = () => ({ activeLayerId: null, layers: {}, opacity: {}, hidden: [], showAll: false, always: [] });

function validName(name, what) {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  if (!trimmed) throw new RoleError(`El nombre ${what} no puede estar vacío.`);
  return trimmed;
}

function findMap(role, mapId) {
  const map = role.maps.find((m) => m.id === mapId);
  if (!map) throw new RoleError('El mapa no existe.');
  return map;
}

function findById(list, id, message) {
  const item = list.find((x) => x.id === id);
  if (!item) throw new RoleError(message);
  return item;
}

const findLayer = (content, layerId) => findById(content.layers, layerId, 'La capa no existe.');

function setMaps(role, maps) {
  note({ k: 'mapList', maps: role.maps });
  role.maps = maps;
}

// Puts `content` as a map of one scene; undefined removes it.
export function setContent(role, sceneId, mapId, content) {
  const scene = findById(role.scenes, sceneId, 'La escena no existe.');
  const maps = { ...scene.maps };
  if (content) maps[mapId] = content;
  else delete maps[mapId];
  setBoard(role, scene, { maps });
}

// The content (layers, places) of a map in the scene on screen.
export function contentOf(role, mapId) {
  const content = currentScene(role).maps[mapId];
  if (!content) throw new RoleError('El mapa no existe.');
  return content;
}

// Replaces the content of a map in the scene on screen with what `change` returns over the old one.
function edit(role, mapId, change) {
  const old = contentOf(role, mapId);
  const patch = change(old);
  if (Object.entries(patch).every(([key, value]) => JSON.stringify(value) === JSON.stringify(old[key]))) return;
  setContent(role, role.sceneId, mapId, { ...old, ...patch, id: crypto.randomUUID() });
}

function editLayer(role, mapId, layerId, change) {
  edit(role, mapId, (content) => {
    const layer = findLayer(content, layerId);
    return { layers: content.layers.map((l) => (l === layer ? { ...l, ...change(l) } : l)) };
  });
}

// Puts a changed layer in the scene on screen, without comparing what is in it: for drawings, which are
// only replaced when they change and may be long.
export function putLayer(role, mapId, layer) {
  const old = contentOf(role, mapId);
  const layers = old.layers.map((l) => (l.id === layer.id ? layer : l));
  setContent(role, role.sceneId, mapId, { ...old, layers, id: crypto.randomUUID() });
}

const newLayer = (name) => ({ id: crypto.randomUUID(), name, imageId: null, places: [] });

// New map with one layer, added to every scene.
export function addMap(role, name) {
  const map = { id: crypto.randomUUID(), name: validName(name, 'del mapa') };
  setMaps(role, [...role.maps, map]);
  const content = { id: crypto.randomUUID(), layers: [newLayer('Capa 1')], deleted: [] };
  for (const scene of role.scenes) setContent(role, scene.id, map.id, content);
  return map;
}

// Renames a map, in all scenes (the name is not per scene).
export function renameMap(role, mapId, name) {
  const map = findMap(role, mapId);
  const renamed = { ...map, name: validName(name, 'del mapa') };
  if (renamed.name === map.name) return;
  setMaps(role, role.maps.map((m) => (m === map ? renamed : m)));
}

// Deletes a map from every scene and takes its characters off it.
export function deleteMap(role, mapId) {
  findMap(role, mapId);
  setMaps(role, role.maps.filter((m) => m.id !== mapId));
  for (const scene of role.scenes) {
    setContent(role, scene.id, mapId, undefined);
    unplaceWhere(role, scene, (at) => at.mapId === mapId);
    if (scene.fog[mapId]) {
      const { [mapId]: gone, ...fog } = scene.fog;
      setBoard(role, scene, { fog });
    }
  }
}

// Changes the position of a map in the list.
export function moveMap(role, mapId, toIndex) {
  const map = findMap(role, mapId);
  const rest = role.maps.filter((m) => m !== map);
  const maps = rest.toSpliced(Math.max(0, Math.min(toIndex, rest.length)), 0, map);
  if (maps.some((m, i) => m !== role.maps[i])) setMaps(role, maps);
}

// New layer in a map, in the scene on screen.
export function addLayer(role, mapId, name) {
  const layer = newLayer(validName(name, 'de la capa'));
  edit(role, mapId, (content) => ({ layers: [...content.layers, layer] }));
  return layer;
}

// Renames a layer in the scene on screen.
export function renameLayer(role, mapId, layerId, name) {
  const valid = validName(name, 'de la capa');
  editLayer(role, mapId, layerId, () => ({ name: valid }));
}

// Reorders a layer within its map.
export function moveLayer(role, mapId, layerId, toIndex) {
  edit(role, mapId, (content) => {
    const layer = findLayer(content, layerId);
    const rest = content.layers.filter((l) => l !== layer);
    return { layers: rest.toSpliced(Math.max(0, Math.min(toIndex, rest.length)), 0, layer) };
  });
}

// Deletes a layer; a map keeps at least one.
export function deleteLayer(role, mapId, layerId) {
  edit(role, mapId, (content) => {
    findLayer(content, layerId);
    if (content.layers.length === 1) throw new RoleError('No se puede borrar la única capa del mapa.');
    return { layers: content.layers.filter((l) => l.id !== layerId), deleted: [...content.deleted, layerId] };
  });
  unplaceWhere(role, currentScene(role), (at) => at.mapId === mapId && at.layerId === layerId);
}

// Images are immutable and kept once per role; layers refer to them. Unused ones are not saved.
export function addImage(role, { dataUrl, width, height }) {
  const id = crypto.randomUUID();
  role.images[id] = { dataUrl, width, height };
  return id;
}

// Sets or removes (null) the background image of a layer, within the size limit per list.
export function setBackground(role, mapId, layerId, imageId) {
  if (imageId !== null && !role.images[imageId]) throw new RoleError('La imagen no existe.');
  editLayer(role, mapId, layerId, () => ({ imageId }));
  // Checked after the change, so replacing a background counts the old one only if a scene still uses it.
  if (imageId !== null && usedImageSize(role) > IMAGE_BUDGET) {
    throw new RoleError('Los fondos de la lista superan los 300 MB. Quita alguno o usa imágenes más ligeras.');
  }
}

// Size of the images that some scene uses, which are the ones a file holds.
function usedImageSize(role) {
  const ids = new Set(role.scenes.flatMap((s) => Object.values(s.maps).flatMap((c) => c.layers.map((l) => l.imageId))));
  ids.delete(null);
  return [...ids].reduce((sum, id) => sum + role.images[id].dataUrl.length, 0);
}

// The layer being worked on: the one chosen in the view, or the first.
export function activeLayerOf(role, mapId) {
  const { layers } = contentOf(role, mapId);
  return layers.find((l) => l.id === role.mapViews[mapId]?.activeLayerId) ?? layers[0];
}

function validPlace({ name, color, shape, secret }) {
  if (!isValidShape(shape)) throw new RoleError('La forma del lugar no es válida.');
  const place = { name: validName(name, 'del lugar'), color: normalizeColor(color) ?? DEFAULT_COLOR, shape: structuredClone(shape) };
  return secret ? { ...place, secret: true } : place; // "Oculto para jugadores"
}

// New place in a layer of the scene on screen.
export function addPlace(role, mapId, layerId, fields) {
  const place = { id: crypto.randomUUID(), ...validPlace(fields) };
  editLayer(role, mapId, layerId, (layer) => ({ places: [...layer.places, place] }));
  return place;
}

const findPlace = (layer, placeId) => findById(layer.places, placeId, 'El lugar no existe.');

// Patches a place; an invalid color is ignored.
export function updatePlace(role, mapId, layerId, placeId, patch) {
  editLayer(role, mapId, layerId, (layer) => {
    const old = findPlace(layer, placeId);
    const color = normalizeColor(patch.color) ?? old.color; // one that is not a color changes nothing
    const place = { id: placeId, ...validPlace({ ...old, ...patch, color }) };
    return { places: layer.places.map((p) => (p === old ? place : p)) };
  });
}

// Removes a place from a layer.
export function removePlace(role, mapId, layerId, placeId) {
  edit(role, mapId, (content) => {
    const layer = findLayer(content, layerId);
    findPlace(layer, placeId);
    const without = { ...layer, places: layer.places.filter((p) => p.id !== placeId) };
    return { layers: content.layers.map((l) => (l === layer ? without : l)), deleted: [...content.deleted, placeId] };
  });
}

// How a map is looked at: kept with the role, not part of the undo history.
export function setMapView(role, mapId, patch) {
  role.mapViews = { ...role.mapViews, [mapId]: { ...emptyView(), ...role.mapViews[mapId], ...patch } };
}
