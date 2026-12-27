// "Mi cuenta": the email, the plan with its limits, copying the roles of the guest, changing the password,
// logging out and deleting the account.

import { megas } from '../cloud/limits.js';
import { askChangePassword } from './changePassword.js';
import { askDeleteAccount } from './deleteAccount.js';
import { make, modal } from './dom.js';
import { legalLinks } from './legal.js';

// `logOut()` closes the session and leaves the page; it answers false when the person changes their mind;
// `copyRoles()` offers the roles of the guest; `removeAccount()` deletes the account.
export async function openAccount(session, { returnFocus, logOut, copyRoles, removeAccount }) {
  const plan = make('p', { textContent: 'Plan: …' });
  plan.setAttribute('role', 'status');
  const copy = make('button', { type: 'button', textContent: 'Copiar roles de este equipo…' });
  copy.addEventListener('click', () => {
    dialog.close();
    copyRoles();
  });
  const password = make('button', { type: 'button', textContent: 'Cambiar contraseña…' });
  password.addEventListener('click', () => {
    dialog.close();
    askChangePassword(session, returnFocus);
  });
  const remove = make('button', { type: 'button', className: 'danger', textContent: 'Eliminar mi cuenta…' });
  remove.addEventListener('click', () => {
    dialog.close();
    askDeleteAccount(session.user().email, { returnFocus, remove: removeAccount });
  });
  const close = make('button', { type: 'button', textContent: 'Cerrar' });
  const leave = make('button', { type: 'button', textContent: 'Cerrar sesión' });
  const dialog = modal(
    { id: 'account-title', title: 'Mi cuenta', className: 'layers account', onClose: () => returnFocus.focus() },
    make('p', { textContent: session.user().email }),
    plan,
    make('div', { className: 'edit-row' }, copy, password),
    make('div', { className: 'edit-row' }, leave, close),
    make('div', { className: 'edit-row' }, remove),
    legalLinks(),
  );
  close.addEventListener('click', () => dialog.close());
  leave.addEventListener('click', async () => {
    leave.disabled = true;
    leave.textContent = 'Cerrando…';
    if (await logOut()) return;
    leave.disabled = false;
    leave.textContent = 'Cerrar sesión';
    leave.focus();
  });
  const usage = await session.usage();
  plan.textContent = usage
    ? `Plan: ${usage.plan.name}. Hasta ${usage.plan.max_roles} roles de ${usage.plan.max_characters} personajes, ${usage.plan.max_scenes} escenas y ${usage.plan.max_maps} mapas. Usas ${megas(usage.bytes)} de ${megas(usage.plan.max_account_bytes)}.`
    : 'Plan: sin conexión';
}
