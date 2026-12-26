// "Exportar PNG" of a physical map.
import { boardEdges, boardScale, buildBoard, exportArea, GROUP_RADIUS } from '../model/boardView.js';
import { lineOpacity } from '../model/fading.js';
import { paintDrawing } from './drawPaint.js';
import { EXPORT_MAX_AREA, EXPORT_MAX_SIDE, strokeByOpacity, strokeEdges } from './map.js';
import { NAME_FONT, counterBox, drawCounter, drawGround, drawGroup, drawNode } from './placesPaint.js';
import { MAP_PALETTE } from './theme.js';

// The whole map as an image: visible layers, places and characters, with the lines the view asks for.
// Null when the map is empty. Searching, selecting and "Ver cambios" do not show in it. `imageOf` gives a
// background already decoded and `decode` waits for one that is not; `fading` is "Atenuar lejanas".
export async function exportMapImage({ role, mapId, imageOf, decode, fading }) {
  const board = buildBoard(role, mapId);
  // Backgrounds not drawn yet are decoded first.
  for (const { imageId } of board.layers) {
    if (!imageId || imageOf(imageId)) continue;
    await decode(imageId);
  }
  const out = document.createElement('canvas');
  let ctx = out.getContext('2d');
  ctx.font = NAME_FONT;
  const withName = (item, name) => ({ ...item, half: Math.max(item.r ?? GROUP_RADIUS, ctx.measureText(name).width / 2) });
  const named = {
    layers: board.layers.map((l) => ({ ...l, places: l.places.map((place) => withName({ shape: place.shape, r: 0 }, place.name)) })),
    nodes: board.nodes.map((n) => withName(n, n.name)),
    groups: board.groups.map((g) => withName(g, g.label)),
    counters: board.counters.map((c) => ({ ...c, half: counterBox(ctx, c, { x: 0, y: 0, scale: 1 }).width / 2 })),
  };
  const area = exportArea(named, role.images);
  if (!area) return null;
  const ratio = Math.min(2, EXPORT_MAX_SIDE / Math.max(area.width, area.height), Math.sqrt(EXPORT_MAX_AREA / (area.width * area.height)));
  out.width = Math.floor(area.width * ratio);
  out.height = Math.floor(area.height * ratio);
  ctx = out.getContext('2d');
  ctx.fillStyle = '#fff';
  ctx.fillRect(0, 0, out.width, out.height);
  ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
  const view = { x: -area.x, y: -area.y, scale: 1 };
  const colors = MAP_PALETTE.light;
  // The marks are painted apart, at the size of the image, and laid over their layer.
  const sheet = document.createElement('canvas');
  drawGround(ctx, board, view, colors, role.images, imageOf, {
    drawingOver: (layer) => {
      paintDrawing(sheet, layer.drawing.marks, { x: -area.x * ratio, y: -area.y * ratio, scale: ratio }, [out.width, out.height]);
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = layer.opacity;
      ctx.drawImage(sheet, 0, 0);
      ctx.restore();
    },
  });
  const edges = boardEdges(role, board.nodes, { showAll: role.mapViews[mapId]?.showAll, always: role.mapViews[mapId]?.always });
  const scale = fading.on && edges.length ? boardScale(role, board.nodes) : null;
  if (scale) strokeByOpacity(ctx, edges, (e) => lineOpacity(e, scale, { amount: fading.amount, byStrength: false }), view, colors, true);
  else strokeEdges(ctx, edges, view, colors);
  ctx.font = NAME_FONT;
  for (const group of board.groups) drawGroup(ctx, group, view, colors);
  for (const node of board.nodes) drawNode(ctx, node, view, colors);
  for (const counter of board.counters) drawCounter(ctx, counter, view, colors);
  return out;
}
