// Timed autosave. Every `getIntervalMs()` milliseconds it writes the roles that changed since the last
// write (all of them on the first write when nothing was stored yet); with no changes it writes nothing.
// Store notifications never trigger a write, and nothing is written when the page closes or is hidden.
// The one exception is saveNow(), called after "Guardar", on opening and leaving a role and after each
// action of "Mis roles", so that a restart never shows an older version.

// Timed writer of the store to storage: only what changed, never two saves at once, each kind
// of problem reported once. `onWritten` runs after each write.
export function createAutosave(store, storage, { getIntervalMs, onProblem, onWritten = () => {}, alreadyStored = false, timers = globalThis }) {
  let timer = null;
  let stopped = false;
  let inFlight = Promise.resolve(); // saves run one after another, never in parallel
  const reported = new Set(); // each kind of problem is reported once

  // The revisions at one moment. Captured BEFORE a save starts, so edits made while it runs stay pending.
  function snapshot() {
    const { roles } = store.getState();
    const ids = roles.map((r) => r.id);
    const dirty = ids.filter((id) => store.isDirty(id)).join();
    return { ids, dirty, revisions: new Map(roles.map((r) => [r.id, store.revisionOf(r.id)])) };
  }
  let last = 'saved'; // how the last write ended
  let written = alreadyStored ? snapshot() : null; // null: no roles were ever stored for this database

  function problem(kind) {
    if (reported.has(kind)) return;
    reported.add(kind);
    onProblem(kind);
  }

  const behind = (now) =>
    !written || written.dirty !== now.dirty || written.ids.join() !== now.ids.join() || now.ids.some((id) => written.revisions.get(id) !== now.revisions.get(id));

  async function write() {
    if (stopped) return;
    const { activeId } = store.getState();
    const roles = [...store.getState().roles]; // a copy: storage reads it inside IndexedDB callbacks, after the store may have changed
    const now = snapshot();
    const changedIds = written
      ? now.ids.filter((id) => written.revisions.get(id) !== now.revisions.get(id))
      : [...now.ids];
    // Opening another role is not a change: it would stop the autosave of another tab.
    // A deleted or reordered role changes what is stored even when no remaining role changed.
    if (!behind(now)) return;
    const dirtyIds = roles.filter((r) => store.isDirty(r.id)).map((r) => r.id);
    let result;
    try {
      result = await storage.save({ roles, activeId, dirtyIds, changedIds });
    } catch {
      result = 'failed';
    }
    last = result;
    if (result === 'saved') {
      written = now;
      onWritten();
    } else if (result === 'conflict') {
      stop();
      problem('conflict');
    } else {
      problem('failed');
    }
  }

  // (Re)arms the timer with the current interval; 0 turns autosave off.
  function schedule() {
    if (timer !== null) timers.clearTimeout(timer);
    timer = null;
    if (stopped) return;
    const ms = getIntervalMs();
    if (!(ms > 0)) return; // 0: disabled
    timer = timers.setTimeout(() => {
      timer = null;
      schedule(); // the interval is read again before every tick
      inFlight = inFlight.then(write);
    }, ms);
  }

  function stop() {
    stopped = true;
    if (timer !== null) timers.clearTimeout(timer);
    timer = null;
  }

  // Writes without waiting for the next tick; does nothing with autosave turned off.
  function saveNow() {
    if (getIntervalMs() > 0) inFlight = inFlight.then(write);
  }

  // The same, waiting for it: 'saved', 'failed' or 'conflict'.
  function flush() {
    inFlight = inFlight.then(write);
    return inFlight.then(() => last);
  }

  // Whether something is not on this computer yet.
  const pending = () => behind(snapshot());

  schedule();
  return { reschedule: schedule, saveNow, flush, pending, stop };
}
