// User settings kept in localStorage under one key. Today: the autosave interval.
const KEY = 'friends:settings';

// Minutes between autosaves; 0 means disabled.
export const AUTOSAVE_CHOICES = [0, 1, 2, 5, 10, 15, 30, 60];
export const DEFAULT_AUTOSAVE_MINUTES = 1;

// Reading `globalThis.localStorage` can itself throw when storage is blocked, so it is resolved inside try.
function readSettings(storage) {
  try {
    const data = JSON.parse((storage ?? globalThis.localStorage).getItem(KEY));
    return data && typeof data === 'object' && !Array.isArray(data) ? data : {};
  } catch {
    return {};
  }
}

export function getAutosaveMinutes(storage) {
  const minutes = readSettings(storage).autosaveMinutes;
  return AUTOSAVE_CHOICES.includes(minutes) ? minutes : DEFAULT_AUTOSAVE_MINUTES;
}

// Returns false (and writes nothing) for a value outside AUTOSAVE_CHOICES or when the write fails.
export function setAutosaveMinutes(minutes, storage) {
  if (!AUTOSAVE_CHOICES.includes(minutes)) return false;
  try {
    (storage ?? globalThis.localStorage).setItem(KEY, JSON.stringify({ ...readSettings(storage), autosaveMinutes: minutes }));
    return true;
  } catch {
    return false;
  }
}
