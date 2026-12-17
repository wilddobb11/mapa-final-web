import { serializeRole, parseRole } from './fileFormat.js';

const KEY = 'friends:roles';
const BACKUP_KEY = 'friends:roles:backup';

// The stored string this tab last read or wrote, to notice writes from other tabs.
let lastSeen = null;

// Autosave of every role. Returns 'saved', 'conflict' (another tab changed the stored data, which
// is left untouched) or 'failed' (blocked storage, quota).
export function saveAll(roles, activeId, isDirty = () => false) {
  try {
    const current = localStorage.getItem(KEY);
    if (current !== null && current !== lastSeen) return 'conflict';
    const raw = JSON.stringify({
      active: roles.findIndex((r) => r.id === activeId),
      dirty: roles.flatMap((r, i) => (isDirty(r.id) ? [i] : [])),
      roles: roles.map(serializeRole),
    });
    localStorage.setItem(KEY, raw);
    lastSeen = raw;
    return 'saved';
  } catch {
    return 'failed';
  }
}

// Returns null when there is no stored data or it cannot be loaded.
export function loadAll() {
  try {
    lastSeen = localStorage.getItem(KEY);
    const data = JSON.parse(lastSeen);
    const roles = data.roles.map(parseRole);
    if (roles.length === 0) return null;
    const dirtyIds = (data.dirty ?? []).flatMap((i) => roles[i]?.id ?? []);
    return { roles, activeId: (roles[data.active] ?? roles[0]).id, dirtyIds };
  } catch {
    return null;
  }
}

// For use when loadAll returns null: copies whatever is stored to a free backup key.
// 'none': nothing stored; 'kept': a copy exists; 'failed': storage cannot be read or written.
export function backupUnreadable() {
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
