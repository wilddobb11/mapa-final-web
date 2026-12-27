// User settings kept in localStorage under one key: the autosave interval, where "Ver cambios" highlights, how the panels at the right show, whether the list of characters is folded and "Aspecto" open, and the fading of far lines.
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

function writeSettings(changes, storage) {
  try {
    (storage ?? globalThis.localStorage).setItem(KEY, JSON.stringify({ ...readSettings(storage), ...changes }));
    return true;
  } catch {
    return false;
  }
}

// Returns false (and writes nothing) for a value outside AUTOSAVE_CHOICES or when the write fails.
export function setAutosaveMinutes(minutes, storage) {
  return AUTOSAVE_CHOICES.includes(minutes) && writeSettings({ autosaveMinutes: minutes }, storage);
}

const CHANGE_VIEWS = ['matrix', 'map', 'list', 'places']; // 'places': the physical maps

export function getChangeViews(storage) {
  const saved = readSettings(storage).changeViews;
  return Object.fromEntries(CHANGE_VIEWS.map((view) => [view, saved?.[view] !== false]));
}

export function setChangeView(view, on, storage) {
  return CHANGE_VIEWS.includes(view) && writeSettings({ changeViews: { ...getChangeViews(storage), [view]: on } }, storage);
}

// The panels at the right, layers and character sheet: over the map or in a column of their own.
const LAYERS_PANEL = ['dropdown', 'fixed'];

export function getLayersPanel(storage) {
  const saved = readSettings(storage).layersPanel;
  return LAYERS_PANEL.includes(saved) ? saved : 'dropdown';
}

export function setLayersPanel(mode, storage) {
  return LAYERS_PANEL.includes(mode) && writeSettings({ layersPanel: mode }, storage);
}

// Whether the "Aspecto" box over the maps is open.
export function getAspectOpen(storage) {
  return readSettings(storage).aspectOpen === true;
}

export function setAspectOpen(on, storage) {
  return writeSettings({ aspectOpen: on }, storage);
}

// Whether the panel with the characters is folded.
export function getPanelFolded(storage) {
  return readSettings(storage).panelFolded === true;
}

export function setPanelFolded(on, storage) {
  return writeSettings({ panelFolded: on }, storage);
}

export const MIN_FADING = 0.1;
export const MAX_FADING = 0.9; // under 1, so that a line never disappears
const DEFAULT_FADING = 0.7;

// "Atenuar lejanas" of a map view, 'map' or 'places': whether it is on and how much it fades.
export function getFading(tab, storage) {
  const saved = readSettings(storage).fading?.[tab];
  const valid = typeof saved?.amount === 'number' && saved.amount >= MIN_FADING && saved.amount <= MAX_FADING;
  return { on: saved?.on === true, amount: valid ? saved.amount : DEFAULT_FADING };
}

export function setFading(tab, { on, amount }, storage) {
  return writeSettings({ fading: { ...readSettings(storage).fading, [tab]: { on, amount } } }, storage);
}
