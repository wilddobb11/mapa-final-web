// What went wrong with the server, in Spanish. The text of the server is never shown.

import { IN_PROGRAM } from './config.js';

const MESSAGES = {
  invalid_credentials: 'El correo o la contraseña no son correctos.',
  email_not_confirmed: 'Falta confirmar el correo: abre el enlace que te enviamos. Si no lo encuentras, crea la cuenta otra vez y te enviaremos otro.',
  registration_closed: 'De momento no se admiten más cuentas. Puedes entrar como invitado.',
  signup_disabled: 'De momento no se admiten más cuentas. Puedes entrar como invitado.',
  weak_password: 'La contraseña es demasiado débil: usa al menos 8 caracteres.',
  common_password: 'Esa contraseña es muy conocida o fácil de adivinar. Prueba con varias palabras seguidas.',
  wrong_password: 'La contraseña actual no es correcta.',
  same_password: 'La contraseña nueva tiene que ser distinta de la anterior.',
  email_address_invalid: 'Ese correo no es válido.',
  validation_failed: 'Ese correo no es válido.',
  email_address_not_authorized: 'Todavía no podemos enviar correos a esa dirección. Puedes entrar como invitado.',
  signed_out: 'La sesión se ha cerrado. Inicia sesión otra vez.',
  offline: 'No hay conexión con el servidor.',
  conflict: 'Este rol ha cambiado en otro ordenador. Pulsa «Guardar» para decidir con cuál te quedas.',
  deleted: 'Este rol se ha eliminado en otro ordenador. Pulsa «Guardar» para decidir qué haces.',
  newer_version: `Este rol se guardó con una versión más nueva de la aplicación. ${IN_PROGRAM ? 'Consigue la versión nueva del programa.' : 'Recarga la página para tenerla.'}`,
  unreadable: 'Este rol no se puede leer. Sigue guardado en la nube, sin cambios.',
  missing_image: 'Falta una imagen de este rol en la nube. Inténtalo otra vez dentro de un rato.',
  limit_name: 'El nombre del rol es demasiado largo: admite 200 caracteres.',
  too_many_images: 'Se están subiendo demasiadas imágenes a la vez. Se intentará otra vez dentro de un rato.',
  server_full: 'El servidor está lleno por ahora. Tus cambios siguen guardados en este equipo.',
  storage_blocked: `${IN_PROGRAM ? 'No se pueden guardar datos en este equipo' : 'Este navegador no deja guardar datos'}, y una cuenta los necesita. Puedes entrar como invitado.`,
  over_request_rate_limit: 'Demasiados intentos seguidos. Espera unos minutos.',
  robot_check: 'No hemos podido comprobar que no eres un robot. Mira si tienes conexión, o si algo bloquea la comprobación, e inténtalo otra vez.',
  bad_link: 'El enlace ha caducado o ya se ha usado. Si ya confirmaste el correo, prueba a entrar; si no, pide otro.',
};
for (const code of ['otp_expired', 'session_not_found', 'session_expired', 'refresh_token_not_found', 'bad_jwt', 'user_not_found']) MESSAGES[code] = MESSAGES.bad_link;
MESSAGES.captcha_failed = MESSAGES.robot_check;

const OFFLINE = 'No hay conexión con el servidor. Puedes entrar como invitado.';
const UNKNOWN = 'No se ha podido completar. Inténtalo otra vez dentro de un rato.';

// `error` is that of the library, or { code } with one of ours.
export function cloudMessage(error) {
  if (MESSAGES[error?.code]) return MESSAGES[error.code];
  if (error?.name === 'AuthRetryableFetchError' || /fetch|network|load failed|timed? ?out|abort/i.test(`${error?.name} ${error?.message}`)) return OFFLINE;
  return UNKNOWN;
}
