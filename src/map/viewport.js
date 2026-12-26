// View transforms of the canvases (zoom, pan, fit, centre) and the visible range of a grid.

// Range [start, end) of fixed-size cells visible in a viewport, plus overscan cells on each side.
export function visibleRange(scroll, viewport, cell, total, overscan = 3) {
  if (total <= 0) return [0, 0];
  const first = Math.floor(Math.max(0, scroll) / cell) - overscan;
  const last = Math.ceil((Math.max(0, scroll) + viewport) / cell) + overscan;
  const end = Math.min(total, Math.max(0, last));
  const start = Math.min(end, Math.max(0, first));
  return [start, end];
}

// Map view transform: screen = world * scale + (view.x, view.y), in CSS pixels from the map's top-left.
const clampScale = (scale) => Math.min(8, Math.max(0.02, scale));

// Scales by factor keeping the world point under the screen point `cursor` fixed.
export function zoomAt(view, [cx, cy], factor) {
  const scale = clampScale(view.scale * factor);
  const k = scale / view.scale;
  return { x: cx - (cx - view.x) * k, y: cy - (cy - view.y) * k, scale };
}

// The view moved by (dx, dy) screen pixels.
export function panBy(view, dx, dy) {
  return { x: view.x + dx, y: view.y + dy, scale: view.scale };
}

// View with the world point in the middle of a width x height area, zoomed in to at least `minScale`.
export function centerOn(view, [wx, wy], [width, height], minScale = 1) {
  const scale = clampScale(Math.max(view.scale, minScale));
  return { x: width / 2 - wx * scale, y: height / 2 - wy * scale, scale };
}

// View that centers all positions (id -> [x, y]) with `margin` screen pixels around them.
export function fitView(positions, [width, height], margin = 60) {
  const points = Object.values(positions);
  if (points.length === 0) return { x: width / 2, y: height / 2, scale: 1 };
  let [minX, minY] = points[0];
  let [maxX, maxY] = points[0];
  for (const [x, y] of points) {
    minX = Math.min(minX, x);
    minY = Math.min(minY, y);
    maxX = Math.max(maxX, x);
    maxY = Math.max(maxY, y);
  }
  // An axis with no extent does not constrain the scale.
  const axisScale = (size, extent) => (extent > 0 ? Math.max(0, size - 2 * margin) / extent : Infinity);
  const fit = Math.min(axisScale(width, maxX - minX), axisScale(height, maxY - minY));
  const scale = clampScale(fit === Infinity ? 1 : fit);
  return {
    x: width / 2 - ((minX + maxX) / 2) * scale,
    y: height / 2 - ((minY + maxY) / 2) * scale,
    scale,
  };
}
