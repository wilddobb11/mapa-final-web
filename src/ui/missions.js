// Dialogs of the missions: the list, the form and the card with who is in the place.
import { RoleError } from '../model/role.js';
import { withAttributes } from '../model/attributes.js';
import { contentOf } from '../model/maps.js';
import { addMission, closeMission, deleteMission, isKnownKey, meets, missionSite, presentAt, propertyKeys, reopenMission, setMissionNote, updateMission } from '../model/missions.js';
import { make, modal } from './dom.js';

const STATES = { pending: 'Pendiente', done: 'Completada', failed: 'Fallida' };
const OPS = { min: 'al menos', equals: 'igual a' };
const MISSING = 'lugar no presente';

function button(label, onClick, title) {
  const b = make('button', { type: 'button', textContent: label, className: label === 'Borrar' ? 'danger' : '' });
  if (title) b.setAttribute('aria-label', title);
  b.addEventListener('click', onClick);
  return b;
}

// One dialog at a time: each closes before the next one opens, and the focus goes back to `returnFocus`.
function openDialog(title, returnFocus, ...children) {
  const onClose = () => {
    if (!document.querySelector('dialog[open]')) returnFocus?.focus();
  };
  return modal({ id: 'mission-dialog-title', title, className: 'layers missions', onClose }, ...children);
}

const busy = () => Boolean(document.querySelector('dialog[open]'));
const find = (store, id) => store.activeRole().missions.find((m) => m.id === id);

// Runs an edit; false when the model refuses it, after saying why.
function commit(store, fn) {
  try {
    store.commit(fn, { ifChanged: true });
    return true;
  } catch (error) {
    if (!(error instanceof RoleError)) throw error;
    window.alert(error.message);
    return false;
  }
}

function confirmDelete(store, mission) {
  return window.confirm(`¿Borrar la misión "${mission.name}"?`) && commit(store, (r) => deleteMission(r, mission.id));
}

// Every mission of the list, pending first. `only` keeps those of one place of the map.
export function openMissionList(store, { opener, only }) {
  if (busy()) return;
  const list = make('ul', { className: 'layer-list' });
  const close = button('Cerrar', () => dialog.close());
  // The next dialog takes the place of this one.
  const then = (fn) => () => {
    dialog.close();
    fn();
  };

  function render() {
    const role = store.activeRole();
    const missions = role.missions.filter((m) => !only || only.includes(m.id));
    missions.sort((a, b) => (a.status !== 'pending') - (b.status !== 'pending'));
    const rows = missions.map((mission) => {
      const site = missionSite(role, mission);
      const text = [mission.name, `${site.mapName} · ${site.placeName}`, STATES[mission.status], ...(site.present ? [] : [MISSING])].join(' — ');
      return make(
        'li',
        {},
        make('span', { textContent: text }),
        make(
          'div',
          { className: 'layer-actions' },
          button('Abrir', then(() => openMissionCard(store, mission.id, { returnFocus: opener })), `Abrir ${mission.name}`),
          button('Editar', then(() => openMissionEditor(store, { missionId: mission.id, returnFocus: opener })), `Editar ${mission.name}`),
          button('Borrar', () => {
            if (!confirmDelete(store, mission)) return;
            render();
            close.focus();
          }, `Borrar ${mission.name}`),
        ),
      );
    });
    list.replaceChildren(...(rows.length ? rows : [make('li', { textContent: 'No hay misiones.' })]));
  }

  const add = button('Nueva misión', then(() => openMissionEditor(store, { returnFocus: opener })));
  add.disabled = !store.activeRole().maps.length;
  const dialog = openDialog('Misiones', opener, list, make('div', { className: 'tutorial-actions' }, ...(only ? [] : [add]), close));
  render();
}

// New, or the one of `missionId`. `mapId` and `placeId` preselect where.
export function openMissionEditor(store, { missionId, mapId, placeId, returnFocus }) {
  if (busy()) return;
  const role = store.activeRole();
  const mission = missionId ? find(store, missionId) : null;
  const site = mission && missionSite(role, mission);
  // A mission may keep a place this scene does not have: it stays offered until another is chosen.
  const missing = site && !site.present ? mission : null;

  const name = make('input', { type: 'text', name: 'name', maxLength: 100, value: mission?.name ?? '' });
  const description = make('textarea', { name: 'description', maxLength: 2000, rows: 3, value: mission?.description ?? '' });
  const mapSelect = make('select', {}, ...role.maps.map((m) => make('option', { value: m.id, textContent: m.name })));
  if (missing && !role.maps.some((m) => m.id === missing.mapId)) mapSelect.append(make('option', { value: missing.mapId, textContent: `${site.mapName} (no presente)` }));
  const placeSelect = make('select', {});
  const noPlaces = make('p', { className: 'hint', textContent: 'No hay lugares en este mapa. Crea uno primero.' });

  function fillPlaces() {
    const current = store.activeRole();
    const layers = current.maps.some((m) => m.id === mapSelect.value) ? contentOf(current, mapSelect.value).layers : [];
    const options = [...layers].reverse().flatMap((layer) =>
      layer.places.map((place) => make('option', { value: place.id, textContent: layers.length > 1 ? `${place.name} — ${layer.name}` : place.name })),
    );
    if (missing && mapSelect.value === missing.mapId) options.unshift(make('option', { value: missing.placeId, textContent: `${site.placeName} (no presente)` }));
    placeSelect.replaceChildren(...options);
    const wanted = placeId ?? mission?.placeId;
    if (options.some((o) => o.value === wanted)) placeSelect.value = wanted;
    noPlaces.hidden = options.length > 0;
  }
  mapSelect.value = mapId ?? mission?.mapId ?? role.maps[0]?.id ?? '';
  mapSelect.addEventListener('change', fillPlaces);
  fillPlaces();

  const keys = make('datalist', { id: 'mission-keys' }, ...propertyKeys(role).map((key) => make('option', { value: key })));
  const requirements = make('ul', { className: 'layer-list' });
  function addRequirement({ key = '', op = 'min', value = '' } = {}) {
    const keyInput = make('input', { type: 'text', name: 'key', value: key, maxLength: 100 });
    keyInput.setAttribute('list', keys.id);
    keyInput.setAttribute('aria-label', 'Propiedad');
    const opSelect = make('select', {}, ...Object.entries(OPS).map(([v, label]) => make('option', { value: v, textContent: label })));
    opSelect.value = op;
    opSelect.setAttribute('aria-label', 'Condición');
    const valueInput = make('input', { type: 'text', name: 'value', value, maxLength: 100 });
    valueInput.setAttribute('aria-label', 'Valor');
    const row = make('li', { className: 'options-row' }, keyInput, opSelect, valueInput);
    row.append(button('Quitar', () => {
      row.remove();
      more.focus();
    }, 'Quitar requisito'));
    row.read = () => ({ key: keyInput.value, op: opSelect.value, value: valueInput.value });
    requirements.append(row);
    return keyInput;
  }
  const more = button('Añadir requisito', () => addRequirement().focus());
  mission?.requirements.forEach(addRequirement);

  const form = make(
    'form',
    {},
    make('div', { className: 'options-row' }, make('label', {}, 'Nombre ', name)),
    make('label', { className: 'field' }, 'Descripción', description),
    make('div', { className: 'options-row' }, make('label', {}, 'Mapa ', mapSelect), make('label', {}, 'Lugar ', placeSelect)),
    noPlaces,
    make('h3', { textContent: 'Requisitos' }),
    requirements,
    keys,
    more,
    make('div', { className: 'tutorial-actions' }, button('Cancelar', () => dialog.close()), make('button', { type: 'submit', textContent: 'Aceptar' })),
  );
  const dialog = openDialog(mission ? 'Editar misión' : 'Nueva misión', returnFocus, form);
  form.addEventListener('submit', (e) => {
    e.preventDefault();
    const fields = {
      name: name.value,
      description: description.value,
      mapId: mapSelect.value,
      placeId: placeSelect.value,
      requirements: [...requirements.children].map((row) => row.read()),
    };
    let id = missionId;
    const done = commit(store, (r) => {
      if (id) updateMission(r, id, fields);
      else id = addMission(r, fields).id;
    });
    if (!done) return;
    dialog.close();
    openMissionCard(store, id, { returnFocus });
  });
  name.focus();
}

// Who is there and what they meet; how it ends is recorded by hand.
export function openMissionCard(store, missionId, { returnFocus }) {
  if (busy() || !find(store, missionId)) return;
  const note = make('textarea', { name: 'note', maxLength: 2000, rows: 3, value: find(store, missionId).note });
  const body = make('div', {});
  const close = button('Cerrar', () => dialog.close());

  const requirementText = ({ key, op, value }) => `${key} ${OPS[op]} ${value}`;

  // An ended mission is an archive: what it asked for stays, with a mark when the list no longer has it.
  const askedFor = (mission) => (r) =>
    `${requirementText(r)}${mission.status === 'pending' || isKnownKey(store.activeRole(), r.key) ? '' : ' (ya no existe en la lista)'}`;

  function mark(character, requirement) {
    const met = meets(withAttributes(store.activeRole(), character), requirement);
    const sign = make('span', { textContent: met ? '✔' : '✘', className: met ? 'met' : 'unmet' });
    sign.setAttribute('role', 'img');
    sign.setAttribute('aria-label', met ? 'cumple' : 'no cumple');
    return make('span', { className: 'mission-mark' }, sign, ` ${requirementText(requirement)}`);
  }

  // What can still be decided, or what was.
  function outcome(mission) {
    const role = store.activeRole();
    const act = (fn) => () => {
      if (commit(store, fn)) close.focus();
    };
    if (mission.status !== 'pending') {
      return [
        make('p', {}, make('strong', { textContent: STATES[mission.status] })),
        make('p', { textContent: mission.participants.length ? `Estaban: ${mission.participants.join(', ')}` : 'No había nadie.' }),
        ...(mission.note ? [make('p', { className: 'mission-text', textContent: mission.note })] : []),
        make('div', { className: 'layer-actions' }, button('Reabrir', act((r) => reopenMission(r, missionId)))),
      ];
    }
    const present = new Set(presentAt(role, mission));
    const rows = role.characters
      .filter((c) => present.has(c.id))
      .map((c) => make('li', {}, make('span', { className: 'name', textContent: c.name }), ...mission.requirements.map((r) => mark(c, r))));
    const nobody = missionSite(role, mission).present ? 'Nadie en el lugar.' : 'Lugar no presente en esta escena.';
    const end = (label, result) => button(label, act((r) => closeMission(r, missionId, result, note.value)));
    return [
      make('h3', { textContent: 'En el lugar' }),
      rows.length ? make('ul', { className: 'layer-list mission-people' }, ...rows) : make('p', { textContent: nobody }),
      make('label', { className: 'field' }, 'Nota', note),
      make('div', { className: 'layer-actions' }, end('Completada', 'done'), end('Fallida', 'failed')),
    ];
  }

  function render() {
    const mission = find(store, missionId);
    if (!mission) return dialog.close();
    const site = missionSite(store.activeRole(), mission);
    dialog.querySelector('h2').textContent = mission.name;
    body.replaceChildren(
      make('p', { className: 'hint', textContent: `${site.mapName} · ${site.placeName}` }),
      ...(mission.description ? [make('p', { className: 'mission-text', textContent: mission.description })] : []),
      ...(mission.requirements.length ? [make('p', { textContent: `Pide: ${mission.requirements.map(askedFor(mission)).join(', ')}` })] : []),
      ...outcome(mission),
    );
  }

  const dialog = openDialog('', returnFocus, body, make('div', { className: 'tutorial-actions' }, close));
  const unsubscribe = store.subscribe(render);
  dialog.addEventListener('close', () => {
    unsubscribe();
    // Closed without an outcome: what was typed is kept. The field of an ended mission is not on screen.
    if (find(store, missionId)?.status === 'pending') commit(store, (r) => setMissionNote(r, missionId, note.value));
  });
  render();
  close.focus();
}
