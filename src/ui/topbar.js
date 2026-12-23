import { serializeRole, parseRoleFile, FileFormatError } from '../model/fileFormat.js';
import { exportCharactersToCsv, importCharactersFromCsv, previewCsvImport, decodeCsv, formatImportSummary, CsvError } from '../model/csv.js';
import { layoutIfUnplacedAsync } from '../layout/force.js';
import { sanitizeFileName, downloadBlob } from './exportPng.js';
import { startTutorial } from './tutorial.js';
import { mountOptions } from './options.js';
import { isLoadingActive, withLoading } from './loading.js';

// Files above this size show the loading overlay at once, so it can paint before the parse blocks the page; smaller ones keep the default delay and never flash it.
const IMMEDIATE_OVERLAY_BYTES = 1024 * 1024;

// Roles with more characters than this show the saving overlay at once, because serializing blocks the page and a delayed overlay could never appear.
export const IMMEDIATE_SAVE_CHARACTERS = 500;

// The same for long timelines: the file holds one table per distinct scene table.
const IMMEDIATE_SAVE_CHARACTER_TABLES = 30000;

export function saveLoadingOptions(role) {
  const tables = new Set(role.scenes.map((scene) => scene.tableId)).size;
  const large = role.characters.length > IMMEDIATE_SAVE_CHARACTERS || role.characters.length * tables > IMMEDIATE_SAVE_CHARACTER_TABLES;
  return { message: 'Guardando archivo…', ...(large && { delay: 0 }) };
}

function button(label, onClick) {
  const b = document.createElement('button');
  b.type = 'button';
  b.textContent = label;
  b.addEventListener('click', onClick);
  return b;
}

// Fields with their own text undo; checkboxes, buttons, selects, sliders and color inputs have none.
function isTextField(target) {
  return (
    target instanceof HTMLElement &&
    target.matches('input:not([type="checkbox"], [type="color"], [type="file"], [type="range"]), textarea, [contenteditable="true"]')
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

export function mountTopbar(el, store, { onExport, unsaved, themeButton, loading, onSaved, onAutosaveChange, onChangeViewsChange }) {
  async function save() {
    const role = store.activeRole();
    const name = window.prompt('Nombre del archivo:', role.name);
    if (name === null) return;
    try {
      await withLoading(loading, saveLoadingOptions(role), async () => {
        const blob = new Blob([JSON.stringify(serializeRole(role))], { type: 'application/json' });
        downloadBlob(blob, `${sanitizeFileName(name, 'json')}.json`);
        store.markSaved(role.id);
        onSaved();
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

  const optionsButton = button('Opciones', () => {});
  mountOptions(optionsButton, { onAutosaveChange, onChangeViewsChange });

  const undoButton = button('Deshacer', () => store.undo());

  el.replaceChildren(
    select,
    button('Nueva', () => {
      const n = store.getState().roles.length + 1;
      const name = window.prompt('Nombre de la nueva lista:', `Rol ${n}`);
      if (name === null) return;
      store.addRole(name.trim() || `Rol ${n}`);
    }),
    button('Renombrar', () => {
      const role = store.activeRole();
      const name = window.prompt('Nuevo nombre de la lista:', role.name);
      if (name === null || !name.trim()) return;
      store.renameRole(role.id, name.trim());
    }),
    Object.assign(button('Borrar', () => {
      const role = store.activeRole();
      if (window.confirm(`¿Borrar la lista "${role.name}" y todos sus personajes?`)) store.deleteRole(role.id);
    }), { className: 'danger' }),
    button('Tutorial', startTutorial),
    undoButton,
    button('Guardar', save),
    button('Cargar', () => loadInput.click()),
    button('Importar CSV', () => csvInput.click()),
    button('Exportar CSV', exportCsv),
    button('Exportar PNG', onExport),
    optionsButton,
    themeButton,
    loadInput,
    csvInput,
  );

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
    // Invisible rather than removed, so the layout (and the map under the pointer) never jumps.
    unsaved.style.visibility = store.isDirty(activeId) ? 'visible' : 'hidden';
  }

  document.addEventListener('keydown', (e) => {
    if ((e.ctrlKey || e.metaKey) && !e.shiftKey && !e.altKey && e.key.toLowerCase() === 'z') {
      // A modal dialog (the tutorial) is open: the app behind it must not change.
      // The loading screen is up: the shortcut would change data under a running operation.
      if (isTextField(e.target) || document.querySelector('dialog[open]') || isLoadingActive()) return;
      e.preventDefault();
      store.undo();
    }
  });

  store.subscribe(render);
  render();
}
