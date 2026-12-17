import { createRole } from './role.js';
import { createHistory } from './history.js';

const DEFAULT_ROLE_NAME = 'Rol 1';

function replaceContents(target, source) {
  for (const key of Object.keys(target)) delete target[key];
  Object.assign(target, source);
}

export function createStore(initial) {
  let roles;
  let activeId;
  if (initial && initial.roles?.length) {
    roles = initial.roles;
    activeId = roles.some((r) => r.id === initial.activeId) ? initial.activeId : roles[0].id;
  } else {
    roles = [createRole(DEFAULT_ROLE_NAME)];
    activeId = roles[0].id;
  }
  let history = createHistory();
  const listeners = new Set();
  // Ids of roles with changes not saved to a file.
  const dirty = new Set(initial?.dirtyIds?.filter((id) => roles.some((r) => r.id === id)));

  const notify = () => listeners.forEach((listener) => listener());
  const activeRole = () => roles.find((r) => r.id === activeId);
  const resetHistory = () => {
    history = createHistory();
  };

  const addAsActive = (role) => {
    roles.push(role);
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
    isDirty: (id) => (id === undefined ? dirty.size > 0 : dirty.has(id)),
    markSaved: (id) => {
      if (dirty.delete(id)) notify();
    },
    renameRole(id, name) {
      const role = roles.find((r) => r.id === id);
      if (!role) return;
      role.name = name;
      dirty.add(id);
      notify();
    },
    deleteRole(id) {
      const index = roles.findIndex((r) => r.id === id);
      if (index === -1) return;
      roles.splice(index, 1);
      dirty.delete(id);
      if (roles.length === 0) roles.push(createRole(DEFAULT_ROLE_NAME));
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
      const snapshot = structuredClone(role);
      try {
        fn(role);
      } catch (error) {
        replaceContents(role, snapshot);
        throw error;
      }
      history.record(snapshot);
      dirty.add(activeId);
      notify();
    },
    undo() {
      const snapshot = history.undo();
      if (!snapshot) return false;
      const role = activeRole();
      // Renaming is not undoable, so the snapshot must not bring back an old name.
      replaceContents(role, { ...snapshot, name: role.name });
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
