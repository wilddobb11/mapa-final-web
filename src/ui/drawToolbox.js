// The toolboxes over the map, at its left: the icons they share and the one of "Dibujar", with the color and
// the size.
import { make } from './dom.js';

// Line width, eraser radius and text size, in map units. Each is remembered apart.
const RANGES = {
  draw: { label: 'Grosor', min: 1, max: 60, value: 8 },
  erase: { label: 'Tamaño de la goma', min: 5, max: 100, value: 25 },
  text: { label: 'Tamaño del texto', min: 10, max: 96, value: 28 },
};
const KINDS = { move: null, select: null, erase: 'erase', text: 'text' }; // any other tool draws

export function createSizes() {
  const sizes = structuredClone(RANGES);
  const of = (tool) => (KINDS[tool] === null ? null : sizes[KINDS[tool] ?? 'draw']);
  return {
    // { label, min, max, value } of that tool, or null when it has no size.
    of,
    set(tool, value) {
      const size = of(tool);
      if (size) size.value = Math.min(size.max, Math.max(size.min, value));
    },
  };
}

// The strokes of each icon, on a 24 x 24 square.
const ICONS = {
  move: 'M12 3v18M3 12h18M9 6l3-3 3 3M9 18l3 3 3-3M6 9l-3 3 3 3M18 9l3 3-3 3',
  select: 'M6 3l13 10-6 .8L9.5 20z',
  brush: 'M20 4L10.5 13.5M10 13.5c-2 0-3 1.3-3 3 0 1.5-1 2.5-3 3 4 1.3 8 .3 8-3.5 0-1.3-.8-2.5-2-2.5z',
  line: 'M5 19L19 5',
  rect: 'M4 6h16v12H4z',
  circle: 'M12 4a8 8 0 1 0 0 16a8 8 0 1 0 0-16z',
  polygon: 'M12 3l9 7-3.5 10h-11L3 10z',
  text: 'M5 7V4h14v3M12 4v16M9 20h6',
  pin: 'M12 21c-4-5-6-8-6-11a6 6 0 0 1 12 0c0 3-2 6-6 11zM12 8a2 2 0 1 0 0 4a2 2 0 1 0 0-4z',
  place: 'M4 11l8-7 8 7M6 10v10h12V10M10 20v-6h4v6',
  erase: 'M8.5 20L4 15.5a2 2 0 0 1 0-3L12.5 4a2 2 0 0 1 3 0L20 8.5a2 2 0 0 1 0 3L11.5 20zM8.5 8l7.5 7.5M8.5 20H20',
};

// A tool as an icon, called by its label.
export function iconButton(name, label, onClick) {
  const b = make('button', { type: 'button', title: label });
  b.setAttribute('aria-label', label);
  b.dataset.tool = name;
  b.innerHTML = `<svg viewBox="0 0 24 24" aria-hidden="true"><path d="${ICONS[name]}"/></svg>`;
  b.addEventListener('click', onClick);
  return b;
}

// `tools` are [name, label] pairs; `onTool(name)`, `onColor()` and `onSize()` run after each choice.
export function createToolbox(tools, { ink, onTool, onColor, onSize }) {
  const sizes = createSizes();
  let shown = null; // the tool the slider is for
  const buttons = tools.map(([name, label]) => iconButton(name, label, () => onTool(name)));
  const color = make('input', { type: 'color', value: ink, title: 'Color' });
  color.setAttribute('aria-label', 'Color');
  color.addEventListener('change', onColor);
  const slider = make('input', { type: 'range' });
  const number = make('output', {});
  slider.addEventListener('input', () => {
    sizes.set(shown, Number(slider.value));
    number.textContent = slider.value;
    onSize();
  });

  return {
    el: make('div', { className: 'toolbox draw-tools', hidden: true }, ...buttons, color, make('div', { className: 'draw-size' }, number, slider)),
    get color() {
      return color.value;
    },
    sizeOf: (tool) => sizes.of(tool)?.value,
    // Shows which tool is on, with its size.
    sync(tool) {
      shown = tool;
      for (const b of buttons) b.setAttribute('aria-pressed', String(b.dataset.tool === tool));
      const size = sizes.of(tool);
      slider.disabled = !size;
      number.textContent = size?.value ?? '';
      if (!size) return;
      Object.assign(slider, { min: size.min, max: size.max, title: size.label });
      slider.value = size.value;
      slider.setAttribute('aria-label', size.label);
    },
  };
}
