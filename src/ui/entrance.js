// The entrance: log in, create an account, recover the password, or go in as a guest. The accounts are not
// built yet: their forms are drawn disabled, and nothing typed is kept or sent.

import { ignoreSecondClick, make } from './dom.js';

const GUEST_KEY = 'friends:guest';

// Whether somebody already chose to go in as a guest on this computer.
export function isGuest() {
  try {
    return localStorage.getItem(GUEST_KEY) !== null;
  } catch {
    return false;
  }
}

function rememberGuest() {
  try {
    localStorage.setItem(GUEST_KEY, '1');
  } catch {
    // Blocked storage: it is asked again next time.
  }
}

const EMAIL = ['Correo', { type: 'email', autocomplete: 'username' }];
const FORMS = {
  login: {
    fields: [EMAIL, ['Contraseña', { type: 'password', autocomplete: 'current-password' }]],
    submit: 'Entrar',
    links: [['Crear cuenta', 'signup'], ['He olvidado la contraseña', 'recover']],
  },
  signup: {
    fields: [EMAIL, ['Contraseña', { type: 'password', autocomplete: 'new-password' }], ['Repite la contraseña', { type: 'password', autocomplete: 'new-password' }]],
    submit: 'Crear cuenta nueva',
    links: [['Ya tengo cuenta', 'login']],
  },
  recover: {
    fields: [EMAIL],
    submit: 'Enviar correo para cambiarla',
    links: [['Volver', 'login']],
  },
};

// `behind` is what it covers, out of reach meanwhile. `onGuest()` runs after it closes.
export function mountEntrance(el, { behind, onGuest }) {
  const form = make('form', {});
  form.addEventListener('submit', (e) => e.preventDefault());
  const links = make('div', { className: 'entrance-links' });
  const guest = make('button', { type: 'button', className: 'guest', textContent: 'Entrar como invitado' });
  guest.addEventListener('click', (e) => {
    ignoreSecondClick(e);
    rememberGuest();
    el.hidden = true;
    behind.inert = false;
    onGuest();
  });

  function draw(name) {
    const { fields, submit, links: others } = FORMS[name];
    form.replaceChildren(
      ...fields.map(([label, props]) => make('label', {}, label, make('input', { ...props, disabled: true }))),
      make('button', { type: 'submit', className: 'main', textContent: submit, disabled: true }),
    );
    links.replaceChildren(
      ...others.map(([label, to]) => {
        const link = make('button', { type: 'button', textContent: label });
        link.addEventListener('click', () => {
          draw(to);
          links.firstElementChild.focus();
        });
        return link;
      }),
    );
  }

  const title = make('h1', { id: 'entrance-title', textContent: 'Mapa de relaciones', tabIndex: -1 });
  const status = make('p', { className: 'entrance-notice', textContent: 'Las cuentas aún no están disponibles. De momento, entra como invitado.' });
  status.setAttribute('role', 'status');
  el.replaceChildren(
    make(
      'div',
      { className: 'entrance-card' },
      title,
      make('p', { className: 'hint', textContent: 'Personajes, relaciones y mapas de tus partidas de rol.' }),
      status,
      form,
      links,
      make('p', { className: 'entrance-or', textContent: 'o' }),
      guest,
      make('p', { className: 'hint', textContent: 'Sin registro. Tus roles se guardan solo en este equipo.' }),
    ),
  );

  return {
    show() {
      draw('login');
      el.hidden = false;
      behind.inert = true;
      title.focus();
    },
  };
}
