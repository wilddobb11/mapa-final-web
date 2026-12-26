// What a physical map shows in the scene on screen.
import { currentScene, DEAD_ID } from './timeline.js';
import { statusesOf, isDead } from './statusView.js';
import { bounds, enclosing, placeAt, placeCells } from '../map/geometry.js';
import { pairEdges } from './edges.js';
import { lineScale } from './fading.js';
import { isCovered } from './fog.js';
import { drawingBounds } from './drawing.js';
import { isSecret } from './placement.js';
import { colorOf } from './attributes.js';
import { missionSite } from './missions.js';

const NODE_RADIUS = 20; // world units, as on the relation map
export const GROUP_RADIUS = 26;
const LABEL_HEIGHT = 20; // the name under a circle
const EXPORT_MARGIN = 40;
const MAX_LABEL = 100;
export const MARK_RADIUS = 14; // screen pixels: the mark of a mission keeps its size at any zoom
const MARK_OFFSET = 18; // screen pixels, along each axis, from the corner it belongs to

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

// The lines between drawn characters that the view asks for: those of the selected one only; else all of
// them, or those of the characters marked to show theirs always.
export function boardEdges(role, nodes, { selectedId = null, showAll = false, always = [] }) {
  if (!selectedId && !showAll && !always.length) return [];
  const edges = pairEdges(role.relations, nodes);
  if (!selectedId && showAll) return edges;
  const wanted = new Set(selectedId ? [selectedId] : always);
  return edges.filter((e) => wanted.has(e.a.id) || wanted.has(e.b.id));
}

// What counts as far on the map: measured on all the lines between the drawn characters, shown or not, so
// that showing those of one more character does not change how the others look.
export const boardScale = (role, nodes) => lineScale(boardEdges(role, nodes, { showAll: true }));

// The rectangle an image of the whole board needs, margin included; null when there is nothing on it.
// `images` gives the size of each background; a node, group, counter or place may carry `half`, half the
// width of its name.
export function exportArea(board, images) {
  const boxes = [];
  for (const layer of board.layers) {
    const image = layer.imageId && images[layer.imageId];
    if (image) boxes.push({ x: 0, y: 0, w: image.width, h: image.height });
    const drawn = drawingBounds(layer.drawing);
    if (drawn) boxes.push(drawn);
    for (const { shape, half } of layer.places) {
      const box = bounds(shape);
      boxes.push(box);
      // The name sits at the top of the place, centred, and may be wider than it.
      if (half) boxes.push({ x: box.x + box.w / 2 - half, y: box.y, w: half * 2, h: LABEL_HEIGHT });
    }
  }
  const circle = ({ x, y, r, half = r }) => boxes.push({ x: x - half, y: y - r, w: half * 2, h: r * 2 + LABEL_HEIGHT });
  board.nodes.forEach(circle);
  board.groups.forEach((g) => circle({ r: GROUP_RADIUS, ...g }));
  board.counters.forEach(({ x, y, half }) => circle({ x, y, r: NODE_RADIUS, half }));
  if (!boxes.length) return null;
  const all = enclosing(boxes);
  const x = all.x - EXPORT_MARGIN;
  const y = all.y - EXPORT_MARGIN;
  const width = all.w + 2 * EXPORT_MARGIN;
  const height = all.h + 2 * EXPORT_MARGIN;
  return { x, y, width, height };
}

// "Sala (5)", or "Sala (5, 2 ocultos)" when the map hides some of those there.
const countLabel = (name, shown, hidden) => `${name} (${shown}${hidden ? `, ${hidden} oculto${hidden === 1 ? '' : 's'}` : ''})`;

// With `players`, only what they may see: nothing under fog or marked "Oculto para jugadores". Else all
// of it, with `secret` on what is marked.
export function buildBoard(role, mapId, { players = false } = {}) {
  const content = currentScene(role).maps[mapId];
  const states = role.mapViews[mapId]?.layers ?? {};
  const opacities = role.mapViews[mapId]?.opacity ?? {};
  const layers = (content?.layers ?? [])
    .filter((layer) => states[layer.id] !== 'hidden')
    .map(({ id, name, imageId, places, drawing }) => ({ id, name, imageId, places, ...(drawing && { drawing }), opacity: opacities[id] ?? 1 }));
  const hidden = new Set(role.mapViews[mapId]?.hidden ?? []);
  const scene = currentScene(role);
  const byLayer = new Map(layers.map((layer) => [layer.id, { layer, zones: new Map(), loose: [], unseen: new Map() }]));
  // The fog of a layer hides what is on it and under it.
  const covered = (layerId, point) => layers.slice(layers.findIndex((l) => l.id === layerId)).some((l) => isCovered(role.fog[mapId]?.[l.id]?.ops ?? [], point));
  const seen = (id, layerId, { x, y }) => !players || (!isSecret(role, id) && !covered(layerId, [x, y]));
  for (const character of role.characters) {
    const spot = scene.spots[character.id];
    if (!spot || spot.mapId !== mapId) continue;
    const on = byLayer.get(spot.layerId);
    if (!on) continue;
    const place = placeAt(on.layer.places, [spot.x, spot.y]);
    if (hidden.has(character.id)) {
      if (place) on.unseen.set(place, (on.unseen.get(place) ?? 0) + 1);
      continue;
    }
    const entry = { character, spot };
    if (!place) on.loose.push(entry);
    else if (on.zones.has(place)) on.zones.get(place).push(entry);
    else on.zones.set(place, [entry]);
  }

  const nodes = [];
  const counters = [];
  for (const { layer, zones, loose, unseen } of byLayer.values()) {
    const drawn = [...loose];
    const visible = ({ character, spot }) => seen(character.id, layer.id, spot);
    for (const [place, entries] of zones) {
      // A zone too small for any cell (pins included) keeps free positions, never a counter.
      // A group standing in the zone takes one of its cells.
      const taken = scene.groups.filter(
        (g) => g.mapId === mapId && g.layerId === layer.id && g.members.some((id) => !hidden.has(id)) && placeAt(layer.places, [g.x, g.y]) === place,
      ).length;
      const cells = entries.length + taken > 1 ? capacity(layer.places, place) : 0;
      if (cells === 0 || entries.length + taken <= cells) {
        drawn.push(...entries);
        continue;
      }
      const { x, y, w, h } = bounds(place.shape);
      const centre = { x: x + w / 2, y: y + h / 2 };
      const ids = (players ? entries.filter(visible) : entries).map((e) => e.character.id);
      if (players && (!ids.length || covered(layer.id, [centre.x, centre.y]))) continue;
      // Players get no name of a hidden place, and never hear of those they do not see.
      const name = players && place.secret ? '' : place.name;
      const label = players ? `${name} (${ids.length})`.trim() : countLabel(name, ids.length, unseen.get(place) ?? 0);
      counters.push({ placeId: place.id, layerId: layer.id, name, label, ...centre, ids, opacity: layer.opacity });
    }
    for (const { character, spot } of players ? drawn.filter(visible) : drawn) {
      const name = character.name.length > MAX_LABEL ? `${character.name.slice(0, MAX_LABEL - 1)}…` : character.name;
      const node = { id: character.id, name, color: colorOf(role, character), x: spot.x, y: spot.y, r: NODE_RADIUS, layerId: layer.id, opacity: layer.opacity };
      if (!players && isSecret(role, character.id)) node.secret = true;
      let statuses = statusesOf(role, character.id);
      let dead = isDead(role, character.id);
      if (players) {
        statuses = statuses.filter((s) => !isSecret(role, character.id, s.id));
        dead &&= !isSecret(role, character.id, DEAD_ID);
      } else statuses = statuses.map((s) => (isSecret(role, character.id, s.id) ? { ...s, secret: true } : s));
      if (statuses.length) Object.assign(node, { statuses, dead });
      nodes.push(node);
    }
  }
  const known = new Set(role.characters.map((c) => c.id));
  const groups = [];
  for (const group of scene.groups) {
    const on = group.mapId === mapId && byLayer.get(group.layerId);
    const members = on ? group.members.filter((id) => known.has(id)) : [];
    const { id, name, x, y, layerId } = group;
    const ids = members.filter((m) => !hidden.has(m) && seen(m, layerId, group));
    if (!ids.length) continue;
    const label = countLabel(name, ids.length, players ? 0 : members.length - ids.length);
    groups.push({ id, name, x, y, layerId, opacity: on.layer.opacity, ids, label });
  }
  const drawnLayers = players ? layers.map((l) => ({ ...l, places: l.places.filter((p) => !p.secret) })) : layers;
  return { layers: drawnLayers, nodes, counters, groups, edges: [] };
}

// Where a mark is drawn: up and to the right of its corner, clear of the handle there and of whoever
// stands on a pin, at any zoom.
export function markCentre({ x, y }, view) {
  const offset = Math.max(MARK_OFFSET, NODE_RADIUS * view.scale + 12);
  return [x * view.scale + view.x + offset, y * view.scale + view.y - offset];
}

// One mark per place of this map with pending missions, anchored at the top right corner of its box (a
// pin's box is its point).
export function missionMarks(role, mapId) {
  const layers = buildBoard(role, mapId).layers;
  const marks = new Map();
  for (const mission of role.missions) {
    if (mission.status !== 'pending' || mission.mapId !== mapId) continue;
    const site = missionSite(role, mission);
    const layer = layers.find((l) => l.id === site.layerId);
    if (!layer) continue;
    const known = marks.get(mission.placeId);
    if (known) {
      known.ids.push(mission.id);
      continue;
    }
    const { shape } = layer.places.find((p) => p.id === mission.placeId);
    const { x, y, w } = bounds(shape);
    marks.set(mission.placeId, { placeId: mission.placeId, layerId: layer.id, ids: [mission.id], x: x + w, y, opacity: layer.opacity });
  }
  return [...marks.values()];
}
