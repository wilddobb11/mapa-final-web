// Usage: npm run bench            (all profiles, one child process each)
//        npm run bench -- --only "dense 1000"   (one profile, in this process)
// Ends with code 1 if a step failed.
import { spawnSync } from 'node:child_process';
import { fileURLToPath } from 'node:url';
import { createStore } from '../src/model/store.js';
import { removeCharacter, setRelation } from '../src/model/role.js';
import { duplicateScene, showScene } from '../src/model/timeline.js';
import { buildLinks, computeLayout } from '../src/layout/force.js';
import { serializeRole, parseRoleFile } from '../src/model/fileFormat.js';
import { createCampaign, createDenseRole, createDrawCampaign, createFogCampaign, createMapCampaign, createSparseRole, mulberry32 } from './generate.js';

const PROFILES = [
  { name: 'dense 200', make: () => createDenseRole(200) },
  { name: 'dense 500', make: () => createDenseRole(500) },
  { name: 'dense 1000', make: () => createDenseRole(1000) },
  { name: 'sparse 1000 x 20', make: () => createSparseRole(1000, 20) },
  { name: 'sparse 2500 x 20', make: () => createSparseRole(2500, 20) },
  { name: 'sparse 5000 x 20', make: () => createSparseRole(5000, 20) },
  { name: 'campaign 50 all related, 150 scenes', campaign: true, make: () => createCampaign(50, 49, 150) },
  { name: 'campaign 100 x 20, 150 scenes', campaign: true, make: () => createCampaign(100, 20, 150) },
  { name: 'campaign 300 x 20, 150 scenes', campaign: true, make: () => createCampaign(300, 20, 150) },
  { name: 'campaign 1000 x 20, 150 scenes', campaign: true, make: () => createCampaign(1000, 20, 150) },
  ...[0, 2, 10].map((size) => ({
    name: `maps 100 x 150 scenes, 9 images of ${size} MB`,
    maps: true,
    make: () => createMapCampaign(100, 150, { imageBytes: size * 1024 * 1024 }),
  })),
  { name: 'fog 100 x 150 scenes, 1000 strokes per layer', maps: true, make: () => createFogCampaign(100, 150) },
  { name: 'drawings 100 x 150 scenes, 1000 marks per layer', maps: true, make: () => createDrawCampaign(100, 150) },
];
const COMMITS = 60;
const SAMPLE = 20;
const LAYOUT_ITERATIONS = 600;
const MARK = '@@';

const ms = (v) => `${v.toFixed(1)} ms`;
const mb = (bytes) => `${(bytes / 1024 / 1024).toFixed(1)} MB`;
const heap = () => {
  global.gc?.();
  return process.memoryUsage().heapUsed;
};
const emit = (measurement, value) => console.log(`${MARK}${measurement}\t${value}`);

// Runs fn, prints its result, and prints FAILED instead of stopping when it throws.
function measure(label, fn) {
  try {
    emit(label, fn());
  } catch (error) {
    emit(label, `FAILED: ${error.message}`);
  }
}

function timed(fn) {
  const start = performance.now();
  const result = fn();
  return { result, time: performance.now() - start };
}

// Plans `count` edits { a, b, value } that always change the stored value (0 clears the relation).
function planEdits(role, count, seed = 7) {
  const rand = mulberry32(seed);
  const ids = role.characters.map((c) => c.id);
  const keys = Object.keys(role.relations);
  const planned = new Map(); // key -> value after the edits planned so far
  const current = (key) => planned.get(key) ?? role.relations[key]?.v ?? 0;
  const edits = [];
  const add = (key, value) => {
    const [a, b] = key.split('|');
    planned.set(key, value);
    edits.push({ a, b, value });
  };
  const randomValue = () => 1 + Math.floor(rand() * 10);
  const existingKey = () => {
    for (let tries = 0; tries < 1000; tries++) {
      const key = keys[Math.floor(rand() * keys.length)];
      if (current(key) !== 0) return key;
    }
    throw new Error('No relation left to edit.');
  };
  const newKey = () => {
    for (let tries = 0; tries < 1000; tries++) {
      const i = Math.floor(rand() * ids.length);
      const j = Math.floor(rand() * ids.length);
      const key = `${ids[i]}|${ids[j]}`;
      if (i !== j && current(key) === 0) return key;
    }
    return null; // fully dense role: nothing to create
  };
  for (let i = 0; i < count; i++) {
    const kind = i % 3;
    const created = kind === 0 ? newKey() : null;
    if (created) {
      add(created, randomValue());
    } else if (kind === 1) {
      add(existingKey(), 0);
    } else {
      const key = existingKey();
      const v = current(key);
      add(key, v > 0 ? (v % 10) + 1 : -v); // never equal to v
    }
  }
  return edits;
}

// A whole timeline: what it takes to hold, save, load and edit it.
function runCampaign(profile) {
  const before = heap();
  const role = profile.make();
  emit('heap held by the role', mb(heap() - before));
  let text;
  measure('save file (serialize + JSON)', () => {
    const { result, time } = timed(() => JSON.stringify(serializeRole(role)));
    text = result;
    return `${ms(time)}, ${mb(text.length)}`;
  });
  measure('load file (parse)', () => ms(timed(() => parseRoleFile(text)).time));
  // What the autosave handed to IndexedDB before scenes (whole role) and what it hands per scene now.
  measure('copy whole role (before scenes)', () => ms(timed(() => structuredClone(role)).time));
  measure('copy one scene (autosave per scene)', () => ms(timed(() => structuredClone(role.scenes[0])).time));
  measure('duplicate a scene', () => ms(timed(() => duplicateScene(role, role.scenes[70].id)).time));
  measure('first edit in the copy', () => {
    const [a, b] = role.characters.map((c) => c.id);
    return ms(timed(() => setRelation(role, a, b, { value: 7, type: '' })).time);
  });
  measure('switch scene (avg of 20, model only)', () => {
    let total = 0;
    for (let i = 0; i < SAMPLE; i++) total += timed(() => showScene(role, role.scenes[i * 7].id)).time;
    return ms(total / SAMPLE);
  });
  measure('buildLinks of a scene', () => ms(timed(() => buildLinks(role)).time));
  measure('remove a character', () => ms(timed(() => removeCharacter(role, role.characters[5].id)).time));
}

// Physical maps: what it takes to hold, save, load and switch. The autosave is timed in the browser.
function runMaps(profile) {
  const before = heap();
  const role = profile.make();
  emit('heap held by the role', mb(heap() - before));
  let text;
  measure('save file (serialize + JSON)', () => {
    const { result, time } = timed(() => JSON.stringify(serializeRole(role)));
    text = result;
    return `${ms(time)}, ${mb(text.length)}`;
  });
  measure('load file (parse)', () => ms(timed(() => parseRoleFile(text)).time));
  measure('switch scene (avg of 20, model only)', () => {
    let total = 0;
    for (let i = 0; i < SAMPLE; i++) total += timed(() => showScene(role, role.scenes[i * 7].id)).time;
    return ms(total / SAMPLE);
  });
}

function runProfile(profile) {
  if (profile.maps) return runMaps(profile);
  if (profile.campaign) return runCampaign(profile);
  let role;
  measure('generate', () => {
    const { result, time } = timed(profile.make);
    role = result;
    return ms(time);
  });
  if (!role) return;

  // Edits are planned from the seeded PRNG across the whole role: a third create a key, a third
  // clear one, a third change a stored value. Each one really changes the stored value.
  let store;
  let edits;
  let heapBefore;
  let setupError;
  let done = 0;
  try {
    edits = planEdits(role, COMMITS);
    store = createStore({ roles: [role], activeId: role.id });
    heapBefore = heap();
  } catch (error) {
    setupError = error;
  }
  const runEdit = ({ a, b, value }) => store.commit((r) => setRelation(r, a, b, { value, type: '' }));
  const needStore = () => {
    if (setupError) throw setupError;
  };

  measure('commit (avg of 20)', () => {
    needStore();
    let total = 0;
    for (; done < SAMPLE; done++) total += timed(() => runEdit(edits[done])).time;
    return ms(total / SAMPLE);
  });
  measure(`heap delta after ${COMMITS} commits`, () => {
    needStore();
    for (; done < COMMITS; done++) runEdit(edits[done]);
    return mb(heap() - heapBefore);
  });
  measure('undo (avg of 20)', () => {
    needStore();
    let total = 0;
    for (let i = 0; i < SAMPLE; i++) total += timed(() => store.undo()).time;
    return ms(total / SAMPLE);
  });
  store = undefined;

  let graph;
  measure('buildLinks', () => {
    const { result, time } = timed(() => buildLinks(role));
    graph = result;
    return `${ms(time)} (${result.links.length} links)`;
  });
  if (graph) {
    measure(`computeLayout (${LAYOUT_ITERATIONS} it)`, () =>
      ms(timed(() => computeLayout(graph.nodes, graph.links, { iterations: LAYOUT_ITERATIONS })).time),
    );
  }
  measure('serializeRole + JSON.stringify', () => {
    const { result, time } = timed(() => serializeRole(role));
    const text = JSON.stringify(result);
    return `${ms(time)}, ${mb(text.length)} JSON`;
  });
}

// Parent: spawn this script once per profile so a crash in one does not hide the others.
function runAll() {
  const rows = [];
  for (const profile of PROFILES) {
    console.error(`running ${profile.name}...`);
    const child = spawnSync(
      process.execPath,
      ['--expose-gc', '--max-old-space-size=8192', fileURLToPath(import.meta.url), '--only', profile.name],
      { encoding: 'utf8', maxBuffer: 1 << 26, timeout: 20 * 60 * 1000 },
    );
    const seen = [];
    for (const line of (child.stdout ?? '').split('\n')) {
      if (!line.startsWith(MARK)) continue;
      const [measurement, value] = line.slice(MARK.length).split('\t');
      seen.push([measurement, value]);
    }
    for (const [measurement, value] of seen) rows.push([profile.name, measurement, value]);
    if (child.status !== 0) {
      const reason = child.error?.message ?? (child.stderr ?? '').trim().split('\n').find((l) => /error|memory/i.test(l)) ?? `exit ${child.status ?? child.signal}`;
      rows.push([profile.name, 'process', `FAILED: ${reason.slice(0, 120)} (after ${seen.length} measurements)`]);
    }
  }
  const width = (i) => Math.max(...rows.map((r) => r[i].length));
  const [w0, w1] = [width(0), width(1)];
  console.log(`${'profile'.padEnd(w0)}  ${'measurement'.padEnd(w1)}  result`);
  for (const [p, m, v] of rows) console.log(`${p.padEnd(w0)}  ${m.padEnd(w1)}  ${v}`);
  if (rows.some(([, , v]) => v.startsWith('FAILED'))) process.exitCode = 1;
}

const only = process.argv.indexOf('--only');
if (only === -1) {
  runAll();
} else {
  const profile = PROFILES.find((p) => p.name === process.argv[only + 1]);
  if (!profile) throw new Error(`Unknown profile: ${process.argv[only + 1]}`);
  runProfile(profile);
}
