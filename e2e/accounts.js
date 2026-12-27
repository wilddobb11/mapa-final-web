// Checks of the entrance with real accounts, in headless Chrome, against the Supabase of this computer: needs
// `npm run server`. `npm run test:accounts` builds a page connected to it apart from `dist/`, serves it and reads
// the emails from the local mailbox.

import { execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import { PASSWORD, localServer, newAccount, sql } from '../supabase/tests/server.js';

const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const PAGE = 'http://127.0.0.1:55399/'; // the address allowed in supabase/config.jsonc
const OUT = 'node_modules/.cache/accounts';
const TIMEOUT = 45000; // a check that hangs fails, and the others go on
const WORKERS = Number(process.env.E2E_WORKERS) || 4;

const server = localServer();
if (!server) {
  console.error('The local server is not running: npm run server');
  process.exit(1);
}
execSync(`npx vite build --outDir ${OUT} --emptyOutDir --logLevel warn`, {
  env: { ...process.env, VITE_SUPABASE_URL: server.url, VITE_SUPABASE_KEY: server.key, VITE_PAGE_URL: PAGE },
  stdio: 'inherit',
});
const html = readFileSync(`${OUT}/index.html`);
const web = createServer((_, res) => res.setHeader('Content-Type', 'text/html; charset=utf-8').end(html)).listen(55399, '127.0.0.1');

function expect(condition, message) {
  if (!condition) throw new Error(message);
}
let made = 0;
const newEmail = () => `w${process.pid}-${++made}@example.test`;

// The link of the newest email to that address, waiting for it.
async function linkFor(email, after = 0) {
  for (let i = 0; i < 40; i++) {
    const found = await (await fetch(`${server.mail}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json();
    if (found.messages.length > after) {
      const text = (await (await fetch(`${server.mail}/api/v1/message/${found.messages[0].ID}`)).json()).HTML;
      return /href="([^"]*verify[^"]*)"/.exec(text)[1].replaceAll('&amp;', '&');
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`no email for ${email}`);
}

// A person: a browser context with one tab. `init` runs in the page before it loads.
async function person(browser, { init, width = 1366 } = {}) {
  const context = await browser.createBrowserContext({ downloadBehavior: { policy: 'deny' } });
  const errors = [];
  const dialogs = [];
  async function tab(url = PAGE) {
    const page = await context.newPage();
    await page.setViewport({ width, height: 768 });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text()) && errors.push(m.text()));
    page.on('dialog', (d) => (dialogs.push(d.type() === 'beforeunload' ? '' : d.message()), d.accept(d.defaultValue()).catch(() => {})));
    await page.evaluateOnNewDocument(() => localStorage.setItem('friends:tutorial-seen', '1'));
    if (init) await page.evaluateOnNewDocument(init);
    const requests = [];
    page.on('request', (r) => r.url().startsWith(server.url) && r.method() !== 'OPTIONS' && requests.push(r.url()));
    await page.goto(url);
    const shown = (selector) => page.$eval(selector, (e) => !e.hidden);
    const until = (selector, visible, what) =>
      page.waitForFunction((q, v) => document.querySelector(q).hidden !== v, { timeout: 8000 }, selector, visible).catch(() => Promise.reject(new Error(what)));
    await page.waitForSelector('#home h1');
    return {
      page,
      requests,
      shown,
      atHome: () => until('#entrance', false, 'it does not enter'),
      // The names of the cards.
      roles: () => page.$$eval('#home .role-open', (all) => all.map((b) => b.textContent)),
      // Makes a role, named by the answer to the question, and leaves it open.
      async create() {
        await page.evaluate(() => [...document.querySelectorAll('#home button')].find((b) => b.textContent === 'Crear rol').click());
        await until('#home', false, 'the role is not open');
      },
      async back() {
        await page.click('[aria-label="Mis roles"]');
        await until('#home', true, 'it does not go back');
      },
      atEntrance: () => until('#entrance', true, 'it does not show the entrance'),
      press: (text, root = 'body') =>
        page.evaluate(
          (text, root) => {
            const scope = document.querySelector('dialog[open]') ?? document.querySelector(root);
            const b = [...scope.querySelectorAll('button')].find((x) => x.textContent.trim() === text && x.getClientRects().length);
            if (!b) throw new Error(`no button ${text}`);
            b.click();
          },
          text,
          root,
        ),
      // Types in the fields in order and sends with Enter.
      async fill(...values) {
        const inputs = await page.$$('#entrance form input');
        expect(inputs.length === values.length, `${inputs.length} fields`);
        for (const [i, value] of values.entries()) {
          await inputs[i].click({ count: 3 });
          await page.keyboard.press('Backspace');
          await page.keyboard.type(value);
        }
        await page.keyboard.press('Enter');
      },
      async says(text) {
        await page
          .waitForFunction((t) => document.querySelector('#entrance [role=status]').textContent.includes(t), { timeout: 20000 }, text)
          .catch(async () => Promise.reject(new Error(`expected "${text}", says "${await page.$eval('#entrance [role=status]', (e) => e.textContent)}"`)));
      },
      account: () => page.$eval('#home .to-entrance', (b) => b.textContent),
    };
  }
  return { tab, errors, dialogs };
}

const checks = {
  'create an account, confirm it, log in, reload and log out': async (p) => {
    const email = newEmail();
    const s = await p.tab();
    expect(await s.shown('#entrance'), 'no entrance');
    expect(s.requests.length === 0, 'it speaks to the server before being used');
    await s.press('Crear cuenta', '#entrance');
    await s.fill(email, PASSWORD, PASSWORD);
    await s.says('te hemos enviado un enlace');
    await s.fill(email, PASSWORD);
    await s.says('Falta confirmar el correo');
    const link = await linkFor(email);
    const c = await p.tab(link);
    await c.says('Correo confirmado');
    expect(!(await c.page.url()).includes('token'), 'the address keeps the token');
    await c.fill(email, PASSWORD);
    await c.atHome();
    expect((await c.account()) === 'Mi cuenta', 'no "Mi cuenta"');
    await c.page.reload();
    await c.page.waitForSelector('#home h1');
    expect(!(await c.shown('#entrance')) && (await c.account()) === 'Mi cuenta', 'the reload lost the session');
    await c.press('Mi cuenta');
    await c.page.waitForFunction(() => document.querySelector('dialog[open]').textContent.includes('Gratis'), { timeout: 5000 });
    expect((await c.page.$eval('dialog[open]', (d) => d.textContent)).includes(email), 'the dialog lacks the email');
    await c.press('Cerrar sesión');
    await c.atEntrance();
    await c.page.reload();
    await c.page.waitForSelector('#home h1');
    expect(await c.shown('#entrance'), 'still inside after logging out');
    const again = await p.tab(link);
    await again.says('Si ya confirmaste el correo');
  },
  'recover the password, on a computer that was a guest': async (p) => {
    const { email } = await newAccount(server);
    const s = await p.tab();
    await s.press('Entrar como invitado');
    await s.press('Iniciar sesión');
    await s.press('He olvidado la contraseña', '#entrance');
    await s.fill(email);
    await s.says('te hemos enviado un enlace');
    await s.says('espera una hora y pídelo una sola vez');
    const c = await p.tab(await linkFor(email));
    await c.atEntrance();
    expect((await c.page.$$('#entrance form input')).length === 2, 'it does not ask for the new password');
    await c.fill('corta', 'corta');
    await c.says('al menos 8 caracteres');
    await c.fill(PASSWORD, PASSWORD);
    await c.says('distinta de la anterior');
    await c.fill('otra-clave-larga', 'otra-clave-larga');
    await c.says('Contraseña cambiada');
    await c.fill(email, PASSWORD);
    await c.says('no son correctos');
    await c.page.focus('#entrance form button');
    await c.page.keyboard.press('Enter');
    await c.page.waitForFunction(() => document.activeElement.type === 'password', { timeout: 5000 }).catch(() => Promise.reject(new Error('the focus is lost when it is refused')));
    await c.fill(email, 'otra-clave-larga');
    await c.atHome();
  },
  'mistakes are said before asking the server, and the focus goes to the field': async (p) => {
    const s = await p.tab();
    const focused = () => s.page.evaluate(() => [...document.querySelectorAll('#entrance form input')].indexOf(document.activeElement));
    await s.fill('no-es-un-correo', PASSWORD);
    await s.says('Escribe un correo');
    expect((await focused()) === 0, 'focus on the email');
    await s.fill('ana@example.test', '');
    await s.says('Escribe la contraseña');
    expect((await focused()) === 1, 'focus on the password');
    await s.press('Crear cuenta', '#entrance');
    await s.fill('ana@example.test', 'corta', 'corta');
    await s.says('al menos 8 caracteres');
    await s.fill('ana@example.test', PASSWORD, 'otra-distinta');
    await s.says('no son iguales');
    expect((await focused()) === 2, 'focus on the second one');
    expect(s.requests.length === 0, 'it asked the server');
  },
  'an email that already has an account gets the same answer': async (p) => {
    const { email } = await newAccount(server);
    const s = await p.tab();
    const answers = [];
    for (const who of [email, newEmail()]) {
      await s.press('Crear cuenta', '#entrance');
      await s.fill(who, PASSWORD, PASSWORD);
      await s.says('te hemos enviado un enlace');
      answers.push(await s.page.$eval('#entrance [role=status]', (e) => e.textContent));
    }
    expect(answers[0] === answers[1], answers.join(' / '));
  },
  'Enter twice is one request': async (p) => {
    const { email } = await newAccount(server);
    const s = await p.tab();
    const inputs = await s.page.$$('#entrance form input');
    await inputs[0].type(email);
    await inputs[1].type(PASSWORD);
    await Promise.all([s.page.keyboard.press('Enter'), s.page.keyboard.press('Enter'), s.page.keyboard.press('Enter')]);
    await s.atHome();
    expect(s.requests.filter((u) => u.includes('/token')).length === 1, `${s.requests.length} requests`);
  },
  'logging out in another tab leaves the open role as it is': async (p) => {
    const { email } = await newAccount(server);
    const a = await p.tab();
    await a.fill(email, PASSWORD);
    await a.atHome();
    await a.create();
    const b = await p.tab();
    await b.press('Mi cuenta');
    await b.press('Cerrar sesión');
    await b.atEntrance();
    await new Promise((r) => setTimeout(r, 300));
    expect(!(await a.shown('#home')) && !(await a.shown('#entrance')), 'the role was closed');
    await a.page.bringToFront(); // Chrome does not draw a tab behind, and the click waits for it
    await a.back();
    expect((await a.account()) === 'Iniciar sesión', 'it still says "Mi cuenta"');
    expect((await a.roles()).length === 1, 'what was not in the cloud is gone from the tab');
  },
  'each account and the guest see only their own roles': async (p) => {
    const [one, two] = [await newAccount(server), await newAccount(server)];
    const s = await p.tab();
    await s.press('Entrar como invitado');
    await s.create();
    await s.back();
    const guest = await s.roles();
    expect(guest.length === 2, guest.join());
    await s.press('Iniciar sesión');
    await s.fill(one.email, PASSWORD);
    await s.atHome();
    expect((await s.roles()).length === 0, 'the roles of the guest');
    await s.create();
    await s.back();
    expect((await s.roles()).join() === 'Rol 1', (await s.roles()).join());
    await s.press('Mi cuenta');
    await s.press('Cerrar sesión');
    await s.atEntrance();
    await s.fill(two.email, PASSWORD);
    await s.atHome();
    expect((await s.roles()).length === 0, 'the roles of the other account');
    await s.press('Mi cuenta');
    await s.press('Cerrar sesión');
    await s.atEntrance();
    await s.press('Entrar como invitado');
    await s.atHome();
    expect((await s.roles()).sort().join() === guest.sort().join(), `the guest has ${(await s.roles()).join()}`);
    const left = await s.page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name));
    expect(left.join() === 'friends', `left on the computer: ${left.join()}`);
    expect(!p.dialogs.some((d) => d === ''), 'it asked before loading the page again');
  },
  'without the server: it says so, and a guest and an open session go on': async (p) => {
    const { email } = await newAccount(server);
    const s = await p.tab();
    await s.fill(email, PASSWORD);
    await s.atHome();
    await s.page.setRequestInterception(true);
    s.page.on('request', (r) => (r.url().startsWith(server.url) ? r.abort() : r.continue()));
    await s.page.reload();
    await s.page.waitForSelector('#home h1');
    expect((await s.account()) === 'Mi cuenta', 'the session was forgotten');
    await s.press('Mi cuenta');
    await s.page.waitForFunction(() => document.querySelector('dialog[open]').textContent.includes('sin conexión'), { timeout: 5000 });
    await s.press('Cerrar sesión');
    await s.atEntrance();
    await s.fill(email, PASSWORD);
    await s.says('No hay conexión');
    await s.press('Entrar como invitado');
    await s.atHome();
  },
  'a server that does not answer stops being waited for': async (p) => {
    const s = await p.tab();
    await s.page.setRequestInterception(true);
    s.page.on('request', (r) => (r.url().startsWith(server.url) ? null : r.continue()));
    await s.fill('ana@example.test', PASSWORD);
    expect(await s.page.$eval('#entrance form button', (b) => b.disabled && b.textContent === 'Entrando…'), 'it does not say it is waiting');
    await s.says('No hay conexión');
    expect(await s.page.$eval('#entrance form button', (b) => !b.disabled && b.textContent === 'Entrar'), 'it cannot be tried again');
  },
  'a guest speaks to nobody': async (p) => {
    const s = await p.tab();
    await s.press('Entrar como invitado');
    await s.page.click('.role-open');
    await s.page.reload();
    await s.page.waitForSelector('.character-list li');
    await new Promise((r) => setTimeout(r, 500));
    expect(s.requests.length === 0, s.requests.join());
  },
  'with the storage blocked it can be used all the same': async (browser) => {
    const { email } = await newAccount(server);
    const p = await person(browser, { init: () => Object.defineProperty(window, 'localStorage', { get: () => { throw new DOMException('blocked', 'SecurityError'); } }) });
    const s = await p.tab();
    await s.fill(email, PASSWORD);
    await s.says('no deja guardar datos');
    await s.press('Entrar como invitado');
    await s.atHome();
    expect(p.errors.length === 0, p.errors.join());
  },
  'in the Windows program the accounts are still disabled': async (browser) => {
    const p = await person(browser, { init: () => { window.chrome = { webview: { postMessage() {}, addEventListener() {} } }; } });
    const s = await p.tab();
    await s.says('aún no están disponibles');
    expect(await s.page.$eval('#entrance form', (f) => [...f.elements].every((e) => e.matches(':disabled'))), 'enabled');
  },
};

const browser = await puppeteer.launch({ executablePath: CHROME });
const waiting = Object.entries(checks).filter(([name]) => !process.argv[2] || name.includes(process.argv[2]));
const total = waiting.length;
const started = Date.now();
let failed = 0;
async function worker() {
  for (let next; (next = waiting.shift()); ) {
    const [name, check] = next;
    let timer;
    const late = new Promise((_, reject) => (timer = setTimeout(() => reject(new Error('it takes too long')), TIMEOUT)));
    const work = async () => {
      if (check.toString().startsWith('async (browser)')) return check(browser);
      const p = await person(browser);
      await check(p);
      expect(p.errors.length === 0, `page errors: ${p.errors.join(' | ')}`);
    };
    try {
      await Promise.race([work(), late]);
      console.log(`ok   ${name}`);
    } catch (error) {
      failed++;
      console.log(`FAIL ${name}: ${error.message}`);
    } finally {
      clearTimeout(timer);
    }
  }
}
await Promise.all(Array.from({ length: WORKERS }, worker));
await browser.close();
web.close();
sql("delete from auth.users where email like '%@example.test'");
console.log(`${total - failed}/${total} checks passed in ${((Date.now() - started) / 1000).toFixed(1)} s`);
process.exit(failed ? 1 : 0);
