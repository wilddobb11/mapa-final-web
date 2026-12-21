import { serializeRole } from './fileFormat.js';

// One-time copy of the old localStorage autosave into IndexedDB. Never touches localStorage.
// 'migrated' only when the stored roles read back identical to the legacy ones.
export async function migrateLegacy(storage, legacy) {
  try {
    const { roles, activeId, dirtyIds } = legacy;
    const result = await storage.save({ roles, activeId, dirtyIds, changedIds: roles.map((r) => r.id) });
    if (result !== 'saved') return 'failed';
    const loaded = await storage.load();
    if (loaded.status !== 'ok' || loaded.roles.length !== roles.length || loaded.activeId !== activeId) return 'failed';
    const same = roles.every((role, i) => JSON.stringify(serializeRole(role)) === JSON.stringify(serializeRole(loaded.roles[i])));
    return same ? 'migrated' : 'failed';
  } catch {
    return 'failed';
  }
}
