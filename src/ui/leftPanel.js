// Folds and unfolds the panel at the left (search and characters), which leaves its room to the maps.
import { getPanelFolded, setPanelFolded } from '../model/settings.js';
import { make } from './dom.js';

// `actions` is where the button goes. Returns the way to unfold it.
export function mountLeftPanel(panel, actions) {
  let folded = getPanelFolded();
  const button = make('button', { type: 'button', className: 'icon fold' });
  button.setAttribute('aria-controls', 'search characters');

  function apply() {
    panel.classList.toggle('folded', folded);
    button.textContent = folded ? 'Personajes' : '‹';
    button.title = folded ? 'Mostrar los personajes' : 'Plegar los personajes';
    button.setAttribute('aria-label', button.title);
    button.setAttribute('aria-expanded', String(!folded));
  }

  function fold(on) {
    folded = on;
    setPanelFolded(on);
    apply();
  }
  button.addEventListener('click', () => fold(!folded)); // the button stays, and the focus with it
  actions.append(button);
  apply();
  return { button, isFolded: () => folded };
}
