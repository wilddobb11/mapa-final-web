import { showScene, showBoard, restoreTable, touch } from './timeline.js';

// A journal records the inverse of each model edit so it can be undone
// without cloning the whole role.
let active = null;

export function createJournal() {
  return { entries: [] };
}

export function recordInto(journal, fn) {
  const previous = active;
  active = journal;
  try {
    fn();
  } finally {
    active = previous;
  }
}

// Position arrays are kept by reference in entries, so callers must always assign fresh arrays, never mutate in place.
export function note(entry) {
  if (active) active.entries.push(entry);
}

function revertEntry(role, entry) {
  switch (entry.k) {
    case 'rel':
      if (entry.prev) role.relations[entry.key] = entry.prev;
      else delete role.relations[entry.key];
      touch(role.relations);
      break;
    case 'add': {
      const index = role.characters.findIndex((c) => c.id === entry.id);
      if (index >= 0) role.characters.splice(index, 1);
      break;
    }
    case 'remove':
      role.characters.splice(entry.index, 0, entry.character);
      for (const [table, key, rel] of entry.relations) {
        table[key] = rel;
        touch(table);
      }
      for (const [statuses, list] of entry.statuses) statuses[entry.character.id] = list;
      if (entry.position) role.positions[entry.character.id] = entry.position;
      break;
    case 'update': {
      const character = role.characters.find((c) => c.id === entry.id);
      if (!character) break;
      for (const [field, value] of Object.entries(entry.prev)) {
        if (value === undefined) delete character[field];
        else character[field] = structuredClone(value);
      }
      break;
    }
    case 'pos':
      if (entry.prev) role.positions[entry.id] = entry.prev;
      else delete role.positions[entry.id];
      break;
    case 'positions':
      role.positions = entry.prev;
      break;
    case 'own':
      restoreTable(role, entry.sceneId, entry.tableId, entry.relations);
      break;
    case 'status':
      if (entry.prev) entry.statuses[entry.characterId] = entry.prev;
      else delete entry.statuses[entry.characterId];
      break;
    case 'defs':
      role.statusDefs = entry.prev;
      break;
    case 'board':
      Object.assign(entry.scene, entry.prev);
      if (role.sceneId === entry.scene.id) showBoard(role, entry.scene);
      break;
    case 'mapList':
      role.maps = entry.maps;
      break;
    case 'missions':
      role.missions = entry.missions;
      break;
    case 'scenes':
      role.scenes = entry.scenes;
      showScene(role, entry.sceneId);
      break;
  }
}

export function revert(role, entries) {
  for (let i = entries.length - 1; i >= 0; i--) revertEntry(role, entries[i]);
}
