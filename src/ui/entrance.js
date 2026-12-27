// The entrance: log in, create an account, recover the password, or go in as a guest. Without a session
// (no project, or the Windows program) the forms of the accounts are drawn disabled.

import { IS_TEST } from '../cloud/config.js';
import { cloudMessage } from '../cloud/messages.js';
import { ignoreSecondClick, make } from './dom.js';
import { legalLinks } from './legal.js';
import { createRobotCheck } from './robotCheck.js';

const GUEST_KEY = 'friends:guest';

// Whether somebody already chose to go in as a guest on this computer.
export function isGuest() {
  try {
    return localStorage.getItem(GUEST_KEY) !== null;
  } catch {
    return false;
  }
}

// With an account, whoever comes after logging out chooses again.
export function forgetGuest() {
  try {
    localStorage.removeItem(GUEST_KEY);
  } catch {
    // Blocked storage: it was never remembered.
  }
}

function rememberGuest() {
  try {
    localStorage.setItem(GUEST_KEY, '1');
  } catch {
    // Blocked storage: it is asked again next time.
  }
}

const MIN_PASSWORD = 8; // the server asks for the same
const SENT = 'te hemos enviado un enlace';
// The server does not say when it sent nothing for having sent too many: that would tell who has an account.
const WAIT = 'Mira también en el correo no deseado. Solo podemos enviar unos pocos correos por hora: si no llega, espera una hora y pídelo una sola vez.';
const email = { key: 'email', label: 'Correo', type: 'email', autocomplete: 'username' };
const newPassword = [
  { key: 'password', label: 'Contraseña', type: 'password', autocomplete: 'new-password' },
  { key: 'repeated', label: 'Repite la contraseña', type: 'password', autocomplete: 'new-password' },
];
// `run` answers { ok, message }; `done` is what the log in form says afterwards, and without it the person is in.
const FORMS = {
  login: {
    fields: [email, { key: 'password', label: 'Contraseña', type: 'password', autocomplete: 'current-password' }],
    submit: 'Entrar',
    busy: 'Entrando…',
    links: [['Crear cuenta', 'signup'], ['He olvidado la contraseña', 'recover']],
    run: (session, values, askPass) => session.logIn(values.email, values.password, askPass),
  },
  signup: {
    fields: [email, ...newPassword],
    submit: 'Crear cuenta nueva',
    busy: 'Creando…',
    links: [['Ya tengo cuenta', 'login']],
    run: (session, values, askPass) => session.signUp(values.email, values.password, askPass),
    // The same whether or not it had an account, so as not to tell who has one.
    done: `Si ese correo no tenía ya una cuenta, ${SENT} para confirmarlo. Ábrelo y después entra aquí. ${WAIT}`,
  },
  recover: {
    fields: [email],
    submit: 'Enviar correo para cambiarla',
    busy: 'Enviando…',
    links: [['Volver', 'login']],
    run: (session, values, askPass) => session.recover(values.email, askPass),
    done: `Si hay una cuenta con ese correo, ${SENT} para cambiar la contraseña. ${WAIT}`,
  },
  // Reached only with the link of the email.
  password: {
    fields: newPassword,
    submit: 'Guardar contraseña',
    busy: 'Guardando…',
    links: [['Cancelar', 'login']],
    run: (session, values) => session.changePassword(values.password),
    done: 'Contraseña cambiada. Ya puedes entrar con ella.',
  },
};

// What is wrong before asking the server: [field, message], or null.
function mistake(name, { email, password, repeated }) {
  if (email !== undefined && !/^\S+@\S+$/.test(email.trim())) return ['email', 'Escribe un correo, como nombre@ejemplo.com.'];
  if (name === 'login' && !password) return ['password', 'Escribe la contraseña.'];
  if (repeated === undefined) return null;
  if (password.length < MIN_PASSWORD) return ['password', `La contraseña necesita al menos ${MIN_PASSWORD} caracteres.`];
  return password === repeated ? null : ['repeated', 'Las dos contraseñas no son iguales.'];
}

// `behind` is what it covers, out of reach meanwhile. `onEnter()` runs after it closes, with an account or as
// a guest; `stays()` is asked before, and answers false when the page is going to be loaded again. `session` is that of src/cloud/session.js, or null, and `check` the CHECK of src/cloud/config.js.
export function mountEntrance(el, { behind, stays, onEnter, session, check }) {
  const form = make('form', { noValidate: true });
  const links = make('div', { className: 'entrance-links' });
  const notice = make('p', { className: 'entrance-notice' });
  notice.setAttribute('role', 'status');
  const legal = make('div');
  const robotPlace = make('div');
  const robot = createRobotCheck(check, robotPlace, () => say('Completa la comprobación de que no eres un robot.'));
  let current; // the form on screen: { name, inputs, submit }

  function say(text, wrong = false) {
    notice.textContent = text;
    notice.classList.toggle('wrong', wrong);
  }

  function enter() {
    if (!stays()) return say('Cargando tus roles…');
    el.hidden = true;
    robot.cancel();
    behind.inert = false;
    form.replaceChildren(); // no password stays in the page
    onEnter();
  }

  function draw(name, typedEmail = '') {
    robot.cancel();
    const { fields, submit: label, links: others } = FORMS[name];
    const inputs = {};
    const rows = fields.map(({ key, label, ...props }) => {
      inputs[key] = make('input', { ...props, disabled: !session, value: key === 'email' ? typedEmail : '' });
      return make('label', {}, label, inputs[key]);
    });
    const submit = make('button', { type: 'submit', className: 'main', textContent: label, disabled: !session });
    current = { name, inputs, submit };
    if (session) legal.replaceChildren(legalLinks(name === 'signup' ? 'Al crear la cuenta aceptas las ' : ''));
    form.replaceChildren(...rows, submit);
    links.replaceChildren(
      ...others.map(([label, to]) => {
        const link = make('button', { type: 'button', textContent: label });
        link.addEventListener('click', () => {
          draw(to, current.inputs.email?.value);
          if (session) {
            say('');
            form.querySelector('input').focus();
          } else links.firstElementChild.focus();
        });
        return link;
      }),
    );
  }

  form.addEventListener('submit', async (e) => {
    e.preventDefault();
    const { name, inputs, submit } = current;
    if (!session || submit.disabled) return; // disabled while waiting: one request each time
    const values = Object.fromEntries(Object.entries(inputs).map(([key, input]) => [key, input.value]));
    const wrong = mistake(name, values);
    for (const [key, input] of Object.entries(inputs)) input.setAttribute('aria-invalid', String(key === wrong?.[0]));
    if (wrong) {
      say(wrong[1], true);
      inputs[wrong[0]].focus();
      return;
    }
    const { submit: label, busy, run, done } = FORMS[name];
    submit.disabled = true;
    submit.textContent = busy;
    say('');
    const answer = await run(session, values, robot.ask);
    submit.disabled = false;
    submit.textContent = label;
    if (current.submit !== submit || el.hidden) return; // meanwhile they went to another form, or in as a guest
    if (!answer.ok) {
      say(answer.message, true);
      (inputs.password ?? inputs.email).focus(); // the button lost it while it was disabled
    }
    if (answer.ok && done) {
      draw('login', values.email);
      say(done);
      form.querySelector(values.email ? '[type=password]' : 'input').focus();
    } else if (answer.ok) enter();
  });

  const guest = make('button', { type: 'button', className: 'guest', textContent: 'Entrar como invitado' });
  guest.addEventListener('click', (e) => {
    ignoreSecondClick(e);
    rememberGuest();
    enter();
  });

  const title = make('h1', { id: 'entrance-title', textContent: 'Mapa de relaciones', tabIndex: -1 });
  el.replaceChildren(
    make(
      'div',
      { className: 'entrance-card' },
      title,
      make('p', { className: 'hint', textContent: 'Personajes, relaciones y mapas de tus partidas de rol.' }),
      ...(IS_TEST ? [make('p', { className: 'hint', textContent: 'Versión de pruebas: las cuentas y sus roles pueden borrarse.' })] : []),
      notice,
      form,
      robotPlace,
      links,
      legal,
      make('p', { className: 'entrance-or', textContent: 'o' }),
      guest,
      make('p', { className: 'hint', textContent: 'Sin registro. Tus roles se guardan solo en este equipo.' }),
    ),
  );

  return {
    isHidden: () => el.hidden,
    // `from` is how the page was opened, when it was with the link of an email.
    show(from) {
      draw(from === 'recovery' ? 'password' : 'login');
      if (!session) say('Las cuentas aún no están disponibles. De momento, entra como invitado.');
      else if (from === 'recovery') say('Escribe tu contraseña nueva.');
      else if (from === 'confirmed') say('Correo confirmado. Ya puedes entrar.');
      else if (from === 'bad-link') say(cloudMessage({ code: 'bad_link' }), true);
      else say('');
      el.hidden = false;
      behind.inert = true;
      title.focus();
    },
  };
}
