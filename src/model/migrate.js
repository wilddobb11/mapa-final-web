// One-time copy of the old localStorage data into IndexedDB, verified and undone if it fails.

import { serializeRole } from './fileFormat.js';

// Undoes a half-finished migration so the next start migrates again from the legacy data
// instead of showing whatever was written. Never throws.
async function undo(storage) {
  try {
    await storage.clear();
  } catch {
    // nothing more can be done
  }
}

// One-time copy of the old localStorage autosave into IndexedDB. Never touches localStorage.
// 'migrated' only when the stored roles read back identical to the legacy ones; otherwise 'failed' and
// what this call wrote is removed again.
export async function migrateLegacy(storage, legacy) {
  let result;
  try {
    const { roles, activeId, dirtyIds } = legacy;
    result = await storage.save({ roles, activeId, dirtyIds, changedIds: roles.map((r) => r.id) });
    // A save is one atomic transaction: 'failed' and 'conflict' wrote nothing (and a conflict means
    // another tab's data is there), so there is nothing to undo.
    if (result !== 'saved') return 'failed';
    const loaded = await storage.load();
    if (loaded.status === 'ok' && loaded.roles.length === roles.length && loaded.activeId === activeId) {
      const same = roles.every((role, i) => JSON.stringify(serializeRole(role)) === JSON.stringify(serializeRole(loaded.roles[i])));
      if (same) return 'migrated';
    }
  } catch {
    // falls through to the undo below when the save had succeeded
  }
  if (result === 'saved') await undo(storage);
  return 'failed';
}
