// The map part of the file format (version 3). Maps, contents, images and characters are referred to by
// their index in the file; layers, places and groups keep their ids, so they still match across scenes.
import { normalizeColor } from './role.js';
import { isCoordinate, isValidShape } from '../map/geometry.js';
import { FADED_OPACITY, MIN_OPACITY } from './maps.js';

const IMAGE = /^data:image\/(png|webp);base64,[A-Za-z0-9+/]+={0,2}$/;
const ID = /^[A-Za-z0-9-]{1,64}$/; // keeps names like __proto__ out of the objects keyed by id
const MAX_SIDE = 4096;

const isObject = (x) => typeof x === 'object' && x !== null && !Array.isArray(x);
const isIndex = (x, length) => Number.isInteger(x) && x >= 0 && x < length;
// Nor names every object already has, such as `constructor`.
export const isId = (x) => typeof x === 'string' && ID.test(x) && !(x in {});
const isName = (x) => typeof x === 'string' && x.trim() !== '';

const wholeImage = (id, { dataUrl, width, height }) => ({ datos: dataUrl, ancho: width, alto: height });

// What the file holds for the whole role, and a function giving the map fields of each scene.
export function serializeMaps(role, characterIndex, drawings, imageData = wholeImage) {
  const mapIndex = new Map(role.maps.map((m, i) => [m.id, i]));
  const images = [];
  const imageIndex = new Map();
  const contents = [];
  const contentIndex = new Map();
  const known = (ids) => ids.filter((id) => characterIndex.has(id)).map((id) => characterIndex.get(id));

  const writeImage = (id) => {
    if (id === null) return null;
    if (!imageIndex.has(id)) {
      imageIndex.set(id, images.length);
      images.push(imageData(id, role.images[id]));
    }
    return imageIndex.get(id);
  };
  const writeContent = (content) => {
    if (!contentIndex.has(content.id)) {
      contentIndex.set(content.id, contents.length);
      contents.push({
        capas: content.layers.map((l) => ({
          id: l.id,
          nombre: l.name,
          imagen: writeImage(l.imageId),
          ...drawings.layer(l),
          lugares: l.places.map((p) => ({ id: p.id, nombre: p.name, color: p.color, forma: p.shape, ...(p.secret && { oculto: true }) })),
        })),
        borrados: [...content.deleted],
      });
    }
    return contentIndex.get(content.id);
  };

  const scene = ({ maps, spots, groups }) => ({
    mapas: Object.fromEntries(role.maps.map((m, i) => [i, writeContent(maps[m.id])])),
    ubicaciones: Object.fromEntries(
      Object.entries(spots).map(([id, s]) => [characterIndex.get(id), [mapIndex.get(s.mapId), s.layerId, s.x, s.y]]),
    ),
    grupos: groups.map((g) => ({
      id: g.id,
      nombre: g.name,
      mapa: mapIndex.get(g.mapId),
      capa: g.layerId,
      x: g.x,
      y: g.y,
      miembros: known(g.members),
    })),
  });

  const maps = role.maps.map((m) => {
    const view = role.mapViews[m.id] ?? {};
    return {
      nombre: m.name,
      vista: {
        capaActiva: view.activeLayerId ?? null,
        capas: { ...view.layers },
        opacidad: { ...view.opacity },
        ocultos: known(view.hidden ?? []),
        verTodas: view.showAll ?? false,
        siempre: known(view.always ?? []),
      },
    };
  });

  return { scene, fields: () => ({ imagenes: images, mapas: maps, contenidos: contents }) };
}

// Fills the maps, images and view settings of `role` and returns a function that reads the map fields
// of one scene. `fail` throws the file error.
export function parseMaps(role, data, characterIds, fail, drawingOfLayer) {
  const list = (x, what) => (Array.isArray(x) ? x : fail(`${what} no es una lista.`));
  const characters = (x, what) =>
    list(x, what).map((i) => (isIndex(i, characterIds.length) ? characterIds[i] : fail(`${what} tiene un personaje que no existe.`)));

  // The cloud gives each image its id, to find its file; the exported file does not.
  const imageIds = list(data.imagenes, '"imagenes"').map((image, i) => {
    const { id = crypto.randomUUID(), datos, ancho, alto } = isObject(image) ? image : {};
    const side = (n) => Number.isInteger(n) && n > 0 && n <= MAX_SIDE;
    if (typeof datos !== 'string' || !IMAGE.test(datos) || !side(ancho) || !side(alto) || !isId(id) || Object.hasOwn(role.images, id)) fail(`La imagen ${i + 1} no es válida.`);
    role.images[id] = { dataUrl: datos, width: ancho, height: alto };
    return id;
  });

  const maps = list(data.mapas, '"mapas"').map((m, i) => {
    if (!isObject(m) || !isName(m.nombre)) fail(`El mapa ${i + 1} no tiene nombre.`);
    const map = { id: crypto.randomUUID(), name: m.nombre.trim() };
    const view = m.vista ?? {};
    const what = `La vista del mapa ${i + 1}`;
    if (!isObject(view) || !isObject(view.capas ?? {}) || !isObject(view.opacidad ?? {})) fail(`${what} no es válida.`);
    // Before version 7 a layer could also be "faded", and there was no opacity.
    const states = data.version >= 7 ? ['hidden'] : ['faded', 'hidden'];
    const layers = Object.entries(view.capas ?? {});
    if (!layers.every(([id, state]) => isId(id) && states.includes(state))) fail(`${what} no es válida.`);
    const opacity = data.version >= 7 ? Object.entries(view.opacidad ?? {}) : layers.filter(([, state]) => state === 'faded').map(([id]) => [id, FADED_OPACITY]);
    if (!opacity.every(([id, value]) => isId(id) && typeof value === 'number' && value >= MIN_OPACITY && value <= 1)) fail(`${what} no es válida.`);
    role.mapViews[map.id] = {
      activeLayerId: isId(view.capaActiva) ? view.capaActiva : null,
      layers: Object.fromEntries(layers.filter(([, state]) => state === 'hidden')),
      opacity: Object.fromEntries(opacity),
      hidden: characters(view.ocultos ?? [], what),
      showAll: view.verTodas === true,
      always: characters(view.siempre ?? [], what),
    };
    return map;
  });
  role.maps = maps;

  const parseShape = (shape) => {
    if (!isValidShape(shape)) return null;
    const { type, x, y, w, h, r, points } = shape;
    if (type === 'polygon') return { type, points: points.map(([px, py]) => [px, py]) };
    if (type === 'rect') return { type, x, y, w, h };
    return type === 'circle' ? { type, x, y, r } : { type, x, y };
  };

  const contents = list(data.contenidos, '"contenidos"').map((content, i) => {
    const bad = () => fail(`El contenido de mapa ${i + 1} no es válido.`);
    if (!isObject(content) || !Array.isArray(content.capas) || content.capas.length === 0) bad();
    const seen = new Set();
    const unique = (id) => (isId(id) && !seen.has(id) ? seen.add(id) && id : bad());
    const layers = content.capas.map((l) => {
      if (!isObject(l) || !isName(l.nombre) || !Array.isArray(l.lugares)) bad();
      if (l.imagen !== null && !isIndex(l.imagen, imageIds.length)) bad();
      const places = l.lugares.map((p) => {
        const shape = isObject(p) && parseShape(p.forma);
        if (!shape || !isName(p.nombre)) bad();
        const place = { id: unique(p.id), name: p.nombre.trim(), color: normalizeColor(p.color) ?? '#777777', shape };
        return p.oculto === true ? { ...place, secret: true } : place;
      });
      const drawing = drawingOfLayer?.(l);
      return { id: unique(l.id), name: l.nombre.trim(), imageId: l.imagen === null ? null : imageIds[l.imagen], places, ...(drawing && { drawing }) };
    });
    const deleted = content.borrados ?? [];
    if (!Array.isArray(deleted) || !deleted.every(isId)) bad();
    return { id: crypto.randomUUID(), layers, deleted: [...deleted] };
  });

  return (entry, s) => {
    const bad = () => fail(`La escena ${s + 1} tiene mapas no válidos.`);
    const { mapas, ubicaciones = {}, grupos = [] } = entry;
    if (!isObject(mapas) || Object.keys(mapas).length !== maps.length) bad();
    if (!isObject(ubicaciones) || !Array.isArray(grupos)) bad();
    const sceneMaps = Object.fromEntries(maps.map((m, i) => [m.id, isIndex(mapas[i], contents.length) ? contents[mapas[i]] : bad()]));
    const at = (mapIndex, layerId, x, y) => {
      const map = isIndex(mapIndex, maps.length) ? maps[mapIndex] : bad();
      if (!sceneMaps[map.id].layers.some((l) => l.id === layerId) || !isCoordinate(x) || !isCoordinate(y)) bad();
      return { mapId: map.id, layerId, x, y };
    };
    const placed = new Set();
    const once = (id) => (placed.has(id) ? bad() : placed.add(id) && id);
    const spots = {};
    for (const [key, spot] of Object.entries(ubicaciones)) {
      // characterIds[key] is undefined for anything but a canonical index such as "0" or "12".
      if (!/^\d+$/.test(key) || characterIds[key] === undefined || !Array.isArray(spot)) bad();
      spots[once(characterIds[key])] = at(...spot);
    }
    const groupIds = new Set();
    const groups = grupos.map((g) => {
      if (!isObject(g) || !isName(g.nombre) || !Array.isArray(g.miembros) || g.miembros.length === 0) bad();
      const id = isId(g.id) ? g.id : crypto.randomUUID();
      if (groupIds.has(id)) bad();
      groupIds.add(id);
      return {
        id,
        name: g.nombre.trim(),
        ...at(g.mapa, g.capa, g.x, g.y),
        members: characters(g.miembros, `La escena ${s + 1}`).map(once),
      };
    });
    return { maps: sceneMaps, spots, groups };
  };
}
