import { createRole, setRelation } from '../src/model/role.js';
import { newScene } from '../src/model/timeline.js';

const COLORS = ['#e76f51', '#f4a261', '#e9c46a', '#2a9d8f', '#4a90d9', '#9b72cf', '#d66ba0', '#6a994e'];

export function mulberry32(seed) {
  let s = seed >>> 0;
  return () => {
    s = (s + 0x6d2b79f5) >>> 0;
    let t = s;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// Writes role.characters directly: addCharacter checks names against the whole list on every call.
function createRoleWithCharacters(name, n) {
  const role = createRole(name);
  for (let i = 0; i < n; i++) {
    role.characters.push({
      id: crypto.randomUUID(),
      name: `P${i}`,
      color: COLORS[i % COLORS.length],
      visible: true,
      properties: [],
    });
  }
  return role;
}

// A non-zero value between -10 and 10, negative about a third of the time.
function randomValue(rand) {
  const magnitude = 1 + Math.floor(rand() * 10);
  return rand() < 0.33 ? -magnitude : magnitude;
}

// Every ordered pair has a relation: n * (n - 1) in total.
export function createDenseRole(n, seed = 1) {
  const role = createRoleWithCharacters(`Dense ${n}`, n);
  const rand = mulberry32(seed);
  const ids = role.characters.map((c) => c.id);
  for (let i = 0; i < n; i++) {
    for (let j = 0; j < n; j++) {
      if (i !== j) role.relations[`${ids[i]}|${ids[j]}`] = { v: randomValue(rand), t: '' };
    }
  }
  return role;
}

// About perCharacter outgoing relations per character, to random other characters.
export function createSparseRole(n, perCharacter, seed = 1) {
  const role = createRoleWithCharacters(`Sparse ${n}`, n);
  const rand = mulberry32(seed);
  const ids = role.characters.map((c) => c.id);
  for (let i = 0; i < n; i++) {
    for (let k = 0; k < perCharacter; k++) {
      let j = Math.floor(rand() * (n - 1));
      if (j >= i) j++; // skip self
      role.relations[`${ids[i]}|${ids[j]}`] = { v: randomValue(rand), t: '' };
    }
  }
  return role;
}

// A timeline where every scene changes one relation, so no two scenes share a table (the worst case
// for size). perCharacter >= n - 1 relates every pair.
export function createCampaign(n, perCharacter, scenes, seed = 1) {
  const role = perCharacter >= n - 1 ? createDenseRole(n, seed) : createSparseRole(n, perCharacter, seed);
  const ids = role.characters.map((c) => c.id);
  for (let s = 1; s < scenes; s++) {
    newScene(role);
    const a = s % n;
    const b = (a + 1) % n;
    const value = role.relations[`${ids[a]}|${ids[b]}`]?.v === 5 ? 6 : 5;
    setRelation(role, ids[a], ids[b], { value, type: '' });
  }
  return role;
}
