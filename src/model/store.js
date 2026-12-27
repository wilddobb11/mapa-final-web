// The state of the app: the roles, the active one, undo/redo, unsaved flags and subscribers.

import { createRole } from './role.js';
import { ensureTimeline, showScene } from './timeline.js';
import { createHistory } from './history.js';
import { createJournal, recordInto, revert } from './journal.js';
import { setMapView } from './maps.js';
import { setCategoryColored, setColorBy } from './attributes.js';
import { missionNames, keepMissionNames } from './missions.js';

const DEFAULT_ROLE_NAME = 'Rol 1';

// "A (copia)", or "A (copia 2)" and on when that name is taken.
function copyName(name, roles) {
  const taken = new Set(roles.map((r) => r.name));
  for (let n = 1; ; n++) {
    const copy = `${name} (copia${n > 1 ? ` ${n}` : ''})`;
    if (!taken.has(copy)) return copy;
  }
}

// Views change the data with commit(fn) and redraw through subscribe(listener). `now` dates the changes.
// With an `account` the list can be empty, and "dirty" means not in the cloud yet instead of not in a file;
// `watch(role)` is called before each edit and what it returns after it, to refuse it with a RoleError.
export function createStore(initial, { now = Date.now, account = false, watch = () => () => {} } = {}) {
  // What the views show, hidden behind "Mis roles", while an account has no role to show. Never stored.
  const blank = account ? createRole('') : null;
  let roles;
  let activeId;
  if (initial && initial.roles?.length) {
    roles = initial.roles.map(ensureTimeline);
    activeId = roles.some((r) => r.id === initial.activeId) ? initial.activeId : roles[0].id;
  } else if (account) {
    roles = [];
    activeId = blank.id;
  } else {
    roles = [createRole(DEFAULT_ROLE_NAME)];
    activeId = roles[0].id;
  }
  let history = createHistory();
  let undone = createHistory(); // what "redo" gives back
  let ownSteps = null; // while undo is restricted, how many of the history's steps were made since then
  let ownUndone = 0; // and how many of the undone ones were undone since then
  const listeners = new Set();
  // Per-role change counters, read by the timed autosave to find what changed since the last write.
  const revisions = new Map(roles.map((r) => [r.id, 0]));
  const bump = (id) => revisions.set(id, (revisions.get(id) ?? 0) + 1);
  // An edit, not a look: it also moves the date shown in "Mis roles".
  const edited = (role) => {
    role.modifiedAt = now();
    bump(role.id);
  };
  // Ids of roles with changes not saved to a file or, with an account, not sent to the cloud.
  const dirty = new Set(initial?.dirtyIds?.filter((id) => roles.some((r) => r.id === id)));

  const notify = () => listeners.forEach((listener) => listener());
  const activeRole = () => roles.find((r) => r.id === activeId) ?? blank;
  const canUndo = () => history.canUndo() && ownSteps !== 0;
  const canRedo = () => undone.canUndo() && (ownSteps === null || ownUndone > 0);
  const emptyRedo = () => {
    undone = createHistory();
    ownUndone = 0;
  };
  const resetHistory = () => {
    history = createHistory();
    emptyRedo();
    if (ownSteps !== null) ownSteps = 0;
  };

  // Reverts a step taken from one stack and returns its opposite, for the other one. The step is shown in
  // the scene it was made in, which may only exist once reverted.
  const replay = (step) => {
    const role = activeRole();
    const exists = role.scenes.some((s) => s.id === step.sceneId);
    if (exists) showScene(role, step.sceneId);
    const entries = revert(role, step.entries);
    if (!exists) showScene(role, step.sceneId);
    return { ...step, entries };
  };
  const changed = () => {
    edited(activeRole());
    dirty.add(activeId);
    notify();
  };

  const addAsActive = (role) => {
    roles.push(role);
    edited(role);
    if (account) dirty.add(role.id);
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
    // The copy goes right after the original and the open role stays open. The ids inside can repeat: they
    // are only looked up within their role.
    duplicateRole(id) {
      const index = roles.findIndex((r) => r.id === id);
      if (index === -1) return undefined;
      const copy = ensureTimeline({ ...structuredClone(roles[index]), id: crypto.randomUUID(), name: copyName(roles[index].name, roles) });
      delete copy.cloudRevision;
      roles.splice(index + 1, 0, copy);
      edited(copy);
      dirty.add(copy.id);
      notify();
      return copy;
    },
    revisionOf: (id) => revisions.get(id) ?? 0,
    isDirty: (id) => (id === undefined ? dirty.size > 0 : dirty.has(id)),
    markSaved: (id) => {
      if (dirty.delete(id)) notify();
    },
    // A role as the cloud has it, new or in place of the one with its id: not a change to send. The views
    // leave the old one before, as when another role is opened.
    fromCloud(role) {
      const index = roles.findIndex((r) => r.id === role.id);
      const open = role.id === activeId;
      if (open) {
        activeId = blank.id;
        resetHistory();
        notify();
      }
      if (index === -1) roles.push(role);
      else roles[index] = role;
      if (open) activeId = role.id;
      dirty.delete(role.id);
      bump(role.id);
      notify();
    },
    // The cloud has the role as it was at `revision`; what changed since is still to be sent.
    sent(id, { revision, cloudRevision }) {
      const role = roles.find((r) => r.id === id);
      if (!role) return;
      role.cloudRevision = cloudRevision;
      if ((revisions.get(id) ?? 0) === revision) dirty.delete(id);
      bump(id);
      notify();
    },
    renameRole(id, name) {
      const role = roles.find((r) => r.id === id);
      if (!role) return;
      role.name = name;
      edited(role);
      dirty.add(id);
      notify();
    },
    deleteRole(id) {
      const index = roles.findIndex((r) => r.id === id);
      if (index === -1) return;
      roles.splice(index, 1);
      dirty.delete(id);
      revisions.delete(id);
      if (roles.length === 0 && !account) {
        roles.push(createRole(DEFAULT_ROLE_NAME));
        edited(roles[0]);
      }
      if (id === activeId || !roles.some((r) => r.id === activeId)) {
        activeId = (roles[Math.min(index, roles.length - 1)] ?? blank).id;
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
      changed();
    },
    // The attribute that colors the maps (null for the own color): also a view setting.
    setColorBy(attributeId) {
      setColorBy(activeRole(), attributeId);
      changed();
    },
    // Whether a category gives its color to its characters: a view setting too.
    setCategoryColored(categoryId, colored) {
      setCategoryColored(activeRole(), categoryId, colored);
      changed();
    },
    // With `ifChanged`, an edit that records nothing adds no undo step and leaves nothing to save.
    commit(fn, { ifChanged = false } = {}) {
      const role = activeRole();
      const { sceneId } = role;
      const journal = createJournal();
      const check = watch(role);
      try {
        recordInto(journal, () => {
          const names = missionNames(role);
          fn(role);
          check();
          // In the same undo step, and only when the edit did something.
          if (journal.entries.length) keepMissionNames(role, names);
        });
      } catch (error) {
        revert(role, journal.entries);
        throw error;
      }
      if (journal.entries.length || !ifChanged) {
        history.record({ sceneId, after: role.sceneId, entries: journal.entries });
        if (ownSteps !== null) ownSteps++;
        if (journal.entries.length) emptyRedo();
        edited(role);
        dirty.add(activeId);
      }
      notify();
    },
    undo() {
      if (!canUndo()) return false;
      undone.record(replay(history.undo()));
      if (ownSteps !== null) {
        ownSteps--;
        ownUndone++;
      }
      changed();
      return true;
    },
    canUndo,
    redo() {
      if (!canRedo()) return false;
      const step = undone.undo();
      const role = activeRole();
      // The scene of the edit, when it still exists; then the one it ended in (a new or deleted scene).
      const exists = role.scenes.some((s) => s.id === step.sceneId);
      if (exists) showScene(role, step.sceneId);
      const entries = revert(role, step.entries);
      showScene(role, step.after);
      history.record({ ...step, entries });
      if (ownSteps !== null) {
        ownSteps++;
        ownUndone--;
      }
      changed();
      return true;
    },
    canRedo,
    // For the player view: while on, "undo" and "redo" reach only what is done from now on.
    restrictUndo(on) {
      ownSteps = on ? 0 : null;
      ownUndone = 0;
      notify();
    },
    subscribe(listener) {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
  };
}
