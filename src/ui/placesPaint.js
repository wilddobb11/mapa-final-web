// What the "Mapas" tab paints on a canvas: layers, places, characters, groups, counters and marks. It
// holds no state: the screen and the exported image use it alike.
import { bounds } from '../map/geometry.js';
import { GROUP_RADIUS, markCentre, MARK_RADIUS } from '../model/boardView.js';
import { drawLabel } from './map.js';

export const NAME_FONT = '13px system-ui, sans-serif';
export const COUNTER_HEIGHT = 26;
export const DIM_ALPHA = 0.12; // what a search passes by
const PIN_DOT = 6; // pixels
const PLACE_ALPHA = 0.25;
const DEAD_FILL = '#808080';
const SECRET_ALPHA = 0.5; // what is hidden from players, on the master's map

export const onScreen = (view, x, y) => [x * view.scale + view.x, y * view.scale + view.y];

function tracePlace(ctx, shape, view) {
  ctx.beginPath();
  if (shape.type === 'polygon') {
    shape.points.forEach(([x, y], i) => ctx[i ? 'lineTo' : 'moveTo'](...onScreen(view, x, y)));
    ctx.closePath();
  } else if (shape.type === 'rect') {
    ctx.rect(...onScreen(view, shape.x, shape.y), shape.w * view.scale, shape.h * view.scale);
  } else if (shape.type === 'circle') {
    ctx.arc(...onScreen(view, shape.x, shape.y), shape.r * view.scale, 0, Math.PI * 2);
  } else {
    ctx.arc(...onScreen(view, shape.x, shape.y), PIN_DOT, 0, Math.PI * 2);
  }
}

function drawPlace(ctx, place, view, colors, layerOpacity) {
  const { shape } = place;
  const opacity = place.secret ? layerOpacity * SECRET_ALPHA : layerOpacity;
  tracePlace(ctx, shape, view);
  ctx.fillStyle = place.color;
  ctx.globalAlpha = opacity * (shape.type === 'pin' ? 1 : PLACE_ALPHA);
  ctx.fill();
  ctx.globalAlpha = opacity;
  ctx.strokeStyle = place.color;
  ctx.lineWidth = 2;
  ctx.stroke();
  // A zone is named in its upper part, leaving the middle for the characters.
  const box = bounds(shape);
  const [x, y] = onScreen(view, box.x + box.w / 2, box.y);
  ctx.fillStyle = colors.text;
  ctx.fillText(place.name, x, y + (shape.type === 'pin' ? 18 : 12));
  ctx.globalAlpha = 1;
}

// With a search, `match` says whether this one is among the results.
export function drawNode(ctx, node, view, colors, match) {
  const [x, y] = onScreen(view, node.x, node.y);
  const r = node.r * view.scale;
  const opacity = node.secret ? node.opacity * SECRET_ALPHA : node.opacity;
  ctx.globalAlpha = match === false ? opacity * DIM_ALPHA : opacity;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = node.dead ? DEAD_FILL : node.color;
  ctx.fill();
  ctx.strokeStyle = colors.outline;
  ctx.lineWidth = 1;
  ctx.stroke();
  if (match) {
    ctx.beginPath();
    ctx.arc(x, y, Math.max(r + 4, 6), 0, Math.PI * 2);
    ctx.strokeStyle = colors.selected;
    ctx.lineWidth = 3;
    ctx.stroke();
  }
  drawLabel(ctx, node, x, y + r + 11, 1, colors);
  ctx.globalAlpha = 1;
}

// "Sala (5)", in place of the circles that do not fit.
export function counterBox(ctx, counter, view) {
  const text = counter.label;
  const [x, y] = onScreen(view, counter.x, counter.y);
  const width = ctx.measureText(text).width + 16;
  return { text, x, y, left: x - width / 2, top: y - COUNTER_HEIGHT / 2, width };
}

export function drawCounter(ctx, counter, view, colors, match) {
  const box = counterBox(ctx, counter, view);
  ctx.globalAlpha = match === false ? counter.opacity * DIM_ALPHA : counter.opacity;
  ctx.fillStyle = colors.labelBg;
  ctx.fillRect(box.left, box.top, box.width, COUNTER_HEIGHT);
  ctx.strokeStyle = colors.selected;
  ctx.lineWidth = match ? 4 : 2;
  ctx.strokeRect(box.left, box.top, box.width, COUNTER_HEIGHT);
  ctx.fillStyle = colors.text;
  ctx.fillText(box.text, box.x, box.y);
  ctx.globalAlpha = 1;
}

// A circle standing for several characters, with their number inside and the name below.
export function drawGroup(ctx, group, view, colors, match) {
  const [x, y] = onScreen(view, group.x, group.y);
  const r = GROUP_RADIUS * view.scale;
  ctx.globalAlpha = match === false ? group.opacity * DIM_ALPHA : group.opacity;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = colors.labelBg;
  ctx.fill();
  ctx.strokeStyle = colors.selected;
  ctx.lineWidth = match ? 5 : 2;
  ctx.stroke();
  ctx.fillStyle = colors.text;
  ctx.fillText(String(group.ids.length), x, y);
  drawLabel(ctx, { name: group.label }, x, y + r + 11, 1, colors);
  ctx.globalAlpha = 1;
}

// A pending mission on a place.
export function drawMark(ctx, mark, view) {
  const [x, y] = markCentre(mark, view);
  ctx.globalAlpha = mark.opacity;
  ctx.beginPath();
  ctx.arc(x, y, MARK_RADIUS, 0, Math.PI * 2);
  ctx.fillStyle = '#fff';
  ctx.fill();
  ctx.strokeStyle = '#b00020';
  ctx.lineWidth = 2;
  ctx.stroke();
  ctx.fillStyle = '#b00020';
  ctx.fillText('❗', x, y);
  ctx.globalAlpha = 1;
}

// A dashed ring around what moved or changed status since the scene before.
export function drawChanged(ctx, at, radius, view, colors) {
  const [x, y] = onScreen(view, at.x, at.y);
  ctx.beginPath();
  ctx.arc(x, y, Math.max(radius * view.scale + 7, 9), 0, Math.PI * 2);
  ctx.strokeStyle = colors.change;
  ctx.lineWidth = 3;
  ctx.setLineDash([5, 3]);
  ctx.stroke();
  ctx.setLineDash([]);
}

// Draws the ground of a board: each layer's background color, image, drawing and places. `shapeOf` follows
// a place being dragged, `drawingOver` paints a layer's marks and `fogOver` draws its fog over it and
// everything under it.
export function drawGround(ctx, board, view, colors, images, imageOf, { shapeOf = (place) => place.shape, drawingOver, fogOver } = {}) {
  ctx.font = NAME_FONT;
  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  for (const layer of board.layers) {
    if (layer.drawing?.fill) {
      // A background color has no edges: it covers all that is on screen.
      ctx.save();
      ctx.setTransform(1, 0, 0, 1, 0, 0);
      ctx.globalAlpha = layer.opacity;
      ctx.fillStyle = layer.drawing.fill;
      ctx.fillRect(0, 0, ctx.canvas.width, ctx.canvas.height);
      ctx.restore();
    }
    const image = layer.imageId && imageOf(layer.imageId);
    if (image) {
      const { width, height } = images[layer.imageId];
      ctx.globalAlpha = layer.opacity;
      ctx.drawImage(image, view.x, view.y, width * view.scale, height * view.scale);
      ctx.globalAlpha = 1;
    }
    if (layer.drawing?.marks.length) drawingOver(layer);
    for (const place of layer.places) drawPlace(ctx, { ...place, shape: shapeOf(place) }, view, colors, layer.opacity);
    fogOver?.(layer);
  }
}
