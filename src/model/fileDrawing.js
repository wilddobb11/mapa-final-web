// The drawings of the file format (version 5). Every mark is written once in `figuras` and every drawing
// once in `dibujos`, which lists its marks; a layer refers to its drawing by index.
import { copyMark, isMark } from './drawing.js';

const isObject = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);
const isIndex = (x, length) => Number.isInteger(x) && x >= 0 && x < length;

const KINDS = { stroke: 'trazo', shape: 'forma', text: 'texto' };

function writeMark({ kind, color, width, points, filled, shape, size, x, y, text, dx, dy, gaps }) {
  return {
    tipo: KINDS[kind],
    color,
    ...(kind === 'stroke' && { ancho: width, puntos: points }),
    ...(kind === 'shape' && { ancho: width, rellena: filled, forma: shape }),
    ...(kind === 'text' && { tamano: size, x, y, texto: text }),
    ...((dx || dy) && { dx, dy }),
    ...(gaps && { huecos: gaps.map((g) => ({ r: g.r, puntos: g.points })) }),
  };
}

// Returns a writer that stores each mark and drawing once, referenced by index, so scenes share them.
export function serializeDrawings() {
  const marks = [];
  const markIndex = new Map(); // mark id -> index
  const drawings = [];
  const drawingIndex = new Map(); // drawing id -> index

  const writeOnce = (list, index, item, make) => {
    if (!index.has(item.id)) {
      index.set(item.id, list.length);
      list.push(make(item));
    }
    return index.get(item.id);
  };
  const mark = (m) => writeOnce(marks, markIndex, m, writeMark);

  return {
    // The field a layer carries; nothing when it was never drawn on.
    layer: ({ drawing }) =>
      drawing ? { dibujo: writeOnce(drawings, drawingIndex, drawing, (d) => ({ fondo: d.fill, figuras: d.marks.map(mark) })) } : {},
    fields: () => ({ figuras: marks, dibujos: drawings }),
  };
}

// Returns a function giving the drawing of a layer of the file, or undefined.
export function parseDrawings(data, fail) {
  const list = (x, what) => (Array.isArray(x) ? x : fail(`${what} no es una lista.`));
  const marks = list(data.figuras, '"figuras"').map((m, i) => {
    const bad = () => fail(`El trazo de dibujo ${i + 1} no es válido.`);
    if (!isObject(m)) bad();
    const kind = Object.keys(KINDS).find((k) => KINDS[k] === m.tipo);
    if (!kind || (m.huecos !== undefined && !(Array.isArray(m.huecos) && m.huecos.every(isObject)))) bad();
    const mark = {
      kind,
      color: m.color,
      width: m.ancho,
      points: m.puntos,
      filled: m.rellena,
      shape: m.forma,
      size: m.tamano,
      x: m.x,
      y: m.y,
      text: m.texto,
      dx: m.dx,
      dy: m.dy,
      gaps: m.huecos?.map((g) => ({ r: g.r, points: g.puntos })),
    };
    if (!isMark(mark)) bad();
    return { id: crypto.randomUUID(), ...copyMark(mark) };
  });
  const drawings = list(data.dibujos, '"dibujos"').map((d, i) => {
    const bad = () => fail(`El dibujo ${i + 1} no es válido.`);
    if (!isObject(d) || !(d.fondo === null || (typeof d.fondo === 'string' && /^#[0-9a-f]{6}$/.test(d.fondo)))) bad();
    const own = list(d.figuras, `El dibujo ${i + 1}`).map((n) => (isIndex(n, marks.length) ? marks[n] : bad()));
    return { id: crypto.randomUUID(), fill: d.fondo, marks: own };
  });

  return ({ dibujo }) => (dibujo === undefined ? undefined : isIndex(dibujo, drawings.length) ? drawings[dibujo] : fail('Una capa del mapa tiene un dibujo que no existe.'));
}
