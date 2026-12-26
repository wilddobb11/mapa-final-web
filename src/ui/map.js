// The "Relaciones" map tab: canvas drawing of nodes and relation lines, layout generation,
// zoom, dragging, locating and PNG image.

import { buildLinks, computeLayoutAsync } from '../layout/force.js';
import { zoomAt, panBy, fitView, centerOn } from '../map/viewport.js';
import { setPosition, setPositions } from '../model/role.js';
import { pairEdges } from '../model/edges.js';
import { lineOpacity, lineScale } from '../model/fading.js';
import { MAP_PALETTE } from './theme.js';
import { colorOf } from '../model/attributes.js';
import { statusesOf, isDead } from '../model/statusView.js';
import { withLoading, describeFailure, isMemoryFailure } from './loading.js';
import { createAspectBox } from './aspectBox.js';
import { freeArea } from './freeArea.js';
import { openContextMenu } from './contextMenu.js';
import { createFadeControl } from './fadeControl.js';
import { make } from './dom.js';

const NAME_MIN_SCALE = 0.5; // names are hidden below this zoom, except for the selected node
const FIT_MAX_SCALE = 1.5; // keeps a map with very few nodes from being blown up
const FIT_MARGIN = 70;
const CLICK_SLOP = 4; // pixels a press may move and still count as a click
const TOUCH_SLOP = 10; // fingers wobble more than a mouse
export const NODE_RADIUS = 20; // world units; the same for every node, relations are shown by the lines
const MIN_HIT_RADIUS = 10;
const DIM_ALPHA = 0.12;
const EXPORT_MARGIN = 40;
export const EXPORT_MAX_SIDE = 8000;
export const EXPORT_MAX_AREA = 40e6; // pixels
const EXPORT_MIN_NAME_PIXELS = 14; // name size in the exported image
const NAME_SIZE = 13;
const DEAD_FILL = '#808080';
const NO_CATEGORY_ALPHA = 0.15;
const SYMBOL_GAP = 4;
const MAX_LABEL = 100; // longer names (from files) would ruin the export bounds
const MATCH_NAMES_MAX = 50; // up to this many matches show their names at any zoom
const PULSE_MS = 700;
const PULSE_SPREAD = 40; // pixels the ring of a located node travels
const UNCOVER_MARGIN = 24; // pixels left between a character and the sheet
const nameFont = (size) => `${size}px system-ui, sans-serif`;
const LABEL_FONT = '12px system-ui, sans-serif';

// Drawn graph: the characters that have a position, and one edge per related pair.
export function buildModel(role) {
  const nodes = role.characters
    .filter((c) => Object.hasOwn(role.positions, c.id))
    .map((c) => {
      const [x, y] = role.positions[c.id];
      const name = c.name.length > MAX_LABEL ? `${c.name.slice(0, MAX_LABEL - 1)}…` : c.name;
      const node = { id: c.id, name, color: colorOf(role, c), x, y, r: NODE_RADIUS };
      const statuses = statusesOf(role, c.id);
      if (statuses.length) Object.assign(node, { statuses, dead: isDead(role, c.id) });
      return node;
    });
  const byId = new Map(nodes.map((n) => [n.id, n]));
  const edges = pairEdges(role.relations, nodes);
  return { nodes, byId, edges };
}

// Keeps the drawn model for the active role and rebuilds it only when something the map shows can
// have changed: another role or role object, or a new revision (every commit, undo and rename bumps
// it; markSaved, which only clears the unsaved flag, does not).
export function createModelTracker(store, build = buildModel) {
  let source = null;
  let revision = -1;
  let model = null;
  const update = () => {
    const role = store.activeRole();
    const rev = store.revisionOf(role.id);
    if (model && role === source && rev === revision) return false;
    source = role;
    revision = rev;
    model = build(role);
    return true;
  };
  update();
  return {
    get model() {
      return model;
    },
    update,
  };
}

// A line matches the search when its relation does in either direction.
export function edgeMatches(edge, relations) {
  return relations.has(`${edge.a.id}|${edge.b.id}`) || relations.has(`${edge.b.id}|${edge.a.id}`);
}

// Lines split by the search; kept while the model and the result are the same, so redraws stay cheap.
let lastSplit = {};
// Edges split into lit and dimmed by the search; the last result is cached.
export function splitEdges(edges, relations) {
  if (lastSplit.edges === edges && lastSplit.relations === relations) return lastSplit;
  const lit = [];
  const dimmed = [];
  for (const e of edges) (edgeMatches(e, relations) ? lit : dimmed).push(e);
  lastSplit = { edges, relations, lit, dimmed };
  return lastSplit;
}

// The first matching node after `lastId`, in model order, wrapping around.
export function nextMatchNode(nodes, ids, lastId) {
  if (!ids) return null;
  const from = nodes.findIndex((n) => n.id === lastId) + 1;
  for (let i = 0; i < nodes.length; i++) {
    const node = nodes[(from + i) % nodes.length];
    if (ids.has(node.id)) return node;
  }
  return null;
}

// Whether a character can be shown on the map: drawn, unchecked, or not placed yet.
export function locateStatus(model, role, id) {
  if (model.byId.has(id)) return 'ok';
  return role.characters.find((c) => c.id === id)?.visible ? 'unplaced' : 'hidden';
}

// The pairs ("low|high" ids) with a relation that changed or was removed.
export function changedPairs({ relations, removed }) {
  const pairs = new Map(); // key -> [idA, idB]
  for (const key of [...relations, ...removed]) {
    const ids = key.split('|').sort();
    pairs.set(ids.join('|'), ids);
  }
  return pairs;
}

export const pairOf = (edge) => (edge.a.id < edge.b.id ? `${edge.a.id}|${edge.b.id}` : `${edge.b.id}|${edge.a.id}`);

// Changed pairs without a line: `bare` still have a relation (only a type, value 0), `gone` have none.
export function unlinedChanges(relations, pairs, edges) {
  const drawn = new Set(edges.map(pairOf));
  const bare = [];
  const gone = [];
  for (const [key, [a, b]] of pairs) {
    if (drawn.has(key)) continue;
    (relations[`${a}|${b}`] || relations[`${b}|${a}`] ? bare : gone).push([a, b]);
  }
  return { bare, gone };
}

// A wide band under the lines that changed.
function markEdges(ctx, edges, pairs, view, colors) {
  ctx.beginPath();
  for (const e of edges) {
    if (!pairs.has(pairOf(e))) continue;
    ctx.moveTo(e.a.x * view.scale + view.x, e.a.y * view.scale + view.y);
    ctx.lineTo(e.b.x * view.scale + view.x, e.b.y * view.scale + view.y);
  }
  ctx.strokeStyle = colors.change;
  ctx.lineWidth = Math.max(5, 9 * view.scale);
  ctx.stroke();
}

// Pairs that have no relation any more: a faint dotted line.
function strokeGone(ctx, model, pairs, view, colors, isDim) {
  ctx.strokeStyle = colors.change;
  ctx.lineWidth = 2;
  ctx.setLineDash([3, 5]);
  for (const [idA, idB] of pairs) {
    const a = model.byId.get(idA);
    const b = model.byId.get(idB);
    if (!a || !b) continue;
    ctx.globalAlpha = isDim(a, b) ? DIM_ALPHA : 0.7;
    ctx.beginPath();
    ctx.moveTo(a.x * view.scale + view.x, a.y * view.scale + view.y);
    ctx.lineTo(b.x * view.scale + view.x, b.y * view.scale + view.y);
    ctx.stroke();
  }
  ctx.setLineDash([]);
  ctx.globalAlpha = 1;
}

// Strokes edges grouped by value, so thousands of them stay cheap to draw.
export function strokeEdges(ctx, edges, view, colors) {
  const groups = new Map();
  for (const e of edges) {
    let path = groups.get(e.w);
    if (!path) groups.set(e.w, (path = new Path2D()));
    path.moveTo(e.a.x * view.scale + view.x, e.a.y * view.scale + view.y);
    path.lineTo(e.b.x * view.scale + view.x, e.b.y * view.scale + view.y);
  }
  const dash = Math.max(view.scale, 0.6);
  for (const [w, path] of groups) {
    ctx.strokeStyle = w > 0 ? colors.positive : w < 0 ? colors.negative : colors.neutral;
    // Neutral lines follow the zoom too, so they never get thicker than weak weighted ones.
    ctx.lineWidth = w === 0 ? Math.min(1, Math.max(0.6, view.scale)) : Math.max(0.6, (1 + Math.abs(w) * 0.6) * view.scale);
    ctx.setLineDash(w < 0 ? [8 * dash, 6 * dash] : []);
    ctx.stroke(path);
  }
  ctx.setLineDash([]);
}

// The scale of a list of lines, worked out once: the zoom does not change it, nor does dragging a character.
const scales = new WeakMap();
function scaleOf(edges) {
  if (!scales.has(edges)) scales.set(edges, lineScale(edges));
  return scales.get(edges);
}

// What gives the opacity of each line of the relation map, or null when nothing fades. Changed `pairs` stay in full.
export function relationFade(edges, fading, pairs) {
  const scale = fading?.on ? scaleOf(edges) : null;
  if (!scale) return null;
  return (e) => (pairs?.has(pairOf(e)) ? 1 : lineOpacity(e, scale, { amount: fading.amount, byStrength: true }));
}

// Strokes the lines in groups of the same opacity; `faintFirst` leaves those in full on top.
export function strokeByOpacity(ctx, edges, opacityOf, view, colors, faintFirst) {
  const groups = new Map();
  for (const e of edges) {
    const opacity = opacityOf(e);
    if (!groups.has(opacity)) groups.set(opacity, []);
    groups.get(opacity).push(e);
  }
  const order = [...groups];
  if (faintFirst) order.sort(([a], [b]) => a - b);
  for (const [opacity, group] of order) {
    ctx.globalAlpha = opacity;
    strokeEdges(ctx, group, view, colors);
  }
  ctx.globalAlpha = 1;
}

function describe({ v, t }) {
  return t ? `${v} ${t}` : `${v}`;
}

// Label of a line of the selected node: one value, or both directions if they differ.
export function drawEdgeLabel(ctx, edge, selected, view, colors) {
  const fromSelected = edge.a === selected;
  const out = fromSelected ? edge.ab : edge.ba;
  const back = fromSelected ? edge.ba : edge.ab;
  const lines = out.v === back.v && out.t === back.t ? [describe(out)] : [`→ ${describe(out)}`, `← ${describe(back)}`];
  const x = ((edge.a.x + edge.b.x) / 2) * view.scale + view.x;
  const y = ((edge.a.y + edge.b.y) / 2) * view.scale + view.y;
  const width = Math.max(...lines.map((l) => ctx.measureText(l).width)) + 10;
  const height = lines.length * 15 + 4;
  ctx.fillStyle = colors.labelBg;
  ctx.fillRect(x - width / 2, y - height / 2, width, height);
  ctx.strokeStyle = colors.labelBorder;
  ctx.lineWidth = 1;
  ctx.strokeRect(x - width / 2, y - height / 2, width, height);
  ctx.fillStyle = colors.text;
  lines.forEach((line, i) => ctx.fillText(line, x, y - height / 2 + 10 + i * 15));
}

// The name of a node followed by its status symbols; `scale` follows the name size.
function labelParts(ctx, node, scale) {
  const texts = [node.name, ...(node.statuses ?? []).map((s) => s.symbol)];
  const widths = texts.map((t) => ctx.measureText(t).width);
  const width = widths.reduce((sum, w) => sum + w, 0) + SYMBOL_GAP * scale * (texts.length - 1);
  return { texts, widths, width };
}

// Centered at x; each symbol is underlined in the color of its status.
export function drawLabel(ctx, node, x, y, scale, colors) {
  ctx.lineWidth = 3 * scale;
  ctx.lineJoin = 'round';
  ctx.strokeStyle = colors.halo;
  ctx.fillStyle = colors.text;
  if (!node.statuses) {
    ctx.strokeText(node.name, x, y);
    ctx.fillText(node.name, x, y);
    return;
  }
  const { texts, widths, width } = labelParts(ctx, node, scale);
  let left = x - width / 2;
  texts.forEach((text, i) => {
    const center = left + widths[i] / 2;
    const alpha = ctx.globalAlpha;
    if (i > 0 && node.statuses[i - 1].secret) ctx.globalAlpha = alpha * 0.4; // hidden from players
    ctx.strokeText(text, center, y);
    ctx.fillStyle = colors.text;
    ctx.fillText(text, center, y);
    if (i > 0) {
      ctx.fillStyle = node.statuses[i - 1].color;
      ctx.fillRect(left, y + 8 * scale, widths[i], 2 * scale);
    }
    ctx.globalAlpha = alpha;
    left += widths[i] + SYMBOL_GAP * scale;
  });
}

// The circle of a character, with its outline. Without a color (no category in the attribute that colors
// the map) it is almost transparent, with a dashed outline; the dead are gray in any case.
export function drawDisc(ctx, node, x, y, r, colors, { outline = colors.outline, width = 1 } = {}) {
  const none = !node.dead && !node.color;
  const alpha = ctx.globalAlpha;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fillStyle = node.dead ? DEAD_FILL : (node.color ?? colors.neutral);
  if (none) ctx.globalAlpha = alpha * NO_CATEGORY_ALPHA;
  ctx.fill();
  ctx.globalAlpha = alpha;
  ctx.strokeStyle = outline;
  ctx.lineWidth = none ? Math.max(width, 1.5) : width;
  if (none) ctx.setLineDash([4, 3]);
  ctx.stroke();
  ctx.setLineDash([]);
}

// Draws the model in CSS pixels; the caller sets the resolution transform and clears.
// With a search (`matchIds` not null) only the matches are lit, whatever is selected; without one,
// a selected node lights itself, its lines and its neighbours. Far lines fade only without either.
function drawMap(ctx, model, view, options = {}) {
  const { selectedId = null, matchIds = null, matchRelations = null, changes = null, relations = {}, fading = null, allNames = false, nameSize = NAME_SIZE, colors = MAP_PALETTE.light } = options;
  const selected = model.byId.get(selectedId);
  const touchesSelected = (e) => e.a === selected || e.b === selected;
  let near = null;
  let lit = model.edges;
  let dimmed = [];
  if (matchIds) {
    near = new Set(model.nodes.filter((n) => matchIds.has(n.id)));
    ({ lit, dimmed } = splitEdges(model.edges, matchRelations));
  } else if (selected) {
    lit = model.edges.filter(touchesSelected);
    dimmed = model.edges.filter((e) => !touchesSelected(e));
    near = new Set([selected]);
    for (const e of lit) near.add(e.a).add(e.b);
  }

  const pairs = changes && changedPairs(changes);
  ctx.globalAlpha = DIM_ALPHA;
  if (pairs) markEdges(ctx, dimmed, pairs, view, colors);
  strokeEdges(ctx, dimmed, view, colors);
  ctx.globalAlpha = 1;
  if (pairs) markEdges(ctx, lit, pairs, view, colors);
  const fade = near ? null : relationFade(model.edges, fading, pairs);
  if (fade) strokeByOpacity(ctx, lit, fade, view, colors, true);
  else strokeEdges(ctx, lit, view, colors);
  if (pairs) {
    const isDim = (a, b) => near !== null && !(near.has(a) && near.has(b));
    const { bare, gone } = unlinedChanges(relations, pairs, model.edges);
    for (const [idA, idB] of bare) {
      const a = model.byId.get(idA);
      const b = model.byId.get(idB);
      if (!a || !b) continue;
      ctx.globalAlpha = isDim(a, b) ? DIM_ALPHA : 1;
      markEdges(ctx, [{ a, b }], pairs, view, colors);
    }
    ctx.globalAlpha = 1;
    strokeGone(ctx, model, gone, view, colors, isDim);
  }

  ctx.textAlign = 'center';
  ctx.textBaseline = 'middle';
  ctx.font = nameFont(nameSize);
  const nameScale = nameSize / NAME_SIZE;
  const showNames = allNames || view.scale >= NAME_MIN_SCALE;
  for (const n of model.nodes) {
    ctx.globalAlpha = near && !near.has(n) ? DIM_ALPHA : 1;
    const x = n.x * view.scale + view.x;
    const y = n.y * view.scale + view.y;
    const r = n.r * view.scale;
    drawDisc(ctx, n, x, y, r, colors, n === selected ? { outline: colors.selected, width: 3 } : {});
    if (changes?.characters.has(n.id)) {
      ctx.beginPath();
      ctx.arc(x, y, Math.max(r + 7, 9), 0, Math.PI * 2);
      ctx.strokeStyle = colors.change;
      ctx.lineWidth = 3;
      ctx.setLineDash([5, 3]);
      ctx.stroke();
      ctx.setLineDash([]);
    }
    const match = matchIds !== null && near.has(n);
    if (match) {
      ctx.beginPath();
      ctx.arc(x, y, Math.max(r + 4, 6), 0, Math.PI * 2);
      ctx.strokeStyle = colors.selected;
      ctx.lineWidth = 3;
      ctx.stroke();
    }
    if (showNames || n === selected || (match && matchIds.size <= MATCH_NAMES_MAX)) {
      drawLabel(ctx, n, x, y + r + 11 * nameScale, nameScale, colors);
    }
  }
  ctx.globalAlpha = 1;

  if (!selected) return;
  ctx.font = LABEL_FONT;
  for (const e of lit.filter(touchesSelected)) drawEdgeLabel(ctx, e, selected, view, colors);
}

// Builds the tab and returns what the rest of the app can ask of it.
// `sheet` is the character's one (characterSheet.js), which can lie over the right of the map.
export function mountMap(el, store, { loading, search, changes, sheet }) {
  let lastRoleId = store.getState().activeId;
  const tracker = createModelTracker(store);
  let model = tracker.model;
  let view = { x: 0, y: 0, scale: 1 };
  let needsFit = true; // applied on the next draw that has a size
  let selectedId = null;
  let lastMatchId = null; // where Enter in the search box got to
  let pulse = null; // { id, start } while a located node is being pointed out
  let press = null; // the pointer interaction in progress
  let generating = false;
  let seed = 1;
  let frame = 0;

  const button = (label, onClick, title) => {
    const b = make('button', { type: 'button', textContent: label });
    if (title) {
      b.title = title;
      b.setAttribute('aria-label', title);
    }
    b.addEventListener('click', onClick);
    return b;
  };
  const generateButton = button('Generar mapa', () => generate());
  const reseedButton = button('Reorganizar', () => generate(true));
  const fadeControl = createFadeControl('map', () => scheduleDraw());
  const toolbar = make('div', { className: 'map-toolbar' }, generateButton, reseedButton);
  const aspect = createAspectBox(store, fadeControl.el);
  const zoomControls = make(
    'div',
    { className: 'map-zoom' },
    button('+', () => zoomBy(1.25), 'Acercar'),
    button('−', () => zoomBy(0.8), 'Alejar'),
    button('Ajustar', () => fitAgain()),
  );
  function fitAgain() {
    needsFit = true;
    scheduleDraw();
  }
  const canvas = make('canvas', { className: 'map-canvas' });
  canvas.setAttribute('role', 'img');
  canvas.setAttribute('aria-label', 'Mapa de relaciones. La misma información está en la lista de personajes y en la vista Matriz.');
  const hint = make('p', { className: 'map-message' });
  const overlay = make(
    'div',
    { className: 'map-overlay' },
    make('div', { className: 'map-top' }, toolbar, make('div', { className: 'map-float' }, aspect.button)),
    make('div', { className: 'map-middle' }, aspect.el),
    make('div', { className: 'map-bottom' }, zoomControls),
  );
  const stage = make('div', { className: 'map-stage' }, canvas, hint, overlay);
  el.replaceChildren(stage);

  // The part of the map that the sheet leaves in sight.
  const seen = () => [Math.max(0, stage.clientWidth - sheet.covered()), stage.clientHeight];

  function fit() {
    if (!stage.clientWidth || !stage.clientHeight) return;
    const { x, y, size } = freeArea(stage, sheet.covered());
    needsFit = false;
    const positions = Object.fromEntries(model.nodes.map((n) => [n.id, [n.x, n.y]]));
    view = fitView(positions, size, FIT_MARGIN);
    if (view.scale > FIT_MAX_SCALE) view = zoomAt(view, [size[0] / 2, size[1] / 2], FIT_MAX_SCALE / view.scale);
    view = panBy(view, x, y);
  }

  function draw() {
    frame = 0;
    if (needsFit) fit();
    const dpr = window.devicePixelRatio || 1;
    const width = Math.round(stage.clientWidth * dpr);
    const height = Math.round(stage.clientHeight * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    drawMap(ctx, model, view, {
      selectedId,
      matchIds: search.ids(),
      matchRelations: search.relations(),
      changes: changes.of('map'),
      relations: store.activeRole().relations,
      fading: fadeControl.value,
      colors: MAP_PALETTE[document.documentElement.dataset.theme],
    });
    drawPulse(ctx);
  }

  // Two rings that grow out of the located node; keeps drawing until they are done.
  function drawPulse(ctx) {
    const node = pulse && model.byId.get(pulse.id);
    const t = pulse ? (performance.now() - pulse.start) / PULSE_MS : 1;
    if (!node || t >= 1) {
      pulse = null;
      return;
    }
    const phase = (t * 2) % 1;
    ctx.globalAlpha = 1 - phase;
    ctx.beginPath();
    ctx.arc(node.x * view.scale + view.x, node.y * view.scale + view.y, node.r * view.scale + 6 + phase * PULSE_SPREAD, 0, Math.PI * 2);
    ctx.strokeStyle = MAP_PALETTE[document.documentElement.dataset.theme].selected;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.globalAlpha = 1;
    scheduleDraw();
  }

  function scheduleDraw() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function updateHint() {
    hint.hidden = generating || model.nodes.length > 0;
    hint.textContent = store.activeRole().characters.some((c) => c.visible)
      ? 'Pulsa «Generar mapa» para ver el mapa.'
      : 'Añade o muestra personajes para ver el mapa.';
  }

  function setGenerating(on) {
    generating = on;
    generateButton.disabled = on;
    reseedButton.disabled = on;
    updateHint();
  }

  // Lays the map out without blocking; `reseed` gives a different arrangement.
  async function generate(reseed = false) {
    if (generating) return;
    if (reseed) seed++;
    const roleId = store.getState().activeId;
    const { sceneId } = store.activeRole();
    setGenerating(true);
    try {
      await withLoading(loading, { message: 'Generando mapa…', cancellable: true }, async (task) => {
        const role = store.activeRole();
        const { nodes, links } = buildLinks(role);
        const positions = await computeLayoutAsync(
          nodes,
          links,
          { seed },
          { onProgress: (fraction) => task.progress(fraction), signal: task.signal },
        );
        // Nothing is committed if the role or the scene changed meanwhile, and no undo step when an empty map stays empty.
        if (store.getState().activeId !== roleId || role.sceneId !== sceneId) return;
        if (nodes.length === 0 && Object.keys(role.positions).length === 0) return;
        needsFit = true;
        store.commit((r) => setPositions(r, positions));
      });
    } catch (error) {
      if (error?.name === 'AbortError') return; // Cancelar: everything stays as it was
      console.error(error);
      // Memory failures were already reported by withLoading.
      if (!isMemoryFailure(error)) window.alert(describeFailure(error));
    } finally {
      setGenerating(false);
    }
  }

  function zoomBy(factor) {
    view = zoomAt(view, [stage.clientWidth / 2, stage.clientHeight / 2], factor);
    scheduleDraw();
  }

  // Centers the next drawn match, zooming in to at least 1. False when there is none.
  function nextMatch() {
    const node = nextMatchNode(model.nodes, search.ids(), lastMatchId);
    if (!node) return false;
    lastMatchId = node.id;
    el.scrollIntoView({ block: 'nearest' }); // narrow windows stack the map below the list
    center(node);
    return true;
  }

  function center(node) {
    needsFit = false;
    view = centerOn(view, [node.x, node.y], seen());
    scheduleDraw();
  }

  // Moves the map just enough to take a character out from under the sheet.
  function uncover(id) {
    const node = model.byId.get(id);
    if (!node || needsFit || !sheet.covered()) return;
    const x = node.x * view.scale + view.x + node.r * view.scale + UNCOVER_MARGIN;
    if (x <= seen()[0] || x > stage.clientWidth + UNCOVER_MARGIN) return; // in sight, or already out of the map
    needsFit = false;
    view = panBy(view, seen()[0] - x, 0);
    scheduleDraw();
  }

  // Selects, centers and points out a character. Returns 'ok', 'hidden' or 'unplaced'.
  function locate(id) {
    const found = locateStatus(model, store.activeRole(), id);
    if (found !== 'ok') return found;
    selectedId = id;
    el.scrollIntoView({ block: 'nearest' }); // narrow windows stack the map below the list
    pulse = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? null : { id, start: performance.now() };
    center(model.byId.get(id));
    return found;
  }

  const localPoint = (e) => {
    const box = canvas.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top];
  };

  function nodeAt([px, py]) {
    for (let i = model.nodes.length - 1; i >= 0; i--) {
      const n = model.nodes[i];
      const distance = Math.hypot(n.x * view.scale + view.x - px, n.y * view.scale + view.y - py);
      if (distance <= Math.max(MIN_HIT_RADIUS, n.r * view.scale)) return n;
    }
    return null;
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (press || e.button !== 0) return;
    const point = localPoint(e);
    const node = nodeAt(point);
    const slop = e.pointerType === 'touch' ? TOUCH_SLOP : CLICK_SLOP;
    press = { pointerId: e.pointerId, slop, node, start: point, last: point, moved: false, view, origin: node && [node.x, node.y] };
    canvas.setPointerCapture(e.pointerId);
  });

  canvas.addEventListener('pointermove', (e) => {
    const point = localPoint(e);
    if (!press) {
      canvas.style.cursor = nodeAt(point) ? 'pointer' : 'grab';
      return;
    }
    if (e.pointerId !== press.pointerId) return;
    if (!press.moved) {
      if (Math.hypot(point[0] - press.start[0], point[1] - press.start[1]) < press.slop) return;
      press.moved = true;
      canvas.style.cursor = 'grabbing';
    }
    const dx = point[0] - press.last[0];
    const dy = point[1] - press.last[1];
    press.last = point;
    if (press.node) {
      press.node.x += dx / view.scale;
      press.node.y += dy / view.scale;
    } else {
      view = panBy(view, dx, dy);
    }
    scheduleDraw();
  });

  canvas.addEventListener('pointerup', (e) => {
    if (!press || e.pointerId !== press.pointerId) return;
    const { node, moved } = press;
    press = null;
    canvas.style.cursor = 'grab';
    if (!moved) {
      selectedId = node?.id ?? null;
      sheet.follow(selectedId);
      scheduleDraw();
    } else if (node) {
      store.commit((r) => setPosition(r, node.id, [node.x, node.y]));
    }
  });

  // The way to the sheet from the map, also with the list folded.
  canvas.addEventListener('contextmenu', (e) => {
    const node = nodeAt(localPoint(e));
    if (!node) return;
    e.preventDefault();
    openContextMenu({ x: e.clientX, y: e.clientY, items: [{ label: 'Ver ficha', run: () => sheet.show(node.id, { focus: true }) }] });
  });

  // pointercancel, or the capture lost without a pointerup: revert.
  function cancelPress(e) {
    if (!press || e.pointerId !== press.pointerId) return;
    if (press.node) [press.node.x, press.node.y] = press.origin;
    else view = press.view;
    press = null;
    canvas.style.cursor = 'grab';
    scheduleDraw();
  }
  canvas.addEventListener('pointercancel', cancelPress);
  canvas.addEventListener('lostpointercapture', cancelPress);

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
      view = zoomAt(view, localPoint(e), Math.exp(-delta * 0.0015));
      scheduleDraw();
    },
    { passive: false },
  );

  // Area covered by nodes and names drawn at `nameSize`, in world units, margin included.
  function exportBounds(ctx, nameSize) {
    ctx.font = nameFont(nameSize);
    const nameScale = nameSize / NAME_SIZE;
    let minX = Infinity;
    let minY = Infinity;
    let maxX = -Infinity;
    let maxY = -Infinity;
    for (const n of model.nodes) {
      const half = Math.max(n.r, labelParts(ctx, n, nameScale).width / 2 + 2 * nameScale);
      minX = Math.min(minX, n.x - half);
      maxX = Math.max(maxX, n.x + half);
      minY = Math.min(minY, n.y - n.r);
      maxY = Math.max(maxY, n.y + n.r + 20 * nameScale);
    }
    minX -= EXPORT_MARGIN;
    minY -= EXPORT_MARGIN;
    return { minX, minY, width: maxX - minX + EXPORT_MARGIN, height: maxY - minY + EXPORT_MARGIN };
  }

  // The whole map on a new canvas, in the light palette; null when empty.
  function exportCanvas() {
    if (model.nodes.length === 0) return null;
    const out = document.createElement('canvas');
    let ctx = out.getContext('2d');
    // Large maps are scaled down, so their names grow to stay readable. Bigger names widen
    // the bounds and lower the ratio a little, hence the few passes.
    let nameSize = NAME_SIZE;
    let bounds;
    let ratio;
    for (let pass = 0; pass < 5; pass++) {
      bounds = exportBounds(ctx, nameSize);
      const { width, height } = bounds;
      ratio = Math.min(2, EXPORT_MAX_SIDE / Math.max(width, height), Math.sqrt(EXPORT_MAX_AREA / (width * height)));
      const needed = EXPORT_MIN_NAME_PIXELS / ratio;
      if (needed <= nameSize + 0.1) break;
      nameSize = needed;
    }
    out.width = Math.floor(bounds.width * ratio);
    out.height = Math.floor(bounds.height * ratio);
    ctx = out.getContext('2d');
    ctx.fillStyle = '#fff';
    ctx.fillRect(0, 0, out.width, out.height);
    ctx.setTransform(ratio, 0, 0, ratio, 0, 0);
    drawMap(ctx, model, { x: -bounds.minX, y: -bounds.minY, scale: 1 }, { fading: fadeControl.value, allNames: true, nameSize });
    return out;
  }

  // Moves a node press onto the rebuilt model; drops it if the node was deleted or repositioned.
  function rebindPress() {
    const node = model.byId.get(press.node.id);
    if (!node || node.x !== press.origin[0] || node.y !== press.origin[1]) {
      press = null;
      return;
    }
    node.x = press.node.x;
    node.y = press.node.y;
    press.node = node;
  }

  store.subscribe(() => {
    const role = store.activeRole();
    const roleChanged = role.id !== lastRoleId;
    if (roleChanged) {
      lastRoleId = role.id;
      selectedId = null;
      needsFit = true;
      seed = 1; // "Reorganizar" in one role must not change how another is generated
    }
    // Unchanged data (markSaved) keeps the model, and a press in progress with it.
    if (tracker.update()) {
      model = tracker.model;
      // A change can land mid-press (a text field commits on blur when the map is pressed).
      if (roleChanged) press = null;
      else if (press?.node) rebindPress();
    }
    if (selectedId && !model.byId.has(selectedId)) selectedId = null;
    updateHint();
    scheduleDraw();
  });

  // Only a redraw: the model does not depend on the search.
  search.subscribe(() => {
    lastMatchId = null;
    scheduleDraw();
  });

  changes.subscribe(scheduleDraw);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(scheduleDraw).observe(stage);
  // The canvas size in CSS pixels can stay the same when only devicePixelRatio changes (another monitor).
  (function watchPixelRatio() {
    window.matchMedia(`(resolution: ${window.devicePixelRatio}dppx)`).addEventListener(
      'change',
      () => {
        scheduleDraw();
        watchPixelRatio();
      },
      { once: true },
    );
  })();
  updateHint();
  scheduleDraw();

  return { generate, exportCanvas, nextMatch, locate, uncover, redraw: scheduleDraw, zoom: zoomBy, fit: fitAgain };
}
