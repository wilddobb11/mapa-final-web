// What a physical map shows in the scene on screen.
import { currentScene } from './timeline.js';
import { statusesOf, isDead } from './statusView.js';
import { bounds, placeAt, placeCells } from '../map/geometry.js';

const FADED_OPACITY = 0.35;
const NODE_RADIUS = 20; // world units, as on the relation map
const MAX_LABEL = 100;

// Cells of a place; kept while its layer's list of places is the same one (it is replaced on any change).
const capacities = new WeakMap();
function capacity(places, place) {
  let known = capacities.get(places);
  if (!known) capacities.set(places, (known = new Map()));
  if (!known.has(place.id)) known.set(place.id, placeCells(places, place).length);
  return known.get(place.id);
}

// Every character on a physical map in this scene: by map, then layer, then the order of the list.
export function matchSequence(role) {
  const scene = currentScene(role);
  const at = new Map(Object.entries(scene.spots));
  for (const group of scene.groups) for (const id of group.members) at.set(id, group);
  return role.maps.flatMap(({ id: mapId }) =>
    (scene.maps[mapId]?.layers ?? []).flatMap(({ id: layerId }) =>
      role.characters.filter((c) => at.get(c.id)?.mapId === mapId && at.get(c.id).layerId === layerId).map((c) => ({ id: c.id, mapId, layerId })),
    ),
  );
}

export function buildBoard(role, mapId) {
  const content = currentScene(role).maps[mapId];
  const states = role.mapViews[mapId]?.layers ?? {};
  const layers = (content?.layers ?? [])
    .filter((layer) => states[layer.id] !== 'hidden')
    .map(({ id, name, imageId, places }) => ({ id, name, imageId, places, opacity: states[id] === 'faded' ? FADED_OPACITY : 1 }));
  const hidden = new Set(role.mapViews[mapId]?.hidden ?? []);
  const scene = currentScene(role);
  const byLayer = new Map(layers.map((layer) => [layer.id, { layer, zones: new Map(), loose: [] }]));
  for (const character of role.characters) {
    const spot = scene.spots[character.id];
    if (!spot || spot.mapId !== mapId || hidden.has(character.id)) continue;
    const on = byLayer.get(spot.layerId);
    if (!on) continue;
    const place = placeAt(on.layer.places, [spot.x, spot.y]);
    const entry = { character, spot };
    if (!place) on.loose.push(entry);
    else if (on.zones.has(place)) on.zones.get(place).push(entry);
    else on.zones.set(place, [entry]);
  }

  const nodes = [];
  const counters = [];
  for (const { layer, zones, loose } of byLayer.values()) {
    const drawn = [...loose];
    for (const [place, entries] of zones) {
      // A zone too small for any cell (pins included) keeps free positions, never a counter.
      const cells = entries.length > 1 ? capacity(layer.places, place) : 0;
      if (cells === 0 || entries.length <= cells) {
        drawn.push(...entries);
        continue;
      }
      const { x, y, w, h } = bounds(place.shape);
      const ids = entries.map((e) => e.character.id);
      counters.push({ placeId: place.id, layerId: layer.id, name: place.name, x: x + w / 2, y: y + h / 2, ids, opacity: layer.opacity });
    }
    for (const { character, spot } of drawn) {
      const name = character.name.length > MAX_LABEL ? `${character.name.slice(0, MAX_LABEL - 1)}…` : character.name;
      const node = { id: character.id, name, color: character.color, x: spot.x, y: spot.y, r: NODE_RADIUS, layerId: layer.id, opacity: layer.opacity };
      const statuses = statusesOf(role, character.id);
      if (statuses.length) Object.assign(node, { statuses, dead: isDead(role, character.id) });
      nodes.push(node);
    }
  }
  return { layers, nodes, counters, groups: [], edges: [] };
}
