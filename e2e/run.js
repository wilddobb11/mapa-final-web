// End-to-end checks of the built page in headless Chrome. Each group has a page of its own, with nothing stored.
// `npm run test:browser` builds and runs them, several at the same time, each at its own Chrome.
// `node e2e/run.js 2/4` runs the second of four parts; `node e2e/run.js text` only the groups with that text in
// the name. E2E_WORKERS sets how many run at the same time, and CHROME where Chrome is.
import { rmSync } from 'node:fs';
import { mkdtemp, writeFile } from 'node:fs/promises';
import { availableParallelism, tmpdir } from 'node:os';
import { join } from 'node:path';
import { pathToFileURL, fileURLToPath } from 'node:url';
import puppeteer from 'puppeteer-core';
import { createRole, addCharacter, setRelation } from '../src/model/role.js';
import { addMap, addPlace, contentOf } from '../src/model/maps.js';
import { duplicateScene } from '../src/model/timeline.js';
import { placeCharacter, placeInto } from '../src/model/placement.js';
import { serializeRole } from '../src/model/fileFormat.js';

const PAGE = pathToFileURL(fileURLToPath(new URL('../dist/index.html', import.meta.url))).href;
const CHROME = process.env.CHROME ?? 'C:/Program Files/Google/Chrome/Application/chrome.exe';
// Half of the processors: each Chrome keeps more than one busy.
const WORKERS = Number(process.env.E2E_WORKERS) || Math.max(1, Math.floor(availableParallelism() / 2));
const GROUP_TIMEOUT = 120000; // a group that hangs fails, and the others go on
const wait = (ms) => new Promise((r) => setTimeout(r, ms));

const wanted = process.argv[2] ?? '1/1';
const part = /^(\d+)\/(\d+)$/.exec(wanted)?.slice(1).map(Number);
const groups = [];
function expect(condition, what) {
  if (!condition) throw new Error(what);
}

// A page in a browser context of its own: storage, files and settings start empty. `fresh` keeps the first-run
// tutorial. `init` runs in the page before it loads; with `broken` the page is not expected to start; with
// `slowSave` the autosave keeps its minute, so what is stored was not stored by the clock.
async function open(browser, { width = 1366, height = 768, fresh = false, init, broken = false, slowSave = false, home = false, entrance = false } = {}) {
  const dir = await mkdtemp(join(root, 'group-'));
  // Without this, what the page saves would go to the downloads folder of the user.
  const context = await browser.createBrowserContext({ downloadBehavior: { policy: 'deny' } });
  const page = await context.newPage();
  await page.setViewport({ width, height });
  const errors = [];
  const dialogs = [];
  const answers = []; // replies to the next prompts; null cancels
  page.on('pageerror', (e) => errors.push(e.message));
  page.on('console', (m) => m.type() === 'error' && errors.push(m.text()));
  page.on('dialog', async (d) => {
    dialogs.push(d.message());
    const answer = d.type() === 'prompt' && answers.length ? answers.shift() : d.defaultValue();
    if (answer === null) await d.dismiss();
    else await d.accept(d.type() === 'prompt' ? answer : undefined);
  });
  await page.evaluateOnNewDocument((fresh, slowSave, entrance) => {
    if (!entrance) localStorage.setItem('friends:guest', '1');
    if (!fresh) localStorage.setItem('friends:tutorial-seen', '1');
    // Autosave in under a second instead of a minute; how many times its clock has rung, and what is being written.
    window.__saves = { rung: 0, writing: 0, written: 0 };
    const timeout = window.setTimeout;
    window.setTimeout = (fn, ms, ...a) => {
      if (!(ms >= 60000)) return timeout(fn, ms, ...a);
      return timeout(() => (window.__saves.rung++, fn(...a)), slowSave ? ms : ms / 100);
    };
    const transaction = IDBDatabase.prototype.transaction;
    IDBDatabase.prototype.transaction = function (stores, mode, ...a) {
      const t = transaction.call(this, stores, mode, ...a);
      if (mode === 'readwrite') {
        window.__saves.writing++;
        for (const end of ['complete', 'abort']) t.addEventListener(end, () => (window.__saves.writing--, window.__saves.written++));
      }
      return t;
    };
    // Keeps what is downloaded, to read it back.
    window.__downloads = [];
    window.__urls = [];
    const make = URL.createObjectURL.bind(URL);
    URL.createObjectURL = (blob) => {
      window.__downloads.push(blob);
      const url = make(blob);
      window.__urls.push(url);
      return url;
    };
    // Keeps the texts drawn on any canvas, to know what was painted.
    window.__drawn = new Set();
    const fill = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, ...a) {
      // Only the canvas of the physical maps: the hidden relation map draws too.
      if (this.canvas.closest?.('#places')) window.__drawn.add(String(text));
      return fill.call(this, text, ...a);
    };
  }, fresh, slowSave, entrance);
  if (init) await page.evaluateOnNewDocument(init);

  // The page draws on the next frame after a change: two frames later, what a click did is on screen.
  const settle = () =>
    page.evaluate(() => {
      const frame = () => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0)));
      return frame().then(frame);
    });
  // Waits for something the page does in its own time.
  const until = async (fn, what) => {
    for (const end = Date.now() + 30000; !(await fn()); await wait(20)) expect(Date.now() < end, `it never happened: ${what}`);
  };
  const ready = async () => {
    await page.waitForFunction(() => document.querySelector('#places canvas') && !document.querySelector('.loading-overlay'));
    await settle();
  };
  await page.goto(PAGE);
  if (!broken) await ready();

  // Presses the button with that text or accessible name inside the topmost open dialog, or `scope`.
  const press = async (label, scope = 'body') => {
    const done = await page.evaluate(
      (label, scope) => {
        const root = [...document.querySelectorAll('dialog[open]')].at(-1) ?? document.querySelector(scope);
        const found = [...root.querySelectorAll('button')].find((b) => !b.closest('[hidden]') && !b.hidden && (b.getAttribute('aria-label') ?? b.textContent) === label);
        found?.click();
        return Boolean(found);
      },
      label,
      scope,
    );
    expect(done, `no button "${label}" in ${scope}`);
    await settle();
  };

  // The names on the cards of "Mis roles", in their order.
  const cards = () => page.$$eval('.role-open', (l) => l.map((e) => e.textContent));
  // The app starts in "Mis roles"; most checks are about what is inside a role.
  const openRole = async (name) => {
    await page.evaluate((name) => [...document.querySelectorAll('.role-open')].find((b) => !name || b.textContent === name).click(), name);
    await settle();
  };
  if (!broken && !home && !entrance) await openRole();

  const s = {
    cards,
    openRole,
    goHome: () => press('Mis roles', '#topbar'),
    newRole: async (name) => {
      if (await page.$eval('#home', (e) => e.hidden)) await s.goHome();
      answers.push(name);
      await press('Crear rol', '#home');
    },
    // An action of the menu of a card.
    card: async (name, action) => {
      await press(`Opciones de ${name}`, '#home');
      await press(action, '.context-menu');
    },
    page,
    errors,
    dialogs,
    answers,
    dir,
    press,
    ready,
    settle,
    until,
    // What is on screen now has reached the autosave: its clock rang twice (the first may have rung just before the change) and nothing is being written.
    autosaved: async () => {
      const rung = await page.evaluate(() => window.__saves.rung);
      await page.waitForFunction((n) => window.__saves.rung >= n + 2 && !window.__saves.writing, {}, rung);
    },
    $: (selector, fn, ...args) => page.$eval(selector, fn, ...args),
    count: (selector) => page.$$eval(selector, (list) => list.length),
    text: (selector) => page.$eval(selector, (e) => e.textContent),
    names: () => page.$$eval('.character-list li .name', (list) => list.filter((e) => e.offsetParent).map((e) => e.textContent)),
    tab: async (id) => {
      await page.click(`#tab-${id}`);
      // A canvas keeps its 300 px default until the first paint, which can come late on a busy machine.
      if (id === 'places') await page.waitForFunction(() => document.querySelector('#places canvas').width !== 300);
      await settle();
    },
    add: async (name) => {
      if (await page.$eval('.add-row', (e) => e.hidden)) await press('Añadir personaje', '#panel');
      await page.$eval('.add-row input', (i, v) => (i.value = v), name);
      await press('Añadir', '#characters');
    },
    undo: async () => press('Deshacer', '#topbar'),
    // An item of a menu of the top bar.
    menu: async (title, label) => {
      await press(title, '.menu-bar');
      await press(label, '.menu');
    },
    download: async (title, label) => {
      const before = await page.evaluate(() => window.__downloads.length);
      if (label) await s.menu(title, label);
      else await press(title, '#topbar');
      await page.waitForFunction((n) => window.__downloads.length > n, {}, before);
    },
    lastText: () => page.evaluate(() => window.__downloads.at(-1).text()),
    upload: async (extension, name, content) => {
      const path = join(dir, name);
      await writeFile(path, content);
      const input = await page.$(`input[type=file][accept^="${extension}"]`);
      // It ends with a message or, for a role, with it open.
      const open = () => page.evaluate(() => sessionStorage.getItem('friends:open-role'));
      const [said, had] = [dialogs.length, await open()];
      await input.uploadFile(path);
      await until(async () => dialogs.length > said || (await open()) !== had, `an answer to ${name}`);
      await ready();
    },
    // Clicks the element itself, found and clicked in one step: the matrix rebuilds its cells on the next
    // frame, and `$eval` is two steps, so a late frame could leave it clicking a cell already replaced.
    click: async (selector) => {
      const done = await page.evaluate((selector) => {
        const found = document.querySelector(selector);
        found?.click();
        return Boolean(found);
      }, selector);
      expect(done, `nothing to click at ${selector}`);
      await settle();
    },
    // Whether there is red at that point of the maps canvas, in CSS pixels.
    redAt: ([x, y]) =>
      page.$eval(
        '#places canvas',
        (c, x, y) => {
          const k = c.width / c.clientWidth;
          const d = c.getContext('2d').getImageData(Math.round(x * k) - 2, Math.round(y * k) - 2, 5, 5).data;
          for (let i = 0; i < d.length; i += 4) if (d[i] > 200 && d[i + 1] < 80 && d[i + 2] < 80) return true;
          return false;
        },
        x,
        y,
      ),
    canvasBox: () => page.$eval('#places canvas', (c) => c.getBoundingClientRect().toJSON()),
    // Red pixels on the maps canvas: the color these checks draw with.
    ink: () =>
      page.$eval('#places canvas', (c) => {
        const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
        let n = 0;
        for (let i = 0; i < d.length; i += 4) if (d[i] > 240 && d[i + 1] < 20 && d[i + 2] < 20 && d[i + 3] > 200) n++;
        return n;
      }),
    drag: async (from, to) => {
      const box = await s.canvasBox();
      await page.mouse.move(box.x + from[0], box.y + from[1]);
      await page.mouse.down();
      await page.mouse.move(box.x + to[0], box.y + to[1], { steps: 6 });
      await page.mouse.up();
      await settle();
    },
    setColor: async (selector, value) => {
      await page.$eval(selector, (i, v) => {
        i.value = v;
        i.dispatchEvent(new Event('change'));
      }, value);
      await settle();
    },
    async close() {
      await context.close();
    },
  };
  return s;
}

// One group of checks on one page.
function group(name, options, fn) {
  groups.push({ name, options, fn });
}

group('first run shows the tutorial and the example', { fresh: true }, async (s) => {
  expect((await s.count('dialog[open]')) === 1, 'no tutorial on first run');
  await s.page.keyboard.press('Escape');
  await s.settle();
  expect((await s.names()).length === 8, 'the example does not have 8 characters');
  await s.page.reload();
  await s.ready();
  expect((await s.count('dialog[open]')) === 0, 'the tutorial came back');
});

group('characters: add, undo, search, markup stays text', {}, async (s) => {
  const hostile = '<img src=x onerror=alert(1)>';
  await s.add(hostile);
  expect((await s.names()).includes(hostile), 'the name is not shown as typed');
  expect((await s.count('.character-list img')) === 0, 'a name became markup');
  expect(!s.dialogs.length, 'a script ran');
  await s.undo();
  expect((await s.names()).length === 8, 'undo did not remove the character');
  await s.add('   ');
  expect((await s.names()).length === 8, 'an empty name was added');
  await s.page.type('#search input', 'Lira');
  await s.settle();
  expect((await s.names()).join() === 'Lira', `search shows ${await s.names()}`);
  await s.page.keyboard.press('Escape');
  await s.settle();
  expect((await s.names()).length === 8, 'Esc did not clear the search');
});

group('matrix: set a relation, refuse a bad one, undo', {}, async (s) => {
  await s.tab('matrix');
  const seen = await s.$('#matrix .matrix-scroll', (e) => {
    const box = e.getBoundingClientRect();
    return [e.scrollLeft, [...e.querySelectorAll('.matrix-header')].filter((h) => h.getBoundingClientRect().top < box.top + 20 && h.getBoundingClientRect().right <= box.left + e.clientWidth && h.textContent).map((h) => h.textContent)];
  });
  expect(seen[0] === 0 && (await s.names()).every((n) => seen[1].includes(n)), `the columns in sight are ${seen}`);
  const cell = '#matrix .matrix-cell[data-from]';
  const before = await s.text(cell);
  await s.click(cell);
  await s.$('.matrix-editor input[type=number]', (i) => (i.value = '11'));
  await s.press('Guardar', '.matrix-editor');
  expect((await s.text(cell)) === before, 'a value over 10 was saved');
  await s.$('.matrix-editor input[type=number]', (i) => (i.value = '-9'));
  await s.press('Guardar', '.matrix-editor');
  expect((await s.text(cell)) === '-9', 'the value was not saved');
  await s.undo();
  expect((await s.text(cell)) === before, 'undo did not restore the value');
});

group('entrance: as a guest, once', { entrance: true }, async (s) => {
  const open = () => s.$('#entrance', (e) => !e.hidden);
  expect((await open()) && (await s.text('#entrance h1')) === 'Mapa de relaciones', 'the app does not start at the entrance');
  for (let i = 0; i < 8; i++) {
    await s.page.keyboard.press('Tab');
    expect(await s.page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement.closest('#entrance'))), 'Tab reached what is below');
  }
  await s.page.evaluate(() => document.activeElement.blur());
  const said = s.dialogs.length;
  await s.page.keyboard.down('Control');
  await s.page.keyboard.press('KeyS');
  await s.page.keyboard.up('Control');
  expect(s.dialogs.length === said, 'Ctrl+S saved a role');
  await s.page.click('#entrance .guest');
  await s.settle();
  expect(!(await open()) && (await s.cards()).join() === 'Ejemplo', 'the guest does not reach "Mis roles"');
  await s.page.reload();
  await s.ready();
  expect(!(await open()), 'a returning guest is asked again');
  await s.page.click('#home .to-entrance');
  await s.settle();
  expect(await open(), '"Iniciar sesión" does not go to the entrance');
  await s.page.click('#entrance .guest');
  await s.page.click('.role-open');
  await s.settle();
  expect((await s.names()).length === 8, 'the role does not open with the mouse');
});

// The program for Windows, which has no accounts yet. With them, see accounts.js.
const inProgram = () => void ((window.chrome ??= {}).webview = { postMessage() {}, addEventListener() {} });
group('entrance: in the .exe the accounts are shown but not available', { entrance: true, init: inProgram }, async (s) => {
  const labels = () => s.page.$$eval('#entrance label', (l) => l.map((e) => e.textContent).join());
  const off = () => s.$('#entrance form', (f) => [...f.elements].every((e) => e.matches(':disabled')));
  expect((await s.text('#entrance [role=status]')).includes('aún no están disponibles'), 'it does not say so');
  expect((await labels()) === 'Correo,Contraseña' && (await off()), 'log in');
  await s.press('Crear cuenta', '#entrance');
  expect((await labels()) === 'Correo,Contraseña,Repite la contraseña' && (await off()), 'create an account');
  await s.press('Ya tengo cuenta', '#entrance');
  await s.press('He olvidado la contraseña', '#entrance');
  expect((await labels()) === 'Correo' && (await off()), 'recover the password');
  for (const width of [1366, 360]) {
    await s.page.setViewport({ width, height: 600 });
    await s.settle();
    const wide = await s.page.evaluate(() => [...document.querySelectorAll('#entrance *')].filter((e) => e.offsetParent && e.getBoundingClientRect().right > innerWidth + 1).length);
    expect(wide === 0, `out of the window at ${width}`);
  }
});

group('my roles: first start', { fresh: true, home: true }, async (s) => {
  expect((await s.text('#home h1')) === 'Mis roles', 'another title');
  expect((await s.cards()).join() === 'Ejemplo', 'the example is not the only card');
  expect((await s.text('.role-card')).includes('8 personajes'), 'the card does not count');
  expect((await s.count('dialog[open]')) === 0, 'the tutorial covers "Mis roles"');
  await s.openRole('Ejemplo');
  expect((await s.count('dialog.tutorial[open]')) === 1, 'no tutorial in the first role');
  expect((await s.text('.role-name')) === 'Ejemplo' && (await s.$('#home', (e) => e.hidden)), 'the role is not open');
});

group('my roles: create, rename, duplicate, delete', { home: true }, async (s) => {
  await s.newRole('Segunda');
  expect((await s.names()).length === 0 && (await s.text('.role-name')) === 'Segunda', 'the new role is not open and empty');
  await s.goHome();
  expect((await s.cards()).join() === 'Segunda,Ejemplo', 'the new role is not first');
  s.answers.push('Otra');
  await s.card('Segunda', 'Cambiar nombre…');
  await s.card('Ejemplo', 'Duplicar');
  expect((await s.cards()).join() === 'Ejemplo (copia),Otra,Ejemplo', `after renaming and duplicating: ${await s.cards()}`);
  expect(await s.page.evaluate(() => document.activeElement.getAttribute('aria-label') === 'Opciones de Ejemplo'), 'the focus is lost after the menu');
  await s.page.evaluate(() => (window.__confirm = window.confirm, (window.confirm = () => false)));
  await s.card('Otra', 'Eliminar…');
  expect((await s.cards()).length === 3, 'deleted without agreeing');
  await s.page.evaluate(() => (window.confirm = window.__confirm));
  for (const name of ['Otra', 'Ejemplo']) await s.card(name, 'Eliminar…');
  expect((await s.cards()).join() === 'Ejemplo (copia)', 'not deleted');
  expect(await s.page.evaluate(() => document.activeElement.className.includes('role-open')), 'the focus is lost after deleting');
  await s.card('Ejemplo (copia)', 'Eliminar…');
  expect((await s.cards()).join() === 'Rol 1', 'the last one does not leave an empty role');
});

group('my roles: export and import', { home: true }, async (s) => {
  await s.newRole('Vacía');
  await s.goHome();
  const before = await s.page.evaluate(() => window.__downloads.length);
  await s.card('Ejemplo', 'Exportar…');
  await s.page.waitForFunction((n) => window.__downloads.length > n, {}, before);
  const file = await s.lastText();
  const { nombre, personajes } = JSON.parse(file);
  expect(nombre === 'Ejemplo' && personajes.length === 8, 'another role was exported');
  await s.upload('.json', 'bad.json', 'nothing');
  expect((await s.cards()).length === 2 && !(await s.$('#home', (e) => e.hidden)), 'a bad file added a role or left the screen');
  await s.upload('.json', 'in.json', file);
  expect((await s.$('#home', (e) => e.hidden)) && (await s.names()).length === 8, 'the imported role is not open');
  await s.goHome();
  expect((await s.cards()).length === 3, 'the imported role has no card');
  // Over 1 MB the loading screen shows at once, and gives back what it blocked.
  await s.upload('.json', 'large.json', file + ' '.repeat(1100000));
  await s.page.click('#tab-matrix');
  await s.settle();
  expect(await s.$('#matrix', (e) => !e.hidden), 'the mouse does not reach the app after a large file');
});

group('my roles: back and forth', {}, async (s) => {
  await s.tab('places');
  s.answers.push('Ciudad');
  await s.menu('Mapas', 'Nuevo…');
  await s.click('.character-list .name');
  await s.page.click('#sheet input[aria-label="Nombre"]', { count: 3 });
  await s.page.keyboard.type('Renombrada');
  await s.goHome();
  await s.openRole('Ejemplo');
  expect((await s.names())[0] === 'Renombrada', 'the typed name was lost');
  for (const mode of ['Dibujar', 'Niebla']) {
    await s.press(mode, '#places');
    await s.goHome();
    await s.openRole('Ejemplo');
    expect(!(await s.page.evaluate(() => [...document.querySelectorAll('.mode-strip')].some((e) => e.offsetParent))), `still in "${mode}"`);
  }
  // A repeated name is refused: the role stays, with the reason in sight.
  await s.click('.character-list .name');
  await s.page.click('#sheet input[aria-label="Nombre"]', { count: 3 });
  await s.page.keyboard.type((await s.names())[1]);
  await s.goHome();
  expect((await s.$('#home', (e) => e.hidden)) && (await s.text('#sheet .status')) !== '', 'a refused name was dropped in silence');
  await s.page.click('#sheet input[aria-label="Nombre"]', { count: 3 });
  await s.page.keyboard.type('Libre');
  await s.newRole('Segunda');
  await s.autosaved();
  await s.page.reload();
  await s.ready();
  expect((await s.$('#home', (e) => e.hidden)) && (await s.text('.role-name')) === 'Segunda', 'a reload leaves the role');
  await s.goHome();
  await s.page.reload();
  await s.ready();
  expect(!(await s.$('#home', (e) => e.hidden)) && (await s.cards()).length === 2, 'a reload opens a role');
});

group('my roles: a relation being typed is kept on leaving', {}, async (s) => {
  const value = 'input[aria-label="Valor de la relación"]';
  const type = async (text) => {
    await s.tab('matrix');
    await s.click('.matrix-cell[data-from]');
    await s.page.click(value, { count: 3 });
    await s.page.keyboard.type(text);
    await s.goHome();
  };
  await type('11');
  expect((await s.$('#home', (e) => e.hidden)) && (await s.count(value)) === 1, 'a refused value was dropped in silence');
  await s.page.click(value, { count: 3 });
  await s.page.keyboard.type('-9');
  await s.newRole('Segunda');
  await s.goHome();
  await s.openRole('Ejemplo');
  await s.tab('matrix');
  expect((await s.text('.matrix-cell[data-from]')) === '-9' && (await s.count(value)) === 0, 'the typed relation was lost');
});

group('my roles: a double click only opens', { entrance: true }, async (s) => {
  await s.page.click('#entrance .guest', { count: 2 });
  await s.settle();
  expect(!(await s.$('#home', (e) => e.hidden)), 'the second click on the entrance opened a role');
  const box = await s.$('.role-card', (e) => e.getBoundingClientRect().toJSON());
  for (let x = box.x + 10; x < box.right - 60; x += 14) {
    await s.page.mouse.click(x, box.y + box.height / 2, { count: 2 });
    await s.settle();
    const touched = await s.page.evaluate(() => [!document.querySelector('#sheet').hidden, document.querySelector('#unsaved').style.visibility !== 'hidden', !document.querySelector('#home').hidden].join());
    expect(touched === 'false,false,false', `the second click reached the role at ${x}: ${touched}`);
    const back = await s.$('[aria-label="Mis roles"]', (e) => e.getBoundingClientRect().toJSON());
    await s.page.mouse.click(back.x + back.width / 2, back.y + back.height / 2, { count: 2 });
    await s.settle();
    expect(await s.$('#entrance', (e) => e.hidden), 'the second click on "‹ Mis roles" went to the entrance');
  }
  // A role so large that opening it takes longer than a double click.
  await s.page.evaluate(() => addEventListener('click', () => { for (const end = performance.now() + 700; performance.now() < end;); }, { once: true }));
  await s.page.mouse.click(box.x + 30, box.y + box.height / 2, { count: 2 });
  await s.settle();
  expect(await s.$('#sheet', (e) => e.hidden), 'the second click reached a role slow to open');
});

group('my roles: a reload soon after the first opening, before the autosave clock', { slowSave: true }, async (s) => {
  await wait(500);
  await s.page.reload();
  await s.ready();
  expect(await s.$('#home', (e) => e.hidden), 'the role was not stored on opening it');
});

group('my roles: the top row keeps to one line', {}, async (s) => {
  await s.add('Otro'); // with the notice of what is not in a file
  for (const width of [1366, 1200, 1199, 1100, 1099, 1000]) {
    await s.page.setViewport({ width, height: 768 });
    await s.settle();
    expect((await s.$('#topbar', (e) => e.offsetHeight)) < 50, `two lines at ${width}`);
  }
});

group('my roles: nothing below reacts', {}, async (s) => {
  await s.add('Nuevo');
  await s.goHome();
  const downloads = await s.page.evaluate(() => window.__downloads.length);
  const said = s.dialogs.length;
  for (const focus of ['h1', '.role-more']) {
    await s.$(`#home ${focus}`, (e) => e.focus());
    for (const key of ['KeyZ', 'KeyY', 'KeyS']) {
      await s.page.keyboard.down('Control');
      await s.page.keyboard.press(key);
      await s.page.keyboard.up('Control');
    }
    await s.page.keyboard.press('Delete');
  }
  expect((await s.page.evaluate(() => window.__downloads.length)) === downloads && s.dialogs.length === said, 'Ctrl+S saved a role');
  for (let i = 0; i < 12; i++) {
    await s.page.keyboard.press('Tab');
    expect(await s.page.evaluate(() => document.activeElement === document.body || Boolean(document.activeElement.closest('#home'))), 'Tab reached the app below');
  }
  await s.openRole('Ejemplo');
  expect((await s.names()).length === 9, 'a key changed the role below');
});

group('my roles: names and sizes', { home: true }, async (s) => {
  const markup = '<img src=x onerror=alert(1)>';
  for (const name of [markup, 'W'.repeat(300)]) {
    await s.newRole(name);
    expect((await s.text('.role-name')) === name, 'the name is not text in the top row');
    expect(await s.page.evaluate(() => document.documentElement.scrollWidth <= innerWidth), 'the top row is wider than the window');
    await s.goHome();
  }
  expect((await s.cards()).includes(markup) && (await s.count('#home img')) === 0, 'the name is not text on the card');
  for (const width of [1366, 900, 360]) {
    await s.page.setViewport({ width, height: 700 });
    await s.settle();
    const wide = await s.page.evaluate(() => [...document.querySelectorAll('#home, #home *')].filter((e) => e.offsetParent && (e.getBoundingClientRect().right > innerWidth + 1 || e.getBoundingClientRect().left < -1)).map((e) => e.className || e.tagName));
    expect(wide.length === 0, `out of the window at ${width}: ${wide}`);
    expect(await s.page.evaluate(() => [...document.querySelectorAll('.role-card')].every((e) => e.offsetHeight < 200)), `a card grows with its name at ${width}`);
  }
});

group('my roles: data of the earlier version', {}, async (s) => {
  await s.newRole('Vieja');
  await s.add('Ana');
  await s.goHome();
  await s.autosaved();
  await s.page.evaluate(
    () =>
      new Promise((done) => {
        indexedDB.open('friends').onsuccess = (e) => {
          const db = e.target.result;
          const t = db.transaction('roles', 'readwrite');
          const roles = t.objectStore('roles');
          roles.getAll().onsuccess = (r) => r.target.result.forEach(({ modifiedAt, ...role }) => roles.put(role));
          t.oncomplete = () => (db.close(), done());
        };
      }),
  );
  await s.page.reload();
  await s.ready();
  expect((await s.cards()).join() === 'Ejemplo,Vieja', 'a role is missing');
  expect(!(await s.text('#home')).includes('Modificado'), 'a date was made up');
  await s.openRole('Vieja');
  expect((await s.names()).join() === 'Ana', 'the role does not open');
});

group('files: save and load, CSV out and in', {}, async (s) => {
  await s.download('Guardar');
  const saved = await s.lastText();
  const file = JSON.parse(saved);
  expect(file.personajes.length === 8, 'the saved file lacks characters');
  await s.upload('.json', 'copy.json', saved);
  await s.download('Guardar');
  expect((await s.lastText()).length === saved.length, 'saving the loaded role gives something else');
  await s.download('Archivo', 'Exportar…');
  const csv = await s.lastText();
  await s.newRole('Vacía');
  await s.upload('.csv', 'in.csv', csv);
  expect((await s.names()).length === 8, 'the CSV did not come back');
});

group('hostile files are refused and add nothing', {}, async (s) => {
  const bad = ['', 'not json', '{"formato":"matriz-relaciones"', '{}', '[]', '{"formato":"matriz-relaciones","version":99}', '{"formato":"matriz-relaciones","version":5,"nombre":"x","personajes":7}'];
  for (const [i, content] of bad.entries()) {
    const said = s.dialogs.length;
    await s.upload('.json', `bad${i}.json`, content);
    expect(s.dialogs.length > said, `no message for file ${i}`);
  }
  await s.goHome();
  expect((await s.cards()).length === 1, 'a bad file added a role');
  await s.openRole();
  const said = s.dialogs.length;
  await s.upload('.csv', 'bad.csv', 'color\n#fff');
  expect(s.dialogs.length > said && (await s.names()).length === 8, 'a CSV without "nombre" was accepted');
});

group('autosave survives a reload', {}, async (s) => {
  await s.add('Persistente');
  await s.autosaved();
  await s.page.reload();
  await s.ready();
  expect((await s.names()).includes('Persistente'), 'the change was lost');
});

group('scenes keep their own relations', {}, async (s) => {
  await s.tab('matrix');
  const cell = '#matrix .matrix-cell[data-from]';
  const first = await s.text(cell);
  await s.press('Escenas', '#timeline');
  await s.press('Duplicar');
  await s.press('Cerrar');
  await s.click(cell);
  await s.$('.matrix-editor input[type=number]', (i) => (i.value = '-10'));
  await s.press('Guardar', '.matrix-editor');
  await s.press('Escena anterior', '#timeline');
  expect((await s.text(cell)) === first, 'the edit changed another scene');
  await s.press('Escena siguiente', '#timeline');
  expect((await s.text(cell)) === '-10', 'the edit was lost');
});

group('menu bar by keyboard, redo and Ctrl+S', {}, async (s) => {
  const key = async (k, ...mods) => {
    for (const m of mods) await s.page.keyboard.down(m);
    await s.page.keyboard.press(k);
    for (const m of mods) await s.page.keyboard.up(m);
    await s.settle();
  };
  const focused = () => s.page.evaluate(() => document.activeElement.textContent);
  await s.page.focus('.menu-bar > button');
  const trail = [];
  for (const k of ['ArrowRight', 'ArrowDown', 'ArrowDown', 'ArrowRight', 'Escape']) {
    await key(k);
    trail.push(await focused());
  }
  expect(trail.join() === 'Editar,Deshacer,Rehacer,Acercar,Ver', `the keyboard went ${trail.join()}`);
  expect((await s.count('.menu')) === 0, 'a menu stayed open');

  // The arrows go round the three views, which show one at a time.
  await s.page.focus('#tab-map');
  const views = [];
  for (const k of ['ArrowRight', 'ArrowRight', 'ArrowRight', 'ArrowLeft', 'Home', 'End']) {
    await key(k);
    views.push(await s.page.$$eval('#board > section', (l) => `${document.activeElement.id.slice(4)}:${l.filter((e) => e.offsetParent).map((e) => e.id)}`));
  }
  expect(views.join() === ['places', 'matrix', 'map', 'matrix', 'map', 'matrix'].map((v) => `${v}:${v}`).join(), `the views went ${views}`);
  await key('Home');

  await s.add('Nuevo');
  await s.undo();
  await s.menu('Editar', 'Rehacer');
  expect((await s.names()).includes('Nuevo'), 'redo did not give the character back');
  await s.page.focus('.menu-bar > button');
  await key('z', 'Control');
  await key('y', 'Control');
  expect((await s.names()).includes('Nuevo'), 'Ctrl+Y did not redo');
  await key('z', 'Control');
  await key('z', 'Control', 'Shift');
  expect((await s.names()).includes('Nuevo'), 'Ctrl+Shift+Z did not redo');

  // Ctrl+S saves what is still being typed in a field.
  await s.page.click('.character-list li .name');
  await s.page.click('#sheet input[aria-label="Nombre"]', { count: 3 });
  await s.page.keyboard.type('Renombrada');
  const before = await s.page.evaluate(() => window.__downloads.length);
  await key('s', 'Control');
  expect((await s.page.evaluate(() => window.__downloads.length)) === before + 1, 'Ctrl+S did not save');
  expect((await s.lastText()).includes('Renombrada'), 'Ctrl+S left out what was being typed');

  // In the player view it does nothing: the file name asked for is the name of the list.
  await s.tab('places');
  await s.press('Vista de jugadores', '#places');
  const asked = s.dialogs.length;
  await key('s', 'Control');
  expect(s.dialogs.length === asked, 'Ctrl+S asked for a name in the player view');
});

group('menus "Ver" and "Mapas": every action, from the relations tab too', {}, async (s) => {
  const shown = () => s.$('#places', (e) => !e.hidden);
  const maps = () => s.page.$$eval('#places .map-select option', (l) => l.map((o) => o.textContent));
  const dialog = () => s.page.$eval('dialog[open]', (d) => d.textContent);
  expect(!(await shown()), 'did not start on the relations tab');
  await s.menu('Ver', 'Acercar');
  expect(!(await shown()), 'zooming left the relations tab');
  s.answers.push('Cueva');
  await s.menu('Mapas', 'Nuevo…');
  expect((await shown()) && (await maps()).includes('Cueva'), 'no new map, or its tab not shown');
  s.answers.push('Gruta');
  await s.menu('Mapas', 'Renombrar…');
  expect((await maps()).includes('Gruta'), 'not renamed');
  await s.menu('Mapas', 'Borrar…');
  expect((await maps()).length === 1, 'not deleted');
  for (const [menu, item, title] of [['Mapas', 'Lugares…', 'Lugares'], ['Mapas', 'Misiones…', 'Misiones'], ['Ver', 'Ocultar personajes…', 'visibles']]) {
    await s.menu(menu, item);
    expect((await dialog()).includes(title), `no dialog for ${item}`);
    await s.press('Cerrar');
    const at = await s.page.evaluate(() => document.activeElement.textContent);
    expect(at === menu, `after ${item} the focus went to "${at}"`);
  }
  const ticked = async () => {
    await s.press('Ver', '.menu-bar');
    const value = await s.page.$eval('.menu [role=menuitemcheckbox]', (e) => e.getAttribute('aria-checked'));
    await s.page.keyboard.press('Escape');
    return value;
  };
  expect((await ticked()) === 'false', 'ticked from the start');
  await s.menu('Ver', 'Ver todas las relaciones');
  expect((await ticked()) === 'true', 'not ticked');

  // A selection shows its actions over the map, which stays where it was.
  await s.menu('Mapas', 'Lugares…');
  const before = await s.canvasBox();
  await s.press('Seleccionar Taberna');
  expect((await s.count('.map-context button:not([hidden])')) === 3, 'no actions for the selected place');
  expect(JSON.stringify(await s.canvasBox()) === JSON.stringify(before), 'selecting a place moved the map');

  // From the drawing tools, "Lugares" goes back to the places first.
  await s.press('Dibujar', '#places');
  await s.menu('Mapas', 'Lugares…');
  expect(await s.$('.draw-bar', (e) => e.hidden), 'the drawing bar stayed');
  await s.press('Cerrar');

  await s.menu('Ver', 'Vista de jugadores');
  expect(await s.page.evaluate(() => document.body.classList.contains('players')), 'not in the player view');
  const masters = await s.page.$$eval('#places .map-select, #places .map-zoom button', (l) => l.filter((e) => e.offsetParent).length);
  expect(masters === 0, 'the player view shows the master\'s selector or zoom buttons');
  // "Rehacer" gives back what was undone there.
  await s.press('Cubrir todo', '.fog-bar');
  await s.press('Deshacer', '.player-bar');
  await s.press('Rehacer', '.player-bar');
  expect(await s.$('.player-bar', (e) => [...e.querySelectorAll('button')].find((x) => x.textContent === 'Rehacer').getAttribute('aria-disabled') === 'true'), 'nothing was redone');
});

group('right click on the map: new map and new layer', {}, async (s) => {
  const items = () => s.page.$$eval('.context-menu button', (l) => l.map((b) => b.textContent).join());
  const rightClick = async () => {
    const box = await s.canvasBox();
    await s.page.mouse.click(box.x + 30, box.y + box.height / 2, { button: 'right' });
    await s.settle();
  };
  const maps = () => s.count('#places .map-select option');
  await s.tab('places');
  // Not in the middle of a shape: a new layer would drop the points.
  await s.press('Polígono', '#places');
  const box = await s.canvasBox();
  await s.page.mouse.click(box.x + 40, box.y + box.height - 60);
  await rightClick();
  expect((await s.count('.context-menu')) === 0, 'the menu opened with a polygon half drawn');
  await s.press('Seleccionar', '#places');
  await rightClick();
  expect((await items()) === 'Nuevo mapa…,Nueva capa…', `the ground offers "${await items()}"`);
  s.answers.push('Sótano');
  await s.press('Nueva capa…', '.context-menu');
  expect((await s.text('.layers-panel')).includes('Sótano'), 'the new layer is not shown');
  await s.press('Cerrar el panel', '.layers-panel');
  await s.menu('Mapas', 'Borrar…');
  expect((await maps()) === 0, 'the map is still there');
  await rightClick();
  expect((await items()) === 'Nuevo mapa…', `without maps it offers "${await items()}"`);
  s.answers.push('Cueva');
  await s.press('Nuevo mapa…', '.context-menu');
  expect((await maps()) === 1, 'no new map');
});

group('review fixes: Ctrl+S in the matrix, held Enter, redo of a map, menus', {}, async (s) => {
  const ctrl = async (k) => {
    await s.page.keyboard.down('Control');
    await s.page.keyboard.press(k);
    await s.page.keyboard.up('Control');
    await s.settle();
  };
  const downloads = () => s.page.evaluate(() => window.__downloads.length);
  // Ctrl+S in the relation editor applies what was typed, or saves nothing.
  await s.tab('matrix');
  await s.click('#matrix .matrix-cell[data-from]');
  await s.$('.matrix-editor input[type=number]', (i) => (i.focus(), i.select()));
  await s.page.keyboard.type('11');
  const none = await downloads();
  await ctrl('s');
  expect((await downloads()) === none, 'a file was saved with a refused value in the editor');
  await s.$('.matrix-editor input[type=number]', (i) => (i.focus(), i.select()));
  await s.page.keyboard.type('-9');
  await s.page.type('.matrix-editor input[type=text]', 'zzz');
  await ctrl('s');
  expect((await downloads()) === none + 1 && (await s.lastText()).includes('zzz'), 'what was typed is not in the file');

  // Holding Enter on a title must not run its items.
  await s.add('Uno');
  await s.page.focus('.menu-bar > button:nth-child(2)');
  await s.page.keyboard.down('Enter');
  for (let i = 0; i < 4; i++) await s.page.keyboard.down('Enter');
  await s.page.keyboard.up('Enter');
  await s.settle();
  expect((await s.names()).includes('Uno'), 'holding Enter ran "Deshacer"');
  await s.page.keyboard.press('Escape');

  // Redoing a new map shows it again.
  const chosen = () => s.$('#places .map-select', (e) => e.selectedOptions[0]?.textContent);
  s.answers.push('Dos');
  await s.menu('Mapas', 'Nuevo…');
  await s.undo();
  await s.press('Rehacer', '#topbar');
  expect((await chosen()) === 'Dos', `after redo the map on screen is "${await chosen()}"`);

  // Scrolling the page closes an open menu.
  await s.page.setViewport({ width: 600, height: 700 });
  await s.settle();
  await s.press('Archivo', '.menu-bar');
  await s.page.evaluate(() => window.scrollBy(0, 200));
  await s.settle();
  expect((await s.count('.menu')) === 0, 'the menu stayed while the page scrolled');

  // Without maps, the zoom of the "Ver" menu is off.
  await s.page.setViewport({ width: 1366, height: 768 });
  await s.settle(); // the resize closes menus
  await s.menu('Mapas', 'Borrar…');
  await s.menu('Mapas', 'Borrar…');
  await s.press('Ver', '.menu-bar');
  expect(await s.$('.menu button', (b) => b.getAttribute('aria-disabled') === 'true'), 'zoom is offered with no map');
});

group('layers panel: maps, layers, order, eye, opacity and both modes', {}, async (s) => {
  const panel = '.layers-panel';
  const shown = () => s.$(panel, (e) => !e.hidden);
  const maps = () => s.page.$$eval('.layers-panel .map-row .pick', (l) => l.map((e) => e.textContent));
  const layers = () => s.page.$$eval('.layers-panel .layer-row label', (l) => l.map((e) => e.textContent));
  const more = async (of, item) => {
    await s.press(`Más acciones: ${of}`, panel);
    await s.press(item, '.context-menu');
  };
  const focused = () => s.page.evaluate(() => document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent);
  await s.tab('places');
  expect(!(await shown()), 'open from the start');
  await s.press('Capas', '#places');
  expect(await shown(), 'the button does not open it');
  expect((await layers()).join() === 'Capa 1' && (await maps()).join() === 'Posada del Cruce', `it shows ${await layers()} of ${await maps()}`);

  s.answers.push('Alta');
  await s.press('Añadir capa', panel);
  expect((await layers()).join() === 'Alta,Capa 1', `after adding: ${await layers()}`);
  await s.press('Bajar la capa Alta', panel);
  expect((await layers()).join() === 'Capa 1,Alta', 'not moved down');
  await s.undo();
  expect((await layers()).join() === 'Alta,Capa 1', 'undo did not move it back');
  s.answers.push('Azotea');
  await more('capa Alta', 'Renombrar…');
  expect((await layers())[0] === 'Azotea', 'not renamed');
  await more('capa Azotea', 'Borrar');
  expect((await layers()).join() === 'Capa 1', 'not deleted');
  await s.press('Más acciones: capa Capa 1', panel);
  const off = await s.page.$$eval('.context-menu button[aria-disabled=true]', (l) => l.map((b) => b.textContent).join());
  expect(off === 'Quitar fondo,Borrar', `disabled: ${off}`);
  await s.page.keyboard.press('Escape');

  // Opacity and the eye change what is painted, and are kept.
  const ink = async () => (await s.settle(), s.$('#places canvas', (c) => {
    const d = c.getContext('2d').getImageData(0, 0, c.width, c.height).data;
    let sum = 0;
    for (let i = 3; i < d.length; i += 4) sum += d[i];
    return sum;
  }));
  const full = await ink();
  const slider = '.layers-panel input[type=range]';
  await s.$(slider, (i) => (i.dataset.same = '1'));
  await s.page.focus(slider);
  await s.page.keyboard.press('Home');
  await s.settle();
  expect((await s.$(slider, (i) => i.value + i.dataset.same + (document.activeElement === i))) === '101true', 'the slider was rebuilt, lost the focus or did not reach 10 %');
  const faint = await ink();
  expect(faint < full * 0.5, `opacity 10 % painted ${faint} of ${full}`);
  await s.press('Ver capa Capa 1', panel);
  expect((await ink()) < faint, 'hiding the layer changed nothing');
  await s.press('Ver capa Capa 1', panel);
  await s.page.focus(slider);
  await s.page.keyboard.press('End');

  // Maps: a new one, their order, and choosing one shows it.
  const chosen = () => s.$('#places .map-select', (e) => e.selectedOptions[0]?.textContent);
  s.answers.push('Cueva');
  await s.press('Nuevo mapa', panel);
  expect((await maps()).join() === 'Posada del Cruce,Cueva' && (await chosen()) === 'Cueva', `maps: ${await maps()}, on screen ${await chosen()}`);
  await s.press('Subir el mapa Cueva', panel);
  expect((await maps()).join() === 'Cueva,Posada del Cruce', 'the map did not go up');
  await s.press('Posada del Cruce', panel);
  expect((await chosen()) === 'Posada del Cruce', 'choosing a map did not show it');
  s.answers.push('Gruta');
  await more('mapa Cueva', 'Renombrar…');
  expect((await maps())[0] === 'Gruta', 'map not renamed');
  await more('mapa Gruta', 'Borrar');
  expect((await maps()).join() === 'Posada del Cruce', 'map not deleted');

  // Dropdown: Esc closes it and gives the focus back.
  await s.press('Cerrar el panel', panel);
  await s.page.focus('.map-float button[aria-pressed]');
  await s.page.keyboard.press('Enter');
  await s.settle();
  await s.page.keyboard.press('Escape');
  await s.settle();
  expect(!(await shown()) && (await focused()) === 'Capas', `after Esc the focus is on "${await focused()}"`);
  await s.menu('Ver', 'Panel de capas');
  expect(await shown(), '"Ver" does not open it');
  await s.press('Cerrar el panel', panel);

  // Fixed: its own column, open after a reload.
  const width = () => s.$('#places canvas', (c) => c.clientWidth);
  const wide = await width();
  await s.menu('Mapas', 'Capas…');
  await s.press('Fijar', panel);
  await s.settle();
  expect((await width()) < wide - 200, 'the fixed panel did not take its own column');
  await s.page.reload();
  await s.ready();
  await s.tab('places');
  expect((await shown()) && !(await s.page.$('.layers-panel [aria-label="Cerrar el panel"]:not([hidden])')), 'not fixed after a reload');
  await s.press('Vista de jugadores', '#places');
  expect(await s.$(panel, (e) => e.offsetParent === null), 'the players see the panel');
  await s.press('Salir de la vista de jugadores', '.player-bar');
  await s.menu('Archivo', 'Opciones…');
  await s.page.select('#options-layers', 'dropdown');
  await s.press('Cerrar');
  expect(!(await shown()), 'the option did not turn it back into a dropdown');

  await s.page.setViewport({ width: 360, height: 700 });
  await s.settle();
  await s.press('Capas', '#places');
  expect((await s.page.evaluate(() => document.documentElement.scrollWidth)) <= 360, 'sideways scroll at 360 px');
  const under = await s.page.evaluate(() => {
    const [map, panel] = ['#places .map-stage', '.layers-panel'].map((e) => document.querySelector(e).getBoundingClientRect());
    return panel.top >= map.bottom - 1 && panel.width > 340;
  });
  expect(under, 'on a narrow screen the panel is not under the map, across it');
});

group('layers panel: dragging layers and maps with the mouse', {}, async (s) => {
  const panel = '.layers-panel';
  const maps = () => s.page.$$eval('.layers-panel .map-row .pick', (l) => l.map((e) => e.textContent).join());
  const layers = () => s.page.$$eval('.layers-panel .layer-row label', (l) => l.map((e) => e.textContent).join());
  const names = { map: '.map-row .pick', layer: '.layer-row label' };
  // The middle of the name with that text, moved `dy` px down.
  const at = (kind, text, dy = 0) =>
    s.page.$$eval(`.layers-panel ${names[kind]}`, (l, text, dy) => {
      const b = l.find((e) => e.textContent === text).getBoundingClientRect();
      return [b.x + 12, b.y + b.height / 2 + dy];
    }, text, dy);
  const drag = async (from, to, before) => {
    await s.page.mouse.move(...from);
    await s.page.mouse.down();
    await s.page.mouse.move(...to, { steps: 6 });
    await before?.();
    await s.page.mouse.up();
    await s.settle();
  };
  await s.tab('places');
  await s.press('Capas', '#places');
  for (const name of ['Media', 'Alta']) {
    s.answers.push(name);
    await s.press('Añadir capa', panel);
  }
  expect((await layers()) === 'Alta,Media,Capa 1', `start: ${await layers()}`);
  await drag(await at('layer', 'Alta'), await at('layer', 'Capa 1', 40));
  expect((await layers()) === 'Media,Capa 1,Alta', `dragged to the bottom: ${await layers()}`);
  await s.undo();
  expect((await layers()) === 'Alta,Media,Capa 1', 'undo did not bring the order back');
  const checked = () => s.$('.layer-row input:checked', (e) => e.labels[0].textContent);
  const before = await checked();
  await drag(await at('layer', 'Capa 1'), await at('layer', 'Alta', -6));
  expect((await layers()) === 'Capa 1,Alta,Media', `dragged to the top: ${await layers()}`);
  expect((await checked()) === before, 'dragging also chose the layer');

  s.answers.push('Cueva');
  await s.press('Nuevo mapa', panel);
  await s.press('Capas del mapa Cueva', panel);
  await s.press('Posada del Cruce', panel);
  await drag(await at('map', 'Cueva'), await at('map', 'Posada del Cruce', -6));
  expect((await maps()) === 'Cueva,Posada del Cruce', `maps: ${await maps()}`);
  expect((await s.$('#places .map-select', (e) => e.selectedOptions[0].textContent)) === 'Posada del Cruce', 'dragging also showed the map');

  // Esc gives the drag up, and the panel stays.
  await drag(await at('map', 'Cueva'), await at('map', 'Posada del Cruce', 60), () => s.page.keyboard.press('Escape'));
  expect((await maps()) === 'Cueva,Posada del Cruce' && (await s.$(panel, (e) => !e.hidden)), 'Esc did not give up the drag');
  // Something changing the rows drops it.
  await drag(await at('layer', 'Capa 1'), await at('layer', 'Media', 40), async () => {
    await s.page.keyboard.down('Control');
    await s.page.keyboard.press('z');
    await s.page.keyboard.up('Control');
    await s.settle();
  });
  expect((await maps()) === 'Posada del Cruce,Cueva' && (await layers()).startsWith('Capa 1,Alta,Media'), `after undo mid-drag: ${await maps()} / ${await layers()}`);
  expect((await s.count('.layers-panel .drop-before, .layers-panel .drop-after, .layers-panel .dragged')) === 0, 'a drag mark stayed');
});

group('review fixes: dialog styles, a collapsed map, Esc and focus of the panel', {}, async (s) => {
  const panel = '.layers-panel';
  const open = () => s.$(panel, (e) => !e.hidden);
  const focused = () => s.page.evaluate(() => document.activeElement.getAttribute('aria-label') ?? document.activeElement.labels?.[0]?.textContent ?? document.activeElement.textContent);
  await s.tab('places');

  // The lists of the other dialogs keep their look.
  await s.menu('Mapas', 'Lugares…');
  expect((await s.$('dialog[open] ul', (e) => getComputedStyle(e).listStyleType)) === 'none', 'the list of places has bullets');
  expect((await s.$('dialog[open]', (e) => e.getBoundingClientRect().width)) <= 561, 'the dialog of places is wider than before');
  await s.press('Cerrar');

  // "Capas…" and "Nueva capa…" show the layer even with its map collapsed.
  await s.press('Capas', '#places');
  await s.press('Capas del mapa Posada del Cruce', panel);
  await s.menu('Mapas', 'Capas…');
  expect((await focused()) === 'Capa 1', `"Capas…" left the focus on "${await focused()}"`);

  // Esc closes the dropdown also after clicking it, or the map.
  await s.page.click('.panel-head h2');
  await s.page.keyboard.press('Escape');
  await s.settle();
  expect(!(await open()), 'Esc after clicking the panel did not close it');
  await s.press('Capas', '#places');
  const box = await s.canvasBox();
  await s.page.mouse.click(box.x + 30, box.y + box.height / 2);
  await s.page.keyboard.press('Escape');
  await s.settle();
  expect(!(await open()), 'Esc from the map did not close it');

  // Esc during a drag, released over the same name, does not choose it.
  s.answers.push('Cueva');
  await s.press('Capas', '#places');
  await s.press('Nuevo mapa', panel);
  const [x, y] = await s.page.$$eval('.map-row .pick', (l) => {
    const b = l[0].getBoundingClientRect();
    return [b.x + 12, b.y + b.height / 2];
  });
  await s.page.mouse.move(x, y);
  await s.page.mouse.down();
  await s.page.mouse.move(x + 20, y, { steps: 4 });
  await s.page.keyboard.press('Escape');
  await s.settle();
  await s.page.mouse.up();
  await s.settle();
  expect((await s.$('#places .map-select', (e) => e.selectedOptions[0].textContent)) === 'Cueva', 'the cancelled drag showed the map');

  // A panel that started fixed still gives the focus back somewhere when it closes.
  await s.press('Fijar', panel);
  await s.page.reload();
  await s.ready();
  await s.tab('places');
  await s.press('Soltar', panel);
  await s.page.focus('.panel-head [aria-label="Cerrar el panel"]');
  await s.page.keyboard.press('Enter');
  await s.settle();
  expect((await focused()) === 'Capas', `after closing, the focus is on "${(await focused()).slice(0, 40)}"`);
});

group('theme is remembered and the relation map exports', {}, async (s) => {
  const theme = () => s.page.evaluate(() => document.documentElement.dataset.theme);
  const before = await theme();
  await s.menu('Archivo', 'Opciones…');
  await s.page.select('#options-theme', before === 'dark' ? 'light' : 'dark');
  await s.press('Cerrar');
  expect((await theme()) !== before, 'the theme did not change');
  await s.page.reload();
  await s.ready();
  expect((await theme()) !== before, 'the theme was forgotten');
  await s.download('Archivo', 'Exportar PNG…');
  expect((await s.page.evaluate(() => window.__downloads.at(-1).type)) === 'image/png', 'no PNG');
});

group('relation map: the eye of the list, "Generar mapa" and "Reorganizar"', {}, async (s) => {
  // Where each name was last drawn on the relation map.
  await s.page.evaluate(() => {
    const fill = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, ...a) {
      if (this.canvas.closest?.('#map')) window.__at[text] = [Math.round(x), Math.round(y)];
      return fill.call(this, text, x, y, ...a);
    };
  });
  const drawn = async (act) => {
    await s.page.evaluate(() => (window.__at = {}));
    await act();
    await s.page.waitForFunction(() => ![...document.querySelectorAll('#map button')].some((b) => b.disabled));
    await s.press('Ajustar', '#map');
    return s.page.evaluate(() => window.__at);
  };
  const same = (a, b) => JSON.stringify(a) === JSON.stringify(b);
  const eye = () => s.click('.character-list input[aria-label="Mostrar Lira"]');
  const names = await s.names();
  const all = await drawn(() => s.press('Generar mapa', '#map'));
  expect(names.every((n) => all[n]), `the map shows ${Object.keys(all)}`);
  const again = await drawn(() => s.press('Reorganizar', '#map'));
  expect(names.every((n) => again[n]) && !same(again, all), '"Reorganizar" gives the same places');
  expect(same(await drawn(() => s.undo()), all), '"Deshacer" does not give the places back');

  // The eye counts from the next "Generar mapa".
  await eye();
  const without = await drawn(() => s.press('Generar mapa', '#map'));
  expect(!without.Lira && without.Sela, 'the eye does not take the character off the map');
  expect((await s.names()).includes('Lira') && (await s.$('#sheet', (e) => e.hidden)), 'the eye takes it off the list, or opens its sheet');
  expect((await s.$('.character-list li:first-child .eye', (e) => getComputedStyle(e).opacity)) === '1', 'the eye of a hidden character does not show');
  await eye();
  expect((await drawn(() => s.press('Generar mapa', '#map'))).Lira, 'the eye does not bring the character back');
});

// Keeps the opacity of each batch of relation lines (the only strokes given a path), apart for each map and for an exported image.
const watchLines = () => {
  window.__lines = { map: new Set(), places: new Set(), image: new Set() };
  const stroke = CanvasRenderingContext2D.prototype.stroke;
  CanvasRenderingContext2D.prototype.stroke = function (path) {
    if (!path) return stroke.call(this);
    window.__lines[this.canvas.closest('#map, #places')?.id ?? 'image'].add(Math.round(this.globalAlpha * 100) / 100);
    return stroke.call(this, path);
  };
};
// What `linesOf` gives: the opacities of the lines on that map in its next drawings, from faint to full.
const linesOf = async (s, where, act) => {
  await s.page.evaluate((where) => window.__lines[where].clear(), where);
  await act();
  await s.settle();
  return s.page.evaluate((where) => [...window.__lines[where]].sort(), where);
};
const slideFade = (s, tab, value) =>
  s.$(`#${tab} .fade-control input[type=range]`, (i, v) => {
    i.value = v;
    i.dispatchEvent(new Event('input'));
  }, value);

group('far lines fade on the relation map', { init: watchLines }, async (s) => {
  const { page } = s;
  const box = '#map .fade-control input[type=checkbox]';
  const slider = '#map .fade-control input[type=range]';
  const tick = () => s.click(box);
  const full = (lines) => lines.at(-1) === 1;
  const sliderHidden = () => s.$(slider, (i) => i.offsetParent === null);
  const image = () => linesOf(s, 'image', () => s.download('Archivo', 'Exportar PNG…'));
  const zoom = () => s.press('Acercar', '#map');
  await s.click('#map .aspect-button');

  expect(await sliderHidden(), 'the slider shows while it is off');
  expect(String(await linesOf(s, 'map', zoom)) === '1', 'lines are not all in full with it off');
  expect(String(await image()) === '1', 'the image is not in full with it off');
  const faded = await linesOf(s, 'map', tick);
  expect(!(await sliderHidden()), 'the slider does not show');
  expect(full(faded) && faded[0] < 0.7, `nothing faded: ${faded}`);
  expect(String(await linesOf(s, 'map', zoom)) === String(faded), 'zooming changes what fades');
  expect(String(await image()) === String(faded), 'the image does not fade as the screen');
  const lighter = await linesOf(s, 'map', () => slideFade(s, 'map', '30'));
  expect(full(lighter) && lighter[0] > faded[0], `the slider changes nothing: ${lighter}`);

  await page.reload();
  await s.ready();
  expect(await s.$(box, (i) => i.checked), 'the tick was forgotten');
  expect((await s.$(slider, (i) => i.value)) === '30', 'the amount was forgotten');
  expect(String(await linesOf(s, 'map', zoom)) === String(lighter), 'it does not look as before the reload');

  // With a selected character or a search, the lines are in full or dimmed (0.12) as without fading.
  await s.click('.character-list .name');
  const selected = await linesOf(s, 'map', () => s.press('Localizar', '#sheet'));
  expect(selected.includes(1) && selected.every((o) => o === 1 || o === 0.12), `with a selected character: ${selected}`);
  const found = await linesOf(s, 'map', () =>
    s.$('#search input', (i) => {
      i.value = 'amigos'; // a relation type: a name lights no lines
      i.dispatchEvent(new Event('input'));
    }),
  );
  expect(found.includes(1) && found.every((o) => o === 1 || o === 0.12), `with a search: ${found}`);
});

group('far lines fade on the physical maps, strong ones too', { init: watchLines }, async (s) => {
  const { page } = s;
  // Two towns of 3, everyone related with a 10.
  const role = createRole('Pueblos');
  const map = addMap(role, 'Comarca');
  const layerId = contentOf(role, map.id).layers[0].id;
  const ids = [0, 60, 120, 3000, 3060, 3120].map((x, i) => {
    const { id } = addCharacter(role, { name: `P${i}` });
    placeCharacter(role, id, { mapId: map.id, layerId, x, y: 0 });
    return id;
  });
  ids.forEach((a, i) => ids.slice(i + 1).forEach((b) => setRelation(role, a, b, { value: 10, type: 'amigos' })));
  // A second scene, the one on screen, where every relation between the towns changes.
  duplicateScene(role, role.sceneId);
  for (const a of ids.slice(0, 3)) for (const b of ids.slice(3)) setRelation(role, a, b, { value: 9, type: 'amigos' });
  await s.upload('.json', 'towns.json', JSON.stringify(serializeRole(role)));
  const tick = () => s.click('#places .fade-control input[type=checkbox]');
  const zoom = () => s.press('Acercar', '#places .map-zoom');
  const place = async () => JSON.stringify(await s.canvasBox());
  const is = (lines, wanted, what) => expect(String(lines) === String(wanted), `${what}: ${lines}`);

  await s.tab('places');
  await s.menu('Ver', 'Ver todas las relaciones');
  is(await linesOf(s, 'places', zoom), [1], 'with it off');
  const before = await place();
  await s.click('#places .aspect-button');
  is(await linesOf(s, 'places', tick), [0.3, 1], 'with it on');
  expect((await place()) === before, 'the box moves the map');
  const most = await linesOf(s, 'places', () => slideFade(s, 'places', '90'));
  expect(most[0] === 0.1 && most.at(-1) === 1 && most.slice(0, -1).every((o) => o <= 0.2), `at the most: ${most}`);
  is(await linesOf(s, 'image', () => s.download('Archivo', 'Exportar PNG…')), most, 'in the image');
  expect(!(await s.$('#map .fade-control input[type=checkbox]', (i) => i.checked)), 'the relation map fades too');

  const found = await linesOf(s, 'places', () =>
    s.$('#search input', (i) => {
      i.value = 'amigos';
      i.dispatchEvent(new Event('input'));
    }),
  );
  is(found, [1], 'found by the search');
  const missed = await linesOf(s, 'places', () =>
    s.$('#search input', (i) => {
      i.value = 'nadie';
      i.dispatchEvent(new Event('input'));
    }),
  );
  is(missed, [0.12], 'passed by by the search');
  await linesOf(s, 'places', () =>
    s.$('#search input', (i) => {
      i.value = '';
      i.dispatchEvent(new Event('input'));
    }),
  );

  await s.press('Vista de jugadores', '#places');
  is(await linesOf(s, 'places', () => s.click('.player-bar > .check-row input')), most, 'for the players');
  await page.keyboard.press('Escape');
  await s.settle();

  // Selected, all the lines of a character are in full.
  await s.click('.character-list .name');
  await s.press('Localizar', '#sheet');
  const at = await s.canvasBox();
  const free = await s.$('#sheet', (e) => e.getBoundingClientRect().left - 8); // the sheet lies over the rest
  await page.mouse.click((at.x + free) / 2, at.y + at.height / 2, { button: 'right' });
  await wait(1000); // the rings of "Localizar" end
  is(await linesOf(s, 'places', () => s.press('Ver relaciones')), [1], 'of a selected character');

  // Without a selection again: what changed since the scene before is in full with "Ver cambios".
  await page.reload();
  await s.ready();
  await s.tab('places');
  is(await linesOf(s, 'places', zoom), most, 'after a reload');
  is(await linesOf(s, 'places', () => s.press('Ver cambios', '#timeline')), [1], 'that changed');
});

// With the panel fixed the map is narrow in a window that is not.
for (const [width, fixed] of [[360, false], [320, false], [900, true], [960, true], [1000, true], [1100, true], [1200, true], [1366, true]]) {
  group(`far lines: the control is clear of the others at ${width} px`, { width, init: fixed ? () => localStorage.setItem('friends:settings', '{"layersPanel":"fixed","aspectOpen":true}') : () => localStorage.setItem('friends:settings', '{"aspectOpen":true}') }, async (s) => {
    await s.tab('places');
    if (fixed) expect(await s.count('#places .layers-panel:not([hidden])'), 'the panel is not fixed');
    await s.click('.character-list .name');
    await s.press('Localizar', '#sheet');
    const at = await s.canvasBox();
    await s.page.mouse.click(at.x + at.width / 2, at.y + at.height / 2, { button: 'right' });
    await s.settle();
    await s.press('Ver relaciones');
    await s.press('Cerrar la ficha');
    expect(await s.$('#places .map-context', (e) => e.offsetWidth > 0), 'the bar of the selection does not show');
    for (const on of [false, true]) {
      if (on) await s.click('#places .fade-control input');
      const wrong = await s.page.evaluate(() => {
        const box = (selector) => document.querySelector(`#places ${selector}`).getBoundingClientRect();
        const [stage, fade] = [box('.map-stage'), box('.aspect-box')];
        const covers = (b) => b.left < fade.right && b.right > fade.left && b.top < fade.bottom && b.bottom > fade.top;
        const control = document.querySelector('#places .aspect-box');
        return [
          covers(box('.map-zoom')) && 'the zoom buttons',
          covers(box('.map-float')) && 'the buttons over it',
          covers(box('.place-tools')) && 'the tools',
          covers(box('.map-context')) && 'the bar of the selection',
          (fade.right > stage.right || control.scrollWidth > control.clientWidth) && 'its own edge',
        ].filter(Boolean);
      });
      expect(!wrong.length, `${on ? 'on' : 'off'}, it meets ${wrong}`);
    }
  });
}

group('sheet: opens, commits, follows, fixes, closes', {}, async (s) => {
  const { page } = s;
  const shown = () => s.$('#sheet', (e) => e.offsetParent !== null);
  const name = () => s.$('#sheet input[aria-label="Nombre"]', (i) => i.value);
  const focused = () => page.evaluate(() => document.activeElement.textContent || document.activeElement.getAttribute('aria-label'));
  const map = () => s.$('#map .map-stage', (e) => e.clientWidth);
  const row = async (i) => {
    await (await page.$$('.character-list .name'))[i].click();
    await s.settle();
  };
  const type = async (text) => {
    await page.click('#sheet input[aria-label="Nombre"]', { count: 3 });
    await page.keyboard.type(text);
  };
  const width = await map();
  expect(!(await shown()), 'the sheet is there before asking for it');
  await row(2);
  expect((await shown()) && (await name()) === 'Morwen' && (await map()) === width, 'a click does not open the sheet over the map');
  // What is being typed is kept on going to another one, on closing and with Esc.
  await type('Uno');
  await row(3);
  expect((await s.names())[2] === 'Uno' && (await name()) === 'Vex', 'going to another one lost what was typed');
  await type('Dos');
  await page.keyboard.press('Escape');
  await s.settle();
  expect(!(await shown()) && (await s.names())[3] === 'Dos', 'Esc did not close, or lost what was typed');
  expect((await focused()) === 'Dos', `the focus went to ${await focused()}`);
  // A refused name keeps the sheet, with the reason.
  await page.keyboard.press('Enter');
  await s.settle();
  expect((await shown()) && (await focused()) === 'Nombre', 'by keyboard the focus does not go to the sheet');
  await type('uno');
  await s.press('Cerrar la ficha');
  expect((await shown()) && (await s.text('#sheet [role=alert]')) !== '', 'a repeated name closes the sheet without a word');
  expect((await name()) === 'Dos', 'the refused name was left in the field');
  // The same when the click on "×" is what leaves the field; the next click closes.
  await type('uno');
  const [x, y] = await s.$('#sheet .panel-head .icon', (b) => [b.getBoundingClientRect().x + 9, b.getBoundingClientRect().y + 9]);
  await page.mouse.click(x, y);
  await s.settle();
  expect((await shown()) && (await s.text('#sheet [role=alert]')) !== '', 'by mouse, a repeated name closes the sheet without a word');
  await page.mouse.click(x, y);
  await s.settle();
  expect(!(await shown()), 'it does not close after a refusal');

  // Fixed: beside the map, for the layers too; Esc does not close it; remembered.
  await row(0);
  await s.press('Fijar', '#sheet');
  expect((await shown()) && (await map()) < width - 250, 'fixed, it does not leave the map its own room');
  await page.keyboard.press('Escape');
  await s.settle();
  expect(await shown(), 'Esc closed the fixed sheet');
  await s.tab('places');
  await s.press('Capas', '#places');
  expect(!(await shown()) && (await s.$('.layers-panel', (e) => e.offsetParent !== null)), 'fixed, "Capas" does not take the place of the sheet');
  await row(0);
  expect((await shown()) && (await s.$('.layers-panel', (e) => e.offsetParent === null)), 'both panels at once');
  await s.press('Cerrar la ficha');
  expect(await s.$('.layers-panel', (e) => e.offsetParent !== null), 'the fixed layers did not come back');
  await s.press('Soltar', '#places');
  // Over the map there is one at a time.
  if (await s.$('.layers-panel', (e) => e.offsetParent === null)) await s.press('Capas', '#places');
  await row(1);
  expect((await shown()) && (await s.$('.layers-panel', (e) => e.offsetParent === null)), 'the sheet and the layers over each other');
  await s.press('Capas', '#places');
  expect(!(await shown()) && (await s.$('.layers-panel', (e) => e.offsetParent !== null)), '"Capas" does not take the place of the sheet');
  await s.press('Capas', '#places');
  await s.press('Capas', '#places');
  await s.press('Fijar', '.layers-panel');
  await row(1);
  await s.press('Soltar', '#sheet');
  await s.press('Cerrar la ficha');
  expect(await s.$('.layers-panel', (e) => e.offsetParent === null), 'the layers come up over the map by themselves');

  // Not for the players; gone with its character; not in another list.
  await row(1);
  await s.press('Vista de jugadores', '#places');
  expect(!(await shown()), 'players see the sheet');
  await page.keyboard.press('Escape');
  await s.settle();
  await s.press('Borrar personaje', '#sheet');
  expect(!(await shown()) && !(await s.names()).includes('Sela'), 'the sheet of a deleted character stays');
  await row(1);
  await s.newRole('Otra');
  expect(!(await shown()), 'the sheet of another list stays');
});

group('sheet: the map brings its character out from under it, and opens it', {}, async (s) => {
  const { page } = s;
  const name = () => s.$('#sheet', (e) => (e.offsetParent ? e.querySelector('input[aria-label="Nombre"]').value : null));
  const menuAt = async (x, y) => {
    await page.mouse.click(x, y, { button: 'right' });
    await s.settle();
    return s.count('.context-menu');
  };
  for (const tab of ['map', 'places']) {
    await s.tab(tab);
    for (let i = 0; i < 8; i++) {
      await (await page.$$('.character-list .name'))[i].click();
      await s.settle();
    }
    // Located with the sheet open, it is in the middle of what is left in sight.
    await s.press('Localizar', '#sheet');
    const [x, y] = await page.evaluate((tab) => {
      const stage = document.querySelector(`#${tab} .map-stage`).getBoundingClientRect();
      const sheet = document.querySelector('#sheet').getBoundingClientRect();
      return [(stage.left + sheet.left - 8) / 2, stage.top + stage.height / 2];
    }, tab);
    const who = await name();
    await s.press('Cerrar la ficha');
    expect((await menuAt(x, y)) === 1, `${tab}: the located character is not in the middle of what is in sight`);
    await s.press('Ver ficha', '.context-menu');
    expect((await name()) === who, `${tab}: "Ver ficha" shows ${await name()}, not ${who}`);
    expect(await page.evaluate(() => document.activeElement.matches('#sheet input')), `${tab}: the focus is not in the sheet`);
    await s.press('Cerrar la ficha');
    // A click on it does not open the sheet, only changes the one that is open.
    await page.mouse.click(x, y);
    await s.settle();
    expect((await name()) === null, `${tab}: a click on the map opens the sheet`);
    const other = (await s.names()).findIndex((n) => n !== who);
    await (await page.$$('.character-list .name'))[other].click();
    await s.settle();
    expect((await name()) !== who, `${tab}: the list does not show another one`);
    await page.mouse.click(x, y);
    await s.settle();
    expect((await name()) === who, `${tab}: with the sheet open, a click on ${who} shows ${await name()}`);
    await s.press('Cerrar la ficha');
  }
});

group('list: "+", folding, and "Localizar" from the matrix', {}, async (s) => {
  const { page } = s;
  const field = () => s.$('.add-row', (e) => e.offsetParent !== null);
  const width = (id) => s.$(id, (e) => e.offsetWidth);
  expect(!(await field()), 'the field for a new one shows before asking');
  const heights = await page.$$eval('.character-list li', (l) => l.map((e) => e.offsetHeight));
  expect(heights.length === 8 && heights.every((h) => h === 36), `the rows are ${heights} px high`);
  await s.press('Añadir personaje', '#panel');
  await page.keyboard.type('Uno');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Dos');
  await page.keyboard.press('Enter');
  await s.settle();
  expect((await field()) && (await s.names()).slice(-2).join() === 'Uno,Dos', 'two in a row were not added');
  await page.keyboard.press('Escape');
  await s.settle();
  expect(!(await field()), 'Esc does not hide the field');
  expect(await page.evaluate(() => document.activeElement.getAttribute('aria-label') === 'Añadir personaje'), 'the focus was lost');

  const before = await width('#board');
  await s.press('Plegar los personajes');
  expect((await width('#panel')) < 60 && (await width('#board')) > before + 190, `folded: ${await width('#panel')} px`);
  await page.reload();
  await s.ready();
  expect((await width('#panel')) < 60, 'folded was forgotten');
  await page.focus('[aria-label="Mostrar los personajes"]');
  await page.keyboard.press('Enter');
  await s.settle();
  expect((await width('#board')) === before, 'by keyboard, it does not unfold');

  // The matrix fills the view, and what is looked for shows on a map.
  await s.tab('matrix');
  expect(await s.$('#map', (e) => e.hidden), 'the relation map stays beside the matrix');
  await s.click('.matrix-cell[data-from]');
  expect((await width('.matrix-editor')) > 200, 'the relation has no editor');
  await s.click('.character-list .name');
  expect(await s.$('.matrix-editor', (e) => e.offsetParent === null), 'the relation and the sheet together leave no room for the matrix');
  await s.press('Cerrar la ficha');
  expect(await s.$('.matrix-editor', (e) => e.offsetParent !== null), 'the relation being edited was lost');
  await page.click('#search input');
  await page.keyboard.type('zzzz');
  await page.keyboard.press('Enter');
  await s.settle();
  expect(await s.$('#map', (e) => e.hidden), 'a search without results leaves the matrix');
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await s.click('.character-list .name');
  await s.press('Localizar', '#sheet');
  expect(await s.$('#tab-map', (e) => e.getAttribute('aria-selected') === 'true'), '"Localizar" stays on the matrix');
});

group('list: several characters in a row in an empty list', {}, async (s) => {
  await s.newRole('Nueva');
  await s.page.click('.add-row input');
  for (const name of ['Uno', 'Dos', 'Tres']) {
    await s.page.keyboard.type(name);
    await s.page.keyboard.press('Enter');
  }
  await s.settle();
  expect((await s.names()).join() === 'Uno,Dos,Tres', `added ${await s.names()}`);
});

for (const [width, height] of [[900, 700], [1000, 700], [1100, 700], [1366, 768], [1366, 500], [900, 500]]) {
  group(`panels over the map cover no control at ${width} x ${height}`, { width, height }, async (s) => {
    await s.tab('places');
    // The controls of the map that a press at their center does not reach.
    const covered = () =>
      s.page.evaluate(() =>
        [...document.querySelectorAll('#places .map-overlay :is(button, select, input)')]
          .filter((e) => e.offsetParent)
          .filter((e) => {
            const box = e.closest('.toolbox')?.getBoundingClientRect();
            const r = e.getBoundingClientRect();
            const y = r.y + r.height / 2;
            if (box && (y > box.bottom || y < box.top)) return false; // scrolled out in the toolbox
            const top = document.elementFromPoint(r.x + r.width / 2, y);
            return !(e === top || e.contains(top) || e.closest('label')?.contains(top));
          })
          .map((e) => e.getAttribute('aria-label') ?? e.textContent),
      );
    for (const mode of [null, 'Niebla', 'Dibujar']) {
      if (mode) await s.press(mode, '#places');
      for (const panel of ['sheet', 'layers']) {
        if (panel === 'sheet') await s.click('.character-list .name');
        else await s.press('Capas', '#places');
        const list = await covered();
        expect(!list.length, `${mode ?? 'places'}, ${panel}: ${list}`);
      }
      await s.press('Capas', '#places');
      if (mode) await s.press('Salir (Esc)', '.mode-strip');
    }
  });
}

group('fog: "Aplicar a las siguientes"', {}, async (s) => {
  const said = () => s.text('#places .map-status');
  // How many colors the players see: one when all is covered.
  const seen = async () => {
    await s.press('Vista de jugadores', '#places');
    expect(await s.$('.fog-apply', (e) => e.offsetParent === null), 'players see it');
    const colors = await s.$('#places canvas', (c) => new Set(new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer)).size);
    await s.page.keyboard.press('Escape');
    await s.settle();
    return colors;
  };
  await s.tab('places');
  await s.press('Niebla', '#places');
  await s.press('Cubrir todo', '.fog-bar');
  await s.press('Escena siguiente', '#timeline');
  await s.press('Cubrir todo', '.fog-bar');
  expect((await seen()) === 1, 'the next scene is not covered');
  // Only what is uncovered goes on to the later scenes.
  await s.press('Escena anterior', '#timeline');
  await s.press('Destapar', '.fog-tools');
  await s.press('Rectángulo', '.fog-tools');
  await s.drag([300, 200], [600, 400]);
  await s.press('Aplicar a las siguientes (niebla)', '.fog-bar');
  await s.press('La niebla de esta capa', '.context-menu');
  expect((await said()).startsWith('Niebla aplicada'), `the layer: "${await said()}"`);
  await s.press('Aplicar a las siguientes (niebla)', '.fog-bar');
  await s.press('La niebla de todo el mapa', '.context-menu');
  expect((await said()).startsWith('No había nada'), `the map, already applied: "${await said()}"`);
  await s.press('Escena siguiente', '#timeline');
  expect((await seen()) > 1, 'nothing was uncovered in the next scene');
});

group('maps: put a character in a place and take it off', {}, async (s) => {
  await s.tab('places');
  await s.add('Nuevo');
  const menu = async () => {
    const handle = (await s.page.$$('.character-list li .name')).at(-1);
    await handle.evaluate((e) => e.scrollIntoView({ block: 'nearest' }));
    await handle.click({ button: 'right' });
    await s.settle();
    return s.page.$$eval('.context-menu button', (b) => b.map((x) => x.textContent));
  };
  expect(!(await menu()).includes('Quitar del mapa'), 'a new character is already placed');
  await s.press('Poner en…', '.context-menu');
  await s.press('Aceptar');
  expect((await menu()).includes('Quitar del mapa'), 'the character was not placed');
  await s.press('Quitar del mapa', '.context-menu');
  expect(!(await menu()).includes('Quitar del mapa'), 'the character is still placed');
  await s.page.keyboard.press('Escape');
  // The same by dragging its row onto the map, which does not open its sheet.
  const row = await (await s.page.$$('.character-list li .name')).at(-1).boundingBox();
  const map = await s.canvasBox();
  await s.page.mouse.move(row.x + 10, row.y + row.height / 2);
  await s.page.mouse.down();
  await s.page.mouse.move(map.x + map.width / 2, map.y + map.height / 2, { steps: 6 });
  await s.page.mouse.up();
  await s.settle();
  expect((await menu()).includes('Quitar del mapa'), 'dropped on the map, it is not placed');
  expect(await s.$('#sheet', (e) => e.hidden), 'the drag opened the sheet');
  await s.page.keyboard.press('Escape');
});

group('maps: draw, erase, select, undo and export', {}, async (s) => {
  await s.tab('places');
  await s.press('Dibujar', '#places');
  await s.setColor('.draw-tools input[type=color]', '#ff0000');
  await s.press('Línea', '.draw-tools');
  expect((await s.ink()) === 0, 'red on the map before drawing');
  // Under the toolbox, where the example has nothing.
  const gap = [110, 440];
  const rest = [50, 440];
  await s.drag([20, 440], [160, 440]);
  expect((await s.redAt(gap)) && (await s.redAt(rest)), 'no line');
  await s.press('Goma', '.draw-tools');
  await s.drag([110, 420], [110, 460]);
  expect(!(await s.redAt(gap)) && (await s.redAt(rest)), 'the eraser did not open a gap');
  await s.undo();
  expect(await s.redAt(gap), 'undo did not close the gap');
  await s.press('Seleccionar', '.draw-tools');
  await s.drag(rest, [50, 410]);
  expect((await s.redAt([50, 410])) && !(await s.redAt(gap)), 'the mark did not move');
  await s.page.keyboard.press('Delete');
  await s.settle();
  expect((await s.ink()) === 0, 'the mark was not deleted');
  await s.undo();
  await s.press('Texto', '.draw-tools');
  s.answers.push(null);
  const box = await s.canvasBox();
  await s.page.mouse.click(box.x + 600, box.y + 440);
  await s.settle();
  const without = await s.ink();
  s.answers.push('Rótulo');
  await s.page.mouse.click(box.x + 600, box.y + 440);
  await s.settle();
  expect((await s.ink()) > without, 'no text');
  await s.download('Archivo', 'Exportar PNG…');
  const red = await s.page.evaluate(async () => {
    const image = await createImageBitmap(window.__downloads.at(-1));
    const g = new OffscreenCanvas(image.width, image.height).getContext('2d');
    g.drawImage(image, 0, 0);
    const d = g.getImageData(0, 0, image.width, image.height).data;
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (d[i] > 240 && d[i + 1] < 20 && d[i + 2] < 20) n++;
    return n;
  });
  expect(red > 500, 'the PNG has no drawing');
  await s.press('Salir (Esc)', '.mode-strip');
  await s.autosaved();
  await s.page.reload();
  await s.ready();
  await s.tab('places');
  expect((await s.ink()) > 500, 'the drawing was lost on reload');
});

group('maps: the frame and the exit of the drawing and fog modes', {}, async (s) => {
  const { page } = s;
  await s.tab('places');
  // The mode the strip names while it shows, or null; the frame goes with it.
  const strip = () => s.$('.mode-strip', (e) => (e.querySelector('strong').offsetParent ? e.querySelector('strong').textContent : null));
  const focused = () => page.evaluate(() => document.activeElement.textContent);
  const esc = async () => {
    await page.keyboard.press('Escape');
    await s.settle();
  };
  const is = async (wanted, when) => {
    const now = await strip();
    expect(now === wanted, `${when}: ${now}`);
  };
  await is(null, 'without a mode');
  for (const [button, name] of [['Dibujar', 'Modo dibujo'], ['Niebla', 'Modo niebla']]) {
    await s.press(button, '#places');
    await is(name, button);
    await s.press('Salir (Esc)', '.mode-strip');
    await is(null, `after leaving ${button}`);
    expect((await focused()) === button, `the focus went to ${await focused()}`);
    await s.press(button, '#places');
    await esc();
    await is(null, `after Esc in ${button}`);
    expect((await focused()) === button, `after Esc the focus went to ${await focused()}`);
  }

  // In the fog, Esc cancels the shape, then lets go of the tool, then leaves; held down it does one thing.
  await s.press('Niebla', '#places');
  await s.press('Polígono', '.fog-tools');
  const box = await s.canvasBox();
  await page.mouse.click(box.x + 300, box.y + 400);
  await s.settle();
  const pressed = () => s.$('.fog-tools [data-tool="polygon"]', (b) => b.getAttribute('aria-pressed') === 'true');
  await page.keyboard.down('Escape');
  await page.keyboard.down('Escape');
  await page.keyboard.down('Escape');
  await page.keyboard.up('Escape');
  await s.settle();
  expect(await pressed(), 'a held Esc went on to let go of the tool');
  await is('Modo niebla', 'after cancelling the shape');
  await esc();
  expect(!(await pressed()), 'the tool was not let go');
  await is('Modo niebla', 'after letting go of the tool');

  // What the Esc closes is not the mode.
  await page.evaluate(() => [...document.querySelectorAll('.menu-bar button')].find((b) => b.textContent === 'Ver').click());
  await s.settle();
  await esc();
  await is('Modo niebla', 'after closing a menu');
  await s.press('Capas', '#places');
  await esc();
  await is('Modo niebla', 'after closing the layers panel');
  const panelShown = () => s.$('#places .layers-panel', (e) => e.offsetParent !== null);
  for (const button of ['Niebla', 'Dibujar']) {
    if (button === 'Dibujar') {
      await s.press('Salir (Esc)', '.mode-strip');
      await s.press('Dibujar', '#places');
    }
    const name = await strip();
    await s.press('Capas', '#places');
    await page.focus('#places canvas');
    await esc();
    expect(!(await panelShown()), `${name}: Esc on the map did not close the panel`);
    await is(name, 'after closing the panel from the map');
  }
  // An Esc in a text field is of the field.
  await page.focus('#search input');
  await esc();
  await is('Modo dibujo', 'after Esc in a text field');
  await s.press('Salir (Esc)', '.mode-strip');
  await s.press('Niebla', '#places');

  // The players see neither; leaving their view goes back to the fog, not further.
  await s.press('Vista de jugadores', '#places');
  await is(null, 'in the player view, from the fog');
  await esc();
  await is('Modo niebla', 'back from the player view');
  await esc();
  await is(null, 'one more Esc');
  await s.press('Dibujar', '#places');
  await s.press('Vista de jugadores', '#places');
  await is(null, 'in the player view, from the drawing');
  await esc();
  await is(null, 'back from the player view, the drawing left');
});

group('maps: the toolbox of the drawing mode', {}, async (s) => {
  const { page } = s;
  await s.tab('places');
  const map = async () => JSON.stringify(await s.canvasBox());
  const before = await map();
  const on = () => page.$$eval('.draw-tools button[aria-pressed=true]', (list) => list.map((b) => b.title).join());
  for (const [mode, tools] of [['Niebla', '.fog-tools'], ['Dibujar', '.draw-tools']]) {
    await s.press(mode, '#places');
    if (mode === 'Dibujar') expect((await on()) === 'Pincel', `at first ${await on()}`);
    expect((await map()) === before, `"${mode}" moves the map`);
    const labels = await page.$$eval(`${tools} button`, (l) => l.filter((b) => b.offsetParent).map((b) => b.getAttribute('aria-label') ?? b.textContent));
    expect(labels.length > 5, `the tools of "${mode}" are ${labels}`);
    for (const label of labels) {
      await s.press(label, tools);
      expect((await map()) === before, `"${label}" moves the map`);
    }
    await s.press('Salir (Esc)', '.mode-strip');
  }
  await s.press('Dibujar', '#places');
  await s.press('Pincel', '.draw-tools');
  const names = await page.$$eval('.draw-tools button', (list) => list.map((b) => [b.title, b.getAttribute('aria-label')].join('=')));
  const wanted = ['Mover', 'Seleccionar', 'Pincel', 'Línea', 'Rectángulo', 'Círculo', 'Polígono', 'Texto', 'Goma'];
  expect(names.join() === wanted.map((n) => `${n}=${n}`).join(), `the tools are ${names}`);

  const slider = '.draw-size input';
  const size = (value) =>
    s.$(slider, (i, v) => {
      i.value = v;
      i.dispatchEvent(new Event('input'));
    }, String(value));
  const now = () => s.$(slider, (i) => (i.disabled ? null : i.value));
  // How many red pixels there are down that column of the map.
  const thick = (x) =>
    s.$('#places canvas', (c, x) => {
      const d = c.getContext('2d').getImageData(Math.round((x * c.width) / c.clientWidth), 0, 1, c.height).data;
      let n = 0;
      for (let i = 0; i < d.length; i += 4) if (d[i] > 240 && d[i + 1] < 20 && d[i + 2] < 20) n++;
      return n;
    }, x);
  await s.setColor('.draw-tools input[type=color]', '#ff0000');
  await s.press('Línea', '.draw-tools');
  expect((await on()) === 'Línea', 'the chosen tool is not marked');
  expect(await page.evaluate(() => document.activeElement.matches('#places canvas')), 'the focus is not on the map');

  // The sample in the middle, gone by itself.
  const middle = await s.$('#places canvas', (c) => c.clientWidth / 2);
  await size(60);
  await s.settle();
  const sample = await thick(middle);
  expect(sample > 20, `the sample: ${sample}`);
  await s.until(async () => (await thick(middle)) === 0, 'the sample goes by itself');

  // Thick and thin lines; the sample was as thick as the line, but for its thin outline.
  await s.drag([20, 440], [160, 440]);
  const wide = await thick(90);
  expect(Math.abs(wide - sample) <= 5, `the sample ${sample} and the line ${wide}`);
  await s.undo();
  await size(1);
  await s.drag([20, 440], [160, 440]);
  const thin = await thick(90);
  expect(thin <= 3 && (await s.redAt([90, 440])) === thin > 0, `the thin line: ${thin}`);
  await s.undo();

  // Each kind remembers its own, also after leaving.
  expect((await now()) === '1', 'the size of the line changed by itself');
  await s.press('Goma', '.draw-tools');
  expect((await now()) === '25', `the eraser starts at ${await now()}`);
  await size(100);
  await s.press('Texto', '.draw-tools');
  expect((await now()) === '28', `the text starts at ${await now()}`);
  await s.press('Mover', '.draw-tools');
  expect((await now()) === null, 'moving the map has a size');
  await s.press('Salir (Esc)', '.mode-strip');
  expect(await s.$('.draw-tools', (e) => e.offsetParent === null), 'the toolbox stays');
  await s.press('Dibujar', '#places');
  await s.press('Goma', '.draw-tools');
  expect((await now()) === '100', 'the eraser forgot its size');
  await s.press('Pincel', '.draw-tools');
  expect((await now()) === '1', 'the brush does not take the size of the lines');

  // A stroke that passes under the toolbox goes on.
  await size(20);
  await s.drag([160, 440], [60, 200]);
  expect(await s.redAt([60, 200]), 'the stroke is cut at the toolbox');
  await s.undo();

  expect((await s.$(slider, (i) => i.clientWidth)) >= 85, 'the slider is too short to choose a size');

  // The arrows on the slider change it and nothing else.
  await page.focus(slider);
  await page.keyboard.press('ArrowRight');
  expect((await now()) === '21', `with an arrow: ${await now()}`);
  expect(await page.evaluate((q) => document.activeElement.matches(q), slider), 'the slider lost the focus');
});

for (const [width, height, fixed] of [[1366, 768, false], [1366, 768, true], [1366, 600, false], [1366, 450, false], [1100, 700, true], [1000, 700, false], [900, 700, true], [900, 500, false], [360, 700, false]]) {
  group(`maps: the toolboxes are clear of the rest at ${width} x ${height}${fixed ? ', panel fixed' : ''}`, { width, height, init: fixed ? () => localStorage.setItem('friends:settings', '{"layersPanel":"fixed"}') : undefined }, async (s) => {
    await s.tab('places');
    // For each mode, its toolbox and the actions shown as with a selection.
    for (const [mode, toolbox, actions] of [[null, '.place-tools', ['Editar lugar', 'Borrar lugar', 'Aplicar lugar a las siguientes']], ['Niebla', '.fog-tools', []], ['Dibujar', '.draw-tools', ['Borrar trazo']]]) {
      if (mode) await s.press(mode, '#places');
      const wrong = await s.page.evaluate((mode, toolbox, actions) => {
        const find = (q) => document.querySelector(`#places ${q}`);
        find('.map-context').hidden = !actions.length;
        for (const e of find('.map-context').children) e.hidden = !actions.includes(e.textContent);
        const wanted = [toolbox, '.map-lead', '.map-zoom', '.map-float', ...(mode ? ['.mode-strip'] : []), ...(actions.length ? ['.map-context'] : [])];
        const parts = wanted.map((q) => [q, find(q).getBoundingClientRect()]);
        const meet = (a, b) => a.left < b.right && a.right > b.left && a.top < b.bottom && a.bottom > b.top;
        const found = parts.flatMap(([p, a], i) => parts.slice(i + 1).filter(([q, b]) => meet(a, b) && !find(p).contains(find(q))).map(([q]) => `${p} meets ${q}`));
        for (const [q, box] of parts) if (!box.width || !box.height) found.push(`${q} does not show`);
        const box = find(toolbox);
        if (box.offsetHeight - box.clientHeight > 4) found.push('the toolbox scrolls sideways');
        const tools = parts[0][1];
        // In rows it can be one row high, but not cut to that.
        if (tools.bottom > find('.map-stage').getBoundingClientRect().bottom || (tools.height < 60 && box.scrollHeight > box.clientHeight)) found.push(`toolbox of ${Math.round(tools.height)} px`);
        return found;
      }, mode, toolbox, actions);
      expect(!wrong.length, `${mode ?? 'places'}: ${wrong.join('; ')}`);
      if (mode) await s.press('Salir (Esc)', '.mode-strip');
    }
  });
}

group('maps: players see nothing under fog or marked hidden', {}, async (s) => {
  await s.tab('places');
  const names = ['Lira', 'Sela', 'Morwen', 'Vex', 'Grum', 'Nyx', 'Tavi', 'Brom'];
  const drawn = () => s.page.evaluate(() => [...window.__drawn]);
  const enter = async () => {
    await s.page.evaluate(() => window.__drawn.clear());
    await s.press('Vista de jugadores', '#places');
    await s.settle();
  };
  const leave = async () => {
    await s.page.keyboard.press('Escape');
    await s.settle();
  };
  await enter();
  const shown = await drawn();
  expect(shown.includes('Lira') && shown.includes('Taberna'), 'players see nothing without fog');
  await leave();
  await s.click('.character-list .name');
  await s.$('#sheet', (e) => [...e.querySelectorAll('label')].find((l) => l.textContent === 'Oculto para jugadores').click());
  await enter();
  const others = await drawn();
  expect(!others.includes('Lira') && others.includes('Sela'), `with Lira hidden the players get ${others}`);
  await leave();
  await s.press('Cerrar la ficha');
  await s.press('Niebla', '#places');
  await s.press('Cubrir todo', '.fog-bar');
  await enter();
  const covered = await drawn();
  const leaked = names.filter((n) => covered.includes(n));
  expect(!leaked.length, `under fog the players still got ${leaked}`);
  // Place names are painted and then covered: what counts is that only fog is left to see.
  const colors = await s.$('#places canvas', (c) => new Set(new Uint32Array(c.getContext('2d').getImageData(0, 0, c.width, c.height).data.buffer)).size);
  expect(colors === 1, `the covered map shows ${colors} colors`);
  await leave();
});

group('maps: a drawing and a place reach the later scenes', {}, async (s) => {
  await s.tab('places');
  await s.press('Dibujar', '#places');
  await s.setColor('.draw-tools input[type=color]', '#ff0000');
  await s.press('Línea', '.draw-tools');
  await s.drag([20, 440], [160, 440]);
  await s.press('Salir (Esc)', '.mode-strip');
  await s.press('Escena siguiente', '#timeline');
  expect((await s.ink()) === 0, 'the drawing is in the next scene before applying');
  await s.press('Escena anterior', '#timeline');
  await s.menu('Mapas', 'Aplicar mapa a las siguientes');
  while (await s.page.$('#apply-title')) await s.press('Sobrescribir');
  await s.press('Escena siguiente', '#timeline');
  expect((await s.ink()) > 500, 'applying did not take the drawing');
});

group('a large list: import, matrix, search', {}, async (s) => {
  await s.newRole('Grande');
  const started = Date.now();
  await s.upload('.csv', 'large.csv', `nombre,Clase\n${Array.from({ length: 1000 }, (_, i) => `P${i},Guerrero`).join('\n')}`);
  expect(Date.now() - started < 15000, 'importing 1000 characters took over 15 s');
  expect((await s.text('#characters .counter')).includes('1000'), 'not all of them came in');
  await s.tab('matrix');
  expect((await s.count('#matrix .matrix-cell')) < 2000, 'the matrix draws every cell');
  await s.page.type('#search input', 'P999');
  await s.until(async () => (await s.names()).length < 1000, 'the search of a large list'); // it waits for a pause in the typing
  expect((await s.names()).join() === 'P999', `search shows ${(await s.names()).slice(0, 5)}`);
});

group('search suggestions: mouse and keyboard', {}, async (s) => {
  const { page } = s;
  await withSides(s, (file) => file.personajes.forEach((p, i) => (p.propiedades = [{ clave: 'facción', valor: i < 3 ? 'Rebeldes del Norte' : 'Aliados' }])));
  const box = '#search input';
  const open = () => page.$eval('.suggestions', (e) => !e.hidden);
  const groups = () => page.$$eval('.suggestions [role=group]', (l) => l.map((g) => `${g.firstChild.textContent}: ${[...g.querySelectorAll('[role=option]')].map((o) => [...o.children].map((x) => x.textContent).join(' ')).join(', ')}`));
  const marked = () => page.$eval(box, (i) => document.getElementById(i.getAttribute('aria-activedescendant'))?.firstChild.textContent ?? null);
  const value = () => page.$eval(box, (i) => i.value);
  const click = async (text) => {
    const at = await page.$$eval('.suggestions [role=option]', (l, text) => {
      const r = l.find((o) => o.firstChild.textContent === text).getBoundingClientRect();
      return [r.x + r.width / 2, r.y + r.height / 2];
    }, text);
    await page.mouse.click(...at);
    await s.settle();
  };

  // By mouse: an empty box, a property, one of its values.
  const before = await page.$eval('.character-list', (e) => e.getBoundingClientRect().top);
  expect(!(await open()), 'the list is open before pressing the box');
  await page.click(box);
  const all = await groups();
  expect(all.length === 3 && all[0] === 'Atributos: bando' && all[1] === 'Propiedades: facción' && all[2].startsWith('Relaciones: '), `an empty box offers ${all}`);
  expect((await page.$eval('.character-list', (e) => e.getBoundingClientRect().top)) === before, 'the list moves the page');
  await click('facción');
  expect((await value()) === 'facción ' && (await groups()).join() === 'facción: Aliados 5,Rebeldes del Norte 3'.replace(',', ', '), `choosing a property gives "${await value()}" and ${await groups()}`);
  await click('Rebeldes del Norte');
  expect(!(await open()) && (await value()) === 'facción Rebeldes del Norte' && (await s.names()).length === 3, 'choosing a value does not search it');
  expect(await page.$eval(box, (i) => document.activeElement === i), 'the box lost the focus');

  // By keyboard: Esc closes, a second one clears; the arrows go round; Enter chooses.
  await page.click(box, { count: 3 });
  await page.keyboard.type('ban');
  expect((await groups()).join() === 'Atributos: bando' && (await marked()) === null, `"ban" offers ${await groups()}`);
  await page.keyboard.press('Escape');
  expect(!(await open()) && (await value()) === 'ban', 'the first Esc does more than closing');
  await page.keyboard.type(' ');
  await page.keyboard.press('Backspace');
  await page.evaluate(() => (document.querySelector('.suggestions').style.minHeight = '3000px')); // as if it were very long
  const free = await page.evaluate(() => innerHeight - document.querySelector('.suggestions').getBoundingClientRect().top - parseFloat(document.querySelector('.suggestions').style.maxHeight));
  await page.evaluate(() => (document.querySelector('.suggestions').style.minHeight = ''));
  expect(free > 150, `a long list leaves ${free} px of the characters in sight`);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  expect((await value()) === '' && !(await open()), 'the second Esc does not clear');
  await page.keyboard.press('ArrowDown');
  expect((await open()) && (await marked()) === 'bando', 'the arrow does not open the list');
  await page.keyboard.press('ArrowUp');
  expect((await marked()) !== 'bando', 'the arrows do not go round');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  expect((await groups()).join() === 'bando: Norte 2, Sur 1' && (await marked()) === null, `choosing the attribute offers ${await groups()}`);
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('ArrowDown');
  await page.keyboard.press('Enter');
  await s.settle();
  expect((await value()) === 'bando Sur' && (await s.names()).join() === 'Morwen' && !(await open()), `"${await value()}" shows ${await s.names()}`);

  // Enter with nothing marked goes to the next match, as without the list.
  await page.click(box, { count: 3 });
  await page.keyboard.type('Mor');
  expect(await open(), 'a name being typed is not offered');
  await page.keyboard.press('Enter');
  await s.settle();
  expect((await value()) === 'Mor' && !(await open()), 'Enter took a suggestion that was not marked');

  // An edit with the list open, another list, and leaving the box.
  await page.keyboard.press('Escape');
  await s.add('Zed');
  await page.click(box);
  await page.keyboard.type('Ze');
  expect((await groups()).join() === 'Personajes: Zed', `"Ze" offers ${await groups()}`);
  await s.undo(); // pressed by script: the focus stays in the box
  expect(!(await open()), 'it offers a character that no longer exists');
  await page.keyboard.press('Escape');
  await page.click(box);
  expect(await open(), 'the list does not open again');
  await page.keyboard.press('Tab');
  expect(!(await open()), 'the list stays after leaving the box');
  await page.click(box);
  await s.newRole('Vacía');
  expect(!(await open()), 'the list stays after changing list');
  await page.click(box);
  expect(!(await open()), 'an empty list offers something');
});

group('search suggestions: a long list at 360 px and in a low window', { width: 360, height: 700 }, async (s) => {
  const { page } = s;
  await withSides(s, (file) => file.personajes.forEach((p, i) => (p.propiedades = Array.from({ length: 12 }, (_, k) => ({ clave: 'cosa', valor: `${i} ${k} ${'W'.repeat(k ? 60 : 5000)}` })))));
  for (const height of [700, 420]) {
    await page.setViewport({ width: 360, height });
    await page.$eval('#search input', (i) => i.scrollIntoView());
    await page.click('#search input', { count: 3 });
    await page.keyboard.type('cosa');
    const at = await page.$eval('.suggestions', (e) => {
      const { left, right, top, bottom } = e.getBoundingClientRect();
      return { left, right, top, bottom, box: document.querySelector('#search input').getBoundingClientRect().bottom, scrolls: e.scrollHeight > e.clientHeight, sideways: e.scrollWidth - e.clientWidth, page: document.documentElement.scrollWidth, more: e.querySelector('.suggestion-more')?.textContent };
    });
    expect(at.left >= 0 && at.right <= 360 && at.top >= at.box && at.bottom <= height && at.page <= 360, `out of the window at ${height}: ${JSON.stringify(at)}`);
    expect(at.scrolls && at.sideways <= 0 && at.more === 'y 46 más: escribe para acotar', `long list: ${JSON.stringify(at)}`);
    const tallest = await page.$$eval('.suggestions [role=option]', (l) => Math.max(...l.map((o) => o.offsetHeight)));
    expect(tallest < 70, `a very long value takes ${tallest} px`);
    const top = await page.evaluate(() => scrollY);
    await page.mouse.move(180, at.top + 30);
    for (let i = 0; i < 6; i++) await page.mouse.wheel({ deltaY: 4000 });
    await s.settle();
    expect((await page.evaluate(() => scrollY)) === top, 'scrolling past the end of the list moves the page');
    await page.keyboard.press('ArrowUp');
    const seen = await page.evaluate(() => {
      const r = document.querySelector('.suggestions [aria-selected=true]').getBoundingClientRect();
      const e = document.querySelector('.suggestions').getBoundingClientRect();
      return r.top >= e.top - 1 && r.bottom <= e.bottom + 1;
    });
    expect(seen, 'the marked suggestion is out of sight');
  }
});

group('a narrow screen has no sideways scroll', { width: 360, height: 700 }, async (s) => {
  const wide = () => s.page.evaluate(() => document.documentElement.scrollWidth);
  expect((await wide()) <= 360, `the page is ${await wide()} px wide`);
  await s.tab('places');
  await s.press('Dibujar', '#places');
  expect((await wide()) <= 360, `drawing, the page is ${await wide()} px wide`);
  await s.click('.character-list .name');
  expect((await wide()) <= 360, `with the sheet, the page is ${await wide()} px wide`);
  const [sheet, map] = [await s.$('#sheet', (e) => e.getBoundingClientRect().toJSON()), await s.$('#board', (e) => e.getBoundingClientRect().toJSON())];
  expect(sheet.top >= map.bottom - 1 && sheet.width > 340, 'the sheet is not under the map, across it');
  await s.tab('matrix');
  expect((await wide()) <= 360, `with the matrix, the page is ${await wide()} px wide`);
});

group('after "Guardar", a restart shows what was saved', { slowSave: true }, async (s) => {
  const written = () => s.page.evaluate(() => !window.__saves.writing && window.__saves.written);
  await s.add('Dos');
  const before = await written();
  await s.download('Guardar');
  await s.until(async () => (await written()) > before, '"Guardar" writes the autosave at once');
  await s.page.reload();
  await s.ready();
  expect((await s.names()).includes('Dos'), 'the change saved to the file is gone');
  expect((await s.$('#unsaved', (e) => e.style.visibility)) === 'hidden', 'a saved list shows as unsaved');
});

// Stands for the window of the .exe: what the page sends to it, and what it tells the page.
const asExe = () => {
  const listeners = [];
  window.chrome ??= {};
  window.chrome.webview = { postMessage() {}, addEventListener: (_, fn) => listeners.push(fn) };
  window.__fromHost = (data) => listeners.forEach((fn) => fn({ data }));
};

group('in the .exe a list is saved only when its download ends', { init: asExe }, async (s) => {
  const unsaved = () => s.$('#unsaved', (e) => e.style.visibility);
  const finish = async () => {
    await s.page.evaluate(() => window.__fromHost(`downloaded ${window.__urls.at(-1)}`));
    await s.settle();
  };
  await s.add('Dos');
  await s.download('Guardar');
  await s.settle();
  expect((await unsaved()) === 'visible', 'marked as saved before the download ended');
  await finish();
  expect((await unsaved()) === 'hidden', 'not marked as saved when the download ended');
  await s.add('Tres');
  await s.download('Guardar');
  await s.add('Cuatro');
  await finish();
  expect((await unsaved()) === 'visible', 'a change made after "Guardar" counts as saved');
});

group('a startup error is shown and logged', { broken: true, init: () => {
  const find = Document.prototype.getElementById;
  Document.prototype.getElementById = function (id) {
    return id === 'topbar' ? null : find.call(this, id);
  };
} }, async (s) => {
  await s.until(() => s.count('[role=alert].startup-error'), 'the message of a startup error');
  expect((await s.count('.loading-overlay')) === 0, 'the loading screen stayed');
  expect(s.errors.length > 0, 'the error was not logged');
  s.errors.length = 0;
});

group('maps: "Localizar" opens the list of a full zone', {}, async (s) => {
  const role = createRole('Zona');
  const mapId = addMap(role, 'M').id;
  const layerId = contentOf(role, mapId).layers[0].id;
  const place = addPlace(role, mapId, layerId, { name: 'Celda', color: '#336699', shape: { type: 'rect', x: 0, y: 0, w: 110, h: 60 } });
  for (const name of ['C0', 'C1', 'C2', 'C3', 'C4']) {
    placeInto(role, addCharacter(role, { name, color: '#336699' }).id, { mapId, layerId, placeId: place.id, x: 0, y: 0 });
  }
  await s.upload('.json', 'zone.json', JSON.stringify(serializeRole(role)));
  await s.tab('places');
  const row = (await s.page.$$('.character-list li .name'))[0];
  await row.click({ button: 'right' });
  await s.settle();
  await s.press('Localizar en el mapa', '.context-menu');
  expect((await s.count('dialog[open]')) === 1, 'no list opened');
});

group('a damaged list is named and the others still load', {}, async (s) => {
  await s.newRole('Sana');
  await s.add('Sigue');
  await s.autosaved();
  // Removes a scene of the first list, as a damaged database would.
  await s.page.evaluate(
    () =>
      new Promise((done) => {
        indexedDB.open('friends').onsuccess = (e) => {
          const db = e.target.result;
          const t = db.transaction(['roles', 'scenes'], 'readwrite');
          t.objectStore('roles').getAll().onsuccess = (r) => {
            const bad = r.target.result.find((role) => role.name === 'Ejemplo');
            t.objectStore('scenes').delete([bad.id, bad.sceneOrder[0]]);
          };
          t.oncomplete = () => {
            db.close();
            done();
          };
        };
      }),
  );
  await s.page.reload();
  await s.ready();
  await s.until(() => s.dialogs.some((d) => d.includes('«Ejemplo»')), 'telling which list is damaged');
  expect((await s.names()).join() === 'Sigue', 'the healthy list is not there');
  await s.autosaved();
  await s.page.reload();
  await s.ready();
  expect(s.dialogs.filter((d) => d.includes('«Ejemplo»')).length === 1 && (await s.names()).join() === 'Sigue', 'told again after the next autosave');
});

group('missions: create, read who is there, close, reopen, undo', {}, async (s) => {
  const role = createRole('Misiones');
  const mapId = addMap(role, 'Ciudad').id;
  const layerId = contentOf(role, mapId).layers[0].id;
  const shape = { type: 'rect', x: 0, y: 0, w: 200, h: 200 };
  const place = addPlace(role, mapId, layerId, { name: 'Bodega', color: '#336699', shape });
  for (const [name, value, x] of [['Ana', '4', 30], ['Beto', '2', 130]]) {
    const id = addCharacter(role, { name, color: '#336699', properties: [{ key: 'Fuerza', value }] }).id;
    placeInto(role, id, { mapId, layerId, x, y: 30 });
  }
  await s.upload('.json', 'missions.json', JSON.stringify(serializeRole(role)));
  await s.tab('places');
  const dialog = () => s.page.$$eval('dialog[open]', (list) => list.at(-1)?.textContent ?? '');
  const marks = () => s.page.$$eval('dialog[open] .mission-people li', (rows) => rows.map((r) => `${r.querySelector('.name').textContent} ${r.querySelector('[role=img]').getAttribute('aria-label')}`).join());
  const type = async (selector, value) => {
    await s.page.$eval(`dialog[open] ${selector}`, (i, v) => (i.value = v), value);
  };

  await s.press('Misiones', '#places');
  await s.press('Nueva misión');
  await type('input[name=name]', 'Rescate');
  await s.press('Añadir requisito');
  await type('input[name=key]', 'Fuerza');
  await type('input[name=value]', '3');
  await s.press('Aceptar');
  expect((await marks()) === 'Ana cumple,Beto no cumple', `card shows ${await marks()}`);
  await s.page.keyboard.down('Control');
  await s.page.keyboard.press('z');
  await s.page.keyboard.up('Control');
  await s.settle();
  expect((await dialog()).includes('Rescate'), 'Ctrl+Z changed something behind the card');
  await type('textarea[name=note]', 'sin bajas');
  await s.press('Completada');
  expect((await dialog()).includes('Estaban: Ana, Beto') && (await dialog()).includes('sin bajas'), `record: ${await dialog()}`);
  await s.press('Cerrar');
  await s.press('Misiones', '#places');
  expect((await dialog()).includes('Completada'), 'the list does not show it closed');
  await s.press('Abrir Rescate');
  await s.press('Reabrir');
  expect((await marks()) === 'Ana cumple,Beto no cumple', 'reopened without its people');
  await s.press('Cerrar');
  await s.undo();
  await s.press('Misiones', '#places');
  expect((await dialog()).includes('Completada'), 'undo did not close it again');
  await s.press('Cerrar');

  await s.menu('Mapas', 'Lugares…');
  await s.press('Nueva misión en Bodega');
  await type('input[name=name]', '<b>Otra</b>');
  await s.press('Aceptar');
  expect((await dialog()).includes('<b>Otra</b>') && (await s.count('dialog[open] b')) === 0, 'the name became markup');
  // A note is kept however the card is closed, without recording an outcome.
  const noteShown = () => s.page.$eval('dialog[open] textarea[name=note]', (t) => t.value);
  const reopenCard = async () => {
    await s.press('Misiones', '#places');
    await s.press('Abrir <b>Otra</b>');
  };
  await type('textarea[name=note]', 'a medias');
  await s.press('Cerrar');
  await reopenCard();
  expect((await noteShown()) === 'a medias', `the note was lost on Cerrar: "${await noteShown()}"`);
  await type('textarea[name=note]', 'casi');
  await s.page.keyboard.press('Escape');
  await s.settle();
  await reopenCard();
  expect((await noteShown()) === 'casi', `the note was lost on Esc: "${await noteShown()}"`);
  await s.press('Cerrar');
  await s.press('Misiones', '#places');
  await s.press('Borrar <b>Otra</b>');
  expect(!(await dialog()).includes('Otra'), 'not deleted');
  await s.press('Cerrar');

  // The mark: where "❗" is painted, on the maps canvas and on any other (the exported image).
  await s.page.evaluate(() => {
    const fill = CanvasRenderingContext2D.prototype.fillText;
    CanvasRenderingContext2D.prototype.fillText = function (text, x, y, ...a) {
      if (text === '❗') {
        if (this.canvas.closest?.('#places')) window.__mark = [x, y];
        else window.__markElsewhere = true;
      }
      return fill.call(this, text, x, y, ...a);
    };
  });
  const painted = async (change) => {
    await s.page.evaluate(() => (window.__mark = null));
    await change();
    await s.settle();
    return s.page.evaluate(() => window.__mark);
  };
  const top = (await s.canvasBox()).y;
  expect((await painted(() => s.press('Alejar', '#places'))) === null, 'a closed mission is marked');
  await s.press('Misiones', '#places');
  await s.press('Abrir Rescate');
  const mark = await painted(() => s.press('Reabrir'));
  await s.press('Cerrar');
  expect(mark, 'a pending mission is not marked');
  expect((await s.canvasBox()).y === top, 'the map moved');
  await s.drag(mark, mark);
  expect((await dialog()).includes('En el lugar'), 'the mark does not open the card');
  await s.press('Cerrar');
  // The corner of the marked place still resizes it. Far out, the mark stands 18 px off that corner.
  const width = async () => {
    await s.download('Guardar');
    return JSON.parse(await s.lastText()).contenidos[0].capas[0].lugares[0].forma.w;
  };
  await s.menu('Mapas', 'Lugares…');
  await s.press('Seleccionar Bodega');
  let far;
  for (let i = 0; i < 9; i++) far = await painted(() => s.press('Alejar', '#places'));
  const corner = [far[0] - 18, far[1] + 18];
  const before = await width();
  await s.drag(corner, [corner[0] + 40, corner[1]]);
  expect((await width()) > before, 'the corner under the mark does not resize');
  await s.undo();
  const near = await painted(() => s.press('Ajustar', '#places'));
  expect(near, 'no mark after fitting');
  await s.drag(near, [near[0] - 40, near[1] + 20]);
  expect((await s.count('dialog[open]')) === 0, 'a drag from the mark opened the card');
  await s.page.evaluate(() => (window.__markElsewhere = false));
  await s.download('Archivo', 'Exportar PNG…');
  expect(!(await s.page.evaluate(() => window.__markElsewhere)), 'the mark is in the exported image');
  expect((await painted(() => s.press('Niebla', '#places'))) === null, 'marked with the fog tools');
  await s.press('Salir (Esc)', '.mode-strip');
  expect((await painted(() => s.press('Dibujar', '#places'))) === null, 'marked while drawing');
  await s.press('Salir (Esc)', '.mode-strip');
  expect((await painted(() => s.press('Vista de jugadores', '#places'))) === null, 'players see the mark');
  await s.press('Salir de la vista de jugadores', '#places');
});

group('attributes: create, assign, split, rename, undo', {}, async (s) => {
  const { page } = s;
  const field = async (label, value) => {
    await page.evaluate((label, value) => {
      const input = [...document.querySelectorAll('dialog[open] input')].find((i) => i.getAttribute('aria-label') === label);
      input.value = value;
      input.dispatchEvent(new Event('change'));
    }, label, value);
    await s.settle();
  };
  const fields = () => page.$$eval('dialog[open] input[type=text]', (l) => l.map((i) => i.value).filter(Boolean));
  const alert = () => page.$$eval('dialog[open] [role=alert]', (l) => l.at(-1).textContent);
  const focused = () => page.evaluate(() => document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent);
  // Name -> category of the attribute at that place in the saved file.
  const members = async (index = 0) => {
    await s.download('Guardar');
    const file = JSON.parse(await s.lastText());
    const { categorias } = file.atributos[index];
    return Object.fromEntries(file.personajes.filter((p) => p.categorias?.[index] !== undefined).map((p) => [p.nombre, categorias[p.categorias[index]].nombre]));
  };
  const check = (name) =>
    page.evaluate((name) => [...document.querySelectorAll('dialog[open]')].at(-1).querySelector(`input[data-name="${name}"]`).click(), name);

  await s.menu('Archivo', 'Atributos…');
  await field('Nombre del nuevo atributo', 'nacionalidad');
  await s.press('Añadir atributo');
  expect((await focused()) === 'Nueva categoría de nacionalidad', `after adding, the focus is on ${await focused()}`);
  await page.keyboard.type('Chileno');
  await page.keyboard.press('Enter');
  await page.keyboard.type('Venezolano');
  await page.keyboard.press('Enter');
  await s.settle();
  expect((await fields()).join() === 'nacionalidad,Chileno,Venezolano', `the window shows ${await fields()}`);
  await field('Nombre del nuevo atributo', 'NACIONALIDAD');
  await s.press('Añadir atributo');
  expect((await alert()).includes('Ya existe un atributo'), 'a repeated attribute gives no message');
  await field('Nombre de la categoría Venezolano', 'chileno');
  expect((await alert()).includes('Ya existe una categoría'), 'a repeated category gives no message');
  expect((await fields()).includes('Venezolano'), 'the refused name was left in its field');
  await s.press('Cerrar');

  // In the character editor.
  const [first, second, third] = await s.names();
  await s.click('.character-list li .name');
  const select = '.attribute-options select';
  expect((await s.$(select, (e) => [...e.options].map((o) => o.textContent).join())) === 'Sin categoría,Chileno,Venezolano', 'wrong choices in the editor');
  const choose = async (text) => {
    await s.$(select, (e, text) => {
      e.value = [...e.options].find((o) => o.textContent === text).value;
      e.dispatchEvent(new Event('change'));
    }, text);
    await s.settle();
  };
  await choose('Venezolano');
  expect((await members())[first] === 'Venezolano', 'the editor did not assign');
  await choose('Sin categoría');
  expect(!Object.keys(await members()).length, 'the editor did not take the category away');
  await choose('Chileno');

  // Many at once, then split: the list says where each one is now.
  await s.press('Editar atributos…', '#sheet');
  await s.press('Personajes de Chileno');
  await check(second);
  await check(third);
  await s.press('Aceptar');
  await field('Nueva categoría de nacionalidad', 'Chile Sur');
  await s.press('Añadir categoría a nacionalidad');
  await s.press('Personajes de Chile Sur');
  const rows = await page.$$eval('.member-list li', (l) => l.map((e) => e.textContent));
  expect(rows[0].includes(first) && rows[0].includes('Chileno') && rows[3].includes('Sin categoría'), `rows: ${rows.slice(0, 4)}`);
  await check(second);
  await check(third);
  await s.press('Aceptar');
  expect((await focused()) === 'Personajes de Chile Sur', 'the focus did not return to the button');
  await field('Nombre de la categoría Chileno', 'Chile Norte');
  await page.evaluate(() => {
    const color = document.querySelector('dialog[open] input[aria-label="Color de Chile Norte"]');
    color.value = '#ff0000';
    color.dispatchEvent(new Event('change'));
  });
  await page.keyboard.press('Escape');
  await s.settle();
  expect((await s.count('dialog[open]')) === 0 && (await focused()) === 'Editar atributos…', 'Esc did not close, or the focus was lost');
  const split = { [first]: 'Chile Norte', [second]: 'Chile Sur', [third]: 'Chile Sur' };
  expect(JSON.stringify(await members()) === JSON.stringify(split), `split: ${JSON.stringify(await members())}`);
  expect(JSON.parse(await s.lastText()).atributos[0].categorias[0].color === '#ff0000', 'the color was not saved');
  await s.undo(); // the color
  await s.undo(); // the name
  await s.undo(); // the two characters, together
  expect(JSON.stringify(await members()) === JSON.stringify({ [first]: 'Chileno', [second]: 'Chileno', [third]: 'Chileno' }), 'one "Deshacer" did not return both');

  // Accepting with no change, and cancelling, are not edits.
  await s.press('Editar atributos…', '#sheet');
  await s.press('Personajes de Chileno');
  await s.press('Aceptar');
  await s.press('Personajes de Chileno');
  await check(first);
  await s.press('Cancelar');
  await s.press('Cerrar');
  expect(Object.keys(await members()).length === 3, 'cancelling changed something');
  await s.undo(); // the category "Chile Sur"
  expect(JSON.parse((await members(), await s.lastText())).atributos[0].categorias.length === 2, 'an edit that changed nothing left an undo step');

  // Deleting asks first.
  await s.press('Editar atributos…', '#sheet');
  await s.press('Borrar la categoría Chileno');
  expect(s.dialogs.at(-1).includes('Chileno') && s.dialogs.at(-1).includes('3'), `asked: ${s.dialogs.at(-1)}`);
  expect((await focused()) === 'Nueva categoría de nacionalidad', 'the focus was lost after deleting a category');
  await s.press('Borrar el atributo nacionalidad');
  expect(s.dialogs.at(-1).includes('nacionalidad'), 'deleting an attribute does not ask');
  expect((await focused()) === 'Nombre del nuevo atributo', 'the focus was lost after deleting an attribute');
  await s.press('Cerrar');
  expect((await s.count(select)) === 0, 'the editor still shows the attribute');
  await s.undo();
  await s.undo();
  expect(Object.keys(await members()).length === 3 && (await s.count(select)) === 1, 'undo did not bring it back');
});

group('attributes: refusals stay in sight, and other names being typed are kept', {}, async (s) => {
  const { page } = s;
  await withSides(s, (file) => {
    for (let i = 0; i < 20; i++) file.atributos[0].categorias.push({ nombre: `c${i}`, color: '#123456' });
    file.atributos.push({ nombre: 'raza', categorias: [] });
  });
  await s.menu('Archivo', 'Atributos…');
  const type = async (label, text) => {
    await page.focus(`dialog[open] input[aria-label="${label}"]`);
    await page.keyboard.type(text);
  };
  await type('Nueva categoría de bando', 'Este');
  await type('Nueva categoría de raza', 'Elfo');
  await page.keyboard.press('Enter');
  await s.settle();
  expect((await s.$('dialog[open] input[aria-label="Nueva categoría de bando"]', (i) => i.value)) === 'Este', 'adding a category erased what was typed in another attribute');
  expect((await s.$('dialog[open] input[aria-label="Nueva categoría de raza"]', (i) => i.value)) === '', 'the added name stays in its field');
  await type('Nueva categoría de raza', 'elfo');
  await page.keyboard.press('Enter');
  await s.settle();
  const at = await s.$('dialog[open]', (d) => {
    const box = d.querySelector('[role=alert]').getBoundingClientRect();
    const [x, y] = [box.left + 10, box.top + box.height / 2];
    return { text: d.querySelector('[role=alert]').textContent, scrolled: d.scrollTop, onTop: document.elementFromPoint(x, y)?.getAttribute('role') === 'alert' };
  });
  expect(at.scrolled > 300 && at.text.includes('Ya existe') && at.onTop, `the message is out of sight: ${JSON.stringify(at)}`);
});

group('attributes by keyboard only, on a narrow screen and with odd names', { width: 360, height: 700 }, async (s) => {
  const { page } = s;
  const focused = () => page.evaluate(() => document.activeElement.getAttribute('aria-label') ?? document.activeElement.textContent);
  const tabTo = async (label) => {
    for (let i = 0; i < 40; i++) {
      if ((await focused()) === label) return;
      await page.keyboard.press('Tab');
    }
    throw new Error(`Tab does not reach "${label}"`);
  };
  const hostile = '<img src=x onerror=alert(1)>';
  await s.menu('Archivo', 'Atributos…');
  expect((await focused()) === 'Nombre del nuevo atributo', 'the window opens with the focus elsewhere');
  await page.keyboard.type('bando');
  await page.keyboard.press('Enter');
  await page.keyboard.type(hostile);
  await page.keyboard.press('Enter');
  // Renaming, then Tab: the change must not take the focus away.
  await tabTo(`Nombre de la categoría ${hostile}`);
  await page.keyboard.press('End');
  await page.keyboard.type('!');
  await page.keyboard.press('Tab');
  await tabTo(`Personajes de ${hostile}!`);
  await page.keyboard.press('Enter');
  await s.settle();
  await page.keyboard.press('Space');
  await tabTo('Aceptar');
  await page.keyboard.press('Enter');
  await s.settle();
  expect((await focused()) === `Personajes de ${hostile}!`, 'the focus did not return');
  const long = 'W'.repeat(40);
  await tabTo('Nueva categoría de bando');
  await page.keyboard.type(long);
  await page.keyboard.press('Enter');
  await s.settle();
  const wide = await page.$eval('dialog[open]', (d) => d.scrollWidth - d.clientWidth);
  expect(wide <= 0, `the window scrolls sideways by ${wide} px`);
  await s.press(`Personajes de ${long}`);
  const wideList = await page.$$eval('dialog[open]', (l) => l.at(-1).scrollWidth - l.at(-1).clientWidth);
  expect(wideList <= 0, `the list of characters scrolls sideways by ${wideList} px`);
  await page.keyboard.press('Escape');
  await page.keyboard.press('Escape');
  await s.settle();
  expect((await s.count('dialog[open]')) === 0, 'Esc did not close both windows');
  expect((await s.count('dialog img')) === 0 && !s.dialogs.length, 'a name became markup');
  await s.download('Guardar');
  const file = JSON.parse(await s.lastText());
  expect(file.personajes[0].categorias?.[0] === 0, 'the keyboard did not assign');
});

// The example list with the attribute "bando": Lira and Sela "Norte" (magenta), Morwen "Sur" (cyan).
async function withSides(s, change = () => {}) {
  await s.download('Guardar');
  const file = JSON.parse(await s.lastText());
  file.atributos = [{ nombre: 'bando', categorias: [{ nombre: 'Norte', color: '#ff00ff' }, { nombre: 'Sur', color: '#00ffff' }] }];
  [0, 0, 1].forEach((category, i) => (file.personajes[i].categorias = { 0: category }));
  change(file);
  await s.upload('.json', 'sides.json', JSON.stringify(file));
}

// Puts in the page a count of the pixels of about that color.
const countNear = () => {
  window.__near = (d, color) => {
    let n = 0;
    for (let i = 0; i < d.length; i += 4) if (color.every((v, k) => Math.abs(d[i + k] - v) < 12) && d[i + 3] > 200) n++;
    return n;
  };
};

group('aspect: both maps, list, players, PNG, deleted attribute, opening', { init: countNear }, async (s) => {
  const { page } = s;
  const NORTH = [255, 0, 255];
  const SOUTH = [0, 255, 255];
  const painted = (tab, color) =>
    page.$eval(`#${tab} canvas`, (c, color) => window.__near(c.getContext('2d').getImageData(0, 0, c.width, c.height).data, color), color);
  const inImage = (color) =>
    page.evaluate(async (color) => {
      const image = await createImageBitmap(window.__downloads.at(-1));
      const ctx = new OffscreenCanvas(image.width, image.height).getContext('2d');
      ctx.drawImage(image, 0, 0);
      return window.__near(ctx.getImageData(0, 0, image.width, image.height).data, color);
    }, color);
  const choose = async (tab, text) => {
    await s.$(`#${tab} .aspect-box select`, (e, text) => {
      e.value = [...e.options].find((o) => o.textContent === text).value;
      e.dispatchEvent(new Event('change'));
    }, text);
    await s.settle();
  };
  const chosen = (tab) => s.$(`#${tab} .aspect-box select`, (e) => e.selectedOptions[0].textContent);
  const shown = (selector) => s.$(selector, (e) => Boolean(e.offsetParent));
  const rows = (tab) => page.$$eval(`#${tab} .aspect-box li`, (l) => l.map((e) => [...e.firstChild.children].map((x) => x.textContent).filter(Boolean).join(' ')));
  const dot = (i) => page.$$eval('.character-list .swatch', (l, i) => [getComputedStyle(l[i]).backgroundColor, l[i].classList.contains('none')].join(), i);

  await s.click('#map .aspect-button');
  expect((await chosen('map')) === 'Color propio' && !(await rows('map')).length, 'without attributes the box shows more than the own color');
  await withSides(s);
  await s.settle();
  expect((await painted('map', NORTH)) === 0, 'colored without having chosen it');
  await choose('map', 'bando');
  expect((await painted('map', NORTH)) > 200 && (await painted('map', SOUTH)) > 100, 'the relation map did not take the colors');
  expect((await rows('map')).join() === 'Norte 2,Sur 1,Sin categoría 5', `the box shows ${await rows('map')}`);
  expect((await s.text('#map .aspect-button')) === 'Aspecto: bando', `the button reads "${await s.text('#map .aspect-button')}"`);
  expect((await dot(0)) === 'rgb(255, 0, 255),false' && (await dot(3)).endsWith(',true'), `dots: ${await dot(0)} / ${await dot(3)}`);
  await s.download('Archivo', 'Exportar PNG…');
  expect((await inImage(NORTH)) > 200, 'the colors are not in the image of the relation map');

  await s.tab('places');
  await s.settle();
  expect((await chosen('places')) === 'bando', 'the box of the other tab shows another choice');
  expect((await painted('places', NORTH)) > 100, 'the physical map did not take the colors');
  await s.download('Archivo', 'Exportar PNG…');
  expect((await inImage(NORTH)) > 100, 'the colors are not in the image of the physical map');
  await s.press('Vista de jugadores', '#places');
  await s.settle();
  expect((await painted('places', NORTH)) > 100, 'the player view does not take the colors');
  expect(!(await shown('#places .aspect-box')), 'players see the box');
  await page.keyboard.press('Escape');
  await s.settle();
  for (const [mode, leave] of [['Niebla', 'Salir (Esc)'], ['Dibujar', 'Salir (Esc)']]) {
    await s.press(mode, '#places');
    expect(!(await shown('#places .aspect-box')), `the box stays with "${mode}"`);
    await s.press(leave, '#places');
    expect(await shown('#places .aspect-box'), `the box did not come back after "${mode}"`);
  }

  // A category unticked: its characters lose the color everywhere and stay on the map.
  const box = '#places .aspect-box li input';
  expect((await page.$$(box)).length === 2, '"Sin categoría" has a box to tick');
  const discs = () => painted('places', NORTH);
  await page.focus(box);
  await page.keyboard.press('Space');
  await s.settle();
  expect((await discs()) === 0 && (await painted('places', SOUTH)) > 50, 'unticking a category does not take its color, or takes others');
  expect((await dot(0)).endsWith(',true'), 'the list keeps the color of an unticked category');
  expect((await rows('places')).join() === 'Norte 2,Sur 1,Sin categoría 5', 'unticking changes the counts');
  expect(await s.$(box, (e) => document.activeElement === e && !e.checked), 'the box lost the focus or its state');
  expect(!(await s.$('#map .aspect-box li input', (e) => e.checked)), 'the other tab keeps it ticked');
  await s.tab('map');
  expect((await painted('map', NORTH)) === 0, 'the relation map keeps the color');
  await s.tab('places');
  await page.click('#places .aspect-box li label .color-name');
  await s.settle();
  expect((await discs()) > 100, 'ticking it again does not bring the color back');

  // The chosen attribute deleted, and the deletion undone.
  await s.press('Editar atributos…', '#places .aspect-box');
  await s.press('Borrar el atributo bando');
  await s.press('Cerrar');
  await s.settle();
  expect((await chosen('places')) === 'Color propio' && (await painted('places', NORTH)) === 0, 'the deleted attribute still colors the map');
  expect(!(await dot(3)).endsWith(',true'), 'the list still shows the deleted attribute');
  await s.undo();
  await s.settle();
  expect((await chosen('places')) === 'bando' && (await painted('places', NORTH)) > 100, 'undo did not bring the coloring back');
  await choose('places', 'Color propio');
  expect((await painted('places', NORTH)) === 0 && !(await rows('places')).length, 'the own color did not come back');

  // Closed with Esc in both tabs, and after a reload.
  expect((await s.text('#places .aspect-button')) === 'Aspecto', 'the button still names an attribute');
  await page.focus('#places .aspect-box select');
  await page.keyboard.press('Escape');
  await s.settle();
  expect(!(await shown('#places .aspect-box select')), 'Esc does not close the box');
  expect(await page.evaluate(() => document.activeElement.matches('#places .aspect-button')), 'after Esc the focus is not on the button');
  await s.tab('map');
  expect(!(await shown('#map .aspect-box select')), 'the other tab stays open');
  await page.reload();
  await s.ready();
  expect(!(await shown('#map .aspect-box select')), 'the closed state was forgotten');
  await s.click('#map .aspect-button');
  expect(await shown('#map .aspect-box select'), 'the box does not open');
  await s.click('#map .aspect-button');
  expect(!(await shown('#map .aspect-box select')), 'the button does not close the box');
});

for (const [width, height] of [[1366, 768], [1000, 700], [360, 700]]) {
  group(`aspect: many long categories at ${width} px`, { width, height, init: () => localStorage.setItem('friends:settings', '{"aspectOpen":true}') }, async (s) => {
    await withSides(s, (file) => {
      for (let i = 0; i < 30; i++) file.atributos[0].categorias.push({ nombre: `${i} ${'W'.repeat(37)}`, color: '#123456' });
      file.colorearPor = 0;
    });
    for (const tab of ['map', 'places']) {
      await s.tab(tab);
      const at = await s.page.evaluate((tab) => {
        const box = (selector) => document.querySelector(`#${tab} ${selector}`)?.getBoundingClientRect().toJSON();
        const list = document.querySelector(`#${tab} .aspect-box`);
        return { box: box('.aspect-box'), stage: box('.map-stage'), zoom: box('.map-zoom'), float: box('.map-float'), scrolls: list.scrollHeight > list.clientHeight, sideways: list.scrollWidth - list.clientWidth, page: document.documentElement.scrollWidth };
      }, tab);
      const { box, stage } = at;
      const apart = (a, b) => !b || a.right <= b.left || b.right <= a.left || a.bottom <= b.top || b.bottom <= a.top;
      expect(box.left >= stage.left && box.right <= stage.right && box.top >= stage.top && box.bottom <= stage.bottom, `${tab}: the box leaves the map`);
      expect(at.scrolls && at.sideways <= 0, `${tab}: scrolls ${at.scrolls}, ${at.sideways} px sideways`);
      expect(apart(box, at.zoom) && apart(box, at.float), `${tab}: the box covers other buttons`);
      expect(box.width <= stage.width * 0.75, `${tab}: the box takes ${box.width} of ${stage.width} px`);
      expect(at.page <= width, `${tab}: the page scrolls sideways`);
    }
  });
}

group('attributes in the search, the missions and the CSV', {}, async (s) => {
  await withSides(s, (file) => (file.misiones[0].requisitos = [{ clave: 'bando', condicion: 'igual', valor: 'norte' }]));
  const find = async (text) => {
    await s.$('#search input', (i, v) => {
      i.value = v;
      i.dispatchEvent(new Event('input'));
    }, text);
    await s.settle();
    return (await s.names()).join();
  };
  expect((await find('norte')) === 'Lira,Sela', `"norte" finds ${await find('norte')}`);
  expect((await find('bando sur')) === 'Morwen', `"bando sur" finds ${await find('bando sur')}`);
  await find('');

  await s.tab('places');
  await s.press('Misiones', '#places');
  const abrir = await s.$('dialog[open] .layer-actions button', (b) => b.getAttribute('aria-label'));
  await s.press(abrir);
  const people = Object.fromEntries(await s.page.$$eval('.mission-people li', (l) => l.map((e) => [e.querySelector('.name').textContent, Boolean(e.querySelector('.met'))])));
  expect(people.Lira === true && people.Sela === true && people.Brom === false, `who meets it: ${JSON.stringify(people)}`);
  await s.press('Cerrar');
  await s.press('Misiones', '#places');
  await s.press(abrir.replace('Abrir', 'Editar'));
  expect((await s.page.$$eval('#mission-keys option', (l) => l.map((o) => o.value))).includes('bando'), 'the attribute is not offered in the form');
  await s.press('Cancelar');

  // A closed mission is an archive: a deleted attribute changes nothing in it but a mark.
  const card = async () => {
    await s.press('Misiones', '#places');
    await s.press(abrir);
    const text = await s.text('dialog[open]');
    return text;
  };
  await card();
  await s.press('Completada');
  await s.press('Cerrar');
  const closed = await card();
  expect(closed.includes('Pide: bando igual a norte') && !closed.includes('ya no existe'), `closed: ${closed}`);
  await s.press('Cerrar');
  await s.menu('Archivo', 'Atributos…');
  await s.press('Borrar el atributo bando');
  await s.press('Cerrar');
  const archived = await card();
  expect(archived.replace(' (ya no existe en el rol)', '') === closed && archived !== closed, `archived: ${archived}`);
  await s.press('Cerrar');
  await s.undo();

  await s.download('Archivo', 'Exportar…');
  const csv = await s.lastText();
  expect(csv.split('\r\n')[0].includes('nombre;color;bando;'), `header: ${csv.split('\r\n')[0]}`);
  await s.click('.character-list li .name');
  await s.press('Borrar personaje', '#sheet');
  expect(!(await s.names()).includes('Lira'), 'Lira was not deleted');
  await s.upload('.csv', 'in.csv', csv.replace(/^(Sela;[^;]*;)Norte/m, '$1Otro'));
  await s.download('Guardar');
  const file = JSON.parse(await s.lastText());
  expect(file.personajes.find((p) => p.nombre === 'Lira').categorias?.[0] === 0, 'the CSV did not bring the category back');
  expect(file.atributos[0].categorias.length === 2, 'a row that is skipped created a category');
});

// Runs a group and returns what failed, or null.
async function run(browser, { options, fn }) {
  let s;
  let timer;
  const checks = async () => {
    s = await open(browser, options);
    await fn(s);
    expect(!s.errors.length, `page errors: ${s.errors.join(' | ')}`);
  };
  const late = new Promise((_, reject) => {
    timer = setTimeout(() => reject(new Error(`not finished after ${GROUP_TIMEOUT / 1000} s`)), GROUP_TIMEOUT);
  });
  try {
    await Promise.race([checks(), late]);
    return null;
  } catch (error) {
    return error.message;
  } finally {
    clearTimeout(timer);
    await s?.close().catch(() => {}); // the browser may be gone
  }
}

const chosen = groups.filter(({ name }, i) => (part ? i % part[1] === part[0] - 1 : name.includes(wanted)));
if (!chosen.length) {
  console.error(`No group for "${wanted}".`);
  process.exit(1);
}
const started = Date.now();
const root = await mkdtemp(join(tmpdir(), 'friends-e2e-'));
const browsers = new Set();
// However it ends, also by Ctrl+C: Puppeteer closes the browsers it started, and their profiles go after them.
process.on('exit', () => {
  for (const browser of browsers) browser.process()?.kill();
  rmSync(root, { recursive: true, force: true, maxRetries: 10, retryDelay: 100 });
});

const failed = [];
const queue = [...chosen];
async function worker() {
  let browser;
  while (queue.length) {
    const next = queue.shift();
    const from = Date.now();
    let error;
    try {
      if (!browser?.connected) {
        // Scroll bars take room, as for the user.
        browser = await puppeteer.launch({ executablePath: CHROME, userDataDir: await mkdtemp(join(root, 'profile-')), ignoreDefaultArgs: ['--hide-scrollbars'] });
        browsers.add(browser);
      }
      error = await run(browser, next);
    } catch (problem) {
      error = problem.message;
    }
    if (error) failed.push(`${next.name}: ${error}`);
    console.log(`${error ? 'FAIL' : 'ok  '} ${next.name}${error ? `: ${error}` : ''} (${Date.now() - from} ms)`);
  }
  await browser?.close();
}
await Promise.all(Array.from({ length: Math.min(WORKERS, chosen.length) }, worker));

if (failed.length) console.log(`\nFailed:\n${failed.map((f) => `  ${f}`).join('\n')}`);
console.log(`${chosen.length - failed.length}/${chosen.length} groups passed in ${((Date.now() - started) / 1000).toFixed(1)} s, ${WORKERS} at a time`);
process.exitCode = failed.length ? 1 : 0;
