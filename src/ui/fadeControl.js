// "Atenuar lejanas": the tick and slider in the "Aspecto" box of a map. "Relaciones" and "Mapas" each have their own, kept in the settings.
import { getFading, MAX_FADING, MIN_FADING, setFading } from '../model/settings.js';
import { make } from './dom.js';

// `tab` is 'map' or 'places'; `onChange` runs after each change. `value` is read by the drawing.
export function createFadeControl(tab, onChange) {
  let value = getFading(tab);
  const tick = make('input', { type: 'checkbox', checked: value.on });
  const slider = make('input', { type: 'range', min: MIN_FADING * 100, max: MAX_FADING * 100, step: 10, value: Math.round(value.amount * 100) });
  slider.title = 'Cuánto se atenúan';
  slider.setAttribute('aria-label', 'Cuánto se atenúan');
  slider.hidden = !value.on;
  function change() {
    value = { on: tick.checked, amount: slider.value / 100 };
    slider.hidden = !value.on;
    setFading(tab, value); // with blocked storage it lasts until the page is closed
    onChange();
  }
  tick.addEventListener('change', change);
  slider.addEventListener('input', change);
  return {
    el: make('div', { className: 'fade-control' }, make('label', {}, tick, 'Atenuar lejanas'), slider),
    set disabled(off) {
      tick.disabled = slider.disabled = off;
    },
    get value() {
      return value;
    },
  };
}
