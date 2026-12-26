// Pending tasks tied to a place of a physical map. A mission is of the whole list, not of a scene: only
// who is in its place is read from the scene on screen. `role.missions` is replaced, never mutated.
import { RoleError } from './role.js';
import { note } from './journal.js';
import { currentScene } from './timeline.js';
import { contains } from '../map/geometry.js';

const NUMBER = /^-?\d+([.,]\d+)?$/;
// As written in Spanish: dots between groups of three digits are thousands, and the comma is decimal.
const GROUPED = /^-?[1-9]\d{0,2}(\.\d{3})+(,\d+)?$/;
const same = (a) => a.trim().toLowerCase();
function toNumber(text) {
  let plain = text.trim();
  if (GROUPED.test(plain)) plain = plain.replaceAll('.', '');
  else if (!NUMBER.test(plain)) return NaN;
  return Number(plain.replace(',', '.'));
}

function setMissions(role, missions) {
  note({ k: 'missions', missions: role.missions });
  role.missions = missions;
}

function findMission(role, id) {
  const mission = role.missions.find((m) => m.id === id);
  if (!mission) throw new RoleError('La misión no existe.');
  return mission;
}

const replace = (role, old, patch) => setMissions(role, role.missions.map((m) => (m === old ? { ...old, ...patch } : m)));

// The place of a mission in one scene, with its layer; null when that scene does not have it.
function findPlace(scene, { mapId, placeId }) {
  for (const layer of scene.maps[mapId]?.layers ?? []) {
    const place = layer.places.find((p) => p.id === placeId);
    if (place) return { layer, place };
  }
  return null;
}

// Where the mission is, with the names to show: those of the scene on screen, else the latest ones any
// scene has, else those kept in the mission.
export function missionSite(role, mission) {
  const here = findPlace(currentScene(role), mission);
  let known = here;
  for (let i = role.scenes.length - 1; !known && i >= 0; i--) known = findPlace(role.scenes[i], mission);
  return {
    present: Boolean(here),
    mapName: role.maps.find((m) => m.id === mission.mapId)?.name ?? mission.mapName,
    placeName: known?.place.name ?? mission.placeName,
    layerId: here?.layer.id ?? null,
  };
}

function validRequirement({ key, op, value }) {
  const requirement = { key: (key ?? '').trim(), op: op === 'min' ? 'min' : 'equals', value: String(value ?? '').trim() };
  if (!requirement.key || !requirement.value) throw new RoleError('Cada requisito necesita una propiedad y un valor.');
  if (requirement.op === 'min' && Number.isNaN(toNumber(requirement.value))) throw new RoleError('«al menos» necesita un número.');
  return requirement;
}

// The fields a user sets. A mission may keep the place it had even when this scene does not have it.
function validFields(role, { name, description, mapId, placeId, requirements = [] }, old) {
  const trimmed = (name ?? '').trim();
  if (!trimmed) throw new RoleError('El nombre de la misión no puede estar vacío.');
  const kept = old && old.mapId === mapId && old.placeId === placeId;
  const site = findPlace(currentScene(role), { mapId, placeId });
  if (!site && !kept) throw new RoleError('Elige un lugar para la misión.');
  const map = role.maps.find((m) => m.id === mapId);
  return {
    name: trimmed,
    description: (description ?? '').trim(),
    mapId,
    placeId,
    mapName: map?.name ?? old.mapName,
    placeName: site?.place.name ?? missionSite(role, old).placeName,
    requirements: requirements.map(validRequirement),
  };
}

// The names each mission shows now, to keep them through an edit that removes their place or map.
export function missionNames(role) {
  return new Map(
    role.missions.map((m) => {
      const { mapName, placeName } = missionSite(role, m);
      return [m.id, { mapName, placeName }];
    }),
  );
}

// After an edit: a mission keeps the latest names of its place and map, those of before the edit when the
// edit took them away. `before` is what missionNames gave.
export function keepMissionNames(role, before) {
  let changed = false;
  const missions = role.missions.map((mission) => {
    const map = role.maps.find((m) => m.id === mission.mapId);
    const placed = role.scenes.some((scene) => findPlace(scene, mission));
    const known = before.get(mission.id) ?? mission;
    const mapName = map?.name ?? known.mapName;
    const placeName = placed ? missionSite(role, mission).placeName : known.placeName;
    if (mapName === mission.mapName && placeName === mission.placeName) return mission;
    changed = true;
    return { ...mission, mapName, placeName };
  });
  if (changed) setMissions(role, missions);
}

// New pending mission at a place of a map.
export function addMission(role, fields) {
  const mission = { id: crypto.randomUUID(), ...validFields(role, fields), status: 'pending', note: '', participants: [] };
  setMissions(role, [...role.missions, mission]);
  return mission;
}

// Changes a mission; nothing is recorded if it stays the same.
export function updateMission(role, id, fields) {
  const old = findMission(role, id);
  const patch = validFields(role, fields, old);
  if (Object.entries(patch).every(([key, value]) => JSON.stringify(old[key]) === JSON.stringify(value))) return;
  replace(role, old, patch);
}

// Deletes a mission.
export function deleteMission(role, id) {
  const old = findMission(role, id);
  setMissions(role, role.missions.filter((m) => m !== old));
}

// The note of a mission, kept whether it has ended or not.
export function setMissionNote(role, id, text) {
  const old = findMission(role, id);
  const trimmed = (text ?? '').trim();
  if (trimmed !== old.note) replace(role, old, { note: trimmed });
}

// Records how it ended, with the names of those there now: kept as text, so later deletions change nothing.
export function closeMission(role, id, result, text) {
  const old = findMission(role, id);
  const there = new Set(presentAt(role, old));
  const participants = role.characters.filter((c) => there.has(c.id)).map((c) => c.name);
  replace(role, old, { status: result === 'failed' ? 'failed' : 'done', note: (text ?? '').trim(), participants });
}

// Back to pending, forgetting who took part.
export function reopenMission(role, id) {
  replace(role, findMission(role, id), { status: 'pending', participants: [] });
}

// The characters standing inside the place, on its layer, in the order of the list.
export function presentAt(role, mission) {
  const scene = currentScene(role);
  const site = findPlace(scene, mission);
  if (!site) return [];
  const inside = (at) => at.mapId === mission.mapId && at.layerId === site.layer.id && contains(site.place.shape, [at.x, at.y]);
  const there = new Set(Object.keys(scene.spots).filter((id) => inside(scene.spots[id])));
  for (const group of scene.groups) if (inside(group)) for (const id of group.members) there.add(id);
  return role.characters.filter((c) => there.has(c.id)).map((c) => c.id);
}

// Whether two texts are the same number. Beyond the safe integers different digits give one number.
function sameNumber(a, b) {
  const n = toNumber(a);
  return n === toNumber(b) && Math.abs(n) <= Number.MAX_SAFE_INTEGER;
}

// Whether a character (see withAttributes) has a property that satisfies the requirement ("min" or equal). Equal means the same
// text, or the same number however it is written.
export function meets(character, { key, op, value }) {
  const satisfies = (held) =>
    op === 'min' ? toNumber(held) >= toNumber(value) : same(held) === same(value) || sameNumber(held, value);
  return character.properties.some((p) => same(p.key) === same(key) && satisfies(p.value));
}

// Whether the list still has an attribute or a property with that name.
export const isKnownKey = (role, key) => propertyKeys(role).some((known) => same(known) === same(key));

// The names a requirement can ask for: the attributes, then the properties used in the list, each once, as
// first written.
export function propertyKeys(role) {
  const keys = new Map(role.attributes.map(({ name }) => [same(name), name]));
  for (const character of role.characters) {
    for (const { key } of character.properties) if (key.trim() && !keys.has(same(key))) keys.set(same(key), key.trim());
  }
  return [...keys.values()];
}
