import './styles.css';
import { createStore } from './model/store.js';
import { mountTopbar } from './ui/topbar.js';
import { mountCharacters } from './ui/characters.js';
import { mountMatrix } from './ui/matrix.js';

const store = createStore();
mountTopbar(document.getElementById('topbar'), store);
mountCharacters(document.getElementById('characters'), store);
mountMatrix(document.getElementById('matrix'), store);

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
