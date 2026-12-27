// "Mi cuenta": the email, the plan and logging out.

import { make, modal } from './dom.js';

// `logOut()` closes the session and leaves the page; it answers false when the person changes their mind.
export async function openAccount(session, { returnFocus, logOut }) {
  const plan = make('p', { textContent: 'Plan: …' });
  plan.setAttribute('role', 'status');
  const close = make('button', { type: 'button', textContent: 'Cerrar' });
  const leave = make('button', { type: 'button', textContent: 'Cerrar sesión' });
  const dialog = modal(
    { id: 'account-title', title: 'Mi cuenta', className: 'layers account', onClose: () => returnFocus.focus() },
    make('p', { textContent: session.user().email }),
    plan,
    make('div', { className: 'edit-row' }, leave, close),
  );
  close.addEventListener('click', () => dialog.close());
  leave.addEventListener('click', async () => {
    leave.disabled = true;
    if (await logOut()) return;
    leave.disabled = false;
    leave.focus();
  });
  const usage = await session.usage();
  plan.textContent = usage ? `Plan: ${usage.plan.name}` : 'Plan: sin conexión';
}
