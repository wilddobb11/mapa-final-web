// The questions when a role changed or was deleted on another computer while it has changes of its own here.

import { make, modal } from './dom.js';

const QUESTIONS = {
  changed: {
    title: 'Este rol ha cambiado en otro ordenador',
    text: (name) => `«${name}» tiene cambios aquí y otros distintos en la nube. ¿Con cuál te quedas?`,
    options: [
      ['copy', 'Conservar los dos', 'El tuyo queda como una copia, y el de la nube con su nombre.'],
      ['cloud', 'Cargar el de la nube', 'Se pierde lo que cambiaste aquí.'],
    ],
  },
  deleted: {
    title: 'Este rol se ha eliminado en otro ordenador',
    text: (name) => `«${name}» ya no está en tu cuenta, pero aquí tiene cambios sin guardar.`,
    options: [
      ['upload', 'Volver a guardarlo', 'Vuelve a tu cuenta como está aquí.'],
      ['delete', 'Eliminarlo también aquí', 'No se puede deshacer.'],
    ],
  },
};

// Resolves to the option chosen, or null when it is left for later.
export function askConflict(kind, name) {
  const { title, text, options } = QUESTIONS[kind];
  return new Promise((resolve) => {
    let answer = null;
    const before = document.activeElement;
    const choose = (value) => {
      answer = value;
      dialog.close();
    };
    const buttons = options.map(([value, label, hint]) => {
      const b = make('button', { type: 'button', textContent: label });
      b.addEventListener('click', () => choose(value));
      return make('div', { className: 'choice' }, b, make('span', { className: 'hint', textContent: hint }));
    });
    const later = make('button', { type: 'button', textContent: 'Decidir después' });
    later.addEventListener('click', () => choose(null));
    const dialog = modal(
      {
        id: 'conflict-title',
        title,
        className: 'layers conflict',
        onClose: () => {
          before?.focus?.();
          resolve(answer);
        },
      },
      make('p', { textContent: text(name) }),
      ...buttons,
      make('div', { className: 'edit-row' }, later),
    );
  });
}
