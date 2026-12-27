// Usage: npm run bench:browser [-- --profile "dense 200"] [-- --target dist]
// Drives the built page (dist/index.html, opened from file://) in the installed Chrome and times
// what a user does. Add new actions in runProfile. Ends with code 1 if an action failed or the page had an error.
import { spawnSync } from 'node:child_process';
import { existsSync } from 'node:fs';
import { mkdtemp, rm, writeFile } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join, resolve } from 'node:path';
import { fileURLToPath, pathToFileURL } from 'node:url';
import puppeteer from 'puppeteer-core';
import { serializeRole } from '../../src/model/fileFormat.js';
import { createDenseRole, createSparseRole } from '../generate.js';

const ROOT = resolve(fileURLToPath(import.meta.url), '../../..');
const DIST = join(ROOT, 'dist', 'index.html');
const CHROME = 'C:/Program Files/Google/Chrome/Application/chrome.exe';
const ACTION_TIMEOUT = 10 * 60 * 1000;
const STEPS = 30;

const PROFILES = [
  { name: 'dense 200', make: () => createDenseRole(200) },
  { name: 'dense 500', make: () => createDenseRole(500) },
  { name: 'dense 1000', make: () => createDenseRole(1000) },
  { name: 'sparse 1000 x 20', make: () => createSparseRole(1000, 20) },
  { name: 'sparse 2500 x 20', make: () => createSparseRole(2500, 20) },
  { name: 'sparse 5000 x 20', make: () => createSparseRole(5000, 20) },
];

const rows = [];
function record(profile, action, result) {
  if (result.startsWith('FAILED')) process.exitCode = 1;
  rows.push([profile, action, result]);
  console.log(`${profile}\t${action}\t${result}`);
}
const ms = (v) => `${v.toFixed(1)} ms`;
const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;

// Runs fn with a timeout; records its result, or FAILED: <message> and returns undefined.
let progress = 'no step finished'; // last finished step of the running action, shown when it times out
async function measure(profile, action, fn) {
  let timer;
  progress = 'no step finished';
  try {
    const result = await Promise.race([
      fn(),
      new Promise((_, reject) => {
        timer = setTimeout(() => reject(new Error(`timeout after 10 minutes (${progress})`)), ACTION_TIMEOUT);
      }),
    ]);
    record(profile, action, result);
    return result;
  } catch (error) {
    record(profile, action, `FAILED: ${String(error.message).split('\n')[0].slice(0, 160)}`);
  } finally {
    clearTimeout(timer);
  }
}

// ---- Page helpers (everything below runs in Node and talks to the page) ----

// Runs `fn` in the page. Returns { js, paint }: js = time until the (click) handler returned,
// paint = time until the next painted frame, which can arrive late after heavy canvas work.
const timedInPage = (page, fn, ...args) =>
  page.evaluate(
    async (src, args) => {
      const start = performance.now();
      new Function(`return (${src})`)()(...args);
      const js = performance.now() - start;
      await new Promise((resolve) => requestAnimationFrame(() => setTimeout(resolve, 0)));
      return { js, paint: performance.now() - start };
    },
    fn.toString(),
    args,
  );

const median = (values) => [...values].sort((a, b) => a - b)[Math.floor(values.length / 2)];
// Runs `once` (which returns { js, paint }) after an idle wait; a first run under 1 s of JS is repeated
// to 3 runs and the medians are reported, slower actions run once.
async function repeated(page, once, runs = 3) {
  const results = [];
  for (let i = 0; i < runs; i++) {
    await waitIdle(page);
    results.push(await once());
    if (results[0].js >= 1000) break;
  }
  return results;
}
const describeRuns = (results) =>
  `js ${ms(median(results.map((r) => r.js)))}, painted ${ms(median(results.map((r) => r.paint)))}` +
  (results.length > 1 ? ` (median of ${results.length})` : '');

// Installed before every page script: probes for the longest main-thread block and for the time
// each input event needs until its frame is painted.
function installProbes() {
  window.__gap = { max: 0, last: 0, on: false };
  const tick = (now) => {
    if (window.__gap.on && window.__gap.last) window.__gap.max = Math.max(window.__gap.max, now - window.__gap.last);
    window.__gap.last = now;
    requestAnimationFrame(tick);
  };
  requestAnimationFrame(tick);
  window.__steps = [];
  for (const type of ['pointermove', 'wheel', 'scroll']) {
    window.addEventListener(
      type,
      () => {
        const start = performance.now();
        requestAnimationFrame(() => setTimeout(() => window.__steps.push({ type, time: performance.now() - start }), 0));
      },
      { capture: true, passive: true },
    );
  }
  // Autosave ticks every minute by default: shorten long timers 10x so a write happens within the run.
  // Installed on every document, so it applies both before and after the reload.
  const setTimeoutOrig = window.setTimeout.bind(window);
  const setIntervalOrig = window.setInterval.bind(window);
  window.setTimeout = (fn, delay, ...args) => setTimeoutOrig(fn, delay >= 60000 ? delay / 10 : delay, ...args);
  window.setInterval = (fn, delay, ...args) => setIntervalOrig(fn, delay >= 60000 ? delay / 10 : delay, ...args);
  window.addEventListener('unhandledrejection', (e) => console.log(`@@unhandledrejection ${e.reason}`));
  try {
    localStorage.setItem('friends:guest', '1'); // past the entrance
    if (localStorage.getItem('friends:tutorial-seen') === null) localStorage.setItem('friends:tutorial-seen', '1');
  } catch {}
}

const startSteps = (page) => page.evaluate(() => (window.__steps = []));
// Per-step wait, default 3 minutes; override with BENCH_STEP_TIMEOUT_MS.
const STEP_TIMEOUT = Number(process.env.BENCH_STEP_TIMEOUT_MS) || 3 * 60 * 1000;
// Waits until `count` painted frames of the given event type exist; a timeout names the step.
async function waitSteps(page, type, count) {
  const start = performance.now();
  try {
    await page.waitForFunction((t, n) => window.__steps.filter((s) => s.type === t).length >= n, { timeout: STEP_TIMEOUT, polling: 50 }, type, count);
    progress = `${type} step ${count} of ${STEPS} done at ${new Date().toISOString().slice(11, 19)}`;
  } catch (error) {
    throw new Error(`${type} step ${count} of ${STEPS} not painted after ${ms(performance.now() - start)} (cap ${STEP_TIMEOUT} ms): ${error.name}`);
  }
}
// Bounds one step (an input event plus its painted frame) by the step timeout. The input call itself
// blocks while the page is busy, so the bound is a race in Node, not a wait inside the page.
async function bounded(type, index, step) {
  const start = performance.now();
  let timer;
  const pending = Promise.resolve().then(step);
  pending.catch(() => {}); // a step abandoned after its timeout must not become an unhandled rejection
  try {
    await Promise.race([
      pending,
      new Promise((_, reject) => {
        timer = setTimeout(
          () => reject(new Error(`${type} step ${index} of ${STEPS} not finished after ${ms(performance.now() - start)} (cap ${STEP_TIMEOUT} ms)`)),
          STEP_TIMEOUT,
        );
      }),
    ]);
  } finally {
    clearTimeout(timer);
  }
}
// Waits until two consecutive animation frames arrive within 100 ms, so queued work is not billed to the next action.
async function waitIdle(page) {
  const start = performance.now();
  const ok = await page.evaluate(
    (cap) =>
      new Promise((resolve) => {
        const deadline = performance.now() + cap;
        let last = performance.now();
        const tick = (now) => {
          if (now - last < 100 && now > last) return resolve(true);
          last = now;
          if (now > deadline) return resolve(false);
          requestAnimationFrame(tick);
        };
        requestAnimationFrame(tick);
      }),
    STEP_TIMEOUT,
  );
  if (!ok) throw new Error(`page not idle after ${ms(performance.now() - start)}`);
}
async function averageSteps(page, type, count) {
  await waitSteps(page, type, count);
  const steps = await page.evaluate((t) => window.__steps.filter((s) => s.type === t).map((s) => s.time), type);
  return `${ms(steps.reduce((a, b) => a + b, 0) / steps.length)} avg of ${steps.length}, max ${ms(Math.max(...steps))}`;
}

const heapMb = async (page) => mb(await page.evaluate(() => performance.memory.usedJSHeapSize));
// Shows one of the three views: 'map', 'places' or 'matrix'.
const showView = async (page, name) => {
  await page.click(`#tab-${name}`);
  await page.waitForSelector(`#${name}`, { visible: true, timeout: 60000 });
};

async function waitForCount(page, count) {
  await page.waitForFunction(
    (text) => document.querySelector('#characters .counter')?.textContent === text,
    { timeout: ACTION_TIMEOUT, polling: 100 },
    `${count} personajes`,
  );
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))));
}

// Ready = the startup (loading screen) has finished: the file input exists and no overlay is shown.
async function waitReady(page) {
  try {
    await page.waitForFunction(
      () => document.querySelector('input[type=file][accept^=".json"]') && !document.querySelector('.loading-overlay') && document.body.dataset.loading !== 'true',
      { timeout: STEP_TIMEOUT, polling: 100 },
    );
  } catch (error) {
    throw new Error(`app not ready after ${STEP_TIMEOUT} ms (cap): ${error.name}`);
  }
}

// ---- Actions ----

async function loadFile(page, file, count) {
  const input = await page.$('input[type=file][accept^=".json"]');
  const start = performance.now();
  await input.uploadFile(file);
  await waitForCount(page, count);
  return ms(performance.now() - start);
}

async function generateMap(page) {
  await showView(page, 'map');
  await page.evaluate(() => Object.assign(window.__gap, { max: 0, last: 0, on: true }));
  const start = performance.now();
  const button = await page.evaluateHandle(() => [...document.querySelectorAll('.map-toolbar button')].find((b) => b.textContent === 'Generar mapa'));
  await button.click();
  await page.waitForFunction(
    () => {
      const b = [...document.querySelectorAll('.map-toolbar button')].find((x) => x.textContent === 'Generar mapa');
      return !b.disabled;
    },
    { timeout: ACTION_TIMEOUT, polling: 100 },
  );
  await page.evaluate(() => new Promise((r) => requestAnimationFrame(() => setTimeout(r, 0))));
  const total = performance.now() - start;
  const gap = await page.evaluate(() => {
    window.__gap.on = false;
    return window.__gap.max;
  });
  return `${ms(total)} total, longest block ${ms(gap)}`;
}

// Opens the first matrix cell in the real editor and types a new value; returns a function that
// presses the editor's save button (timed by the caller).
async function prepareEdit(page) {
  await showView(page, 'matrix');
  await page.waitForSelector('.matrix-cell[data-from]', { visible: true, timeout: 60000 });
  // The grid redraws itself while it settles, which can detach a cell between lookup and click.
  for (let attempt = 1; ; attempt++) {
    try {
      await page.click('.matrix-cell[data-from]');
      break;
    } catch (error) {
      if (attempt === 5) throw error;
      await new Promise((r) => setTimeout(r, 200));
    }
  }
  const field = '.matrix-editor input[type=number]';
  await page.waitForSelector(field, { timeout: 60000 });
  const current = await page.$eval(field, (el) => el.value);
  await page.focus(field);
  await page.keyboard.down('Control');
  await page.keyboard.press('KeyA');
  await page.keyboard.up('Control');
  await page.keyboard.type(current === '9' ? '8' : '9');
}

const saveEdit = (page) =>
  timedInPage(page, () => [...document.querySelectorAll('.matrix-editor button')].find((b) => b.textContent === 'Guardar').click());

async function checkEditorClosed(page) {
  if (await page.$('.matrix-editor input[type=number]')) throw new Error(`editor did not close: ${await page.$eval('#matrix .status', (el) => el.textContent)}`);
}

async function editCell(page) {
  const results = await repeated(page, async () => {
    await prepareEdit(page);
    await waitIdle(page);
    const result = await saveEdit(page);
    await checkEditorClosed(page);
    return result;
  });
  return describeRuns(results);
}

async function undo(page) {
  const results = await repeated(page, async () => {
    // Something to undo each time: an untimed edit through the real editor first.
    await prepareEdit(page);
    await saveEdit(page);
    await checkEditorClosed(page);
    await waitIdle(page);
    return timedInPage(page, () => [...document.querySelectorAll('#topbar button')].find((b) => b.getAttribute('aria-label') === 'Deshacer').click());
  });
  return describeRuns(results);
}

async function mapCenter(page) {
  await showView(page, 'map');
  const box = await (await page.$('#map canvas.map-canvas')).boundingBox();
  return [box.x + box.width / 2, box.y + box.height / 2];
}

async function pan(page) {
  await waitIdle(page);
  const [cx, cy] = await mapCenter(page);
  await page.mouse.move(cx, cy);
  await waitIdle(page);
  await startSteps(page);
  await page.mouse.down();
  try {
    for (let i = 1; i <= STEPS; i++) {
      await bounded('pointermove', i, async () => {
        await page.mouse.move(cx + i * 6, cy + i * 3);
        await waitSteps(page, 'pointermove', i);
      });
    }
  } finally {
    // The page may still be busy: do not let the release hold the failure back.
    await Promise.race([page.mouse.up().catch(() => {}), new Promise((r) => setTimeout(r, 5000))]);
  }
  return averageSteps(page, 'pointermove', STEPS);
}

async function zoom(page) {
  await waitIdle(page);
  const [cx, cy] = await mapCenter(page);
  await page.mouse.move(cx, cy);
  await waitIdle(page);
  await startSteps(page);
  for (let i = 1; i <= STEPS; i++) {
    await bounded('wheel', i, async () => {
      await page.mouse.wheel({ deltaY: i % 2 ? -120 : 120 });
      await waitSteps(page, 'wheel', i);
    });
  }
  return averageSteps(page, 'wheel', STEPS);
}

async function scrollMatrix(page) {
  await showView(page, 'matrix');
  const box = await (await page.waitForSelector('.matrix-scroll', { timeout: 60000 })).boundingBox();
  await page.mouse.move(box.x + box.width / 2, box.y + box.height / 2);
  await startSteps(page);
  for (let i = 1; i <= STEPS; i++) {
    const sign = i <= STEPS / 2 ? 1 : -1; // down then back up, so the end of the matrix is never reached
    await bounded('scroll', i, async () => {
      await page.mouse.wheel({ deltaY: 300 * sign, deltaX: i % 3 === 0 ? 100 * sign : 0 });
      await waitSteps(page, 'scroll', i);
    });
  }
  return averageSteps(page, 'scroll', STEPS);
}

async function hideShow(page) {
  await showView(page, 'map');
  const toggle = () => timedInPage(page, () => document.querySelector('#characters .character-list input[type=checkbox]').click());
  const hide = [];
  const show = [];
  for (let i = 0; i < 3; i++) {
    await waitIdle(page);
    hide.push(await toggle());
    await waitIdle(page);
    show.push(await toggle());
    if (hide[0].js >= 1000 || show[0].js >= 1000) break;
  }
  return `hide ${describeRuns(hide)}; show ${describeRuns(show)}`;
}

// The stored role with `count` characters, read-only from IndexedDB ('friends' database, 'roles' store).
const storedCount = (page, count) =>
  page.evaluate(
    (count) =>
      new Promise((resolve) => {
        const open = indexedDB.open('friends');
        open.onerror = () => resolve(false);
        open.onsuccess = () => {
          const db = open.result;
          if (!db.objectStoreNames.contains('roles')) return db.close(), resolve(false);
          const request = db.transaction('roles', 'readonly').objectStore('roles').getAll();
          request.onerror = () => (db.close(), resolve(false));
          request.onsuccess = () => (db.close(), resolve(request.result.some((r) => r.characters?.length === count)));
        };
      }),
    count,
  );

async function reloadAndRestore(page, count) {
  const name = await page.evaluate(() => document.querySelector('.role-name').textContent);
  // The (shortened) autosave tick writes the changed roles; wait until the stored role has all its characters.
  const waitStart = performance.now();
  while (!(await storedCount(page, count))) {
    if (performance.now() - waitStart > STEP_TIMEOUT) throw new Error(`no autosave write observed in IndexedDB after ${ms(performance.now() - waitStart)} (cap ${STEP_TIMEOUT} ms)`);
    await new Promise((r) => setTimeout(r, 500));
  }
  const start = performance.now();
  await page.reload({ waitUntil: 'load', timeout: ACTION_TIMEOUT });
  await waitReady(page);
  await waitForCount(page, count);
  const restored = await page.evaluate(() => document.querySelector('.role-name').textContent);
  if (restored !== name) throw new Error(`restored role "${restored}", expected "${name}"`);
  return `${ms(performance.now() - start)} to usable, ${count} characters, role "${name}" (autosave wait ${ms(start - waitStart)})`;
}

// ---- Run ----

async function killTree(pid) {
  spawnSync('taskkill', ['/PID', String(pid), '/T', '/F'], { stdio: 'ignore' });
}

async function runProfile(profile) {
  const tag = profile.name;
  const dir = await mkdtemp(join(tmpdir(), 'friends-bench-'));
  const file = join(dir, 'role.json');
  let browser;
  let pid;
  const problems = [];
  try {
    const role = profile.make();
    const count = role.characters.length;
    try {
      await writeFile(file, JSON.stringify(serializeRole(role)));
    } catch (error) {
      record(tag, 'write temp file', `FAILED: ${error.message}`);
      return;
    }
    browser = await puppeteer.launch({
      executablePath: CHROME,
      headless: true,
      userDataDir: join(dir, 'profile'),
      protocolTimeout: ACTION_TIMEOUT + 60000,
      args: ['--enable-precise-memory-info', '--disable-smooth-scrolling', '--window-size=1400,900', '--no-first-run'],
      defaultViewport: { width: 1400, height: 900 },
    });
    pid = browser.process()?.pid;
    browser.on('disconnected', () => problems.push('browser disconnected'));
    const page = await browser.newPage();
    page.on('error', (e) => problems.push(`page crash: ${e.message}`));
    page.on('pageerror', (e) => problems.push(`pageerror: ${String(e.message).slice(0, 100)}`));
    page.on('console', (m) => m.text().startsWith('@@') && problems.push(m.text().slice(2, 110)));
    page.on('dialog', async (d) => {
      problems.push(`dialog(${d.type()}): ${d.message().slice(0, 90)}`);
      await d.accept().catch(() => {});
    });
    await page.evaluateOnNewDocument(installProbes);
    await page.goto(pathToFileURL(DIST).href, { waitUntil: 'load' });

    if (!(await measure(tag, 'app ready (startup)', async () => (await waitReady(page), 'ready')))) return;
    const loaded = await measure(tag, 'load file (Cargar)', () => loadFile(page, file, count));
    await rm(file, { force: true });
    if (!loaded) return;
    await measure(tag, 'heap after load', () => heapMb(page));
    await measure(tag, 'Generar mapa', () => generateMap(page));
    await measure(tag, 'edit one matrix cell', () => editCell(page));
    await measure(tag, 'Deshacer', () => undo(page));
    await measure(tag, 'pan map (frame time)', () => pan(page));
    await measure(tag, 'zoom map (frame time)', () => zoom(page));
    await measure(tag, 'scroll matrix (frame time)', () => scrollMatrix(page));
    await measure(tag, 'hide + show one character', () => hideShow(page));
    await measure(tag, 'heap after edits', () => heapMb(page));
    await measure(tag, 'reload and restore', () => reloadAndRestore(page, count));
  } catch (error) {
    record(tag, 'run', `FAILED: ${String(error.message).split('\n')[0].slice(0, 160)}`);
  } finally {
    if (problems.some((p) => /^(page|browser|unhandled)/.test(p))) process.exitCode = 1; // a dialog is not a failure
    record(tag, 'errors / dialogs / crashes', problems.length ? [...new Set(problems)].slice(0, 6).join(' | ') : 'none');
    await browser?.close().catch(() => {});
    if (pid) await killTree(pid);
    await rm(dir, { recursive: true, force: true, maxRetries: 10, retryDelay: 500 }).catch(() => {});
  }
}

function printTable() {
  const width = (i) => Math.max(...rows.map((r) => r[i].length), 7);
  const [w0, w1] = [width(0), width(1)];
  console.log(`\n${'profile'.padEnd(w0)}  ${'action'.padEnd(w1)}  result`);
  for (const [p, a, r] of rows) console.log(`${p.padEnd(w0)}  ${a.padEnd(w1)}  ${r}`);
}

async function main() {
  const arg = (name) => {
    const i = process.argv.indexOf(name);
    return i === -1 ? undefined : process.argv[i + 1];
  };
  if ((arg('--target') ?? 'dist') !== 'dist') {
    console.error('Only --target dist is implemented; the exe target is not implemented yet.');
    process.exit(1);
  }
  if (!existsSync(CHROME)) throw new Error(`Chrome not found at ${CHROME}`);
  if (!existsSync(DIST)) {
    const build = spawnSync('npm', ['run', 'build'], { cwd: ROOT, stdio: 'inherit', shell: true });
    if (build.status !== 0) throw new Error('npm run build failed');
  }
  const only = arg('--profile');
  const chosen = only ? PROFILES.filter((p) => p.name === only) : PROFILES;
  if (!chosen.length) throw new Error(`Unknown profile: ${only}. Use one of: ${PROFILES.map((p) => p.name).join(', ')}`);
  for (const profile of chosen) await runProfile(profile);
  printTable();
}

main().catch((error) => {
  console.error(error.message);
  process.exit(1);
});
