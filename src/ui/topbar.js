// The top row: menus "Archivo", "Editar" and "Ayuda", quick buttons, the views (made in index.html),
// name of the open role, the way back to "Mis roles" and the CSV of characters. The .json files are in roleFiles.js.

import { exportCharactersToCsv, importCharactersFromCsv, previewCsvImport, decodeCsv, formatImportSummary } from '../model/csv.js';
import { sanitizeFileName, downloadBlob } from './exportPng.js';
import { startTutorial } from './tutorial.js';
import { openOptions } from './options.js';
import { openAttributesDialog } from './attributes.js';
import { createMenuBar } from './menuBar.js';
import { filePicker } from './dom.js';
import { isLoadingActive, withLoading } from './loading.js';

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

// `cloud`, with an account: { save() }, what "Guardar" does then, and the notice is not of this module.
export function mountTopbar(el, store, { files, onHome, onExport, viewMenu, mapsMenu, unsaved, views, theme, onLayersPanelChange, loading, onAutosaveChange, onChangeViewsChange, cloud }) {
  function exportCsv() {
    const role = store.activeRole();
    const name = window.prompt('Nombre del archivo CSV:', role.name);
    if (name === null) return;
    // The BOM lets Excel read the accents as UTF-8.
    const blob = new Blob(['\uFEFF', exportCharactersToCsv(role)], { type: 'text/csv;charset=utf-8' });
    downloadBlob(blob, `${sanitizeFileName(name, 'csv')}.csv`);
  }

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

  const roleName = document.createElement('span');
  roleName.className = 'role-name';
  const homeButton = button('‹ Mis roles', onHome, 'Mis roles');

  const exportRole = () => files.save(store.activeRole().id);
  const save = cloud ? cloud.save : exportRole;
  const item = (label, run, more) => ({ label, run, ...more });
  const menuBar = createMenuBar([
    {
      label: 'Archivo',
      groups: () => [
        { title: 'Rol', items: [item('Atributos…', () => openAttributesDialog(store, document.activeElement))] },
        cloud
          ? { title: 'Este rol', items: [item('Guardar', save, { shortcut: 'Ctrl+S' }), item('Exportar…', exportRole)] }
          : { title: 'Copia en archivo', items: [item('Guardar…', save, { shortcut: 'Ctrl+S' })] },
        { title: 'Personajes (CSV)', items: [item('Importar…', () => csvInput.click()), item('Exportar…', exportCsv)] },
        { title: 'Imagen', items: [item('Exportar PNG…', onExport)] },
        { title: 'Aplicación', items: [item('Opciones…', () => openOptions(document.activeElement, { theme, onLayersPanelChange, onAutosaveChange, onChangeViewsChange, account: Boolean(cloud) }))] },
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
    { label: 'Ayuda', groups: () => [{ items: [item('Tutorial', () => startTutorial({ account: Boolean(cloud) }))] }] },
  ]);

  const saveButton = button('Guardar', save);
  saveButton.title = cloud ? 'Guardar en tu cuenta (Ctrl+S)' : 'Guardar en archivo (Ctrl+S)';
  const undoButton = button('↶', () => store.undo(), 'Deshacer');
  const redoButton = button('↷', () => store.redo(), 'Rehacer');
  const quick = document.createElement('div');
  quick.className = 'quick-actions';
  quick.append(saveButton, undoButton, redoButton);

  el.replaceChildren(menuBar.el, quick, roleName, unsaved, views, homeButton, csvInput);

  function render() {
    const { id, name } = store.activeRole();
    roleName.textContent = name;
    roleName.title = name;
    undoButton.disabled = !store.canUndo();
    redoButton.disabled = !store.canRedo();
    // Invisible rather than removed, so the layout (and the map under the pointer) never jumps.
    if (!cloud) unsaved.style.visibility = store.isDirty(id) ? 'visible' : 'hidden';
  }

  // Behind a modal dialog (the tutorial), the loading screen or "Mis roles", a shortcut must not act on the app.
  const blocked = () => Boolean(document.querySelector('dialog[open]')) || isLoadingActive() || document.body.classList.contains('at-home');

  document.addEventListener('keydown', (e) => {
    if (!(e.ctrlKey || e.metaKey) || e.altKey) return;
    const key = e.key.toLowerCase();
    if (key === 's' && !e.shiftKey) {
      e.preventDefault(); // never the browser's own "save page"
      // Not for players: the file name asked for is the name of the role.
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
