// Whether a new password is one of the first that anybody would try: the most used ones, the name of the app or
// the email itself.

import list from './commonPasswords.txt?raw';

const COMMON = new Set(list.split(/\r?\n/).filter((line) => line && !line.startsWith('#')));
// Those of the list are nearly all in English.
const OURS = /^(constelarol|contrase[nñ]a|colombia|minombre|teamomucho|tequiero|micuenta|qwertyui|asdfghjk)\d*$/;

export function isCommon(password, email = '') {
  const text = password.toLowerCase();
  const mail = email.trim().toLowerCase();
  return COMMON.has(text) || OURS.test(text) || /^(.)\1*$/u.test(text) || text === mail || text === mail.split('@')[0];
}
