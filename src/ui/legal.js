// The links to the terms and the privacy page (pages/), which are published beside the page.

import { OWNER, RETURN_TO } from '../cloud/config.js';
import { make } from './dom.js';

// `signingUp`: with what has to be known before creating an account.
export function legalLinks(signingUp = false) {
  const link = (name) => make('a', { href: new URL(`${name}.html`, RETURN_TO).href, target: '_blank', rel: 'noopener', textContent: name });
  if (!signingUp) return make('p', { className: 'hint legal' }, link('condiciones'), ' · ', link('privacidad'));
  return make(
    'p',
    { className: 'hint legal' },
    `Guardamos tu correo y tus roles solo para darte la cuenta, que puedes eliminar cuando quieras.${OWNER ? ` Responsable: ${OWNER}.` : ''} Al crearla confirmas que tienes al menos 16 años y aceptas las `,
    link('condiciones'),
    ' y autorizas el uso de tus datos que explica la ',
    link('privacidad'),
    '.',
  );
}
