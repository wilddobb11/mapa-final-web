// Checks of the entrance with real accounts, in headless Chrome, against the Supabase of this computer: needs
// `npm run server`. `npm run test:accounts` builds a page connected to it apart from `dist/`, serves it and reads
// the emails from the local mailbox.

import { execSync } from 'node:child_process';
import { createServer } from 'node:http';
import { readFileSync } from 'node:fs';
import puppeteer from 'puppeteer-core';
import { PASSWORD, localServer, newAccount, sql } from '../supabase/tests/server.js';
import { expect, handle, linkFor as linkOf, mailFor, newEmail } from './accountPage.js';
import { CHECK_KEY, CHECK_URL, serveCheck } from './checkServer.js';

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
function build(folder, url, key, check = {}) {
  execSync(`npx vite build --outDir ${folder} --emptyOutDir --logLevel warn`, { env: { ...process.env, VITE_SUPABASE_URL: url, VITE_SUPABASE_KEY: key, VITE_PAGE_URL: PAGE, VITE_CHECK_URL: check.url ?? '', VITE_CHECK_KEY: check.key ?? '' }, stdio: 'inherit' });
  return readFileSync(`${folder}/index.html`);
}
const html = build(OUT, server.url, server.key);
const alone = build(`${OUT}-none`, '', ''); // without a project of accounts, at /alone
const guarded = build(`${OUT}-check`, server.url, server.key, { url: CHECK_URL, key: CHECK_KEY }); // with the check against robots, at /robot
const robot = serveCheck();
const linkFor = (email, after) => linkOf(server, email, after);
const web = createServer((req, res) => res.setHeader('Content-Type', 'text/html; charset=utf-8').end({ '/alone': alone, '/robot': guarded }[req.url] ?? (/^\/\w+\.html$/.test(req.url) ? readFileSync(OUT + req.url) : html))).listen(55399, '127.0.0.1');

// A person: a browser context with one tab. `init` runs in the page before it loads.
async function person(browser, { init, width = 1366 } = {}) {
  const context = await browser.createBrowserContext({ downloadBehavior: { policy: 'deny' } });
  const errors = [];
  const dialogs = [];
  // `net`: null, 'cut' or 'silent', for the server; `yes`: the answer to the questions of the browser.
  const self = {
    net: null,
    yes: true,
    async told(text) {
      for (let i = 0; i < 50 && !dialogs.at(-1)?.includes(text); i++) await new Promise((r) => setTimeout(r, 100));
      expect(dialogs.at(-1)?.includes(text), `expected the notice "${text}", got "${dialogs.at(-1)}"`);
    },
  };
  async function tab(url = PAGE) {
    const page = await context.newPage();
    await page.setViewport({ width, height: 768 });
    page.on('pageerror', (e) => errors.push(e.message));
    page.on('console', (m) => m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text()) && errors.push(m.text()));
    page.on('dialog', (d) => (dialogs.push(d.type() === 'beforeunload' ? '' : d.message()), (self.yes ? d.accept(d.defaultValue()) : d.dismiss()).catch(() => {})));
    await page.evaluateOnNewDocument(() => localStorage.setItem('friends:tutorial-seen', '1'));
    if (init) await page.evaluateOnNewDocument(init);
    await page.setRequestInterception(true);
    page.on('request', (r) => {
      if (!self.net || !r.url().startsWith(server.url)) return r.continue();
      if (self.net === 'cut') r.abort();
    });
    const requests = [];
    page.on('request', (r) => r.url().startsWith(server.url) && r.method() !== 'OPTIONS' && requests.push(r.url()));
    await page.goto(url);
    await page.waitForSelector('#home h1');
    return { requests, ...handle(page) };
  }
  return Object.assign(self, { tab, errors, dialogs, pages: () => context.pages() });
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
  'a role with its map and image opens the same on another computer, and its changes come back': async (browser) => {
    const { email, id: owner } = await newAccount(server);
    const [one, two] = [await person(browser), await person(browser)];
    const a = await one.tab();
    await a.logIn(email);
    // A photograph that weighs too much: noise, which is not compressed.
    await a.importRole(async () => {
      const canvas = document.createElement('canvas');
      [canvas.width, canvas.height] = [1800, 1500];
      const ctx = canvas.getContext('2d');
      const noise = ctx.createImageData(1800, 1500);
      for (let i = 0; i < noise.data.length; i += 65536) crypto.getRandomValues(noise.data.subarray(i, i + 65536));
      for (let i = 3; i < noise.data.length; i += 4) noise.data[i] = 255;
      ctx.putImageData(noise, 0, 0);
      const layer = { id: 'capa', nombre: 'Base', imagen: 0, lugares: [{ id: 'sitio', nombre: 'Taberna', color: '#aa0000', forma: { type: 'pin', x: 1700, y: 1400 } }] };
      return JSON.stringify({
        formato: 'matriz-relaciones', version: 3, nombre: 'Viaje', personajes: [{ nombre: 'Ana', color: '#112233' }, { nombre: 'Beto', color: '#445566' }],
        posiciones: [], estados: [], tablas: [[[0, 1, 5, 'amigos']]], imagenes: [{ datos: canvas.toDataURL('image/png'), ancho: 1800, alto: 1500 }],
        mapas: [{ nombre: 'Costa' }], contenidos: [{ capas: [layer], borrados: [] }],
        escenas: [{ nombre: 'Uno', tabla: 0, estados: {}, mapas: { 0: 0 }, ubicaciones: { 0: [0, 'capa', 10, 20] }, grupos: [] }], escenaActual: 0,
      });
    });
    await a.save();
    const [size] = sql(`select metadata ->> 'size' from storage.objects where name like '${owner}/%'`).split('\n');
    expect(Number(size) > 0 && Number(size) <= 2097152, `the image takes ${size}`);
    const b = await two.tab();
    await b.logIn(email);
    await b.openRole('Viaje');
    const [mine, theirs] = [await a.exported(), await b.exported()];
    expect(theirs.imagenes[0].ancho === 1800, 'the image changed its size on the map');
    expect(JSON.stringify({ ...mine, imagenes: 0 }) === JSON.stringify({ ...theirs, imagenes: 0 }), 'the role is not the same');
    await b.addCharacter('Carla');
    await b.save();
    await a.look();
    await a.page.waitForFunction(() => document.querySelector('.character-list').textContent.includes('Carla'), { timeout: 10000 });
    await one.told('ha cambiado en otro ordenador');
    for (const p of [one, two]) expect(p.errors.length === 0, p.errors.join());
  },
  'the same role changed on two computers: it asks, and both can be kept': async (browser) => {
    const { email } = await newAccount(server);
    const [one, two] = [await person(browser), await person(browser)];
    const a = await one.tab();
    await a.logIn(email);
    await a.create();
    await a.addCharacter('Ana');
    await a.save();
    const b = await two.tab();
    await b.logIn(email);
    await b.openRole('Rol 1');
    await b.addCharacter('De B');
    await b.save();
    await a.addCharacter('De A');
    await a.press('Guardar', '#topbar');
    await a.dialog('ha cambiado en otro ordenador');
    await a.press('Decidir después');
    await a.stateIs('No se ha guardado en la nube');
    await a.press('Guardar', '#topbar');
    await a.dialog('ha cambiado en otro ordenador');
    await a.press('Conservar los dos');
    await a.stateIs('Guardado');
    expect((await a.characters()).join().includes('De A'), 'mine is not the one open');
    await a.back();
    expect((await a.roles()).sort().join() === 'Rol 1,Rol 1 (copia)', (await a.roles()).join());
    await b.back();
    await b.look();
    await b.cards(2);
    await b.openRole('Rol 1 (copia)');
    expect((await b.characters()).join().includes('De A'), 'the copy is not in the cloud');
    for (const p of [one, two]) expect(p.errors.length === 0, p.errors.join());
  },
  'without connection: it is edited, closed, opened and sent on coming back': async (p) => {
    const { email, id } = await newAccount(server);
    const s = await p.tab();
    await s.logIn(email);
    await s.create();
    await s.addCharacter('Ana');
    await s.save();
    p.net = 'cut';
    await s.addCharacter('Beto');
    await s.press('Guardar', '#topbar');
    await s.stateIs('Sin conexión');
    await s.page.close({ runBeforeUnload: true });
    await new Promise((r) => setTimeout(r, 500));
    expect(!p.dialogs.includes(''), 'it asked on closing, with everything on the computer');
    const again = await p.tab();
    await again.openRole('Rol 1');
    expect((await again.characters()).length === 2, 'what was typed is missing');
    await again.back();
    p.net = null;
    await again.look();
    for (let i = 0; i < 50 && sql(`select characters from public.roles where owner = '${id}'`) !== '2'; i++) await new Promise((r) => setTimeout(r, 100));
    expect(sql(`select characters from public.roles where owner = '${id}'`) === '2', 'not sent on coming back');
  },
  'the limits are said before anything is lost': async (p) => {
    const { email } = await newAccount(server);
    const s = await p.tab();
    await s.logIn(email);
    const many = (n) => JSON.stringify({ formato: 'matriz-relaciones', version: 3, nombre: `De ${n}`, personajes: Array.from({ length: n }, (_, i) => ({ nombre: `P${i}`, color: '#112233' })), posiciones: Array.from({ length: n }, (_, i) => [i * 50, 0]), estados: [], tablas: [[]], imagenes: [], mapas: [], contenidos: [], escenas: [{ nombre: 'Uno', tabla: 0, estados: {}, mapas: {} }], escenaActual: 0 });
    await s.importRole(many, 150);
    await s.save();
    await s.addCharacter('Uno más');
    await s.page.waitForFunction(() => document.querySelector('#panel, #characters').textContent.includes('150 personajes'), { timeout: 5000 }).catch(() => Promise.reject(new Error('it does not say why')));
    expect((await s.characters()).length === 150, 'it was added');
    await s.back();
    await s.importRole(many, 153);
    await s.press('Guardar', '#topbar');
    await s.stateIs('No se ha guardado en la nube');
    await s.page.waitForFunction(() => document.querySelector('#unsaved').title.includes('sobran 3'), { timeout: 5000 });
    await p.told('sobran 3');
    await s.back();
    for (let i = 0; i < 8; i++) {
      await s.create();
      await s.back();
    }
    await s.cards(10);
    await s.press('Crear rol');
    await p.told('10 roles');
    expect((await s.roles()).length === 10, 'an eleventh role');
    expect((await s.cardNote('De 153')).includes('sobran 3'), await s.cardNote('De 153'));
  },
  'the roles of the guest are offered once, and copied without touching them': async (p) => {
    const { email } = await newAccount(server);
    const s = await p.tab();
    await s.press('Entrar como invitado');
    await s.create();
    await s.addCharacter('Ana');
    await s.back();
    await s.press('Iniciar sesión');
    await s.logIn(email);
    await s.dialog('Copiar roles a mi cuenta');
    expect(!(await s.page.$eval('dialog[open]', (d) => d.textContent)).includes('Ejemplo'), 'it offers the example');
    await s.press('Copiar a mi cuenta');
    await s.cards(1);
    await s.page.waitForFunction(() => !document.querySelector('.role-unsaved'), { timeout: 15000 });
    await s.page.reload();
    await s.page.waitForSelector('.role-card');
    await new Promise((r) => setTimeout(r, 1000));
    expect(!(await s.page.$('dialog[open]')), 'it offers them again');
    await s.press('Mi cuenta');
    await s.press('Cerrar sesión');
    await s.atEntrance();
    await s.press('Entrar como invitado');
    await s.cards(2);
  },
  'changing the password from inside, and a well known one is refused': async (p) => {
    const email = newEmail();
    const s = await p.tab();
    await s.press('Crear cuenta', '#entrance');
    await s.fill(email, 'Password1', 'Password1');
    await s.says('muy conocida');
    expect(sql(`select count(*) from auth.users where email = '${email}'`) === '0', 'the account was created');
    const { email: mine, client } = await newAccount(server); // `client`: another computer
    await s.press('Ya tengo cuenta', '#entrance');
    await s.logIn(mine);
    await s.create();
    await s.save();
    await s.back();
    await s.press('Mi cuenta');
    await s.press('Cambiar contraseña…');
    const rows = await s.page.$$eval('dialog[open] label', (all) => all.map((l) => [l.getBoundingClientRect().left, l.querySelector('input').getBoundingClientRect().left, l.getBoundingClientRect().top].map(Math.round)));
    expect(rows.every(([label, input, top], i) => label === rows[0][0] && input === rows[0][0] && (!i || top > rows[i - 1][2])), `the fields are not one under another: ${JSON.stringify(rows)}`);
    const type = async (...values) => {
      const inputs = await s.page.$$('dialog[open] input');
      for (const [i, value] of values.entries()) {
        await inputs[i].click({ count: 3 });
        await s.page.keyboard.type(value);
      }
      await s.press('Cambiar contraseña');
    };
    await type(PASSWORD, 'otra-clave-1', 'otra-clave-2');
    await s.dialog('no son iguales');
    await type('no-es-esta', 'otra-clave-1', 'otra-clave-1');
    await s.dialog('La contraseña actual no es correcta');
    await type(PASSWORD, '12345678', '12345678');
    await s.dialog('muy conocida');
    await type(PASSWORD, 'otra-clave-1', 'otra-clave-1');
    await s.dialog('Contraseña cambiada');
    expect((await client.auth.refreshSession()).error, 'the other computer is still in');
    await s.press('Cerrar');
    await s.openRole('Rol 1'); // this one goes on
    await s.addCharacter('Ana');
    await s.save();
    await s.back();
    await s.press('Mi cuenta');
    await s.press('Cerrar sesión');
    await s.atEntrance();
    await s.fill(mine, PASSWORD);
    await s.says('no son correctos');
    await s.fill(mine, 'otra-clave-1');
    await s.atHome();
  },
  'deleting the account: it asks for the email, and leaves the lists of the guest': async (browser) => {
    const { email, id } = await newAccount(server);
    const [one, two] = [await person(browser), await person(browser)];
    const s = await one.tab();
    await s.press('Entrar como invitado');
    const guest = await s.roles();
    await s.press('Iniciar sesión');
    await s.logIn(email);
    await s.create();
    await s.save();
    const tab = await one.tab(); // another tab, with the role open
    await tab.openRole('Rol 1');
    const far = await two.tab(); // another computer
    await far.logIn(email);
    await far.openRole('Rol 1');
    await s.page.bringToFront();
    await s.back();
    await s.press('Mi cuenta');
    await s.press('Eliminar mi cuenta…');
    await s.dialog('No se puede deshacer');
    const type = async (text) => {
      const field = await s.page.$('dialog[open] input');
      await field.click({ count: 3 });
      await s.page.keyboard.type(text);
      await s.press('Eliminar para siempre');
    };
    await type('otro@example.test');
    await s.dialog('no es el de esta cuenta');
    one.net = 'cut';
    await type(` ${email.toUpperCase()} `);
    await s.dialog('hace falta conexión');
    expect(sql(`select count(*) from auth.users where id = '${id}'`) === '1', 'deleted without connection');
    one.net = null;
    await s.press('Eliminar para siempre');
    await s.atEntrance();
    expect(sql(`select (select count(*) from auth.users where id = '${id}') + (select count(*) from public.roles where owner = '${id}')`) === '0', 'it is still there');
    await s.press('Entrar como invitado');
    await s.atHome();
    expect((await s.roles()).join() === guest.join(), 'the lists of the guest have changed');
    const left = await s.page.evaluate(async () => (await indexedDB.databases()).map((d) => d.name));
    expect(left.join() === 'friends', `left on the computer: ${left.join()}`);
    for (const t of [tab, far]) {
      await t.page.bringToFront();
      await t.addCharacter('Tarde');
      await t.press('Guardar', '#topbar');
      await t.page.waitForFunction(() => document.querySelector('#unsaved').textContent.startsWith('Sesión cerrada'), { timeout: 8000 });
    }
    expect(sql(`select count(*) from public.roles where owner = '${id}'`) === '0', 'a role came back');
    for (const p of [one, two]) expect(p.errors.length === 0, p.errors.join());
  },
  'the texts: privacy and terms are linked, and the emails are in Spanish': async (p) => {
    const s = await p.tab();
    expect(await s.page.$eval('#entrance', (e) => e.textContent.includes('Versión de pruebas')), 'it does not say it is of tests');
    const links = (root) => s.page.$$eval(`${root} a`, (all) => all.map((a) => `${a.textContent} ${a.href} ${a.target} ${a.rel}`).join());
    const both = ['condiciones', 'privacidad'].map((x) => `${x} ${PAGE}${x}.html _blank noopener`).join();
    expect((await links('#entrance')) === both, await links('#entrance'));
    for (const page of ['condiciones', 'privacidad']) {
      const text = await (await fetch(`${PAGE}${page}.html`)).text();
      expect(text.includes('Constelarol') && !text.includes('{{'), page);
      const all = page === 'privacidad' ? ['Responsable', 'base legal', 'Supabase', 'Cloudflare', 'Resend', 'rectificar', 'oponerte', 'autoridad', '18 años', '72 horas', 'autorizas', 'revocar', 'diez días hábiles', 'Superintendencia de Industria y Comercio'] : ['18 años', 'denunciar', 'motivo', 'exportar'];
      for (const part of all) expect(text.includes(part), `${page} lacks "${part}"`);
    }
    await s.press('Crear cuenta', '#entrance');
    expect(await s.page.$eval('#entrance', (e) => e.textContent.includes('aceptas las condiciones y autorizas el uso de tus datos que explica la privacidad.') && e.textContent.includes('18 años')), 'it does not say what is accepted');
    const email = newEmail();
    await s.fill(email, PASSWORD, PASSWORD);
    await s.says('te hemos enviado');
    const confirm = await mailFor(server, email);
    expect(confirm.subject === 'Confirma tu correo en Constelarol' && confirm.html.includes('Confirmar mi correo'), confirm.subject);
    await (await p.tab(await linkFor(email))).says('Correo confirmado');
    await s.page.bringToFront();
    await s.press('He olvidado la contraseña', '#entrance');
    await s.fill(email);
    await s.says('Si hay una cuenta');
    const recover = await mailFor(server, email, 1);
    expect(recover.subject === 'Cambia tu contraseña de Constelarol' && recover.html.includes('Cambiar la contraseña'), recover.subject);
    await s.logIn(email);
    await s.press('Mi cuenta');
    expect((await links('dialog[open]')) === both, 'not in "Mi cuenta"');
    const none = await p.tab(`${PAGE}alone`);
    expect(!(await none.page.$eval('#entrance', (e) => e.textContent)).includes('false'), 'a stray text without accounts');
  },
  'the check against robots: each form brings a pass, and without it says so and keeps what was typed': async (p) => {
    const { email } = await newAccount(server);
    const s = await p.tab(`${PAGE}robot`);
    const passes = [];
    s.page.on('request', (r) => /\/auth\/v1\/(token|signup|recover)/.test(r.url()) && r.method() === 'POST' && passes.push(JSON.parse(r.postData()).gotrue_meta_security?.captcha_token));
    const frames = () => s.page.$$eval('iframe', (all) => all.length);
    robot.mode = 'failed';
    await s.fill(email, PASSWORD);
    await s.says('no eres un robot');
    expect((await s.page.$$eval('#entrance form input', (all) => all.map((i) => i.value))).join() === `${email},${PASSWORD}`, 'what was typed is lost');
    robot.mode = 'silent';
    const at = Date.now();
    await s.page.keyboard.press('Enter');
    await s.page.waitForSelector('iframe');
    expect(!(await s.page.$('iframe.needed')), 'the frame is in sight');
    await s.says('no eres un robot');
    expect(Date.now() - at < 17000, `it took ${Date.now() - at} ms`);
    robot.mode = 'person';
    await s.page.keyboard.press('Enter');
    await s.page.waitForSelector('iframe.needed', { visible: true, timeout: 5000 });
    await s.says('Completa la comprobación');
    expect(!passes.length, 'the server was asked without a pass');
    robot.mode = 'pass';
    await s.press('He olvidado la contraseña', '#entrance'); // leaves the check behind
    expect((await frames()) === 0, 'the check of the other form is still there');
    await s.fill(email);
    await s.says('Si hay una cuenta');
    await s.press('Crear cuenta', '#entrance');
    await s.fill(newEmail(), PASSWORD, PASSWORD);
    await s.says('Si ese correo no tenía');
    robot.mode = 'real';
    await s.fill(email, PASSWORD);
    await s.page.waitForFunction(() => document.querySelector('#entrance').hidden, { timeout: 17000 }); // Cloudflare, over the Internet
    await s.atHome();
    expect(passes.join() === 'stand-in,stand-in,XXXX.DUMMY.TOKEN.XXXX', passes.join());
    expect((await frames()) === 0, 'the frame stays');
    expect(!p.errors.length, p.errors.join());
  },
  'logging out with something not sent asks first': async (p) => {
    const { email } = await newAccount(server);
    const s = await p.tab();
    await s.logIn(email);
    await s.create();
    await s.save();
    p.net = 'cut';
    await s.addCharacter('Ana');
    await s.back();
    p.yes = false;
    await s.press('Mi cuenta');
    await s.press('Cerrar sesión');
    await s.page.waitForFunction(() => [...document.querySelectorAll('dialog[open] button')].some((b) => b.textContent === 'Cerrar sesión'), { timeout: 20000 });
    expect(p.dialogs.at(-1).includes('«Rol 1»') && p.dialogs.at(-1).includes('se perderán'), p.dialogs.at(-1));
    expect((await s.roles()).length === 1, 'it went out all the same');
    p.yes = true;
    p.net = null;
    await s.press('Cerrar sesión');
    await s.atEntrance();
    await s.logIn(email);
    await s.openRole('Rol 1');
    expect((await s.characters()).length === 1, 'the change was lost');
  },
  'logging out tells what another tab left without sending': async (p) => {
    const { email } = await newAccount(server);
    const a = await p.tab();
    await a.logIn(email);
    await a.create();
    await a.save();
    const b = await p.tab();
    await b.press('Mi cuenta'); // loaded before the change
    p.net = 'cut';
    await a.page.bringToFront();
    await a.addCharacter('Ana');
    await a.press('Guardar', '#topbar');
    await a.stateIs('Sin conexión');
    await a.page.close();
    await b.page.bringToFront();
    p.yes = false;
    await b.press('Cerrar sesión');
    await p.told('«Rol 1»');
    p.yes = true;
    p.net = null;
    await b.page.reload();
    await b.openRole('Rol 1');
    expect((await b.characters()).length === 1, 'the change was lost');
  },
  'a card with a pending question asks it in sight': async (browser) => {
    const { email } = await newAccount(server);
    const [one, two] = [await person(browser), await person(browser)];
    const a = await one.tab();
    await a.logIn(email);
    await a.create();
    await a.save();
    const b = await two.tab();
    await b.logIn(email);
    await b.openRole('Rol 1');
    await b.addCharacter('De B');
    await b.save();
    await a.addCharacter('De A');
    await a.press('Guardar', '#topbar');
    await a.dialog('ha cambiado en otro ordenador');
    await a.press('Decidir después');
    await a.back();
    await new Promise((r) => setTimeout(r, 1500));
    expect(!(await a.page.$('dialog[open]')), 'it asks again by itself');
    await a.page.evaluate(() => document.querySelector('.role-open').click());
    await a.dialog('ha cambiado en otro ordenador');
    await new Promise((r) => setTimeout(r, 500));
    expect(!(await a.page.$('dialog[open] .loading-overlay')), 'under the loading screen');
    await a.press('Cargar el de la nube');
    await a.page.waitForFunction(() => document.querySelector('#home').hidden && document.querySelector('.character-list').textContent.includes('De B'), { timeout: 8000 });
    for (const p of [one, two]) expect(p.errors.length === 0, p.errors.join());
  },
  'deleting reaches the other computer, and needs connection': async (browser) => {
    const { email } = await newAccount(server);
    const [one, two] = [await person(browser), await person(browser)];
    const a = await one.tab();
    await a.logIn(email);
    await a.create();
    await a.save();
    const b = await two.tab();
    await b.logIn(email);
    await b.openRole('Rol 1');
    await a.back();
    one.net = 'cut';
    await a.menuOf('Rol 1', 'Eliminar…');
    await one.told('hace falta conexión');
    expect((await a.roles()).length === 1, 'it was deleted here');
    one.net = null;
    await a.menuOf('Rol 1', 'Eliminar…');
    await a.cards(0);
    await b.look();
    await b.cards(0);
    await two.told('se ha eliminado en otro ordenador');
    for (const p of [one, two]) expect(p.errors.length === 0, p.errors.join());
  },
  'a tab left open sends nothing to another account that logs in': async (p) => {
    const [first, second] = [await newAccount(server), await newAccount(server)];
    const a = await p.tab();
    await a.logIn(first.email);
    await a.create();
    await a.save();
    const b = await p.tab();
    await b.press('Mi cuenta');
    await b.press('Cerrar sesión');
    await b.atEntrance();
    await b.logIn(second.email);
    await a.page.bringToFront();
    await a.addCharacter('Secreto');
    await a.press('Guardar', '#topbar');
    await a.stateIs('Sesión cerrada');
    await new Promise((r) => setTimeout(r, 1000));
    expect(sql(`select count(*) from public.roles where owner = '${second.id}'`) === '0', 'the other account has it');
  },
  'without the server: it says so, and a guest and an open session go on': async (p) => {
    const { email } = await newAccount(server);
    const s = await p.tab();
    await s.fill(email, PASSWORD);
    await s.atHome();
    p.net = 'cut';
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
    p.net = 'silent';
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
  'in a build without a project the accounts are shown but not available': async (p) => {
    const s = await p.tab(`${PAGE}alone`);
    const labels = () => s.page.$$eval('#entrance label', (l) => l.map((e) => e.textContent).join());
    const off = () => s.page.$eval('#entrance form', (f) => [...f.elements].every((e) => e.matches(':disabled')));
    await s.says('aún no están disponibles');
    expect((await labels()) === 'Correo,Contraseña' && (await off()), 'log in');
    await s.press('Crear cuenta', '#entrance');
    expect((await labels()) === 'Correo,Contraseña,Repite la contraseña' && (await off()), 'create an account');
    await s.press('Ya tengo cuenta', '#entrance');
    await s.press('He olvidado la contraseña', '#entrance');
    expect((await labels()) === 'Correo' && (await off()), 'recover the password');
    for (const width of [1366, 360]) {
      await s.page.setViewport({ width, height: 600 });
      const wide = await s.page.evaluate(() => [...document.querySelectorAll('#entrance *')].filter((e) => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1).length);
      expect(wide === 0, `out of the window at ${width}`);
    }
    await s.press('Entrar como invitado');
    await s.atHome();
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
    let failing; // its tabs, looked at with DEBUG=1
    const late = new Promise((_, reject) => (timer = setTimeout(() => reject(new Error('it takes too long')), TIMEOUT)));
    const work = async () => {
      if (check.toString().startsWith('async (browser)')) return check(browser);
      const p = await person(browser);
      failing = p.pages;
      await check(p).catch((error) => {
        throw new Error(`${error.message} [dialogs: ${p.dialogs.join(' / ')}]`);
      });
      expect(p.errors.length === 0, `page errors: ${p.errors.join(' | ')}`);
    };
    try {
      await Promise.race([work(), late]);
      console.log(`ok   ${name}`);
    } catch (error) {
      failed++;
      console.log(`FAIL ${name}: ${error.message}`);
      if (process.env.DEBUG && failing) for (const pg of await failing()) console.log(await Promise.race([new Promise((r) => setTimeout(r, 2000, 'blocked')), pg.evaluate(() => [location.href, document.querySelector('#entrance').hidden, document.querySelector('#entrance [role=status]').textContent, document.querySelector('#home').hidden, localStorage.getItem('friends:session')?.slice(0, 40)].join(' | ')).catch((e) => e.message)]));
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
