// Checks of the Windows program with its real window, against the Supabase of this computer: needs `npm run server`
// and the .NET SDK. `npm run test:program` builds a copy of the program connected to it, with a data folder of its
// own: the one of the user is never opened, and with their program open it does not start.

import { execFileSync, execSync, spawn } from 'node:child_process';
import { createServer } from 'node:http';
import { cpSync, existsSync, mkdirSync, readFileSync, readdirSync, rmSync, statSync, writeFileSync } from 'node:fs';
import { resolve } from 'node:path';
import puppeteer from 'puppeteer-core';
import { PASSWORD, localServer, newAccount, sql } from '../supabase/tests/server.js';
import { expect, handle, linkFor, newEmail } from './accountPage.js';
import { CHECK_KEY, CHECK_URL, serveCheck } from './checkServer.js';

const NAME = 'Constelarol.exe';
const OLD_NAME = 'Mapa de relaciones.exe'; // up to 2026-12-27, on the same data
const PORT = 9377; // and the next ones
const WORKERS = 3;
const PAGE = 'http://127.0.0.1:55399/'; // the address allowed in supabase/config.jsonc
const OUT = resolve('node_modules/.cache/program');
const MINE = `${process.env.LOCALAPPDATA}/friends`; // the data of the user: only its dates are looked at

if ([NAME, OLD_NAME].some((name) => execSync(`tasklist /fi "imagename eq ${name}" /fo csv /nh`, { encoding: 'utf8' }).includes(name))) {
  console.error('The program is open: close it first.');
  process.exit(1);
}
const server = localServer();
if (!server) {
  console.error('The local server is not running: npm run server');
  process.exit(1);
}
// The newest date in it: a second check, since the copy has another folder. Nothing is read.
const dateOfMine = () => (existsSync(MINE) ? Math.max(...['', ...readdirSync(MINE, { recursive: true })].map((f) => statSync(`${MINE}/${f}`).mtimeMs)) : 0);
const before = dateOfMine();

// The same sources, with another folder and open to puppeteer.
execSync(`npx vite build --outDir "${OUT}/dist" --emptyOutDir --logLevel warn`, {
  env: { ...process.env, VITE_SUPABASE_URL: server.url, VITE_SUPABASE_KEY: server.key, VITE_PAGE_URL: PAGE, VITE_CHECK_URL: CHECK_URL, VITE_CHECK_KEY: CHECK_KEY },
  stdio: 'inherit',
});
mkdirSync(`${OUT}/desktop`, { recursive: true });
for (const file of ['app.ico', 'desktop.csproj']) cpSync(`desktop/${file}`, `${OUT}/desktop/${file}`);
const source = { MainForm: readFileSync('desktop/MainForm.cs', 'utf8'), Program: readFileSync('desktop/Program.cs', 'utf8') };
for (const [from, to, name = 'MainForm'] of [
  ['SpecialFolder.LocalApplicationData), "friends");', `SpecialFolder.LocalApplicationData), Environment.GetEnvironmentVariable("TEST_DATA")!);`],
  ['Language = "es-ES" }', `Language = "es-ES", AdditionalBrowserArguments = "--remote-debugging-port=" + Environment.GetEnvironmentVariable("TEST_PORT") }`],
  ['var settings = core.Settings;', `var settings = core.Settings; core.Profile.DefaultDownloadFolderPath = Environment.GetEnvironmentVariable("TEST_DATA") + "-downloads";`],
  ['StartsWith("https://")', 'StartsWith("http")'], // the page of the tests
  ['Process.Start(new ProcessStartInfo(args.Uri) { UseShellExecute = true });', 'File.WriteAllText(Environment.GetEnvironmentVariable("TEST_DATA") + "-link", args.Uri);'],
  [String.raw`@"Local\friends-mapa-de-relaciones"`, 'Environment.GetEnvironmentVariable("TEST_PORT")', 'Program'], // several at a time
]) {
  if (source[name].split(from).length !== 2) throw new Error(`${name}.cs has changed: ${from}`);
  source[name] = source[name].replace(from, () => to);
}
for (const [name, text] of Object.entries(source)) writeFileSync(`${OUT}/desktop/${name}.cs`, text);
execSync(`dotnet publish "${OUT}/desktop" -c Release -o "${OUT}/out" -v quiet --nologo`, { stdio: 'inherit' });

const wait = (ms) => new Promise((r) => setTimeout(r, ms));
// Opens the program: the actions of accountPage.js, and those of its window.
async function openIn(place) {
  const { data, port } = place;
  const child = spawn(`${OUT}/out/${NAME}`, [], { stdio: 'ignore', env: { ...process.env, TEST_DATA: data, TEST_PORT: port } });
  place.running = child;
  let browser;
  for (let i = 0; i < 50 && !browser; i++) {
    await wait(200);
    browser = await puppeteer.connect({ browserURL: `http://127.0.0.1:${port}`, defaultViewport: null }).catch(() => null);
  }
  expect(browser, 'the program does not open');
  expect((await browser.version()) && (await folderOf(child.pid)).includes(data), 'it does not use the folder of the tests');
  let page;
  for (let i = 0; i < 50 && !page; i++) {
    page = (await browser.pages()).find((p) => p.url().startsWith('https://friends.local'));
    if (!page) await wait(100);
  }
  const errors = [];
  const dialogs = [];
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && !/Failed to load resource|ERR_/.test(m.text()) && errors.push(m.text()));
  page.on('dialog', (d) => (dialogs.push(d.message()), d.accept(d.defaultValue()).catch(() => {})));
  await page.waitForSelector('#home h1');
  await page.evaluate(() => localStorage.setItem('friends:tutorial-seen', '1'));
  const cdp = await page.createCDPSession();
  return {
    ...handle(page),
    errors,
    dialogs,
    isOpen: () => child.exitCode === null,
    // null, 'cut' or 'silent', for the server.
    async net(how) {
      await cdp.send('Network.enable');
      await cdp.send('Network.setBlockedURLs', { urls: how === 'cut' ? [`${server.url}/*`] : [] });
      if (how === 'silent') await cdp.send('Fetch.enable', { patterns: [{ urlPattern: `${server.url}/*` }] });
      else await cdp.send('Fetch.disable');
    },
    shot: (name) => page.screenshot({ path: `${OUT}/${name}.png` }),
    // Presses the X of the window. `answer`: the button of its question.
    async kill() {
      await browser.disconnect().catch(() => {});
      child.kill();
      await wait(1500); // its folder is let go
    },
    async close({ answer = '', times = 1, how = 'close' } = {}) {
      const end = await new Promise((done, fail) => {
        const p = spawn('powershell', ['-NoProfile', '-ExecutionPolicy', 'Bypass', '-File', 'e2e/closeWindow.ps1', '-Id', child.pid, '-Answer', answer, '-Times', times, '-How', how]);
        let text = '';
        let wrong = '';
        p.stdout.on('data', (d) => (text += d));
        p.stderr.on('data', (d) => (wrong += d));
        p.on('close', () => (wrong ? fail(new Error(wrong)) : done(JSON.parse(text))));
      });
      if (end.closed) await browser.disconnect().catch(() => {});
      return end;
    },
  };
}
const folderOf = async (pid) =>
  execFileSync('powershell', ['-NoProfile', '-Command', `Get-CimInstance Win32_Process -Filter "Name='msedgewebview2.exe' and ParentProcessId=${pid}" | % CommandLine`], { encoding: 'utf8' });

// A tab of the normal browser with the published page, as another computer.
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const page = readFileSync(`${OUT}/dist/index.html`);
const web = createServer((_, res) => res.setHeader('Content-Type', 'text/html; charset=utf-8').end(page)).listen(55399, '127.0.0.1');
const robot = serveCheck();
const chrome = await puppeteer.launch({ executablePath: CHROME });
async function browserTab(url = PAGE) {
  const tab = await (await chrome.createBrowserContext()).newPage();
  tab.on('dialog', (d) => d.accept(d.defaultValue()).catch(() => {}));
  await tab.evaluateOnNewDocument(() => localStorage.setItem('friends:tutorial-seen', '1'));
  await tab.goto(url);
  await tab.waitForSelector('#home h1');
  return handle(tab);
}

const byName = (a, b) => a.nombre.localeCompare(b.nombre);

// `open` starts the program on the folder of the check, `data`.
const checks = {
  'a guest: closing with something not in a file asks, and it is there on opening again': async (open) => {
    let s = await open();
    expect(await s.shown('#entrance'), 'no entrance');
    await s.press('Entrar como invitado');
    await s.create();
    await s.addCharacter('Ana');
    await s.back();
    const [name] = await s.roles(); // the last changed goes first
    const stay = await s.close({ answer: 'Cancelar' });
    expect(!stay.closed && stay.asked.includes('sin guardar en archivo'), `cancel: ${JSON.stringify(stay)}`);
    const go = await s.close({ answer: 'Cerrar' });
    expect(go.closed && go.asked.includes('sin guardar en archivo'), `close: ${JSON.stringify(go)}`);
    expect(!s.errors.length, s.errors.join());
    s = await open();
    expect(!(await s.shown('#entrance')), 'asked again at the entrance');
    await s.openRole(name);
    expect((await s.characters()).join().includes('Ana'), 'the character is lost');
  },
  'an account: the same roles in the program and in a browser': async (open) => {
    const email = newEmail();
    let s = await open();
    await s.shot('entrance');
    await s.press('Crear cuenta', '#entrance');
    await s.fill(email, PASSWORD, PASSWORD);
    await s.says('te hemos enviado un enlace');
    const web = await browserTab(await linkFor(server, email)); // the normal browser
    await web.says('Correo confirmado');
    await s.press('Ya tengo cuenta', '#entrance').catch(() => {});
    await s.logIn(email);
    await s.create();
    await s.addCharacter('Ana');
    await s.save();
    await s.shot('role');
    await web.logIn(email);
    await web.openRole('Rol 1');
    expect((await web.characters()).join().includes('Ana'), 'it does not reach the browser');
    await web.addCharacter('Beto');
    await web.save();
    const end = await s.close();
    expect(end.closed && !end.asked, `closing: ${JSON.stringify(end)}`);
    s = await open();
    expect(!(await s.shown('#entrance')), 'the session is lost');
    await s.openRole('Rol 1');
    await s.page.waitForFunction(() => document.querySelector('.character-list').textContent.includes('Beto'), { timeout: 8000 });
    await s.back();
    await s.shot('roles');
    await s.press('Mi cuenta');
    await s.press('Cerrar sesión');
    await s.atEntrance();
    await s.press('Entrar como invitado');
    await s.page.waitForFunction(() => document.querySelector('.role-open')?.textContent === 'Ejemplo', { timeout: 8000 });
    expect(!s.errors.length, s.errors.join());
  },
  'the check against robots gives its pass inside the program, and the terms open outside': async (open, data) => {
    const { email } = await newAccount(server);
    const s = await open();
    rmSync(`${data}-link`, { force: true });
    await s.page.click('#entrance .legal a'); // the terms, in the browser of the person
    for (let i = 0; i < 30 && !existsSync(`${data}-link`); i++) await wait(100);
    expect(readFileSync(`${data}-link`, 'utf8') === `${PAGE}condiciones.html`, 'the link of the terms');
    const passes = [];
    s.page.on('request', (r) => r.url().includes('/auth/v1/token') && r.method() === 'POST' && passes.push(JSON.parse(r.postData()).gotrue_meta_security?.captcha_token));
    robot.mode = 'real';
    try {
      await s.logIn(email);
    } finally {
      robot.mode = 'pass';
    }
    expect(passes.join() === 'XXXX.DUMMY.TOKEN.XXXX', `passes: ${passes.join()}`);
    expect(!s.errors.length, s.errors.join());
  },
  'closing right after typing: it is sent, or stays for the next time': async (open) => {
    const { email, client } = await newAccount(server);
    const inCloud = async () => JSON.stringify((await client.from('roles').select('content')).data);
    let s = await open();
    await s.logIn(email);
    await s.create();
    await s.addCharacter('Enviada');
    let end = await s.close({ times: 2 });
    expect(end.closed && !end.asked && end.ms < 6000, `online: ${JSON.stringify(end)}`);
    expect((await inCloud()).includes('Enviada'), 'not sent on closing');
    for (const [how, name] of [['cut', 'SinRed'], ['silent', 'SinRespuesta']]) {
      s = await open();
      await s.openRole('Rol 1');
      await s.net(how);
      await s.addCharacter(name);
      end = await s.close();
      expect(end.closed && !end.asked && end.ms < 7000, `${how}: ${JSON.stringify(end)}`);
      expect(!(await inCloud()).includes(name), `${how}: it was sent`);
      s = await open();
      for (let i = 0; i < 60 && !(await inCloud()).includes(name); i++) await wait(200);
      expect((await inCloud()).includes(name), `${how}: not sent on opening again`);
      await s.close();
    }
  },
  'closing with a change of another computer: it does not wait for an answer': async (open) => {
    const { email } = await newAccount(server);
    let s = await open();
    await s.logIn(email);
    await s.create();
    await s.save();
    const web = await browserTab();
    await web.logIn(email);
    await web.openRole('Rol 1');
    await web.addCharacter('Suya');
    await web.save();
    await s.addCharacter('Mía');
    let end = await s.close();
    expect(end.closed && !end.asked && end.ms < 7000, `without the question: ${JSON.stringify(end)}`);
    s = await open();
    await s.openRole('Rol 1').catch(() => {});
    await s.dialog('ha cambiado en otro ordenador');
    end = await s.close();
    expect(end.closed && !end.asked && end.ms < 7000, `with the question: ${JSON.stringify(end)}`);
    s = await open();
    await s.openRole('Rol 1').catch(() => {});
    await s.dialog('ha cambiado en otro ordenador');
    await s.press('Conservar los dos');
    await s.back();
    await s.cards(2);
  },
  'turning Windows off: a guest is warned, an account that has everything here is not': async (open) => {
    const { email } = await newAccount(server);
    let s = await open();
    await s.press('Entrar como invitado');
    await s.create();
    await s.addCharacter('Ana');
    const guest = await s.close({ how: 'shutdown' });
    expect(guest.asked.includes('sin guardar en archivo'), `guest: ${JSON.stringify(guest)}`);
    await s.close({ answer: 'Aceptar' });
    await s.kill();
    s = await open();
    await s.press('Iniciar sesión');
    await s.logIn(email);
    await s.press('Ahora no').catch(() => {});
    await s.create();
    await s.net('silent');
    await s.addCharacter('Beto');
    await wait(3000); // written here, not sent
    const account = await s.close({ how: 'shutdown' });
    expect(!account.asked, `account: ${JSON.stringify(account)}`);
  },
  'the lists of the guest are the same after using an account': async (open, data) => {
    if (process.env.SEED) cpSync(process.env.SEED, data, { recursive: true }); // data of an earlier program
    const { email } = await newAccount(server);
    const s = await open();
    const all = async () => {
      await s.page.waitForSelector('.role-card');
      const cards = await s.page.$$eval('.role-card', (l) => l.map((c) => c.textContent.replace(/Modificado.*/, '')));
      await s.page.evaluate(() => {
        if (window.files) return void (window.files.length = 0);
        window.files = [];
        const create = URL.createObjectURL;
        URL.createObjectURL = (blob) => (window.files.push(blob), create.call(URL, blob));
      });
      const names = await s.roles();
      for (const [i, name] of names.entries()) {
        await s.menuOf(name, 'Exportar…');
        await s.page.waitForFunction((n) => window.files.length === n, { timeout: 8000 }, i + 1);
      }
      const roles = await s.page.evaluate(async () => Promise.all(window.files.map(async (f) => JSON.parse(await f.text()))));
      return JSON.stringify([cards, roles]);
    };
    await s.press('Entrar como invitado');
    await s.create();
    await s.addCharacter('Ana');
    await s.back();
    const at = await all();
    const own = JSON.parse(at)[1].filter((r) => r.nombre !== 'Ejemplo'); // the example, untouched, is not offered
    console.log(`     ${JSON.parse(at)[0].join(' / ')}`);
    await s.press('Iniciar sesión');
    await s.logIn(email);
    await s.dialog('Copiar roles a mi cuenta');
    await s.press('Copiar a mi cuenta');
    await s.cards(own.length);
    expect(JSON.stringify(JSON.parse(await all())[1].sort(byName)) === JSON.stringify(own.sort(byName)), 'the copies differ');
    await s.press('Mi cuenta');
    await s.press('Cerrar sesión');
    await s.atEntrance();
    await s.press('Entrar como invitado');
    expect((await all()) === at, 'the lists of the guest have changed');
  },
  'closing does not ask nor wait without a reason': async (open) => {
    const { email } = await newAccount(server);
    let s = await open();
    await s.logIn(email);
    await s.create();
    await s.save();
    await s.back();
    await s.net('silent');
    await s.look(); // the server does not answer, and there is nothing to send
    let end = await s.close();
    expect(end.closed && !end.asked && end.ms < 3000, `nothing to send: ${JSON.stringify(end)}`);
    s = await open();
    await s.openRole('Rol 1');
    await s.net('silent');
    await s.addCharacter('Uno');
    const closing = s.close();
    for (let i = 0; i < 80 && s.isOpen(); i++) {
      await s.addCharacter(`Otro${i}`).catch(() => {}); // goes on writing while it closes
      await wait(80);
    }
    end = await closing;
    expect(end.closed && !end.asked && end.ms < 7000, `writing meanwhile: ${JSON.stringify(end)}`);
    s = await open();
    await s.openRole('Rol 1');
    await s.page.evaluate(() => (IDBObjectStore.prototype.put = () => { throw new Error('full'); }));
    await s.addCharacter('Dos');
    await s.save();
    end = await s.close();
    expect(end.closed && !end.asked, `in the cloud but not here: ${JSON.stringify(end)}`);
    s = await open();
    await s.page.evaluateOnNewDocument(() => {
      const find = Document.prototype.getElementById;
      Document.prototype.getElementById = function (id) {
        return id === 'topbar' ? null : find.call(this, id);
      };
    });
    await s.page.reload();
    await s.page.waitForSelector('.startup-error');
    end = await s.close();
    expect(end.closed && !end.asked && end.ms < 3000, `a page that did not start: ${JSON.stringify(end)}`);
  },
  'coming back to the window looks for what another computer did': async (open) => {
    const { email } = await newAccount(server);
    const s = await open();
    await s.logIn(email);
    await s.create();
    await s.save();
    const web = await browserTab();
    await web.logIn(email);
    await web.openRole('Rol 1');
    await web.addCharacter('Suya');
    await web.save();
    await s.page.evaluate(() => {
      const now = Date.now;
      Date.now = () => now() + 60000;
    });
    await s.close({ how: 'return' });
    await s.page.waitForFunction(() => document.querySelector('.character-list').textContent.includes('Suya'), { timeout: 8000 });
  },
};

let failed = 0;
const started = Date.now();
const chosen = Object.entries(checks).filter(([name]) => !process.argv[2] || name.includes(process.argv[2]));
const waiting = [...chosen];
async function worker(_, i) {
  for (let next; (next = waiting.shift()); ) {
    const [name, check] = next;
    const place = { data: resolve(OUT, `data${i}`), port: PORT + i };
    rmSync(place.data, { recursive: true, force: true, maxRetries: 20, retryDelay: 200 });
    let timer;
    try {
      const late = new Promise((_, reject) => (timer = setTimeout(() => reject(new Error('it takes too long')), 60000)));
      await Promise.race([check(() => openIn(place), place.data), late]);
      console.log(`ok   ${name}`);
    } catch (error) {
      failed++;
      console.log(`FAIL ${name}: ${error.message}`);
    } finally {
      clearTimeout(timer);
      if (place.running?.exitCode === null) place.running.kill();
      await wait(500);
    }
  }
}
await Promise.all(Array.from({ length: WORKERS }, worker));
if (dateOfMine() !== before) {
  failed++;
  console.log('FAIL the data folder of the user has changed');
}
await chrome.close();
web.close();
robot.close();
sql("delete from auth.users where email like '%@example.test'");
console.log(`${chosen.length - failed}/${chosen.length} checks passed in ${((Date.now() - started) / 1000).toFixed(1)} s`);
process.exit(failed ? 1 : 0);
