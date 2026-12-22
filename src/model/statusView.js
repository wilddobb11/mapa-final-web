// How the statuses of the scene on screen read in the list, the matrix and the map.
import { DEAD_ID } from './timeline.js';

// The definitions a character has, in the order of the list of statuses.
export function statusesOf(role, characterId) {
  const ids = role.statuses?.[characterId];
  return ids ? role.statusDefs.filter((d) => ids.includes(d.id)) : [];
}

export const statusSymbols = (role, characterId) =>
  statusesOf(role, characterId)
    .map((d) => d.symbol)
    .join(' ');

export const isDead = (role, characterId) => role.statuses?.[characterId]?.includes(DEAD_ID) ?? false;

// "Ana (Muerto, Herido)": symbols alone say nothing to a screen reader.
export function nameWithStatuses(role, character) {
  const names = statusesOf(role, character.id).map((d) => d.name);
  return names.length ? `${character.name} (${names.join(', ')})` : character.name;
}
