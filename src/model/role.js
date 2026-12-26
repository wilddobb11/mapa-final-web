// A role (one list): characters, the relations between them, positions and statuses.
// All edits go through here (and the sibling model files) so undo can record them.

import { note } from './journal.js';
import { ensureTimeline, ownTable, touch, setBoard, withoutCharacter, DEAD_ID } from './timeline.js';

export const MIN_VALUE = -10;
export const MAX_VALUE = 10;

export const DEFAULT_COLORS = ['#e76f51', '#f4a261', '#e9c46a', '#2a9d8f', '#4a90d9', '#9b72cf', '#d66ba0', '#6a994e'];

// "#abc" or "#AABBCC" to "#aabbcc"; null when it is not a color.
export function normalizeColor(color) {
  if (typeof color !== 'string') return null;
  const m = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.exec(color);
  if (!m) return null;
  const hex = m[1].toLowerCase();
  return hex.length === 3 ? `#${[...hex].map((c) => c + c).join('')}` : `#${hex}`;
}

// An edit that is not allowed; its message is shown to the user.
export class RoleError extends Error {
  constructor(message) {
    super(message);
    this.name = 'RoleError';
  }
}

// New empty role with its first scene.
export function createRole(name) {
  return ensureTimeline({ id: crypto.randomUUID(), name, characters: [], relations: {}, positions: {} });
}

function findCharacter(role, id) {
  const character = role.characters.find((c) => c.id === id);
  if (!character) throw new RoleError('El personaje no existe.');
  return character;
}

function validName(role, name, ignoreId) {
  const trimmed = typeof name === 'string' ? name.trim() : '';
  if (!trimmed) throw new RoleError('El nombre no puede estar vacío.');
  const key = trimmed.toLowerCase();
  if (role.characters.some((c) => c.id !== ignoreId && c.name.toLowerCase() === key)) {
    throw new RoleError('Ya existe un personaje con ese nombre.');
  }
  return trimmed;
}

// Adds a character; names are unique within the role.
export function addCharacter(role, { name, color, properties = [] }) {
  const character = {
    id: crypto.randomUUID(),
    name: validName(role, name),
    color: normalizeColor(color) ?? DEFAULT_COLORS[role.characters.length % DEFAULT_COLORS.length],
    visible: true,
    properties,
  };
  note({ k: 'add', id: character.id });
  role.characters.push(character);
  return character;
}

// Patches a character (name, color, properties, visible).
export function updateCharacter(role, id, patch) {
  const character = findCharacter(role, id);
  const changes = { ...patch };
  if ('name' in changes) changes.name = validName(role, changes.name, id);
  delete changes.id;
  if ('color' in changes) {
    const color = normalizeColor(changes.color);
    if (color) changes.color = color;
    else delete changes.color;
  }
  const prev = {};
  for (const field of Object.keys(changes)) prev[field] = structuredClone(character[field]);
  note({ k: 'update', id, prev });
  Object.assign(character, changes);
}

// Removes a character from the role and from every scene.
export function removeCharacter(role, id) {
  findCharacter(role, id);
  const index = role.characters.findIndex((c) => c.id === id);
  // Every scene loses the character. Shared tables are visited once, so they stay shared.
  const relations = [];
  for (const table of new Set(role.scenes.map((s) => s.relations))) {
    for (const key of Object.keys(table)) {
      const [a, b] = key.split('|');
      if (a !== id && b !== id) continue;
      relations.push([table, key, table[key]]);
      delete table[key];
      touch(table);
    }
  }
  const statuses = [];
  for (const scene of role.scenes) {
    if (!scene.statuses[id]) continue;
    statuses.push([scene.statuses, scene.statuses[id]]);
    delete scene.statuses[id];
  }
  for (const scene of role.scenes) {
    const board = withoutCharacter(scene, id);
    if (board.spots !== scene.spots || board.groups !== scene.groups) setBoard(role, scene, board);
    // Not part of withoutCharacter: taking someone off a map must not lift their mark.
    if (scene.secrets[id]) {
      const { [id]: gone, ...secrets } = scene.secrets;
      setBoard(role, scene, { secrets });
    }
  }
  note({ k: 'remove', index, character: role.characters[index], relations, statuses, position: role.positions[id] });
  role.characters = role.characters.filter((c) => c.id !== id);
  delete role.positions[id];
}

// Replaces all the relation map positions (always pass a new object).
export function setPositions(role, positions) {
  note({ k: 'positions', prev: role.positions });
  role.positions = positions;
}

// Position of one node of the relation map.
export function setPosition(role, id, xy) {
  note({ k: 'pos', id, prev: role.positions[id] });
  role.positions[id] = xy;
}

function writeRelation(role, fromId, toId, v, t) {
  const key = `${fromId}|${toId}`;
  const old = role.relations[key];
  if ((old?.v ?? 0) === v && (old?.t ?? '') === t) return;
  ownTable(role);
  note({ k: 'rel', key, prev: role.relations[key] });
  touch(role.relations);
  if (v === 0 && t === '') delete role.relations[key];
  else role.relations[key] = { v, t };
}

// Value (-10..10) and type from one character to another; `mutual` sets both ways.
export function setRelation(role, fromId, toId, { value, type }, mutual = false) {
  if (fromId === toId) throw new RoleError('Un personaje no puede relacionarse consigo mismo.');
  findCharacter(role, fromId);
  findCharacter(role, toId);
  if (!Number.isInteger(value) || value < MIN_VALUE || value > MAX_VALUE) {
    throw new RoleError(`El valor debe ser un entero entre ${MIN_VALUE} y ${MAX_VALUE}.`);
  }
  const t = type ?? '';
  writeRelation(role, fromId, toId, value, t);
  if (mutual) writeRelation(role, toId, fromId, value, t);
}

// The relation one way; { v: 0, t: "" } when there is none.
export function getRelation(role, fromId, toId) {
  return role.relations[`${fromId}|${toId}`] ?? { v: 0, t: '' };
}

// Statuses of a character in the scene on screen. Lists are replaced, never mutated.
function writeStatuses(statuses, characterId, list) {
  note({ k: 'status', statuses, characterId, prev: statuses[characterId] });
  if (list.length > 0) statuses[characterId] = list;
  else delete statuses[characterId];
}

function findStatusDef(role, id) {
  const def = role.statusDefs.find((d) => d.id === id);
  if (!def) throw new RoleError('El estado no existe.');
  return def;
}

// Gives or removes a status in the scene on screen.
export function setStatus(role, characterId, statusId, on) {
  findCharacter(role, characterId);
  findStatusDef(role, statusId);
  const list = role.statuses[characterId] ?? [];
  if (list.includes(statusId) === on) return;
  writeStatuses(role.statuses, characterId, on ? [...list, statusId] : list.filter((s) => s !== statusId));
}

// Whether saving these fields would leave an existing status as it is, so it is not an edit.
export function isSameStatusDef(role, { id, name, color, symbol }) {
  const old = role.statusDefs.find((d) => d.id === id);
  return !!old && old.name === name.trim() && old.symbol === symbol.trim() && old.color === normalizeColor(color);
}

// Creates a status definition, or edits it when `id` is given.
export function saveStatusDef(role, { id, name, color, symbol }) {
  const old = id === undefined ? null : findStatusDef(role, id);
  const def = {
    id: old?.id ?? crypto.randomUUID(),
    name: typeof name === 'string' ? name.trim() : '',
    color: normalizeColor(color) ?? old?.color ?? '#777777',
    symbol: typeof symbol === 'string' ? symbol.trim() : '',
  };
  if (!def.name) throw new RoleError('El nombre del estado no puede estar vacío.');
  if (!def.symbol) throw new RoleError('El símbolo del estado no puede estar vacío.');
  if (def.id === DEAD_ID && def.name !== old.name) throw new RoleError('El estado «Muerto» no se puede renombrar.');
  note({ k: 'defs', prev: role.statusDefs });
  role.statusDefs = old ? role.statusDefs.map((d) => (d === old ? def : d)) : [...role.statusDefs, def];
  return def;
}

// Deletes a status definition and removes it from every scene; "Muerto" stays.
export function removeStatusDef(role, id) {
  if (id === DEAD_ID) throw new RoleError('El estado «Muerto» no se puede borrar.');
  findStatusDef(role, id);
  for (const scene of role.scenes) {
    for (const [characterId, list] of Object.entries(scene.statuses)) {
      if (list.includes(id)) writeStatuses(scene.statuses, characterId, list.filter((s) => s !== id));
    }
  }
  note({ k: 'defs', prev: role.statusDefs });
  role.statusDefs = role.statusDefs.filter((d) => d.id !== id);
}
