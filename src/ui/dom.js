// Small DOM helpers shared by the ui modules.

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
