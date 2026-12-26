// Read-only access to the old localStorage autosave, used once to migrate to IndexedDB.
// This module never writes the main key and never deletes anything.

import { parseRole } from './fileFormat.js';

const KEY = 'friends:roles';
const BACKUP_KEY = 'friends:roles:backup';

// Returns null when there is no stored data or it cannot be loaded.
export function readLegacy() {
  try {
    const data = JSON.parse(localStorage.getItem(KEY));
    const roles = data.roles.map(parseRole);
    if (roles.length === 0) return null;
    const dirtyIds = (data.dirty ?? []).flatMap((i) => roles[i]?.id ?? []);
    return { roles, activeId: (roles[data.active] ?? roles[0]).id, dirtyIds };
  } catch {
    return null;
  }
}

// For use when readLegacy returns null: copies whatever is stored to a free backup key.
// 'none': nothing stored; 'kept': a copy exists; 'failed': storage cannot be read or written.
export function backupLegacyUnreadable() {
  try {
    const raw = localStorage.getItem(KEY);
    if (raw === null) return 'none';
    for (let n = 1; ; n++) {
      const key = n === 1 ? BACKUP_KEY : `${BACKUP_KEY}-${n}`;
      const copy = localStorage.getItem(key);
      if (copy === raw) return 'kept';
      if (copy === null) {
        localStorage.setItem(key, raw);
        return 'kept';
      }
    }
  } catch {
    return 'failed';
  }
}
