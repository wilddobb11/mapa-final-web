// The account of this computer: log in, create one, recover the password, log out. The only module that
// speaks to the server about it; every action answers { ok: true } or { ok: false, message }.

import { createClient } from '@supabase/supabase-js';
import { cloudMessage } from './messages.js';
import { isCommon } from './passwords.js';

const STORAGE_KEY = 'friends:session';
const TIMEOUT_MS = 15000;

// Answers that only an email with an account gets: as if it had been sent, not to tell who has one.
const TOO_MANY = 'over_email_send_rate_limit';
const hiding = (answer, ...codes) => (codes.includes(answer.error?.code) ? { error: null } : answer);

// What the link of an email brings in the address: null, or { kind } 'confirmed', 'bad-link' or 'recovery',
// this one with its tokens.
export function readLink(hash) {
  const data = new URLSearchParams(hash.replace(/^#/, ''));
  if (data.has('error_code') || data.has('error_description')) return { kind: 'bad-link' };
  const access_token = data.get('access_token');
  const refresh_token = data.get('refresh_token');
  if (!access_token || !refresh_token) return null;
  // Confirming does not log in: anybody could send a link of an account of their own, and whoever opened it
  // would keep their roles there.
  return data.get('type') === 'recovery' ? { kind: 'recovery', access_token, refresh_token } : { kind: 'confirmed' };
}

// `recovery` is a second client that keeps nothing, for the link of a forgotten password. `start` says how
// the page was opened: 'none', 'in' or the kind of the link.
// `blocked`: the browser keeps nothing, so the session would end on reaching the roles of the account.
export function createSession({ client, recovery, link, storage, storageKey, redirectTo, blocked = false }) {
  const listeners = new Set();
  let user = null;
  let linkUsed = false;

  function setUser(next) {
    const changed = next?.id !== user?.id || next?.email !== user?.email;
    user = next ? { id: next.id, email: next.email } : null;
    if (changed) for (const fn of listeners) fn(user);
  }

  // Read directly, not asked to the library: with an old session and no connection it takes half a minute.
  function storedUser() {
    try {
      return JSON.parse(storage.getItem(storageKey))?.user ?? null;
    } catch {
      return null;
    }
  }
  setUser(storedUser());

  // Renewals, and what happens in other tabs. Only being told to log out ends the session, not a failed renewal.
  client.auth.onAuthStateChange((event, session) => {
    if (event === 'SIGNED_OUT') setUser(null);
    else if (session) setUser(session.user);
  });

  // `work` returns the answer of the library, or throws its error.
  async function action(work) {
    try {
      const { error } = await work();
      if (error) throw error;
      return { ok: true };
    } catch (error) {
      return { ok: false, message: cloudMessage(error), ...(error.code === 'wrong_password' && { wrong: true }) };
    }
  }

  // `askPass()` brings the pass of the check against robots, or undefined where there is none.
  const noPass = async () => undefined;

  return {
    start: link?.kind ?? (user ? 'in' : 'none'),
    user: () => user,
    // Whether the session is of that account now, also in the storage, where another tab may have just changed it.
    isOf: (id) => user?.id === id && storedUser()?.id === id,
    subscribe(fn) {
      listeners.add(fn);
      return () => listeners.delete(fn);
    },
    logIn: (email, password, askPass = noPass) =>
      action(async () => {
        if (blocked) throw { code: 'storage_blocked' };
        const answer = await client.auth.signInWithPassword({ email: email.trim(), password, options: { captchaToken: await askPass() } });
        if (!answer.error) setUser(answer.data.user);
        return answer;
      }),
    // Answers the same when the email already has an account: otherwise anybody could find out who has one.
    signUp: (email, password, askPass = noPass) =>
      action(async () => {
        if (isCommon(password, email)) throw { code: 'common_password' };
        const open = await client.rpc('registration_open');
        if (open.error) return open;
        if (!open.data) throw { code: 'registration_closed' };
        const answer = await client.auth.signUp({ email: email.trim(), password, options: { emailRedirectTo: redirectTo, captchaToken: await askPass() } });
        return hiding(answer, 'user_already_exists', TOO_MANY);
      }),
    recover: (email, askPass = noPass) =>
      action(async () => hiding(await client.auth.resetPasswordForEmail(email.trim(), { redirectTo, captchaToken: await askPass() }), TOO_MANY)),
    // With the link of the email. It does not log in: the new password is asked at the entrance.
    changePassword: (password) =>
      action(async () => {
        if (isCommon(password)) throw { code: 'common_password' };
        if (!linkUsed) {
          const { access_token, refresh_token } = link;
          const opened = await recovery.auth.setSession({ access_token, refresh_token });
          if (opened.error) return opened;
          linkUsed = true;
        }
        const answer = await recovery.auth.updateUser({ password });
        if (!answer.error) await recovery.auth.signOut();
        return answer;
      }),
    // From inside. The present one is proved here too: the server may not be set to ask for it. With the change the
    // server closes the other sessions of the account. `wrong` in the answer: it was not the present one.
    replacePassword: (present, next, askPass = noPass) =>
      action(async () => {
        if (isCommon(next, user.email)) throw { code: 'common_password' };
        const proof = await recovery.auth.signInWithPassword({ email: user.email, password: present, options: { captchaToken: await askPass() } });
        if (proof.error) throw proof.error.code === 'invalid_credentials' ? { code: 'wrong_password' } : proof.error;
        return client.auth.updateUser({ password: next, current_password: present });
      }),
    // { plan, roles, bytes } of the account, or null if it cannot be known now.
    async usage() {
      try {
        return (await client.rpc('my_usage')).data;
      } catch {
        return null;
      }
    },
    // Without connection the session is forgotten here all the same.
    logOut: () =>
      action(async () => {
        const { error } = await client.auth.signOut({ scope: 'local' });
        if (error) storage.removeItem(storageKey);
        setUser(null);
        return { error: null };
      }),
  };
}

// The storage of the browser, or null where it is blocked.
function openStorage() {
  try {
    localStorage.getItem(STORAGE_KEY);
    return localStorage;
  } catch {
    return null;
  }
}

// What is waited for: more for what is large, at 200 kbit/s at least.
function timeoutFor(input, { body, method = 'GET' }) {
  const size = body?.size ?? body?.length ?? (body instanceof FormData ? [...body.values()].reduce((n, v) => n + (v.size ?? v.length), 0) : 0);
  const reading = method === 'GET' && !String(input).includes('/auth/') ? 60000 : 0;
  return Math.max(TIMEOUT_MS + size / 25, reading);
}

// The session of the real page. Takes the link out of the address, for a reload not to use it again.
// `client` is for src/cloud/server.js.
export function connect({ url, key }, redirectTo) {
  const link = readLink(location.hash);
  if (link) history.replaceState(null, '', location.pathname + location.search);
  const waitFetch = (input, init = {}) => {
    const limit = AbortSignal.timeout(timeoutFor(input, init));
    return fetch(input, { ...init, signal: init.signal ? AbortSignal.any([init.signal, limit]) : limit });
  };
  const kept = openStorage();
  const storage = kept ?? { getItem: () => null, setItem() {}, removeItem() {} };
  const auth = { flowType: 'implicit', detectSessionInUrl: false, storage };
  const global = { fetch: waitFetch };
  // Without the retries of the library: they hide for seconds that there is no connection, and sync.js has its own.
  const client = createClient(url, key, { db: { retry: false }, global, auth: { ...auth, storageKey: STORAGE_KEY } });
  const session = createSession({
    client,
    recovery: createClient(url, key, { global, auth: { ...auth, storageKey: `${STORAGE_KEY}-link`, persistSession: false, autoRefreshToken: false } }),
    link,
    storage,
    storageKey: STORAGE_KEY,
    redirectTo,
    blocked: !kept,
  });
  return { ...session, client };
}
