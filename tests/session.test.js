import { describe, it, expect, vi, beforeEach } from 'vitest';
import { createSession, readLink } from '../src/cloud/session.js';
import { cloudMessage } from '../src/cloud/messages.js';

const user = { id: 'u1', email: 'ana@example.test' };
const fail = (code, status = 400) => ({ data: {}, error: { name: 'AuthApiError', code, status, message: 'English text of the server' } });

function fakeClient(answers = {}) {
  let listener;
  const auth = {
    signInWithPassword: vi.fn(async () => answers.signIn ?? { data: { user, session: { user } }, error: null }),
    signUp: vi.fn(async () => answers.signUp ?? { data: { user, session: null }, error: null }),
    resetPasswordForEmail: vi.fn(async () => answers.reset ?? { data: {}, error: null }),
    setSession: vi.fn(async () => answers.setSession ?? { data: { user, session: { user } }, error: null }),
    updateUser: vi.fn(async () => answers.update ?? { data: { user }, error: null }),
    signOut: vi.fn(async () => answers.signOut ?? { error: null }),
    onAuthStateChange: vi.fn((fn) => (listener = fn)),
  };
  return { auth, rpc: vi.fn(async () => answers.open ?? { data: true, error: null }), emit: (event, session) => listener(event, session) };
}

let stored;
const storage = { getItem: () => stored, removeItem: vi.fn(() => (stored = null)) };
beforeEach(() => {
  stored = null;
  storage.removeItem.mockClear();
});
const make = (answers, link = '') => {
  const client = fakeClient(answers);
  const recovery = fakeClient(answers);
  return { client, recovery, session: createSession({ client, recovery, link: readLink(link), storage, storageKey: 'k', redirectTo: 'https://page/' }) };
};

describe('a browser that keeps nothing', () => {
  it('says that an account cannot be used, without asking the server', async () => {
    const client = fakeClient();
    const session = createSession({ client, recovery: client, link: null, storage, storageKey: 'k', redirectTo: '', blocked: true });
    expect(await session.logIn('a@b.c', 'x')).toEqual({ ok: false, message: expect.stringContaining('no deja guardar datos') });
    expect(client.auth.signInWithPassword).not.toHaveBeenCalled();
  });
});

describe('the check against robots', () => {
  const askPass = async () => 'pass';
  it('its pass goes in the three requests that anybody can make', async () => {
    const { session, client } = make();
    await session.logIn('a@b.c', 'una-clave', askPass);
    await session.signUp('a@b.c', 'una-clave', askPass);
    await session.recover('a@b.c', askPass);
    expect(client.auth.signInWithPassword.mock.calls[0][0].options.captchaToken).toBe('pass');
    expect(client.auth.signUp.mock.calls[0][0].options.captchaToken).toBe('pass');
    expect(client.auth.resetPasswordForEmail.mock.calls[0][1].captchaToken).toBe('pass');
  });
  it('is not asked when no account can be created', async () => {
    const { session } = make({ open: { data: false, error: null } });
    const ask = vi.fn(askPass);
    await session.signUp('a@b.c', 'una-clave', ask);
    expect(ask).not.toHaveBeenCalled();
  });
  it('without a pass nothing is asked to the server, and it says why', async () => {
    const { session, client } = make();
    const answer = await session.logIn('a@b.c', 'x', () => Promise.reject({ code: 'robot_check' }));
    expect(answer).toEqual({ ok: false, message: expect.stringContaining('no eres un robot') });
    expect(client.auth.signInWithPassword).not.toHaveBeenCalled();
    expect(cloudMessage({ code: 'captcha_failed' })).toBe(answer.message);
  });
});

describe('whose session it is', () => {
  it('also looks at what is stored: another tab may have changed it a moment ago', () => {
    stored = JSON.stringify({ user });
    const { session } = make();
    expect(session.isOf(user.id)).toBe(true);
    stored = JSON.stringify({ user: { id: 'other', email: 'o@x.y' } });
    expect(session.isOf(user.id)).toBe(false);
    stored = null;
    expect(session.isOf(user.id)).toBe(false);
  });
});

describe('the start', () => {
  it('without a session nor a link asks nothing to the server', () => {
    const { session, client } = make();
    expect([session.start, session.user()]).toEqual(['none', null]);
    expect(client.auth.signOut).not.toHaveBeenCalled();
  });
  it('a stored session is known at once, also without connection', () => {
    stored = JSON.stringify({ user });
    const { session, client } = make();
    expect([session.start, session.user().email]).toEqual(['in', user.email]);
    client.emit('INITIAL_SESSION', null); // it could not be renewed for lack of connection
    expect(session.user().email).toBe(user.email);
  });
  it('a damaged stored session counts as none', () => {
    stored = '{';
    expect(make().session.start).toBe('none');
  });
  it('knows what an email link brings', () => {
    expect(readLink('#access_token=a&refresh_token=r&type=signup').kind).toBe('confirmed');
    expect(readLink('#access_token=a&refresh_token=r&type=recovery')).toEqual({ kind: 'recovery', access_token: 'a', refresh_token: 'r' });
    expect(readLink('#error=access_denied&error_code=otp_expired&error_description=x').kind).toBe('bad-link');
    for (const other of ['', '#', '#algo', '#type=recovery']) expect(readLink(other)).toBeNull();
  });
  it('a confirmation link does not log in: anybody could send one of their own account', () => {
    const { session, client } = make({}, '#access_token=a&refresh_token=r&type=signup');
    expect([session.start, session.user()]).toEqual(['confirmed', null]);
    expect(client.auth.setSession).not.toHaveBeenCalled();
  });
});

describe('the actions', () => {
  it('logs in and tells who listens', async () => {
    const { session, client } = make();
    const seen = vi.fn();
    session.subscribe(seen);
    expect(await session.logIn(' ana@example.test ', 'una clave ')).toEqual({ ok: true });
    expect(client.auth.signInWithPassword).toHaveBeenCalledWith({ email: 'ana@example.test', password: 'una clave ', options: {} });
    expect(session.user()).toEqual(user);
    expect(seen).toHaveBeenCalledTimes(1);
    client.emit('TOKEN_REFRESHED', { user });
    expect(seen).toHaveBeenCalledTimes(1);
  });
  it('says why it does not log in', async () => {
    expect((await make({ signIn: fail('invalid_credentials') }).session.logIn('a@b.c', 'x')).message).toBe('El correo o la contraseña no son correctos.');
    expect((await make({ signIn: fail('email_not_confirmed') }).session.logIn('a@b.c', 'x')).message).toContain('confirma');
  });
  it('creates an account, unless the registration is closed', async () => {
    const { session, client } = make();
    expect(await session.signUp('ana@example.test', 'una-clave')).toEqual({ ok: true });
    expect(client.auth.signUp).toHaveBeenCalledWith({ email: 'ana@example.test', password: 'una-clave', options: { emailRedirectTo: 'https://page/' } });
    expect(session.user()).toBeNull();
    const closed = make({ open: { data: false, error: null } });
    expect((await closed.session.signUp('a@b.c', 'una-clave')).message).toContain('no se admiten más cuentas');
    expect(closed.client.auth.signUp).not.toHaveBeenCalled();
  });
  it('does not tell that an email already has an account', async () => {
    expect(await make({ signUp: fail('user_already_exists', 422) }).session.signUp('a@b.c', 'una-clave')).toEqual({ ok: true });
  });
  it('asks for the email to change the password', async () => {
    const { session, client } = make();
    expect(await session.recover('ana@example.test')).toEqual({ ok: true });
    expect(client.auth.resetPasswordForEmail).toHaveBeenCalledWith('ana@example.test', { redirectTo: 'https://page/' });
  });
  it('does not tell who has an account when asked twice: only those get "too many"', async () => {
    expect(await make({ reset: fail('over_email_send_rate_limit', 429) }).session.recover('a@b.c')).toEqual({ ok: true });
    expect(await make({ signUp: fail('over_email_send_rate_limit', 429) }).session.signUp('a@b.c', 'una-clave')).toEqual({ ok: true });
  });
  it('changes the password with the link, apart from the session of this computer', async () => {
    const { session, client, recovery } = make({}, '#access_token=a&refresh_token=r&type=recovery');
    expect(session.start).toBe('recovery');
    expect(await session.changePassword('otra-clave')).toEqual({ ok: true });
    expect(recovery.auth.setSession).toHaveBeenCalledWith({ access_token: 'a', refresh_token: 'r' });
    expect(recovery.auth.updateUser).toHaveBeenCalledWith({ password: 'otra-clave' });
    expect(recovery.auth.signOut).toHaveBeenCalled();
    expect(client.auth.setSession).not.toHaveBeenCalled();
    expect(session.user()).toBeNull();
  });
  it('a refused password can be tried again with the same link', async () => {
    const { session, recovery } = make({ update: fail('same_password', 422) }, '#access_token=a&refresh_token=r&type=recovery');
    expect((await session.changePassword('la-misma')).message).toContain('distinta');
    await session.changePassword('la-misma');
    expect(recovery.auth.setSession).toHaveBeenCalledTimes(1);
  });
  it('refuses a well known password without asking the server', async () => {
    const { session, client, recovery } = make({}, '#access_token=a&refresh_token=r&type=recovery');
    for (const answer of [await session.signUp('a@b.c', '12345678'), await session.changePassword('password')]) {
      expect(answer).toEqual({ ok: false, message: expect.stringContaining('muy conocida') });
    }
    expect(client.rpc).not.toHaveBeenCalled();
    expect(recovery.auth.updateUser).not.toHaveBeenCalled();
  });
  it('replaces the password from inside, once the present one is proved', async () => {
    stored = JSON.stringify({ user });
    const { session, client, recovery } = make();
    const askPass = async () => 'pass';
    expect(await session.replacePassword('la-de-antes', 'otra-clave', askPass)).toEqual({ ok: true });
    expect(recovery.auth.signInWithPassword).toHaveBeenCalledWith({ email: user.email, password: 'la-de-antes', options: { captchaToken: 'pass' } });
    expect(client.auth.updateUser).toHaveBeenCalledWith({ password: 'otra-clave', current_password: 'la-de-antes' });
    expect(session.user()).toEqual(user);
  });
  it('does not replace it with a wrong present one', async () => {
    stored = JSON.stringify({ user });
    const { session, client } = make({ signIn: fail('invalid_credentials') });
    expect(await session.replacePassword('no-es', 'otra-clave')).toEqual({ ok: false, wrong: true, message: 'La contraseña actual no es correcta.' });
    expect((await session.replacePassword('no-es', '12345678')).message).toContain('muy conocida');
    expect(client.auth.updateUser).not.toHaveBeenCalled();
  });
  it('logs out, also without connection', async () => {
    stored = JSON.stringify({ user });
    const { session } = make({ signOut: { error: { name: 'AuthRetryableFetchError', status: 0 } } });
    expect(await session.logOut()).toEqual({ ok: true });
    expect([session.user(), stored]).toEqual([null, null]);
  });
  it('is told when the session ends in another tab', () => {
    stored = JSON.stringify({ user });
    const { session, client } = make();
    const seen = vi.fn();
    session.subscribe(seen);
    client.emit('SIGNED_OUT', null);
    expect(session.user()).toBeNull();
    expect(seen).toHaveBeenCalledTimes(1);
  });
  it('an unexpected failure is an answer too', async () => {
    const { session, client } = make();
    client.auth.signInWithPassword.mockRejectedValue(new Error('boom'));
    expect(await session.logIn('a@b.c', 'x')).toEqual({ ok: false, message: 'No se ha podido completar. Inténtalo otra vez dentro de un rato.' });
  });
});

describe('cloudMessage', () => {
  it('knows the lack of connection', () => {
    const text = 'No hay conexión con el servidor. Puedes entrar como invitado.';
    expect(cloudMessage({ name: 'AuthRetryableFetchError', status: 0 })).toBe(text);
    expect(cloudMessage({ name: 'AuthRetryableFetchError', status: 503 })).toBe(text);
    expect(cloudMessage({ message: 'TypeError: Failed to fetch' })).toBe(text);
  });
  it('never shows the text of the server', () => {
    for (const code of ['invalid_credentials', 'over_email_send_rate_limit', 'weak_password', 'email_address_invalid', 'whatever', undefined]) {
      expect(cloudMessage(fail(code).error)).not.toContain('English');
    }
  });
});
