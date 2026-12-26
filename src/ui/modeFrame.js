// What shows that a physical map is being drawn on or covered with fog: a colored border and a strip that
// names the mode, holds its bar and leaves it. Players see only the bar.
import { make } from './dom.js';

const NAMES = { draw: 'Modo dibujo', fog: 'Modo niebla' };

// `bars` are the bars of the modes; who made them shows one or the other.
export function createModeFrame({ leave, bars }) {
  const name = make('strong', {});
  const exit = make('button', { type: 'button', textContent: 'Salir (Esc)' });
  exit.addEventListener('click', leave);
  const el = make('div', { className: 'mode-frame', hidden: true });
  const strip = make('div', { className: 'mode-strip', hidden: true }, name, ...bars, exit);
  return {
    el,
    strip,
    // 'draw', 'fog', 'players' or null for none.
    set(mode) {
      el.hidden = !NAMES[mode];
      strip.hidden = !mode;
      name.hidden = exit.hidden = !NAMES[mode];
      if (!mode) return;
      el.dataset.mode = strip.dataset.mode = mode;
      name.textContent = NAMES[mode] ?? '';
    },
  };
}
