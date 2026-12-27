// Entry point: loads the stored data (or migrates old data, or builds the example), creates
// the store, mounts every view and starts the timed autosave.

import './styles.css';
import { createStore } from './model/store.js';
import { openStorage } from './model/storage.js';
import { readLegacy, backupLegacyUnreadable } from './model/legacyStorage.js';
import { migrateLegacy } from './model/migrate.js';
import { createAutosave } from './model/autosave.js';
import { getAutosaveMinutes, setLayersPanel } from './model/settings.js';
import { mountTopbar } from './ui/topbar.js';
import { ignoreSecondClick } from './ui/dom.js';
import { createRoleFiles } from './ui/roleFiles.js';
import { CHECK, CLOUD, IN_PROGRAM, RETURN_TO } from './cloud/config.js';
import { connect } from './cloud/session.js';
import { createServer } from './cloud/server.js';
import { createSync } from './cloud/sync.js';
import { watchLimits } from './cloud/limits.js';
import { MAX_CHOSEN_BYTES, fitImage } from './cloud/images.js';
import { layoutIfUnplacedAsync } from './layout/force.js';
import { askConflict } from './ui/conflict.js';
import { mountSaveState } from './ui/saveState.js';
import { chooseRoles, guestRoles } from './ui/copyRoles.js';
import { forgetGuest, isGuest, mountEntrance } from './ui/entrance.js';
import { mountHome } from './ui/home.js';
import { mountCharacters } from './ui/characters.js';
import { mountSheet } from './ui/characterSheet.js';
import { mountLeftPanel } from './ui/leftPanel.js';
import { mountMatrix } from './ui/matrix.js';
import { mountMap } from './ui/map.js';
import { mountPlaces } from './ui/places.js';
import { mountTimeline } from './ui/timeline.js';
import { createChangeView } from './ui/changeView.js';
import { createSearch, mountSearch } from './ui/search.js';
import { createViewMenus } from './ui/viewMenus.js';
import { exportPng } from './ui/exportPng.js';
import { createExampleRole } from './ui/example.js';
import { startTutorial, tutorialSeen } from './ui/tutorial.js';
import { createTheme } from './ui/theme.js';
import { createLoading, isLoadingActive, withLoading } from './ui/loading.js';

// The role open in this tab, for a reload to come back to it; nothing while in "Mis roles".
const OPEN_ROLE_KEY = 'friends:open-role';
function rememberOpen(id) {
  try {
    if (id) sessionStorage.setItem(OPEN_ROLE_KEY, id);
    else sessionStorage.removeItem(OPEN_ROLE_KEY);
  } catch {
    // Blocked storage: a reload starts in "Mis roles".
  }
}
function rememberedOpen() {
  try {
    return sessionStorage.getItem(OPEN_ROLE_KEY);
  } catch {
    return null;
  }
}

const KEPT_IN = IN_PROGRAM ? 'este equipo' : 'el navegador';
const MESSAGES = {
  kept: `No se han podido recuperar los datos del autoguardado. Se ha guardado una copia sin modificar en ${KEPT_IN}.`,
  lostImages: 'No se ha encontrado alguno de los fondos de mapa guardados. Todo lo demás se ha cargado; vuelve a poner el fondo en «Mapas» › «Capas».',
  damaged: (names) =>
    `No se ha podido recuperar del autoguardado: ${names.map((n) => `«${n || 'sin nombre'}»`).join(', ')}. ` +
    `Los demás roles se han cargado y se ha guardado una copia sin modificar en ${KEPT_IN}.`,
  unavailable: `El autoguardado no está disponible en este ${IN_PROGRAM ? 'equipo' : 'navegador'}. Usa «Guardar» para no perder tus cambios.`,
  failed: 'No se ha podido autoguardar. Usa «Guardar» para no perder tus cambios.',
  conflict:
    'Otra pestaña ha cambiado los datos guardados, así que esta ya no autoguarda. ' +
    'Si quieres conservar los cambios de esta pestaña, usa «Guardar»; después, recárgala.',
};

// The same problems with an account, whose roles are also in the cloud.
const ACCOUNT_MESSAGES = {
  unavailable: `${IN_PROGRAM ? 'No se puede guardar en este equipo' : 'Este navegador no deja guardar en el equipo'}: tus cambios solo estarán en la nube.`,
  failed: 'No se ha podido guardar en este equipo. Tus cambios solo estarán en la nube.',
  conflict: 'Otra pestaña ha cambiado tus roles, así que esta ya no guarda. Recárgala; si quieres conservar lo que hiciste aquí, usa antes «Exportar…».',
};

// What an account keeps on this computer is apart from what guests keep.
const accountDatabase = (id) => `friends-account-${id}`;
const ACCOUNT_SAVE_MS = 2000;
const LOOK_AGAIN_MS = 30000;
const STAYED_MS = 3000;
const CLOSING_MS = 5000; // what the window of the program waits for the last changes to be sent

// What the synchronization of an account remembers between visits: the list of the cloud and little more.
const cloudKey = (id) => `friends:cloud:${id}`;
const cloudCache = (id) => ({
  read() {
    try {
      return JSON.parse(localStorage.getItem(cloudKey(id))) ?? {};
    } catch {
      return {};
    }
  },
  write(data) {
    try {
      localStorage.setItem(cloudKey(id), JSON.stringify(data));
    } catch {
      // No room: it is asked again next time.
    }
  },
  clear: () => localStorage.removeItem(cloudKey(id)),
});
// Whether the roles of the guest were already offered to this account on this computer.
const copyKey = (id) => `friends:copy-offered:${id}`;

// Decides what to show and whether autosave may run, before the UI is mounted. `account` is its id, or null.
// Returns { storage, initial, alreadyStored, notice }: `storage` is null when autosave must stay off,
// `initial` is the state for the store (null: start with the example role).
async function startup(account) {
  const storage = await openStorage(account ? { name: accountDatabase(account) } : {});
  if (!storage && account) return { storage: null, initial: { roles: [] }, alreadyStored: false, notice: 'unavailable' };
  if (!storage) {
    // Blocked storage: old data is still shown (read-only), nothing is saved.
    return { storage: null, initial: readLegacy(), alreadyStored: false, notice: 'unavailable' };
  }
  const loaded = await storage.load();
  if (loaded.status === 'ok') {
    if (!loaded.damaged) return { storage, initial: loaded, alreadyStored: true, notice: loaded.lostImages ? 'lostImages' : null };
    // Copied aside before the next write removes what could not be read.
    if ((await storage.backupUnreadable()) !== 'kept') return { storage: null, initial: loaded, alreadyStored: false, notice: 'unavailable' };
    return { storage, initial: loaded, alreadyStored: false, notice: 'damaged' };
  }

  if (loaded.status === 'empty' && account) return { storage, initial: { roles: [] }, alreadyStored: false, notice: null };
  if (loaded.status === 'empty') {
    const legacy = readLegacy();
    if (legacy) {
      // The old localStorage data is only read, never changed or deleted.
      const result = await migrateLegacy(storage, legacy);
      if (result === 'migrated') return { storage, initial: legacy, alreadyStored: true, notice: null };
      return { storage: null, initial: legacy, alreadyStored: false, notice: 'unavailable' };
    }
    // Old data that cannot be loaded is copied aside before anything is written.
    const backup = backupLegacyUnreadable();
    if (backup === 'kept') return { storage, initial: { roles: [] }, alreadyStored: false, notice: 'kept' };
    if (backup === 'failed') return { storage: null, initial: null, alreadyStored: false, notice: 'unavailable' };
    return { storage, initial: null, alreadyStored: false, notice: null };
  }

  // Unreadable: copy it aside before autosave may overwrite it.
  const backup = await storage.backupUnreadable();
  if (backup === 'kept') return { storage, initial: { roles: [] }, alreadyStored: false, notice: 'kept' };
  return { storage: null, initial: account ? { roles: [] } : null, alreadyStored: false, notice: 'unavailable' };
}

// Shows one panel of a tab list at a time. Only the selected tab
// is in the Tab order; arrows, Home and End move between tabs.
function wireTabs(tabs, onShow) {
  const show = (tab) => {
    for (const other of tabs) {
      const on = other === tab;
      other.button.setAttribute('aria-selected', String(on));
      other.button.tabIndex = on ? 0 : -1;
      other.panel.hidden = !on;
    }
    onShow?.(tab);
  };
  tabs.forEach((tab, i) => {
    tab.button.addEventListener('click', () => show(tab));
    tab.button.addEventListener('keydown', (e) => {
      const to = { ArrowRight: i + 1, ArrowLeft: i - 1, Home: 0, End: tabs.length - 1 }[e.key];
      if (to === undefined) return;
      e.preventDefault();
      const next = tabs[(to + tabs.length) % tabs.length];
      show(next);
      next.button.focus();
    });
  });
}

// Wires the views together: they share the store, the search and "Ver cambios", and call each other
// only through the callbacks given here.
async function main() {
  const loading = createLoading();
  const session = CLOUD && connect(CLOUD, RETURN_TO);
  // Whose roles this page shows. It does not change while it lasts: with another one the page is loaded again,
  // so that what is of one account is never in memory with the other.
  const account = session?.user()?.id ?? null;
  if (account) forgetGuest();
  let started;
  try {
    started = await withLoading(loading, { message: 'Cargando tus roles…' }, () => startup(account));
  } catch (error) {
    console.error(error);
    started = { storage: null, initial: account ? { roles: [] } : readLegacy(), alreadyStored: false, notice: 'unavailable' }; // read-only
  }
  const { storage, alreadyStored, notice } = started;
  const messages = account ? { ...MESSAGES, ...ACCOUNT_MESSAGES } : MESSAGES;
  const message = notice === 'damaged' ? messages.damaged(started.initial.damaged) : messages[notice];
  // First run (nothing stored at all) or blocked storage without old data: start with the example role.
  const example = !started.initial ? createExampleRole() : null;
  const store = createStore(example ? { roles: [example], activeId: example.id } : started.initial, {
    account: Boolean(account),
    ...(account && { watch: (role) => (sync?.account().plan ? watchLimits(sync.account().plan, role) : () => {}) }),
  });
  const search = createSearch(store); // before the views, so they redraw with the query already reset
  const changes = createChangeView(store);
  let sync = null; // with an account, what keeps its roles in the cloud
  let autosave = null; // created after startup; the Opciones dialog may change the interval before (or without) it
  const onMaps = () => !document.getElementById('places').hidden;
  const onMatrix = () => !document.getElementById('matrix').hidden;
  // What is found or located is seen on a map: from the matrix, on the one of relations.
  const leaveMatrix = () => onMatrix() && document.getElementById('tab-map').click();
  const viewMenus = createViewMenus({ map: () => map, places: () => places, onMaps, onMatrix, showMaps: () => onMaps() || document.getElementById('tab-places').click() });
  const files = createRoleFiles(store, { loading, onSaved: () => autosave?.saveNow(), onLoaded: () => home.hide(), account: Boolean(account) });
  // "Guardar" with an account: at once, and what could not be is said.
  async function saveToCloud() {
    const { id } = store.activeRole();
    await sync.sendNow({ asked: true });
    const { kind, message } = sync.state(id);
    if (kind === 'refused' || kind === 'signed-out') window.alert(message);
  }
  mountTopbar(document.getElementById('topbar'), store, {
    files,
    onHome: goHome,
    cloud: account && { save: saveToCloud },
    // "Exportar PNG" exports the map on screen; from the matrix, the one of relations.
    onExport: async () => {
      if (document.getElementById('places').hidden) return exportPng(map.exportCanvas(), store.activeRole().name);
      try {
        const image = await places.exportCanvas();
        exportPng(image, places.exportName(), 'No hay nada que exportar en este mapa.');
      } catch (error) {
        console.warn(error);
        window.alert('No se ha podido crear la imagen PNG.');
      }
    },
    viewMenu: viewMenus.view,
    mapsMenu: viewMenus.maps,
    unsaved: document.getElementById('unsaved'),
    views: document.getElementById('views'),
    theme: createTheme(() => {
      map.redraw();
      places.redraw();
    }), // only called after the map is mounted
    onLayersPanelChange: (mode) => setPanels(mode),
    loading,
    onAutosaveChange: () => autosave?.reschedule(),
    onChangeViewsChange: () => changes.refresh(),
  });
  // Enter in the search box and "Localizar" act on the map on screen; from the matrix, on the one of relations.
  mountSearch(document.getElementById('search'), store, search, {
    onNext: () => {
      if (search.count()) leaveMatrix();
      return onMaps() ? places.nextMatch() : map.nextMatch();
    },
  });
  const locate = (id) => {
    leaveMatrix();
    if (!onMaps()) return map.locate(id);
    return places.locate(id) === 'unplaced' ? 'nowhere' : 'ok';
  };
  const actions = document.getElementById('panel-actions');
  const sheet = mountSheet(document.getElementById('sheet'), store, {
    onLocate: locate,
    onMode: (mode) => setPanels(mode, { keepOpen: true }),
    giveFocus: (id) => (leftPanel.isFolded() ? leftPanel.button.focus() : characters.focusRow(id)),
  });
  // The sheet and the layers panel are both over the map or both fixed at its side.
  function setPanels(mode, options) {
    setLayersPanel(mode);
    sheet.setMode(mode);
    places.menu.panelMode(mode, options);
  }
  const characters = mountCharacters(document.getElementById('characters'), store, {
    sheet,
    actions,
    search,
    changes,
    // The "Mapas" view is mounted below; these are only called from user actions.
    maps: {
      canDrop: () => places.canDrop(),
      drop: (id, x, y) => places.drop(id, x, y),
      putIn: (id, returnFocus) => places.putIn(id, returnFocus),
      menuItems: (id, returnFocus) => places.menuItems(id, returnFocus),
    },
    onLocate: locate,
  });
  const leftPanel = mountLeftPanel(document.getElementById('panel'), actions);
  const matrix = mountMatrix(document.getElementById('matrix'), store, { changes, onEdit: () => sheet.close() });
  const map = mountMap(document.getElementById('map'), store, { loading, search, changes, sheet });
  const places = mountPlaces(document.getElementById('places'), store, {
    loading,
    imageLimits: account && { maxBytes: MAX_CHOSEN_BYTES, fit: fitForAccount },
    search,
    changes,
    sheet,
    onPanelMode: (mode) => setPanels(mode, { keepOpen: true }),
  });
  // One panel at the right at a time, and the character of the sheet in sight.
  const uncover = () => {
    const id = sheet.shownId();
    if (id && !onMatrix()) (onMaps() ? places : map).uncover(id);
  };
  sheet.subscribe(() => {
    places.coverPanel(sheet.shownId() !== null);
    uncover();
  });
  mountTimeline(document.getElementById('timeline'), store, { changes });

  const tab = (name) => ({ button: document.getElementById(`tab-${name}`), panel: document.getElementById(name) });
  wireTabs([tab('map'), tab('places'), tab('matrix')], (shown) => {
    if (shown.panel.id !== 'places') places.stopDrawing();
    document.getElementById('layout').classList.toggle('on-matrix', onMatrix());
    uncover();
  });

  const sameAccount = () => (session?.user()?.id ?? null) === account;
  const stillMine = () => session.isOf(account);
  // An image within what the account admits.
  async function fitForAccount(image) {
    return fitImage(image, { maxBytes: sync.account().plan?.max_image_bytes ?? 2 * 1024 * 1024 });
  }
  let closing = false; // the window of the .exe is closing
  const typing = () => document.activeElement?.matches('input:not([type=checkbox], [type=radio], [type=range]), textarea, select') ?? false;
  if (account) {
    sync = createSync(store, {
      server: createServer(session.client, account, stillMine),
      autosave: { flush: async () => autosave?.flush() },
      signedIn: stillMine,
      ask: askConflict,
      tell: (text) => warn(text),
      openId: () => (home.isOpen() ? null : store.getState().activeId),
      // Not in the middle of something, nor in sight of the players.
      free: (insist) => !closing && !document.querySelector('dialog[open]') && !isLoadingActive() && (home.isOpen() || !(document.body.classList.contains('players') || (typing() && !insist))),
      // Deleted from another computer. What this one has stays, but nothing can be sent.
      gone: () => void session.logOut(),
      onLeave: (why) => {
        sheet.close();
        places.leaveMode();
        if (why === 'deleted') {
          rememberOpen(null);
          home.show();
        }
      },
      fit: fitForAccount,
      prepare: (role) => layoutIfUnplacedAsync(role),
      cache: cloudCache(account),
    });
    mountSaveState(document.getElementById('unsaved'), store, sync);
  }
  // Brings a role that is only in the cloud, or its last version.
  async function openRole(id) {
    const bring = () => sync.open(id);
    // With changes of its own it may ask, and the loading screen would cover the question.
    const { ok, message } = await (store.isDirty(id) ? bring() : withLoading(loading, { message: 'Abriendo el rol…' }, bring));
    if (!ok && message) window.alert(message);
    return ok;
  }
  async function copyRoles({ asked = true } = {}) {
    const roles = await guestRoles();
    if (!roles.length) {
      if (asked) window.alert('En este equipo no hay roles guardados como invitado.');
      return;
    }
    const { plan } = sync.account();
    for (const role of await chooseRoles(roles, plan && Math.max(0, plan.max_roles - sync.cards().length))) {
      store.addLoadedRole({ ...role, id: crypto.randomUUID() });
    }
    sync.sendNow();
  }

  let reloading = false;
  let leaving = false; // the page goes away with everything stored: nothing to ask

  // Loads the page again, for whoever is in now. What could not be stored makes the browser ask first.
  async function reload() {
    if (reloading) return;
    reloading = true;
    rememberOpen(null);
    await autosave?.flush();
    leaving = !store.isDirty() || (autosave ? !autosave.pending() : false);
    location.reload();
    // Still here: the browser asked, and the answer was to stay.
    setTimeout(() => {
      reloading = leaving = false;
      if (!entrance.isHidden()) entrance.show();
    }, STAYED_MS);
  }
  // The session ended and the same person came back: what was waiting goes, and the page starts again.
  async function resume() {
    await sync.refresh();
    if (!sync.pending().length) reload();
  }
  function stays() {
    if (!sameAccount()) reload();
    return sameAccount();
  }
  // Another tab logged in or out: seen in "Mis roles", never over an open role.
  function followAccount() {
    if (home.isOpen() && !sameAccount() && !(account && store.isDirty())) reload();
  }
  async function logOut() {
    await sync.sendNow();
    await autosave?.flush();
    // Also what another tab left without sending: its only copy goes with the database.
    const left = [...new Set([...sync.pending(), ...((await storage?.unsent()) ?? [])])];
    const names = left.map((name) => `«${name}»`).join(', ');
    if (left.length && !window.confirm(`Hay cambios que no están en la nube, en ${names}. Si cierras la sesión se perderán; para enviarlos, ${IN_PROGRAM ? 'cierra el programa y vuelve a abrirlo' : 'recarga la página'} con conexión. ¿Cerrarla de todos modos?`)) return false;
    await leaveAccount();
    return true;
  }
  async function removeAccount() {
    const answer = await sync.removeAccount();
    if (answer.ok) await leaveAccount();
    return answer;
  }
  // Takes what this computer has of the account away, and starts again without it.
  async function leaveAccount() {
    reloading = leaving = true;
    sync.stop();
    autosave?.stop();
    await session.logOut();
    cloudCache(account).clear();
    await storage?.destroy();
    rememberOpen(null);
    location.reload();
  }

  const home = mountHome(document.getElementById('home'), store, {
    files,
    behind: ['topbar-wrap', 'layout', 'timeline'].map((id) => document.getElementById(id)),
    onOpen: () => {
      rememberOpen(store.getState().activeId);
      autosave?.saveNow(); // so that a reload finds the role
      if (!tutorialSeen()) startTutorial({ account: Boolean(account) });
    },
    onChange: () => autosave?.saveNow(),
    onEntrance: () => entrance.show(),
    session,
    logOut,
    cloud: account && { sync, open: openRole, copyRoles, removeAccount },
  });
  const entrance = mountEntrance(document.getElementById('entrance'), { behind: document.getElementById('home'), stays, onEnter: () => (home.focus(), account && resume()), session, check: CHECK });
  session?.subscribe(followAccount);
  // Leaves the role as a reload would find it: what was being typed applied, no mode and no sheet.
  function goHome(e) {
    document.activeElement?.blur();
    sheet.close();
    if (sheet.shownId() !== null || !matrix.leave()) return; // refused what was typed, with the reason in sight
    ignoreSecondClick(e);
    places.leaveMode();
    rememberOpen(null);
    home.show();
    autosave?.saveNow();
    sync?.sendNow().then(() => sync.refresh());
    followAccount();
  }

  // Whether closing would lose something. With an account it is enough that the cloud or this computer has it,
  // unless the session ended and its copy went away.
  const unsafe = () => store.isDirty() && !(account && autosave && sameAccount() && !autosave.pending());
  // Inside the .exe the window is told whether there is anything to lose, so that a Windows shutdown can warn.
  const host = window.chrome?.webview;
  const report = () => host?.postMessage(unsafe() ? 'unsaved' : 'saved');

  // Deferred so the alert does not interrupt the event that caused it.
  const warn = (message) => setTimeout(() => window.alert(message), 0);

  if (notice) warn(message);

  // Timed autosave, created only after startup has loaded (or loaded nothing). It stays off without storage.
  if (storage) {
    autosave = createAutosave(store, storage, {
      getIntervalMs: () => (account ? ACCOUNT_SAVE_MS : getAutosaveMinutes() * 60000),
      onProblem: (kind) => reloading || warn(messages[kind]), // leaving, the browser itself asks if something would be lost
      onWritten: () => report(),
      alreadyStored,
    });
  }

  const fromEmail = ['confirmed', 'recovery', 'bad-link'].includes(session?.start);
  const last = rememberedOpen();
  if (!fromEmail && store.getState().roles.some((r) => r.id === last)) {
    store.setActive(last);
    home.hide();
  } else {
    home.show();
    if (fromEmail) entrance.show(session.start);
    else if (!session?.user() && !isGuest()) entrance.show();
  }

  if (account) {
    let looked = Date.now();
    const look = () => {
      looked = Date.now();
      return sync.refresh();
    };
    const comeBack = () => Date.now() - looked > LOOK_AGAIN_MS && look();
    // Going away sends at once; coming back looks for what another computer did.
    document.addEventListener('visibilitychange', () => {
      if (document.hidden) sync.sendNow();
      else comeBack();
    });
    if (IN_PROGRAM) window.addEventListener('focus', comeBack); // a window is not hidden behind others, as a tab is
    window.addEventListener('online', look);
    look().then(() => {
      if (!home.isOpen() || !entrance.isHidden() || !sync.account().plan || localStorage.getItem(copyKey(account))) return;
      localStorage.setItem(copyKey(account), '1');
      copyRoles({ asked: false });
    });
  }

  if (host) {
    host.postMessage(account ? 'account' : 'guest');
    store.subscribe(report);
    report();
  }
  // The window of the .exe closes once this answers: everything on this computer and, if it can be, sent.
  async function finish() {
    closing = true; // asks nothing
    document.activeElement?.blur(); // applies what was being typed
    const atMost = (ms, work) => Promise.race([work.catch(console.error), new Promise((done) => setTimeout(done, ms))]);
    const send = async () => {
      await autosave?.flush();
      if (store.isDirty()) await sync.sendNow();
    };
    // A screen of its own: another long task may be under way. It also stops the typing.
    await withLoading(createLoading(), { message: 'Guardando y cerrando…' }, () => atMost(CLOSING_MS, send()));
    await atMost(1000, Promise.resolve(autosave?.flush())); // what was written before that screen, and what the sending changed
    closing = false;
    host.postMessage('ready');
  }
  if (account) host?.addEventListener('message', ({ data }) => data === 'closing' && finish());

  window.addEventListener('beforeunload', (e) => {
    if (leaving || !unsafe()) return;
    e.preventDefault();
    e.returnValue = '';
  });
}

main().catch((error) => {
  console.error(error);
  // Never leave the loading overlay stuck.
  document.querySelector('.loading-overlay')?.remove();
  delete document.body.dataset.loading;
  const message = document.createElement('p');
  message.className = 'startup-error';
  message.setAttribute('role', 'alert');
  message.textContent = 'No se ha podido iniciar la aplicación. ' + (IN_PROGRAM ? 'Cierra el programa y vuelve a abrirlo.' : 'Ciérrala o recarga la página y vuelve a intentarlo.');
  document.body.prepend(message);
});
