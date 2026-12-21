// "Opciones" dialog: today only the autosave interval. Same dialog markup and keyboard behavior as the tutorial.
import { AUTOSAVE_CHOICES, getAutosaveMinutes, setAutosaveMinutes } from '../model/settings.js';

const LABELS = { 0: 'Desactivado', 1: '1 minuto', 60: '1 hora' };
const labelOf = (minutes) => LABELS[minutes] ?? `${minutes} minutos`;

function make(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

export function mountOptions(button, { onAutosaveChange }) {
  button.addEventListener('click', () => {
    if (document.querySelector('dialog[open]')) return;
    const title = make('h2', { id: 'options-title', textContent: 'Opciones' });
    const select = make(
      'select',
      { id: 'options-autosave' },
      ...AUTOSAVE_CHOICES.map((m) => make('option', { value: String(m), textContent: labelOf(m) })),
    );
    select.value = String(getAutosaveMinutes());
    select.addEventListener('change', () => {
      const minutes = Number(select.value);
      if (setAutosaveMinutes(minutes)) onAutosaveChange(minutes);
      else select.value = String(getAutosaveMinutes());
    });
    const close = make('button', { type: 'button', textContent: 'Cerrar' });
    const dialog = make(
      'dialog',
      { className: 'options' },
      title,
      make('div', { className: 'options-row' }, make('label', { htmlFor: select.id, textContent: 'Autoguardar cada' }), select),
      make('p', {
        className: 'hint',
        textContent: 'Solo se guarda si hay cambios y no se guarda al cerrar la página. Usa «Guardar» para tener un archivo.',
      }),
      make('div', { className: 'tutorial-actions' }, close),
    );
    dialog.setAttribute('aria-labelledby', title.id);
    close.addEventListener('click', () => dialog.close());
    dialog.addEventListener('close', () => {
      dialog.remove();
      button.focus(); // showModal restores focus too; this also covers a button that was re-rendered
    });
    document.body.append(dialog);
    dialog.showModal();
    select.focus();
  });
}
