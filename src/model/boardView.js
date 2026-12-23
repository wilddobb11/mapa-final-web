// What a physical map shows in the scene on screen.
import { currentScene } from './timeline.js';

const FADED_OPACITY = 0.35;

export function buildBoard(role, mapId) {
  const content = currentScene(role).maps[mapId];
  const states = role.mapViews[mapId]?.layers ?? {};
  const layers = (content?.layers ?? [])
    .filter((layer) => states[layer.id] !== 'hidden')
    .map(({ id, name, imageId, places }) => ({ id, name, imageId, places, opacity: states[id] === 'faded' ? FADED_OPACITY : 1 }));
  return { layers, nodes: [], counters: [], groups: [], edges: [] };
}
