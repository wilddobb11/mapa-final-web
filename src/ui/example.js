// The example role of the first run.

import { createRole, addCharacter, setRelation, setStatus, saveStatusDef } from '../model/role.js';
import { newScene, renameScene, showScene, DEAD_ID } from '../model/timeline.js';
import { addMap, addPlace, contentOf } from '../model/maps.js';
import { addMark } from '../model/drawing.js';
import { placeInto } from '../model/placement.js';
import { addMission } from '../model/missions.js';
import { layoutIfUnplaced } from '../layout/force.js';

// name, color, class, race, trait. Lira, Brom, Sela and Tavi are one party, the other four the rival one.
// The order decides where each one starts in the layout: this one spreads the map wide, not tall.
const CHARACTERS = [
  ['Lira', '#e6261f', 'Barda', 'Elfa', 'Canta para pagar la posada'],
  ['Sela', '#f2c200', 'Clériga', 'Humana', 'Cura primero y pregunta después'],
  ['Morwen', '#6a3fb5', 'Nigromante', 'Humana', 'Busca un grimorio perdido'],
  ['Vex', '#0a5cff', 'Mercenario', 'Tiflin', 'Solo cree en el oro'],
  ['Grum', '#8b5a2b', 'Bárbaro', 'Orco', 'Odia las puertas cerradas'],
  ['Nyx', '#d63a8a', 'Espía', 'Elfa oscura', 'Tiene tres nombres falsos'],
  ['Tavi', '#2e9e44', 'Pícaro', 'Mediano', 'Colecciona llaves ajenas'],
  ['Brom', '#f28c28', 'Guerrero', 'Enano', 'Nunca olvida una deuda'],
];

// from, to, value, type, mutual
const RELATIONS = [
  ['Lira', 'Brom', 8, 'amigos', true],
  ['Lira', 'Sela', 7, 'amigas', true],
  ['Brom', 'Sela', 6, 'aliados', true],
  ['Brom', 'Tavi', 5, 'compañeros', true],
  ['Sela', 'Tavi', 4, 'protege', false],
  ['Tavi', 'Lira', 7, 'admira', false],
  ['Morwen', 'Vex', 7, 'socios', true],
  ['Morwen', 'Grum', 6, 'compinches', true],
  ['Vex', 'Grum', 5, 'compañeros', true],
  ['Vex', 'Nyx', 6, 'aliados', true],
  ['Nyx', 'Morwen', 8, 'sirve', false],
  ['Lira', 'Morwen', -3, 'enemigas', true],
  ['Brom', 'Grum', -3, 'rivales', true],
  ['Tavi', 'Vex', 4, 'negocios', true],
  ['Sela', 'Nyx', 6, 'quiere redimirla', false],
  ['Nyx', 'Tavi', 3, 'enamorada', false],
];

// The places of the example map, and who stands where in the first scene.
const PLACES = [
  ['Taberna', '#a0522d', { type: 'rect', x: 0, y: 0, w: 320, h: 220 }],
  ['Plaza', '#5a7a9a', { type: 'circle', x: 520, y: 130, r: 130 }],
  ['Camino', '#6b8e23', { type: 'polygon', points: [[40, 300], [640, 300], [700, 420], [0, 420]] }],
];
// Drawn by hand on the same layer: the walls of the inn, open at the door, and its label.
const DRAWING = [
  { kind: 'stroke', color: '#808080', width: 8, points: [[125, 236], [-16, 236], [-16, -16], [336, -16], [336, 236], [195, 236]] },
  { kind: 'text', color: '#808080', size: 28, x: 112, y: 268, text: 'Entrada' },
];
const START = { Taberna: ['Lira', 'Sela', 'Brom', 'Tavi'], Plaza: ['Morwen', 'Vex', 'Grum', 'Nyx'] };

// What happens after the first scene: relations that change, who ends up hurt or dead, and who moves.
const LATER_SCENES = [
  {
    name: 'La pelea en la taberna',
    label: 'Día 1, noche',
    relations: [
      ['Brom', 'Grum', -7, 'rivales', true],
      ['Lira', 'Vex', -4, 'desconfía', false],
    ],
    hurt: ['Grum'],
    dead: [],
    moves: { Taberna: ['Grum', 'Vex'] },
  },
  {
    name: 'La emboscada',
    label: 'Día 2, mañana',
    relations: [
      ['Tavi', 'Vex', 0, '', true],
      ['Nyx', 'Morwen', -5, 'traiciona', false],
      ['Lira', 'Nyx', 4, 'agradecida', false],
    ],
    hurt: ['Grum', 'Brom'],
    dead: ['Vex'],
    moves: { Camino: ['Lira', 'Brom', 'Sela', 'Tavi', 'Vex', 'Grum'] },
  },
];

// The role shown on the first run, with its map already laid out.
export function createExampleRole() {
  const role = createRole('Ejemplo');
  const ids = new Map();
  for (const [name, color, job, race, trait] of CHARACTERS) {
    const properties = [
      { key: 'Clase', value: job },
      { key: 'Raza', value: race },
      { key: 'Rasgo', value: trait },
    ];
    ids.set(name, addCharacter(role, { name, color, properties }).id);
  }
  const relate = ([from, to, value, type, mutual]) => setRelation(role, ids.get(from), ids.get(to), { value, type }, mutual);
  RELATIONS.forEach(relate);
  layoutIfUnplaced(role);

  renameScene(role, role.sceneId, { name: 'El encuentro', label: 'Día 1, tarde' });
  // Made before the other scenes, which are copies and so start from it.
  const mapId = addMap(role, 'Posada del Cruce').id;
  const layerId = contentOf(role, mapId).layers[0].id;
  const places = new Map(PLACES.map(([name, color, shape]) => [name, addPlace(role, mapId, layerId, { name, color, shape }).id]));
  for (const mark of DRAWING) addMark(role, mapId, layerId, mark);
  const move = (moves) => {
    for (const [place, names] of Object.entries(moves)) {
      for (const name of names) placeInto(role, ids.get(name), { mapId, layerId, placeId: places.get(place) });
    }
  };
  move(START);
  addMission(role, {
    name: 'La llave del sótano',
    description: 'El tabernero ha perdido la llave del sótano y paga a quien la abra sin romper la puerta.',
    mapId,
    placeId: places.get('Taberna'),
    requirements: [{ key: 'Clase', op: 'equals', value: 'Pícaro' }],
  });
  const first = role.sceneId;
  const hurt = saveStatusDef(role, { name: 'Herido', color: '#e6261f', symbol: '🩹' }).id;
  for (const scene of LATER_SCENES) {
    renameScene(role, newScene(role).id, scene);
    scene.relations.forEach(relate);
    move(scene.moves);
    for (const name of scene.hurt) setStatus(role, ids.get(name), hurt, true);
    for (const name of scene.dead) setStatus(role, ids.get(name), DEAD_ID, true);
  }
  showScene(role, first);
  return role;
}
