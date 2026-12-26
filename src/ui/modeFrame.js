// The frame over a physical map while it is drawn on or covered with fog: a colored border and a strip that
// names the mode and leaves it.
import { make } from './dom.js';

const NAMES = { draw: 'Modo dibujo', fog: 'Modo niebla' };

export function createModeFrame({ leave }) {
  const name = make('strong', {});
  const exit = make('button', { type: 'button', textContent: 'Salir (Esc)' });
  exit.addEventListener('click', leave);
  const el = make('div', { className: 'mode-frame', hidden: true }, make('div', { className: 'mode-strip' }, name, exit));
  return {
    el,
    // 'draw', 'fog', or null for none.
    set(mode) {
      el.hidden = !mode;
      if (!mode) return;
      el.dataset.mode = mode;
      name.textContent = NAMES[mode];
    },
  };
}
