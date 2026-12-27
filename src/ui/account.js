// "Mi cuenta": the email, the plan and logging out.

import { make, modal } from './dom.js';

// `onLogOut()` runs once the session is closed.
export async function openAccount(session, { returnFocus, onLogOut }) {
  const plan = make('p', { textContent: 'Plan: …' });
  plan.setAttribute('role', 'status');
  const close = make('button', { type: 'button', textContent: 'Cerrar' });
  const logOut = make('button', { type: 'button', textContent: 'Cerrar sesión' });
  const dialog = modal(
    { id: 'account-title', title: 'Mi cuenta', className: 'layers account', onClose: () => returnFocus.focus() },
    make('p', { textContent: session.user().email }),
    plan,
    make('div', { className: 'edit-row' }, logOut, close),
  );
  close.addEventListener('click', () => dialog.close());
  logOut.addEventListener('click', async () => {
    logOut.disabled = true;
    await session.logOut();
    dialog.close();
    onLogOut();
  });
  const usage = await session.usage();
  plan.textContent = usage ? `Plan: ${usage.plan.name}` : 'Plan: sin conexión';
}
