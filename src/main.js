import './styles.css';
import { createStore } from './model/store.js';
import { saveAll, loadAll, backupUnreadable } from './model/storage.js';
import { mountTopbar } from './ui/topbar.js';
import { mountCharacters } from './ui/characters.js';
import { mountMatrix } from './ui/matrix.js';
import { mountMap } from './ui/map.js';
import { exportPng } from './ui/exportPng.js';
import { createExampleRole } from './ui/example.js';
import { startTutorial, tutorialSeen } from './ui/tutorial.js';
import { createThemeButton } from './ui/theme.js';
import { createLoading } from './ui/loading.js';

const saved = loadAll();
// Stored data that cannot be loaded is copied aside before autosave may overwrite it.
const backup = saved ? 'none' : backupUnreadable();
// First run (nothing stored at all) or blocked storage: start with the example role.
const example = !saved && backup !== 'kept' ? createExampleRole() : null;
const loading = createLoading();
const store = createStore(example ? { roles: [example], activeId: example.id } : saved);
mountTopbar(document.getElementById('topbar'), store, {
  onExport: () => exportPng(map.exportCanvas(), store.activeRole().name),
  unsaved: document.getElementById('unsaved'),
  themeButton: createThemeButton(() => map.redraw()), // only called after the map is mounted
  loading,
});
mountCharacters(document.getElementById('characters'), store);
mountMatrix(document.getElementById('matrix'), store);
const map = mountMap(document.getElementById('map'), store, { loading });

// Panel tabs: show one container at a time.
const tabs = [
  { button: document.getElementById('tab-characters'), panel: document.getElementById('characters') },
  { button: document.getElementById('tab-matrix'), panel: document.getElementById('matrix') },
];
for (const tab of tabs) {
  tab.button.addEventListener('click', () => {
    for (const other of tabs) {
      const on = other === tab;
      other.button.setAttribute('aria-selected', String(on));
      other.panel.hidden = !on;
    }
  });
}

// Deferred so the alert does not interrupt the event that caused it.
const warn = (message) => setTimeout(() => window.alert(message), 0);

if (backup === 'kept') {
  warn('No se han podido recuperar los datos del autoguardado. Se ha guardado una copia sin modificar en el navegador.');
} else if (backup === 'failed') {
  warn('El autoguardado no está disponible en este navegador. Usa «Guardar» para no perder tus cambios.');
}

// Autosave. It stays off when unreadable data could not be copied, so that data is not overwritten.
if (backup !== 'failed') {
  const messages = {
    failed: 'No se ha podido autoguardar. Usa «Guardar» para no perder tus cambios.',
    conflict:
      'Otra pestaña ha cambiado los datos guardados, así que esta ya no autoguarda. ' +
      'Si quieres conservar los cambios de esta pestaña, usa «Guardar»; después, recárgala.',
  };
  const warned = new Set(); // each problem is reported once
  store.subscribe(() => {
    const { roles, activeId } = store.getState();
    const result = saveAll(roles, activeId, store.isDirty);
    if (result === 'saved' || warned.has(result)) return;
    warned.add(result);
    warn(messages[result]);
  });
}

if (!tutorialSeen()) startTutorial();

window.addEventListener('beforeunload', (e) => {
  if (!store.isDirty()) return;
  e.preventDefault();
  e.returnValue = '';
});
