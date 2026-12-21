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
      break;
    case 'add': {
      const index = role.characters.findIndex((c) => c.id === entry.id);
      if (index >= 0) role.characters.splice(index, 1);
      break;
    }
    case 'remove':
      role.characters.splice(entry.index, 0, entry.character);
      for (const [key, rel] of entry.relations) role.relations[key] = rel;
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
  }
}

export function revert(role, entries) {
  for (let i = entries.length - 1; i >= 0; i--) revertEntry(role, entries[i]);
}
