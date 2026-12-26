// The part of a map that nothing floats over: where a whole map is fitted.
// `stage` is the element with the map and `covered` the pixels that the character sheet hides at its right.
export function freeArea(stage, covered) {
  const all = stage.getBoundingClientRect();
  // Bottom, or right, edge of the first one on screen, from the corner of the map.
  const edge = (selector, side, from) => Math.max(0, ...[...stage.querySelectorAll(selector)].filter((e) => e.offsetParent).map((e) => e.getBoundingClientRect()[side] - from));
  let left = edge('.toolbox', 'right', all.left);
  let top = edge('.map-lead, .map-float, .map-top > .map-toolbar', 'bottom', all.top);
  // On a narrow map the tools are one more row.
  if (left > all.width / 3) [left, top] = [0, edge('.toolbox', 'bottom', all.top)];
  const zoom = stage.querySelector('.map-zoom');
  const bottom = zoom?.offsetParent ? all.bottom - zoom.getBoundingClientRect().top : 0;
  const width = all.width - covered - left;
  const height = all.height - top - bottom;
  // With almost nothing free, the whole map: the bars cover some of it.
  if (width < 160 || height < 120) return { x: 0, y: 0, size: [Math.max(0, all.width - covered), all.height] };
  return { x: left, y: top, size: [width, height] };
}
