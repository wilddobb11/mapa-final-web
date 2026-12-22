import { createRole } from './role.js';
import { ensureTimeline } from './timeline.js';
import { createHistory } from './history.js';
import { createJournal, recordInto, revert } from './journal.js';

const DEFAULT_ROLE_NAME = 'Rol 1';

export function createStore(initial) {
  let roles;
  let activeId;
  if (initial && initial.roles?.length) {
    roles = initial.roles.map(ensureTimeline);
    activeId = roles.some((r) => r.id === initial.activeId) ? initial.activeId : roles[0].id;
  } else {
    roles = [createRole(DEFAULT_ROLE_NAME)];
    activeId = roles[0].id;
  }
  let history = createHistory();
  const listeners = new Set();
  // Per-role change counters, read by the timed autosave to find what changed since the last write.
  const revisions = new Map(roles.map((r) => [r.id, 0]));
  const bump = (id) => revisions.set(id, (revisions.get(id) ?? 0) + 1);
  // Ids of roles with changes not saved to a file.
  const dirty = new Set(initial?.dirtyIds?.filter((id) => roles.some((r) => r.id === id)));

  const notify = () => listeners.forEach((listener) => listener());
  const activeRole = () => roles.find((r) => r.id === activeId);
  const resetHistory = () => {
    history = createHistory();
  };

  const addAsActive = (role) => {
    roles.push(role);
    bump(role.id);
    activeId = role.id;
    resetHistory();
    notify();
    return role;
  };

  return {
    getState: () => ({ roles, activeId }),
    activeRole,
    addRole: (name) => addAsActive(createRole(name)),
    addLoadedRole: addAsActive,
    revisionOf: (id) => revisions.get(id) ?? 0,
    isDirty: (id) => (id === undefined ? dirty.size > 0 : dirty.has(id)),
    markSaved: (id) => {
      if (dirty.delete(id)) notify();
    },
    renameRole(id, name) {
      const role = roles.find((r) => r.id === id);
      if (!role) return;
      role.name = name;
      bump(id);
      dirty.add(id);
      notify();
    },
    deleteRole(id) {
      const index = roles.findIndex((r) => r.id === id);
      if (index === -1) return;
      roles.splice(index, 1);
      dirty.delete(id);
      revisions.delete(id);
      if (roles.length === 0) {
        roles.push(createRole(DEFAULT_ROLE_NAME));
        bump(roles[0].id);
      }
      if (id === activeId || !roles.some((r) => r.id === activeId)) {
        activeId = roles[Math.min(index, roles.length - 1)].id;
        resetHistory();
      }
      notify();
    },
    setActive(id) {
      if (id === activeId || !roles.some((r) => r.id === id)) return;
      activeId = id;
      resetHistory();
      notify();
    },
    commit(fn) {
      const role = activeRole();
      const journal = createJournal();
      try {
        recordInto(journal, () => fn(role));
      } catch (error) {
        revert(role, journal.entries);
        throw error;
      }
      history.record(journal.entries);
      bump(activeId);
      dirty.add(activeId);
      notify();
    },
    undo() {
      const entries = history.undo();
      if (!entries) return false;
      revert(activeRole(), entries);
      bump(activeId);
      dirty.add(activeId);
      notify();
      return true;
    },
    canUndo: () => history.canUndo(),
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
