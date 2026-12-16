export const MAX_CHARACTERS = 300;
export const MIN_VALUE = -10;
export const MAX_VALUE = 10;

const DEFAULT_COLORS = ['#e76f51', '#f4a261', '#e9c46a', '#2a9d8f', '#4a90d9', '#9b72cf', '#d66ba0', '#6a994e'];

export function normalizeColor(color) {
  if (typeof color !== 'string') return null;
  const m = /^#([0-9a-fA-F]{3}|[0-9a-fA-F]{6})$/.exec(color);
  if (!m) return null;
  const hex = m[1].toLowerCase();
  return hex.length === 3 ? `#${[...hex].map((c) => c + c).join('')}` : `#${hex}`;
}

export class RoleError extends Error {
  constructor(message) {
    super(message);
    this.name = 'RoleError';
  }
}

export function createRole(name) {
  return { id: crypto.randomUUID(), name, characters: [], relations: {}, positions: {} };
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

export function addCharacter(role, { name, color, properties = [] }) {
  if (role.characters.length >= MAX_CHARACTERS) {
    throw new RoleError(`No se permiten más de ${MAX_CHARACTERS} personajes.`);
  }
  const character = {
    id: crypto.randomUUID(),
    name: validName(role, name),
    color: normalizeColor(color) ?? DEFAULT_COLORS[role.characters.length % DEFAULT_COLORS.length],
    visible: true,
    properties,
  };
  role.characters.push(character);
  return character;
}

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
  Object.assign(character, changes);
}

export function removeCharacter(role, id) {
  findCharacter(role, id);
  role.characters = role.characters.filter((c) => c.id !== id);
  for (const key of Object.keys(role.relations)) {
    const [a, b] = key.split('|');
    if (a === id || b === id) delete role.relations[key];
  }
  delete role.positions[id];
}

function writeRelation(role, fromId, toId, v, t) {
  const key = `${fromId}|${toId}`;
  if (v === 0 && t === '') delete role.relations[key];
  else role.relations[key] = { v, t };
}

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

export function getRelation(role, fromId, toId) {
  return role.relations[`${fromId}|${toId}`] ?? { v: 0, t: '' };
}
