// The .json file of a role: saving one, and loading one as a new role. Used from the top bar and "Mis roles".

import { serializeRole, parseRoleFile } from '../model/fileFormat.js';
import { decodeCsv } from '../model/csv.js';
import { layoutIfUnplacedAsync } from '../layout/force.js';
import { sanitizeFileName, downloadBlob } from './exportPng.js';
import { filePicker } from './dom.js';
import { withLoading } from './loading.js';

// Files above this size show the loading overlay at once, so it can paint before the parse blocks the page; smaller ones keep the default delay and never flash it.
const IMMEDIATE_OVERLAY_BYTES = 1024 * 1024;

// Roles with more characters than this show the saving overlay at once, because serializing blocks the page and a delayed overlay could never appear.
export const IMMEDIATE_SAVE_CHARACTERS = 500;

// The same for long timelines: the file holds one table per distinct scene table.
const IMMEDIATE_SAVE_CHARACTER_TABLES = 30000;

// Large roles show the loading overlay at once when saved.
export function saveLoadingOptions(role) {
  const tables = new Set(role.scenes.map((scene) => scene.tableId)).size;
  const large = role.characters.length > IMMEDIATE_SAVE_CHARACTERS || role.characters.length * tables > IMMEDIATE_SAVE_CHARACTER_TABLES;
  return { message: 'Guardando archivo…', ...(large && { delay: 0 }) };
}

// `onSaved` runs when a file has been written (or its download has started) and the autosave may go on, and
// `onLoaded(role)` once the role of a file is in the store, as the active one.
export function createRoleFiles(store, { loading, onSaved, onLoaded, account = false }) {
  // Inside the .exe the window tells when a download has ended, so a role counts as saved only then. A
  // browser does not tell: there it counts as soon as the download starts.
  const host = window.chrome?.webview;
  const downloading = new Map(); // download address -> the role and the version of it that was written
  function saved(id, revision) {
    // Changed since it was written: the file does not have that, so it stays unsaved.
    // With an account the mark is about the cloud, and a file does not change it.
    if (!account && store.revisionOf(id) === revision) store.markSaved(id);
    onSaved();
  }
  host?.addEventListener('message', ({ data }) => {
    const url = typeof data === 'string' && data.startsWith('downloaded ') ? data.slice('downloaded '.length) : null;
    const file = downloading.get(url);
    if (!file) return;
    downloading.delete(url);
    saved(file.id, file.revision);
  });

  // Asks the name of the file and downloads the role in it.
  async function save(id) {
    const role = store.getState().roles.find((r) => r.id === id);
    if (!role) return;
    const name = window.prompt('Nombre del archivo:', role.name);
    if (name === null) return;
    try {
      await withLoading(loading, saveLoadingOptions(role), async () => {
        const blob = new Blob([JSON.stringify(serializeRole(role))], { type: 'application/json' });
        const revision = store.revisionOf(role.id);
        const url = downloadBlob(blob, `${sanitizeFileName(name, 'json')}.json`);
        if (!host) return saved(role.id, revision);
        downloading.set(url, { id: role.id, revision });
        onSaved(); // the autosave does not wait for the file
      });
    } catch (error) {
      console.error(error);
      window.alert('No se ha podido guardar el archivo.');
    }
  }

  const input = filePicker('.json,application/json', async (file) => {
    const loaded = await withLoading(loading, { message: 'Cargando archivo…', ...(file.size > IMMEDIATE_OVERLAY_BYTES && { delay: 0 }) }, async (task) => {
      const role = parseRoleFile(decodeCsv(await file.arrayBuffer()));
      // Placed before it enters the store: no undo step, not an unsaved change.
      await layoutIfUnplacedAsync(role, { signal: task.signal });
      store.addLoadedRole(role);
      return role;
    });
    // After the loading screen, which gives back to the page what was blocked when it came.
    if (loaded) onLoaded?.(loaded);
  });
  document.body.append(input);

  return { save, load: () => input.click() };
}
