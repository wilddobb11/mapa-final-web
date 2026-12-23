// Shapes of the places on a physical map, in map units.
export const PIN_RADIUS = 30;
// Side of the grid cell a character takes inside a zone: a node and a small gap.
export const CELL = 50;

const MAX_COORDINATE = 1e6; // beyond any real map; keeps a broken file from hanging the page
const MAX_CELLS = 10000;

const isCoordinate = (n) => Number.isFinite(n) && Math.abs(n) <= MAX_COORDINATE;
const isSize = (n) => isCoordinate(n) && n > 0;

function polygonArea(points) {
  let twice = 0;
  points.forEach(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    twice += x * ny - nx * y;
  });
  return Math.abs(twice) / 2;
}

export function isValidShape(shape) {
  switch (shape?.type) {
    case 'polygon':
      return (
        Array.isArray(shape.points) &&
        shape.points.length >= 3 &&
        shape.points.every((p) => Array.isArray(p) && p.length === 2 && p.every(isCoordinate)) &&
        polygonArea(shape.points) > 0
      );
    case 'rect':
      return isCoordinate(shape.x) && isCoordinate(shape.y) && isSize(shape.w) && isSize(shape.h);
    case 'circle':
      return isCoordinate(shape.x) && isCoordinate(shape.y) && isSize(shape.r);
    case 'pin':
      return isCoordinate(shape.x) && isCoordinate(shape.y);
    default:
      return false;
  }
}

function inPolygon(points, x, y) {
  let inside = false;
  for (let i = 0, j = points.length - 1; i < points.length; j = i++) {
    const [ax, ay] = points[i];
    const [bx, by] = points[j];
    if (ay > y !== by > y && x < ((bx - ax) * (y - ay)) / (by - ay) + ax) inside = !inside;
  }
  return inside;
}

export function contains(shape, [x, y]) {
  switch (shape.type) {
    case 'polygon':
      return inPolygon(shape.points, x, y);
    case 'rect':
      return x >= shape.x && x <= shape.x + shape.w && y >= shape.y && y <= shape.y + shape.h;
    case 'circle':
      return Math.hypot(x - shape.x, y - shape.y) <= shape.r;
    default:
      return Math.hypot(x - shape.x, y - shape.y) <= PIN_RADIUS;
  }
}

// A pin is a point: it has no area, so it wins over any zone around it.
export function area(shape) {
  switch (shape.type) {
    case 'polygon':
      return polygonArea(shape.points);
    case 'rect':
      return shape.w * shape.h;
    case 'circle':
      return Math.PI * shape.r * shape.r;
    default:
      return 0;
  }
}

export function bounds(shape) {
  switch (shape.type) {
    case 'polygon': {
      const xs = shape.points.map((p) => p[0]);
      const ys = shape.points.map((p) => p[1]);
      const x = Math.min(...xs);
      const y = Math.min(...ys);
      return { x, y, w: Math.max(...xs) - x, h: Math.max(...ys) - y };
    }
    case 'rect':
      return { x: shape.x, y: shape.y, w: shape.w, h: shape.h };
    case 'circle':
      return { x: shape.x - shape.r, y: shape.y - shape.r, w: 2 * shape.r, h: 2 * shape.r };
    default:
      return { x: shape.x, y: shape.y, w: 0, h: 0 };
  }
}

// The innermost place at a point: the smallest of those that contain it.
export function placeAt(places, point) {
  let best = null;
  for (const place of places) {
    if (contains(place.shape, point) && (!best || area(place.shape) < area(best.shape))) best = place;
  }
  return best;
}

// Centres of the grid cells inside a zone, row by row.
export function zoneCells(shape) {
  if (shape.type === 'pin') return [];
  const { x, y, w, h } = bounds(shape);
  const cells = [];
  for (let cy = y + CELL / 2; cy <= y + h && cells.length < MAX_CELLS; cy += CELL) {
    for (let cx = x + CELL / 2; cx <= x + w && cells.length < MAX_CELLS; cx += CELL) {
      if (contains(shape, [cx, cy])) cells.push([cx, cy]);
    }
  }
  return cells;
}
