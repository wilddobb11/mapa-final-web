// Maps, layers, places and images in the .json file, and damaged ones.
import { describe, it, expect } from 'vitest';
import { serializeRole, parseRole, FileFormatError } from '../src/model/fileFormat.js';
import { createRole, addCharacter } from '../src/model/role.js';
import { newScene } from '../src/model/timeline.js';
import { addMap, contentOf, addLayer, addImage, setBackground, addPlace, removePlace, setMapView } from '../src/model/maps.js';
import { placeCharacter, createGroup } from '../src/model/placement.js';

const PNG = 'data:image/png;base64,iVBORw0KGgo=';
const shape = { type: 'rect', x: 0, y: 0, w: 100, h: 100 };

// Three scenes, two of them sharing the content of the map; one image in use and one not.
function roleWithMaps() {
  const role = createRole('R');
  const ana = addCharacter(role, { name: 'Ana' }).id;
  const beto = addCharacter(role, { name: 'Beto' }).id;
  const mapId = addMap(role, 'Ciudad').id;
  const layerId = contentOf(role, mapId).layers[0].id;
  setBackground(role, mapId, layerId, addImage(role, { dataUrl: PNG, width: 4, height: 2 }));
  addImage(role, { dataUrl: PNG, width: 1, height: 1 });
  addPlace(role, mapId, layerId, { name: 'Taberna', color: '#aa0000', shape });
  placeCharacter(role, ana, { mapId, layerId, x: 500, y: 500 });
  placeCharacter(role, beto, { mapId, layerId, x: 700, y: 700 });
  createGroup(role, 'Guardias', beto);
  setMapView(role, mapId, { activeLayerId: layerId, opacity: { [layerId]: 0.6 }, hidden: [ana], showAll: true, always: [beto] });
  newScene(role);
  newScene(role);
  const cellar = addLayer(role, mapId, 'Sótano');
  const pin = addPlace(role, mapId, cellar.id, { name: 'Pozo', color: '#000000', shape: { type: 'pin', x: 1, y: 1 } });
  removePlace(role, mapId, cellar.id, pin.id);
  return role;
}

describe('layer opacity in the file', () => {
  const withView = (change) => {
    const data = serializeRole(roleWithMaps());
    change(data);
    return data;
  };
  const viewOf = (role) => role.mapViews[role.maps[0].id];
  const layerId = (data) => data.contenidos[0].capas[0].id;

  it('is written beside the hidden layers and read back', () => {
    const data = serializeRole(roleWithMaps());
    expect(data.mapas[0].vista.opacidad).toEqual({ [layerId(data)]: 0.6 });
    expect(viewOf(parseRole(JSON.parse(JSON.stringify(data)))).opacity).toEqual({ [layerId(data)]: 0.6 });
  });

  it('reads a faded layer of an older file at 35 %', () => {
    const data = withView((d) => {
      d.version = 6;
      delete d.mapas[0].vista.opacidad;
      d.mapas[0].vista.capas = { [layerId(d)]: 'faded' };
    });
    const view = viewOf(parseRole(JSON.parse(JSON.stringify(data))));
    expect([view.opacity, view.layers]).toEqual([{ [layerId(data)]: 0.35 }, {}]);
  });

  it.each([['a text', '0.5'], ['too low', 0.05], ['above 1', 2], ['null', null]])('refuses an opacity that is %s', (_, value) => {
    const data = withView((d) => (d.mapas[0].vista.opacidad = { [layerId(d)]: value }));
    expect(() => parseRole(JSON.parse(JSON.stringify(data)))).toThrow(/vista/);
  });

  it('refuses opacities that are not an object, or under a name every object has', () => {
    for (const opacidad of [[0.5], 5, { constructor: 0.5 }]) {
      const data = withView((d) => (d.mapas[0].vista.opacidad = opacidad));
      expect(() => parseRole(JSON.parse(JSON.stringify(data)))).toThrow(/vista/);
    }
  });
});

describe('maps in the file', () => {
  it('writes each content and image in use once', () => {
    const data = serializeRole(roleWithMaps());
    expect(data.version).toBe(8);
    expect(data.contenidos).toHaveLength(2);
    expect(data.imagenes).toEqual([{ datos: PNG, ancho: 4, alto: 2 }]);
    expect(data.escenas[0].mapas).toEqual({ 0: 0 });
    expect(data.escenas[2].mapas).toEqual({ 0: 1 });
  });

  it('round-trips, keeping the ids of layers and places', () => {
    const role = roleWithMaps();
    const data = serializeRole(role);
    const loaded = parseRole(JSON.parse(JSON.stringify(data)));
    expect(serializeRole(loaded)).toEqual(data);
    const mapId = loaded.maps[0].id;
    const [ana, beto] = loaded.characters.map((c) => c.id);
    expect(loaded.scenes[0].maps[mapId]).toBe(loaded.scenes[1].maps[mapId]);
    expect(loaded.scenes[0].spots[ana]).toMatchObject({ mapId, x: 500 });
    expect(loaded.scenes[0].groups[0].members).toEqual([beto]);
    expect(loaded.mapViews[mapId].hidden).toEqual([ana]);
    expect(contentOf(loaded, mapId).layers.map((l) => l.id)).toEqual(contentOf(role, role.maps[0].id).layers.map((l) => l.id));
  });

  it('loads version 2 files with no maps', () => {
    const data = serializeRole(createRole('Viejo'));
    for (const key of ['imagenes', 'mapas', 'contenidos']) delete data[key];
    data.version = 2;
    for (const e of data.escenas) for (const key of ['mapas', 'ubicaciones', 'grupos']) delete e[key];
    const role = parseRole(data);
    expect([role.maps, role.spots, role.groups]).toEqual([[], {}, []]);
  });

  it('rejects broken or hostile map data', () => {
    const data = serializeRole(roleWithMaps());
    const layer = (d) => d.contenidos[0].capas[0];
    const scene = (d) => d.escenas[0];
    const breaks = [
      (d) => (d.imagenes[0].datos = 'data:text/html;base64,AAAA'),
      (d) => (d.imagenes[0].datos = 'data:image/png;base64,<script>'),
      (d) => (d.imagenes[0].ancho = 1e9),
      (d) => (layer(d).imagen = 9),
      (d) => (layer(d).id = '__proto__'),
      (d) => (layer(d).lugares[0].forma = { type: 'polygon', points: [] }),
      (d) => (layer(d).lugares[0].nombre = ' '),
      (d) => (d.contenidos[0].capas = []),
      (d) => (d.contenidos[0].capas.push(structuredClone(layer(d)))),
      (d) => (scene(d).mapas = { 0: 7 }),
      (d) => (scene(d).mapas = {}),
      (d) => (scene(d).ubicaciones = { 0: [0, layer(d).id, null, 1] }),
      (d) => (scene(d).ubicaciones = { 9: [0, layer(d).id, 1, 1] }),
      (d) => (scene(d).ubicaciones = { 0: [0, 'x', 1, 1] }),
      (d) => (scene(d).ubicaciones = { 1: [0, layer(d).id, 1, 1] }), // also in a group
      (d) => (scene(d).grupos[0].miembros = [99]),
      (d) => (d.mapas[0].vista.ocultos = [99]),
      (d) => (d.mapas = 'no'),
    ];
    breaks.forEach((breakIt, i) => {
      const bad = structuredClone(data);
      breakIt(bad);
      expect(() => parseRole(bad), `case ${i}`).toThrow(FileFormatError);
    });
  });
});

describe('files that would break the autosave or a later load', () => {
  const data = () => JSON.parse(JSON.stringify(serializeRole(roleWithMaps())));

  it('rejects a content index that is not one', () => {
    for (const index of ['length', 'map', 'constructor', '__proto__', '0', 0.5, -1]) {
      const bad = data();
      bad.escenas[0].mapas = JSON.parse(`{"0": ${JSON.stringify(index)}}`);
      expect(() => parseRole(bad), String(index)).toThrow(FileFormatError);
    }
  });

  it('rejects a character key that is not canonical', () => {
    const bad = data();
    bad.escenas[0].ubicaciones = { '00': bad.escenas[0].ubicaciones[0] };
    expect(() => parseRole(bad)).toThrow(FileFormatError);
  });

  it('rejects two groups with the same id in a scene', () => {
    const bad = data();
    const [group] = bad.escenas[0].grupos;
    delete bad.escenas[0].ubicaciones[0];
    bad.escenas[0].grupos.push({ ...group, miembros: [0] });
    bad.mapas[0].vista.ocultos = [];
    expect(() => parseRole(bad)).toThrow(FileFormatError);
  });
});

describe('WebP backgrounds', () => {
  it('load like PNG ones', () => {
    const data = JSON.parse(JSON.stringify(serializeRole(roleWithMaps())));
    data.imagenes[0].datos = 'data:image/webp;base64,UklGRg==';
    expect(serializeRole(parseRole(data))).toEqual(data);
  });
});

describe('ids that name things every object has', () => {
  it('are refused', async () => {
    const { createRole } = await import('../src/model/role.js');
    const { addMap } = await import('../src/model/maps.js');
    const { serializeRole, parseRole } = await import('../src/model/fileFormat.js');
    const role = createRole('r');
    addMap(role, 'Ciudad');
    const data = JSON.parse(JSON.stringify(serializeRole(role)));
    data.contenidos[0].capas[0].id = 'constructor';
    expect(() => parseRole(data)).toThrow(/no es válido/);
  });
});
