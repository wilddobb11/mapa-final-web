// Builds large, repeatable roles (characters, scenes, maps, fog, drawings) for the benchmarks.

import { addFog, coverAll, makeStroke } from '../src/model/fog.js';
import { addMark, eraseMarks } from '../src/model/drawing.js';
import { createRole, setRelation } from '../src/model/role.js';
import { newScene, showScene } from '../src/model/timeline.js';
import { addMap, addLayer, addImage, setBackground, addPlace, updatePlace, contentOf } from '../src/model/maps.js';

const COLORS = ['#e76f51', '#f4a261', '#e9c46a', '#2a9d8f', '#4a90d9', '#9b72cf', '#d66ba0', '#6a994e'];

// Small seeded random generator, so every run builds the same data.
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

// A campaign with physical maps: every character placed in every scene (moving each time) and one place
// changed per scene, so no two scenes share that map. `imageBytes` is the size of each layer background.
export function createMapCampaign(n, scenes, { maps = 3, layers = 3, places = 30, imageBytes = 0, perCharacter = 20, seed = 1 } = {}) {
  const role = createSparseRole(n, Math.min(perCharacter, n - 1), seed);
  const rand = mulberry32(seed);
  const spot = () => Math.floor(rand() * 4000);
  for (let m = 0; m < maps; m++) {
    const mapId = addMap(role, `Mapa ${m + 1}`).id;
    for (let l = 1; l < layers; l++) addLayer(role, mapId, `Capa ${l + 1}`);
    contentOf(role, mapId).layers.forEach((layer, l) => {
      if (imageBytes) {
        const dataUrl = `data:image/png;base64,${'A'.repeat(Math.ceil(imageBytes / 3) * 4)}`;
        setBackground(role, mapId, layer.id, addImage(role, { dataUrl, width: 4096, height: 4096 }));
      }
      for (let p = l; p < places; p += layers) {
        addPlace(role, mapId, layer.id, { name: `Lugar ${p}`, color: '#aa0000', shape: { type: 'rect', x: spot(), y: spot(), w: 200, h: 200 } });
      }
    });
  }
  const move = (scene) => {
    scene.spots = Object.fromEntries(
      role.characters.map((c, i) => {
        const mapId = role.maps[i % maps].id;
        const { layers: list } = scene.maps[mapId];
        return [c.id, { mapId, layerId: list[i % list.length].id, x: spot(), y: spot() }];
      }),
    );
    showScene(role, scene.id);
  };
  move(role.scenes[0]);
  for (let s = 1; s < scenes; s++) {
    newScene(role);
    const mapId = role.maps[0].id;
    const layer = contentOf(role, mapId).layers[0];
    updatePlace(role, mapId, layer.id, layer.places[s % layer.places.length].id, { name: `Lugar cambiado ${s}` });
    move(role.scenes[s]);
  }
  return role;
}

// The map campaign with fog: every layer covered from the start and explored with brush strokes, a few
// more in each scene, up to `strokes` per layer in the last one.
export function createFogCampaign(n, scenes, { strokes = 1000, seed = 1, ...options } = {}) {
  const role = createMapCampaign(n, scenes, { seed, ...options });
  const rand = mulberry32(seed + 1);
  const stroke = () => {
    let x = rand() * 4000;
    let y = rand() * 4000;
    const points = Array.from({ length: 30 }, () => [(x += rand() * 60 - 25), (y += rand() * 60 - 30)]);
    return makeStroke(points, 60);
  };
  let before = null;
  role.scenes.forEach((scene, s) => {
    showScene(role, scene.id);
    if (before) scene.fog = before;
    showScene(role, scene.id);
    for (const map of role.maps) {
      for (const layer of contentOf(role, map.id).layers) {
        if (s === 0) coverAll(role, map.id, layer.id);
        const add = Math.round((strokes * (s + 1)) / scenes) - Math.round((strokes * s) / scenes);
        for (let i = 0; i < add; i++) addFog(role, map.id, layer.id, false, stroke());
      }
    }
    before = scene.fog;
  });
  showScene(role, role.scenes[0].id);
  return role;
}

// The map campaign with drawings: every layer of every map drawn a little more in each scene, up to
// `marks` in the last one. Mostly brush strokes, some shapes and texts, and one mark in ten partly erased.
export function createDrawCampaign(n, scenes, { marks = 1000, seed = 1, ...options } = {}) {
  const role = createMapCampaign(n, scenes, { seed, ...options });
  const rand = mulberry32(seed + 2);
  const at = () => [Math.round(rand() * 4000), Math.round(rand() * 4000)];
  const draw = (mapId, layerId, i) => {
    let [x, y] = at();
    if (i % 10 === 7) {
      addMark(role, mapId, layerId, { kind: 'shape', color: '#7a5c3a', width: 8, filled: i % 20 === 7, shape: { type: 'rect', x, y, w: 200, h: 150 } });
    } else if (i % 10 === 8) {
      addMark(role, mapId, layerId, { kind: 'text', color: '#333333', size: 28, x, y, text: `Sala ${i}` });
    } else {
      const points = Array.from({ length: 30 }, () => [(x += rand() * 60 - 25), (y += rand() * 60 - 30)]);
      addMark(role, mapId, layerId, { kind: 'stroke', color: '#555555', width: 8, points });
      if (i % 10 === 9) eraseMarks(role, mapId, layerId, { r: 25, points: [points[10].map(Math.round), points[20].map(Math.round)] });
    }
  };
  let before = null;
  role.scenes.forEach((scene, s) => {
    showScene(role, scene.id);
    // A copy of the scene before, drawings included.
    if (before) scene.maps = before;
    for (const map of role.maps) {
      for (const layer of contentOf(role, map.id).layers) {
        for (let i = Math.round((marks * s) / scenes); i < Math.round((marks * (s + 1)) / scenes); i++) draw(map.id, layer.id, i);
      }
    }
    before = scene.maps;
  });
  showScene(role, role.scenes[0].id);
  return role;
}
