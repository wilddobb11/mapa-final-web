// A journal records the inverse of each model edit so it can be undone
// without cloning the whole role.

import { showScene, showBoard, restoreTable, touch } from './timeline.js';

let active = null;

// An empty journal: one undo step.
export function createJournal() {
  return { entries: [] };
}

// Runs fn with its edits noted in this journal.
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

// Undoes one entry and returns the one that does it again.
function revertEntry(role, entry) {
  switch (entry.k) {
    case 'rel': {
      const prev = role.relations[entry.key];
      if (entry.prev) role.relations[entry.key] = entry.prev;
      else delete role.relations[entry.key];
      touch(role.relations);
      return { k: 'rel', key: entry.key, prev };
    }
    case 'add': {
      const index = role.characters.findIndex((c) => c.id === entry.id);
      if (index < 0) return null;
      const [character] = role.characters.splice(index, 1);
      return { k: 'remove', index, character, relations: [], statuses: [], position: role.positions[entry.id] };
    }
    case 'remove':
      role.characters.splice(entry.index, 0, entry.character);
      for (const [table, key, rel] of entry.relations) {
        table[key] = rel;
        touch(table);
      }
      for (const [statuses, list] of entry.statuses) statuses[entry.character.id] = list;
      if (entry.position) role.positions[entry.character.id] = entry.position;
      return { k: 'delete', removal: entry };
    // Only made by reverting a 'remove': takes the character out again.
    case 'delete': {
      const { character, relations, statuses } = entry.removal;
      const index = role.characters.findIndex((c) => c.id === character.id);
      if (index < 0) return null;
      role.characters.splice(index, 1);
      for (const [table, key] of relations) {
        delete table[key];
        touch(table);
      }
      for (const [table] of statuses) delete table[character.id];
      delete role.positions[character.id];
      return entry.removal;
    }
    case 'update': {
      const character = role.characters.find((c) => c.id === entry.id);
      if (!character) return null;
      const prev = {};
      for (const [field, value] of Object.entries(entry.prev)) {
        prev[field] = structuredClone(character[field]);
        if (value === undefined) delete character[field];
        else character[field] = structuredClone(value);
      }
      return { k: 'update', id: entry.id, prev };
    }
    case 'pos': {
      const prev = role.positions[entry.id];
      if (entry.prev) role.positions[entry.id] = entry.prev;
      else delete role.positions[entry.id];
      return { k: 'pos', id: entry.id, prev };
    }
    case 'positions': {
      const prev = role.positions;
      role.positions = entry.prev;
      return { k: 'positions', prev };
    }
    case 'own': {
      const { tableId, relations } = role.scenes.find((s) => s.id === entry.sceneId);
      restoreTable(role, entry.sceneId, entry.tableId, entry.relations);
      return { k: 'own', sceneId: entry.sceneId, tableId, relations };
    }
    case 'status': {
      const prev = entry.statuses[entry.characterId];
      if (entry.prev) entry.statuses[entry.characterId] = entry.prev;
      else delete entry.statuses[entry.characterId];
      return { k: 'status', statuses: entry.statuses, characterId: entry.characterId, prev };
    }
    case 'defs': {
      const prev = role.statusDefs;
      role.statusDefs = entry.prev;
      return { k: 'defs', prev };
    }
    case 'attributes': {
      const prev = role.attributes;
      role.attributes = entry.prev;
      return { k: 'attributes', prev };
    }
    case 'board': {
      const prev = Object.fromEntries(Object.keys(entry.prev).map((key) => [key, entry.scene[key]]));
      Object.assign(entry.scene, entry.prev);
      if (role.sceneId === entry.scene.id) showBoard(role, entry.scene);
      return { k: 'board', scene: entry.scene, prev };
    }
    case 'mapList': {
      const { maps } = role;
      role.maps = entry.maps;
      return { k: 'mapList', maps };
    }
    case 'missions': {
      const { missions } = role;
      role.missions = entry.missions;
      return { k: 'missions', missions };
    }
    case 'scenes': {
      const { scenes, sceneId } = role;
      role.scenes = entry.scenes;
      showScene(role, entry.sceneId);
      return { k: 'scenes', scenes, sceneId };
    }
  }
  return null;
}

// Undoes the entries, last first. Reverting what it returns does the edit again.
export function revert(role, entries) {
  const inverse = [];
  for (let i = entries.length - 1; i >= 0; i--) {
    const entry = revertEntry(role, entries[i]);
    if (entry) inverse.push(entry);
  }
  return inverse;
}
