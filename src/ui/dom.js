// Small DOM helpers shared by the ui modules.

import { FileFormatError } from '../model/fileFormat.js';
import { CsvError } from '../model/csv.js';
import { RoleError } from '../model/role.js';

// A new element with those properties and children.
export function make(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

// Shows a modal dialog headed by `title`, named by it, and removed on close. `id` is the heading's and
// `onClose` runs once the dialog is gone.
export function modal({ id, title, className = 'layers', onClose }, ...children) {
  const heading = make('h2', { id, textContent: title });
  const dialog = make('dialog', { className }, heading, ...children);
  dialog.setAttribute('aria-labelledby', heading.id);
  dialog.addEventListener('close', () => {
    dialog.remove();
    onClose?.();
  });
  document.body.append(dialog);
  dialog.showModal();
  return dialog;
}

// The direction of each arrow key, in screen axes.
export const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };

// Hidden file input; calls onFile with the chosen file and tells the user when it cannot be read.
export function filePicker(accept, onFile) {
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
      const known = error instanceof FileFormatError || error instanceof CsvError || error instanceof RoleError;
      window.alert(known ? error.message : 'No se ha podido leer el archivo.');
      if (!known) console.error(error);
    }
  });
  return input;
}

// After a click that changes the whole screen, the second one of a double click must not press what is now
// under the pointer: for half a second, presses at the same point do nothing. `e` is the first click.
export function ignoreSecondClick(e) {
  if (!e?.detail) return; // from the keyboard
  const types = ['pointerdown', 'mousedown', 'click', 'dblclick'];
  const done = () => types.forEach((type) => window.removeEventListener(type, stop, true));
  const stop = (next) => {
    if (Math.hypot(next.clientX - e.clientX, next.clientY - e.clientY) > 5) return;
    next.preventDefault();
    next.stopImmediatePropagation();
    if (next.type === 'dblclick') done(); // the last event of a double click
  };
  for (const type of types) window.addEventListener(type, stop, true);
  setTimeout(done, 500);
}
