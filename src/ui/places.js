// The "Mapas" tab: the physical maps of the role, drawn for the scene on screen.
import { centerOn, fitView, panBy, zoomAt } from '../map/viewport.js';
import { bounds } from '../map/geometry.js';
import { addMap, renameMap, deleteMap, activeLayerOf } from '../model/maps.js';
import { createPlaceTools } from './placeTools.js';
import { openPlaceList } from './placeList.js';
import { buildBoard, matchSequence } from '../model/boardView.js';
import { RoleError } from '../model/role.js';
import { openLayers } from './layers.js';
import { openContextMenu } from './contextMenu.js';
import { openHidden, openOccupants, openPutIn, removeFromMap, reveal } from './characterDialogs.js';
import { locationOf, placeCharacter } from '../model/placement.js';
import { drawLabel, nextMatchNode } from './map.js';
import { MAP_PALETTE } from './theme.js';

const FIT_MARGIN = 60;
const CLICK_SLOP = 4; // pixels a press may move and still count as a click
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
const PULSE_MS = 700;
const PULSE_SPREAD = 40; // pixels the ring of a located character travels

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

function drawPlace(ctx, place, view, colors, opacity) {
  const { shape } = place;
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
  ctx.globalAlpha = match === false ? node.opacity * DIM_ALPHA : node.opacity;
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
  const text = `${counter.name} (${counter.ids.length})`;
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

export function mountPlaces(el, store, { loading, search }) {
  let roleId = store.getState().activeId;
  let mapId = null;
  const views = new Map(); // mapId -> view transform; a map without one is fitted on the next draw
  let press = null;
  let frame = 0;
  let moving = null; // the character being dragged on the map: { id, x, y }
  let lastMatchId = null; // where Enter in the search box got to
  let pulse = null; // { id, start } while a located character is being pointed out
  const images = new Map(); // imageId -> Image, decoded once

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
  select.addEventListener('change', () => {
    mapId = select.value;
    render();
  });

  function run(fn) {
    try {
      store.commit(fn);
    } catch (error) {
      if (!(error instanceof RoleError)) throw error;
      window.alert(error.message);
    }
  }

  const current = () => store.activeRole().maps.find((m) => m.id === mapId);

  const addButton = button('Nuevo mapa', () => {
    const name = window.prompt('Nombre del nuevo mapa:', `Mapa ${store.activeRole().maps.length + 1}`);
    if (name === null || !name.trim()) return;
    let added;
    run((role) => (added = addMap(role, name)));
    if (added) mapId = added.id;
    render();
  });
  const renameButton = button('Renombrar', () => {
    const map = current();
    const name = window.prompt('Nuevo nombre del mapa:', map.name);
    if (name === null || !name.trim() || name.trim() === map.name) return;
    run((role) => renameMap(role, map.id, name));
  });
  const deleteButton = button('Borrar', () => {
    const map = current();
    if (!window.confirm(`¿Borrar el mapa "${map.name}" de todas las escenas? Sus personajes quedarán sin colocar.`)) return;
    run((role) => deleteMap(role, map.id));
  });
  deleteButton.className = 'danger';
  const layersButton = button('Capas', () => openLayers(store, { mapId, opener: layersButton, loading }));
  const hiddenButton = button('Ocultar personajes', () => openHidden(store, { mapId, returnFocus: hiddenButton }));
  const zoomIn = button('+', () => zoomBy(1.25), 'Acercar');
  const zoomOut = button('−', () => zoomBy(0.8), 'Alejar');
  const fitButton = button('Ajustar', () => {
    views.delete(mapId);
    scheduleDraw();
  });

  const toolbar = make('div', { className: 'map-toolbar' }, select, addButton, renameButton, deleteButton, layersButton, hiddenButton, zoomIn, zoomOut, fitButton);
  const canvas = make('canvas', { className: 'map-canvas' });
  canvas.setAttribute('role', 'application');
  canvas.tabIndex = 0;
  const hint = make('p', { className: 'map-message', textContent: 'Crea un mapa para empezar.' });
  const stage = make('div', { className: 'map-stage' }, canvas, hint);

  const tools = createPlaceTools({
    store,
    mapId: () => mapId,
    view: () => views.get(mapId) ?? START_VIEW,
    center: () => [stage.clientWidth / 2, stage.clientHeight / 2],
    redraw: () => scheduleDraw(),
    onChange: () => showTools(),
  });
  const toolButtons = tools.buttons.map(({ name, label, use }) => {
    const b = button(label, () => {
      if (name !== 'select' && buildBoard(store.activeRole(), mapId).layers.every((l) => l.id !== activeLayerOf(store.activeRole(), mapId).id)) {
        return window.alert('La capa de trabajo está oculta. Muéstrala en «Capas» o elige otra.');
      }
      use();
      canvas.focus();
    });
    b.dataset.tool = name;
    return b;
  });
  const listButton = button('Lugares', () =>
    openPlaceList(store, {
      mapId,
      opener: listButton,
      centre: centreOf,
      onSelect: (layerId, placeId) => {
        store.setMapView(mapId, { activeLayerId: layerId });
        tools.select(placeId);
        canvas.focus();
      },
    }),
  );
  const editButton = button('Editar lugar', () => tools.edit());
  const removeButton = button('Borrar lugar', () => tools.remove());
  const placeBar = make('div', { className: 'map-toolbar' }, ...toolButtons, listButton, editButton, removeButton);
  const status = make('p', { className: 'map-status' });
  status.setAttribute('role', 'status');
  el.replaceChildren(toolbar, placeBar, status, stage);

  function showTools() {
    for (const b of toolButtons) {
      b.setAttribute('aria-pressed', String(mapId !== null && b.dataset.tool === tools.tool));
      b.disabled = !mapId;
    }
    listButton.disabled = !mapId;
    const place = tools.selected();
    editButton.hidden = !place;
    removeButton.hidden = !place;
    status.textContent = mapId ? tools.hint : '';
    canvas.style.cursor = tools.tool === 'select' ? 'grab' : 'crosshair';
  }

  function fit(board, size) {
    const corners = board.layers.flatMap((layer) => {
      const boxes = layer.places.map(({ shape }) => bounds(shape));
      // A background sits at the origin at its own size.
      const image = layer.imageId && store.activeRole().images[layer.imageId];
      if (image) boxes.push({ x: 0, y: 0, w: image.width, h: image.height });
      return boxes.flatMap(({ x, y, w, h }) => [[x, y], [x + w, y + h]]);
    });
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
    const board = buildBoard(store.activeRole(), mapId);
    // A map fitted while it was empty is fitted again once it has something, unless the user moved it.
    if (!views.has(mapId) || views.get(mapId) === START_VIEW) views.set(mapId, fit(board, size));
    const view = views.get(mapId);
    const colors = MAP_PALETTE[document.documentElement.dataset.theme];
    ctx.font = NAME_FONT;
    ctx.textAlign = 'center';
    ctx.textBaseline = 'middle';
    for (const layer of board.layers) {
      const image = layer.imageId && imageOf(layer.imageId);
      if (image) {
        const { width: w, height: h } = store.activeRole().images[layer.imageId];
        ctx.globalAlpha = layer.opacity;
        ctx.drawImage(image, view.x, view.y, w * view.scale, h * view.scale);
        ctx.globalAlpha = 1;
      }
      for (const place of layer.places) drawPlace(ctx, { ...place, shape: tools.shapeOf(place) }, view, colors, layer.opacity);
    }
    // Characters go over every layer's ground, so an upper background never covers them.
    const matches = search.ids();
    for (const node of board.nodes) {
      drawNode(ctx, moving?.id === node.id ? { ...node, x: moving.x, y: moving.y } : node, view, colors, matches ? matches.has(node.id) : undefined);
    }
    for (const counter of board.counters) drawCounter(ctx, counter, view, colors, matches ? counter.ids.some((id) => matches.has(id)) : undefined);
    tools.draw(ctx, colors);
    drawPulse(ctx, board, view, colors);
  }

  // Where a character is drawn: its circle, or the counter that stands for it.
  const shown = (board, id) => board.nodes.find((n) => n.id === id) ?? board.counters.find((c) => c.ids.includes(id));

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
    ctx.arc(x, y, (at.r ?? COUNTER_HEIGHT / 2) * view.scale + 6 + phase * PULSE_SPREAD, 0, Math.PI * 2);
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

  // The character or counter under a point of the canvas, topmost first.
  function hit([px, py]) {
    const view = views.get(mapId) ?? START_VIEW;
    const board = buildBoard(store.activeRole(), mapId);
    const ctx = canvas.getContext('2d');
    ctx.font = NAME_FONT;
    const counter = board.counters.findLast((c) => {
      const box = counterBox(ctx, c, view);
      return px >= box.left && px <= box.left + box.width && py >= box.top && py <= box.top + COUNTER_HEIGHT;
    });
    if (counter) return { counter };
    const node = board.nodes.findLast((n) => {
      const [x, y] = onScreen(view, n.x, n.y);
      return Math.hypot(x - px, y - py) <= Math.max(MIN_HIT_RADIUS, n.r * view.scale);
    });
    return node ? { node } : null;
  }

  const toWorld = ([x, y]) => {
    const view = views.get(mapId) ?? START_VIEW;
    return [(x - view.x) / view.scale, (y - view.y) / view.scale];
  };

  canvas.addEventListener('contextmenu', (e) => {
    e.preventDefault();
    const found = mapId && hit(localPoint(e));
    if (!found?.node) return;
    const { id } = found.node;
    openContextMenu({
      x: e.clientX,
      y: e.clientY,
      items: [
        { label: 'Poner en…', run: () => putIn(id) },
        { label: 'Quitar del mapa', run: () => removeFromMap(store, id) },
      ],
      returnFocus: canvas,
    });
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
    press = { pointerId: e.pointerId, start: point, last: point, moved: false, tool: false };
    // Characters lie over the places, so with the selection tool they are reached first.
    if (tools.tool === 'select') press.found = hit(point);
    if (!press.found) press.tool = tools.down(point);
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
    if (press.found?.node) {
      const [x, y] = toWorld(point);
      moving = { id: press.found.node.id, x, y };
      scheduleDraw();
    } else if (press.tool) tools.move(point);
    else moveView((view) => panBy(view, dx, dy));
  });
  canvas.addEventListener('pointerup', (e) => {
    if (!press || e.pointerId !== press.pointerId) return;
    const { tool, found, moved, start } = press;
    press = null;
    if (found?.counter) {
      if (!moved) openOccupants(store, { title: found.counter.name, ids: found.counter.ids, mapId, centre: centreOf, returnFocus: canvas });
    } else if (found?.node) {
      const to = moving;
      moving = null;
      if (to) run((r) => placeCharacter(r, to.id, { mapId, layerId: found.node.layerId, x: to.x, y: to.y }));
      scheduleDraw();
    } else if (tool) tools.up();
    else if (!moved && tools.tool === 'select') tools.click(start);
  });
  function cancelPress(e) {
    if (!press || e.pointerId !== press.pointerId) return;
    press = null;
    moving = null;
    tools.cancel();
  }
  canvas.addEventListener('pointercancel', cancelPress);
  canvas.addEventListener('lostpointercapture', cancelPress);
  canvas.addEventListener('keydown', (e) => {
    if (!mapId || e.ctrlKey || e.metaKey || e.altKey) return;
    keepView();
    if (tools.key(e)) e.preventDefault();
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

  function render() {
    const role = store.activeRole();
    if (role.id !== roleId) {
      roleId = role.id;
      mapId = null;
      views.clear();
      images.clear();
    }
    if (!role.maps.some((m) => m.id === mapId)) mapId = role.maps[0]?.id ?? null;
    select.replaceChildren(...role.maps.map((m) => make('option', { value: m.id, textContent: m.name })));
    select.value = mapId ?? '';
    for (const control of [select, renameButton, deleteButton, layersButton, hiddenButton, zoomIn, zoomOut, fitButton]) control.disabled = !mapId;
    hint.hidden = mapId !== null;
    canvas.setAttribute('aria-label', mapId ? `Mapa físico «${current().name}»` : 'Sin mapas');
    tools.sync(mapId ? `${role.id}|${role.sceneId}|${mapId}|${activeLayerOf(role, mapId).id}` : '');
    showTools();
    scheduleDraw();
  }

  store.subscribe(render);
  if (typeof ResizeObserver !== 'undefined') new ResizeObserver(scheduleDraw).observe(stage);
  render();

  // Whether a character of the list can be dragged here now.
  const canDrop = () => mapId !== null && !el.hidden;

  // A character dragged from the list and released at a point of the window.
  function drop(id, clientX, clientY) {
    if (!canDrop() || document.elementFromPoint(clientX, clientY) !== canvas) return;
    keepView();
    const layer = activeLayerOf(store.activeRole(), mapId);
    const box = canvas.getBoundingClientRect();
    const [x, y] = toWorld([clientX - box.left, clientY - box.top]);
    run((r) => placeCharacter(r, id, { mapId, layerId: layer.id, x, y }));
    reveal(store, mapId, layer.id, id);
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
    if (target.ids) openOccupants(store, { title: target.name, ids: target.ids, mapId, centre: centreOf, returnFocus });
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

  return { redraw: scheduleDraw, canDrop, drop, putIn, locate, nextMatch };
}
