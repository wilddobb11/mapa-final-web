import { createRole } from './role.js';
import { ensureTimeline, showScene } from './timeline.js';
import { createHistory } from './history.js';
import { createJournal, recordInto, revert } from './journal.js';
import { setMapView } from './maps.js';
import { missionNames, keepMissionNames } from './missions.js';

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
  let ownSteps = null; // while undo is restricted, how many of the history's steps were made since then
  const listeners = new Set();
  // Per-role change counters, read by the timed autosave to find what changed since the last write.
  const revisions = new Map(roles.map((r) => [r.id, 0]));
  const bump = (id) => revisions.set(id, (revisions.get(id) ?? 0) + 1);
  // Ids of roles with changes not saved to a file.
  const dirty = new Set(initial?.dirtyIds?.filter((id) => roles.some((r) => r.id === id)));

  const notify = () => listeners.forEach((listener) => listener());
  const activeRole = () => roles.find((r) => r.id === activeId);
  const canUndo = () => history.canUndo() && ownSteps !== 0;
  const resetHistory = () => {
    history = createHistory();
    if (ownSteps !== null) ownSteps = 0;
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
    // Looking at another scene: stored with the role, but neither an edit nor part of the undo history.
    showScene(sceneId) {
      const role = activeRole();
      if (sceneId === role.sceneId || !role.scenes.some((s) => s.id === sceneId)) return;
      showScene(role, sceneId);
      bump(activeId);
      notify();
    },
    // How a map is looked at: saved with the role, outside the undo history.
    setMapView(mapId, patch) {
      setMapView(activeRole(), mapId, patch);
      bump(activeId);
      dirty.add(activeId);
      notify();
    },
    // With `ifChanged`, an edit that records nothing adds no undo step and leaves nothing to save.
    commit(fn, { ifChanged = false } = {}) {
      const role = activeRole();
      const { sceneId } = role;
      const journal = createJournal();
      try {
        recordInto(journal, () => {
          const names = missionNames(role);
          fn(role);
          // In the same undo step, and only when the edit did something.
          if (journal.entries.length) keepMissionNames(role, names);
        });
      } catch (error) {
        revert(role, journal.entries);
        throw error;
      }
      if (journal.entries.length || !ifChanged) {
        history.record({ sceneId, entries: journal.entries });
        if (ownSteps !== null) ownSteps++;
        bump(activeId);
        dirty.add(activeId);
      }
      notify();
    },
    undo() {
      if (!canUndo()) return false;
      const step = history.undo();
      if (ownSteps !== null) ownSteps--;
      const role = activeRole();
      // Undo goes back to the scene the edit was made in. If the step is that scene's deletion, it only
      // exists again after reverting.
      const exists = role.scenes.some((s) => s.id === step.sceneId);
      if (exists) showScene(role, step.sceneId);
      revert(role, step.entries);
      if (!exists) showScene(role, step.sceneId);
      bump(activeId);
      dirty.add(activeId);
      notify();
      return true;
    },
    canUndo,
    // For the player view: while on, "undo" reaches only what is done from now on.
    restrictUndo(on) {
      ownSteps = on ? 0 : null;
      notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
