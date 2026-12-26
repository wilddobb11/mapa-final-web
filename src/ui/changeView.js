// The "Ver cambios" toggle, shared by the views. It is never saved.
import { sceneChanges } from '../model/changes.js';
import { getChangeViews } from '../model/settings.js';

// State of "Ver cambios": on or off, and the cached differences with the previous scene.
export function createChangeView(store, getViews = getChangeViews) {
  let on = false;
  let cache = null; // { role, revision, changes }
  const listeners = new Set();
  const notify = () => listeners.forEach((listener) => listener());

  return {
    isOn: () => on,
    set(value) {
      if (value === on) return;
      on = value;
      notify();
    },
    refresh: notify, // the choice of views changed
    // The changes a view must highlight, or null. `view` is 'matrix', 'map', 'list' or 'places'.
    of(view) {
      if (!on || !getViews()[view]) return null;
      const role = store.activeRole();
      const revision = store.revisionOf(role.id);
      if (!cache || cache.role !== role || cache.revision !== revision) cache = { role, revision, changes: sceneChanges(role) };
      return cache.changes;
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
