// "Cambiar contraseña…", from "Mi cuenta": asks for the present one and the new one twice.

import { CHECK } from '../cloud/config.js';
import { make, modal } from './dom.js';
import { MIN_PASSWORD } from './entrance.js';
import { createRobotCheck } from './robotCheck.js';

export function askChangePassword(session, returnFocus) {
  const field = (label, autocomplete) => {
    const input = make('input', { type: 'password', autocomplete });
    return { input, row: make('label', {}, label, input) };
  };
  const present = field('Contraseña actual', 'current-password');
  const next = field('Contraseña nueva', 'new-password');
  const again = field('Repite la contraseña nueva', 'new-password');
  const status = make('p', { className: 'hint' });
  status.setAttribute('role', 'status');
  const robotPlace = make('div');
  const robot = createRobotCheck(CHECK, robotPlace, () => (status.textContent = 'Completa la comprobación de que no eres un robot.'));
  const save = make('button', { type: 'submit', textContent: 'Cambiar contraseña' });
  const close = make('button', { type: 'button', textContent: 'Cancelar' });
  const form = make('form', { className: 'fields', noValidate: true }, present.row, next.row, again.row, status, robotPlace, make('div', { className: 'edit-row' }, save, close));
  const dialog = modal(
    {
      id: 'change-password-title',
      title: 'Cambiar contraseña',
      className: 'layers account',
      onClose: () => {
        robot.cancel();
        returnFocus.focus();
      },
    },
    form,
  );
  const say = (text, input) => {
    status.textContent = text;
    input?.focus();
  };
  close.addEventListener('click', () => dialog.close());
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (save.disabled) return;
    if (!present.input.value) return say('Escribe la contraseña actual.', present.input);
    if (next.input.value.length < MIN_PASSWORD) return say(`La contraseña nueva necesita al menos ${MIN_PASSWORD} caracteres.`, next.input);
    if (next.input.value !== again.input.value) return say('Las dos contraseñas nuevas no son iguales.', again.input);
    save.disabled = true;
    say('Cambiando…');
    const answer = await session.replacePassword(present.input.value, next.input.value, robot.ask);
    save.disabled = false;
    if (!answer.ok) return say(answer.message, answer.wrong ? present.input : next.input);
    form.replaceChildren(status, make('div', { className: 'edit-row' }, close)); // no password stays in the page
    close.textContent = 'Cerrar';
    say('Contraseña cambiada. En los demás equipos habrá que volver a entrar; pueden tardar hasta una hora en pedirlo.', close);
  });
  present.input.focus();
}
