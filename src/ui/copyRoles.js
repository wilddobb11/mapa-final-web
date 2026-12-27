// "Copiar roles a mi cuenta": which of the roles that guests keep on this computer go to the account. They are
// copies: the ones of the guest are only read.

import { openStorage } from '../model/storage.js';
import { countsText } from '../model/roleSummary.js';
import { make, modal } from './dom.js';

// The roles of the guest, without the example nobody touched.
export async function guestRoles() {
  const storage = await openStorage();
  if (!storage) return [];
  const loaded = await storage.load();
  storage.close();
  return (loaded.roles ?? []).filter((r) => r.modifiedAt || r.name !== 'Ejemplo');
}

// Resolves to the roles chosen. `room` is how many more the account admits, or null when it is not known.
export function chooseRoles(roles, room) {
  return new Promise((resolve) => {
    let chosen = [];
    const before = document.activeElement;
    const checks = roles.map((role, i) => make('input', { type: 'checkbox', checked: room === null || i < room }));
    const notice = make('p', { className: 'hint' });
    notice.setAttribute('role', 'status');
    const copy = make('button', { type: 'button', className: 'main', textContent: 'Copiar a mi cuenta' });
    const skip = make('button', { type: 'button', textContent: 'Ahora no' });
    const picked = () => roles.filter((_, i) => checks[i].checked);
    function render() {
      const n = picked().length;
      const over = room !== null && n > room;
      notice.textContent = over ? `En tu cuenta caben ${room} más.` : 'Los de este equipo se quedan como están.';
      copy.disabled = n === 0 || over;
    }
    for (const check of checks) check.addEventListener('change', render);
    const dialog = modal(
      {
        id: 'copy-title',
        title: 'Copiar roles a mi cuenta',
        className: 'layers copy-roles',
        onClose: () => {
          before?.focus?.();
          resolve(chosen);
        },
      },
      make('p', { textContent: 'En este equipo hay roles guardados como invitado. ¿Cuáles copio a tu cuenta?' }),
      make('div', { className: 'copy-list' }, ...roles.map((role, i) => make('label', { className: 'check-row' }, checks[i], make('span', {}, `${role.name} `, make('span', { className: 'hint', textContent: countsText(role) }))))),
      notice,
      make('div', { className: 'edit-row' }, copy, skip),
    );
    copy.addEventListener('click', () => {
      chosen = picked();
      dialog.close();
    });
    skip.addEventListener('click', () => dialog.close());
    render();
  });
}
