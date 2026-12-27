// Small DOM helpers shared by the ui modules.

import { FileFormatError } from '../model/fileFormat.js';
import { CsvError } from '../model/csv.js';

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
      const known = error instanceof FileFormatError || error instanceof CsvError;
      window.alert(known ? error.message : 'No se ha podido leer el archivo.');
      if (!known) console.error(error);
    }
  });
  return input;
}
