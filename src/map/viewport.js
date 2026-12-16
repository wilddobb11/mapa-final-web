// Range [start, end) of fixed-size cells visible in a viewport, plus overscan cells on each side.
export function visibleRange(scroll, viewport, cell, total, overscan = 3) {
  if (total <= 0) return [0, 0];
  const first = Math.floor(Math.max(0, scroll) / cell) - overscan;
  const last = Math.ceil((Math.max(0, scroll) + viewport) / cell) + overscan;
  const end = Math.min(total, Math.max(0, last));
  const start = Math.min(end, Math.max(0, first));
  return [start, end];
}
