// Shapes of the places on a physical map, in map units.
export const PIN_RADIUS = 30;
// Side of the grid cell a character takes inside a zone: a node and a small gap.
export const CELL = 50;

export const MAX_COORDINATE = 1e6; // beyond any real map; keeps a broken file from hanging the page
const MAX_CELLS = 10000;
const MAX_SCANNED = 100000; // a thin shape can cover millions of squares and hold almost no cell
const MIN_POLYGON_AREA = 1; // below this a polygon is a line

export const isCoordinate = (n) => Number.isFinite(n) && Math.abs(n) <= MAX_COORDINATE;
const isSize = (n) => isCoordinate(n) && n > 0;

function polygonArea(points) {
  let twice = 0;
  points.forEach(([x, y], i) => {
    const [nx, ny] = points[(i + 1) % points.length];
    twice += x * ny - nx * y;
  });
  return Math.abs(twice) / 2;
}

// A place shape: polygon, rect, circle or pin, with finite and positive measures.
export function isValidShape(shape) {
  switch (shape?.type) {
    case 'polygon':
      return (
        Array.isArray(shape.points) &&
        shape.points.length >= 3 &&
        shape.points.every((p) => Array.isArray(p) && p.length === 2 && p.every(isCoordinate)) &&
        polygonArea(shape.points) >= MIN_POLYGON_AREA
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

// Whether the point is inside the shape.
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

// Bounding box { x, y, w, h } of a shape.
export function bounds(shape) {
  switch (shape.type) {
    case 'polygon': {
      // A loop, not Math.min(...list): a file may bring more points than a call takes arguments.
      let [x, y] = shape.points[0];
      let [right, bottom] = shape.points[0];
      for (const [px, py] of shape.points) {
        if (px < x) x = px;
        if (py < y) y = py;
        if (px > right) right = px;
        if (py > bottom) bottom = py;
      }
      return { x, y, w: right - x, h: bottom - y };
    }
    case 'rect':
      return { x: shape.x, y: shape.y, w: shape.w, h: shape.h };
    case 'circle':
      return { x: shape.x - shape.r, y: shape.y - shape.r, w: 2 * shape.r, h: 2 * shape.r };
    default:
      return { x: shape.x, y: shape.y, w: 0, h: 0 };
  }
}

// Box { x, y, w, h } around a non-empty list of boxes. A loop for the same reason as in `bounds`.
export function enclosing(boxes) {
  let { x, y } = boxes[0];
  let right = x + boxes[0].w;
  let bottom = y + boxes[0].h;
  for (const box of boxes) {
    if (box.x < x) x = box.x;
    if (box.y < y) y = box.y;
    if (box.x + box.w > right) right = box.x + box.w;
    if (box.y + box.h > bottom) bottom = box.y + box.h;
  }
  return { x, y, w: right - x, h: bottom - y };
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
  let scanned = 0;
  const more = () => cells.length < MAX_CELLS && scanned < MAX_SCANNED;
  for (let cy = y + CELL / 2; cy <= y + h && more(); cy += CELL) {
    for (let cx = x + CELL / 2; cx <= x + w && more(); cx += CELL) {
      scanned++;
      if (contains(shape, [cx, cy])) cells.push([cx, cy]);
    }
  }
  return cells;
}

// The cells of a zone that belong to it: not to a place inside it, on a pin, or beyond the map limit.
export function placeCells(places, place) {
  return zoneCells(place.shape).filter((cell) => cell.every(isCoordinate) && placeAt(places, cell) === place);
}

// A point that belongs to this place, for one too thin or too covered to hold a grid cell: the centre of
// its box, or else the first of a finer mesh. The centre when there is none.
export function innerPoint(places, place) {
  const { x, y, w, h } = bounds(place.shape);
  const centre = [x + w / 2, y + h / 2];
  if (place.shape.type === 'pin' || placeAt(places, centre) === place) return centre;
  const steps = 200;
  for (let row = 0; row < steps; row++) {
    for (let column = 0; column < steps; column++) {
      const point = [x + ((column + 0.5) * w) / steps, y + ((row + 0.5) * h) / steps];
      if (placeAt(places, point) === place) return point;
    }
  }
  return centre;
}

// A copy of the shape moved by (dx, dy).
export function moveShape(shape, dx, dy) {
  if (shape.type === 'polygon') return { ...shape, points: shape.points.map(([x, y]) => [x + dx, y + dy]) };
  return { ...shape, x: shape.x + dx, y: shape.y + dy };
}

// The points that reshape: corners of a rectangle, the radius of a circle, vertices of a polygon.
export function handles(shape) {
  if (shape.type === 'polygon') return shape.points;
  if (shape.type === 'circle') return [[shape.x + shape.r, shape.y]];
  if (shape.type !== 'rect') return [];
  const { x, y, w, h } = shape;
  return [[x, y], [x + w, y], [x + w, y + h], [x, y + h]];
}

// The shape with handle `index` dragged to a point; the same shape when that would not be a valid one.
export function resizeShape(shape, index, [px, py]) {
  let next;
  if (shape.type === 'polygon') {
    next = { ...shape, points: shape.points.map((p, i) => (i === index ? [px, py] : p)) };
  } else if (shape.type === 'circle') {
    next = { ...shape, r: Math.hypot(px - shape.x, py - shape.y) };
  } else if (shape.type === 'rect') {
    const [ox, oy] = handles(shape)[(index + 2) % 4]; // the opposite corner stays
    next = { type: 'rect', x: Math.min(px, ox), y: Math.min(py, oy), w: Math.abs(px - ox), h: Math.abs(py - oy) };
  }
  return next && isValidShape(next) ? next : shape;
}

// The smallest place that holds the centre of this one and is bigger than it.
export function parentOf(places, place) {
  const { x, y, w, h } = bounds(place.shape);
  const bigger = places.filter((p) => p !== place && area(p.shape) > area(place.shape));
  return placeAt(bigger, [x + w / 2, y + h / 2]);
}
