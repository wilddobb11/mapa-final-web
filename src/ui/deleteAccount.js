// "Eliminar mi cuenta…": says what is lost and asks for the email before deleting it.

import { make, modal } from './dom.js';

// `remove()` deletes the account and leaves the page: { ok } or { ok: false, message }.
export function askDeleteAccount(email, { returnFocus, remove }) {
  const field = make('input', { type: 'email', autocomplete: 'off', required: true });
  const status = make('p', { className: 'hint' });
  status.setAttribute('role', 'status');
  const confirm = make('button', { type: 'submit', className: 'danger', textContent: 'Eliminar para siempre' });
  const cancel = make('button', { type: 'button', textContent: 'Cancelar' });
  const form = make(
    'form',
    { noValidate: true },
    make('label', {}, `Escribe tu correo (${email}) para confirmarlo`, field),
    status,
    make('div', { className: 'edit-row' }, confirm, cancel),
  );
  const dialog = modal(
    { id: 'delete-account-title', title: 'Eliminar mi cuenta', className: 'layers account', onClose: () => returnFocus.focus() },
    make('p', { textContent: 'Se borran tu cuenta y todos sus roles, con sus mapas e imágenes, de la nube y de este equipo. No se puede deshacer.' }),
    make('p', { textContent: 'Si quieres conservar algún rol, expórtalo antes: «Exportar…», en su tarjeta. Los roles que guardaste como invitado se quedan.' }),
    form,
  );
  cancel.addEventListener('click', () => dialog.close());
  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    if (confirm.disabled) return;
    if (field.value.trim().toLowerCase() !== email.toLowerCase()) {
      status.textContent = 'Ese correo no es el de esta cuenta.';
      field.focus();
      return;
    }
    confirm.disabled = cancel.disabled = true;
    status.textContent = 'Eliminando…';
    const { ok, message } = await remove();
    if (ok) return;
    status.textContent = message;
    confirm.disabled = cancel.disabled = false;
  });
  field.focus();
}
