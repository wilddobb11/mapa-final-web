// "Opciones" dialog: the theme, the panels at the right, the autosave interval and where "Ver cambios" highlights. Same dialog markup and keyboard behavior as the tutorial.
import { AUTOSAVE_CHOICES, getAutosaveMinutes, setAutosaveMinutes, getChangeViews, setChangeView, getLayersPanel } from '../model/settings.js';
import { make } from './dom.js';

const LABELS = { 0: 'Desactivado', 1: '1 minuto', 60: '1 hora' };
const labelOf = (minutes) => LABELS[minutes] ?? `${minutes} minutos`;
const CHANGE_LABELS = { matrix: 'Matriz', map: 'Relaciones', list: 'Lista de personajes', places: 'Mapas' };

// The "Opciones" dialog. With an `account` the saving has nothing to choose.
export function openOptions(returnFocus, { theme, onLayersPanelChange, onAutosaveChange, onChangeViewsChange, account }) {
  if (document.querySelector('dialog[open]')) return;
  const title = make('h2', { id: 'options-title', textContent: 'Opciones' });
  const select = make(
    'select',
    { id: 'options-autosave' },
    ...AUTOSAVE_CHOICES.map((m) => make('option', { value: String(m), textContent: labelOf(m) })),
  );
  select.value = String(getAutosaveMinutes());
  const themeSelect = make(
    'select',
    { id: 'options-theme' },
    make('option', { value: 'light', textContent: 'Claro' }),
    make('option', { value: 'dark', textContent: 'Oscuro' }),
  );
  themeSelect.value = theme.current();
  themeSelect.addEventListener('change', () => theme.set(themeSelect.value));
  const panelSelect = make(
    'select',
    { id: 'options-layers' },
    make('option', { value: 'dropdown', textContent: 'Sobre el mapa' }),
    make('option', { value: 'fixed', textContent: 'Fijos, al lado' }),
  );
  panelSelect.value = getLayersPanel();
  panelSelect.addEventListener('change', () => onLayersPanelChange(panelSelect.value));
  select.addEventListener('change', () => {
    const minutes = Number(select.value);
    if (setAutosaveMinutes(minutes)) onAutosaveChange(minutes);
    else select.value = String(getAutosaveMinutes());
  });
  const views = getChangeViews();
  const changeViews = make(
    'fieldset',
    { className: 'options-row' },
    make('legend', { textContent: '«Ver cambios» resalta en' }),
    ...Object.entries(CHANGE_LABELS).map(([view, label]) => {
      const check = make('input', { type: 'checkbox', checked: views[view] });
      check.addEventListener('change', () => {
        if (setChangeView(view, check.checked)) onChangeViewsChange();
        else check.checked = getChangeViews()[view];
      });
      return make('label', { className: 'check-row' }, check, label);
    }),
  );
  const close = make('button', { type: 'button', textContent: 'Cerrar' });
  const dialog = make(
    'dialog',
    { className: 'options' },
    title,
    make('div', { className: 'options-row' }, make('label', { htmlFor: themeSelect.id, textContent: 'Tema' }), themeSelect),
    make('div', { className: 'options-row' }, make('label', { htmlFor: panelSelect.id, textContent: 'Paneles de la derecha' }), panelSelect),
    ...(account
      ? []
      : [
          make('div', { className: 'options-row' }, make('label', { htmlFor: select.id, textContent: 'Autoguardar cada' }), select),
          make('p', {
            className: 'hint',
            textContent: 'Solo se guarda si hay cambios y no se guarda al cerrar la página. Usa «Guardar» para tener un archivo.',
          }),
        ]),
    changeViews,
    make('div', { className: 'tutorial-actions' }, close),
  );
  dialog.setAttribute('aria-labelledby', title.id);
  close.addEventListener('click', () => dialog.close());
  dialog.addEventListener('close', () => {
    dialog.remove();
    returnFocus?.focus(); // showModal restores focus too; this also covers a button that was re-rendered
  });
  document.body.append(dialog);
  dialog.showModal();
  themeSelect.focus();
}
