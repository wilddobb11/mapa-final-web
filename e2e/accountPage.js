// What the checks with accounts do on a page, the same in the browser and in the Windows program.

import { PASSWORD } from '../supabase/tests/server.js';

export function expect(condition, message) {
  if (!condition) throw new Error(message);
}
let made = 0;
export const newEmail = () => `w${process.pid}-${++made}@example.test`;

// The newest email to that address, waiting for it: { subject, html }.
export async function mailFor(server, email, after = 0) {
  for (let i = 0; i < 40; i++) {
    const found = await (await fetch(`${server.mail}/api/v1/search?query=${encodeURIComponent(`to:"${email}"`)}`)).json();
    if (found.messages.length > after) {
      const { Subject, HTML } = await (await fetch(`${server.mail}/api/v1/message/${found.messages[0].ID}`)).json();
      return { subject: Subject, html: HTML };
    }
    await new Promise((r) => setTimeout(r, 100));
  }
  throw new Error(`no email for ${email}`);
}
export const linkFor = async (...args) => /href="([^"]*verify[^"]*)"/.exec((await mailFor(...args)).html)[1].replaceAll('&amp;', '&');

// The actions of a person on `page`, already loaded.
export function handle(page) {
  const shown = (selector) => page.$eval(selector, (e) => !e.hidden);
  // Only once the page has started: until then the HTML has both screens hidden, as if somebody had entered.
  const until = (selector, visible, what) =>
    page
      .waitForFunction((q, v) => document.querySelector('#home h1') && document.querySelector(q).hidden !== v, { timeout: 8000 }, selector, visible)
      .catch((error) => Promise.reject(new Error(`${what} (${error.message})`)));
  return {
    page,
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
      await page.$eval('[aria-label="Mis roles"]', (b) => b.click()); // not the mouse: two quick clicks at a point count as one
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
    // Goes in with an account, and says no to copying the roles of the guest.
    async logIn(email) {
      await this.fill(email, PASSWORD);
      await this.atHome();
      await until('#home', true, 'not in "Mis roles"');
    },
    openRole: async (name) => {
      await page.waitForFunction((n) => [...document.querySelectorAll('#home .role-open')].some((b) => b.textContent === n), { timeout: 10000 }, name).catch(() => Promise.reject(new Error(`no card ${name}`)));
      await page.evaluate((n) => [...document.querySelectorAll('#home .role-open')].find((b) => b.textContent === n).click(), name);
      await until('#home', false, 'the role is not open');
    },
    async addCharacter(name) {
      const input = await page.$('.add-row input');
      if (!input || !(await input.isVisible())) await page.click('[title="Añadir personaje"]');
      await page.waitForSelector('.add-row input', { visible: true, timeout: 5000 });
      await page.type('.add-row input', name);
      await page.keyboard.press('Enter');
    },
    characters: () => page.$$eval('.character-list li', (all) => all.map((li) => li.textContent.trim())),
    state: () => page.$eval('#unsaved', (e) => e.textContent),
    stateIs: (text) => page.waitForFunction((t) => document.querySelector('#unsaved').textContent === t, { timeout: 25000 }, text).catch(async () => Promise.reject(new Error(`expected "${text}", says "${await page.$eval('#unsaved', (e) => `${e.textContent}: ${e.title}`)}"`))),
    dialog: (text) => page.waitForFunction((t) => document.querySelector('dialog[open]')?.textContent.includes(t), { timeout: 15000 }, text).catch(() => Promise.reject(new Error(`no dialog "${text}"`))),
    // Looks at the cloud now, as when the connection comes back.
    look: () => page.evaluate(() => void window.dispatchEvent(new Event('online'))),
    async save() {
      await this.press('Guardar', '#topbar');
      await this.stateIs('Guardado');
    },
    // Imports a file in the page, made there by `make`.
    importRole: async (make, ...args) => {
      await page.evaluate(`(async () => {
        const text = await (${make})(...${JSON.stringify(args)});
        const input = document.querySelector('input[accept*=json]');
        const files = new DataTransfer();
        files.items.add(new File([text], 'x.json', { type: 'application/json' }));
        input.files = files.files;
        input.dispatchEvent(new Event('change'));
      })()`);
      await until('#home', false, 'the file is not open');
    },
    // The file "Exportar…" gives of the open role.
    exported: () =>
      page.evaluate(async () => {
        const blobs = [];
        const create = URL.createObjectURL;
        URL.createObjectURL = (blob) => (blobs.push(blob), create.call(URL, blob));

        [...document.querySelectorAll('.menu-bar button')].find((b) => b.textContent === 'Archivo').click();
        [...document.querySelectorAll('.menu button')].filter((b) => b.textContent === 'Exportar…')[0].click();
        for (let i = 0; i < 100 && !blobs.length; i++) await new Promise((r) => setTimeout(r, 50));
        URL.createObjectURL = create;
        return JSON.parse(await blobs[0].text());
      }),
    cardNote: (name) => page.evaluate((n) => [...document.querySelectorAll('.role-card')].find((c) => c.querySelector('.role-open').textContent === n)?.querySelector('.role-unsaved')?.textContent ?? '', name),
    async menuOf(name, label) {
      await page.evaluate((n) => [...document.querySelectorAll('.role-card')].find((c) => c.querySelector('.role-open').textContent === n).querySelector('.role-more').click(), name);
      await page.evaluate((l) => [...document.querySelectorAll('.context-menu button')].find((b) => b.textContent === l).click(), label);
    },
    cards: (n) => page.waitForFunction((k) => document.querySelectorAll('.role-card').length === k, { timeout: 10000 }, n).catch(async () => Promise.reject(new Error(`expected ${n} cards, ${await page.$$eval('.role-card', (c) => c.length)}`))),
  };
}
