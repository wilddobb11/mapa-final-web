// The scenes of a role. Each scene owns its relations table and statuses; `role.relations` and
// `role.statuses` are the very objects of the scene on screen (`role.sceneId`), so the rest of the app
// reads a role as before. Scenes with the same `tableId` share one table until one of them writes to it.
import { FADED_OPACITY } from './maps.js';
import { RoleError } from './role.js';
import { note } from './journal.js';

export const DEAD_ID = 'muerto';

// How many times each relations table has been written in place, so storage can tell which ones changed.
const stamps = new WeakMap();
export const touch = (table) => stamps.set(table, stampOf(table) + 1);
export const stampOf = (table) => stamps.get(table) ?? 0;

const deadStatus = () => ({ id: DEAD_ID, name: 'Muerto', color: '#777777', symbol: '✝' });

// `maps` (map id -> content), `spots`, `groups`, `fog` (map id -> layer id -> fog) and `secrets` (character
// id -> what players do not see) are never mutated, only replaced.
export const makeScene = (name, label, tableId, relations, statuses, maps = {}, spots = {}, groups = [], fog = {}, secrets = {}) => ({
  id: crypto.randomUUID(),
  name,
  label,
  tableId,
  relations,
  statuses,
  maps,
  spots,
  groups,
  fog,
  secrets,
});

export const currentScene = (role) => role.scenes.find((s) => s.id === role.sceneId);

function findScene(role, id) {
  const scene = role.scenes.find((s) => s.id === id);
  if (!scene) throw new RoleError('La escena no existe.');
  return scene;
}

// The spots and groups of a scene without a character; a group left empty disappears. The same objects
// come back when the character was in neither.
export function withoutCharacter(scene, id) {
  let { spots, groups } = scene;
  if (spots[id]) {
    spots = { ...spots };
    delete spots[id];
  }
  if (groups.some((g) => g.members.includes(id))) {
    groups = groups.map((g) => ({ ...g, members: g.members.filter((m) => m !== id) })).filter((g) => g.members.length > 0);
  }
  return { spots, groups };
}

// Takes off the maps of a scene every spot and group that `test` matches.
export function unplaceWhere(role, scene, test) {
  const spots = Object.fromEntries(Object.entries(scene.spots).filter(([, spot]) => !test(spot)));
  const groups = scene.groups.filter((g) => !test(g));
  if (Object.keys(spots).length === Object.keys(scene.spots).length && groups.length === scene.groups.length) return;
  setBoard(role, scene, { spots, groups });
}

// Changes the scene on screen. Not recorded: looking is not editing.
export function showScene(role, id) {
  const scene = findScene(role, id);
  role.sceneId = scene.id;
  role.relations = scene.relations;
  role.statuses = scene.statuses;
  showBoard(role, scene);
}

// `role.spots`, `role.groups`, `role.fog` and `role.secrets` are those of the scene on screen.
export function showBoard(role, scene) {
  role.spots = scene.spots;
  role.groups = scene.groups;
  role.fog = scene.fog;
  role.secrets = scene.secrets;
}

// Replaces the map data of a scene; one journal entry undoes it.
export function setBoard(role, scene, patch) {
  const { maps, spots, groups, fog, secrets } = scene;
  note({ k: 'board', scene, prev: { maps, spots, groups, fog, secrets } });
  Object.assign(scene, patch);
  if (role.sceneId === scene.id) showBoard(role, scene);
}

// Before a write: gives the scene on screen its own table if another scene still uses the same one.
export function ownTable(role) {
  const scene = currentScene(role);
  if (!role.scenes.some((s) => s !== scene && s.tableId === scene.tableId)) return;
  note({ k: 'own', sceneId: scene.id, tableId: scene.tableId, relations: scene.relations });
  restoreTable(role, scene.id, crypto.randomUUID(), { ...scene.relations });
}

export function restoreTable(role, sceneId, tableId, relations) {
  const scene = findScene(role, sceneId);
  scene.tableId = tableId;
  scene.relations = relations;
  if (role.sceneId === sceneId) role.relations = relations;
}

// Gives a role without scenes (a new one, or one stored before timelines) its first scene.
export function ensureTimeline(role) {
  role.statusDefs ??= [deadStatus()];
  role.attributes ??= [];
  role.maps ??= [];
  role.missions ??= [];
  role.images ??= {};
  role.mapViews ??= {};
  // Views stored when a layer could only be shown, "faded" or hidden.
  for (const view of Object.values(role.mapViews)) {
    view.opacity ??= {};
    for (const [layerId, state] of Object.entries(view.layers ?? {})) {
      if (state !== 'faded') continue;
      view.opacity[layerId] = FADED_OPACITY;
      delete view.layers[layerId];
    }
  }
  if (!role.scenes?.length) {
    const scene = makeScene('Escena 1', '', crypto.randomUUID(), role.relations ?? {}, {});
    role.scenes = [scene];
    showScene(role, scene.id);
  }
  // Scenes stored before maps existed.
  for (const scene of role.scenes) {
    scene.maps ??= {};
    scene.spots ??= {};
    scene.groups ??= [];
    scene.fog ??= {};
    scene.secrets ??= {};
  }
  const shown = currentScene(role);
  if (shown) showBoard(role, shown);
  return role;
}

// Scene actions replace the list and the changed scene objects, never mutate them, so one journal
// entry with the previous list undoes any of them.
function setScenes(role, scenes, showId) {
  note({ k: 'scenes', scenes: role.scenes, sceneId: role.sceneId });
  role.scenes = scenes;
  showScene(role, showId);
}

// A copy of `source` placed at `index` and shown. The table is shared until either one writes to it;
// status lists are replaced, never mutated, so a shallow copy of the statuses is enough.
function insertCopy(role, source, index, name, label) {
  const scene = makeScene(name, label, source.tableId, source.relations, { ...source.statuses }, source.maps, source.spots, source.groups, source.fog, source.secrets);
  setScenes(role, role.scenes.toSpliced(index, 0, scene), scene.id);
  return scene;
}

// "Nueva": the story goes on from the last scene.
export function newScene(role) {
  const count = role.scenes.length;
  return insertCopy(role, role.scenes[count - 1], count, `Escena ${count + 1}`, '');
}

// "Duplicar": a moment in between, right after the copied scene.
export function duplicateScene(role, id) {
  const source = findScene(role, id);
  return insertCopy(role, source, role.scenes.indexOf(source) + 1, `${source.name} (copia)`, source.label);
}

// Reorders a scene.
export function moveScene(role, id, toIndex) {
  const scene = findScene(role, id);
  const rest = role.scenes.filter((s) => s !== scene);
  const index = Math.max(0, Math.min(toIndex, rest.length));
  setScenes(role, rest.toSpliced(index, 0, scene), role.sceneId);
}

// Deletes a scene; a role keeps at least one.
export function deleteScene(role, id) {
  const scene = findScene(role, id);
  if (role.scenes.length === 1) throw new RoleError('No se puede borrar la única escena.');
  const index = role.scenes.indexOf(scene);
  const rest = role.scenes.filter((s) => s !== scene);
  const shown = role.sceneId === id ? rest[Math.max(0, index - 1)].id : role.sceneId;
  setScenes(role, rest, shown);
}

// Name and optional label of a scene.
export function renameScene(role, id, { name, label }) {
  const scene = findScene(role, id);
  const trimmed = typeof name === 'string' ? name.trim() : '';
  if (!trimmed) throw new RoleError('El nombre de la escena no puede estar vacío.');
  const renamed = { ...scene, name: trimmed, label: (label ?? '').trim() };
  setScenes(role, role.scenes.map((s) => (s === scene ? renamed : s)), role.sceneId);
}
