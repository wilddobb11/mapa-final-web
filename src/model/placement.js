// Where characters and groups stand on the maps of the scene on screen. A character has a spot, is a
// member of one group, or is on no map. `spots` and `groups` are replaced, never mutated.
import { RoleError } from './role.js';
import { currentScene, setBoard, withoutCharacter } from './timeline.js';
import { contentOf } from './maps.js';
import { CELL, MAX_COORDINATE, innerPoint, isCoordinate, placeAt, placeCells } from '../map/geometry.js';

// Closer than this, a cell counts as taken.
const TAKEN_DISTANCE = CELL * 0.8;

function checkCharacter(role, id) {
  if (!role.characters.some((c) => c.id === id)) throw new RoleError('El personaje no existe.');
}

function findLayer(role, mapId, layerId) {
  const layer = contentOf(role, mapId).layers.find((l) => l.id === layerId);
  if (!layer) throw new RoleError('La capa no existe.');
  return layer;
}

function findGroup(role, groupId) {
  const group = role.groups.find((g) => g.id === groupId);
  if (!group) throw new RoleError('El grupo no existe.');
  return group;
}

function validName(name) {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  if (!trimmed) throw new RoleError('El nombre del grupo no puede estar vacío.');
  return trimmed;
}

const set = (role, patch) => setBoard(role, currentScene(role), patch);

// Where something dropped at x, y ends up: the first free cell of the zone there, if any. `others`
// are the spots and groups already on that layer.
function dropPoint(layer, others, x, y) {
  if (!isCoordinate(x) || !isCoordinate(y)) throw new RoleError('La posición no es válida.');
  const place = placeAt(layer.places, [x, y]);
  const free = place && placeCells(layer.places, place).find(([cx, cy]) => others.every((o) => Math.hypot(o.x - cx, o.y - cy) >= TAKEN_DISTANCE));
  return free ? { x: free[0], y: free[1] } : { x, y };
}

function othersOn(role, mapId, layerId, exceptId) {
  const on = (x) => x.mapId === mapId && x.layerId === layerId;
  const spots = Object.entries(role.spots).filter(([id, spot]) => id !== exceptId && on(spot));
  return [...spots.map(([, spot]) => spot), ...role.groups.filter((g) => g.id !== exceptId && on(g))];
}

// Puts a character at a point of a layer, moved aside from others standing there.
export function placeCharacter(role, id, { mapId, layerId, x, y }) {
  checkCharacter(role, id);
  const layer = findLayer(role, mapId, layerId);
  const point = dropPoint(layer, othersOn(role, mapId, layerId, id), x, y);
  const spot = currentScene(role).spots[id];
  if (spot?.mapId === mapId && spot.layerId === layerId && spot.x === point.x && spot.y === point.y) return;
  const { spots, groups } = withoutCharacter(currentScene(role), id);
  set(role, { spots: { ...spots, [id]: { mapId, layerId, ...point } }, groups });
}

// A point that belongs to the chosen place and not to a smaller one inside it; without one, x, y.
export function pointIn(role, { mapId, layerId, placeId, x, y }) {
  if (!placeId) return { x, y };
  const { places } = findLayer(role, mapId, layerId);
  const place = places.find((p) => p.id === placeId);
  if (!place) throw new RoleError('El lugar no existe.');
  const [cx, cy] = placeCells(places, place)[0] ?? innerPoint(places, place);
  return { x: cx, y: cy };
}

// Places a character inside a chosen place; without one, at x, y.
export function placeInto(role, id, target) {
  placeCharacter(role, id, { mapId: target.mapId, layerId: target.layerId, ...pointIn(role, target) });
}

// Takes a character off the maps of the scene on screen.
export function unplaceCharacter(role, id) {
  set(role, withoutCharacter(currentScene(role), id));
}

const standing = (role, id) => role.spots[id] ?? role.groups.find((g) => g.members.includes(id)) ?? null;

// Where a character stands (map, layer, place), alone or in a group; null if nowhere.
export function locationOf(role, id) {
  const at = standing(role, id);
  if (!at) return null;
  const { mapId, layerId } = at;
  return { mapId, layerId, place: placeAt(findLayer(role, mapId, layerId).places, [at.x, at.y]) };
}

// Place id -> ids of the characters whose spot is in it (the innermost place only).
export function zoneOccupants(role, mapId, layerId) {
  const { places } = findLayer(role, mapId, layerId);
  const occupants = new Map();
  for (const [id, spot] of Object.entries(role.spots)) {
    if (spot.mapId !== mapId || spot.layerId !== layerId) continue;
    const place = placeAt(places, [spot.x, spot.y]);
    if (!place) continue;
    if (!occupants.has(place.id)) occupants.set(place.id, []);
    occupants.get(place.id).push(id);
  }
  return occupants;
}

// New group where the character stands.
export function createGroup(role, name, characterId) {
  checkCharacter(role, characterId);
  const at = standing(role, characterId);
  if (!at) throw new RoleError('El personaje no está en ningún mapa.');
  const { mapId, layerId, x, y } = at;
  const group = { id: crypto.randomUUID(), name: validName(name), mapId, layerId, x, y, members: [characterId] };
  const { spots, groups } = withoutCharacter(currentScene(role), characterId);
  set(role, { spots, groups: [...groups, group] });
  return group;
}

// Adds a character to a group, taking it from wherever it was.
export function addToGroup(role, groupId, characterId) {
  checkCharacter(role, characterId);
  if (findGroup(role, groupId).members.includes(characterId)) return;
  const { spots, groups } = withoutCharacter(currentScene(role), characterId);
  set(role, { spots, groups: groups.map((g) => (g.id === groupId ? { ...g, members: [...g.members, characterId] } : g)) });
}

// The member stays beside the group; a group left empty disappears.
export function removeFromGroup(role, groupId, characterId) {
  const group = findGroup(role, groupId);
  if (!group.members.includes(characterId)) return;
  const { mapId, layerId, x, y } = group;
  const { spots, groups } = withoutCharacter(currentScene(role), characterId);
  // The first place to the right with nobody on it.
  const others = othersOn(role, mapId, layerId, characterId);
  let beside = Math.min(x + CELL, MAX_COORDINATE);
  while (beside < MAX_COORDINATE && others.some((o) => Math.hypot(o.x - beside, o.y - y) < TAKEN_DISTANCE)) beside = Math.min(beside + CELL, MAX_COORDINATE);
  set(role, { spots: { ...spots, [characterId]: { mapId, layerId, x: beside, y } }, groups });
}

function replaceGroup(role, groupId, patch) {
  const old = findGroup(role, groupId);
  if (Object.entries(patch).every(([key, value]) => old[key] === value)) return;
  set(role, { groups: role.groups.map((g) => (g.id === groupId ? { ...g, ...patch } : g)) });
}

// Moves a group within its map.
export function moveGroup(role, groupId, { layerId, x, y }) {
  const group = findGroup(role, groupId);
  const layer = findLayer(role, group.mapId, layerId);
  replaceGroup(role, groupId, { layerId, ...dropPoint(layer, othersOn(role, group.mapId, layerId, groupId), x, y) });
}

// Renames a group.
export function renameGroup(role, groupId, name) {
  findGroup(role, groupId);
  replaceGroup(role, groupId, { name: validName(name) });
}

// Characters standing on a map, or on one of its layers, in a scene.
export function placedOn(role, sceneId, mapId, layerId) {
  const scene = role.scenes.find((s) => s.id === sceneId);
  const on = (x) => x.mapId === mapId && (layerId === undefined || x.layerId === layerId);
  const grouped = scene.groups.filter(on).reduce((sum, g) => sum + g.members.length, 0);
  return Object.values(scene.spots).filter(on).length + grouped;
}

// How many characters stand on a map in any scene, each counted once: what deleting it would leave unplaced.
export function standingOn(role, mapId) {
  const ids = new Set();
  for (const scene of role.scenes) {
    for (const [id, spot] of Object.entries(scene.spots)) if (spot.mapId === mapId) ids.add(id);
    for (const group of scene.groups) if (group.mapId === mapId) for (const id of group.members) ids.add(id);
  }
  return ids.size;
}

// "Oculto para jugadores", per scene: the character itself, or one of its statuses.
export function isSecret(role, characterId, statusId) {
  const marks = role.secrets[characterId];
  return statusId === undefined ? Boolean(marks?.self) : Boolean(marks?.statuses?.includes(statusId));
}

// Sets or clears "hidden from players" on a character, or on one of its statuses when statusId is given.
export function setSecret(role, characterId, on, statusId) {
  checkCharacter(role, characterId);
  if (isSecret(role, characterId, statusId) === on) return;
  const marks = { ...role.secrets[characterId] };
  if (statusId === undefined) marks.self = on;
  else marks.statuses = on ? [...(marks.statuses ?? []), statusId] : marks.statuses.filter((id) => id !== statusId);
  if (!marks.self) delete marks.self;
  if (!marks.statuses?.length) delete marks.statuses;
  const secrets = { ...role.secrets, [characterId]: marks };
  if (!Object.keys(marks).length) delete secrets[characterId];
  set(role, { secrets });
}
