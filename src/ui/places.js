// The "Mapas" tab: the physical maps of the role, drawn for the scene on screen.
import { centerOn, fitView, panBy, zoomAt } from '../map/viewport.js';
import { bounds } from '../map/geometry.js';
import { addMap, addLayer, renameMap, deleteMap, activeLayerOf, contentOf } from '../model/maps.js';
import { createPlaceTools } from './placeTools.js';
import { createFogTools } from './fogTools.js';
import { createDrawTools } from './drawTools.js';
import { paintDrawing } from './drawPaint.js';
import { drawingBounds } from '../model/drawing.js';
import { createFogCache } from './fogPaint.js';
import { createPlayerBar } from './playerView.js';
import { fogOf } from '../model/fog.js';
import { openPlaceList } from './placeList.js';
import { openMissionCard, openMissionList } from './missions.js';
import { GROUP_RADIUS, boardEdges, buildBoard, exportArea, matchSequence, missionMarks, markCentre, MARK_RADIUS } from '../model/boardView.js';
import { openGroup } from './groups.js';
import { applyToLater } from './applyDialog.js';
import { RoleError } from '../model/role.js';
import { createLayersPanel } from './layersPanel.js';
import { openContextMenu } from './contextMenu.js';
import { openHidden, openOccupants, openPutIn, removeFromMap, reveal } from './characterDialogs.js';
import { standingOn, addToGroup, createGroup, locationOf, moveGroup, placeCharacter } from '../model/placement.js';
import { EXPORT_MAX_AREA, EXPORT_MAX_SIDE, drawEdgeLabel, drawLabel, edgeMatches, nextMatchNode, strokeEdges } from './map.js';
import { MAP_PALETTE } from './theme.js';

const FIT_MARGIN = 60;
const CLICK_SLOP = 4; // pixels a press may move and still count as a click
const PAN_STEP = 40; // pixels per arrow press; five times that with Shift
const ARROWS = { ArrowLeft: [-1, 0], ArrowRight: [1, 0], ArrowUp: [0, -1], ArrowDown: [0, 1] };
const TOUCH_SLOP = 10;
const FIT_MAX_SCALE = 1.5;
const START_VIEW = { x: 40, y: 40, scale: 1 };
const PIN_DOT = 6; // pixels
const PLACE_ALPHA = 0.25;
const NAME_FONT = '13px system-ui, sans-serif';
const DEAD_FILL = '#808080';
const MIN_HIT_RADIUS = 10; // pixels
const COUNTER_HEIGHT = 26;
const DIM_ALPHA = 0.12;
const EDGE_LABEL_FONT = '12px system-ui, sans-serif';
const PULSE_MS = 700;
const PULSE_SPREAD = 40; // pixels the ring of a located character travels
const FOG_ALPHA = 0.55; // for the master, who sees what is under it
const SECRET_ALPHA = 0.5; // what is hidden from players, on the master's map

function make(tag, props = {}, ...children) {
  const node = document.createElement(tag);
  Object.assign(node, props);
  node.append(...children);
  return node;
}

function button(label, onClick, title) {
  const b = make('button', { type: 'button', textContent: label });
  if (title) {
    b.title = title;
    b.setAttribute('aria-label', title);
  }
  b.addEventListener('click', onClick);
  return b;
}

const onScreen = (view, x, y) => [x * view.scale + view.x, y * view.scale + view.y];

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
function drawNode(ctx, node, view, colors, match) {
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
function counterBox(ctx, counter, view) {
  const text = counter.label;
  const [x, y] = onScreen(view, counter.x, counter.y);
  const width = ctx.measureText(text).width + 16;
  return { text, x, y, left: x - width / 2, top: y - COUNTER_HEIGHT / 2, width };
}

function drawCounter(ctx, counter, view, colors, match) {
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
function drawGroup(ctx, group, view, colors, match) {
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
function drawMark(ctx, mark, view) {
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
function drawChanged(ctx, at, radius, view, colors) {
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
function drawGround(ctx, board, view, colors, images, imageOf, { shapeOf = (place) => place.shape, drawingOver, fogOver } = {}) {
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

// Builds the tab: state (map on screen, view per map, mode "places", "fog" or "draw"), the canvas,
// and the tools of the other ui modules. Returns what main.js and the menus call.
export function mountPlaces(el, store, { loading, search, changes }) {
  let roleId = store.getState().activeId;
  let mapId = null;
  let gone = null; // { id, shown }: the map that went away and the one shown instead, so that redo returns to it
  const views = new Map(); // mapId -> view transform; a map without one is fitted on the next draw
  let press = null;
  let awaitingRemoval = false; // "Borrar lugar" was pressed: the focus goes to the map once the place is gone
  let frame = 0;
  let moving = null; // the character or group being dragged on the map: { id, x, y }
  let selectedId = null; // the character whose lines are asked for with "Ver relaciones"
  let lastMatchId = null; // where Enter in the search box got to
  let pulse = null; // { id, start } while a located character is being pointed out
  const images = new Map(); // imageId -> Image, decoded once
  const fogs = createFogCache();
  const drawings = createFogCache(paintDrawing);
  let fogMapId = null; // the map whose fog is cached
  let mode = 'places'; // which bar is up: 'places' (with the relations one), 'fog' or 'draw'
  let players = false; // the player view is up; never saved

  // The decoded image, or null while it loads; images never change under an id.
  function imageOf(id) {
    let image = images.get(id);
    if (!image) {
      image = new Image();
      image.addEventListener('load', scheduleDraw);
      image.src = store.activeRole().images[id].dataUrl;
      images.set(id, image);
    }
    return image.complete && image.naturalWidth ? image : null;
  }

  const select = make('select', {});
  select.setAttribute('aria-label', 'Mapa activo');
  select.addEventListener('change', () => showMap(select.value));
  function showMap(id) {
    mapId = id;
    selectedId = null;
    render();
  }

  function run(fn) {
    try {
      store.commit(fn, { ifChanged: true });
    } catch (error) {
      if (!(error instanceof RoleError)) throw error;
      window.alert(error.message);
    }
  }

  const mapOf = (id) => store.activeRole().maps.find((m) => m.id === id);
  const current = () => mapOf(mapId);
  select.className = 'map-select';

  // What the "Mapas" and "Ver" menus do. The focus is on the menu's title when one of them runs.
  const opener = () => document.activeElement;
  function newMap() {
    const name = window.prompt('Nombre del nuevo mapa:', `Mapa ${store.activeRole().maps.length + 1}`);
    if (name === null || !name.trim()) return;
    let added;
    run((role) => (added = addMap(role, name)));
    if (added) mapId = added.id;
    render();
  }
  function newLayer() {
    const name = window.prompt('Nombre de la capa:', `Capa ${contentOf(store.activeRole(), mapId).layers.length + 1}`);
    if (name === null || !name.trim()) return;
    let layer;
    run((role) => (layer = addLayer(role, mapId, name)));
    if (!layer) return;
    store.setMapView(mapId, { activeLayerId: layer.id });
    panel.show({ from: canvas, focus: true });
  }
  function renameOne(id) {
    const map = mapOf(id);
    const name = window.prompt('Nuevo nombre del mapa:', map.name);
    if (name === null || !name.trim() || name.trim() === map.name) return;
    run((role) => renameMap(role, map.id, name));
  }
  function deleteOne(id) {
    const map = mapOf(id);
    const placed = standingOn(store.activeRole(), map.id);
    const warning = placed === 0 ? '' : placed === 1 ? ' 1 personaje quedará sin colocar.' : ` ${placed} personajes quedarán sin colocar.`;
    if (!window.confirm(`¿Borrar el mapa "${map.name}" de todas las escenas?${warning}`)) return;
    run((role) => deleteMap(role, map.id));
  }
  const zoomControls = make(
    'div',
    { className: 'map-zoom' },
    button('+', () => zoomBy(1.25), 'Acercar'),
    button('−', () => zoomBy(0.8), 'Alejar'),
    button('Ajustar', () => fitAgain()),
  );
  function fitAgain() {
    views.delete(mapId);
    scheduleDraw();
  }

  const canvas = make('canvas', { className: 'map-canvas' });
  canvas.setAttribute('role', 'application');
  canvas.tabIndex = 0;
  const hint = make('p', { className: 'map-message', textContent: 'Crea un mapa: clic derecho aquí o menú «Mapas».' });
  const stage = make('div', { className: 'map-stage' }, canvas, hint, zoomControls);

  const tools = createPlaceTools({
    store,
    mapId: () => mapId,
    view: () => views.get(mapId) ?? START_VIEW,
    center: () => [stage.clientWidth / 2, stage.clientHeight / 2],
    redraw: () => scheduleDraw(),
    onChange: () => showTools(),
    shown: () => layerShown(),
  });
  // Whether the layer being worked on is on screen.
  const layerShown = () => viewOf().layers?.[activeLayerOf(store.activeRole(), mapId).id] !== 'hidden';
  const toolButtons = tools.buttons.map(({ name, label, use }) => {
    const b = button(label, () => {
      if (name !== 'select' && !layerShown()) {
        return window.alert('La capa de trabajo está oculta. Muéstrala en «Mapas» › «Capas» o elige otra.');
      }
      use();
      canvas.focus();
    });
    b.dataset.tool = name;
    return b;
  });
  function listPlaces() {
    toPlaces();
    openPlaceList(store, {
      mapId,
      opener: opener(),
      centre: centreOf,
      onSelect: (layerId, placeId) => {
        store.setMapView(mapId, { activeLayerId: layerId });
        tools.select(placeId);
        canvas.focus();
      },
    });
  }
  const editButton = button('Editar lugar', () => tools.edit());
  const removeButton = button('Borrar lugar', () => tools.remove());
  removeButton.className = 'danger';
  // The button hides with the place it deletes; the focus stays on the map.
  removeButton.addEventListener('click', () => (awaitingRemoval = true));
  const placeBar = make('div', { className: 'map-toolbar' }, ...toolButtons);
  const viewOf = () => store.activeRole().mapViews[mapId] ?? {};
  const alwaysCheck = make('input', { type: 'checkbox' });
  alwaysCheck.addEventListener('change', () => {
    const always = (viewOf().always ?? []).filter((id) => id !== selectedId);
    store.setMapView(mapId, { always: alwaysCheck.checked ? [...always, selectedId] : always });
  });
  const selectedName = make('strong', {});
  const selectedBar = make('span', { className: 'selected-bar' }, 'Relaciones de ', selectedName, make('label', { className: 'check-row' }, alwaysCheck, 'Mostrar siempre sus relaciones'));
  const applyPlaceButton = button('Aplicar lugar a las siguientes', () => {
    const place = tools.selected();
    if (place) applyToLater(store, { mapId, layerId: activeLayerOf(store.activeRole(), mapId).id, placeId: place.id });
  });
  // Floats over the map, so that selecting something never moves it.
  const contextBar = make('div', { className: 'map-context' }, editButton, removeButton, applyPlaceButton, selectedBar);
  stage.append(contextBar);

  function showContextBar() {
    const character = store.activeRole().characters.find((c) => c.id === selectedId);
    const nothing = mode === 'places' ? !character && !tools.selected() : mode !== 'draw' || draw_.removeButton.hidden;
    contextBar.hidden = !mapId || nothing;
    selectedBar.hidden = !character;
    selectedName.textContent = character?.name ?? '';
    alwaysCheck.checked = Boolean(character && viewOf().always?.includes(selectedId));
  }

  function showLinesOf(id) {
    selectedId = id;
    showContextBar();
    scheduleDraw();
  }

  const fog = createFogTools({
    store,
    mapId: () => mapId,
    view: () => views.get(mapId) ?? START_VIEW,
    center: () => [stage.clientWidth / 2, stage.clientHeight / 2],
    redraw: () => scheduleDraw(),
    onChange: () => showTools(),
    shown: () => layerShown(),
    players: () => players,
    focusMap: () => canvas.focus({ preventScroll: true }),
  });
  const fogButton = button('Niebla', () => {
    mode = mode === 'fog' ? 'places' : 'fog';
    fog.reset();
    tools.hide();
    selectedId = null;
    placeControls();
    fogButton.focus();
    render();
  });
  const draw_ = createDrawTools({
    store,
    mapId: () => mapId,
    view: () => views.get(mapId) ?? START_VIEW,
    center: () => [stage.clientWidth / 2, stage.clientHeight / 2],
    redraw: () => scheduleDraw(),
    onChange: () => showTools(),
    shown: () => layerShown(),
    focusMap: () => canvas.focus({ preventScroll: true }),
    leave: () => stopDrawing(),
  });
  contextBar.append(draw_.removeButton);
  const drawButton = button('Dibujar', () => {
    mode = 'draw';
    draw_.reset();
    tools.hide();
    selectedId = null;
    placeControls();
    render();
    canvas.focus({ preventScroll: true });
  });
  function stopDrawing({ focus = true } = {}) {
    if (mode !== 'draw') return;
    mode = 'places';
    press = null;
    draw_.reset();
    placeControls();
    render();
    if (focus) drawButton.focus();
  }
  // Back to places from the fog or drawing tools, for what only makes sense there.
  function toPlaces() {
    if (mode === 'places') return;
    mode = 'places';
    press = null;
    fog.reset();
    draw_.reset();
    placeControls();
    render();
  }
  const panel = createLayersPanel(store, {
    loading,
    mapId: () => mapId,
    showMap,
    newMap,
    renameMap: renameOne,
    deleteMap: deleteOne,
    onToggle: () => layersButton.setAttribute('aria-pressed', String(panel.isOpen())),
    home: () => layersButton,
  });
  const layersButton = button('Capas', () => panel.toggle(layersButton));
  layersButton.setAttribute('aria-pressed', String(panel.isOpen()));
  const playerButton = button('Vista de jugadores', () => enterPlayers());
  const missionButton = button('Misiones', () => openMissionList(store, { opener: missionButton }));
  // They float over the map: in any of the bars they would wrap them and move the map.
  const floating = make('div', { className: 'map-float' }, missionButton, layersButton, playerButton);
  stage.append(floating);
  // The map selector, and "Niebla" while it is on, stay at hand in whichever bar is up.
  function placeControls() {
    if (mode === 'fog') fog.bar.prepend(select, fogButton);
    else if (mode === 'draw') draw_.bar.prepend(select);
    else {
      placeBar.prepend(select);
      placeBar.append(fogButton, drawButton);
    }
  }
  placeControls();
  const playerBar = createPlayerBar(store, {
    mapId: () => mapId,
    showMap: (id) => {
      mapId = id;
      render();
    },
    zoom: (factor) => zoomBy(factor),
    fit: () => fitAgain(),
    redraw: () => scheduleDraw(),
    leave: () => leavePlayers(),
  });

  let fogBefore = false;
  // Player view: hides fogged and secret things; undo cannot go back past this point.
  function enterPlayers() {
    if (!mapId || document.querySelector('dialog[open]')) return;
    players = true; // before anything draws
    fogBefore = mode === 'fog'; // the drawing mode is left for good
    mode = 'fog';
    draw_.reset();
    press = null;
    moving = null;
    pulse = null;
    selectedId = null;
    lastMatchId = null;
    fog.reset();
    tools.hide();
    playerBar.reset();
    placeControls();
    document.body.classList.add('players');
    panel.setPlayers(true);
    store.restrictUndo(true); // draws the bars again
    // Now, not on the next frame: nothing unfiltered is ever painted in this view.
    cancelAnimationFrame(frame);
    draw();
    canvas.focus(); // never "Salir": a held Enter would leave at once
  }

  function leavePlayers() {
    players = false;
    mode = fogBefore ? 'fog' : 'places';
    fog.reset();
    placeControls();
    document.body.classList.remove('players');
    panel.setPlayers(false);
    store.restrictUndo(false);
    render();
    playerButton.focus();
  }
  document.addEventListener('keydown', (e) => {
    // An Esc nothing else used leaves the view. Wherever the focus is, a shape or a tool goes first, and
    // a key held down never goes on to leave.
    if (!players || e.key !== 'Escape' || e.defaultPrevented || e.repeat || document.querySelector('dialog[open]')) return;
    if (fog.key(e)) e.preventDefault();
    else leavePlayers();
  });
  // The same Esc leaves the drawing mode, once nothing is in progress.
  document.addEventListener('keydown', (e) => {
    if (mode !== 'draw' || el.hidden || e.key !== 'Escape' || e.defaultPrevented || e.repeat || document.querySelector('dialog[open]')) return;
    e.preventDefault();
    if (!draw_.key(e)) stopDrawing();
  });
  // Whichever tools the canvas works with now.
  const active = () => ({ places: tools, fog, draw: draw_ })[mode];

  const status = make('p', { className: 'map-status' });
  status.setAttribute('role', 'status');
  el.replaceChildren(playerBar.el, placeBar, fog.bar, draw_.bar, status, make('div', { className: 'map-row-area' }, stage, panel.el));

  function showTools() {
    fogButton.setAttribute('aria-pressed', String(mode === 'fog'));
    playerButton.disabled = !mapId;
    // Missions whose map was deleted are still listed.
    missionButton.hidden = mode !== 'places';
    missionButton.disabled = !mapId && !store.activeRole().missions.length;
    playerBar.el.hidden = !players;
    if (players) playerBar.sync();
    placeBar.hidden = mode !== 'places';
    fog.bar.hidden = mode !== 'fog' || !mapId;
    draw_.bar.hidden = mode !== 'draw' || !mapId;
    const key = mapId ? `${store.activeRole().id}|${store.activeRole().sceneId}|${mapId}|${activeLayerOf(store.activeRole(), mapId).id}` : '';
    fog.sync(key);
    draw_.sync(key);
    for (const b of toolButtons) {
      b.setAttribute('aria-pressed', String(mapId !== null && b.dataset.tool === tools.tool));
      b.disabled = !mapId;
    }
    const place = tools.selected();
    editButton.hidden = !place;
    removeButton.hidden = !place;
    applyPlaceButton.hidden = !place;
    showContextBar();
    if (awaitingRemoval && !place) {
      awaitingRemoval = false;
      canvas.focus({ preventScroll: true });
    }
    status.textContent = mapId ? active().hint : '';
    canvas.style.cursor = active().tool === (mode === 'places' ? 'select' : 'move') ? 'grab' : 'crosshair';
  }

  // View that shows everything in the map.
  function fit(board, size) {
    const corners = board.layers.flatMap((layer) => {
      const boxes = layer.places.map(({ shape }) => bounds(shape));
      const drawn = drawingBounds(layer.drawing);
      if (drawn) boxes.push(drawn);
      // A background sits at the origin at its own size.
      const image = layer.imageId && store.activeRole().images[layer.imageId];
      if (image) boxes.push({ x: 0, y: 0, w: image.width, h: image.height });
      return boxes.flatMap(({ x, y, w, h }) => [[x, y], [x + w, y + h]]);
    });
    for (const { x, y } of [...board.nodes, ...board.groups, ...board.counters]) {
      corners.push([x - GROUP_RADIUS, y - GROUP_RADIUS], [x + GROUP_RADIUS, y + GROUP_RADIUS]);
    }
    if (corners.length === 0) return START_VIEW;
    const view = fitView(Object.fromEntries(corners.map((c, i) => [i, c])), size, FIT_MARGIN);
    return view.scale > FIT_MAX_SCALE ? zoomAt(view, [size[0] / 2, size[1] / 2], FIT_MAX_SCALE / view.scale) : view;
  }

  // Where a character goes when no place is chosen.
  function centreOf(id) {
    const size = [stage.clientWidth || 800, stage.clientHeight || 600];
    const view = views.get(id) ?? fit(buildBoard(store.activeRole(), id), size);
    return [(size[0] / 2 - view.x) / view.scale, (size[1] / 2 - view.y) / view.scale];
  }

  const putIn = (id, returnFocus = canvas) => openPutIn(store, { id, mapId, centre: centreOf, returnFocus });

  // Redraws the whole map: layers in order with their places, drawings, fog and characters.
  function draw() {
    frame = 0;
    const size = [stage.clientWidth, stage.clientHeight];
    if (!size[0] || !size[1]) return; // the tab is not on screen
    const dpr = window.devicePixelRatio || 1;
    const width = Math.round(size[0] * dpr);
    const height = Math.round(size[1] * dpr);
    if (canvas.width !== width || canvas.height !== height) {
      canvas.width = width;
      canvas.height = height;
    }
    const ctx = canvas.getContext('2d');
    ctx.setTransform(1, 0, 0, 1, 0, 0);
    ctx.clearRect(0, 0, width, height);
    if (!mapId) return;
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
    const board = buildBoard(store.activeRole(), mapId, { players });
    // A map fitted while it was empty is fitted again once it has something, unless the user moved it.
    if (!views.has(mapId) || views.get(mapId) === START_VIEW) views.set(mapId, fit(board, size));
    const view = views.get(mapId);
    const colors = MAP_PALETTE[document.documentElement.dataset.theme];
    if (fogMapId !== mapId) {
      fogs.clear();
      drawings.clear();
      fogMapId = mapId;
    }
    const lay = (mask, alpha) => {
      ctx.globalAlpha = alpha;
      ctx.drawImage(mask.canvas, mask.x, mask.y, mask.width, mask.height);
      ctx.globalAlpha = 1;
    };
    drawGround(ctx, board, view, colors, store.activeRole().images, imageOf, {
      shapeOf: (place) => tools.shapeOf(place),
      drawingOver: (layer) => lay(drawings.mask(layer.id, mode === 'draw' ? draw_.marksOf(layer) : layer.drawing.marks, view, size, '', dpr), layer.opacity),
      fogOver: (layer) => {
        const ops = fogOf(store.activeRole(), mapId, layer.id)?.ops;
        if (ops) lay(fogs.mask(layer.id, ops, view, size, colors.fog, dpr), players ? 1 : FOG_ALPHA);
      },
    });
    // Characters go over every layer's ground, so an upper background never covers them.
    const dragged = (item) => (moving?.id === item.id ? { ...item, x: moving.x, y: moving.y } : item);
    const nodes = board.nodes.map(dragged);
    const { showAll, always } = viewOf();
    // Players see lines only if asked, and never those of a character picked with "Ver relaciones".
    const edges = players && !playerBar.relations ? [] : boardEdges(store.activeRole(), nodes, { selectedId, showAll, always });
    const matches = players ? null : search.ids();
    // A line is as faint as the fainter of its two ends, and fainter still when a search passes it by.
    const faint = (e) => Math.min(e.a.opacity, e.b.opacity) * (matches && !edgeMatches(e, search.relations()) ? DIM_ALPHA : 1);
    for (const opacity of new Set(edges.map(faint))) {
      ctx.globalAlpha = opacity;
      strokeEdges(ctx, edges.filter((e) => faint(e) === opacity), view, colors);
    }
    ctx.globalAlpha = 1;
    const lit = (ids) => (matches ? ids.some((id) => matches.has(id)) : undefined);
    for (const group of board.groups) drawGroup(ctx, dragged(group), view, colors, lit(group.ids));
    for (const node of nodes) drawNode(ctx, node, view, colors, lit([node.id]));
    for (const counter of board.counters) drawCounter(ctx, counter, view, colors, lit(counter.ids));
    // Only for the master at work on places: not with the fog or drawing tools, nor for players.
    if (mode === 'places') for (const mark of missionMarks(store.activeRole(), mapId)) drawMark(ctx, mark, view);
    const differs = players ? null : changes.of('places');
    if (differs) {
      const did = (id) => differs.moved.has(id) || differs.characters.has(id);
      for (const node of nodes) if (did(node.id)) drawChanged(ctx, node, node.r, view, colors);
      for (const group of board.groups) if (group.ids.some(did)) drawChanged(ctx, dragged(group), GROUP_RADIUS, view, colors);
      for (const counter of board.counters) if (counter.ids.some(did)) drawChanged(ctx, counter, COUNTER_HEIGHT, view, colors);
    }
    const selected = nodes.find((n) => n.id === selectedId);
    if (selected) {
      ctx.font = EDGE_LABEL_FONT;
      for (const edge of edges) drawEdgeLabel(ctx, edge, selected, view, colors);
      ctx.font = NAME_FONT;
    }
    active().draw(ctx, colors);
    drawPulse(ctx, board, view, colors);
  }

  // Where a character is drawn: its circle, or the group or counter that stands for it.
  const shown = (board, id) => board.nodes.find((n) => n.id === id) ?? [...board.groups, ...board.counters].find((c) => c.ids.includes(id));

  // Two rings that grow out of the located character; keeps drawing until they are done.
  function drawPulse(ctx, board, view, colors) {
    const at = pulse && shown(board, pulse.id);
    const t = pulse ? (performance.now() - pulse.start) / PULSE_MS : 1;
    if (!at || t >= 1) {
      pulse = null;
      return;
    }
    const phase = (t * 2) % 1;
    const [x, y] = onScreen(view, at.x, at.y);
    ctx.globalAlpha = 1 - phase;
    ctx.beginPath();
    ctx.arc(x, y, (at.r ?? (at.label && !at.placeId ? GROUP_RADIUS : COUNTER_HEIGHT / 2)) * view.scale + 6 + phase * PULSE_SPREAD, 0, Math.PI * 2);
    ctx.strokeStyle = colors.selected;
    ctx.lineWidth = 3;
    ctx.stroke();
    ctx.globalAlpha = 1;
    scheduleDraw();
  }

  function scheduleDraw() {
    if (!frame) frame = requestAnimationFrame(draw);
  }

  function moveView(change) {
    const view = views.get(mapId);
    if (!view) return;
    views.set(mapId, change(view));
    scheduleDraw();
  }

  function zoomBy(factor) {
    moveView((view) => zoomAt(view, [stage.clientWidth / 2, stage.clientHeight / 2], factor));
  }

  const localPoint = (e) => {
    const box = canvas.getBoundingClientRect();
    return [e.clientX - box.left, e.clientY - box.top];
  };

  const inCircle = (view, [px, py], item, radius) => {
    const [x, y] = onScreen(view, item.x, item.y);
    return Math.hypot(x - px, y - py) <= Math.max(MIN_HIT_RADIUS, radius * view.scale);
  };

  // The counter, character or group under a point of the canvas, in the order they are drawn on top.
  function hit(point) {
    const view = views.get(mapId) ?? START_VIEW;
    const board = buildBoard(store.activeRole(), mapId);
    const ctx = canvas.getContext('2d');
    ctx.font = NAME_FONT;
    const [px, py] = point;
    const counter = board.counters.findLast((c) => {
      const box = counterBox(ctx, c, view);
      return px >= box.left && px <= box.left + box.width && py >= box.top && py <= box.top + COUNTER_HEIGHT;
    });
    if (counter) return { counter };
    const node = board.nodes.findLast((n) => inCircle(view, point, n, n.r));
    if (node) return { node };
    const group = board.groups.findLast((g) => inCircle(view, point, g, GROUP_RADIUS));
    return group ? { group } : null;
  }

  // The mission mark under a point: they are drawn over everything else.
  function markAt([px, py]) {
    const view = views.get(mapId) ?? START_VIEW;
    return missionMarks(store.activeRole(), mapId).findLast((m) => {
      const [x, y] = markCentre(m, view);
      return Math.hypot(x - px, y - py) <= MARK_RADIUS;
    });
  }

  function openMark({ ids }) {
    if (ids.length === 1) openMissionCard(store, ids[0], { returnFocus: canvas });
    else openMissionList(store, { opener: canvas, only: ids });
  }

  // The group under a point, whatever else is there: something dropped on it joins it.
  const groupAt = (point) => buildBoard(store.activeRole(), mapId).groups.findLast((g) => inCircle(views.get(mapId) ?? START_VIEW, point, g, GROUP_RADIUS));

  const showGroup = (groupId, returnFocus = canvas) => openGroup(store, { groupId, centre: centreOf, returnFocus });

  function startGroup(id) {
    const name = window.prompt('Nombre del grupo:', `Grupo ${store.activeRole().groups.length + 1}`);
    if (name === null || !name.trim()) return;
    run((r) => createGroup(r, name, id));
  }

  // What a character standing on a map offers, besides moving and removing it.
  function characterItems(id, returnFocus) {
    const role = store.activeRole();
    const at = locationOf(role, id);
    if (!at) return [];
    const group = role.groups.find((g) => g.members.includes(id));
    if (group) return [{ label: `Ver grupo «${group.name}»`, run: () => showGroup(group.id, returnFocus) }];
    const items = [];
    // A character behind a full zone's counter has no lines.
    if (buildBoard(role, at.mapId).nodes.some((n) => n.id === id)) {
      items.push({
        label: 'Ver relaciones',
        run: () => {
          if (at.mapId !== mapId) locate(id); // only a character on another map moves the view
          showLinesOf(id);
        },
      });
    }
    items.push({ label: 'Iniciar grupo', run: () => startGroup(id) });
    return items;
  }

  function characterMenu(id, x, y) {
    openContextMenu({
      x,
      y,
      items: [...characterItems(id, canvas), { label: 'Poner en…', run: () => putIn(id) }, { label: 'Quitar del mapa', run: () => removeFromMap(store, id) }],
      returnFocus: canvas,
    });
  }

  const toWorld = ([x, y]) => {
    const view = views.get(mapId) ?? START_VIEW;
    return [(x - view.x) / view.scale, (y - view.y) / view.scale];
  };

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    if (mode !== 'places') return;
    const point = localPoint(e);
    const found = mapId && hit(point);
    if (found?.node) characterMenu(found.node.id, e.clientX, e.clientY);
    else if (found?.group) showGroup(found.group.id);
    else if (!found && !tools.busy && !(mapId && markAt(point))) {
      // The ground of the map, or the space of a list without maps.
      const items = [{ label: 'Nuevo mapa…', run: newMap }];
      if (mapId) items.push({ label: 'Nueva capa…', run: newLayer });
      openContextMenu({ x: e.clientX, y: e.clientY, items, returnFocus: canvas });
    }
  });

  // Working on an empty map fixes its view, so what is being drawn never jumps under the pointer.
  function keepView() {
    if (views.get(mapId) === START_VIEW) views.set(mapId, { ...START_VIEW });
  }

  canvas.addEventListener('pointerdown', (e) => {
    if (press || e.button !== 0 || !mapId) return;
    keepView();
    canvas.focus({ preventScroll: true });
    const point = localPoint(e);
    canvas.setPointerCapture(e.pointerId);
    press = { pointerId: e.pointerId, start: point, last: point, moved: false, tool: false, context: contextKey() };
    // Characters lie over the places, so with the selection tool they are reached first.
    if (mode === 'places' && tools.tool === 'select') {
      const mark = markAt(point);
      press.found = mark ? { mark } : hit(point);
    }
    if (!press.found) press.tool = active().down(point);
  });
  canvas.addEventListener('pointermove', (e) => {
    if (!press || e.pointerId !== press.pointerId) return;
    const point = localPoint(e);
    if (!press.moved) {
      if (Math.hypot(point[0] - press.start[0], point[1] - press.start[1]) < (e.pointerType === 'touch' ? TOUCH_SLOP : CLICK_SLOP)) return;
      press.moved = true;
    }
    const [dx, dy] = [point[0] - press.last[0], point[1] - press.last[1]];
    press.last = point;
    const held = press.found?.node ?? press.found?.group;
    if (held) {
      const [x, y] = toWorld(point);
      moving = { id: held.id, x, y };
      scheduleDraw();
    } else if (press.tool) active().move(point);
    else moveView((view) => panBy(view, dx, dy));
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!press || e.pointerId !== press.pointerId) return;
    const { tool, found, moved, start } = press;
    press = null;
    // A drag from a mark has moved the view, like one from the background.
    if (found?.mark) {
      if (!moved) openMark(found.mark);
      return;
    }
    if (found?.counter) {
      if (!moved) openOccupants(store, { title: found.counter.name, ids: found.counter.ids, mapId, centre: centreOf, returnFocus: canvas });
      return;
    }
    const to = moving;
    moving = null;
    if (found?.node) {
      const { id, layerId } = found.node;
      const group = to && groupAt(localPoint(e));
      if (group) run((r) => addToGroup(r, group.id, id));
      else if (to) run((r) => placeCharacter(r, id, { mapId, layerId, x: to.x, y: to.y }));
      else characterMenu(id, e.clientX, e.clientY);
      scheduleDraw();
    } else if (found?.group) {
      const { id, layerId } = found.group;
      if (to) run((r) => moveGroup(r, id, { layerId, x: to.x, y: to.y }));
      else showGroup(id);
      scheduleDraw();
    } else if (tool) active().up();
    else if (!moved && mode !== 'places') active().click(start);
    else if (!moved && tools.tool === 'select') {
      showLinesOf(null);
      tools.click(start);
    }
  });
  function cancelPress(e) {
    if (!press || e.pointerId !== press.pointerId) return;
    press = null;
    moving = null;
    active().cancel();
  }
  canvas.addEventListener('pointercancel', cancelPress);
  canvas.addEventListener('lostpointercapture', cancelPress);
  canvas.addEventListener('keydown', (e) => {
    if (!mapId || e.ctrlKey || e.metaKey || e.altKey) return;
    keepView();
    if (active().key(e)) return e.preventDefault();
    // Nothing for the arrows to move: they move the view, as dragging the background does.
    const arrow = ARROWS[e.key];
    if (arrow) {
      e.preventDefault();
      const step = PAN_STEP * (e.shiftKey ? 5 : 1);
      moveView((view) => panBy(view, -arrow[0] * step, -arrow[1] * step));
    } else if (e.key === 'Escape' && selectedId) {
      e.preventDefault(); // used: the layers panel stays
      showLinesOf(null);
    }
  });

  canvas.addEventListener('keyup', (e) => {
    if (!e.key.startsWith('Arrow')) return;
    tools.flush();
    draw_.flush();
  });
  canvas.addEventListener('blur', () => {
    tools.flush();
    draw_.flush();
  });

  canvas.addEventListener(
    'wheel',
    (e) => {
      e.preventDefault();
      const delta = e.deltaY * (e.deltaMode === 1 ? 16 : 1);
      const point = localPoint(e);
      moveView((view) => zoomAt(view, point, Math.exp(-delta * 0.0015)));
    },
    { passive: false },
  );

  // The list, scene and map on screen: what a press on the canvas belongs to.
  const contextKey = () => `${store.activeRole().id}|${store.activeRole().sceneId}|${mapId}`;

  function render() {
    const role = store.activeRole();
    if (role.id !== roleId) {
      roleId = role.id;
      mapId = null;
      gone = null;
      selectedId = null;
      views.clear();
      images.clear();
      fogs.clear();
      drawings.clear();
    }
    const has = (id) => role.maps.some((m) => m.id === id);
    if (gone && mapId === gone.shown && has(gone.id)) {
      mapId = gone.id;
      gone = null;
    } else if (!has(mapId)) {
      const id = mapId;
      mapId = role.maps[0]?.id ?? null;
      if (id) gone = { id, shown: mapId };
    }
    select.replaceChildren(...role.maps.map((m) => make('option', { value: m.id, textContent: m.name })));
    select.value = mapId ?? '';
    for (const control of [select, fogButton, drawButton, ...zoomControls.children]) control.disabled = !mapId;
    // The last map went away with the drawing or fog tools up: nothing is left to work on.
    if (!mapId && mode !== 'places') {
      mode = 'places';
      placeControls();
    }
    hint.hidden = mapId !== null;
    canvas.setAttribute('aria-label', mapId ? `Mapa físico «${current().name}»` : 'Sin mapas');
    // Ctrl+Z can change what is on screen while something is held: it is dropped, never put elsewhere.
    if (press && press.context !== contextKey()) {
      press = null;
      moving = null;
      active().cancel();
    }
    tools.sync(mapId ? `${role.id}|${role.sceneId}|${mapId}|${activeLayerOf(role, mapId).id}` : '');
    if (mapId && !layerShown()) tools.hide();
    if (selectedId && !role.characters.some((c) => c.id === selectedId)) selectedId = null;
    showTools();
    panel.update();
    scheduleDraw();
  }

  store.subscribe(render);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(scheduleDraw).observe(stage);
  render();

  // Whether a character of the list can be dragged here now.
  // Not while drawing: then the map takes only the drawing.
  const canDrop = () => mapId !== null && !el.hidden && mode !== 'draw';

  // A character dragged from the list and released at a point of the window.
  function drop(id, clientX, clientY) {
    if (!canDrop() || document.elementFromPoint(clientX, clientY) !== canvas) return;
    keepView();
    const box = canvas.getBoundingClientRect();
    const point = [clientX - box.left, clientY - box.top];
    const group = groupAt(point);
    const layerId = group?.layerId ?? activeLayerOf(store.activeRole(), mapId).id;
    const [x, y] = toWorld(point);
    run((r) => (group ? addToGroup(r, group.id, id) : placeCharacter(r, id, { mapId, layerId, x, y })));
    reveal(store, mapId, layerId, id);
  }

  // Shows a character: its map and layer, centred and pointed out. A full zone opens its list.
  function locate(id) {
    const role = store.activeRole();
    const at = locationOf(role, id);
    if (!at) return 'unplaced';
    const returnFocus = document.activeElement;
    mapId = at.mapId;
    reveal(store, at.mapId, at.layerId, id);
    if (activeLayerOf(store.activeRole(), at.mapId).id !== at.layerId) store.setMapView(at.mapId, { activeLayerId: at.layerId });
    render();
    el.scrollIntoView({ block: 'nearest' }); // narrow windows stack the map below the list
    const board = buildBoard(store.activeRole(), mapId);
    const target = shown(board, id) ?? role.spots[id] ?? role.groups.find((g) => g.members.includes(id));
    const size = [stage.clientWidth, stage.clientHeight];
    views.set(mapId, centerOn(views.get(mapId) ?? fit(board, size), [target.x, target.y], size));
    pulse = window.matchMedia('(prefers-reduced-motion: reduce)').matches ? null : { id, start: performance.now() };
    scheduleDraw();
    // Counters carry a label too: only they belong to a place.
    if (target.label && !target.placeId) showGroup(target.id, returnFocus);
    else if (target.ids) openOccupants(store, { title: target.name, ids: target.ids, mapId, centre: centreOf, returnFocus });
    return 'ok';
  }

  // Goes to the next placed character that matches the search.
  function nextMatch() {
    const ids = search.ids();
    const next = nextMatchNode(matchSequence(store.activeRole()), ids, lastMatchId);
    if (!next) return false;
    lastMatchId = next.id;
    locate(next.id);
    return true;
  }

  search.subscribe(() => {
    lastMatchId = null;
    scheduleDraw();
  });

  // The whole map on screen as an image: visible layers, places and characters, with the lines the view
  // asks for. Null when the map is empty. Searching, selecting and "Ver cambios" do not show in it.
  async function exportCanvas() {
    if (!mapId) return null;
    const role = store.activeRole();
    const board = buildBoard(role, mapId);
    // Backgrounds not drawn yet are decoded first.
    for (const { imageId } of board.layers) {
      if (!imageId || imageOf(imageId)) continue;
      await images.get(imageId).decode();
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
    strokeEdges(ctx, edges, view, colors);
    ctx.font = NAME_FONT;
    for (const group of board.groups) drawGroup(ctx, group, view, colors);
    for (const node of board.nodes) drawNode(ctx, node, view, colors);
    for (const counter of board.counters) drawCounter(ctx, counter, view, colors);
    return out;
  }

  changes.subscribe(scheduleDraw);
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
  const exportName = () => `${store.activeRole().name} - ${current()?.name ?? ''}`;

  // The items of the list's menu that only make sense with the map on screen.
  const menuItems = (id, returnFocus) => (el.hidden ? [] : characterItems(id, returnFocus));

  const menu = {
    hasMap: () => mapId !== null,
    hasMissions: () => store.activeRole().missions.length > 0,
    showsAll: () => Boolean(mapId && viewOf().showAll),
    toggleShowAll: () => store.setMapView(mapId, { showAll: !viewOf().showAll }),
    newMap,
    rename: () => renameOne(mapId),
    remove: () => deleteOne(mapId),
    layers: () => panel.show({ from: opener(), focus: true }),
    panelOpen: () => panel.isOpen(),
    togglePanel: () => panel.toggle(opener()),
    panelMode: (mode) => panel.setMode(mode),
    places: listPlaces,
    missions: () => openMissionList(store, { opener: opener() }),
    apply: () => applyToLater(store, { mapId }),
    hidden: () => openHidden(store, { mapId, returnFocus: opener() }),
    players: enterPlayers,
    zoom: zoomBy,
    fit: fitAgain,
  };

  return { menu, redraw: scheduleDraw, stopDrawing: () => stopDrawing({ focus: false }), canDrop, drop, putIn, locate, nextMatch, menuItems, exportCanvas, exportName };
}
