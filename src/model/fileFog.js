// The fog and the hidden marks of the file format (version 4). Every action is written once in `trazos`
// and each layer's fog lists those it is made of, so scenes that add to the same fog repeat little.
import { isFogShape } from './fog.js';

const isObject = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);
const isIndex = (x, length) => Number.isInteger(x) && x >= 0 && x < length;

// Returns a writer that stores each fog action and fog once, referenced by index.
export function serializeFog(role, characterIndex, statusIndex) {
  const actions = [];
  const actionIndex = new Map(); // action id -> index
  const fogs = [];
  const fogIndex = new Map(); // fog id -> index

  const writeAction = (op) => {
    if (!actionIndex.has(op.id)) {
      actionIndex.set(op.id, actions.length);
      actions.push({ cubre: op.cover, forma: op.shape, ...(op.except && { salvo: op.except }) });
    }
    return actionIndex.get(op.id);
  };
  const writeFog = (fog) => {
    if (!fogIndex.has(fog.id)) {
      fogIndex.set(fog.id, fogs.length);
      fogs.push(fog.ops.map(writeAction));
    }
    return fogIndex.get(fog.id);
  };

  const scene = ({ fog, secrets }) => {
    const niebla = {};
    role.maps.forEach((map, i) => {
      // Also that of a layer the scene no longer has: brought back, it must not come back uncovered.
      const layers = Object.entries(fog[map.id] ?? {});
      if (layers.length) niebla[i] = Object.fromEntries(layers.map(([id, of]) => [id, writeFog(of)]));
    });
    const secretos = {};
    for (const [id, { self, statuses = [] }] of Object.entries(secrets)) {
      const estados = statuses.filter((s) => statusIndex.has(s)).map((s) => statusIndex.get(s));
      if (characterIndex.has(id) && (self || estados.length)) {
        secretos[characterIndex.get(id)] = { ...(self && { propio: true }), ...(estados.length && { estados }) };
      }
    }
    // Left out when there is none.
    return { ...(Object.keys(niebla).length && { niebla }), ...(Object.keys(secretos).length && { secretos }) };
  };

  return { scene, fields: () => ({ trazos: actions, nieblas: fogs }) };
}

// Returns a function that reads the fog and marks of one scene, given the maps already read for it.
export function parseFog(role, data, characterIds, statusIds, fail) {
  const list = (x, what) => (Array.isArray(x) ? x : fail(`${what} no es una lista.`));
  const copy = (shape) => {
    if (!isFogShape(shape)) fail('El archivo tiene una forma de niebla no válida.');
    const { type, x, y, w, h, r, points } = shape;
    if (type === 'all') return { type };
    if (type === 'rect') return { type, x, y, w, h };
    if (type === 'circle') return { type, x, y, r };
    const own = points.map(([px, py]) => [px, py]);
    return type === 'stroke' ? { type, r, points: own } : { type, points: own };
  };
  const actions = list(data.trazos, '"trazos"').map((a, i) => {
    if (!isObject(a) || typeof a.cubre !== 'boolean') fail(`El trazo de niebla ${i + 1} no es válido.`);
    const op = { id: crypto.randomUUID(), cover: a.cubre, shape: copy(a.forma) };
    if (a.salvo !== undefined) op.except = list(a.salvo, '"salvo"').map(copy);
    return op;
  });
  const fogs = list(data.nieblas, '"nieblas"').map((indexes, i) => ({
    id: crypto.randomUUID(),
    ops: list(indexes, `La niebla ${i + 1}`).map((n) => (isIndex(n, actions.length) ? actions[n] : fail(`La niebla ${i + 1} no es válida.`))),
  }));

  return (entry, s) => {
    const bad = () => fail(`La escena ${s + 1} tiene niebla o personajes ocultos no válidos.`);
    const { niebla = {}, secretos = {} } = entry;
    if (!isObject(niebla) || !isObject(secretos)) bad();
    const fog = {};
    for (const [key, layers] of Object.entries(niebla)) {
      const map = /^\d+$/.test(key) ? role.maps[key] : undefined;
      if (!map || !isObject(layers)) bad();
      const known = Object.entries(layers).map(([id, n]) => [id, isIndex(n, fogs.length) ? fogs[n] : bad()]);
      if (known.length) fog[map.id] = Object.fromEntries(known);
    }
    const secrets = {};
    for (const [key, marks] of Object.entries(secretos)) {
      const id = /^\d+$/.test(key) ? characterIds[key] : undefined;
      if (id === undefined || !isObject(marks)) bad();
      const states = list(marks.estados ?? [], '"estados"').map((i) => (isIndex(i, statusIds.length) ? statusIds[i] : bad()));
      const own = { ...(marks.propio === true && { self: true }), ...(states.length && { statuses: [...new Set(states)] }) };
      if (Object.keys(own).length) secrets[id] = own;
    }
    return { fog, secrets };
  };
}
