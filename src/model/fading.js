// How faint a relation line is drawn when "Atenuar lejanas" is on. Far is measured on each map, between
// its own short and long lines.
import { MAX_FADING } from './settings.js';

const lengthOf = ({ a, b }) => Math.hypot(a.x - b.x, a.y - b.y);

// The lengths at which lines start to count as far and count as far in full: the 10th and the 90th
// percentile. Not the usual length: among a few towns the usual line is the one between towns. Null without lines.
export function lineScale(edges) {
  if (!edges.length) return null;
  const lengths = Float64Array.from(edges, lengthOf).sort();
  const last = lengths.length - 1;
  return { near: lengths[Math.floor(last * 0.1)], far: lengths[Math.ceil(last * 0.9)] };
}

// From 0 (near) to 1 (far). The range is never narrower than `near`, so among similar lengths nothing is far.
export function farness(length, { near, far }) {
  const range = Math.max(far - near, near);
  return range > 0 ? Math.min(1, Math.max(0, (length - near) / range)) : 0;
}

// The opacity of a line, in tenths so that lines are still stroked in few groups. With `byStrength` the
// stronger of its two directions protects it: 10 or -10 never fades.
export function lineOpacity(edge, scale, { amount, byStrength }) {
  const strength = byStrength ? Math.max(Math.abs(edge.ab.v), Math.abs(edge.ba.v)) / 10 : 0;
  const fade = Math.min(amount, MAX_FADING) * farness(lengthOf(edge), scale) * (1 - strength);
  return Math.round((1 - fade) * 10) / 10;
}
