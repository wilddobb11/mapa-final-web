// The top row: menus "Archivo", "Editar" and "Ayuda", quick buttons, the views (made in index.html),
// list selector and file actions (.json, CSV).

import { serializeRole, parseRoleFile, FileFormatError } from '../model/fileFormat.js';
import { exportCharactersToCsv, importCharactersFromCsv, previewCsvImport, decodeCsv, formatImportSummary, CsvError } from '../model/csv.js';
import { layoutIfUnplacedAsync } from '../layout/force.js';
import { sanitizeFileName, downloadBlob } from './exportPng.js';
import { startTutorial } from './tutorial.js';
import { openOptions } from './options.js';
import { openAttributesDialog } from './attributes.js';
import { createMenuBar } from './menuBar.js';
import { isLoadingActive, withLoading } from './loading.js';

// Files above this size show the loading overlay at once, so it can paint before the parse blocks the page; smaller ones keep the default delay and never flash it.
const IMMEDIATE_OVERLAY_BYTES = 1024 * 1024;

// Roles with more characters than this show the saving overlay at once, because serializing blocks the page and a delayed overlay could never appear.
export const IMMEDIATE_SAVE_CHARACTERS = 500;

// The same for long timelines: the file holds one table per distinct scene table.
const IMMEDIATE_SAVE_CHARACTER_TABLES = 30000;

// Large lists show the loading overlay at once when saved.
export function saveLoadingOptions(role) {
  const tables = new Set(role.scenes.map((scene) => scene.tableId)).size;
  const large = role.characters.length > IMMEDIATE_SAVE_CHARACTERS || role.characters.length * tables > IMMEDIATE_SAVE_CHARACTER_TABLES;
  return { message: 'Guardando archivo…', ...(large && { delay: 0 }) };
}

function button(label, onClick, title) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  if (title) {
    b.title = title;
    b.setAttribute('aria-label', title);
  }
  b.addEventListener('click', onClick);
  return b;
}

// Fields with their own text undo; checkboxes, buttons, selects, sliders and color inputs have none.
function isTextField(target) {
  return (
    target instanceof HTMLElement &&
    target.matches('input:not([type="checkbox"], [type="radio"], [type="color"], [type="file"], [type="range"]), textarea, [contenteditable="true"]')
  );
}

// Hidden file input; calls onFile with the chosen file.
function filePicker(accept, onFile) {
  const input = document.createElement('input');
  input.type = 'file';
  input.accept = accept;
  input.hidden = true;
  input.addEventListener('change', async () => {
    const file = input.files[0];
    input.value = ''; // so the same file can be chosen again
    if (!file) return;
    try {
      await onFile(file);
    } catch (error) {
      const known = error instanceof FileFormatError || error instanceof CsvError;
      window.alert(known ? error.message : 'No se ha podido leer el archivo.');
      if (!known) console.error(error);
    }
  });
  return input;
}

export function mountTopbar(el, store, { onExport, viewMenu, mapsMenu, unsaved, views, theme, onLayersPanelChange, loading, onSaved, onAutosaveChange, onChangeViewsChange }) {
  // Inside the .exe the window tells when a download has ended, so a list counts as saved only then. A
  // browser does not tell: there it counts as soon as the download starts.
  const host = window.chrome?.webview;
  const downloading = new Map(); // download address -> the list and the version of it that was written
  function saved(id, revision) {
    // Changed since it was written: the file does not have that, so it stays unsaved.
    if (store.revisionOf(id) === revision) store.markSaved(id);
    onSaved();
  }
  host?.addEventListener('message', ({ data }) => {
    const url = typeof data === 'string' && data.startsWith('downloaded ') ? data.slice('downloaded '.length) : null;
    const file = downloading.get(url);
    if (!file) return;
    downloading.delete(url);
    saved(file.id, file.revision);
  });

  async function save() {
    const role = store.activeRole();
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

  function exportCsv() {
    const role = store.activeRole();
    const name = window.prompt('Nombre del archivo CSV:', role.name);
    if (name === null) return;
    // The BOM lets Excel read the accents as UTF-8.
    const blob = new Blob(['\uFEFF', exportCharactersToCsv(role)], { type: 'text/csv;charset=utf-8' });
    downloadBlob(blob, `${sanitizeFileName(name, 'csv')}.csv`);
  }

  const loadInput = filePicker('.json,application/json', (file) =>
    withLoading(loading, { message: 'Cargando archivo…', ...(file.size > IMMEDIATE_OVERLAY_BYTES && { delay: 0 }) }, async (task) => {
      const role = parseRoleFile(decodeCsv(await file.arrayBuffer()));
      // Placed before it enters the store: no undo step, not an unsaved change.
      await layoutIfUnplacedAsync(role, { signal: task.signal });
      store.addLoadedRole(role);
    }),
  );

  const csvInput = filePicker('.csv,text/csv', async (file) => {
    const result = await withLoading(loading, { message: 'Importando CSV…' }, async () => {
      const text = decodeCsv(await file.arrayBuffer());
      // Previewed first: an import that adds nothing leaves no undo step.
      const preview = previewCsvImport(store.activeRole(), text);
      if (preview.added > 0) store.commit((role) => importCharactersFromCsv(role, text));
      return preview;
    });
    window.alert(formatImportSummary(result));
  });

  const select = document.createElement('select');
  select.setAttribute('aria-label', 'Lista activa');
  select.addEventListener('change', () => store.setActive(select.value));
  const listLabel = document.createElement('label');
  listLabel.className = 'list-select';
  listLabel.append('Lista: ', select);

  function newList() {
    const n = store.getState().roles.length + 1;
    const name = window.prompt('Nombre de la nueva lista:', `Rol ${n}`);
    if (name === null) return;
    store.addRole(name.trim() || `Rol ${n}`);
  }

  function renameList() {
    const role = store.activeRole();
    const name = window.prompt('Nuevo nombre de la lista:', role.name);
    if (name === null || !name.trim()) return;
    store.renameRole(role.id, name.trim());
  }

  function deleteList() {
    const role = store.activeRole();
    if (window.confirm(`¿Borrar la lista "${role.name}" y todos sus personajes?`)) store.deleteRole(role.id);
  }

  const item = (label, run, more) => ({ label, run, ...more });
  const menuBar = createMenuBar([
    {
      label: 'Archivo',
      groups: () => [
        { title: 'Lista', items: [item('Nueva…', newList), item('Renombrar…', renameList), item('Atributos…', () => openAttributesDialog(store, document.activeElement)), item('Borrar…', deleteList, { danger: true })] },
        { title: 'Copia en archivo', items: [item('Cargar…', () => loadInput.click()), item('Guardar…', save, { shortcut: 'Ctrl+S' })] },
        { title: 'Personajes (CSV)', items: [item('Importar…', () => csvInput.click()), item('Exportar…', exportCsv)] },
        { title: 'Imagen', items: [item('Exportar PNG…', onExport)] },
        { title: 'Aplicación', items: [item('Opciones…', () => openOptions(document.activeElement, { theme, onLayersPanelChange, onAutosaveChange, onChangeViewsChange }))] },
      ],
    },
    {
      label: 'Editar',
      groups: () => [
        {
          items: [
            item('Deshacer', () => store.undo(), { shortcut: 'Ctrl+Z', disabled: !store.canUndo() }),
            item('Rehacer', () => store.redo(), { shortcut: 'Ctrl+Y', disabled: !store.canRedo() }),
          ],
        },
      ],
    },
    { label: 'Ver', groups: viewMenu },
    { label: 'Mapas', groups: mapsMenu },
    { label: 'Ayuda', groups: () => [{ items: [item('Tutorial', startTutorial)] }] },
  ]);

  const saveButton = button('Guardar', save);
  saveButton.title = 'Guardar en archivo (Ctrl+S)';
  const undoButton = button('↶', () => store.undo(), 'Deshacer');
  const redoButton = button('↷', () => store.redo(), 'Rehacer');
  const quick = document.createElement('div');
  quick.className = 'quick-actions';
  quick.append(saveButton, undoButton, redoButton);

  el.replaceChildren(menuBar.el, quick, unsaved, views, listLabel, loadInput, csvInput);

  function render() {
    const { roles, activeId } = store.getState();
    select.replaceChildren(
      ...roles.map((r) => {
        const o = document.createElement('option');
        o.value = r.id;
        o.textContent = r.name;
        return o;
      }),
    );
    select.value = activeId;
    undoButton.disabled = !store.canUndo();
    redoButton.disabled = !store.canRedo();
    // Invisible rather than removed, so the layout (and the map under the pointer) never jumps.
    unsaved.style.visibility = store.isDirty(activeId) ? 'visible' : 'hidden';
  }

  // Behind a modal dialog (the tutorial) or the loading screen, a shortcut must not act on the app.
  const blocked = () => Boolean(document.querySelector('dialog[open]')) || isLoadingActive();

  document.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === 's' && !e.shiftKey) {
      e.preventDefault(); // never the browser's own "save page"
      // Not for players: the file name asked for is the name of the list.
      if (e.repeat || blocked() || document.body.classList.contains('players')) return;
      // Leaving the field first applies what was typed in it.
      const field = document.activeElement;
      field?.blur();
      if (field?.isConnected) field.focus();
      save();
      return;
    }
    const redo = (key === 'y' && !e.shiftKey) || (key === 'z' && e.shiftKey);
    if (!redo && !(key === 'z' && !e.shiftKey)) return;
    if (isTextField(e.target) || blocked()) return;
    e.preventDefault();
    store[redo ? 'redo' : 'undo']();
  });

  store.subscribe(() => menuBar.close()); // its disabled items may no longer be right
  store.subscribe(render);
  render();
}
